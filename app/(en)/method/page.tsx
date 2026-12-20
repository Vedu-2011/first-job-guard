import { pageMeta } from "@/lib/pageMeta";
import { MethodPage } from "@/components/pages/InfoPages";

export const metadata = pageMeta("en", "method");

export default function Page() {
  return <MethodPage lang="en" />;
}
