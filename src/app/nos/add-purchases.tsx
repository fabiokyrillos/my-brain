"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { counted, fold } from "@/lib/text";
import { Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { LeaveButton, useCloseSheet } from "@/components/dialog";
import { OFFLINE, useSay } from "@/components/done-line";
import { Icon } from "@/components/icons";
import { useLeave } from "@/components/leave";
import { SearchField } from "@/components/live-form";
import { Notice } from "@/components/notice";
import { Sheet } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { SegmentButtons } from "@/components/tabs";
import { TickButton } from "@/components/tick";
import { type Changed, giveToTrip, takeFromTrip } from "./cost-actions";

const errorOf = async (work: Promise<Changed>) => {
  const done = await work;
  return "error" in done ? done.error : null;
};

/** The "x" of a purchase given by hand: it leaves the trip at once. */
export function TakeOut({ trip, id, title }: { trip: string; id: string; title: string }) {
  const say = useSay();
  const [pending, start] = useTransition();
  const control = useRef<HTMLButtonElement>(null);
  const remember = useLeave(control);
  const press = () => {
    if (pending) return;
    remember();
    say(null);
    start(async () => {
      const done = await takeFromTrip(trip, [id]).catch(() => ({ error: OFFLINE }));
      say("error" in done ? done : { text: done.text, undo: done.ids.length > 0 ? () => errorOf(giveToTrip(trip, done.ids)) : undefined, tick: id });
    });
  };
  return (
    <button
      ref={control}
      type="button"
      data-tick={id}
      aria-label={`Tirar da viagem: ${title}`}
      aria-disabled={pending}
      aria-busy={pending}
      onClick={press}
      className="-mr-3 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full aria-disabled:opacity-60"
    >
      <Icon name="close" size={20} />
    </button>
  );
}

/** A purchase that can be given to the trip, already in words; `on`: its day, for the choice of the days; `of`: the trip that has it by its dates, null when none has. */
type Choice = { id: string; on: string; title: string; line: string; total: string; of: string | null };
type Days = { from: string; to: string } | null;

/** "Adicionar compras": the control, and the sheet to choose them in. `before`: the days of "Antes desta viagem", which a trip with no dates does not have. */
export function AddPurchases({ trip, before, purchases }: { trip: string; before: Days; purchases: Choice[] }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const closed = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`cursor-pointer self-start px-[min(1.25rem,5vw)]! ${button.secondary}`}>
        Adicionar compras
      </button>
      {open ? (
        <Sheet title="Adicionar compras" closed={closed}>
          <Choose trip={trip} before={before} purchases={purchases} />
        </Sheet>
      ) : null}
    </>
  );
}

const BEFORE = "Antes desta viagem";
const ALL = "Todas";

function Choose({ trip, before, purchases }: { trip: string; before: Days; purchases: Choice[] }) {
  const close = useCloseSheet();
  const say = useSay();
  const [view, setView] = useState(before ? BEFORE : ALL);
  const [typed, setTyped] = useState("");
  /** What was chosen stays chosen while the search or the days change. */
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const free = purchases.filter((p) => p.of === null);
  const inDays = before && view === BEFORE ? free.filter((p) => p.on >= before.from && p.on <= before.to) : free;
  const found = (some: Choice[]) => some.filter((p) => fold(p.title).includes(fold(typed)));
  const shown = found(inDays);
  // The days choose among those of no trip: another trip's are of its own days, seldom of these.
  const others = purchases.filter((p) => p.of !== null);
  const theirs = found(others);
  const picked = purchases.filter((p) => chosen.has(p.id)).map((p) => p.id);

  const toggle = (id: string) => {
    if (pending) return;
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const add = () => {
    setProblem(null);
    say(null);
    start(async () => {
      const done = await giveToTrip(trip, picked).catch(() => ({ error: OFFLINE }));
      // Closed in the meantime: the page says it.
      if ("error" in done) return gone.current ? say(done) : setProblem(done.error);
      close();
      say({ text: done.text, undo: done.ids.length > 0 ? () => errorOf(takeFromTrip(trip, done.ids)) : undefined });
    });
  };

  const none = typed.trim() && inDays.length > 0 ? `Nenhuma compra${theirs.length > 0 ? " sem viagem" : ""} com “${typed.trim()}”${view === BEFORE ? " neste período" : ""}.` : view === BEFORE ? "Nenhuma compra de “Viagens” sem viagem neste período." : "Nenhuma compra de “Viagens” sem viagem.";
  const line = (p: Choice) => (
    <Row
      key={p.id}
      roomy
      before={<TickButton wide title={p.title} name={`Escolher: ${[p.title, p.of && `de ${p.of}`, p.line, p.total].filter(Boolean).join(", ")}`} checked={chosen.has(p.id)} onPress={() => toggle(p.id)} />}
      title={<span className="block min-[22.5rem]:truncate">{p.title}</span>}
      meta={[p.of, p.line]}
      trail={<span className="font-bold">{p.total}</span>}
    />
  );
  return (
    <>
      <div data-unsaved={picked.length > 0 ? "" : undefined} className="flex min-h-0 shrink basis-[34rem] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4">
        <p className="text-label text-muted">
          Compras de “Viagens” que ainda não são de nenhuma viagem{others.length > 0 ? " e, depois delas, as que outra viagem tem só pelas datas" : ""}.
        </p>
        <SearchField round name="compra" value="" label="Buscar pela descrição" typed={setTyped} />
        {before ? <SegmentButtons label="Período" options={[BEFORE, ALL].map((label) => ({ label, active: label === view }))} choose={setView} /> : null}
        {shown.length === 0 ? (
          <div className="flex flex-col items-start gap-1">
            <Empty>{none}</Empty>
            {view === BEFORE && free.length > inDays.length ? (
              <button type="button" onClick={() => setView(ALL)} className={`cursor-pointer ${button.text}`}>
                Ver todas
              </button>
            ) : null}
          </div>
        ) : (
          <Rows label="Compras sem viagem">{shown.map(line)}</Rows>
        )}
        {theirs.length > 0 ? (
          <section className="flex flex-col gap-1 pt-2">
            <h3>De outra viagem, pelas datas</h3>
            <Rows label="Compras de outra viagem, pelas datas">{theirs.map(line)}</Rows>
          </section>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3">
        {problem ? (
          <Notice kind="danger" role="alert">
            {problem}
          </Notice>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p role="status" className="text-label">
            {picked.length === 0 ? "Nenhuma compra escolhida" : counted(picked.length, "compra escolhida", "compras escolhidas")}
          </p>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-4">
            {/* With large text on a small screen the list needs its room: "Fechar", at the top, does the same. */}
            <LeaveButton className={`${button.text} cursor-pointer [@media(max-height:24rem)]:hidden`}>Cancelar</LeaveButton>
            <WorkButton kind="primary" pending={pending} disabled={picked.length === 0} onClick={add} className="cursor-pointer disabled:cursor-default">
              Adicionar à viagem
            </WorkButton>
          </div>
        </div>
      </div>
    </>
  );
}
