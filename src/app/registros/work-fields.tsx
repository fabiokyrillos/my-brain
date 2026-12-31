"use client";

import { useEffect, useRef, useState } from "react";
import { Field, Select, inputClass, lineClass, pairClass } from "@/components/fields";
import { AREA_KEYS, KIND_KEYS, oneOf } from "@/lib/vocab";
import { NAME_MAX, isDemand, isOfWork, whatGoes } from "@/lib/work";

/** What a record of work says besides: `companies`, those to choose from, by their id. */
export type AtWork = { company: string | null; asker: string; due: string | null; meeting: boolean; done: boolean; companies: Record<string, string> };

type Says = { area: string | null; kind: string; visibility: string };

/** What the form says at each moment of the area, the kind and whose the record is, which are fields of other parts of it. */
function useSays(first: Says) {
  const at = useRef<HTMLDivElement>(null);
  const [says, setSays] = useState(first);
  useEffect(() => {
    const form = at.current?.closest("form");
    if (!form) return;
    const read = () => {
      const now = new FormData(form);
      setSays({ area: oneOf(AREA_KEYS, now.get("area")), kind: oneOf(KIND_KEYS, now.get("kind")) ?? "note", visibility: now.get("visibility") === "household" ? "household" : "private" });
    };
    read();
    form.addEventListener("change", read);
    return () => form.removeEventListener("change", read);
  }, []);
  return { at, says };
}

/** Of a record of work: its company, and, when it was asked or promised, who asked and until when. Nothing for any other. */
export function WorkFields({ work: w, ...first }: { work: AtWork } & Says) {
  const { at, says } = useSays(first);
  const shown = isOfWork(says);
  return (
    <div ref={at} className="flex min-w-0 flex-col gap-3 empty:hidden">
      {shown && Object.keys(w.companies).length > 0 ? (
        <Field label="Empresa">
          <Select name="company_id" options={w.companies} value={w.company} empty="Sem empresa" />
        </Field>
      ) : null}
      {shown && isDemand(says.kind) ? (
        <div className={pairClass}>
          <Field label="Quem pediu (opcional)">
            <input name="asker" maxLength={NAME_MAX} autoComplete="off" defaultValue={w.asker} className={inputClass} />
          </Field>
          <Field label="Até quando (opcional)">
            <input type="date" name="due_on" min="2000-01-01" max="2199-12-31" defaultValue={w.due ?? ""} className={lineClass} />
          </Field>
        </div>
      ) : null}
    </div>
  );
}

/** What of work the record is about to lose, said before it is saved, beside what makes it so. */
export function WorkGoes({ work: w, ...first }: { work: AtWork } & Says) {
  const { at, says } = useSays(first);
  const goes = whatGoes({ company: Boolean(w.company), asker: Boolean(w.asker), meeting: w.meeting, due: Boolean(w.due), done: w.done }, says);
  return (
    <div ref={at} role="status" className="text-meta text-warning empty:hidden">
      {goes}
    </div>
  );
}
