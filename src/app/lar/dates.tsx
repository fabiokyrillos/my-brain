"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { EditDialog } from "@/components/edit-dialog";
import { GroupFold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { leavePane } from "@/components/pane";
import { usePaneList } from "@/components/pane-list";
import { Opener } from "@/components/sheet";
import { Surface } from "@/components/surface";
import { SegmentLinks } from "@/components/tabs";
import { Unread } from "@/components/unread";
import { type DateLine, type Line, SHOWN, SHOWN_KEYS, SOON, datesHref, datesPage, farOf, lineDetails, nextDay, nextWords, shownOf } from "@/lib/dates";
import { type Expiry, newExpiry } from "@/lib/expiries";
import type { HouseDate } from "@/lib/house";
import { NewDate, dateEdit } from "./date-form";

const WORDS = { previous: "Data anterior", next: "Próxima data", left: "A data saiu desta lista." };

/** "Tudo", "Datas", "Vencimentos", for a member: it changes only the address, which the page reads by itself. `label`: a computer has it in its bar, and a phone on the page. */
export function DatesFilter({ label }: { label: string }) {
  const shown = shownOf(useSearchParams().get("tipo"));
  return <SegmentLinks low label={label} go={leavePane} tabs={SHOWN_KEYS.map((key) => ({ href: datesHref(key), label: SHOWN[key], active: key === shown }))} />;
}

/**
 * "Datas": the important dates and, for a member, what expires, in the order in which they come. `expiries`: null when they
 * could not be read, and then the dates stand without them. `today`: the day of the house.
 */
export function DatesView({ dates, expiries, member, today }: { dates: HouseDate[]; expiries: Expiry[] | null; member: boolean; today: string }) {
  const asked = shownOf(useSearchParams().get("tipo"));
  const shown = member ? asked : "tudo";
  const { next, expired, soon, later, passed } = useMemo(() => datesPage(dates, expiries ?? [], shown), [dates, expiries, shown]);
  const [unfolded, setUnfolded] = useState(false);
  const inPane = (lines: Line[]) => lines.flatMap((x) => (x.kind === "date" ? [{ id: x.key, edit: dateEdit(x.date) }] : []));
  const seen = useMemo(() => inPane([...next, ...soon, ...later]), [next, soon, later]);
  const behind = useMemo(() => inPane(passed), [passed]);
  const { box, id, opens, walk, pane } = usePaneList({ rows: useMemo(() => (unfolded ? [...seen, ...behind] : seen), [unfolded, seen, behind]), folded: behind, at: shown, words: WORDS });

  const lines = (of: Line[]) => (
    <Rows close="two">
      {of.map((x) => {
        const { words, warns } = lineDetails(x, today);
        const [first, ...rest] = words;
        return (
          <Row
            key={x.key}
            row={x.kind === "date" ? x.key : undefined}
            open={x.key === id}
            lead={<DayMonth date={x.day} />}
            title={<span className="block font-semibold @min-[18rem]/page:truncate">{x.title}</span>}
            meta={
              <>
                {warns ? <span className="font-semibold text-warning">{first}</span> : first}
                {rest.map((word) => ` · ${word}`)}
              </>
            }
            {...(x.kind === "date" ? { edit: { ...dateEdit(x.date), look: "line" as const, ...opens(x.key) } } : { href: `/registros?id=${x.key}` })}
          />
        );
      })}
    </Rows>
  );
  const lost = expiries === null && shown !== "datas";
  const nothing = next.length + expired.length + soon.length + later.length === 0;
  const right =
    later.length > 0 || passed.length > 0 ? (
      <>
        {later.length > 0 ? <Block title="Mais adiante">{lines(later)}</Block> : null}
        {passed.length > 0 ? (
          <GroupFold
            title="Já passaram"
            count={passed.length}
            turned={(open) => {
              setUnfolded(open);
              if (!open && behind.some((d) => d.id === id)) leavePane(() => {});
            }}
          >
            {lines(passed)}
          </GroupFold>
        ) : null}
      </>
    ) : null;
  const left = (
    <>
      {next.length > 0 ? <NextDates of={next} open={id} opens={opens} /> : null}
      {lost ? <Unread safe="Seus registros estão guardados.">Não consegui ler os vencimentos agora.</Unread> : null}
      {expired.length > 0 ? <Block title="Venceu">{lines(expired)}</Block> : null}
      {soon.length > 0 ? <Block title={`Próximos ${SOON} dias`}>{lines(soon)}</Block> : null}
      {!nothing ? null : shown === "vencimentos" ? (
        lost ? null : (
          <Empty
            title="Nada com vencimento ainda."
            action={
              <Link href={newExpiry()} className={button.secondary}>
                Novo vencimento
              </Link>
            }
          >
            Guarde um documento, um seguro ou uma garantia, e o app avisa antes de vencer.
          </Empty>
        )
      ) : passed.length > 0 ? (
        <Empty>Nenhuma data por vir.</Empty>
      ) : (
        <Empty title="Nenhuma data ainda." opens={{ label: "Nova data", dock: null, form: <NewDate /> }}>
          Aniversários e datas da casa ficam aqui, com quantos dias faltam.
        </Empty>
      )}
    </>
  );
  return (
    <>
      {member ? (
        <div className="-mt-2 flex desk:hidden">
          <DatesFilter label="O que mostrar" />
        </div>
      ) : null}
      {/* A place that nobody has used yet has the button on the page. */}
      {nothing && passed.length === 0 && shown !== "vencimentos" ? null : (
        <Opener phone dock="main" label="Nova data">
          <NewDate />
        </Opener>
      )}
      <div ref={box} className="flex min-w-0 flex-col gap-section" {...walk}>
        <Columns left={right ? left : <div className="flex min-w-0 flex-col gap-section desk:max-w-2xl">{left}</div>} right={right} />
      </div>
      {pane}
    </>
  );
}

/** The nearest date, and every other of its day, before everything else: how far it is, once, and a line for each. */
function NextDates({ of, open, opens }: { of: DateLine[]; open: string | null; opens: ReturnType<typeof usePaneList>["opens"] }) {
  const far = farOf(of[0].days);
  return (
    <Surface as="section" on="sun" room="px-4 py-1.5" className="flex flex-wrap items-center gap-x-4">
      <h2 tabIndex={-1} className="sr-only">
        {of.length === 1 ? "A próxima data" : "As próximas datas"}
      </h2>
      <p className="flex shrink-0 flex-col items-center font-display text-title-1 leading-none font-extrabold">
        {"words" in far ? (
          far.words
        ) : (
          <>
            {far.n}
            <span className="font-sans text-label">dias</span>
          </>
        )}
      </p>
      <ul className="min-w-0 flex-1 basis-40 divide-y divide-ink/20">
        {of.map(({ key, days, date }) => (
          <li key={key} data-row={key} className={`answers relative flex min-h-14 items-center gap-2 under-top py-1.5 desk:min-h-11 ${open === key ? "-mx-2 rounded-field bg-note px-2" : ""}`}>
            <div className="flex min-w-0 flex-1 flex-col wrap-anywhere">
              <EditDialog {...dateEdit(date)} look="line" {...opens(key)}>
                <span className="font-bold">{date.title}</span>
              </EditDialog>
              <span className="text-meta">{[nextWords(date), days > 0 && nextDay(date)].filter(Boolean).join(" · ")}</span>
            </div>
            <Icon name="right" size={18} />
          </li>
        ))}
      </ul>
    </Surface>
  );
}
