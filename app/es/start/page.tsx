import { pageMeta } from "@/lib/pageMeta";
import { StartPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("es", "start");

export default function Page() {
  return <StartPage lang="es" />;
}
