import { pageMeta } from "@/lib/pageMeta";
import { MorePage } from "@/components/pages/InfoPages";

export const metadata = pageMeta("es", "more");

export default function Page() {
  return <MorePage lang="es" />;
}
