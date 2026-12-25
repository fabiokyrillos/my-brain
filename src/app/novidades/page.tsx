import type { Metadata } from "next";
import { type Release, SIZES, type Size, releasesIn } from "@/lib/releases";
import { requireSession } from "@/lib/session";
import { BackLink } from "@/components/back-link";
import { Cards, VersionCard } from "@/components/card";
import { Fold } from "@/components/disclosure";
import { Page, PageHead } from "@/components/page";
import { Surface } from "@/components/surface";
import { NewsSeen } from "@/components/version";

export const metadata: Metadata = { title: "Novidades · My Brain" };

/** CHANGELOG.md as it was when the app was built (next.config.ts). */
const RELEASES = releasesIn(process.env.APP_CHANGELOG ?? "");
const SHOWN = 5;

/** What each size means, and a number of that size, with the part that moves apart from the rest. */
const HOW: Record<Size, { means: string; number: [string, string, string] }> = {
  grande: { means: "muda o jeito de usar o app.", number: ["", "2", ".0.0"] },
  média: { means: "algo novo que você pode fazer.", number: ["2.", "5", ".0"] },
  pequena: { means: "correção ou acabamento.", number: ["2.4.", "1", ""] },
};

/** What changed in each version of the app, newest first. */
export default async function NewsPage() {
  await requireSession();
  const version = process.env.APP_VERSION;
  const cards = (releases: Release[]) => (
    <Cards one>
      {releases.map((r) => (
        <VersionCard key={r.version} {...r} current={r.version === version} />
      ))}
    </Cards>
  );

  return (
    <Page>
      <NewsSeen />
      <div className="flex flex-col gap-1">
        <PageHead title="Novidades" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} />
        <p className="text-muted">
          Você está na versão <strong className="font-semibold text-ink">{version}</strong>.
        </p>
      </div>
      <div className="flex max-w-2xl flex-col gap-6">
        <div className="flex flex-col gap-2.5">
          {cards(RELEASES.slice(0, SHOWN))}
          {RELEASES.length > SHOWN ? (
            <Fold list label="Versões anteriores" less="Esconder as versões anteriores">
              {cards(RELEASES.slice(SHOWN))}
            </Fold>
          ) : null}
        </div>
        <Surface as="section" on="well" className="flex flex-col gap-3">
          <h2>Como ler o número</h2>
          <ul className="flex flex-col gap-2">
            {SIZES.map((size) => {
              const [before, moves, after] = HOW[size].number;
              return (
                <li key={size} className="flex flex-wrap items-baseline gap-x-3">
                  <span className="w-14 shrink-0 text-muted">
                    {before}
                    <strong className="font-semibold text-ink underline decoration-2 underline-offset-4">{moves}</strong>
                    {after}
                  </span>
                  <span className="min-w-0 flex-1 basis-40 wrap-anywhere">
                    <strong className="font-semibold">{size}</strong>: {HOW[size].means}
                  </span>
                </li>
              );
            })}
          </ul>
        </Surface>
      </div>
    </Page>
  );
}
