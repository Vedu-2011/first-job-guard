import { pageMeta } from "@/lib/pageMeta";
import { NearMePage } from "@/components/pages/AppPages";

export const metadata = pageMeta("es", "near-me");

export default function Page() {
  return <NearMePage lang="es" />;
}
