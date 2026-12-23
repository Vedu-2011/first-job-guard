import type { ReactNode } from "react";
import "../globals.css";
import "../home.css";
import { RootDoc, rootMetadata } from "@/components/RootDoc";

export { viewport } from "@/components/RootDoc";
export const metadata = rootMetadata("es");

export default function EsLayout({ children }: { children: ReactNode }) {
  return <RootDoc lang="es">{children}</RootDoc>;
}
