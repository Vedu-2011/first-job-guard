import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { body, display } from "@/lib/fonts";
import type { Lang } from "@/lib/i18n";
import { OG_IMAGE, SITE_URL } from "@/lib/pageMeta";
import { INTRO_WAIT_SCRIPT, Motion } from "./Motion";

export const viewport: Viewport = { themeColor: "#FFD43B", width: "device-width", initialScale: 1 };

export function rootMetadata(lang: Lang): Metadata {
  const en = lang === "en";
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: en ? "First Job Guard — your boss has rules too" : "First Job Guard — tu jefe también tiene reglas", template: "%s · First Job Guard" },
    description: en
      ? "Teens: snap your schedule or paystub and see if your hours and pay follow the law for your age. Free, no sign-up, and I never save your photos."
      : "Jóvenes: toma una foto de tu horario o talón de pago y mira si tus horas y tu pago siguen la ley para tu edad. Gratis, sin registrarte, y nunca guardo tus fotos.",
    applicationName: "First Job Guard",
    appleWebApp: { capable: true, title: "Job Guard", statusBarStyle: "default" },
    openGraph: { images: [OG_IMAGE], type: "website", siteName: "First Job Guard", locale: en ? "en_US" : "es_US" },
    twitter: { card: "summary_large_image", images: [OG_IMAGE] },
    alternates: { languages: { en: "/", es: "/es" } },
  };
}

export function RootDoc({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: INTRO_WAIT_SCRIPT }} />
        {children}
        <Motion />
      </body>
    </html>
  );
}
