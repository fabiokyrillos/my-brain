"use client";

import { useState, useSyncExternalStore } from "react";
import { yearHref } from "@/lib/year-review";
import { button } from "@/components/button";
import { sending } from "@/components/delete-form";
import { NoticeForm } from "@/components/notice-form";
import { Opener } from "@/components/sheet";
import { SubmitButton } from "@/components/submit-button";
import { deleteMoment, keepMoment } from "./actions";

/** The moments kept from the page of a trip since the app was opened: each is in sight there wherever its day falls. */
let kept: ReadonlySet<string> = new Set();
const NONE: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/** The papers of a trip, in their order: the `first` ones, those just kept, and the others once they are asked for. */
export function TripPapers({ papers, first }: { papers: { id: string; paper: React.ReactNode }[]; first: number }) {
  const now = useSyncExternalStore(listen, () => kept, () => NONE);
  const [all, setAll] = useState(false);
  const few = papers.filter((p, i) => i < first || now.has(p.id));
  return (
    <>
      <ul className="-mx-(--gutter) grid gap-4 overflow-x-clip px-(--gutter) py-1">
        {(all ? papers : few).map((p) => (
          <li key={p.id} className="min-w-0">
            {p.paper}
          </li>
        ))}
      </ul>
      {few.length < papers.length ? (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`self-start ${button.tonal}`}>
          {all ? "Ver menos" : `Ver todos os ${papers.length}`}
        </button>
      ) : null}
    </>
  );
}

/**
 * "Guardar um momento" from the page of a trip, which stays on the screen and shows it. `days`: those of the trip; a moment
 * of another day is not there, and the line that says it was kept leads to its year. `pill`: it is what the page creates.
 */
export function KeepMoment({ days, pill = false, children }: { days: { from: string; to: string }; pill?: boolean; children: React.ReactNode }) {
  return (
    <Opener dock={pill ? "main" : null} look="tonal" short="Momento" label="Guardar um momento">
      <NoticeForm
        action={async (_, form) => {
          const saved = await keepMoment(form);
          if ("error" in saved) return saved;
          kept = new Set([...kept, saved.id]);
          for (const tell of listeners) tell();
          const here = days.from <= saved.date && saved.date <= days.to;
          const more = here ? undefined : { label: "Ver no ano", href: yearHref(Number(saved.date.slice(0, 4))) };
          return { done: { text: here ? "Momento guardado." : "Momento guardado, fora dos dias da viagem.", more, undo: sending(deleteMoment, { id: saved.id }) } };
        }}
        submit={<SubmitButton className="self-end">Guardar</SubmitButton>}
      >
        {children}
      </NoticeForm>
    </Opener>
  );
}
