import { pageMeta } from "@/lib/pageMeta";
import { ActPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("es", "act");

export default function Page() {
  return <ActPage lang="es" />;
}
