"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDocked } from "@/components/acts";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { type Done, useSay } from "@/components/done-line";
import { Icon } from "@/components/icons";
import { Results } from "@/components/live-form";
import { LinkPending } from "@/components/link-pending";
import { MoreRows } from "@/components/more-rows";
import { useRoomy } from "@/components/pane";
import { Picture } from "@/components/picture";
import { Reach } from "@/components/reach";
import { Closing, Opener, Sheet, WholeSheet, useSheet } from "@/components/sheet";
import { useTalk } from "@/components/shell";
import { placeStand } from "@/components/stand";
import { Surface } from "@/components/surface";
import { PLACE_ORDERS, type PlaceOrder, orderPlaces, partsOfPlaces } from "@/lib/places";
import { counted } from "@/lib/text";
import type { PlaceKind } from "@/lib/vocab";
import { PinMap, spotOf } from "./pin-map";
import { type Pin, StoryOf } from "./place-sheet";
import { NewVisit, type Places } from "./visit-form";

/** A place as a line of the lists: `where`, its kind and neighbourhood; `been`, its kind and how often and when; `average` in words. */
export type Line = {
  place_id: string;
  name: string;
  kind: PlaceKind;
  neighborhood: string | null;
  wants_to_go: boolean;
  visits: number;
  last_visited_on: string | null;
  average_rating: number | null;
  where: string;
  been: string;
  average: string | null;
  picture: string | null;
  pin: { latitude: number; longitude: number } | null;
};
export type DishLine = { id: string; place: string; title: string; meta: string[]; rating: string | null };

const placeHref = (id: string) => `/nos?ver=lugares&lugar=${id}`;
const FIRST = { wanted: 3, been: 8 };
/** The order that was chosen last, for as long as the app is open. */
let keptOrder: PlaceOrder = "recentes";

const stars = (text: string | null) => (text ? <span className="font-semibold whitespace-nowrap">{text}</span> : null);
const face = (p: Line, eager = false) => <Picture src={p.picture} stand={placeStand(p.kind)} eager={eager} className="size-12 rounded-field" />;

/** Once the lists and their pictures are there, and the browser has nothing better to do: only then the map beside them is loaded. */
function useLater(on: boolean) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!on || ready) return;
    let idle: number | undefined;
    let late: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      if ("requestIdleCallback" in window) idle = requestIdleCallback(() => setReady(true), { timeout: 1500 });
      else late = setTimeout(() => setReady(true), 200);
    };
    if (document.readyState === "complete") soon();
    else window.addEventListener("load", soon, { once: true });
    return () => {
      window.removeEventListener("load", soon);
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(late);
    };
  }, [on, ready]);
  return ready;
}

/**
 * "Lugares": "Quero ir" and "Já fomos", and the map: beside them in a wide window of a computer, where a line marks its
 * pin and a pin its line; anywhere else in their place, when it is asked for (`map`). `lines`: the places that the search
 * and the filter leave (`filtered`), and `dishes` the dishes. `search`: over the lists; `wish`: the form of "Adicionar".
 */
