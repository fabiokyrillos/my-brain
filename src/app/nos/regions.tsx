"use client";

import { useEffect, useState } from "react";
import { Field, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import type { Country, RegionKind } from "@/lib/trips";
import { mark, removeMark } from "./trip-actions";
import { card, quiet } from "./styles";

/** `trips`: the titles of the trips that put it on the map, null when none did. */
export type Region = { code: string; name: string; flag: string | null; since: string | null; trips: string[] | null; marked: boolean; notes: string | null };

/** The two files of public/maps: their size, and what comes before the code in a region's id. */
const MAPS = {
  country: { file: "/maps/world.svg", box: "0 0 1009.6727 665.96301", prefix: "", label: "País", choose: "Escolha um país" },
  state: { file: "/maps/brazil.svg", box: "0 0 612.51611 639.04297", prefix: "BR-", label: "Estado", choose: "Escolha um estado" },
};

type Shape = { code: string; d: string };

/** One map with what was visited, the region chosen on it or in the list of names, and the list of the visited ones. */
export function Regions({ kind, title, visited, options }: { kind: RegionKind; title: string; visited: Region[]; options: Country[] }) {
  const map = MAPS[kind];
  const [shapes, setShapes] = useState<Shape[] | "failed" | null>(null);
  const [chosen, setChosen] = useState("");

  useEffect(() => {
    const stop = new AbortController();
    fetch(map.file, { signal: stop.signal })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error())))
      .then((svg) => {
        const paths = [...new DOMParser().parseFromString(svg, "image/svg+xml").querySelectorAll("path[id]")];
        setShapes(paths.map((p) => ({ code: p.id.slice(map.prefix.length), d: p.getAttribute("d") ?? "" })));
      })
      .catch(() => stop.signal.aborted || setShapes("failed"));
    return () => stop.abort();
  }, [map]);

  const been = new Map(visited.map((v) => [v.code, v]));
  const option = options.find((o) => o.code === chosen);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium">{title}</h2>
      {shapes === "failed" ? <p className="text-sm text-neutral-500">O mapa não carregou. A lista abaixo continua valendo.</p> : null}
      <div className="flex flex-col gap-1">
        <svg viewBox={map.box} role="img" aria-label={`Mapa: ${title}. Os nomes estão na lista abaixo.`} className="h-auto w-full" strokeWidth={kind === "country" ? 0.6 : 1}>
          {/* The one chosen is drawn last, so its outline is over its neighbours'. */}
          {(Array.isArray(shapes) ? [...shapes].sort((a, b) => Number(a.code === chosen) - Number(b.code === chosen)) : []).map((s) => (
            <path
              key={s.code}
              d={s.d}
              data-code={s.code}
              onClick={() => setChosen(s.code)}
              className={`cursor-pointer ${been.has(s.code) ? "fill-emerald-600" : "fill-neutral-200"} ${s.code === chosen ? "stroke-neutral-900" : "stroke-white"}`}
              strokeWidth={s.code === chosen ? 2.5 : undefined}
            />
          ))}
        </svg>
        <a href="https://mapsvg.com" target="_blank" rel="noopener noreferrer" className="self-end text-xs text-neutral-500 underline">
          Mapa: MapSVG
        </a>
      </div>

      <div className={`${card} flex flex-col gap-2 px-3 py-2`}>
        <Field label={map.label}>
          <select value={option ? chosen : ""} onChange={(e) => setChosen(e.target.value)} className={inputClass}>
            <option value="">{map.choose}</option>
            {options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.flag} {o.name}
              </option>
            ))}
          </select>
        </Field>
        <div role="status" className="flex flex-col gap-2 text-sm empty:hidden">
          {option ? <Chosen key={chosen} kind={kind} option={option} region={been.get(chosen)} /> : null}
          {chosen && !option ? <p>{territory(chosen)}: não está na lista de países, então não dá para marcar.</p> : null}
        </div>
      </div>

      {visited.length > 0 ? (
        <ul className="flex flex-col">
          {visited.map((v) => (
            <li key={v.code} className="flex items-start justify-between gap-3 border-b border-neutral-100 py-1.5">
              <div className="flex min-w-0 flex-col">
                <span>
                  {v.flag} {v.name}
                </span>
                <span className="text-xs text-neutral-500 wrap-anywhere">
                  {[v.since && `desde ${v.since}`, v.trips && fromTrips(v.trips), v.marked && "marcado à mão", v.notes].filter(Boolean).join(" · ")}
                </span>
              </div>
              {v.marked ? <Unmark kind={kind} code={v.code} /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-neutral-500">Nada marcado ainda.</p>
      )}
    </section>
  );
}

const fromTrips = (trips: string[]) => (trips.length > 1 ? `pelas viagens ${trips.join(", ")}` : `pela viagem ${trips[0] ?? ""}`).trim();

/** The name of a territory that the map has and the list of countries does not. */
function territory(code: string) {
  try {
    return new Intl.DisplayNames("pt-BR", { type: "region" }).of(code.slice(0, 2)) ?? code;
  } catch {
    return code;
  }
}

function Chosen({ kind, option, region }: { kind: RegionKind; option: Country; region?: Region }) {
  return (
    <>
      <p>
        <strong className="font-medium">
          {option.flag} {option.name}
        </strong>
        {region ? "" : ": ainda não visitado."}
      </p>
      {region?.trips ? <p>Está no mapa {fromTrips(region.trips)}, então não dá para desmarcar aqui: só mudando a viagem.</p> : null}
      {region?.marked ? (
        <div className="flex items-center justify-between gap-3">
          <span>Marcado à mão.</span>
          <Unmark kind={kind} code={option.code} />
        </div>
      ) : (
        <NoticeForm action={mark} className="flex flex-wrap items-end justify-between gap-2">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="code" value={option.code} />
          <Field label="Desde quando (opcional)">
            <input type="date" name="date" className={inputClass} />
          </Field>
          <SubmitButton className={quiet}>{region ? "Marcar também à mão" : "Marcar"}</SubmitButton>
        </NoticeForm>
      )}
    </>
  );
}

function Unmark({ kind, code }: { kind: RegionKind; code: string }) {
  return (
    <form action={removeMark} className="shrink-0">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="code" value={code} />
      <SubmitButton className="text-sm text-neutral-600 underline">Tirar a marca</SubmitButton>
    </form>
  );
}
