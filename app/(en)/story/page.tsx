import { pageMeta } from "@/lib/pageMeta";
import { StoryPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("en", "story");

export default function Page() {
  return <StoryPage lang="en" />;
}
