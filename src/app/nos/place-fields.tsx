"use client";

import { button } from "@/components/button";
import { WorkButton } from "@/components/submit-button";
import { Notice } from "@/components/notice";
import { useRef, useState, useTransition } from "react";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { MoreDetails } from "@/components/more-details";
import { FILLED, type Fill, type Filled, type FromLink, fillsOf, mapsLinkIn } from "@/lib/place-lookup";
import { PLACE_KINDS, type PlaceKind } from "@/lib/vocab";
import { lookUpPlace } from "./actions";

type Saved = Record<Filled, string | null>;
/** Where the values came from, and what the table does not keep but helps to find the pin. */
type Origin = { sources: string[]; osm: boolean; state: string | null; country: string | null };

const FAILED = "A busca não respondeu. Nada mudou no formulário; tente de novo daqui a pouco.";
const NOTHING = "Não achei dados confiáveis de um único lugar com esse nome. Confira o nome, o bairro e a cidade; se houver mais de uma unidade, diga o bairro.";
const UNNAMED = "Escreva o nome do lugar para buscar.";
const UNOPENED = "Não consegui abrir o link do mapa agora. ";
const LINK_ONLY = "O link do mapa foi lido, mas a busca não trouxe mais nada. Confira os campos antes de salvar. Nada foi salvo ainda.";

function noticeOf(link: FromLink | null, failed: "nothing" | "error" | "unnamed" | null, changed: boolean) {
  if (link?.outcome === "read" && failed) return failed === "unnamed" ? `O link do mapa foi lido, mas não diz o nome. ${UNNAMED}` : LINK_ONLY;
  const said = failed
    ? { nothing: NOTHING, error: FAILED, unnamed: UNNAMED }[failed]
    : changed
      ? "Confira os campos marcados antes de salvar. Nada foi salvo ainda."
      : "A busca não trouxe nada diferente do que já está aqui.";
  return link?.outcome === "failed" ? UNOPENED + said : said;
}

/**
 * The fields of a place, new or saved, with "Buscar dados": it fills the fields with what the Google Maps link in the
 * form and the web say, marks each one it changed with its origin and what was there before, and saves nothing; the
 * form's own button does. `short`: the name, the kind and the neighbourhood, and the rest in "Mais detalhes", with the
 * `children`. `named`: told of each change of the name.
 */
