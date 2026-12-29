"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { Block, Empty, Row, Rows, WaysBack } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { DeleteForm, formOf, sending } from "@/components/delete-form";
import { OFFLINE, useSay } from "@/components/done-line";
import type { Edit } from "@/components/edit-dialog";
import { Checked, Field, inputClass } from "@/components/fields";
import { Fold } from "@/components/fold";
import { IconButton, iconButton } from "@/components/icon-button";
import { Icon } from "@/components/icons";
import { useAskToLeave, useLeave } from "@/components/leave";
import { light } from "@/components/motion";
import { Again, Notice } from "@/components/notice";
import { usePaneList } from "@/components/pane-list";
import { useProblems } from "@/components/problems";
import { Wrong } from "@/components/row-action";
import { WorkButton } from "@/components/submit-button";
import { TickButton } from "@/components/tick";
import { type Added, type Bought, FEWEST, type Item, NAME_MAX, OFFERED_PHONE, addedText, splitQuantity } from "@/lib/shopping";
import { fold } from "@/lib/text";
import { addToList, deleteItem, listAgain, markBought, returnToList, updateItem } from "./actions";

const WORDS = { previous: "Item anterior", next: "Próximo item", left: "O item saiu da lista." };
const STARTERS = ["Leite", "Pão", "Papel-toalha"];
/** A quantity longer than this goes under the name. */
const SHORT = 16;
/** Two taps in one place closer than this, in milliseconds, are one double tap. */
const SECOND = 500;

export type Listed = Item & { added_at: string };

const editing = (i: Item): Edit => ({
  title: "Editar item",
  action: updateItem,
  before: { id: i.id, name: i.name, quantity: i.quantity ?? "" },
  fields: (
    <>
      <input type="hidden" name="id" value={i.id} />
      <Field label="Item">
        <input name="name" defaultValue={i.name} required maxLength={NAME_MAX} className={inputClass} />
      </Field>
      <Field label="Quantidade">
        <input name="quantity" defaultValue={i.quantity ?? ""} maxLength={60} className={inputClass} />
      </Field>
    </>
  ),
});

/** The way back of what was put on the list: a new item goes; one that was there has the quantity of before; one that stayed as it was has none. */
const undoOf = ({ id, name, quantity, before }: Added) =>
  before === undefined
    ? sending(deleteItem, { id }, { name, quantity })
    : before !== quantity
      ? sending(updateItem, { id, name, quantity: before ?? "" }, { name, quantity })
      : undefined;

/** An item on its way to the list: as it was typed, or null for one that was pressed; `id`: it was saved, and the page does not have it yet. */
type Sent = { key: number; typed: string | null; name: string; quantity: string | null; id?: string };

/**
 * What puts items on the list, one after the other in the order in which they were asked for, while the person goes on
 * typing. What could not be saved is never lost: the one that was typed comes back to its field when that is empty and
 * nothing waits behind it (`back`, which says whether it did); else all that wait are kept on the page (`held`), until they
 * are tried again.
 */
function useSending(open: Listed[], back: (typed: string, why: string) => boolean) {
  const say = useSay();
  const [sent, setSent] = useState<Sent[]>([]);
  const [held, setHeld] = useState<string | null>(null);
  const waiting = useRef<Sent[]>([]);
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

  const take = (x: Sent) => {
    waiting.current = waiting.current.filter((w) => w !== x);
  };
  const drop = (x: Sent) => {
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
      const answer = await addToList(next.name, next.quantity).catch(() => ({ error: OFFLINE }));
      if (!("error" in answer)) {
        take(next);
        const { id, name, quantity } = answer;
        const there = listed.current.some((i) => i.id === id);
        setSent((all) => (there ? all.filter((s) => s.key !== next.key) : all.map((s) => (s.key === next.key ? { ...s, id, name, quantity } : s))));
        if (there) document.querySelectorAll<HTMLElement>(`#conteudo [data-row="${id}"]`).forEach(light);
        say({ text: addedText(answer), undo: undoOf(answer) });
      } else if (next.typed === null) {
        drop(next);
        say({ error: answer.error, retry: () => put(next.name, null, null) });
      } else if (waiting.current.length === 1 && back(next.typed, answer.error)) {
        drop(next);
      } else {
        setHeld(answer.error);
        break;
      }
    }
    busy.current = false;
  };
  const put = (name: string, quantity: string | null, typed: string | null) => {
    const x = { key: ++count.current, typed, name, quantity };
    waiting.current = [...waiting.current, x];
    setSent((all) => [x, ...all]);
    void run();
  };
  return { sent: sent.filter((x) => !open.some((i) => i.id === x.id)), held, put, drop, run };
}

