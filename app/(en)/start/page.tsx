import { pageMeta } from "@/lib/pageMeta";
import { StartPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("en", "start");

export default function Page() {
  return <StartPage lang="en" />;
}
