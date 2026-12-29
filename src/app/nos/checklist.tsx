"use client";

import Link from "next/link";
import { useId, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button, pill } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { useSay } from "@/components/done-line";
import type { Edit } from "@/components/edit-dialog";
import { Checked, Field, Select, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { useLeave } from "@/components/leave";
import { ListField, SentRow, useListField } from "@/components/list-field";
import { Meter } from "@/components/meter";
import { Again, Notice } from "@/components/notice";
import { leavePane } from "@/components/pane";
import { usePaneList } from "@/components/pane-list";
import { useProblems } from "@/components/problems";
import { Sheet, sheetBody, useSheet } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { TickButton } from "@/components/tick";
import { counted, fold } from "@/lib/text";
import { firstGroup } from "@/lib/trip-days";
import { addItem, copyFrom, deleteRow, tick, undoItem, writeItem } from "./trip-actions";

type Item = { id: string; title: string; category: string | null; is_done: boolean };
type Group<T> = { name: string; items: T[] };
type Wanted = { name: string; group: string };

const NO_GROUP = "Sem grupo";
const UNSAVED = "Não consegui salvar a última marcação. Confira a conexão e tente de novo.";
const WORDS = { previous: "Item anterior", next: "Próximo item", left: "O item saiu do checklist." };
const TITLE_MAX = 160;
const GROUP_MAX = 60;
/** How many "Falta fazer" shows. */
const FIRST = 3;

const editing = (trip: string, names: string[], i: Item): Edit => ({
  title: "Editar item",
  action: writeItem,
  fields: (
    <>
      <input type="hidden" name="trip_id" value={trip} />
      <input type="hidden" name="id" value={i.id} />
      <Field label="Item">
        <input name="title" defaultValue={i.title} required maxLength={TITLE_MAX} className={inputClass} />
      </Field>
      <div className="flex flex-wrap gap-3">
        <GroupFields groups={names} value={i.category ?? ""} />
      </div>
    </>
  ),
  remove: { action: deleteRow.bind(null, "trip_checklist_items"), id: i.id },
});

/**
 * The checklist of a trip: the field at its top, by the code of "Compras", with the group that what is typed goes to; how
 * much is done; then a line for each group, which opens in place with its items, one group at a time, and by itself when it
 * gets one. A tick is saved at once and shown before the answer comes: what is done goes to the end of its group, and a
 * group with everything done to the end of the list, but not while it is open. `brief`: in "Resumo", where a phone has only
 * "Falta fazer", the first items that are left, and the way to all of it (`href`); with nothing on the list, one line that
 * `invites` to begin it.
 */
export function Checklist({ trip, groups, done, total, brief = null, children }: { trip: string; groups: Group<Item>[]; done: number; total: number; brief?: { href: string; invites: boolean } | null; children?: React.ReactNode }) {
  const say = useSay();
  const [ticks, setTick] = useOptimistic<Record<string, boolean>, [string, boolean]>({}, (all, [id, to]) => ({ ...all, [id]: to }));
  const [, start] = useTransition();
  // In "Resumo" what is left is what it is there for.
  const [open, setOpen] = useState<string | null>(() => (brief ? (groups.find((g) => g.items.some((i) => !i.is_done))?.name ?? null) : null));
  const [left, setLeft] = useState(false);
  /** The group that was chosen for what is typed, and those that were only named. */
  const [picked, setPicked] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  /** The item whose tick could not be saved, and what it was to be. */
  const [failed, setFailed] = useState<[string, boolean] | null>(null);
  const { open: naming, show: nameGroup, closed: named } = useSheet();
  const base = useId();
  const saved = useMemo(() => groups.map((g) => g.name).filter(Boolean), [groups]);
  const names = [...saved, ...fresh.filter((f) => !saved.some((n) => fold(n) === fold(f)))];
  const current = picked !== null && (picked === "" || names.some((n) => fold(n) === fold(picked))) ? (names.find((n) => fold(n) === fold(picked)) ?? "") : firstGroup(open, names);

  const all = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const written = useListField({
    open: all,
    read: (typed): Wanted => {
      setPicked(current);
      setOpen(current);
      return { name: typed, group: current };
    },
    save: ({ name, group }) => addItem(trip, name, group),
    kept: (a): Wanted => ({ name: a.title, group: a.category ?? "" }),
    said: (a) => ({ text: a.category ? `${a.title} em ${a.category}` : `${a.title} no checklist`, undo: () => undoItem({ id: a.id, title: a.title, category: a.category }) }),
    question: "Há itens que ainda não foram salvos. Sair mesmo assim?",
  });
  const { sent, held, drop, field } = written;

  const isDone = (i: Item) => ticks[i.id] ?? i.is_done;
  const inOrder = (items: Item[]) => items.filter((i) => !left || !isDone(i)).sort((a, b) => Number(isDone(a)) - Number(isDone(b)));
  /** With those that are on their way, also to a group that has nothing yet. */
  const whole = [...groups, ...sent.filter((x, i) => ![...groups, ...sent.slice(0, i).map((s) => ({ name: s.what.group }))].some((g) => fold(g.name) === fold(x.what.group))).map((x) => ({ name: x.what.group, items: [] as Item[] }))];
  const comingTo = (g: Group<Item>) => sent.filter((x) => fold(x.what.group) === fold(g.name)).reverse();
  const settled = (g: Group<Item>) => comingTo(g).length === 0 && g.items.every(isDone);
  const lines = whole.flatMap((g) => inOrder(g.items));
  const order = lines.map((i) => `${i.id} ${i.title} ${i.category}`).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- what they open changes only with the items and their order
  const rows = useMemo(() => lines.map((i) => ({ id: i.id, edit: editing(trip, saved, i) })), [trip, saved, order]);
  const { box, id, opens, walk, pane, did } = usePaneList({ rows, words: WORDS, quiet: true });
  const isOpen = (g: Group<Item>) => (open !== null && fold(g.name) === fold(open)) || g.items.some((i) => i.id === id);
  const shown = whole.filter((g) => !left || !settled(g)).sort((a, b) => Number(settled(a) && !isOpen(a)) - Number(settled(b) && !isOpen(b)));

  /** `leaves`: with this it is not in sight any more, and is put back from the line at the foot. */
  const change = (i: Item, to: boolean, leaves: boolean) => {
    say(null);
    setFailed(null);
    start(async () => {
      setTick([i.id, to]);
      const answer = await tick(i.id, to).catch(() => false);
      if (!answer) return setFailed([i.id, to]);
      if (!leaves || !to) return;
      const told = { text: "Item feito", undo: async () => ((await tick(i.id, false).catch(() => false)) ? null : UNSAVED), tick: i.id };
      did(i.id, told);
      say(told);
    });
  };
  const wrong = (i: Item, leaves: boolean) =>
    failed?.[0] === i.id ? (
      <Notice kind="danger" role="alert" action={<Again onPress={() => change(i, failed[1], leaves)} />}>
        {UNSAVED}
      </Notice>
    ) : undefined;

  const list = (
    <Block title="Checklist">
      <div ref={box} className="flex flex-col gap-3 desk:gap-2">
        <ListField of={written} label="O que levar ou resolver?" max={TITLE_MAX} />
        <div role="group" aria-label="Grupo do novo item" className="flex flex-wrap gap-2">
          {[...names, ...(names.length > 0 ? [""] : [])].map((name) => (
            <button key={name} type="button" aria-pressed={name === current} onMouseDown={(e) => e.preventDefault()} onClick={() => setPicked(name)} className={`max-w-full ${pill(name === current)}`}>
              <span className="truncate">{name || NO_GROUP}</span>
            </button>
          ))}
          <button type="button" aria-haspopup="dialog" onClick={(e) => nameGroup(e.currentTarget)} className={button.tonal}>
            <Icon name="plus" size={16} stroke={2.6} />
            Grupo
          </button>
          {naming ? (
            <Sheet title="Novo grupo" size="medium" field closed={named} opener={field}>
              <NewGroup
                named={(name) => {
                  const same = names.find((n) => fold(n) === fold(name));
                  if (!same) setFresh([...fresh, name]);
                  setPicked(same ?? name);
                }}
              />
            </Sheet>
          ) : null}
        </div>
        {total > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex-1 basis-40">
              <ChecklistProgress done={done} total={total} />
            </div>
            <button type="button" aria-pressed={left} onClick={() => setLeft(!left)} className={pill(left)}>
              Só o que falta
            </button>
          </div>
        ) : sent.length === 0 ? (
          <Empty title="Nada na lista ainda.">O que levar e o que resolver antes de ir fica aqui, para vocês dois marcarem.</Empty>
        ) : null}
        {left && total > 0 && shown.length === 0 ? <Empty>Não falta nada: tudo feito.</Empty> : null}
        <div {...walk} className="flex flex-col divide-y divide-line">
          {shown.map((g) => {
            const [on, coming, count] = [isOpen(g), comingTo(g), g.items.filter(isDone).length];
            const size = g.items.length + coming.length;
            const part = `${base}-${g.name}`;
            const line = (i: Item) => (
              <Row
                key={i.id}
                row={i.id}
                open={i.id === id}
                foot={wrong(i, left)}
                quiet={isDone(i)}
                lead={<ItemTick item={i} checked={isDone(i)} onPress={() => change(i, !isDone(i), left)} />}
                title={<span className={isDone(i) ? "line-through decoration-1" : ""}>{i.title}</span>}
                edit={{ ...editing(trip, saved, i), name: `Editar: ${i.title}`, ...opens(i.id) }}
              />
            );
            const items = inOrder(g.items);
            return (
              <div key={fold(g.name)} className="flex flex-col">
                <h3 className="text-body text-ink">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={on ? part : undefined}
                    onClick={() => (!on ? setOpen(g.name) : g.items.some((i) => i.id === id) ? leavePane(() => setOpen(null)) : setOpen(null))}
                    className="flex min-h-14 desk:min-h-11 w-full items-center gap-3 py-2 text-left"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="min-w-0 font-semibold wrap-anywhere">{g.name || (names.length > 0 ? NO_GROUP : "Itens")}</span>
                        <span className="text-meta font-normal text-muted">{count === size ? "tudo feito" : `${count} de ${size}`}</span>
                      </span>
                      <Meter done={count} total={size} />
                    </span>
                    <Icon name="down" size={18} className={`shrink-0 text-muted transition-transform ${on ? "rotate-180" : ""}`} />
                  </button>
                </h3>
                {on ? (
                  <div id={part} className="pb-2">
                    <Rows label={g.name || NO_GROUP}>
                      {items.filter((i) => !isDone(i)).map(line)}
                      {coming.map((x) => (
                        <SentRow key={x.key} name={x.what.name} drop={held && !x.id ? () => drop(x) : undefined} />
                      ))}
                      {items.filter(isDone).map(line)}
                    </Rows>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {children}
      {pane}
    </Block>
  );
  if (!brief) return list;

  const missing = all.filter((i) => !isDone(i));
  return (
    <>
      <div className="phone:hidden">{list}</div>
      {missing.length > 0 ? (
        <div className="desk:hidden">
          <Block title="Falta fazer" count={counted(missing.length, "item", "itens")}>
            <Rows label="Falta fazer">
              {missing.slice(0, FIRST).map((i) => (
                <Row key={i.id} foot={wrong(i, true)} lead={<ItemTick item={i} checked={false} onPress={() => change(i, true, true)} />} title={i.title} meta={i.category} />
              ))}
            </Rows>
            <Link href={brief.href} className={`self-start ${button.tonal}`}>
              Ver o checklist
            </Link>
          </Block>
        </div>
      ) : total === 0 && brief.invites ? (
        <div className="desk:hidden">
          <Block title="Falta fazer">
            <p className="text-muted">O que levar e o que resolver antes de ir?</p>
            <Link href={brief.href} className={`self-start ${button.tonal}`}>
              Começar o checklist
            </Link>
          </Block>
        </div>
      ) : null}
    </>
  );
}

/** "+ Grupo": a name, which the next items go to. Nothing is saved before one does. */
function NewGroup({ named }: { named: (name: string) => void }) {
  const close = useCloseSheet();
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(false);
  const { put, said } = useProblems();
  return (
    <form
      noValidate
      data-unsaved={typed ? "" : undefined}
      onInput={() => setTyped(field.current!.value.trim() !== "")}
      onSubmit={(e) => {
        e.preventDefault();
        const name = field.current!.value.trim();
        if (!name) return put(field.current!, "Escreva o nome do grupo.");
        named(name);
        close();
      }}
      className={sheetBody}
    >
      <div className="flex items-start gap-2">
        <Checked className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input ref={field} data-focus="" type="text" aria-label="Nome do grupo" placeholder="Nome do grupo" maxLength={GROUP_MAX} autoComplete="off" enterKeyHint="done" className={inputClass} />
        </Checked>
        <button type="submit" className={button.primary}>
          Usar
        </button>
      </div>
      {said}
    </form>
  );
}

/** The keyboard goes to the next item when this one leaves the list. */
function ItemTick({ item, checked, onPress }: { item: Item; checked: boolean; onPress: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const remember = useLeave(button);
  const press = () => {
    remember();
    onPress();
  };
  return <TickButton ref={button} id={item.id} title={item.title} checked={checked} onPress={press} />;
}

/** The group of an item: one that exists, or a new one, which counts first. */
function GroupFields({ groups, value = "" }: { groups: string[]; value?: string }) {
  return (
    <>
      {groups.length > 0 ? (
        <div className="min-w-0 flex-1 basis-32">
          <Select name="group" label="Grupo" options={Object.fromEntries(groups.map((g) => [g, g]))} value={value} empty={NO_GROUP} />
        </div>
      ) : null}
      <input
        name="new_group"
        maxLength={60}
        placeholder={groups.length > 0 ? "Novo grupo" : "Grupo (opcional)"}
        aria-label={groups.length > 0 ? "Ou um grupo novo" : "Grupo (opcional)"}
        className={`${inputClass} flex-1 basis-32`}
      />
    </>
  );
}

/** "Copiar de outra viagem": the trip, then its groups, all chosen at first. */
export function CopyChecklist({ trip, sources }: { trip: string; sources: { id: string; label: string; groups: { name: string; count: number }[] }[] }) {
  const [from, setFrom] = useState("");
  const [left, setLeft] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [copying, start] = useTransition();
  const groups = sources.find((s) => s.id === from)?.groups ?? [];
  const chosen = groups.map((g) => g.name).filter((g) => !left.includes(g));

  return (
    <div className="flex flex-col gap-3">
      <Field label="Viagem">
        <select
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setLeft([]);
            setNotice(null);
          }}
          className={inputClass}
        >
          <option value="">Escolha</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
      {groups.map((g) => (
        <label key={g.name} className="flex min-h-control items-center gap-3">
          <input type="checkbox" checked={!left.includes(g.name)} onChange={(e) => setLeft(e.target.checked ? left.filter((x) => x !== g.name) : [...left, g.name])} className="size-5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">
            {g.name || NO_GROUP} <span className="text-muted">({g.count})</span>
          </span>
        </label>
      ))}
      {from ? (
        <WorkButton
          pending={copying}
          waiting="Copiando…"
          disabled={chosen.length === 0}
          onClick={() => start(async () => setNotice(await copyFrom(from, trip, chosen).catch(() => "Não consegui copiar o checklist.")))}
          className="self-end"
        >
          Copiar
        </WorkButton>
      ) : null}
      {notice ? (
        <p role="status" className="text-label">
          {notice}
        </p>
      ) : null}
    </div>
  );
}

/** How far a checklist is, as a bar and in words. `name`: said before them where no heading does. */
export function ChecklistProgress({ done, total, name }: { done: number; total: number; name?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="min-w-12 flex-1">
        <Meter done={done} total={total} />
      </div>
      <span className="max-w-full shrink-0 text-label">
        {name ? `${name}: ` : ""}
        {done} de {total}
      </span>
    </div>
  );
}
