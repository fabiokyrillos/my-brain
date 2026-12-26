"use client";

import { useState } from "react";
import { button } from "@/components/button";
import { Checked, Field, inputClass } from "@/components/fields";
import { Surface } from "@/components/surface";
import { PlaceFields } from "./place-fields";

/** The place of a visit: one from the list, or a new name with what is known of it. `children`: the visit, before the details of a new place. */
export function PlaceChoice({ places, usualCity, children }: { places: { id: string; label: string }[]; usualCity: string | null; children: React.ReactNode }) {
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
      <PlaceFields off={chosen !== ""} usualCity={usualCity}>
        {children}
      </PlaceFields>
    </>
  );
}

type Dish = { id: string; name: string; rating: string; notes: string };

/** What was ordered: rows added one by one, each with its own rating. A row with no name is not saved. */
export function DishFields({ saved = [] }: { saved?: Dish[] }) {
  const [rows, setRows] = useState(() => saved.map((dish) => ({ key: dish.id, dish: dish as Dish | null })));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-1.5 text-label">Pratos</legend>
      {rows.map(({ key, dish }) => (
        <Surface room="p-2" key={key}>
          <Checked className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="item_id" value={dish?.id ?? ""} />
            <input name="item_name" defaultValue={dish?.name} maxLength={120} placeholder="Prato" aria-label="Prato" className={`${inputClass} flex-1 basis-32`} />
            <input
              name="item_rating"
              defaultValue={dish?.rating}
              inputMode="decimal"
              maxLength={4}
              placeholder="1 a 5"
              aria-label="Nota do prato, de 1 a 5"
              className={`${inputClass} max-w-20`}
            />
            <input
              name="item_notes"
              defaultValue={dish?.notes}
              maxLength={500}
              placeholder="Observação"
              aria-label="Observação do prato"
              className={`${inputClass} flex-1 basis-40`}
            />
            <button type="button" onClick={() => setRows(rows.filter((r) => r.key !== key))} className={button.tonal}>
              Tirar
            </button>
          </Checked>
        </Surface>
      ))}
      <button
        type="button"
        onClick={() => setRows([...rows, { key: crypto.randomUUID(), dish: null }])}
        className={`self-start ${button.secondary}`}
      >
        Adicionar prato
      </button>
    </fieldset>
  );
}
