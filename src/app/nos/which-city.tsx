"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { formatMoney, listOf, sum } from "@/lib/finance";
import { type TripCity, OPEN_LABEL, WHOLE, WHOLE_LABEL, byDay, offeredFor } from "@/lib/trip-parts";
import { type Order, isByDate, putInOrder } from "@/lib/list-order";
import { Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { type Done, DoneLine, OFFLINE, useSay } from "@/components/done-line";
import { Notice } from "@/components/notice";
import { OrderHeads } from "@/components/sort-head";
import { Sheet, sheetBody, tall, useSheet } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { TickButton } from "@/components/tick";
import { setPart } from "./part-actions";
import { partDone, useGone } from "./parts";

/** A purchase of a day of more than one city, in words; `day`: its day in full, and `short`; `cities`: those of that day. */
export type OpenPurchase = { id: string; on: string; day: string; short: string; title: string; line: string; total: number; cities: string[] };

/**
 * "Para definir": the offer, only while there is something to say, and the sheet to say it of many at once. It is in the
 * page also with nothing open, as what is in its sheet may be the last of it. `amount`: what they add up to; `words`: of what days they are.
 */
export function WhichCity({ trip, cities, open: purchases, amount, words, block }: { trip: string; cities: TripCity[]; open: OpenPurchase[]; amount: string; words: string; /** The id of the block that this is in, whose heading takes the focus when the offer goes. */ block: string }) {
  const { open, opener, show, closed } = useSheet();
  return (
    <>
      {purchases.length > 0 ? (
        <Surface on="today" room="py-3 pr-3 pl-4" className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
            <h3>
              {OPEN_LABEL} · <span className="whitespace-nowrap">{amount}</span>
            </h3>
            <p className="text-label font-normal">{words}</p>
          </div>
          <button ref={opener} type="button" aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)} className={`ml-auto ${button.primary}`}>
            Definir
          </button>
        </Surface>
      ) : null}
      {open ? (
        <Sheet
          title="De qual cidade?"
          closed={() => {
            closed();
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) document.getElementById(block)?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
            });
          }}
          opener={opener}
        >
          <Choose trip={trip} cities={cities} purchases={purchases} />
        </Sheet>
      ) : null}
    </>
  );
}

