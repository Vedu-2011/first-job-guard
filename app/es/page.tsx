import type { Metadata } from "next";
import { HomePage } from "@/components/pages/HomePage";

export const metadata: Metadata = { alternates: { canonical: "/es", languages: { en: "/", es: "/es" } } };

export default function Page() { return <HomePage lang="es" />; }
