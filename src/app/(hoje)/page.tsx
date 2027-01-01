import type { Viewport } from "next";
import { ATTENTION_ID } from "@/lib/attention";
import { DONE_SHOWN, NOTE_MAX, type Note, readBoard, readTicked, signed } from "@/lib/board";
import { type Expiry, readExpiries } from "@/lib/expiries";
import { type Chore, houseToday, readDates, readMembers, readOwnersAndDone, readTurns } from "@/lib/house";
import { reminderLate } from "@/lib/late";
import { TABS } from "@/lib/money-views";
import { type Reminder, activeChores, doneReminders, isOld, openReminders } from "@/lib/pending";
import { isMember, requireSession, worksAnywhere } from "@/lib/session";
import { addDays, isStale, localParts, startOfDay, todayLocal } from "@/lib/time";
import { type Dated, type Thing, dayNamed, headDay, inDays, nearestTrip, sunOf, turnOf } from "@/lib/today";
import { readTrips } from "@/lib/trips";
import { type Item, itemTitle, readDone, readItems } from "@/lib/work";
import { Empty, Row, Rows } from "@/components/block";
import { Days } from "@/components/days";
import { PersonFold } from "@/components/fold";
import { RisingSun } from "@/components/night";
import { Page } from "@/components/page";
import { Part, early } from "@/components/part";
import { People } from "@/components/people";
import { PartShapes } from "@/components/shapes";
import { KindIcon, ThingRow } from "@/components/thing-row";
import { PutBackTick } from "@/components/tick";
import { Unread } from "@/components/unread";
import { Board } from "../board";
import { TodayBar, TodayHead } from "../heads";
import { choreEdit } from "../lar/chore-fields";
import { reminderEdit } from "../lembretes/fields";
import { amountHidden, anyMoney, readMoney } from "../money";
import { MoneyCard, MoneyUnread } from "../money-card";
import { TripCard } from "../trip-card";
import { AllDone } from "./all-done";
import { PaperShape, TileShape, Tiles, TodayColumns } from "./layout-parts";

/** The colour over the page on a phone, that of its night; `TodayHead` turns it to paper once the night has gone up. */
export const viewport: Viewport = { themeColor: "#221b36" };

/** How many open demands are read, the first by their day. */
const DEMANDS = 100;

type Line = Dated & { reminder?: Reminder & { date: string; time: string }; chore?: Chore; who?: { id: string; name: string } | null; href?: string };

/** What could not be read of the list, by what it is. */
const settled = async <T,>(what: string, read: Promise<T>) => read.then((value) => ({ value, failed: null }), (error: unknown) => (console.error(error), { value: null, failed: what }));

/**
 * The day of the person who looks: what there is to do in one list, a day at a time, for seven days, with the sun of the
 * head as high as what is done of today; then the money, the trip and the board, each one small thing. What stands still
 * for too long is not here: it is behind the bell.
 */
