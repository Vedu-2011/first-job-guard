import { pageMeta } from "@/lib/pageMeta";
import { ShiftsPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("es", "shifts");

export default function Page() {
  return <ShiftsPage lang="es" />;
}
