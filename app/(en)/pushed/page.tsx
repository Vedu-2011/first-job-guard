import { pageMeta } from "@/lib/pageMeta";
import { PressurePage } from "@/components/pages/PressurePage";

export const metadata = pageMeta("en", "pushed");

export default function Page() {
  return <PressurePage lang="en" />;
}
