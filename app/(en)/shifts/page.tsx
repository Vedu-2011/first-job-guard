import { pageMeta } from "@/lib/pageMeta";
import { ShiftsPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("en", "shifts");

export default function Page() {
  return <ShiftsPage lang="en" />;
}
