import { pageMeta } from "@/lib/pageMeta";
import { ExtensionPage } from "@/components/pages/ExtensionPage";

export const metadata = pageMeta("es", "extension");

export default function Page() {
  return <ExtensionPage lang="es" />;
}
