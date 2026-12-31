"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { completeReminder, putNoteBack, tickOff } from "@/app/actions";
import { markBought, markDone, returnToList, undoDone } from "@/app/lar/actions";
import { reopenReminder, updateReminder } from "@/app/lembretes/actions";
import { markJar } from "@/app/nos/actions";
import { setTipStatus } from "@/app/nos/tip-actions";
import { markDemand } from "@/app/trabalho/actions";
import { button as looks } from "./button";
import { OFFLINE, useSay } from "./done-line";
import { Icon } from "./icons";
import { rowOf } from "./motion";
import { Notice } from "./notice";
import { Beside, type Outcome, useRowAction } from "./row-action";

/** What an action reads, from plain values. */
export const formOf = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

export type { Outcome };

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
  demand: {
    text: "Demanda concluída",
    async run(id: string): Promise<Outcome> {
      const error = await markDemand(null, formOf({ id, done: "1" }));
      return error ? { error } : { undo: () => markDemand(null, formOf({ id, done: "" })) };
    },
  },
  moment: {
    text: "Foi para o potinho.",
    async run(id: string): Promise<Outcome> {
      const error = await markJar(null, formOf({ id, in_jar: "1" }));
      return error ? { error } : { undo: () => markJar(null, formOf({ id, in_jar: "0" })) };
    },
  },
};

/** The control for "done", everywhere, and for choosing one or more of a list: a ring that fills. `name`: what it is called, when it is not "Concluir: …"; `wide`: the whole row, which is `relative`, answers to the press. */
export function TickButton({ title, name = `Concluir: ${title}`, checked, onPress, wide = false, id, tabIndex, ref }: { title: string; name?: string; checked: boolean; onPress: () => void; wide?: boolean; id?: string; tabIndex?: number; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      data-tick={id}
      tabIndex={tabIndex}
      aria-label={name}
      aria-pressed={checked}
      onClick={onPress}
      className={`grid size-line place-items-center rounded-full ${wide ? "stretch" : "relative z-over"}`}
    >
      <span className={`grid size-7 place-items-center rounded-full border-2 transition-colors desk:size-5.5 ${checked ? "border-night bg-night text-sun" : "border-ink bg-card text-transparent"}`}>
        <Icon name="check" size={18} stroke={3.2} className="desk:size-3.5" />
      </span>
    </button>
  );
}

/**
 * A Tick on something that leaves its list when it is done. It fills at once, and the page then says what was done, with
 * "Desfazer". When the item leaves with the keyboard's focus on it, the next one gets it, or the heading of the list.
 */
export function Tick({ kind, id, title, name }: { kind: keyof typeof KINDS; id: string; title: string; name?: string }) {
  const [checked, check] = useOptimistic(false);
  const button = useRef<HTMLButtonElement>(null);
  const { press, problem } = useRowAction(button, { id, said: KINDS[kind].text, run: () => KINDS[kind].run(id), struck: true, starts: () => check(true) });
  return (
    <>
      <TickButton ref={button} id={id} title={title} name={name} checked={checked} onPress={press} />
      {problem}
    </>
  );
}

/** How what was done today is put back, by the id of what says so: of a chore, that of its completion. */
const BACK = {
  reminder: (id: string) => reopenReminder(null, formOf({ id })),
  chore: (id: string) => undoDone(null, formOf({ id })),
  demand: (id: string) => markDemand(null, formOf({ id, done: "" })),
};

/** The Tick of what is done, in a list of what was: pressed, the thing is to be done again, and leaves it. */
export function PutBackTick({ kind, id, title }: { kind: keyof typeof BACK; id: string; title: string }) {
  const [checked, check] = useOptimistic(true);
  const button = useRef<HTMLButtonElement>(null);
  const run = async (): Promise<Outcome> => {
    const error = await BACK[kind](id);
    return error ? { error } : {};
  };
  const { press, problem } = useRowAction(button, { id, said: "Voltou para a lista.", run, starts: () => check(false) });
  return (
    <>
      <TickButton ref={button} id={id} title={title} checked={checked} onPress={press} />
      {problem}
    </>
  );
}

/** What a Tick of this kind does, for a control with words. */
export const doneWith = (kind: keyof typeof KINDS, id: string) => ({ said: KINDS[kind].text, run: () => KINDS[kind].run(id) });

