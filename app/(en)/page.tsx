import { HomePage } from "@/components/pages/HomePage";
import { pageAddress } from "@/lib/pageMeta";

export const metadata = pageAddress("en", "");

export default function Page() { return <HomePage lang="en" />; }
