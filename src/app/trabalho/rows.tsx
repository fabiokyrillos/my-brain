import { Lateness, Row } from "@/components/block";
import { Icon } from "@/components/icons";
import { StayTick, Tick } from "@/components/tick";
import { dayMark, nearDay, wholeDay } from "@/lib/entries";
import { lateTone } from "@/lib/late";
import { daysBetween, localParts } from "@/lib/time";
import { type Item, askedWords, cameOut, dueLong, dueShort, itemTitle, meetingHref } from "@/lib/work";

/** The lines of work, the same on its page, in a meeting and on Hoje. */

/** When it is due, at the end of its line: late in the colours of what is late anywhere. */
export function Due({ due, today }: { due: string; today: string }) {
  const tone = lateTone(daysBetween(due, today));
  return (
    <span className={`text-label ${tone === "quiet" && due !== today ? "font-normal text-muted" : ""}`}>
      <span className="sr-only">{dueLong(due, today)}</span>
      <span aria-hidden>
        <Lateness tone={tone}>{dueShort(due, today)}</Lateness>
      </span>
    </span>
  );
}

/** What was asked, or promised, and is open: ticked here, and opened as the record that it is. */
export const OpenRow = ({ item, today, one }: { item: Item; today: string; one: boolean }) => (
  <Row lead={<Tick kind="demand" id={item.id} title={itemTitle(item)} />} href={`/registros?id=${item.id}`} title={itemTitle(item)} meta={askedWords(item, one)} trail={item.due_on ? <Due due={item.due_on} today={today} /> : null} alike="whole" />
);

/** One that is done, with the day it was; its mark puts it back. */
export const DoneRow = ({ item, today, tz, one }: { item: Item; today: string; tz: string; one: boolean }) => (
  <Row
    lead={<StayTick kind="demand" id={item.id} title={itemTitle(item)} done />}
    href={`/registros?id=${item.id}`}
    title={itemTitle(item)}
    meta={askedWords(item, one)}
    trail={item.done_at ? <span className="text-label font-normal text-muted">{nearDay(localParts(item.done_at, tz).date, today)}</span> : null}
    alike="whole"
  />
);

/** A meeting: its day over the day of the week, what it was, and what came out of it. */
export function MeetingRow({ meeting, kinds, today, tz, one }: { meeting: Item; kinds: string[]; today: string; tz: string; one: boolean }) {
  const { date } = localParts(meeting.occurred_at, tz);
  const { day, under } = dayMark(date, today);
  return (
    <Row
      lead={
        <span className="text-center">
          <span className="sr-only">{wholeDay(date)}</span>
          <span aria-hidden className="flex flex-col items-center">
            <span className="font-display text-title-2 leading-tight">{day}</span>
            <span className="text-nav text-muted">{under}</span>
          </span>
        </span>
      }
      href={meetingHref(meeting.id)}
      title={itemTitle(meeting)}
      meta={[one ? null : (meeting.company ?? "Sem empresa"), cameOut(kinds)].filter(Boolean).join(" · ")}
    />
  );
}

/** What a search finds: any kind of thing, each with its own mark. */
export function FoundRow({ item, kinds, today, tz, one }: { item: Item; /** Of a meeting, what came out of it. */ kinds: string[]; today: string; tz: string; one: boolean }) {
  if (item.kind === "meeting") return <MeetingRow meeting={item} kinds={kinds} today={today} tz={tz} one={one} />;
  if (item.kind === "request" || item.kind === "commitment") return item.done_at ? <DoneRow item={item} today={today} tz={tz} one={one} /> : <OpenRow item={item} today={today} one={one} />;
  return <Row lead={<Icon name={item.kind === "decision" ? "check" : "entries"} className="text-muted" />} href={`/registros?id=${item.id}`} title={itemTitle(item)} meta={askedWords(item, one)} alike="whole" />;
}
