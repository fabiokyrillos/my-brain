"use client";

import { useState } from "react";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import type { Country } from "@/lib/trips";
import { BRAZIL_STATES } from "@/lib/vocab";

type SavedCity = { name: string; country_code: string; state_code: string | null };

/** A city's name, its country, and its state when the country is Brazil. */
export function CityFields({ countries, saved }: { countries: Country[]; saved?: SavedCity }) {
  const [country, setCountry] = useState(saved?.country_code ?? "");
  return (
    <div className={pairClass}>
      <Field label="Nome da cidade">
        <input name="city_name" defaultValue={saved?.name} required maxLength={80} className={inputClass} />
      </Field>
      <Field label="País">
        <select name="country" value={country} onChange={(e) => setCountry(e.target.value)} required className={inputClass}>
          <option value="">Escolha</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
      </Field>
      {country === "BR" ? (
        <Field label="Estado">
          <Select name="state" options={BRAZIL_STATES} value={saved?.state_code ?? ""} empty="Escolha" />
        </Field>
      ) : null}
    </div>
  );
}

/** The city of a stop: one of those that exist, or a new one. */
export function CityChoice({ cities, countries, saved = "" }: { cities: { id: string; label: string }[]; countries: Country[]; saved?: string }) {
  const [chosen, setChosen] = useState(saved);
  return (
    <>
      <Field label="Cidade">
        <select name="city_id" value={chosen} onChange={(e) => setChosen(e.target.value)} className={inputClass}>
          <option value="">Cidade nova</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      {chosen ? null : <CityFields countries={countries} />}
    </>
  );
}
