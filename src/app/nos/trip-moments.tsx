"use client";

import { yearHref } from "@/lib/year-review";
import { sending } from "@/components/delete-form";
import { NoticeForm } from "@/components/notice-form";
import { Opener } from "@/components/sheet";
import { SubmitButton } from "@/components/submit-button";
import { deleteMoment, keepMoment } from "./actions";

/**
 * "Guardar um momento" from the page of a trip, which stays on the screen and shows it. `days`: those of the trip; a moment
 * of another day is not there, and the line that says it was kept leads to its year. `pill`: it is what the page creates.
 */
export function KeepMoment({ days, pill = false, children }: { days: { from: string; to: string }; pill?: boolean; children: React.ReactNode }) {
  return (
    <Opener dock={pill ? "main" : null} look="tonal" short="Momento" label="Guardar um momento">
      <NoticeForm
        action={async (_, form) => {
          const kept = await keepMoment(form);
          if ("error" in kept) return kept;
          const here = days.from <= kept.date && kept.date <= days.to;
          const more = here ? undefined : { label: "Ver no ano", href: yearHref(Number(kept.date.slice(0, 4))) };
          return { done: { text: here ? "Momento guardado." : "Momento guardado, fora dos dias da viagem.", more, undo: sending(deleteMoment, { id: kept.id }) } };
        }}
        submit={<SubmitButton className="self-end">Guardar</SubmitButton>}
      >
        {children}
      </NoticeForm>
    </Opener>
  );
}