export function PlaceLists({ lines, dishes, filtered, none, wanted: asked, map, focus, away, places, today, search, wish, foot }: { lines: Line[]; dishes: DishLine[]; filtered: boolean; none: boolean; wanted: boolean; map: boolean; focus: string; away: { line: Line; words: string } | null; places: Places; today: string; search: React.ReactNode; wish: React.ReactNode; foot: React.ReactNode }) {
  const [roomy, { shown }] = [useRoomy(), useTalk()];
  const beside = roomy && !shown;
  const ready = useLater(beside);
  const pins: Pin[] = lines.flatMap((p) => (p.pin ? [{ id: p.place_id, name: p.name, facts: p.where, kind: p.kind, wished: p.wants_to_go, visits: p.visits, pictured: p.picture !== null, ...p.pin }] : []));
  const [open, setOpen] = useState<string | null>(() => {
    const pin = pins.find((p) => p.id === focus);
    return pin ? spotOf(pin) : null;
  });
  const [over, setOver] = useState<string | null>(null);
  const [order, setOrder] = useState<PlaceOrder>(() => keptOrder);
  const pressed = beside && open ? pins.filter((p) => spotOf(p) === open) : [];
  const { wanted, been } = partsOfPlaces(lines);
  const ordered = orderPlaces(been, order);
  const missing = lines.filter((p) => !p.pin);

  // "Registrar visita", from the pill, a line or the page with nothing: of the page, as the line that it began in goes with the save.
  const visit = useSheet();
  const [went, setWent] = useState<Line | null>(null);
  const say = useSay();
  const register = (place: Line | null, from: HTMLElement) => {
    setWent(place);
    visit.show(from);
  };
  const { show } = visit;
  const fresh = useCallback(
    (from: HTMLElement) => {
      setWent(null);
      show(from);
    },
    [show],
  );
  useDocked(none ? undefined : "main", { label: "Registrar visita" }, fresh);

  // A pin that was pressed shows its line; by the keyboard, the focus goes there too.
  const box = useRef<HTMLDivElement>(null);
  const byKey = useRef(false);
  const first = pressed.at(0)?.id;
  useEffect(() => {
    if (!first) return;
    const line = box.current?.querySelector<HTMLElement>(`[data-row="${first}"]:has([data-story])`);
    line?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    if (byKey.current) line?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    byKey.current = false;
  }, [first]);
  const lineAt = (e: React.SyntheticEvent) => (e.target instanceof Element ? (e.target.closest<HTMLElement>("[data-row]")?.dataset.row ?? null) : null);

  const fomos = (p: Line) => (
    <button type="button" aria-haspopup="dialog" aria-label={`Fomos: ${p.name}`} onClick={(e) => register(p, e.currentTarget)} className={button.tonal}>
      Fomos
    </button>
  );
  /** `told`: the list that tells what the pressed pin is of, when the place is in both. */
  const line = (p: Line, meta: string, { eager = false, told = true, going = false }: { eager?: boolean; told?: boolean; going?: boolean }) => {
    const pin = pressed.find((x) => x.id === p.place_id);
    return (
      <Row
        key={p.place_id}
        row={p.place_id}
        open={Boolean(pin)}
        roomy
        alike
        picture={face(p, eager)}
        href={placeHref(p.place_id)}
        title={p.name}
        // Whole, in two lines when it must: a phone has the average beside it.
        meta={<span className="whitespace-normal">{meta}</span>}
        trail={going ? null : stars(p.average)}
        control={going ? fomos(p) : null}
        foot={
          pin && told ? (
            <div data-story="" className="relative z-over">
              <StoryOf pin={pin} close={() => setOpen(null)} />
            </div>
          ) : null
        }
      />
    );
  };
  const holds = (list: Line[], from: number) => list.slice(from).some((p) => pressed.some((x) => x.id === p.place_id));

  const lists = filtered ? (
    <>
      {lines.length > 0 ? (
        <Block title="Lugares" count={counted(lines.length, "lugar", "lugares")}>
          <Rows label="Lugares">
            {[...wanted, ...orderPlaces(lines.filter((p) => !p.wants_to_go), "recentes")].map((p) =>
              line(p, [p.wants_to_go && "Quero ir", p.visits > 0 && "Já fomos", p.visits > 0 ? p.been : p.where].filter(Boolean).join(" · "), { going: p.wants_to_go && p.visits === 0 }),
            )}
          </Rows>
        </Block>
      ) : null}
    </>
  ) : (
    <>
      {away ? (
        <Surface as="section" pressable room="p-3" className="flex min-w-0 items-center gap-3">
          {face(away.line, true)}
          <div className="flex min-w-0 flex-1 flex-col wrap-anywhere">
            <p className="text-meta text-muted">Faz tempo que não vamos</p>
            <h2 className="text-title-3">
              <Link href={placeHref(away.line.place_id)} className="stretch">
                {away.line.name}
                <LinkPending />
              </Link>
            </h2>
            <p className="text-meta">{away.words}</p>
          </div>
          <Icon name="right" size={18} className="text-muted" />
        </Surface>
      ) : null}
      <Block id="quero-ir" title="Quero ir" count={wanted.length > 0 ? counted(wanted.length, "lugar", "lugares") : undefined} opens={{ label: "Adicionar", title: "Adicionar a “Quero ir”", look: "tonal", dock: null, form: wish }}>
        {wanted.length === 0 ? (
          <Empty>Guarde aqui aonde vocês querem ir.</Empty>
        ) : (
          <MoreRows
            id="lugares-quero"
            label="Quero ir"
            force={holds(wanted, FIRST.wanted)}
            first={wanted.slice(0, FIRST.wanted).map((p) => line(p, p.where, { eager: true, going: true, told: p.visits === 0 }))}
            rest={wanted.slice(FIRST.wanted).map((p) => line(p, p.where, { going: true, told: p.visits === 0 }))}
            more={`Ver os ${wanted.length}`}
          />
        )}
      </Block>
      <Block
        title="Já fomos"
        count={been.length > 0 ? counted(been.length, "lugar", "lugares") : undefined}
        action={
          been.length > 1 ? (
            <select
              aria-label="Ordem"
              value={order}
              onChange={(e) => {
                keptOrder = e.target.value as PlaceOrder;
                setOrder(keptOrder);
              }}
              className={`${button.tonal} max-w-full`}
            >
              {Object.entries(PLACE_ORDERS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        {been.length === 0 ? (
          <Empty>Os lugares aonde vocês foram ficam aqui, com a nota, os pratos e as fotos.</Empty>
        ) : (
          <MoreRows
            id="lugares-fomos"
            label="Já fomos"
            force={holds(ordered, FIRST.been)}
            first={ordered.slice(0, FIRST.been).map((p, i) => line(p, p.been, { eager: i < 4 }))}
            rest={ordered.slice(FIRST.been).map((p) => line(p, p.been, {}))}
            more={`Ver os ${ordered.length}`}
          />
        )}
      </Block>
    </>
  );

  return (
    <>
      <div className="flex flex-col gap-section mapped:grid mapped:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] mapped:items-start mapped:gap-x-6">
        <div className="flex min-w-0 flex-col gap-section">
          {search}
          <Results className="flex flex-col gap-section">
            {none ? (
              <Empty
                whole
                title="Nenhum lugar ainda."
                action={
                  <>
                    <button type="button" aria-haspopup="dialog" onClick={(e) => register(null, e.currentTarget)} className={button.primary}>
                      Registrar visita
                    </button>
                    <Opener label="Adicionar a “Quero ir”">{wish}</Opener>
                  </>
                }
              >
                Os lugares aonde vocês foram ficam aqui, com a nota, os pratos e as fotos; e os aonde querem ir.
              </Empty>
            ) : (
              <div
                ref={box}
                className={`flex flex-col gap-section ${map ? "unmapped:hidden" : ""}`}
                onPointerOver={(e) => e.pointerType === "mouse" && setOver(lineAt(e))}
                onPointerLeave={() => setOver(null)}
                onFocus={(e) => setOver(lineAt(e))}
                onBlur={() => setOver(null)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && pressed.length > 0) setOpen(null);
                }}
              >
                {lists}
              </div>
            )}
            {dishes.length > 0 ? (
              <Block title="Pratos" count={counted(dishes.length, "prato", "pratos")}>
                <Rows>
                  {dishes.map((d) => (
                    <Row key={d.id} roomy href={placeHref(d.place)} title={d.title} meta={d.meta} trail={stars(d.rating)} />
                  ))}
                </Rows>
              </Block>
            ) : null}
            {filtered && lines.length + dishes.length === 0 ? <Empty>Nada encontrado. Tente só uma parte do nome ou outro tipo.</Empty> : null}
          </Results>
        </div>
        {none || lines.length === 0 ? null : (
          <div className={`min-w-0 flex-col gap-section mapped:sticky mapped:top-[calc(var(--top)+1rem)] mapped:flex mapped:h-[calc(100dvh-var(--top)-2rem)] ${map ? "flex" : "hidden"}`}>
            {pins.length === 0 ? (
              <Empty>Nenhum destes lugares tem pino ainda.</Empty>
            ) : map || (beside && ready) ? (
              <PinMap
                pins={pins}
                open={open}
                press={(spot, key) => {
                  byKey.current = key;
                  setOpen(spot);
                }}
                over={over}
                beside={beside}
              />
            ) : (
              <span className="block flex-1 rounded-card bg-well" />
            )}
          </div>
        )}
        {missing.length > 0 && !none ? (
          <div className={`min-w-0 mapped:col-start-1 ${map ? "" : "hidden mapped:block"}`}>
            <Block title="Ainda sem pino" count={counted(missing.length, "lugar", "lugares")}>
              <p className="text-meta text-muted">Abra o lugar, toque em &quot;Buscar dados&quot;, confira e salve.</p>
              <Rows>
                {missing.map((p) => (
                  <Row key={p.place_id} roomy href={`${placeHref(p.place_id)}&editar=1`} title={p.name} meta={p.neighborhood} />
                ))}
              </Rows>
            </Block>
          </div>
        ) : null}
        <div className="empty:hidden mapped:col-start-1">{foot}</div>
      </div>
      {asked && !none ? <Reach id="quero-ir" asked /> : null}
      {visit.open ? (
        <Sheet title="Registrar visita" closed={visit.closed} opener={visit.opener}>
          <Closing said={(done: Done) => say(done)}>
            <WholeSheet value>{went ? <NewVisit place={{ id: went.place_id, name: went.name, neighborhood: went.neighborhood, wanted: went.wants_to_go }} today={today} /> : <NewVisit places={places} today={today} />}</WholeSheet>
          </Closing>
        </Sheet>
      ) : null}
    </>
  );
}
