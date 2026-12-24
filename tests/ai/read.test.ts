import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleRead, MAX_IMAGE_BYTES, rateLimited, type ParseClient } from "@/lib/ai/read";
import scheduleFixture from "./fixtures/schedule-read.json";
import paystubFixture from "./fixtures/paystub-read.json";

/* Cached model answers (made-up teen, made-up employer). No live API calls in tests. */
const SECRET_PIXELS = "MADE-UP-PIXELS-should-never-be-logged";

function fakeClient(answer: { stop_reason?: string; parsed_output?: unknown } | Error): ParseClient & { calls: unknown[] } {
  const calls: unknown[] = [];
  const parse = vi.fn(async (params: unknown) => {
    calls.push(params);
    if (answer instanceof Error) throw answer;
    return { stop_reason: "end_turn", ...answer };
  });
  return { calls, messages: { parse } } as unknown as ParseClient & { calls: unknown[] };
}

let ipCounter = 0;
function photoRequest(opts: { type?: string; size?: number; field?: string } = {}): Request {
  const body = new FormData();
  const bytes = opts.size ? new Uint8Array(opts.size) : new TextEncoder().encode(SECRET_PIXELS);
  body.append(opts.field ?? "image", new Blob([bytes], { type: opts.type ?? "image/jpeg" }), "photo.jpg");
  ipCounter += 1;
  return new Request("http://localhost/api/read", { method: "POST", body, headers: { "x-forwarded-for": `10.0.0.${ipCounter}` } });
}

afterEach(() => vi.restoreAllMocks());

describe("photo readers", () => {
  // Job 730: the instruction is there; whether the AI follows it needs a paid photo test.
  it("tells the AI that store hours on a schedule photo are not a shift", async () => {
    const client = fakeClient({ parsed_output: scheduleFixture });
    await handleRead("schedule", photoRequest(), () => client);
    expect((client.calls[0] as { system: string }).system).toContain("are not a shift: leave them out");
  });

  it("returns a demo read marked demo:true when no AI key is set", async () => {
    const res = await handleRead("schedule", photoRequest(), () => null);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.demo).toBe(true);
    expect(body.data.shifts).toHaveLength(6);
    expect(body.data.shifts[5].unsure).toContain("end");
  });

  it("rejects non-image files and huge files before calling the AI", async () => {
    const client = fakeClient({ parsed_output: scheduleFixture });
    const pdf = await handleRead("schedule", photoRequest({ type: "application/pdf" }), () => client);
    expect(pdf.status).toBe(400);
    expect(await pdf.json()).toEqual({ ok: false, error: "bad_type" });
    const big = await handleRead("schedule", photoRequest({ size: MAX_IMAGE_BYTES + 1 }), () => client);
    expect(big.status).toBe(413);
    expect(await big.json()).toEqual({ ok: false, error: "too_big" });
    const missing = await handleRead("schedule", photoRequest({ field: "other" }), () => client);
    expect(missing.status).toBe(400);
    expect(client.calls).toHaveLength(0);
  });

  it("passes the photo as a base64 image and returns the checked schedule", async () => {
    const client = fakeClient({ parsed_output: scheduleFixture });
    const res = await handleRead("schedule", photoRequest(), () => client);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, demo: false });
    expect(body.data.shifts[1]).toMatchObject({ date: "2027-01-12", start: "16:00", end: "23:30" });
    const params = client.calls[0] as { model: string; messages: { content: { type: string; source?: { data: string } }[] }[] };
    expect(params.model).toBe("claude-opus-5-5");
    const img = params.messages[0].content.find((c) => c.type === "image");
    expect(Buffer.from(img!.source!.data, "base64").toString()).toBe(SECRET_PIXELS);
  });

  it("keeps the month and day when no year is printed, and marks the date for the person (job 620)", async () => {
    const shift = { start: "16:00", end: "19:00", break_min: null, tasks: [], unsure: [] };
    const client = fakeClient({ parsed_output: { readable: true, shifts: [
      { ...shift, date: "03-05", unsure: ["date"] }, { ...shift, date: "--03-06" }, { ...shift, date: "2027-03-07" }, { ...shift, date: "soon" }, { ...shift, date: null },
    ] } });
    const body = await (await handleRead("schedule", photoRequest(), () => client)).json();
    expect(body.data.shifts.map((s: { date: string | null }) => s.date)).toEqual(["03-05", "03-06", "2027-03-07", null, null]);
    expect(body.data.shifts.map((s: { unsure: string[] }) => s.unsure)).toEqual([["date"], ["date"], [], ["date"], ["date"]]);
    expect((client.calls[0] as { system: string }).system).toContain("copy the month and day as MM-DD, add no year");
  });

  it("does the same for the pay period on a paystub (job 620)", async () => {
    const client = fakeClient({ parsed_output: { ...paystubFixture, period_start: "12-20", period_end: "01-02", unsure: [] } });
    const body = await (await handleRead("paystub", photoRequest(), () => client)).json();
    expect(body.data).toMatchObject({ period_start: "12-20", period_end: "01-02", unsure: ["period_start", "period_end"] });
  });

  it("returns a checked paystub read", async () => {
    const client = fakeClient({ parsed_output: paystubFixture });
    const body = await (await handleRead("paystub", photoRequest(), () => client)).json();
    expect(body.ok).toBe(true);
    expect(body.data).toMatchObject({ gross: 159.5, rate: 7.25, hours: 22 });
    expect(body.data.unsure).toContain("net");
  });

  it("says 'unreadable' for refusals, unreadable photos and out-of-range answers", async () => {
    const refused = await handleRead("schedule", photoRequest(), () => fakeClient({ stop_reason: "refusal", parsed_output: null }));
    expect(await refused.json()).toEqual({ ok: false, error: "unreadable" });
    const notSchedule = await handleRead("schedule", photoRequest(), () => fakeClient({ parsed_output: { readable: false, shifts: [] } }));
    expect(await notSchedule.json()).toEqual({ ok: false, error: "unreadable" });
    const tooMany = { readable: true, shifts: Array.from({ length: 41 }, () => scheduleFixture.shifts[0]) };
    const res = await handleRead("schedule", photoRequest(), () => fakeClient({ parsed_output: tooMany }));
    expect(await res.json()).toEqual({ ok: false, error: "unreadable" });
  });

  it("maps API errors to friendly codes and never logs the photo", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const limit = new Anthropic.RateLimitError(429, { type: "error" }, "slow down", new Headers());
    const res = await handleRead("paystub", photoRequest(), () => fakeClient(limit));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, error: "rate_limited" });
    const down = await handleRead("paystub", photoRequest(), () => fakeClient(new Error("network")));
    expect(down.status).toBe(502);
    expect(await down.json()).toEqual({ ok: false, error: "server" });
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain(SECRET_PIXELS);
    expect(logged).not.toContain(Buffer.from(SECRET_PIXELS).toString("base64"));
  });

  it("rate-limits one address after 8 reads a minute", () => {
    const ip = "test-ip";
    const results = Array.from({ length: 9 }, (_, i) => rateLimited(ip, 1000 + i));
    expect(results.slice(0, 8).every((r) => !r)).toBe(true);
    expect(results[8]).toBe(true);
    expect(rateLimited(ip, 1000 + 61_000)).toBe(false);
  });
});