function Choose({ trip, cities, purchases }: { trip: string; cities: TripCity[]; purchases: OpenPurchase[] }) {
  const close = useCloseSheet();
  const page = useSay();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  /** What was done last: said here, as the line of the page is behind this, and there too, for when this is closed. */
  const [last, setLast] = useState<Done | null>(null);
  const [pending, start] = useTransition();
  const [undoing, startUndo] = useTransition();
  const [going, setGoing] = useState<string | null>(null);
  const gone = useGone();
  const body = useRef<HTMLDivElement>(null);
  /** The buttons that were pressed have nothing to do any more: the focus goes to the first of what is left. */
  const back = useRef(false);

  const picked = purchases.filter((p) => chosen.has(p.id));
  const offered = offeredFor(picked, cities);
  const [order, put] = useState<Order>("recente");
  const inOrder = putInOrder(purchases, order, (p) => ({ on: p.on, name: p.title, value: p.total }));
  const named = (ids: string[]) => listOf(cities.filter((c) => ids.includes(c.id)).map((c) => c.name));
  const busy = pending || undoing;

  useEffect(() => {
    if (!back.current || busy) return;
    back.current = false;
    if (document.activeElement === document.body || document.activeElement?.closest("dialog") === null || (document.activeElement as HTMLButtonElement).disabled) body.current?.querySelector<HTMLElement>("button:not([data-order-heads] *)")?.focus({ preventScroll: true });
  }, [busy, purchases]);

  const mark = (ids: string[], on: boolean) => {
    if (busy) return;
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id);
      else next.delete(id);
    setChosen(next);
  };
  const press = (to: string) => {
    if (busy) return;
    const ids = picked.map((p) => p.id);
    const rest = purchases.length - ids.length;
    setGoing(to);
    setProblem(null);
    setLast(null);
    page(null);
    start(async () => {
      const done = await setPart(trip, ids, to).catch(() => ({ error: OFFLINE }));
      // What was chosen stays chosen. Closed in the meantime: the page says it.
      if ("error" in done) return gone.current ? page(done) : setProblem(done.error);
      const said = partDone(trip, done, to, cities);
      page(said);
      if (rest === 0) return close();
      back.current = true;
      setChosen(new Set());
      setLast(said);
    });
  };
  const undo = () => {
    const done = last;
    if (busy || !done?.undo) return;
    setProblem(null);
    startUndo(async () => {
      const error = await done.undo!().catch(() => OFFLINE);
      if (error) return gone.current ? page({ error }) : setProblem(error);
      const said = { text: "Desfeito." };
      back.current = true;
      setLast(said);
      page(said);
    });
  };

  /** Some of them, with one button for all: those of a day, or, in another order, every one. */
  const allOf = (some: OpenPurchase[], of: string) => {
    const all = some.every((p) => chosen.has(p.id));
    return (
      <button type="button" aria-label={`${all ? "Tirar" : "Escolher"} todas${of}`} onClick={() => mark(some.map((p) => p.id), !all)} className={`ml-auto ${button.tonal}`}>
        {all ? "Tirar todas" : "Escolher todas"}
      </button>
    );
  };
  const rows = (some: OpenPurchase[], label: string, dated: boolean) => (
    <Rows label={label}>
      {some.map((p) => {
        const line = [dated && p.short, p.line].filter(Boolean).join(" · ");
        return (
          <Row
            key={p.id}
            roomy
            before={<TickButton wide title={p.title} name={`Escolher: ${[p.title, line, formatMoney(p.total)].filter(Boolean).join(", ")}`} checked={chosen.has(p.id)} onPress={() => mark([p.id], !chosen.has(p.id))} />}
            title={<span className="block min-[22.5rem]:truncate">{p.title}</span>}
            meta={line}
            trail={<span className="font-semibold whitespace-nowrap">{formatMoney(p.total)}</span>}
          />
        );
      })}
    </Rows>
  );

  return (
    <>
      <div ref={body} data-unsaved={picked.length > 0 ? "" : undefined} className={`${sheetBody} ${tall}`}>
        {purchases.length === 0 ? (
          <Empty>Nada para definir.</Empty>
        ) : (
          <p className="text-label text-muted">Escolha as compras e depois a cidade. As que ficarem continuam em “{OPEN_LABEL}”.</p>
        )}
        {purchases.length > 1 ? <OrderHeads order={order} put={put} /> : null}
        {isByDate(order)
          ? byDay(inOrder).map((d) => {
              const { day } = d.purchases[0];
              return (
                <section key={d.on} className="flex flex-col pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <div className="min-w-0 flex-1 basis-40">
                      <h3>{day}</h3>
                      <p className="text-meta text-muted">{named(d.cities)}</p>
                    </div>
                    {allOf(d.purchases, ` de ${day}`)}
                  </div>
                  {rows(d.purchases, `Compras de ${day}`, false)}
                </section>
              );
            })
          : null}
        {!isByDate(order) && purchases.length > 0 ? (
          <section className="flex flex-col">
            <div className="flex pt-1">{allOf(inOrder, " as compras")}</div>
            {rows(inOrder, "Compras para definir", true)}
          </section>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3">
        {problem ? (
          <Notice kind="danger" role="alert">
            {problem}
          </Notice>
        ) : null}
        <div role="status">{last ? <DoneLine text={last.text} undo={last.undo && undo} undoing={undoing} /> : null}</div>
        <p role="status" className="flex flex-wrap items-baseline justify-between gap-x-3 text-label">
          <span>{picked.length === 0 ? "Nenhuma compra escolhida" : picked.length === 1 ? "1 escolhida" : `${picked.length} escolhidas`}</span>
          {picked.length > 0 ? <span className="text-body font-semibold whitespace-nowrap">{formatMoney(sum(picked.map((p) => p.total)))}</span> : null}
        </p>
        {/* Of a trip of many cities, or with large text, what does not fit is scrolled: the list keeps its room. */}
        <div role="group" aria-label="De qual cidade são" className="-m-1 flex max-h-[30dvh] flex-wrap gap-2 overflow-y-auto p-1">
          {offered.map((c) => (
            <WorkButton key={c.id} kind="primary" pending={pending && going === c.id} disabled={picked.length === 0} onClick={() => press(c.id)}>
              {c.name}
            </WorkButton>
          ))}
          <WorkButton kind="tonal" pending={pending && going === WHOLE} disabled={picked.length === 0} onClick={() => press(WHOLE)}>
            {WHOLE_LABEL}
          </WorkButton>
        </div>
      </div>
    </>
  );
}
