import { pageMeta } from "@/lib/pageMeta";
import { ResearchPage } from "@/components/pages/InfoPages";

export const metadata = pageMeta("es", "research");

export default function Page() {
  return <ResearchPage lang="es" />;
}
