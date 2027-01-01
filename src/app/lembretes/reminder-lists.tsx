"use client";

import { useSyncExternalStore } from "react";
import { Block, Rows } from "@/components/block";
import { Icon } from "@/components/icons";
import { MoreRows } from "@/components/more-rows";
import { StillLine } from "@/components/quiet-line";
import { ThingRow } from "@/components/thing-row";
import type { Reminder } from "@/lib/pending";
import { type Group, type Place, oldWords, wholeMoment } from "@/lib/reminder-days";
import { localParts } from "@/lib/time";
import { RECURRENCES, type Recurrence } from "@/lib/vocab";
import { reminderEdit } from "./fields";

export type Placed = Reminder & { place: Place };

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

/** The one mark of a line: that it comes back, or else that it is of the two. The sheet of its name says both. */
const Mark = ({ r }: { r: Reminder }) =>
  r.recurrence !== "none" ? (
    <>
      <Icon name="repeat" size={18} className="shrink-0 text-control" />
      <span className="sr-only">{RECURRENCES[r.recurrence as Recurrence].toLowerCase()}</span>
    </>
  ) : r.visibility === "household" ? (
    <>
      <Icon name="pair" size={18} className="shrink-0 text-control" />
      <span className="sr-only">dos dois</span>
    </>
  ) : null;

/** The open reminders in up to four groups, those that have something, each line as those of Hoje. `old`: how many only "Pendências" has. */
export function ReminderLists({ reminders, old, today, tz }: { reminders: Placed[]; old: number; today: string; tz: string }) {
  const addressed = useAddressed();
  const row = (r: Placed) => {
    const { date, time } = localParts(r.due_at, tz);
    const whole = wholeMoment(r.due_at, tz);
    return (
      <ThingRow
        key={r.id}
        id={`lembrete-${r.id}`}
        thing={{ kind: "reminder", key: r.id, title: r.title, on: date, late: 0, time }}
        when={{ words: r.place.short, tone: r.place.tone, said: ` (${whole})` }}
        mark={<Mark r={r} />}
        note={`${whole}${r.visibility === "household" ? " · dos dois" : ""}`}
        edit={reminderEdit(r, tz)}
        today={today}
        repeats={r.recurrence !== "none"}
      />
    );
  };
  const of = (group: Group) => reminders.filter((r) => r.place.group === group);
  const group = (name: Group, title: string, foot?: React.ReactNode) =>
    of(name).length > 0 || foot ? (
      <Block small title={title}>
        {of(name).length > 0 ? <Rows>{of(name).map(row)}</Rows> : null}
        {foot}
      </Block>
    ) : null;
  const ahead = of("ahead");
  return (
    // On a computer a line is only as long as its name and its day are read together.
    <div className="flex max-w-3xl min-w-0 flex-col gap-5">
      {group("late", "Atrasados", old > 0 ? <StillLine words={oldWords(old)} part="lembretes-antigos" /> : null)}
      {group("today", "Hoje")}
      {group("week", "Esta semana")}
      {ahead.length > 0 ? (
        <Block small title="Mais adiante">
          <MoreRows id="lembretes" label="Mais adiante" first={ahead.slice(0, FIRST).map(row)} rest={ahead.slice(FIRST).map(row)} more={`Ver os ${ahead.length}`} force={ahead.slice(FIRST).some((r) => r.id === addressed)} />
        </Block>
      ) : null}
    </div>
  );
}
