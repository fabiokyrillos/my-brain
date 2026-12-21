"use client";

import { useRef, useState, useTransition } from "react";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import type { Found } from "@/lib/place-lookup";
import { PLACE_KINDS, type PlaceKind } from "@/lib/vocab";
import { lookUpPlace } from "./actions";
import { quiet } from "./styles";

const FILLED = ["neighborhood", "city", "address", "kind", "cuisines", "instagram_url", "maps_url"] as const;
type Filled = (typeof FILLED)[number];
type Saved = { name: string } & Record<Filled, string | null>;

const FAILED = "A busca não respondeu. Nada mudou no formulário; tente de novo daqui a pouco.";
const NOTHING = "Não achei dados confiáveis de um único lugar com esse nome. Confira o nome, o bairro e a cidade; se houver mais de uma unidade, diga o bairro.";

/**
 * The fields of a place, new or saved, with "Buscar dados": it fills the fields with what the web says, marks each one
 * it changed with what was there before, and saves nothing; the form's own button does.
 */
export function PlaceFields({ saved, usualCity }: { saved?: Saved; usualCity: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [searching, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  const [before, setBefore] = useState<Partial<Record<Filled, string>>>({});
  const [found, setFound] = useState<Found | null>(null);
  const [noCity, setNoCity] = useState(!saved?.city);

  const field = (name: string) => box.current?.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`) as HTMLInputElement;
  const unmark = (name: string) => setBefore((marks) => Object.fromEntries(Object.entries(marks).filter(([k]) => k !== name)));
  const put = (name: Filled, value: string) => {
    field(name).value = value;
    if (name === "city") setNoCity(!value);
  };

  function look() {
    const place = { name: field("name").value.trim(), neighborhood: field("neighborhood").value, city: field("city").value };
    if (!place.name) return setNotice("Escreva o nome do lugar para buscar.");
    setNotice(null);
    start(async () => {
      const result = await lookUpPlace(place).catch(() => ({ failed: "error" }) as const);
      if ("failed" in result) return setNotice(result.failed === "nothing" ? NOTHING : FAILED);
      const marks: typeof before = {};
      for (const name of FILLED) {
        const value = name === "cuisines" ? result.found.cuisines.join(", ") : result.found[name];
        const old = field(name).value;
        if (!value || value === old) continue;
        marks[name] = old;
        put(name, value);
      }
      setBefore(marks);
      setFound(result.found);
      setNotice(
        Object.keys(marks).length > 0
          ? "Confira os campos marcados antes de salvar. Nada foi salvo ainda."
          : "A busca não trouxe nada diferente do que já está aqui.",
      );
    });
  }

  const mark = (name: Filled) => {
    const old = before[name];
    if (old === undefined) return null;
    return (
      <p className="flex flex-wrap gap-x-2 pt-1 text-xs text-blue-800">
        <span className="wrap-anywhere">Encontrado na busca{old ? ` · antes: ${name === "kind" ? PLACE_KINDS[old as PlaceKind] : old}` : ""}</span>
        <button
          type="button"
          className="underline"
          onClick={() => {
            put(name, old);
            unmark(name);
          }}
        >
          {old ? "Voltar ao de antes" : "Limpar"}
        </button>
      </p>
    );
  };
  const text = (name: Filled, label: string, maxLength: number, address = false) => (
    <div className="min-w-0">
      <Field label={label}>
        <input name={name} defaultValue={saved?.[name] ?? ""} maxLength={maxLength} autoCapitalize={address ? "none" : undefined} className={inputClass} />
      </Field>
      {mark(name)}
    </div>
  );

  return (
    <div
      ref={box}
      className="flex flex-col gap-2"
      // A field changed by hand is the person's again; the state and the country found go with the city they came with.
      onInput={(e) => {
        const { name, value } = e.target as HTMLInputElement;
        unmark(name);
        if (name === "city") {
          setNoCity(!value);
          setFound((f) => f && { ...f, state: null, country: null });
        }
      }}
    >
      <div className={pairClass}>
        <Field label="Nome">
          <input name="name" defaultValue={saved?.name} required maxLength={120} className={inputClass} />
        </Field>
        {text("neighborhood", "Bairro", 80)}
        <div className="min-w-0">
          {text("city", "Cidade", 80)}
          {noCity && usualCity ? (
            <button type="button" onClick={() => put("city", usualCity)} className="pt-1 text-xs text-neutral-600 underline">
              Usar {usualCity}
            </button>
          ) : null}
        </div>
        <button type="button" onClick={look} disabled={searching} className={`${quiet} self-end justify-self-start disabled:opacity-60`}>
          {searching ? "Buscando… pode levar meio minuto" : "Buscar dados"}
        </button>
      </div>
      <div role="status" className="flex flex-col gap-1 text-sm empty:hidden">
        {notice && !searching ? <p className="text-amber-800">{notice}</p> : null}
        {found && found.sources.length > 0 ? (
          <p className="flex flex-wrap gap-x-3">
            <span className="text-neutral-500">Fontes:</span>
            {found.sources.map((s) => (
              <a key={s} href={s} title={s} target="_blank" rel="noopener noreferrer" className="wrap-anywhere text-blue-700 underline">
                {new URL(s).hostname.replace(/^www\./, "")}
              </a>
            ))}
          </p>
        ) : null}
      </div>
      <div className={pairClass}>
        <div className="min-w-0">
          <Field label="Tipo">
            <Select name="kind" options={PLACE_KINDS} value={saved?.kind ?? "restaurant"} />
          </Field>
          {mark("kind")}
        </div>
        {text("cuisines", "Cozinhas, separadas por vírgula", 400)}
        {text("address", "Endereço (rua e número)", 200)}
        {text("instagram_url", "Instagram (endereço ou @nome)", 500, true)}
        {text("maps_url", "Mapa (link do Google Maps)", 2000, true)}
      </div>
      {found ? (
        <>
          <input type="hidden" name="searched" value="1" />
          <input type="hidden" name="found_state" value={found.state ?? ""} />
          <input type="hidden" name="found_country" value={found.country ?? ""} />
        </>
      ) : null}
    </div>
  );
}
