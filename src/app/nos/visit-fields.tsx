"use client";

import { useState } from "react";
import { Field, inputClass, pairClass } from "@/components/fields";
import { PLACE_KINDS } from "@/lib/vocab";

/** The place of a visit: one from the list, or a new name with what is known of it. */
export function PlaceChoice({ places }: { places: { id: string; label: string }[] }) {
  const [chosen, setChosen] = useState("");
  return (
    <>
      <Field label="Lugar">
        <select name="place_id" value={chosen} onChange={(e) => setChosen(e.target.value)} className={inputClass}>
          <option value="">Lugar novo</option>
          {places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>
      {chosen ? null : (
        <div className={pairClass}>
          <Field label="Nome do lugar novo">
            <input name="name" required maxLength={120} className={inputClass} />
          </Field>
          <Field label="Bairro (opcional)">
            <input name="neighborhood" maxLength={80} className={inputClass} />
          </Field>
          <Field label="Tipo">
            <select name="kind" defaultValue="restaurant" className={inputClass}>
              {Object.entries(PLACE_KINDS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cozinhas, separadas por vírgula">
            <input name="cuisines" maxLength={200} className={inputClass} />
          </Field>
        </div>
      )}
    </>
  );
}

type Dish = { id: string; name: string; rating: string; notes: string };

/** What was ordered: rows added one by one, each with its own rating. A row with no name is not saved. */
export function DishFields({ saved = [] }: { saved?: Dish[] }) {
  const [rows, setRows] = useState(() => saved.map((dish) => ({ key: dish.id, dish: dish as Dish | null })));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-1 text-sm text-neutral-600">Pratos</legend>
      {rows.map(({ key, dish }) => (
        <div key={key} className="flex flex-wrap items-center gap-2 rounded-md bg-neutral-50 p-2">
          <input type="hidden" name="item_id" value={dish?.id ?? ""} />
          <input name="item_name" defaultValue={dish?.name} maxLength={120} placeholder="Prato" aria-label="Prato" className={`${inputClass} flex-1 basis-32`} />
          <input
            name="item_rating"
            defaultValue={dish?.rating}
            inputMode="decimal"
            maxLength={4}
            placeholder="1 a 5"
            aria-label="Nota do prato, de 1 a 5"
            className={`${inputClass} max-w-16`}
          />
          <input
            name="item_notes"
            defaultValue={dish?.notes}
            maxLength={500}
            placeholder="Observação"
            aria-label="Observação do prato"
            className={`${inputClass} flex-1 basis-40`}
          />
          <button type="button" onClick={() => setRows(rows.filter((r) => r.key !== key))} className="text-sm text-neutral-600 underline">
            Tirar
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setRows([...rows, { key: crypto.randomUUID(), dish: null }])}
        className="self-start rounded-md border border-neutral-300 px-3 py-1 text-sm"
      >
        Adicionar prato
      </button>
    </fieldset>
  );
}
