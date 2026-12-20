import { pageMeta } from "@/lib/pageMeta";
import { ResearchPage } from "@/components/pages/InfoPages";

export const metadata = pageMeta("en", "research");

export default function Page() {
  return <ResearchPage lang="en" />;
}
