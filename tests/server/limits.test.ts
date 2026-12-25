import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { addressBucket, countAiCall, PER_MINUTE, PER_VISITOR_DAY, redisStore, visitorAddress, visitorKey, VISITOR_KEY_SECONDS } from "@/lib/server/limits";
import { handleRead, MAX_IMAGE_BYTES, type ParseClient } from "@/lib/ai/read";
import { handleStory } from "@/lib/ai/story";

/* A local stand-in for the counter database, on 127.0.0.1. No outside calls, no AI calls. */
type Cmd = [string, ...(string | number)[]];
const db = new Map<string, { n: number; ttl: number }>();
let mode: "up" | "down" | "odd" = "up";
let server: Server;
let url = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (mode === "down") { res.statusCode = 500; return res.end("no"); }
      if (mode === "odd") return res.end(JSON.stringify([{ error: "ERR" }]));
      if (req.url !== "/multi-exec" || req.headers.authorization !== "Bearer made-up-token") { res.statusCode = 401; return res.end("{}"); }
      const out = (JSON.parse(raw) as Cmd[]).map((c) => {
        const key = String(c[1]);
        if (c[0] === "SET") {
          if (db.has(key)) return { result: null };
          db.set(key, { n: 0, ttl: Number(c[4]) });
          return { result: "OK" };
        }
        const row = db.get(key)!;
        row.n += 1;
        return { result: row.n };
      });
      res.end(JSON.stringify(out));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((r) => server.close(r)));

beforeEach(() => {
  db.clear();
  mode = "up";
  vi.stubEnv("KV_REST_API_URL", url);
  vi.stubEnv("KV_REST_API_TOKEN", "made-up-token");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("NODE_ENV", "production");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

let calls = 0;
const answer = { stop_reason: "end_turn", parsed_output: { readable: false, shifts: [] } };
const client = () => ({ messages: { parse: async () => { calls += 1; return answer; } } }) as unknown as ParseClient;
const story = (ip: string, extra: Record<string, string> = {}) =>
  new Request("http://site.test/api/read-story", {
    method: "POST",
    headers: { "content-type": "application/json", host: "site.test", "x-vercel-forwarded-for": ip, ...extra },
    body: JSON.stringify({ text: "they had me close till 11", age_band: "14-15", state: "", school_in_session: true }),
  });
const photo = (ip: string, bytes = 20) => {
  const body = new FormData();
  body.append("image", new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }), "p.jpg");
  return new Request("http://site.test/api/read-paystub", { method: "POST", body, headers: { host: "site.test", "x-vercel-forwarded-for": ip } });
};
beforeEach(() => { calls = 0; });

