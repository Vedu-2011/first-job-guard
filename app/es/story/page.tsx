import { pageMeta } from "@/lib/pageMeta";
import { StoryPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("es", "story");

export default function Page() {
  return <StoryPage lang="es" />;
}
