"use client";

import { useOptimistic, useRef, useTransition } from "react";
import { completeReminder, putNoteBack, tickOff } from "@/app/actions";
import { markBought, markDone, returnToList, undoDone } from "@/app/lar/actions";
import { reopenReminder, updateReminder } from "@/app/lembretes/actions";
import { setTipStatus } from "@/app/nos/tip-actions";
import { OFFLINE, useSay } from "./done-line";
import { Icon } from "./icons";
import { useLeave } from "./leave";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

type Outcome = { error: string } | { undo: () => Promise<string | null> };

/** What each kind of item does when it is ticked, what the page says then, and how it is put back. */
const KINDS = {
  note: {
    text: "Nota concluída",
    async run(id: string): Promise<Outcome> {
      await tickOff(id);
      return { undo: () => putNoteBack(null, form({ id })) };
    },
  },
  reminder: {
    text: "Lembrete concluído",
    async run(id: string): Promise<Outcome> {
      const done = await completeReminder(id);
      if ("error" in done) return done;
      // Completing a recurring reminder moves its date: going back is putting the old one in its place.
      const { was } = done;
      return { undo: () => (was ? updateReminder(null, form({ id, ...was })) : reopenReminder(null, form({ id }))) };
    },
  },
  chore: {
    text: "Tarefa registrada",
    async run(id: string): Promise<Outcome> {
      const done = await markDone(null, form({ id }));
      return "error" in done ? done : { undo: () => undoDone(null, form({ id: done.completion })) };
    },
  },
  tip: {
    text: "Dica feita",
    async run(id: string): Promise<Outcome> {
      const error = await setTipStatus(null, form({ id, status: "done" }));
      return error ? { error } : { undo: () => setTipStatus(null, form({ id, status: "want" })) };
    },
  },
  item: {
    text: "Item comprado",
    async run(id: string): Promise<Outcome> {
      const error = await markBought(null, form({ id }));
      return error ? { error } : { undo: () => returnToList(null, form({ id })) };
    },
  },
};

/** The control for "done", everywhere: a ring that fills. */
export function TickButton({ title, checked, onPress, id, ref }: { title: string; checked: boolean; onPress: () => void; id?: string; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      data-tick={id}
      aria-label={`Concluir: ${title}`}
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

/** A Tick on a tip that stays in view when it is done: pressing again puts it back. */
export function TipTick({ id, title, done }: { id: string; title: string; done: boolean }) {
  const say = useSay();
  const [checked, check] = useOptimistic(done);
  const [, start] = useTransition();
  const press = () => {
    say(null);
    start(async () => {
      check(!checked);
      const error = await setTipStatus(null, form({ id, status: checked ? "want" : "done" })).catch(() => OFFLINE);
      if (error) say({ error });
    });
  };
  return <TickButton id={id} title={title} checked={checked} onPress={press} />;
}

/** The same mark on what is already done and is put back by another control. */
export function Ticked() {
  return (
    <span aria-hidden className="grid size-7 place-items-center rounded-full bg-ink text-accent">
      <Icon name="check" size={18} stroke={3.2} />
    </span>
  );
}
