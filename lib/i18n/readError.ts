import type { ReadError } from "@/lib/schema/read";

/** The words each reader (photo or story) uses when it can't answer. */
export interface ReadErrorCopy {
  unreadable: string;
  dailyCap: string;
  rateLimited: string;
  offline: string;
  error: string;
}

/** One line for each reader error, so a "slow down" answer says to wait instead of "something went wrong". */
export function readErrorText(error: ReadError, c: ReadErrorCopy): string {
  switch (error) {
    case "unreadable": return c.unreadable;
    case "daily_cap": return c.dailyCap;
    case "rate_limited": return c.rateLimited;
    case "offline": return c.offline;
    default: return c.error;
  }
}