export function PlaceFields({ saved, usualCity, short = false, named, children }: { saved?: Partial<Saved>; usualCity: string | null; short?: boolean; named?: (name: string) => void; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [searching, start] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  const [before, setBefore] = useState<Partial<Record<Filled, { old: string; from: Fill["from"] }>>>({});
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [pressed, setPressed] = useState(false);
  const [noCity, setNoCity] = useState(!saved?.city);
  const field = (name: string) => box.current?.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`) as HTMLInputElement;
  const unmark = (name: string) => setBefore((marks) => Object.fromEntries(Object.entries(marks).filter(([k]) => k !== name)));
  const put = (name: Filled, value: string) => {
    field(name).value = value;
    if (name === "name") named?.(value);
    if (name === "city") setNoCity(!value);
  };

  function look() {
    const now = () => Object.fromEntries(FILLED.map((name) => [name, field(name).value])) as Record<Filled, string>;
    const { name, neighborhood, city, maps_url } = now();
    if (!name.trim() && !mapsLinkIn(maps_url)) return setNotice(UNNAMED);
    setNotice(null);
    setPressed(true);
    start(async () => {
      const { link, search } = await lookUpPlace({ name, neighborhood, city, maps_url }).catch(() => ({ link: null, search: { failed: "error" } as const }));
      const found = "found" in search ? search.found : null;
      const failed = "failed" in search ? search.failed : null;
      const held = now(); // what was typed while the search ran counts
      const fills = Object.entries(fillsOf(held, link, found)) as [Filled, Fill][];
      setNotice(noticeOf(link, failed, fills.length > 0));
      if (!found && link?.outcome !== "read") return;
      for (const [filled, { value }] of fills) put(filled, value);
      const marks = Object.fromEntries(fills.map(([filled, { from }]) => [filled, { old: held[filled], from }]));
      const osm = fills.some(([filled, { from }]) => from === "link" && filled !== "name");
      // A second press fills less, since the fields now hold the first one's values: those keep their marks and credit.
      setBefore((marked) => ({ ...marked, ...marks }));
      setOrigin((o) => ({
        sources: found?.sources ?? o?.sources ?? [],
        osm: osm || Boolean(o?.osm),
        state: found?.state ?? link?.state ?? null,
        country: found?.country ?? link?.country ?? null,
      }));
    });
  }

  const mark = (name: Filled) => {
    const { old, from } = before[name] ?? {};
    if (old === undefined) return null;
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-meta">
        <span className="wrap-anywhere">Encontrado {from === "link" ? "no link" : "na busca"}{old ? ` · antes: ${name === "kind" ? PLACE_KINDS[old as PlaceKind] : old}` : ""}</span>
        <button
          type="button"
          className={button.tonal}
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
        <input name={name} data-focus={short && name === "name" ? "" : undefined} defaultValue={saved?.[name] ?? ""} required={name === "name"} maxLength={maxLength} autoCapitalize={address ? "none" : undefined} className={inputClass} />
      </Field>
      {mark(name)}
    </div>
  );

  const kind = (
    <div className="min-w-0">
      <Field label="Tipo">
        <Select name="kind" options={PLACE_KINDS} value={saved?.kind ?? "restaurant"} />
      </Field>
      {mark("kind")}
    </div>
  );
  const city = (
    <div className="min-w-0">
      {text("city", "Cidade", 80)}
      {noCity && usualCity ? (
        <button type="button" onClick={() => put("city", usualCity)} className={button.tonal}>
          Usar {usualCity}
        </button>
      ) : null}
    </div>
  );
  const search = (
    <WorkButton onClick={look} pending={searching} waiting="Buscando… pode levar meio minuto" className="self-end justify-self-start">
      Buscar dados
    </WorkButton>
  );
  const told = (
    <div role="status" className="flex flex-col gap-1 text-meta empty:hidden">
      {notice && !searching ? <Notice kind="warning">{notice}</Notice> : null}
      {origin && (origin.osm || origin.sources.length > 0) ? (
        <p className="flex flex-wrap gap-x-3">
          <span className="text-muted">Fontes:</span>
          {origin.sources.map((s) => (
            <a key={s} href={s} title={s} target="_blank" rel="noopener noreferrer" className="wrap-anywhere text-ink underline">
              {new URL(s).hostname.replace(/^www\./, "")}
            </a>
          ))}
          {origin.osm ? (
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-ink underline">
              © colaboradores do OpenStreetMap
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
  const rest = (
    <>
      {text("cuisines", "Cozinhas, separadas por vírgula", 400)}
      {text("address", "Endereço (rua e número)", 200)}
      {text("instagram_url", "Instagram (endereço ou @nome)", 500, true)}
      {text("maps_url", "Mapa (link do Google Maps)", 2000, true)}
    </>
  );

  return (
    <div
      ref={box}
      className="flex flex-col gap-3"
      // A field changed by hand is the person's again; the state and the country found go with the city they came with.
      onInput={(e) => {
        const { name, value } = e.target as HTMLInputElement;
        unmark(name);
        if (name === "name") named?.(value);
        if (name === "city") {
          setNoCity(!value);
          setOrigin((o) => o && { ...o, state: null, country: null });
        }
      }}
    >
      {short ? (
        <>
          {text("name", "Nome", 120)}
          <div className={pairClass}>
            {kind}
            {text("neighborhood", "Bairro (opcional)", 80)}
          </div>
          <MoreDetails of="Cidade, endereço, links, notas">
            <div className={pairClass}>
              {city}
              {search}
            </div>
            {told}
            <div className={pairClass}>{rest}</div>
            {children}
          </MoreDetails>
        </>
      ) : (
        <>
          <div className={pairClass}>
            {text("name", "Nome", 120)}
            {text("neighborhood", "Bairro", 80)}
            {city}
            {search}
          </div>
          {told}
          {children}
          <div className={pairClass}>
            {kind}
            {rest}
          </div>
        </>
      )}
      {pressed ? <input type="hidden" name="searched" value="1" /> : null}
      {origin ? (
        <>
          <input type="hidden" name="found_state" value={origin.state ?? ""} />
          <input type="hidden" name="found_country" value={origin.country ?? ""} />
        </>
      ) : null}
    </div>
  );
}
