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
      <SubmitButton className="self-start">Sortear</SubmitButton>
      {drawn ? (
        <div role="status" className="flex flex-col gap-1 rounded-card border border-warning bg-warning-tint px-3 py-3">
          {drawn.title ? <strong className="break-words">{drawn.title}</strong> : null}
          {drawn.text ? <p className="whitespace-pre-wrap break-words">{drawn.text}</p> : null}
          {drawn.foot ? <span className="text-meta text-muted">{drawn.foot}</span> : null}
        </div>
      ) : null}
    </form>
  );
}
