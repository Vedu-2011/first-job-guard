/**
 * Limits for the readers that cost money (server only). The counts live in Redis (Upstash, over its REST address), not in this
 * server's memory, so every copy of the server shares them and a restart doesn't reset them.
 *
 * What is stored: a number under a scrambled visitor key. The visitor's network address goes through a keyed hash together with
 * the day, so the key can't be turned back into an address without the secret and one day's key can't be matched to the next.
 * Each visitor key deletes itself 24 hours after it is made. app/privacy says the same thing: change both together.
 *
 * If the counts can't be reached, the answer is "no" and nothing is sent to the AI.
 */
import { createHmac, randomBytes } from "node:crypto";

export const PER_MINUTE = 8;
export const PER_VISITOR_DAY = 40;
export const DEFAULT_DAILY_CAP = 300;
export const VISITOR_KEY_SECONDS = 86_400;
const MINUTE_KEY_SECONDS = 120;
// The counts in the store never outlive what /privacy promises (24 hours). Each day has its own key, so 24 h fully covers its day.
export const TOTAL_KEY_SECONDS = 86_400;
const STORE_TIMEOUT_MS = 2_000;

/** AI calls allowed per UTC day, for all visitors together. */
export function dailyCap(): number {
  const n = Number.parseInt(process.env.AI_DAILY_CAP ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_DAILY_CAP;
}

export type Gate = "ok" | "rate_limited" | "daily_cap" | "unavailable";
type Command = (string | number)[];
/** Runs the commands as one transaction and returns their results. Throws when it can't. */
export type Store = (commands: Command[]) => Promise<unknown[]>;

function storeConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export function redisStore(): Store | null {
  const cfg = storeConfig();
  if (!cfg) return null;
  return async (commands) => {
    const res = await fetch(`${cfg.url}/multi-exec`, {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error("store status");
    const rows: unknown = await res.json();
    if (!Array.isArray(rows) || rows.length !== commands.length) throw new Error("store shape");
    return rows.map((r) => {
      if (!r || typeof r !== "object" || "error" in r || !("result" in r)) throw new Error("store row");
      return (r as { result: unknown }).result;
    });
  };
}

/* ---------- who is asking ---------- */

/** One home connection can hold a huge block of IPv6 addresses, so the whole /64 counts as one visitor. */
export function addressBucket(ip: string): string {
  const raw = ip.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const v4 = raw.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) return v4[1];
  if (!raw.includes(":")) return raw;
  const [head, tail] = raw.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = raw.includes("::") ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return `${full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/**
 * The visitor's address as Vercel itself reports it. Vercel overwrites this header, so a visitor can't write their own.
 * Anywhere else in production there is no address to trust, so everyone shares one bucket.
 */
export function visitorAddress(headers: Headers): string {
  if (process.env.VERCEL) return addressBucket(headers.get("x-vercel-forwarded-for")?.split(",")[0] || "") || "unknown";
  if (process.env.NODE_ENV === "production") return "local";
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function visitorKey(address: string, day: string, secret: string): string {
  return createHmac("sha256", secret).update(`fjg|${day}|${address}`).digest("hex").slice(0, 32);
}

/** For the quick count in this server's own memory: a key nobody can turn back into an address, new each time the server starts. */
const memorySecret = randomBytes(32).toString("hex");
export const memoryKey = (address: string): string => visitorKey(address, "memory", memorySecret);

/* ---------- the gate ---------- */

const count = (key: string, seconds: number): Command[] => [["SET", key, "0", "EX", seconds, "NX"], ["INCR", key]];

/** Counts one AI call. The visitor's own limits come first, so a visitor who is over them can't use up everyone's daily total. */
export async function countAiCall(address: string, store: Store, now = Date.now()): Promise<Gate> {
  const day = new Date(now).toISOString().slice(0, 10);
  const who = visitorKey(address, day, storeConfig()?.token ?? "no-store");
  try {
    const mine = await store([
      ...count(`fjg:min:${Math.floor(now / 60_000)}:${who}`, MINUTE_KEY_SECONDS),
      ...count(`fjg:day:${day}:${who}`, VISITOR_KEY_SECONDS),
    ]);
    const [perMinute, perDay] = [Number(mine[1]), Number(mine[3])];
    if (!(perMinute >= 1) || !(perDay >= 1)) return "unavailable";
    if (perMinute > PER_MINUTE) return "rate_limited";
    if (perDay > PER_VISITOR_DAY) return "daily_cap";
    const all = Number((await store(count(`fjg:all:${day}`, TOTAL_KEY_SECONDS)))[1]);
    if (!(all >= 1)) return "unavailable";
    return all > dailyCap() ? "daily_cap" : "ok";
  } catch {
    console.error("[limits] store not reachable");
    return "unavailable";
  }
}

/** The check in front of every paid call. Without a store it refuses in production; tests and local work use `memoryOver`. */
export async function aiGate(address: string, memoryOver: () => boolean): Promise<Gate> {
  const store = redisStore();
  if (store) return countAiCall(address, store);
  if (process.env.NODE_ENV === "production") {
    console.error("[limits] no store set");
    return "unavailable";
  }
  return memoryOver() ? "daily_cap" : "ok";
}