describe("limits kept outside the server's memory", () => {
  const noon = Date.parse("2027-01-05T12:00:00Z");

  test("a visitor gets 8 a minute and 40 a day; the numbers live in the store", async () => {
    const store = redisStore()!;
    const one = [];
    for (let i = 0; i < PER_MINUTE + 1; i++) one.push(await countAiCall("203.0.113.5", store, noon));
    expect(one.slice(0, PER_MINUTE)).toEqual(Array(PER_MINUTE).fill("ok"));
    expect(one[PER_MINUTE]).toBe("rate_limited");
    let last = "";
    for (let i = 0; i < PER_VISITOR_DAY; i++) last = await countAiCall("203.0.113.5", store, noon + (i + 1) * 60_000);
    expect(last).toBe("daily_cap");
    expect(await countAiCall("203.0.113.6", store, noon)).toBe("ok");
  });

  test("the total stops everyone at the cap, even when many ask at the same moment", async () => {
    vi.stubEnv("AI_DAILY_CAP", "10");
    const store = redisStore()!;
    const all = await Promise.all(Array.from({ length: 30 }, (_, i) => countAiCall(`203.0.113.${i}`, store, noon)));
    expect(all.filter((g) => g === "ok")).toHaveLength(10);
    expect(await countAiCall("198.51.100.1", store, noon + 86_400_000)).toBe("ok");
  });

  test("a visitor who is over their own limit doesn't use up the total", async () => {
    const store = redisStore()!;
    for (let i = 0; i < 30; i++) await countAiCall("203.0.113.9", store, noon);
    expect(db.get("fjg:all:2027-01-05")!.n).toBe(PER_MINUTE);
  });

  test("the store never holds an address, and every key has an end time", async () => {
    await countAiCall("203.0.113.77", redisStore()!, noon);
    expect([...db.keys()].join(" ")).not.toContain("203.0.113");
    expect([...db.values()].every((v) => v.ttl > 0)).toBe(true);
    expect([...db].filter(([k]) => k.startsWith("fjg:day:")).map(([, v]) => v.ttl)).toEqual([VISITOR_KEY_SECONDS]);
    expect(visitorKey("a", "2027-01-05", "s")).not.toBe(visitorKey("a", "2027-01-06", "s"));
    expect(visitorKey("a", "2027-01-05", "s")).not.toBe(visitorKey("a", "2027-01-05", "other"));
  });

  test("when the counts can't be reached, or no store is set, nothing is sent to the AI", async () => {
    for (const m of ["down", "odd"] as const) {
      mode = m;
      const res = await handleStory(story("203.0.113.21"), client);
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ ok: false, error: "server" });
      expect((await handleRead("paystub", photo("203.0.113.22"), client)).status).toBe(503);
    }
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    expect((await handleStory(story("203.0.113.23"), client)).status).toBe(503);
    expect((await handleRead("schedule", photo("203.0.113.24"), client)).status).toBe(503);
    expect(calls).toBe(0);
  });

  test("the photo and story routes share one total", async () => {
    vi.stubEnv("AI_DAILY_CAP", "2");
    await handleStory(story("203.0.113.31"), client);
    await handleRead("paystub", photo("203.0.113.32"), client);
    const res = await handleRead("schedule", photo("203.0.113.33"), client);
    expect(await res.json()).toEqual({ ok: false, error: "daily_cap" });
    expect(calls).toBe(2);
  });
});

describe("who is asking", () => {
  test("a visitor can't pick a new address by writing X-Forwarded-For", () => {
    const h = new Headers({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "1.2.3.4", "x-vercel-forwarded-for": "203.0.113.5" });
    expect(visitorAddress(h)).toBe("203.0.113.5");
    vi.stubEnv("VERCEL", "");
    expect(visitorAddress(h)).toBe("local");
  });
  test("one IPv6 connection is one visitor", () => {
    expect(addressBucket("2001:db8:1:2:aaaa::1")).toBe(addressBucket("2001:0DB8:1:2:ffff:1:2:3"));
    expect(addressBucket("2001:db8:1:3::1")).not.toBe(addressBucket("2001:db8:1:2::1"));
    expect(addressBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(addressBucket("::ffff:203.0.113.5")).toBe("203.0.113.5");
    expect(addressBucket("203.0.113.5")).toBe("203.0.113.5");
  });
});

describe("the request itself", () => {
  test("another website can't use the readers through its visitors", async () => {
    const no: Record<string, string>[] = [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { origin: "https://other.test" }, { origin: "null" }];
    for (const h of no) expect((await handleStory(story("203.0.113.41", h), client)).status).toBe(403);
    expect(calls).toBe(0);
    await handleStory(story("203.0.113.42", { "sec-fetch-site": "same-origin", origin: "https://site.test" }), client);
    expect(calls).toBe(1);
  });

  test("a body that is too big is dropped while it is still arriving", async () => {
    let sent = 0;
    const huge = new ReadableStream<Uint8Array>({ pull(c) { sent += 65_536; if (sent > 20 * 1024 * 1024) c.close(); else c.enqueue(new Uint8Array(65_536)); } });
    const req = new Request("http://site.test/api/read-schedule", { method: "POST", body: huge, duplex: "half", headers: { host: "site.test", "content-type": "multipart/form-data; boundary=x", "x-vercel-forwarded-for": "203.0.113.51" } } as RequestInit);
    const res = await handleRead("schedule", req, client);
    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(MAX_IMAGE_BYTES + 512 * 1024);
    const big = new Request("http://site.test/api/read-story", { method: "POST", body: JSON.stringify({ text: "x".repeat(20_000) }), headers: { host: "site.test", "x-vercel-forwarded-for": "203.0.113.52" } });
    expect((await handleStory(big, client)).status).toBe(413);
    expect(calls).toBe(0);
  });
});
