import { pageMeta } from "@/lib/pageMeta";
import { AboutPage } from "@/components/pages/InfoPages";

export const metadata = pageMeta("es", "about");

export default function Page() {
  return <AboutPage lang="es" />;
}
