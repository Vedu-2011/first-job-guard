import type { Lang } from "@/lib/i18n";

/** Only a versioned read marker; no profile, finding, draft or choice is saved. */
export const beforeSendKey = (lang: Lang) => `fjg.before-send.v1.${lang}`;

export function hasReadBeforeSend(lang: Lang): boolean {
  try {
    const key = beforeSendKey(lang);
    if (window.localStorage.getItem(key) !== "read") return false;
    // Read-only or full storage must use the full notice too.
    window.localStorage.setItem(key, "read");
    return true;
  } catch {
    return false;
  }
}

export function rememberBeforeSend(lang: Lang): boolean {
  try {
    const key = beforeSendKey(lang);
    window.localStorage.setItem(key, "read");
    return window.localStorage.getItem(key) === "read";
  } catch {
    return false;
  }
}
