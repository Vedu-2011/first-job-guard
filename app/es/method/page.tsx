import { pageMeta } from "@/lib/pageMeta";
import { MethodPage } from "@/components/pages/InfoPages";

export const metadata = pageMeta("es", "method");

export default function Page() {
  return <MethodPage lang="es" />;
}
