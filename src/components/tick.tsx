"use client";

import { useOptimistic, useRef, useTransition } from "react";
import { completeReminder, putNoteBack, tickOff } from "@/app/actions";
import { markBought, markDone, returnToList, undoDone } from "@/app/lar/actions";
import { reopenReminder, updateReminder } from "@/app/lembretes/actions";
import { markJar } from "@/app/nos/actions";
import { setTipStatus } from "@/app/nos/tip-actions";
import { button as looks } from "./button";
import { OFFLINE, useSay } from "./done-line";
import { Icon } from "./icons";
import { useLeave } from "./leave";

/** What an action reads, from plain values. */
export const formOf = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

/** `undo`: how it is taken back, when it can be. */
export type Outcome = { error: string } | { undo?: () => Promise<string | null> };

/** What each kind of item does when it is ticked, what the page says then, and how it is put back. */
const KINDS = {
  note: {
    text: "Nota concluída",
    async run(id: string): Promise<Outcome> {
      await tickOff(id);
      return { undo: () => putNoteBack(null, formOf({ id })) };
    },
  },
  reminder: {
    text: "Lembrete concluído",
    async run(id: string): Promise<Outcome> {
      const done = await completeReminder(id);
      if ("error" in done) return done;
      // Completing a recurring reminder moves its date: going back is putting the old one in its place.
      const { was } = done;
      return { undo: () => (was ? updateReminder(null, formOf({ id, ...was })) : reopenReminder(null, formOf({ id }))) };
    },
  },
  chore: {
    text: "Tarefa registrada",
    async run(id: string): Promise<Outcome> {
      const done = await markDone(null, formOf({ id }));
      return "error" in done ? done : { undo: () => undoDone(null, formOf({ id: done.completion })) };
    },
  },
  tip: {
    text: "Dica feita",
    async run(id: string): Promise<Outcome> {
      const error = await setTipStatus(null, formOf({ id, status: "done" }));
      return error ? { error } : { undo: () => setTipStatus(null, formOf({ id, status: "want" })) };
    },
  },
  item: {
    text: "Item comprado",
    async run(id: string): Promise<Outcome> {
      const error = await markBought(null, formOf({ id }));
      return error ? { error } : { undo: () => returnToList(null, formOf({ id })) };
    },
  },
};

/** The control for "done", everywhere: a ring that fills. `name`: what it is called, when it is not "Concluir: …". */
export function TickButton({ title, name = `Concluir: ${title}`, checked, onPress, id, ref }: { title: string; name?: string; checked: boolean; onPress: () => void; id?: string; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      data-tick={id}
      aria-label={name}
      aria-pressed={checked}
      onClick={onPress}
      className="relative z-1 grid size-11 place-items-center rounded-full"
    >
      <span className={`grid size-7 place-items-center rounded-full border-2 border-ink transition-colors ${checked ? "bg-ink text-accent" : "bg-white text-transparent"}`}>
        <Icon name="check" size={18} stroke={3.2} />
      </span>
    </button>
  );
}

/**
 * A Tick on something that leaves its list when it is done. It fills at once, and the page then says what was done, with
 * "Desfazer". When the item leaves with the keyboard's focus on it, the next one gets it, or the heading of the list.
 */
export function Tick({ kind, id, title }: { kind: keyof typeof KINDS; id: string; title: string }) {
  const say = useSay();
  const [checked, check] = useOptimistic(false);
  const [, start] = useTransition();
  const button = useRef<HTMLButtonElement>(null);
  const remember = useLeave(button);

  const press = () => {
    if (checked) return;
    remember();
    say(null);
    start(async () => {
      check(true);
      const done = await KINDS[kind].run(id).catch(() => ({ error: OFFLINE }));
      say("error" in done ? done : { text: KINDS[kind].text, undo: done.undo, tick: id });
    });
  };

  return <TickButton ref={button} id={id} title={title} checked={checked} onPress={press} />;
}

/** What a Tick of this kind does, for a control with words. */
export const doneWith = (kind: keyof typeof KINDS, id: string) => ({ said: KINDS[kind].text, run: () => KINDS[kind].run(id) });

/** A Tick in words, where a thing has more than one way out of its list. `title`: the thing's, for a screen reader. */
export function WayOut({ id, title, label, said, run }: { id?: string; title: string; label: string; said: string; run: () => Promise<Outcome> }) {
  const say = useSay();
  const [pending, start] = useTransition();
  const button = useRef<HTMLButtonElement>(null);
  const remember = useLeave(button);
  const press = () => {
    if (pending) return;
    remember();
    say(null);
    start(async () => {
      const done = await run().catch(() => ({ error: OFFLINE }));
      say("error" in done ? done : { text: said, undo: done.undo, tick: id });
    });
  };
  return (
    <button ref={button} type="button" data-tick={id} aria-label={`${label}: ${title}`} aria-disabled={pending} aria-busy={pending} onClick={press} className={`cursor-pointer ${looks.text}`}>
      {label}
    </button>
  );
}

/** A Tick on a tip that stays in view when it is done: pressing again puts it back. */
export function TipTick({ id, title, done }: { id: string; title: string; done: boolean }) {
  const say = useSay();
  const [checked, check] = useOptimistic(done);
  const [, start] = useTransition();
  const press = () => {
    say(null);
    start(async () => {
      check(!checked);
      const error = await setTipStatus(null, formOf({ id, status: checked ? "want" : "done" })).catch(() => OFFLINE);
      if (error) say({ error });
    });
  };
  return <TickButton id={id} title={title} checked={checked} onPress={press} />;
}

/** The Tick on the paper of a moment, with its words: whether it is in the jar at home. `at`: when it went in. */
export function JarTick({ id, title, at }: { id: string; title: string; at: string | null }) {
  const say = useSay();
  const [checked, check] = useOptimistic(at !== null);
  const [, start] = useTransition();
  const put = (inJar: boolean, when = "") => markJar(null, formOf({ id, in_jar: inJar ? "1" : "0", at: when }));
  const press = () => {
    say(null);
    start(async () => {
      check(!checked);
      const error = await put(!checked).catch(() => OFFLINE);
      say(error ? { error } : { text: checked ? "Fora do potinho" : "No potinho", undo: () => put(checked, at ?? ""), tick: id });
    });
  };
  return (
    <div className="flex min-w-0 items-center gap-1">
      <TickButton id={id} title={title} name={`Papel no potinho: ${title}`} checked={checked} onPress={press} />
      <span className={`min-w-0 text-label ${checked ? "" : "text-muted"}`}>{checked ? "papel no potinho" : "falta pôr no potinho"}</span>
    </div>
  );
}

/** The same mark on what is already done and is put back by another control. */
export function Ticked() {
  return (
    <span aria-hidden className="grid size-7 place-items-center rounded-full bg-ink text-accent">
      <Icon name="check" size={18} stroke={3.2} />
    </span>
  );
}
