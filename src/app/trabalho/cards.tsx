import Link from "next/link";
import { GroupFold } from "@/components/fold";
import { LinkPending } from "@/components/link-pending";
import { Surface, holdsFocus } from "@/components/surface";
import { LOOSE, type Overview, type Place, cardLine, demandsOpen, workHref } from "@/lib/work";

/**
 * The companies, a card each: how much is open and one line of what matters most. Pressed, the page is of it alone;
 * pressed again, of all of them. One that the member works for no more is behind a fold, and what has no company comes last.
 */
export function Companies({ cards, ended, asked, today, tz }: { cards: Overview[]; ended: Overview[]; asked: Place; today: string; tz: string }) {
  const grid = (all: Overview[]) => (
    <ul aria-label="Empresas" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(9rem,(100%-0.75rem)/2)),1fr))] gap-3">
      {all.map((o) => (
        <CompanyCard key={o.company_id ?? LOOSE} of={o} asked={asked} today={today} tz={tz} />
      ))}
    </ul>
  );
  return (
    <section className="flex min-w-0 flex-col gap-3 narrow:order-1">
      <h2 className="sr-only">Empresas</h2>
      {cards.length > 0 ? grid(cards) : null}
      {ended.length > 0 ? (
        <GroupFold title="Onde não trabalho mais" count={ended.length} open={ended.some((o) => o.company_id === asked.company)}>
          <div className="pt-2">{grid(ended)}</div>
        </GroupFold>
      ) : null}
    </section>
  );
}

function CompanyCard({ of: o, asked, today, tz }: { of: Overview; asked: Place; today: string; tz: string }) {
  const id = o.company_id ?? LOOSE;
  const chosen = asked.company === id;
  const line = cardLine(o, today, tz);
  return (
    <Surface as="li" on={chosen ? "panel" : "card"} room="p-4" pressable className={`flex min-w-0 flex-col ${holdsFocus} ${chosen ? "rounded-card!" : ""}`}>
      <h3 className="line-clamp-2 text-label wrap-anywhere">
        <Link href={workHref({ company: chosen ? null : id, view: asked.view })} scroll={false} aria-current={chosen ? "true" : undefined} className="stretch outline-none">
          {o.company ?? "Sem empresa"}
          <span className="sr-only">, {demandsOpen(o.open)}</span>
          <LinkPending />
        </Link>
      </h3>
      <p aria-hidden className="mt-auto pt-1">
        <span className="font-display text-figure-l">{o.open}</span> <span className="text-meta text-muted">{o.open === 1 ? "aberta" : "abertas"}</span>
      </p>
      <p className={`text-meta wrap-anywhere ${line.late ? `font-semibold ${chosen ? "text-sun" : "text-danger"}` : "text-muted"}`}>{line.text}</p>
    </Surface>
  );
}
