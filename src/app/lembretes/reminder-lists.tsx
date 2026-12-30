"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Ours } from "@/components/badge";
import { Block, Lateness, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { MoreRows } from "@/components/more-rows";
import { usePaneList } from "@/components/pane-list";
import { PutOff } from "@/components/put-off";
import { StillRow } from "@/components/still-row";
import { Tick } from "@/components/tick";
import type { Reminder } from "@/lib/pending";
import { type Place, oldWords, wholeMoment } from "@/lib/reminder-days";
import { localParts } from "@/lib/time";
import { RECURRENCES, type Recurrence } from "@/lib/vocab";
import { reminderEdit } from "./fields";

export type Placed = Reminder & { place: Place };

const WORDS = { previous: "Lembrete anterior", next: "Próximo lembrete", left: "O lembrete saiu desta lista." };
/** How many of "Mais adiante" are seen before the rest is asked for. */
const FIRST = 5;

const never = () => () => {};
/** The reminder that the address is about: "#lembrete-…". */
const useAddressed = () =>
  useSyncExternalStore(
    never,
    () => /^#lembrete-(.+)$/.exec(location.hash)?.[1] ?? null,
    () => null,
  );

/**
 * The open reminders in up to four groups, those that have something. Each line is opened by its title: beside the list where
 * there is room, and its circle and its clock are controls of their own. `old`: how many only "Pendências" has.
 */
export function ReminderLists({ reminders, old, today, tz }: { reminders: Placed[]; old: number; today: string; tz: string }) {
  const lines = useMemo(() => reminders.map((r) => ({ ...r, edit: { ...reminderEdit(r, tz), open: false } })), [reminders, tz]);
  const ahead = lines.filter((r) => r.place.group === "ahead");
  const [all, setAll] = useState(false);
  const rest = useMemo(() => lines.filter((r) => r.place.group === "ahead").slice(FIRST), [lines]);
  const shown = useMemo(() => (all ? lines : lines.filter((r) => !rest.includes(r))), [all, lines, rest]);
  const { box, walk, id, pane, opens } = usePaneList({ rows: shown, folded: all ? undefined : rest, words: WORDS, quiet: true });
  const addressed = useAddressed();

  const row = (r: (typeof lines)[number]) => {
    const at = localParts(r.due_at, tz);
    return (
      <Row
        key={r.id}
        id={`lembrete-${r.id}`}
        row={r.id}
        open={id === r.id}
        alike="whole"
        lead={<Tick kind="reminder" id={r.id} title={r.title} />}
        title={<span className="line-clamp-2">{r.title}</span>}
        meta={
          <>
            <Lateness tone={r.place.tone}>{r.place.words}</Lateness>
            <span className="sr-only"> ({wholeMoment(r.due_at, tz)})</span>
            {r.recurrence === "none" ? null : ` · ${RECURRENCES[r.recurrence as Recurrence].toLowerCase()}`}
          </>
        }
        trail={r.visibility === "household" ? <Ours /> : null}
        control={r.recurrence === "none" && at.date <= today ? <PutOff kind="reminder" id={r.id} title={r.title} today={today} time={at.time} /> : null}
        edit={{ ...r.edit, look: "line", ...opens(r.id) }}
      />
    );
  };
  const group = (name: string, title: string, foot?: React.ReactNode) => {
    const of = lines.filter((r) => r.place.group === name);
    return of.length > 0 || foot ? (
      <Block key={name} title={title} count={of.length || null}>
        {of.length > 0 ? <Rows close="two">{of.map(row)}</Rows> : null}
        {foot}
      </Block>
    ) : null;
  };

  const late = group("late", "Atrasados", old > 0 ? <StillRow words={oldWords(old)} part="lembretes-antigos" /> : null);
  const now = group("today", "Hoje");
  const week = group("week", "Esta semana");
  const later =
    ahead.length > 0 ? (
      <Block key="ahead" title="Mais adiante" count={ahead.length}>
        <MoreRows id="lembretes" label="Mais adiante" lines={CloseRows} first={ahead.slice(0, FIRST).map(row)} rest={rest.map(row)} more={`Ver os ${ahead.length}`} turned={setAll} force={rest.some((r) => r.id === addressed || r.id === id)} />
      </Block>
    ) : null;
  const [left, right] = [
    [late, now].filter(Boolean),
    [week, later].filter(Boolean),
  ];
  return (
    <div ref={box} className="flex min-w-0 flex-col gap-section" {...walk}>
      {left.length > 0 && right.length > 0 ? <Columns left={left} right={right} /> : [...left, ...right]}
      {pane}
    </div>
  );
}

const CloseRows = (of: { label?: string; children: React.ReactNode }) => <Rows close="two" {...of} />;
