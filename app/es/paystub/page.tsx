import { pageMeta } from "@/lib/pageMeta";
import { PaystubPage } from "@/components/pages/AppPages";

export const metadata = pageMeta("es", "paystub");

export default function Page() {
  return <PaystubPage lang="es" />;
}
