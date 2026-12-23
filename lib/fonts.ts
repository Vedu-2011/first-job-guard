import { Archivo, Archivo_Black } from "next/font/google";

/** DESIGN-GUIDE section 6: Archivo Black (display) + Archivo (text, width axis for punched time-card figures). */
export const display = Archivo_Black({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-display", display: "swap" });
export const body = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-body", display: "swap" });
