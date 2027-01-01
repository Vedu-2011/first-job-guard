import { afterEach, describe, expect, test, vi } from "vitest";
import { beforeSendKey, hasReadBeforeSend, rememberBeforeSend } from "@/lib/client/beforeSend";
import { BEFORE_SEND_COPY } from "@/components/pages/beforeSendCopy";

afterEach(() => vi.unstubAllGlobals());

describe("before-send read marker", () => {
  test("first visit, later visit, and a different language", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v) } });
    expect(hasReadBeforeSend("en")).toBe(false);
    expect(rememberBeforeSend("en")).toBe(true);
    expect(hasReadBeforeSend("en")).toBe(true);
    expect(hasReadBeforeSend("es")).toBe(false);
    expect([...values]).toEqual([[beforeSendKey("en"), "read"]]);
  });
  test.each(["get", "read", "write", "discard"])("full notice when storage fails to %s", (failure) => {
    const storage = {
      getItem: () => { if (failure === "read") throw Error("blocked"); return failure === "discard" ? null : "read"; },
      setItem: () => { if (failure === "write") throw Error("full"); },
    };
    vi.stubGlobal("window", { get localStorage() { if (failure === "get") throw Error("blocked"); return storage; } });
    expect(hasReadBeforeSend("en")).toBe(false);
    expect(rememberBeforeSend("en")).toBe(false);
  });
  test("server render has no storage and keeps the full notice", () => {
    expect(hasReadBeforeSend("en")).toBe(false);
    expect(rememberBeforeSend("en")).toBe(false);
  });
  test("English and Spanish have every label and caution", () => {
    expect(Object.keys(BEFORE_SEND_COPY.es)).toEqual(Object.keys(BEFORE_SEND_COPY.en));
    for (const copy of Object.values(BEFORE_SEND_COPY)) for (const value of Object.values(copy)) expect(value.trim()).not.toBe("");
  });
});
