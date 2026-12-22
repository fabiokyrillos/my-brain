"use client";

import { useOptimistic, useState, useTransition } from "react";
import { AddRow } from "@/components/add-row";
import { Empty, Row, Rows } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { useSay } from "@/components/done-line";
import { Field, Select, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton, WorkButton } from "@/components/submit-button";
import { TickButton } from "@/components/tick";
import { copyFrom, deleteRow, tick, writeItem } from "./trip-actions";

type Item = { id: string; title: string; category: string | null; is_done: boolean };
type Group<T> = { name: string; items: T[] };

const NO_GROUP = "Sem grupo";

/** The checklist of a trip: how much is done, then the items by group. A tick is saved at once and shown before the answer comes. */
export function Checklist({ trip, groups }: { trip: string; groups: Group<Item>[] }) {
  const say = useSay();
  const [ticks, setTick] = useOptimistic<Record<string, boolean>, [string, boolean]>({}, (all, [id, done]) => ({ ...all, [id]: done }));
  const [, start] = useTransition();
  const names = groups.map((g) => g.name).filter(Boolean);
  const isDone = (i: Item) => ticks[i.id] ?? i.is_done;
  const items = groups.flatMap((g) => g.items);
  const done = items.filter(isDone).length;

  const change = (id: string, to: boolean) => {
    say(null);
    start(async () => {
      setTick([id, to]);
      if (!(await tick(id, to).catch(() => false))) say({ error: "Não consegui salvar a última marcação. Confira a conexão e tente de novo." });
    });
  };

  return (
    <>
      {items.length > 0 ? (
        <ChecklistProgress done={done} total={items.length} />
      ) : (
        <Empty>Nada na lista ainda. Escreva o primeiro item aqui embaixo.</Empty>
      )}
      {groups.map((g) => (
        <div key={g.name} className="flex flex-col pt-2">
          {names.length > 0 ? (
            <h3 className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 wrap-anywhere">{g.name || NO_GROUP}</span>
              <span className="shrink-0 text-meta text-muted">
                {g.items.filter(isDone).length} de {g.items.length}
              </span>
            </h3>
          ) : null}
          <Rows label={g.name || NO_GROUP}>
            {g.items.map((i) => (
              <Row
                key={i.id}
                quiet={isDone(i)}
                lead={<TickButton id={i.id} title={i.title} checked={isDone(i)} onPress={() => change(i.id, !isDone(i))} />}
                title={<span className={isDone(i) ? "line-through decoration-1" : ""}>{i.title}</span>}
                opens={{ look: "edit", label: `Editar: ${i.title}`, form: <EditItem key={`${i.title}|${i.category}`} trip={trip} groups={names} item={i} /> }}
              />
            ))}
          </Rows>
        </div>
      ))}
      <div className="border-t border-line pt-3">
        <AddRow action={writeItem} label="Adicionar o item">
          <input type="hidden" name="trip_id" value={trip} />
          <input name="title" required maxLength={160} placeholder="Item" aria-label="Item" className={`${inputClass} basis-full`} />
          <GroupFields groups={names} />
        </AddRow>
      </div>
    </>
  );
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

function EditItem({ trip, groups, item }: { trip: string; groups: string[]; item: Item }) {
  return (
    <div className="flex flex-col gap-4">
      <NoticeForm action={writeItem} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
        <input type="hidden" name="trip_id" value={trip} />
        <input type="hidden" name="id" value={item.id} />
        <Field label="Item">
          <input name="title" defaultValue={item.title} required maxLength={160} className={inputClass} />
        </Field>
        <div className="flex flex-wrap gap-3">
          <GroupFields groups={groups} value={item.category ?? ""} />
        </div>
      </NoticeForm>
      <DeleteForm action={deleteRow.bind(null, "trip_checklist_items")} id={item.id} />
    </div>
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
    <div className="flex items-center gap-3">
      <div aria-hidden className="h-2 flex-1 rounded-full bg-line">
        <div className="h-2 rounded-full bg-ink transition-[width]" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <span className="text-label">
        {name ? `${name}: ` : ""}
        {done} de {total}
      </span>
    </div>
  );
}
