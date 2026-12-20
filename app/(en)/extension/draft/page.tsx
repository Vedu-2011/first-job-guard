import type { Metadata } from "next";
import { pageMeta } from "@/lib/pageMeta";
import { ExtensionDraftPage } from "@/components/pages/AppPages";

// The draft link carries one person's check, so search engines should not keep it.
export const metadata: Metadata = { ...pageMeta("en", "extension-draft"), robots: { index: false } };

export default function Page() {
  return <ExtensionDraftPage lang="en" />;
}
