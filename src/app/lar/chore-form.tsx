"use client";

import { useContext, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { button } from "@/components/button";
import { useCloseSheet, useLeaveSheet } from "@/components/dialog";
import { Field, Select, inputClass, lineClass, pairClass, sideClass } from "@/components/fields";
import { InPane } from "@/components/pane";
import { useProblems } from "@/components/problems";
import { Surface } from "@/components/surface";
import { isChanged } from "@/components/unsaved";
import type { Chore, HouseMember } from "@/lib/house";

const YES_NO = { "1": "Sim", "0": "Não" };

/** "Quem faz": a fixed owner does not keep the other from doing it. */
export function WhoDoes({ members, value = null }: { members: HouseMember[]; value?: string | null }) {
  return (
    <Field label="Quem faz">
      <Select name="assigned_to" options={Object.fromEntries(members.map((m) => [m.id, m.display_name]))} value={value} empty="Revezamos" />
    </Field>
  );
}

/** Who did a chore, and the day. */
export type Registered = { by: string; on: string };

/**
 * "Registrar como feita", over the fields of a chore: who did it, when that is not the person who looks, and the day. It is
 * a form of its own, which stands outside the one that edits, as one inside another is not HTML: its fields say whose they
 * are (`form`). With something changed in the other it asks first, as both go when it is sent.
 */
export function RegisterDone({ members, userId, today, send }: { members: HouseMember[]; userId: string; today: string; send: (sent: Registered) => void }) {
  const id = useId();
  const box = useRef<HTMLElement>(null);
  const [form, beside] = [useRef<HTMLFormElement>(null), useContext(InPane)];
  const [close, leave] = [useCloseSheet(), useLeaveSheet()];
  const { check, said } = useProblems();
  const [changed, setChanged] = useState(false);

  const typed = (): Registered => {
    const sent = new FormData(form.current!);
    return { by: String(sent.get("by")), on: String(sent.get("on")) };
  };
  const go = () => {
    const sent = typed();
    setChanged(false);
    // Beside a list it stays, until its line leaves.
    if (!beside) close();
    send(sent);
  };
  return (
    <Surface ref={box} as="section" on="well" data-unsaved={changed ? "" : undefined} onInput={() => setChanged(typed().by !== userId || typed().on !== today)} className="flex shrink-0 flex-col gap-2">
      <h3>Registrar como feita</h3>
      <div className={sideClass}>
        <Field label="Quem fez">
          <select name="by" form={id} defaultValue={userId} className={lineClass}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.display_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Dia">
          <input type="date" name="on" form={id} required max={today} defaultValue={today} className={lineClass} />
        </Field>
      </div>
      <button type="submit" form={id} className={`${button.tonal} self-end`}>
        Registrar
      </button>
      {said}
      {createPortal(
        <form
          ref={form}
          id={id}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            // Not of the form that it stands in, on the page.
            e.stopPropagation();
            if (!check(e)) return;
            const edits = box.current?.closest("form");
            if (edits && isChanged(edits)) leave(go);
            else go();
          }}
        />,
        document.body,
      )}
    </Surface>
  );
}

/** What a chore's dialog edits, made in the browser when it opens, so that a list does not carry a form for each line. `owner`: who always does it. `focus`: the field that it opens on, when it is not the first. */
export function ChoreFields({ c, members, owner = null, focus }: { c: Chore; members: HouseMember[]; owner?: string | null; focus?: "every_days" }) {
  return (
    <>
      <input type="hidden" name="id" value={c.chore_id} />
      <Field label="Tarefa">
        <input name="title" defaultValue={c.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="A cada quantos dias">
          <input data-focus={focus ? "" : undefined} type="number" name="every_days" defaultValue={c.every_days} required min={1} max={730} className={inputClass} />
        </Field>
        <Field label="Próximo vencimento">
          <input type="date" name="next_due_on" defaultValue={c.next_due_on} required className={inputClass} />
        </Field>
        <WhoDoes members={members} value={owner} />
        <Field label="Ativa">
          <Select name="is_active" options={YES_NO} value={c.is_active ? "1" : "0"} />
        </Field>
        <p className="col-span-full text-meta text-muted">“Vez de” e “costuma ser” vêm do histórico de quem fez. Para fixar, escolha quem faz.</p>
      </div>
    </>
  );
}
