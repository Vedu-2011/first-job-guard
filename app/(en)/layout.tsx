import type { ReactNode } from "react";
import "../globals.css";
import "../home.css";
import { RootDoc, rootMetadata } from "@/components/RootDoc";

export { viewport } from "@/components/RootDoc";
export const metadata = rootMetadata("en");

export default function EnLayout({ children }: { children: ReactNode }) {
  return <RootDoc lang="en">{children}</RootDoc>;
}
