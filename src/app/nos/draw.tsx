"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { draw } from "./actions";

/** "Sortear": one moment from the year's jar, at random. */
export function Draw({ year }: { year: number }) {
  const [drawn, run] = useActionState(draw, null);
  return (
    <form action={run} className="flex flex-col gap-2">
      <input type="hidden" name="year" value={year} />
      <SubmitButton className="self-start rounded-md bg-neutral-900 px-4 py-1.5 text-white">Sortear</SubmitButton>
      {drawn ? (
        <div role="status" className="flex flex-col gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-3">
          {drawn.title ? <strong className="break-words">{drawn.title}</strong> : null}
          {drawn.text ? <p className="whitespace-pre-wrap break-words">{drawn.text}</p> : null}
          {drawn.foot ? <span className="text-xs text-neutral-600">{drawn.foot}</span> : null}
        </div>
      ) : null}
    </form>
  );
}
