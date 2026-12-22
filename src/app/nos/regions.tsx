"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Bar } from "@/components/bar";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Combo } from "@/components/combo";
import { type Edit, EditSheet } from "@/components/edit-dialog";
import { Field, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { RegionMap, Swatch } from "@/components/region-map";
import { Chips } from "@/components/tabs";
import { GROUPS, type RegionKind, groupOf } from "@/lib/regions";
import { counted } from "@/lib/text";
import type { Country, TripName } from "@/lib/trips";
import { changeMark, mark, removeMark } from "./trip-actions";

/** One that was visited. `trips`: those that put it on the map; `mark`: what was marked by hand, null when nothing was. */
export type Region = { code: string; name: string; flag: string | null; since: string | null; trips: TripName[]; mark: { date: string | null; notes: string | null } | null };

const WORDS = {
  country: { one: "país", many: "países", title: "Países", field: "País", mark: "Marcar país", none: "Nenhum país com esse nome." },
  state: { one: "estado", many: "estados", title: "Estados", field: "Estado", mark: "Marcar estado", none: "Nenhum estado com esse nome." },
};

/** One map with its figure and its chips, the list by continent or region, and the dialog of each place. */
export function Regions({ kind, page, visited, options, today }: { kind: RegionKind; page: string; visited: Region[]; options: Country[]; today: string }) {
  const words = WORDS[kind];
  /** The dialog that the map or "Marcar" opened. `pick`: with the choice of the place in it. */
  const [asked, setAsked] = useState<{ code: string; pick: boolean } | null>(null);
  const [outside, setOutside] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const been = new Map(visited.map((v) => [v.code, v]));
  const groups = GROUPS[kind].map((g) => ({ ...g, regions: visited.filter((v) => g.codes.includes(v.code)) })).filter((g) => g.regions.length > 0);
  const key = useSearchParams().get("grupo");
  const only = groups.find((g) => g.key === key);
  const shown = only ? [only] : groups;

  const open = (next: { code: string; pick: boolean }) => {
    opener.current = document.activeElement as HTMLElement | null;
    setOutside(null);
    setAsked(next);
  };
  const press = (code: string) => {
    if (been.has(code)) open({ code, pick: false });
    else if (options.some((o) => o.code === code)) open({ code, pick: true });
    else setOutside(code);
  };
  const closed = () => {
    setAsked(null);
    opener.current?.focus({ preventScroll: true });
  };

  /** What the dialog of a place holds; without one, or with one not visited, it is chosen there. */
  const dialog = (code: string, pick: boolean): Edit => {
    const region = been.get(code);
    const group = groupOf(kind, code);
    const trips = region?.trips ?? [];
    return {
      title:
        region && !pick ? (
          <span className="flex items-center gap-3">
            <Sign kind={kind} code={code} flag={region.flag} />
            {region.name}
          </span>
        ) : (
          words.mark
        ),
      about:
        region && !pick ? (
          <>
            <p className="flex flex-wrap items-center gap-x-2 text-label text-muted">
              {group ? <Swatch of={group} /> : null}
              {[group?.name, [trips.length > 0 && (trips.length === 1 ? "por uma viagem" : "por viagens"), region.mark && "marcado à mão"].filter(Boolean).join(" e ")].filter(Boolean).join(" · ")}
            </p>
            {trips.length > 0 ? (
              <div className="flex flex-col">
                <ul aria-label="Viagens">
                  {trips.map((t) => (
                    <li key={t.id}>
                      <Link href={`/nos?ver=viagens&viagem=${t.id}`} className={button.text}>
                        {t.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="text-meta text-muted">{trips.length === 1 ? "Está no mapa por causa desta viagem: só sai dele mudando a viagem." : "Está no mapa por causa destas viagens: só sai dele mudando as viagens."}</p>
              </div>
            ) : null}
          </>
        ) : undefined,
      action: region?.mark ? changeMark : mark,
      save: region && !region.mark ? "Marcar também à mão" : undefined,
      fields: (
        <>
          <input type="hidden" name="kind" value={kind} />
          {pick ? (
            <Combo
              name="code"
              label={words.field}
              value={code}
              none={words.none}
              options={options.map((o) => ({ value: o.code, label: o.name, lead: <Sign kind={kind} code={o.code} flag={o.flag} /> }))}
              // One that is on the map already has a dialog of its own.
              picked={(to) => been.has(to) && setAsked({ code: to, pick: false })}
            />
          ) : (
            <input type="hidden" name="code" value={code} />
          )}
          <Field label="Desde quando (opcional)">
            <input type="date" name="date" defaultValue={region?.mark?.date ?? ""} max={today} className={inputClass} />
          </Field>
          <Field label="Anotação (opcional)">
            <textarea name="notes" defaultValue={region?.mark?.notes ?? ""} rows={2} maxLength={500} className={inputClass} />
          </Field>
        </>
      ),
      remove: region?.mark
        ? {
            action: removeMark.bind(null, kind),
            id: code,
            label: "Tirar a marca",
            confirmLabel: "Confirmar: tirar a marca",
            also: trips.length > 0 ? "Continua no mapa pela viagem." : undefined,
            said: "Marca tirada.",
          }
        : undefined,
    };
  };

  const where = (v: Region) => (v.trips.length > 0 ? `${v.trips.length === 1 ? "viagem" : "viagens"} ${v.trips.map((t) => t.title).join(", ")}` : "marcado à mão");

  return (
    <>
      <Columns
        stays
        left={
          <>
            {visited.length > 0 ? <Figure kind={kind} total={visited.length} groups={groups.length} only={only && { count: only.regions.length, within: only.within }} /> : null}
            <div className="flex flex-col rounded-block border border-line bg-white p-3 pb-0">
              <RegionMap
                kind={kind}
                visited={visited.map((v) => v.code)}
                near={only?.regions.map((v) => v.code)}
                label={`Mapa: ${words.many} já visitados. Os nomes estão na lista “${words.title}”, onde tudo se faz também.`}
                onPress={press}
                className="wide:max-h-[max(15rem,calc(100dvh-24rem))]"
              />
              <p role="status" className="pt-2 empty:hidden">
                {outside ? `${territory(outside)}: não está na lista de países, então não dá para marcar.` : null}
              </p>
              <a href="https://mapsvg.com" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center self-end text-meta text-muted underline underline-offset-4">
                Mapa: MapSVG
              </a>
            </div>
            {groups.length > 0 ? (
              <Chips
                label={kind === "country" ? "Continentes" : "Regiões do Brasil"}
                chips={[
                  { href: page, label: "Todos", count: visited.length, active: !only },
                  ...groups.map((g) => ({ href: `${page}&grupo=${g.key}`, label: g.name, count: g.regions.length, active: g === only, mark: <Swatch of={g} onInk={g === only} /> })),
                ]}
              />
            ) : null}
          </>
        }
        right={
          <Block
            title={words.title}
            action={
              <button type="button" aria-haspopup="dialog" onClick={() => open({ code: "", pick: true })} className={`cursor-pointer ${button.secondary}`}>
                {words.mark}
              </button>
            }
          >
            {visited.length === 0 ? <Empty>Nada marcado ainda. Toque em “{words.mark}”.</Empty> : null}
            <div className="flex flex-col gap-4">
              {shown.map((g) => (
                <div key={g.key}>
                  <h3 className="flex items-center gap-2 border-b border-line pb-2 text-body text-ink">
                    <Swatch of={g} />
                    {g.name}
                    <span className="ml-auto text-label font-medium text-muted">{kind === "state" ? `${g.regions.length} de ${g.codes.length}` : g.regions.length}</span>
                  </h3>
                  <Rows label={g.name}>
                    {g.regions.map((v) => (
                      <Row
                        key={v.code}
                        roomy
                        lead={<Sign kind={kind} code={v.code} flag={v.flag} />}
                        title={v.name}
                        meta={[v.since, where(v)].filter(Boolean).join(" · ")}
                        trail={<Icon name="right" size={18} className="text-muted" />}
                        edit={{ ...dialog(v.code, false), name: v.name, look: "line" }}
                      />
                    ))}
                  </Rows>
                </div>
              ))}
            </div>
          </Block>
        }
      />
      {asked ? <EditSheet key={`${asked.code}-${asked.pick}`} closed={closed} {...dialog(asked.code, asked.pick)} /> : null}
    </>
  );
}

/** How many there are, of all or of the group chosen. */
function Figure({ kind, total, groups, only }: { kind: RegionKind; total: number; groups: number; only?: { count: number; within: string } }) {
  const words = WORDS[kind];
  const all = GROUPS.state.flatMap((g) => g.codes).length;
  const n = only ? only.count : total;
  const what = `${n === 1 ? words.one : words.many}`;
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-display">{n}</span>
        <span className="text-heading">{only ? `${what} ${only.within}` : kind === "state" ? `de ${all} estados` : what}</span>
      </p>
      {only ? (
        <p className="text-muted">de {total} no total</p>
      ) : kind === "state" ? (
        <div className="min-w-24 flex-1">
          <Bar thin done={total} total={all} />
        </div>
      ) : (
        <p className="text-muted">em {counted(groups, "continente", "continentes")}</p>
      )}
    </div>
  );
}

/** What a country or a state is known by: its flag, or its two letters. The name is always beside it. */
function Sign({ kind, code, flag }: { kind: RegionKind; code: string; flag: string | null }) {
  if (kind === "country") {
    return (
      <span aria-hidden className="text-[1.625rem] leading-none">
        {flag}
      </span>
    );
  }
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-field border border-line bg-white text-label font-bold">
      {code}
    </span>
  );
}

/** The name of a territory that the map has and the list of countries does not. */
function territory(code: string) {
  try {
    return new Intl.DisplayNames("pt-BR", { type: "region" }).of(code.slice(0, 2)) ?? code;
  } catch {
    return code;
  }
}
