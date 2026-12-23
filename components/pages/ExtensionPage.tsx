import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import { PageBody } from "./simple";
import { EXT_COPY } from "./extensionCopy";
import { ListingResult } from "./PhotoListingResults";

export const EXT_ZIP = "/extension/first-job-guard-extension.zip";

/** How to get the Chrome extension: download, install steps, two real screenshots, privacy. */
export function ExtensionPage({ lang }: { lang: Lang }) {
  const c = EXT_COPY[lang];
  const d = t(lang);
  const shots: [string, string, number][] = [
    ["/extension/shot-hazard.png", c.shotHazard, 1194],
    ["/extension/shot-ok.png", c.shotOk, 757],
  ];
  return (
    <PageBody lang={lang} path="/extension" wide>
      <div className="stack-20">
        <div className="page-head">
          <h1 className="h1">{c.title}</h1>
          <p style={{ maxWidth: "60ch" }}>{c.sub}</p>
        </div>
        <div className="btn-row">
          <a className="btn btn-ink" href={EXT_ZIP} download style={{ maxWidth: 420 }}>{c.download}</a>
        </div>
        <p className="small muted">{c.size}</p>

        <section className="stack-12" aria-labelledby="install">
          <h2 id="install" className="h2">{c.stepsTitle}</h2>
          <ol className="steps" style={{ listStyle: "none", padding: 0 }}>
            {c.steps.map(([b, x], i) => (
              <li className="step" key={b}><span className="n" aria-hidden="true">{i + 1}</span><span><b>{b}</b>{x}</span></li>
            ))}
          </ol>
          <p className="small muted">{c.paste}</p>
        </section>

        <section className="stack-12" aria-labelledby="shots">
          <h2 id="shots" className="h2">{c.shotsTitle}</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
            {shots.map(([src, cap, h]) => (
              <figure key={src} className="card stack-12" style={{ width: "100%", maxWidth: 420 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot, exact pixels wanted */}
                <img src={src} alt={cap} width={380} height={h} loading="lazy" style={{ width: "100%", height: "auto", borderRadius: 16, display: "block" }} />
                <figcaption className="small">{cap}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="stack-12" aria-labelledby="how">
          <h2 id="how" className="h2">{c.howTitle}</h2>
          <ul className="stack" style={{ paddingLeft: 20, maxWidth: "65ch" }}>{c.how.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>

        <section className="stack read" aria-labelledby="tested">
          <h2 id="tested" className="h2">{c.testedTitle}</h2>
          <ListingResult lang={lang} />
        </section>

        <section className="tint stack" aria-labelledby="privacy">
          <h2 id="privacy" className="h2">{c.privacyTitle}</h2>
          <p style={{ maxWidth: "65ch" }}>{c.privacy}</p>
        </section>
        <p className="small muted">{d.disclaimer}</p>
      </div>
    </PageBody>
  );
}