export default async function TodayPage() {
  const session = await requireSession();
  const { supabase: db, timezone: tz, userId } = session;
  const today = todayLocal(tz);
  const now = new Date().getTime();

  const board = early(Promise.all([readBoard(db), readTicked(db, DONE_SHOWN)]));
  const [reminders, chores, dates, work, expiries, trips, hidden, launched] = await Promise.all([
    settled("os lembretes", Promise.all([openReminders(db), doneReminders(db, today, tz)])),
    settled("as tarefas da casa", Promise.all([activeChores(db), readTurns(db), readMembers(db), readOwnersAndDone(db, userId, houseToday())])),
    settled("as datas", readDates(db)),
    settled(
      "o que está aberto no trabalho",
      worksAnywhere().then((works) => (works ? Promise.all([readItems(db, { status: "open", limit: DEMANDS }), readDone(db, userId, startOfDay(today, tz).toISOString())]) : ([[], []] as [Item[], Item[]]))),
    ),
    settled("o que está para vencer", readExpiries(db, { all: false })),
    readTrips(db).catch((error: unknown) => (console.error(error), null)),
    amountHidden(),
    isMember().then((member) => member && anyMoney(db)),
  ]);
  // Read apart, and only now: it is the heaviest read of the page, which would wait longer for its own if they went together.
  const money = launched ? early(readMoney(db, today.slice(0, 7))) : null;
  const trip = trips && nearestTrip(trips);

  const [openOnes, doneOnes] = reminders.value ?? [[], []];
  const [allChores, turns, members, { owners, done: choresDone }] = chores.value ?? [[], new Map<string, never>(), [], { owners: new Map<string, string | null>(), done: [] }];
  const [demands, demandsDone] = work.value ?? [[], []];
  const lines: Line[] = [
    ...openOnes.filter((r) => !isOld(r, tz)).map((r): Line => {
      const parts = localParts(r.due_at, tz);
      return { kind: "reminder", key: r.id, title: r.title, on: parts.date, time: parts.time, reminder: { ...r, ...parts } };
    }),
    ...allChores.filter((c) => !isStale(c.days_until)).map((c): Line => ({ kind: "chore", key: c.chore_id, title: c.title, on: addDays(today, c.days_until), chore: c, who: turnOf(turns.get(c.chore_id), userId) })),
    ...(dates.value ?? []).filter((d) => d.days_until >= 0).map((d): Line => ({ kind: "date", key: d.date_id, title: d.title, on: d.next_on, href: "/lar?ver=datas" })),
    ...demands.flatMap((i): Line[] => (i.due_on ? [{ kind: "demand", key: i.id, title: itemTitle(i), on: i.due_on, href: `/registros?id=${i.id}` }] : [])),
    ...(expiries.value ?? []).map((x: Expiry): Line => ({ kind: "expiry", key: x.entry_id, title: x.title, on: x.expires_on, href: `/registros?id=${x.entry_id}` })),
  ];
  const failed = [reminders, chores, dates, work, expiries].flatMap((r) => r.failed ?? []);

  /** One thing of a day: ticked by its circle, and opened by its name, a reminder or a chore for its days to be put off to. */
  const row = (t: Line & { late: number }, isToday: boolean) => {
    const { reminder: r, chore: c } = t;
    return (
      <ThingRow
        key={t.key}
        thing={t}
        tone={r && isToday ? reminderLate(r, today, now).tone : undefined}
        who={isToday ? null : t.who?.name}
        edit={r ? reminderEdit(r, tz) : c ? choreEdit(c, members, owners.get(c.chore_id)) : undefined}
        today={c ? houseToday() : today}
        repeats={r ? r.recurrence !== "none" : false}
        href={t.href}
      />
    );
  };

  const days = inDays(lines, today);
  const mine = days[0].things.filter((t) => !t.who);
  const others = [...new Map(days[0].things.flatMap((t) => (t.who ? [[t.who.id, t.who.name] as const] : []))).entries()];
  const done = [
    ...doneOnes.map((r) => ({ kind: "reminder" as const, id: r.id, title: r.title })),
    ...demandsDone.map((i) => ({ kind: "demand" as const, id: i.id, title: itemTitle(i) })),
    ...choresDone.map((c) => ({ kind: "chore" as const, id: c.id, title: c.title })),
  ];
  const toDo = mine.filter((t) => TICKED.includes(t.kind)).length;
  // Of a day that is not known whole nothing is said.
  const sun = reminders.failed || chores.failed || work.failed ? null : sunOf(done.length, toDo);

  const listOfToday = (
    <>
      {mine.length > 0 ? <Rows>{mine.map((t) => row(t, true))}</Rows> : null}
      {failed.length > 0 ? (
        <Unread quiet safe="Tudo está guardado.">Não consegui ler {inWords(failed)}.</Unread>
      ) : sun?.whole ? (
        <AllDone>
          <Rows label="Feito hoje">
            {done.map((d) => (
              <Row key={d.id} alike="whole" done lead={<PutBackTick kind={d.kind} id={d.id} title={d.title} />} title={d.title} trail={<KindIcon kind={d.kind} />} />
            ))}
          </Rows>
        </AllDone>
      ) : mine.length === 0 ? (
        <Quiet>Dia livre</Quiet>
      ) : null}
      {others.map(([id, name]) => {
        const theirs = days[0].things.filter((t) => t.who?.id === id);
        return (
          <PersonFold key={id} name={name} count={theirs.length}>
            <Rows label={`Com ${name}`}>{theirs.map((t) => row(t, true))}</Rows>
          </PersonFold>
        );
      })}
    </>
  );
  const strip = days.map(({ date, things }, i) => {
    const shown = i === 0 ? mine : things;
    return {
      date,
      ...dayNamed(date, today, shown.length),
      dots: shown.map((t) => t.late > 0),
      list: i === 0 ? listOfToday : shown.length > 0 ? <Rows>{shown.map((t) => row(t, false))}</Rows> : <Quiet>Nada marcado</Quiet>,
    };
  });
  const shown = (n: Note) => ({ id: n.id, content: n.content, who: n.author?.display_name ?? null, foot: signed(n, tz) });

  return (
    <Page>
      <TodayBar />
      <TodayHead day={headDay(today)} name={session.displayName}>
        {sun ? (
          <>
            <RisingSun share={sun.share} whole={sun.whole} />
            <p className="sr-only">{sun.said}</p>
          </>
        ) : null}
      </TodayHead>
      <People names={members.map((m) => m.display_name)}>
        <TodayColumns
          side={
            <>
              <Tiles>
                {money ? (
                  <Part what="Não consegui ler quanto sobra no mês." failed={<MoneyUnread />} waiting={<PartShapes><TileShape /></PartShapes>} read={money}>
                    {({ amount, ...line }) => <MoneyCard {...line} amount={hidden ? null : amount} resumo={TABS.resumo} attention={`${TABS.resumo}#${ATTENTION_ID}`} />}
                  </Part>
                ) : null}
                {/* One that could not be read has its place, to say so. */}
                {trip ? <TripCard trip={trip} today={today} /> : trips === null ? <p className="self-center text-meta text-muted">Não consegui ver se há uma viagem perto.</p> : null}
              </Tiles>
              <Part what="Não consegui ler o mural agora." safe="Os recados estão guardados." waiting={<PartShapes><PaperShape /></PartShapes>} read={board}>
                {([open, ticked]) => <Board open={open.map(shown)} ticked={ticked.notes.map(shown)} tickedCount={ticked.count} max={NOTE_MAX} />}
              </Part>
            </>
          }
        >
          <Days days={strip} timezone={tz} />
        </TodayColumns>
      </People>
    </Page>
  );
}

/** What has a circle: a date and what expires have nothing to tick, and do not count for the sun. */
const TICKED: Thing["kind"][] = ["reminder", "chore", "demand"];
const Quiet = ({ children }: { children: React.ReactNode }) => (
  <div className="py-5 text-center">
    <Empty>{children}</Empty>
  </div>
);
const inWords = (all: string[]) => new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(all);
