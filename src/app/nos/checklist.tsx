"use client";

import { useId, useOptimistic, useRef, useState, useTransition } from "react";
import { AddRow } from "@/components/add-row";
import { Bar } from "@/components/bar";
import { Empty, Row, Rows } from "@/components/block";
import { pill } from "@/components/button";
import { useSay } from "@/components/done-line";
import { Field, Select, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { useLeave } from "@/components/leave";
import { Again, Notice } from "@/components/notice";
import { Opener, sheetBody } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { TickButton } from "@/components/tick";
import { fold } from "@/lib/text";
import { copyFrom, deleteRow, tick, writeItem } from "./trip-actions";

type Item = { id: string; title: string; category: string | null; is_done: boolean };
type Group<T> = { name: string; items: T[] };

const NO_GROUP = "Sem grupo";
const UNSAVED = "Não consegui salvar a última marcação. Confira a conexão e tente de novo.";

/**
 * The checklist of a trip: how much is done, then a line for each group, which opens in place with its items, one group at
 * a time. A tick is saved at once and shown before the answer comes. A group with everything done goes to the end, but
 * not while it is open.
 */
export function Checklist({ trip, groups, done, total }: { trip: string; groups: Group<Item>[]; done: number; total: number }) {
  const say = useSay();
  const [ticks, setTick] = useOptimistic<Record<string, boolean>, [string, boolean]>({}, (all, [id, to]) => ({ ...all, [id]: to }));
  const [, start] = useTransition();
  const [open, setOpen] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  /** The item whose tick could not be saved, and what it was to be. */
  const [failed, setFailed] = useState<[string, boolean] | null>(null);
  const base = useId();
  const names = groups.map((g) => g.name).filter(Boolean);
  const isDone = (i: Item) => ticks[i.id] ?? i.is_done;
  const isOpen = (g: Group<Item>) => open !== null && fold(g.name) === fold(open);
  const settled = (g: Group<Item>) => g.items.every(isDone);
  const shown = groups.filter((g) => !left || !settled(g)).sort((a, b) => Number(settled(a) && !isOpen(a)) - Number(settled(b) && !isOpen(b)));

  const change = (i: Item, to: boolean) => {
    say(null);
    setFailed(null);
    start(async () => {
      setTick([i.id, to]);
      const saved = await tick(i.id, to).catch(() => false);
      if (!saved) setFailed([i.id, to]);
      // With "Só o que falta" the item leaves the list, and is put back from the line at the foot.
      else if (left && to) say({ text: "Item feito", undo: async () => ((await tick(i.id, false).catch(() => false)) ? null : UNSAVED), tick: i.id });
    });
  };

  return (
    <>
      {total > 0 ? (
        <>
          <ChecklistProgress done={done} total={total} />
          <button type="button" aria-pressed={left} onClick={() => setLeft(!left)} className={`self-start ${pill(left)}`}>
            Só o que falta
          </button>
        </>
      ) : (
        <Empty title="Nada na lista ainda.">O que levar e o que resolver antes de ir fica aqui, para vocês dois marcarem.</Empty>
      )}
      {left && total > 0 && shown.length === 0 ? <Empty>Não falta nada: tudo feito.</Empty> : null}
      <div className="flex flex-col divide-y divide-line">
        {shown.map((g) => {
          const [on, count] = [isOpen(g), g.items.filter(isDone).length];
          const id = `${base}-${g.name}`;
          return (
            <div key={g.name} className="flex flex-col">
              <h3 className="text-body text-ink">
                <button type="button" aria-expanded={on} aria-controls={on ? id : undefined} onClick={() => setOpen(on ? null : g.name)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="min-w-0 font-semibold wrap-anywhere">{g.name || (names.length > 0 ? NO_GROUP : "Itens")}</span>
                      <span className="text-meta font-normal text-muted">{count === g.items.length ? "tudo feito" : `${count} de ${g.items.length}`}</span>
                    </span>
                    <Bar thin done={count} total={g.items.length} />
                  </span>
                  <Icon name="down" size={18} className={`shrink-0 text-muted transition-transform ${on ? "rotate-180" : ""}`} />
                </button>
              </h3>
              {on ? (
                <div id={id} className="pb-2">
                  <Rows label={g.name || NO_GROUP}>
                    {g.items
                      .filter((i) => !left || !isDone(i))
                      .map((i) => (
                        <Row
                          key={i.id}
                          foot={
                            failed?.[0] === i.id ? (
                              <Notice kind="danger" role="alert" action={<Again onPress={() => change(i, failed[1])} />}>
                                {UNSAVED}
                              </Notice>
                            ) : undefined
                          }
                          quiet={isDone(i)}
                          lead={<ItemTick item={i} checked={isDone(i)} onPress={() => change(i, !isDone(i))} />}
                          title={<span className={isDone(i) ? "line-through decoration-1" : ""}>{i.title}</span>}
                          edit={{
                            name: `Editar: ${i.title}`,
                            title: "Editar item",
                            action: writeItem,
                            fields: (
                              <>
                                <input type="hidden" name="trip_id" value={trip} />
                                <input type="hidden" name="id" value={i.id} />
                                <Field label="Item">
                                  <input name="title" defaultValue={i.title} required maxLength={160} className={inputClass} />
                                </Field>
                                <div className="flex flex-wrap gap-3">
                                  <GroupFields groups={names} value={i.category ?? ""} />
                                </div>
                              </>
                            ),
                            remove: { action: deleteRow.bind(null, "trip_checklist_items"), id: i.id },
                          }}
                        />
                      ))}
                  </Rows>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="border-t border-line pt-3">
        <Opener stays label="Novo item">
          <NewItems
            trip={trip}
            groups={names}
            added={(group) => setOpen(group)}
          />
        </Opener>
      </div>
    </>
  );
}

/** Items one after the other: after each the field is empty again, and says what went to the list. */
function NewItems({ trip, groups, added }: { trip: string; groups: string[]; added: (group: string) => void }) {
  const [last, setLast] = useState<string | null>(null);
  return (
    <div className={sheetBody}>
      <AddRow
        action={async (previous, form) => {
          const answer = await writeItem(previous, form);
          setLast(answer ? null : String(form.get("title") ?? "").trim());
          // What was added is in front of the person when the sheet goes.
          if (!answer) added(String(form.get("new_group") || form.get("group") || "").trim());
          return answer;
        }}
        label="Adicionar o item"
      >
        <input type="hidden" name="trip_id" value={trip} />
        <input name="title" required maxLength={160} placeholder="Item" aria-label="Item" className={`${inputClass} basis-full`} />
        <GroupFields groups={groups} />
      </AddRow>
      <p role="status" className="text-label wrap-anywhere text-muted">
        {last ? `Na lista: ${last}` : ""}
      </p>
    </div>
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
        <label key={g.name} className="flex min-h-11 items-center gap-3">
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
        <Bar done={done} total={total} />
      </div>
      <span className="max-w-full shrink-0 text-label">
        {name ? `${name}: ` : ""}
        {done} de {total}
      </span>
    </div>
  );
}