/** A Tick in words, where a thing has more than one way out of its list. `title`: the thing's, for a screen reader. `inside`: in the "⋯" of its line. */
export function WayOut({ id, title, label, said, inside, run }: { id?: string; title: string; label: string; said: string; inside?: boolean; run: () => Promise<Outcome> }) {
  const button = useRef<HTMLButtonElement>(null);
  const { pending, press, problem } = useRowAction(button, { id, said, inside, run });
  return (
    <>
      <button ref={button} type="button" data-tick={inside ? undefined : id} aria-label={`${label}: ${title}`} aria-disabled={pending} aria-busy={pending} onClick={press} className={looks.tonal}>
        {label}
      </button>
      {problem}
    </>
  );
}

/** What stays in view when it is done: how it is marked, and put back, and what is said of each. */
const STAYS = {
  tip: { mark: (id: string, to: boolean) => setTipStatus(null, formOf({ id, status: to ? "done" : "want" })), did: KINDS.tip.text, back: "Dica por fazer", yes: "Já fizemos", no: "Ainda não fizemos" },
  demand: { mark: (id: string, to: boolean) => markDemand(null, formOf({ id, done: to ? "1" : "" })), did: KINDS.demand.text, back: "Demanda aberta de novo", yes: "Já fiz", no: "Ainda não fiz" },
};

/** The same on the page of a tip or of a demand, in words: one large button, and once it is done a quiet one that puts it back. Each says what was done, with "Desfazer". */
export function DoneButton({ kind, id, title, done }: { kind: keyof typeof STAYS; id: string; title: string; done: boolean }) {
  const say = useSay();
  const [now, show] = useOptimistic(done);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState<string | null>(null);
  const { did, back, yes, no } = STAYS[kind];
  const mark = (to: boolean) => STAYS[kind].mark(id, to);
  const press = () => {
    if (pending) return;
    const to = !done;
    say(null);
    setFailed(null);
    start(async () => {
      show(to);
      const error = await mark(to).catch(() => OFFLINE);
      if (error) setFailed(error);
      else say({ text: to ? did : back, undo: () => mark(!to) });
    });
  };
  return (
    <div className="flex flex-col gap-2">
      <button type="button" aria-label={`${now ? no : yes}: ${title}`} aria-disabled={pending} aria-busy={pending} onClick={press} className={now ? `${looks.tonal} self-start` : `${looks.primary} min-h-field desk:self-start`}>
        {now ? null : <Icon name="check" size={20} stroke={2.6} className="text-sun" />}
        {now ? no : yes}
      </button>
      {failed ? (
        <Notice kind="danger" role="alert">
          {failed}
        </Notice>
      ) : null}
    </div>
  );
}

/** A Tick on something that stays in view when it is done, a tip or what is of a meeting: pressing again puts it back. */
export function StayTick({ kind, id, title, done }: { kind: keyof typeof STAYS; id: string; title: string; done: boolean }) {
  const say = useSay();
  const [checked, check] = useOptimistic(done);
  const [, start] = useTransition();
  const button = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState<{ error: string; row: HTMLElement } | null>(null);
  const press = () => {
    say(null);
    if (failed) button.current?.focus({ preventScroll: true });
    setFailed(null);
    start(async () => {
      check(!checked);
      const error = await STAYS[kind].mark(id, !checked).catch(() => OFFLINE);
      const row = rowOf(button.current);
      if (error && row) setFailed({ error, row });
      else if (error) say({ error, retry: press });
    });
  };
  return (
    <>
      <TickButton ref={button} id={id} title={title} checked={checked} onPress={press} />
      {failed?.row.isConnected ? (
        <Beside row={failed.row} onRetry={press}>
          {failed.error}
        </Beside>
      ) : null}
    </>
  );
}

/** The Tick on the paper of a moment, with its words: it goes into the jar at home, and leaves the page. */
export const JarTick = ({ id, title }: { id: string; title: string }) => (
  <div className="flex min-w-0 items-center gap-1">
    <Tick kind="moment" id={id} title={title} name={`Pôr no potinho: ${title}`} />
    <span className="min-w-0 text-label text-muted">pôr no potinho</span>
  </div>
);

/** The same mark on what is already done and is put back by another control. */
export function Ticked() {
  return (
    <span aria-hidden className="grid size-7 place-items-center rounded-full bg-night text-sun">
      <Icon name="check" size={18} stroke={3.2} />
    </span>
  );
}