/** An item that was just sent: it is in its place at once, and has its controls when it is saved. `drop`: it was not, and may be given up. */
function SentRow({ x, drop }: { x: Sent; drop?: () => void }) {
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
          {x.name}
        </span>
      }
      meta={drop ? <span className="text-danger">ainda não foi salvo</span> : null}
      trail={x.quantity ? <span className="text-meta text-muted">{x.quantity}</span> : null}
      control={drop ? <IconButton icon="close" name={`Desistir de: ${x.name}`} onClick={drop} /> : null}
    />
  );
}

/** The circle of an item: pressed, its line goes to the other list at once, and the focus to the line that was after it. */
function ItemTick({ i, bought, turn }: { i: Item; bought: boolean; turn: (i: Item, bought: boolean) => void }) {
  const own = useRef<HTMLButtonElement>(null);
  const remember = useLeave(own);
  return (
    <TickButton
      ref={own}
      id={i.id}
      title={i.name}
      checked={bought}
      onPress={() => {
        remember();
        turn(i, !bought);
      }}
    />
  );
}

/**
 * "Compras": the field, what is on the list, the newest first, what was bought today, which stays in sight, what was bought
 * before, and the names that are bought often. `days`: the day of each of those bought before, in words; `again`: null when
 * it could not be read.
 */
export function Shopping({ open, today, before, days, again }: { open: Listed[]; today: (Listed & Bought)[]; before: Item[]; days: Record<string, string>; again: string[] | null }) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  const { put: refuse, said: problems, clear } = useProblems();
  const { sent, held, put, drop, run } = useSending(open, (typed, why) => {
    if (field.current?.value !== "") return false;
    field.current.value = typed;
    refuse(field.current, why);
    return true;
  });
  useAskToLeave(held !== null, "Há itens que ainda não foram salvos. Sair mesmo assim?");

  const [, start] = useTransition();
  const [turned, move] = useOptimistic<Map<string, boolean>, { id: string; bought: boolean }>(NONE, (all, x) => new Map([...all].filter(([id]) => id !== x.id)).set(x.id, x.bought));
  /** The last thing asked of each item: only that is said. */
  const asked = useRef(new Map<string, object>());
  /** What could not be ticked or put back, said in its line, where it is again. */
  const [failed, setFailed] = useState<{ id: string; error: string; bought: boolean } | null>(null);
  const turn = (i: Item, bought: boolean) => {
    say(null);
    setFailed(null);
    const own = {};
    asked.current.set(i.id, own);
    start(async () => {
      move({ id: i.id, bought });
      const error = await (bought ? markBought : returnToList)(null, formOf({ id: i.id })).catch(() => OFFLINE);
      if (asked.current.get(i.id) !== own) return;
      if (error) setFailed({ id: i.id, error, bought });
      else if (bought) say({ text: "Item comprado", undo: () => returnToList(null, formOf({ id: i.id })), tick: i.id });
    });
  };
  const wrong = (i: Item) => (failed?.id === i.id ? <Wrong onRetry={() => turn(i, failed.bought)}>{failed.error}</Wrong> : null);
  const list = useMemo(() => [...open.filter((i) => turned.get(i.id) !== true), ...today.filter((i) => turned.get(i.id) === false)].sort((a, b) => Date.parse(b.added_at) - Date.parse(a.added_at)), [open, today, turned]);
  // What was ticked last is the last of the map.
  const done = [...[...turned].reverse().flatMap(([id, bought]) => (bought ? open.filter((i) => i.id === id) : [])), ...today.filter((i) => turned.get(i.id) !== false)];

  const away = new Set([...sent, ...list, ...done].map((i) => fold(i.name)));
  const names = (again ?? []).filter((name) => !away.has(fold(name)));
  const offered = names.length < FEWEST ? [] : names;

  const { box, id, opens, walk, pane } = usePaneList({ rows: useMemo(() => list.map((i) => ({ id: i.id, edit: editing(i) })), [list]), words: WORDS, quiet: true });

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const typed = field.current!.value.trim();
    field.current!.focus({ preventScroll: true });
    if (!typed) return held ? void run() : undefined;
    const { name, quantity } = splitQuantity(typed);
    clear();
    field.current!.value = "";
    put(name, quantity, typed);
  };
  /** When and where a name was last pressed: it goes at once, and the second tap of a double one would fall on the name that takes its place. */
  const tapped = useRef({ at: -SECOND, x: 0, y: 0 });
  const chips = (names: string[]) => (
    <ul className="flex flex-wrap gap-2">
      {names.map((name, i) => (
        <Chip
          key={name}
          name={name}
          look={i < OFFERED_PHONE ? "" : "phone:hidden"}
          add={(e) => {
            const [last, now] = [tapped.current, { at: e.timeStamp, x: e.clientX, y: e.clientY }];
            tapped.current = now;
            if (e.detail > 0 && now.at - last.at < SECOND && Math.hypot(now.x - last.x, now.y - last.y) < 12) return false;
            put(name, null, null);
            return true;
          }}
        />
      ))}
    </ul>
  );
  const size = list.length + sent.length;

  return (
    <Columns
      left={
        <div ref={box} className={`flex min-w-0 flex-col gap-section ${offered.length === 0 ? "desk:max-w-2xl" : ""}`}>
          <div className="flex flex-col gap-2">
            <form noValidate onSubmit={add} className="flex items-start gap-2">
              <Checked className="flex min-w-0 flex-1 flex-col gap-1.5">
                <input ref={field} type="text" aria-label="O que está faltando?" placeholder="O que está faltando?" maxLength={NAME_MAX} autoComplete="off" enterKeyHint="send" className={`${inputClass} rounded-full! px-4!`} />
              </Checked>
              {/* The press does not take the focus from the field, so that the keyboard of a phone stays. */}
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
          <Block title="Na lista" count={size || null}>
            {size === 0 ? (
              <Empty title="Nada faltando." action={offered.length === 0 ? chips(STARTERS) : null}>
                O que acabar em casa entra aqui e sai quando alguém comprar.
              </Empty>
            ) : (
              <div {...walk}>
                <Rows>
                  {sent.map((x) => (
                    <SentRow key={x.key} x={x} drop={held && !x.id ? () => drop(x) : undefined} />
                  ))}
                  {list.map((i) => (
                    <Row
                      key={i.id}
                      row={i.id}
                      open={i.id === id}
                      lead={<ItemTick i={i} bought={false} turn={turn} />}
                      title={<span className="font-semibold">{i.name}</span>}
                      {...quantityOf(i)}
                      foot={wrong(i)}
                      edit={{ ...editing(i), name: `Editar: ${i.name}`, ...opens(i.id) }}
                    />
                  ))}
                </Rows>
              </div>
            )}
          </Block>
          {done.length > 0 ? (
            <Block title="Comprados hoje" count={done.length}>
              <Rows>
                {done.map((i) => (
                  <Row key={i.id} done lead={<ItemTick i={i} bought turn={turn} />} title={i.name} {...quantityOf(i)} foot={wrong(i)} />
                ))}
              </Rows>
            </Block>
          ) : null}
          {before.length > 0 ? (
            <Fold label="Comprados antes" less="Esconder os comprados antes" list>
              <Rows>
                {before.map((i) => (
                  <Row
                    key={i.id}
                    done
                    title={i.name}
                    meta={[i.quantity, days[i.id]].filter(Boolean).join(" · ")}
                    foot={
                      <WaysBack>
                        <ListAgain id={i.id} name={i.name} />
                        <DeleteForm action={deleteItem} id={i.id} />
                      </WaysBack>
                    }
                  />
                ))}
              </Rows>
            </Fold>
          ) : null}
          {pane}
        </div>
      }
      right={
        offered.length > 0 ? (
          <Block title="Comprar de novo">
            {chips(offered)}
          </Block>
        ) : null
      }
    />
  );
}
const NONE: Map<string, boolean> = new Map();

