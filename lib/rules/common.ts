import { z } from "zod";
import type { Verdict } from "@/lib/schema";

export class InvalidInputError extends Error {
  constructor(public readonly issues: z.core.$ZodIssue[]) {
    super(issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    this.name = "InvalidInputError";
  }
}

export function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const r = schema.safeParse(value);
  if (!r.success) throw new InvalidInputError(r.error.issues);
  return r.data;
}

const RANK: Record<Verdict, number> = { ok: 0, cant_tell: 1, may_break: 2 };
export const worse = (a: Verdict, b: Verdict): Verdict => (RANK[a] >= RANK[b] ? a : b);
export const worstOf = (vs: Verdict[]): Verdict => vs.reduce<Verdict>((acc, v) => worse(acc, v), "ok");

/** A pointer to the federal child-labor pages, for notes that aren't about one rule. */
export const FEDERAL_PAGE = "https://www.dol.gov/agencies/whd/state/child-labor";
export const WHERE_TO_ASK = "https://www.dol.gov/agencies/whd/state/contacts";
