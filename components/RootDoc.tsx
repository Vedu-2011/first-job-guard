import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { body, display } from "@/lib/fonts";
import type { Lang } from "@/lib/i18n";
import { INTRO_WAIT_SCRIPT, Motion } from "./Motion";

export const viewport: Viewport = { themeColor: "#FFD43B", width: "device-width", initialScale: 1 };

export function rootMetadata(lang: Lang): Metadata {
  const en = lang === "en";
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3070"),
    title: { default: en ? "First Job Guard — your boss has rules too" : "First Job Guard — tu jefe también tiene reglas", template: "%s · First Job Guard" },
    description: en
      ? "Teens: snap your schedule or paystub and see if your hours and pay follow the law for your age. Free, no sign-up, photos never saved."
      : "Jóvenes: toma una foto de tu horario o talón de pago y mira si tus horas y tu pago siguen la ley para tu edad. Gratis, sin registro.",
    applicationName: "First Job Guard",
    appleWebApp: { capable: true, title: "Job Guard", statusBarStyle: "default" },
    openGraph: { images: ["/icons/og.png"], type: "website" },
    alternates: { languages: { en: "/", es: "/es" } },
  };
}

export function RootDoc({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_WAIT_SCRIPT }} />
      </head>
      <body>
        {children}
        <Motion />
      </body>
    </html>
  );
}
