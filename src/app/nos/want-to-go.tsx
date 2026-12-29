"use client";

import { startTransition, useOptimistic } from "react";
import { pill } from "@/components/button";
import { formOf } from "@/components/delete-form";
import { OFFLINE, useSay } from "@/components/done-line";
import { Icon } from "@/components/icons";
import { wantToGo } from "./actions";

const change = (id: string, on: boolean) => wantToGo(null, formOf({ id, on: on ? "1" : "0" })).then((e) => (typeof e === "string" ? e : null));

/** "Quero ir" of a place: said, and changed with one press. */
export function WantToGo({ id, on }: { id: string; on: boolean }) {
  const say = useSay();
  const [now, set] = useOptimistic(on);
  const press = () =>
    startTransition(async () => {
      set(!on);
      const error = await change(id, !on).catch(() => OFFLINE);
      say(error ? { error } : { text: on ? "Saiu de “Quero ir”." : "Está em “Quero ir”.", undo: () => change(id, on) });
    });
  return (
    <button type="button" aria-pressed={now} onClick={press} className={`${pill(now)} gap-1.5`}>
      {now ? <Icon name="check" size={18} stroke={3} /> : null}
      Quero ir
    </button>
  );
}
