"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { OFFLINE } from "@/components/done-line";
import { type Draw as DrawnMoment, draw } from "./actions";

/** "Sortear": one moment from the year's jar, at random. */
export function Draw({ year }: { year: number }) {
  const [drawn, run] = useActionState((last: DrawnMoment, form: FormData): Promise<DrawnMoment> => draw(last, form).catch(() => ({ text: OFFLINE })), null);
  return (
    <form action={run} className="flex flex-col gap-2">
      <input type="hidden" name="year" value={year} />
      <SubmitButton className="self-start">Sortear</SubmitButton>
      {drawn ? (
        <div role="status" className="flex flex-col gap-1 rounded-card bg-white p-4 wrap-anywhere">
          {drawn.title ? <strong className="font-bold">{drawn.title}</strong> : null}
          {drawn.text ? <p className="whitespace-pre-wrap">{drawn.text}</p> : null}
          {drawn.foot ? <span className="text-meta text-muted">{drawn.foot}</span> : null}
        </div>
      ) : null}
    </form>
  );
}
