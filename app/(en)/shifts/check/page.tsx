import { pageMeta } from "@/lib/pageMeta";
import { CheckPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("en", "check");

export default function Page() {
  return <CheckPage lang="en" />;
}
