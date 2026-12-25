import { pageMeta } from "@/lib/pageMeta";
import { PressurePage } from "@/components/pages/PressurePage";

export const metadata = pageMeta("es", "pushed");

export default function Page() {
  return <PressurePage lang="es" />;
}
