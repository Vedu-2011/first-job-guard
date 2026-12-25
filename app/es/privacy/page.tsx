import { pageMeta } from "@/lib/pageMeta";
import { PrivacyPage } from "@/components/pages/PrivacyPage";

export const metadata = pageMeta("es", "privacy");

export default function Page() {
  return <PrivacyPage lang="es" />;
}
