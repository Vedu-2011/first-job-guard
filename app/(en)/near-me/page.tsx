import { pageMeta } from "@/lib/pageMeta";
import { NearMePage } from "@/components/pages/AppPages";

export const metadata = pageMeta("en", "near-me");

export default function Page() {
  return <NearMePage lang="en" />;
}
