// Writes the thin route files for English (app/(en)) and Spanish (app/es). Run: node scripts/make-routes.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROUTES = [
  ["start", "StartPage", "AppPages"],
  ["shifts", "ShiftsPage", "AppPages"],
  ["shifts/check", "CheckPage", "AppPages"],
  ["paystub", "PaystubPage", "AppPages"],
  ["act", "ActPage", "AppPages"],
  ["near-me", "NearMePage", "AppPages"],
  ["method", "MethodPage", "InfoPages"],
  ["research", "ResearchPage", "InfoPages"],
  ["about", "AboutPage", "InfoPages"],
  ["more", "MorePage", "InfoPages"],
  ["privacy", "PrivacyPage", "PrivacyPage"],
];
for (const [dir, lang] of [["app/(en)", "en"], ["app/es", "es"]]) {
  for (const [route, comp, file] of ROUTES) {
    const folder = join(process.cwd(), dir, route);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "page.tsx"),
      `import { ${comp} } from "@/components/pages/${file}";\n\nexport default function Page() {\n  return <${comp} lang="${lang}" />;\n}\n`);
  }
}
console.log(`${ROUTES.length * 2} route files written`);
