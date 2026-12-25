import { HomePage } from "@/components/pages/HomePage";
import { pageAddress } from "@/lib/pageMeta";

export const metadata = pageAddress("es", "");

export default function Page() { return <HomePage lang="es" />; }
