"use client";

import { useOptimistic, useState, useTransition } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { copyFrom, deleteRow, tick, writeItem } from "./trip-actions";
import { quiet, save } from "./styles";

type Item = { id: string; title: string; category: string | null; is_done: boolean };
type Group<T> = { name: string; items: T[] };

const NO_GROUP = "Sem grupo";

/** The checklist of a trip: a tick is saved at once and shown before the answer comes. */
export function Checklist({ trip, groups }: { trip: string; groups: Group<Item>[] }) {
  const [ticks, setTick] = useOptimistic<Record<string, boolean>, [string, boolean]>({}, (all, [id, done]) => ({ ...all, [id]: done }));
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const names = groups.map((g) => g.name).filter(Boolean);
  const isDone = (i: Item) => ticks[i.id] ?? i.is_done;

  const change = (id: string, done: boolean) =>
    start(async () => {
      setTick([id, done]);
      setFailed(await tick(id, done).then(() => false, () => true));
    });

  return (
    <>
      {failed ? (
        <p role="status" className="text-sm text-amber-800">
          Não consegui salvar a última marcação. Confira a conexão e tente de novo.
        </p>
      ) : null}
      {groups.map((g) => (
        <section key={g.name} className="flex flex-col gap-1">
          <h4 className="flex items-baseline justify-between gap-3 text-sm font-medium">
            <span className="min-w-0 wrap-anywhere">{g.name || (names.length > 0 ? NO_GROUP : "Itens")}</span>
            <span className="shrink-0 font-normal text-neutral-500">
              {g.items.filter(isDone).length} de {g.items.length}
            </span>
          </h4>
          <ul className="flex flex-col">
            {g.items.map((i) => (
              <li key={i.id} className="flex flex-col gap-2 py-1">
                <div className="flex items-start justify-between gap-3">
                  <label className="flex min-w-0 items-start gap-2">
                    <input type="checkbox" checked={isDone(i)} onChange={(e) => change(i.id, e.target.checked)} className="mt-1 size-4 shrink-0" />
                    <span className={`min-w-0 wrap-anywhere ${isDone(i) ? "text-neutral-500 line-through" : ""}`}>{i.title}</span>
                  </label>
                  <button type="button" onClick={() => setEditing(editing === i.id ? null : i.id)} aria-expanded={editing === i.id} className="shrink-0 text-sm text-neutral-600 underline">
                    {editing === i.id ? "Fechar" : "Editar"}
                  </button>
                </div>
                {editing === i.id ? (
                  <div className="flex flex-col gap-3 rounded-md bg-neutral-50 p-2">
                    <ItemForm key={`${i.title}|${i.category}`} trip={trip} groups={names} item={i} />
                    <form action={deleteRow} className="self-start">
                      <input type="hidden" name="table" value="trip_checklist_items" />
                      <input type="hidden" name="id" value={i.id} />
                      <ConfirmButton />
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <details>
        <summary className="cursor-pointer text-sm text-neutral-600">Novo item</summary>
        <div className="pt-2">
          <ItemForm trip={trip} groups={names} />
        </div>
      </details>
    </>
  );
}

function ItemForm({ trip, groups, item }: { trip: string; groups: string[]; item?: Item }) {
  return (
    <NoticeForm action={writeItem} keep className="flex flex-col gap-2">
      <input type="hidden" name="trip_id" value={trip} />
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <Field label="Item">
        <input name="title" defaultValue={item?.title} required maxLength={160} className={inputClass} />
      </Field>
      <div className={pairClass}>
        {groups.length > 0 ? (
          <Field label="Grupo">
            <Select name="group" options={Object.fromEntries(groups.map((g) => [g, g]))} value={item?.category ?? ""} empty={NO_GROUP} />
          </Field>
        ) : null}
        <Field label={groups.length > 0 ? "Ou um grupo novo" : "Grupo (opcional)"}>
          <input name="new_group" maxLength={60} className={inputClass} />
        </Field>
      </div>
      <SubmitButton className={save}>{item ? "Salvar" : "Adicionar"}</SubmitButton>
    </NoticeForm>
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
    <div className="flex flex-col gap-2 pt-2">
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
        <label key={g.name} className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={!left.includes(g.name)} onChange={(e) => setLeft(e.target.checked ? left.filter((x) => x !== g.name) : [...left, g.name])} className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 wrap-anywhere">
            {g.name || NO_GROUP} <span className="text-neutral-500">({g.count})</span>
          </span>
        </label>
      ))}
      {from ? (
        <button
          type="button"
          disabled={copying || chosen.length === 0}
          onClick={() => start(async () => setNotice(await copyFrom(from, trip, chosen).catch(() => "Não consegui copiar o checklist.")))}
          className={`${quiet} self-end disabled:opacity-60`}
        >
          {copying ? "Copiando…" : "Copiar"}
        </button>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-neutral-700">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