/** A name that a press puts on the list, and which then goes: the focus passes to the one beside it. `add`: whether it was. */
function Chip({ name, look, add }: { name: string; look: string; add: (e: React.MouseEvent) => boolean }) {
  const own = useRef<HTMLButtonElement>(null);
  const remember = useLeave(own);
  return (
    <li className={`max-w-full ${look}`}>
      <button ref={own} type="button" aria-label={`Pôr na lista: ${name}`} onClick={(e) => add(e) && remember()} className={`${button.tonal} max-w-full`}>
        <Icon name="plus" size={16} stroke={2.6} />
        <span className="min-w-0 wrap-anywhere">{name}</span>
      </button>
    </li>
  );
}

/** Where the quantity stands: at the right of the name, or under it when it is long. */
const quantityOf = ({ quantity }: Item) => (quantity && quantity.length > SHORT ? { meta: quantity } : { trail: quantity ? <span className="text-meta text-muted">{quantity}</span> : null });

/** "Voltar para a lista", of what was bought before today: a new item like it, and the old one stays. */
function ListAgain({ id, name }: { id: string; name: string }) {
  const say = useSay();
  const [pending, start] = useTransition();
  const press = () => {
    say(null);
    start(async () => {
      const answer = await listAgain(id).catch(() => ({ error: OFFLINE }));
      if ("error" in answer) say({ error: answer.error, retry: answer.error === OFFLINE ? press : undefined });
      else say({ text: addedText(answer), undo: undoOf(answer) });
    });
  };
  return (
    <WorkButton kind="tonal" pending={pending} onClick={press}>
      Voltar para a lista<span className="sr-only">: {name}</span>
    </WorkButton>
  );
}
