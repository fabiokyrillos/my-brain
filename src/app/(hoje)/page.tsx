import Link from "next/link";
import { DONE_SHOWN, NOTE_MAX, type Note, readBoard, readTicked, signed } from "@/lib/board";
import { readExpiries } from "@/lib/expiries";
import { type Chore, ageText, choreState, dateText, daysLeft, houseToday, readDates, readMembers, readOwners, readTurns, turnText } from "@/lib/house";
import { reminderLate } from "@/lib/late";
import { TABS } from "@/lib/money-views";
import { type Reminder, activeChores, isOld, openReminders } from "@/lib/pending";
import { isMember, requireSession, worksAnywhere } from "@/lib/session";
import { EXAMPLE } from "@/lib/talk";
import { counted } from "@/lib/text";
import { addDays, daysBetween, isStale, localParts, relativeDay, todayLocal, todayWords } from "@/lib/time";
import { type Thing, inOrder, nearestTrip, turnOf, whenOf } from "@/lib/today";
import { ATTENTION_ID } from "@/lib/attention";
import { readTrips } from "@/lib/trips";
import { Block, DayMonth, Empty, Lateness, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Fold, PersonFold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { Page } from "@/components/page";
import { Part, early } from "@/components/part";
import { PutOff } from "@/components/put-off";
import { MoneyShape, PartShapes, RowsShape } from "@/components/shapes";
import { Tick } from "@/components/tick";
import { NewsLine } from "@/components/version";
import { readItems } from "@/lib/work";
import { Board, NewNote } from "../board";
import { TodayBar, TodayHead } from "../heads";
import { choreEdit } from "../lar/chore-fields";
import { ExpiriesToday } from "../lar/expiries";
import { reminderEdit } from "../lembretes/fields";
import { amountHidden, anyMoney, readMoney } from "../money";
import { MoneyCard, MoneyUnread } from "../money-card";
import { Latest, readLatest } from "../registros/latest";
import { TalkRow } from "../talk-row";
import { Place, TodayGrid, place } from "../today-grid";
import { WorkToday } from "../trabalho/today";
import { TripCard } from "../trip-card";

/** How far "Próximos dias" looks, and how many rows are seen before the fold. */
const AHEAD = 7;
const ROWS = 5;

type Line = Thing & { reminder?: Reminder & { date: string; time: string }; chore?: Chore; about?: string };

/**
 * The day of the person who looks: what is theirs in one list, what is the other's in one line under it, and around them
 * the money, the trip, the board and what comes. What stands still for too long is not here: it is behind the bell.
 */
export default async function TodayPage() {
  const session = await requireSession();
  const { supabase: db, timezone: tz, userId } = session;
  const today = todayLocal(tz);
  const now = new Date().getTime();

  const board = early(Promise.all([readBoard(db), readTicked(db, DONE_SHOWN)]));
  const latest = early(readLatest(db));
  const expiries = early(readExpiries(db, { all: false }));
  /** What is open of work, the first by its day: one read, and none for who has nothing of it. */
  const work = early(worksAnywhere().then((works) => (works ? readItems(db, { status: "open", limit: 3 }) : [])));
  const [reminders, chores, turns, dates, members, owners, trips, hidden, launched] = await Promise.all([
    openReminders(db),
    activeChores(db),
    readTurns(db),
    readDates(db),
    readMembers(db),
    readOwners(db),
    readTrips(db).catch((error: unknown) => (console.error(error), null)),
    amountHidden(),
    isMember().then((member) => member && anyMoney(db)),
    Promise.allSettled([expiries, work]),
  ]);
  // Read apart, and only now: it is the heaviest read of the page, which would wait longer for its own if they went together.
  const money = launched ? early(readMoney(db, today.slice(0, 7))) : null;
  const trip = trips && nearestTrip(trips);

  const timed = reminders.filter((r) => !isOld(r, tz)).map((r) => ({ ...r, ...localParts(r.due_at, tz) }));
  const ofReminder = (r: (typeof timed)[number]): Line => ({ kind: "reminder", key: r.id, title: r.title, late: reminderLate(r, today, now).days, time: r.time, reminder: r });
  const ofChore = (c: Chore): Line => ({ kind: "chore", key: c.chore_id, title: c.title, late: Math.max(-c.days_until, 0), chore: c });
  const due = chores.filter((c) => c.status !== "ahead" && !isStale(c.days_until)).map((c) => ({ c, whose: turnOf(turns.get(c.chore_id), userId) }));
  const own = inOrder<Line>([
    ...timed.filter((r) => r.date <= today).map(ofReminder),
    ...due.filter(({ whose }) => !whose).map(({ c }) => ofChore(c)),
    ...dates
      .filter((d) => d.days_until === 0)
      .map((d): Line => ({ kind: "date", key: d.date_id, title: d.title, late: 0, about: ["Data", `${dateText(d)}, ${daysLeft(d.days_until)}`, ageText(d)].filter(Boolean).join(" · ") })),
  ]);
  const others = [...new Map(due.flatMap(({ whose }) => (whose ? [[whose.id, whose.name] as const] : []))).entries()].map(([id, name]) => ({
    id,
    name,
    things: inOrder<Line>(due.filter(({ whose }) => whose?.id === id).map(({ c }) => ofChore(c))),
  }));
  const things = own.length + others.reduce((n, o) => n + o.things.length, 0);

  /** One thing of today: ticked by its circle, put off by its clock, and opened by its title. */
  const line = ({ reminder: r, chore: c, ...thing }: Line) => {
    if (!r && !c) return <Row key={thing.key} lead={<Icon name="calendar" size={24} />} title={<span className="font-semibold">{thing.title}</span>} meta={thing.about} href="/lar?ver=datas" />;
    const { words, tone, passed } = whenOf(thing, r && reminderLate(r, today, now).tone);
    return (
      <Row
        key={thing.key}
        alike="whole"
        lead={<Tick kind={r ? "reminder" : "chore"} id={thing.key} title={thing.title} />}
        title={thing.title}
        meta={
          <>
            {r ? "Lembrete" : "Casa"} · <Lateness tone={tone}>{words}</Lateness>
            {passed ? <span className="sr-only">, já passou</span> : null}
          </>
        }
        edit={{ look: "line", name: `Editar: ${thing.title}`, ...(r ? reminderEdit(r, tz) : choreEdit(c!, members, owners.get(c!.chore_id))) }}
        control={
          c ? (
            <PutOff kind="chore" id={c.chore_id} title={c.title} today={houseToday()} />
          ) : r?.recurrence === "none" ? (
            <PutOff kind="reminder" id={r.id} title={r.title} today={today} time={r.time} />
          ) : null
        }
      />
    );
  };

  /** " · com você", " · vez de …", when the database says whose turn it is. */
  const whose = (c: Chore) => {
    const turn = turns.get(c.chore_id);
    return turn ? ` · ${turn.member_id === userId ? "com você" : turnText(turn)}` : "";
  };
  const soon = (days: number) => days > 0 && days <= AHEAD;
  const comingDates = dates.filter((d) => soon(d.days_until));
  const coming = [
    ...comingDates.map((d) => ({ key: d.date_id, on: d.next_on, time: "", title: d.title, meta: ["Data", daysLeft(d.days_until), ageText(d)].filter(Boolean).join(" · "), href: "/lar?ver=datas" })),
    ...chores.filter((c) => soon(c.days_until)).map((c) => ({ key: c.chore_id, on: addDays(today, c.days_until), time: "", title: c.title, meta: `Casa · ${choreState(c.days_until)}${whose(c)}`, href: "/lar" })),
    ...timed.filter((r) => soon(daysBetween(today, r.date))).map((r) => ({ key: r.id, on: r.date, time: r.time, title: r.title, meta: `Lembrete · ${relativeDay(r.date, today)}, ${r.time}`, href: "/lembretes" })),
  ].sort((a, b) => a.on.localeCompare(b.on) || a.time.localeCompare(b.time));
  const next = (c: (typeof coming)[number]) => <Row key={c.key} lead={<DayMonth date={c.on} />} title={c.title} meta={c.meta} href={c.href} />;
  const shown = (n: Note) => ({ id: n.id, content: n.content, foot: signed(n, tz) });

  // One that could not be read has its place, to say so.
  const hasTrip = trips === null || trip !== null;
  return (
    <Page>
      <TodayBar />
      <TodayGrid>
        <Place at={place.head(money !== null, hasTrip)}>
          <TodayHead day={todayWords(tz)} name={session.displayName}>
            {things > 0 ? `${counted(things, "coisa", "coisas")} para hoje` : "Nada para hoje"}
            {comingDates.length > 0 ? ` e ${counted(comingDates.length, "data", "datas")} nesta semana` : ""}.
          </TodayHead>
          <NewsLine />
        </Place>

        {money ? (
          <Place at={place.money(hasTrip)}>
            <Part what="Não consegui ler quanto sobra no mês." failed={<MoneyUnread />} waiting={<PartShapes><MoneyShape /></PartShapes>} read={money}>
              {({ amount, ...line }) => <MoneyCard {...line} amount={hidden ? null : amount} resumo={TABS.resumo} attention={`${TABS.resumo}#${ATTENTION_ID}`} />}
            </Part>
          </Place>
        ) : null}

        <Place at={place.own}>
          <Block title="Para você" count={own.length > 0 ? <><span aria-hidden>{own.length}</span><span className="sr-only">{counted(own.length, "coisa", "coisas")}</span></> : undefined}>
            {own.length === 0 ? (
              <Empty title="Dia livre." opens={{ label: "Deixar um recado no mural", title: "Nova nota", look: "button", dock: null, form: <NewNote max={NOTE_MAX} /> }}>
                {others.length > 0 ? "Nada vence hoje para você." : chores.some((c) => isStale(c.days_until)) ? "Nada vence hoje." : "Nada vence hoje e a casa está em dia."}
              </Empty>
            ) : (
              <Rows close="two">{own.map(line)}</Rows>
            )}
            {others.map((o) => (
              <PersonFold key={o.id} name={o.name} of={`· ${counted(o.things.length, "tarefa da casa", "tarefas da casa")}`}>
                <Rows close="two" label={`Com ${o.name}`}>{o.things.map(line)}</Rows>
              </PersonFold>
            ))}
          </Block>
          <Part what="Não consegui ler o que está aberto no trabalho." safe="As demandas estão guardadas." read={work}>
            {(items) => <WorkToday items={items} today={today} />}
          </Part>
        </Place>

        {hasTrip ? <Place at={place.trip}>{trip ? <TripCard db={db} trip={trip} today={today} /> : <p className="text-meta text-muted">Não consegui ver se há uma viagem perto.</p>}</Place> : null}

        <Place at={place.board}>
          <Part what="Não consegui ler o mural agora." safe="Os recados estão guardados." waiting={<PartShapes><RowsShape rows={2} control /></PartShapes>} read={board}>
            {([open, ticked]) => <Board open={open.map(shown)} ticked={ticked.notes.map(shown)} tickedCount={ticked.count} max={NOTE_MAX} />}
          </Part>
        </Place>

        <Place at={place.next}>
          {coming.length > 0 ? (
            <Block title="Próximos dias" action={<Link href="/lembretes" className={button.tonal}>Lembretes</Link>}>
              <Rows close="two">{coming.slice(0, ROWS).map(next)}</Rows>
              {coming.length > ROWS ? (
                <Fold list rest label={`Ver mais ${coming.length - ROWS}`}>
                  <Rows close="two">{coming.slice(ROWS).map(next)}</Rows>
                </Fold>
              ) : null}
            </Block>
          ) : null}
          <Part what="Não consegui ler o que está para vencer." safe="Seus registros estão guardados." read={expiries}>
            {(all) => <ExpiriesToday expiries={all} />}
          </Part>
        </Place>

        <Place at={place.last}>
          <Part what="Não consegui ler os últimos registros." safe="Eles estão guardados." waiting={<PartShapes><RowsShape rows={2} control /></PartShapes>} read={latest}>
            {(entries) => <Latest entries={entries} timezone={tz} />}
          </Part>
          <TalkRow example={EXAMPLE} />
        </Place>
      </TodayGrid>
    </Page>
  );
}
