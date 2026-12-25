import localFont from "next/font/local";

// Latin letters only (that covers English and Spanish): the Latin files Google Fonts serves, license in app/fonts/OFL.txt.
// Any other letter uses the fonts already on the device. Next.js reads these calls while it builds, so each range is written out.
// Each "… Fallback" is the device font shown while a file loads, sized to match it in app/fonts/fallback.css.

/** DESIGN-GUIDE section 6: Archivo Black (display) + Archivo (text, width axis for punched time-card figures). */
export const display = localFont({
  src: "../app/fonts/archivo-black-latin.woff2",
  weight: "400",
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["Archivo Black Fallback"],
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
export const body = localFont({
  src: "../app/fonts/archivo-latin.woff2",
  weight: "100 900",
  variable: "--font-body",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["Archivo Fallback"],
  declarations: [{ prop: "font-stretch", value: "62% 125%" }, { prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
