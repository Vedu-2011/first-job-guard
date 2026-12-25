import { pageMeta } from "@/lib/pageMeta";
import { PrivacyPage } from "@/components/pages/PrivacyPage";

export const metadata = pageMeta("en", "privacy");

export default function Page() {
  return <PrivacyPage lang="en" />;
}
