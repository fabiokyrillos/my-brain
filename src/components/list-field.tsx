"use client";

import { useEffect, useRef, useState } from "react";
import { Row } from "./block";
import { type Done, OFFLINE, useSay } from "./done-line";
import { Checked, inputClass } from "./fields";
import { IconButton, iconButton } from "./icon-button";
import { Icon } from "./icons";
import { useAskToLeave } from "./leave";
import { light } from "./motion";
import { Again, Notice } from "./notice";
import { useProblems } from "./problems";

/** What is put on a list: its name, and what the list keeps beside it. */
type Named = { name: string };
/** One on its way to the list: as it was typed, or null for one that was pressed; `id`: it was saved, and the page does not have it yet. */
export type Sent<W extends Named> = { key: number; typed: string | null; what: W; id?: string };

/**
 * The field at the top of a list that is written in the page ("Compras", the checklist of a trip), and what it sends: one
 * after the other, in the order in which they were asked for, while the person goes on typing. What could not be saved is
 * never lost: the one that was typed comes back to its field when that is empty and nothing waits behind it; else all that
 * wait are kept on the page (`held`), until they are tried again. `open`: what the list has; `read`: what a line typed
 * means; `save`: sends one; `kept`: what was saved of it; `said`: what is told of it, with its way back.
 */
export function useListField<W extends Named, A extends { id: string }>({
  open,
  read,
  save,
  kept,
  said,
  question,
}: {
  open: { id: string }[];
  read: (typed: string) => W;
  save: (what: W) => Promise<{ error: string } | A>;
  kept: (answer: A) => W;
  said: (answer: A) => Done;
  /** Asked before the page is left with something that was not saved. */
  question: string;
}) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  const { put: refuse, said: problems, clear } = useProblems();
  const [sent, setSent] = useState<Sent<W>[]>([]);
  const [held, setHeld] = useState<string | null>(null);
  const waiting = useRef<Sent<W>[]>([]);
  const busy = useRef(false);
  const count = useRef(0);
  const listed = useRef(open);
  useEffect(() => {
    listed.current = open;
  }, [open]);
  // What was saved is in the list that has just come, or is not on it any more.
  const [seen, setSeen] = useState(open);
  if (seen !== open) {
    setSeen(open);
    setSent((all) => all.filter((x) => !x.id));
  }
  useAskToLeave(held !== null, question);

  /** The one that was typed goes back to its field, when nothing else was typed since: whether it did. */
  const back = (typed: string, why: string) => {
    if (field.current?.value !== "") return false;
    field.current.value = typed;
    refuse(field.current, why);
    return true;
  };
  const take = (x: Sent<W>) => {
    waiting.current = waiting.current.filter((w) => w !== x);
  };
  const drop = (x: Sent<W>) => {
    take(x);
    setSent((all) => all.filter((s) => s.key !== x.key));
    if (waiting.current.length === 0) setHeld(null);
  };
  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    setHeld(null);
    while (waiting.current.length > 0) {
      const [next] = waiting.current;
      const answer = await save(next.what).catch(() => ({ error: OFFLINE }));
      if (!("error" in answer)) {
        take(next);
        const there = listed.current.some((i) => i.id === answer.id);
        setSent((all) => (there ? all.filter((s) => s.key !== next.key) : all.map((s) => (s.key === next.key ? { ...s, id: answer.id, what: kept(answer) } : s))));
        if (there) document.querySelectorAll<HTMLElement>(`#conteudo [data-row="${answer.id}"]`).forEach(light);
        say(said(answer));
      } else if (next.typed === null) {
        drop(next);
        say({ error: answer.error, retry: () => put(next.what, null) });
      } else if (waiting.current.length === 1 && back(next.typed, answer.error)) {
        drop(next);
      } else {
        setHeld(answer.error);
        break;
      }
    }
    busy.current = false;
  };
  const put = (what: W, typed: string | null) => {
    const x = { key: ++count.current, typed, what };
    waiting.current = [...waiting.current, x];
    setSent((all) => [x, ...all]);
    void run();
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const typed = field.current!.value.trim();
    field.current!.focus({ preventScroll: true });
    if (!typed) return held ? void run() : undefined;
    clear();
    field.current!.value = "";
    put(read(typed), typed);
  };
  return { sent: sent.filter((x) => !open.some((i) => i.id === x.id)), held, put, drop, run, add, field, problems };
}

/** The field itself. The press on its button does not take the focus from it, so that the keyboard of a phone stays. */
export function ListField({ of: { add, field, problems, held, run }, label, max }: { of: Pick<ReturnType<typeof useListField>, "add" | "field" | "problems" | "held" | "run">; label: string; max: number }) {
  return (
    <div className="flex flex-col gap-2">
      <form noValidate onSubmit={add} className="flex items-start gap-2">
        <Checked className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input ref={field} type="text" aria-label={label} placeholder={label} maxLength={max} autoComplete="off" enterKeyHint="send" className={`${inputClass} rounded-full! px-4!`} />
        </Checked>
        <button type="submit" aria-label="Adicionar o item" onMouseDown={(e) => e.preventDefault()} className={iconButton.main}>
          <Icon name="plus" stroke={2.6} />
        </button>
        {problems}
      </form>
      {held ? (
        <Notice kind="danger" role="alert" action={<Again onPress={() => void run()} />}>
          {held}
        </Notice>
      ) : null}
    </div>
  );
}

/** One that was just sent: it is in its place at once, and has its controls when it is saved. `drop`: it was not, and may be given up. */
export function SentRow({ name, trail, drop }: { name: string; trail?: string | null; drop?: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = box.current?.closest("li");
    if (row) light(row);
  }, []);
  return (
    <Row
      lead={<span aria-hidden className="size-7 rounded-full border-2 border-control bg-card desk:size-5.5" />}
      title={
        <span ref={box} aria-busy={!drop} className="font-semibold">
          {name}
        </span>
      }
      meta={drop ? <span className="text-danger">ainda não foi salvo</span> : null}
      trail={trail ? <span className="text-meta text-muted">{trail}</span> : null}
      control={drop ? <IconButton icon="close" name={`Desistir de: ${name}`} onClick={drop} /> : null}
    />
  );
}
