import Link from "next/link";
import { DONE_SHOWN, NOTE_MAX, type Note, readBoard, readTicked, signed } from "@/lib/board";
import { readExpiries } from "@/lib/expiries";
import { type Chore, ageText, choreState, dateText, daysLeft, readDates, readTurns, turnText } from "@/lib/house";
import { activeChores, isOld, openReminders } from "@/lib/pending";
import { requireSession } from "@/lib/session";
import { EXAMPLE } from "@/lib/talk";
import { counted } from "@/lib/text";
import { addDays, daysBetween, isStale, localParts, relativeDay, todayLocal, todayWords } from "@/lib/time";
import { Block, DayMonth, Empty, Late, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Icon } from "@/components/icons";
import { Page, RootButtons } from "@/components/page";
import { Part, early } from "@/components/part";
import { PartShapes, RowsShape } from "@/components/shapes";
import { Tick } from "@/components/tick";
import { NewsLine } from "@/components/version";
import { Board, NewNote } from "./board";
import { ExpiriesToday } from "./lar/expiries";
import { Latest, readLatest } from "./registros/latest";
import { TalkRow } from "./talk-row";

/** How far "Próximos dias" looks, and how many rows it has at most. */
const AHEAD = 7;
const ROWS = 5;

/** The picture of the day. What stands still for too long is not here: it is behind the bell. */
export default async function TodayPage() {
  const session = await requireSession();
  const { supabase: db, timezone: tz } = session;
  const today = todayLocal(tz);
  const now = new Date().getTime();

  const board = early(Promise.all([readBoard(db), readTicked(db, DONE_SHOWN)]));
  const latest = early(readLatest(db));
  const expiries = early(readExpiries(db, { all: false }));
  const [reminders, chores, turns, dates] = await Promise.all([openReminders(db), activeChores(db), readTurns(db), readDates(db), Promise.allSettled([expiries])]);

  const timed = reminders.filter((r) => !isOld(r, tz)).map((r) => ({ ...r, ...localParts(r.due_at, tz) }));
  const due = {
    reminders: timed.filter((r) => r.date <= today),
    chores: chores.filter((c) => c.status !== "ahead" && !isStale(c.days_until)),
    dates: dates.filter((d) => d.days_until === 0),
  };
  const things = due.reminders.length + due.chores.length + due.dates.length;

  /** " · vez de …", when the database says whose turn it is. */
  const whose = (c: Chore) => {
    const turn = turnText(turns.get(c.chore_id));
    return turn ? ` · ${turn}` : "";
  };

  const soon = (days: number) => days > 0 && days <= AHEAD;
  const comingDates = dates.filter((d) => soon(d.days_until));
  const coming = [
    ...comingDates.map((d) => ({ key: d.date_id, on: d.next_on, time: "", title: d.title, meta: ["Data", daysLeft(d.days_until), ageText(d)].filter(Boolean).join(" · "), href: "/lar?ver=datas" })),
    ...chores.filter((c) => soon(c.days_until)).map((c) => ({ key: c.chore_id, on: addDays(today, c.days_until), time: "", title: c.title, meta: `Casa · ${choreState(c.days_until)}${whose(c)}`, href: "/lar" })),
    ...timed.filter((r) => soon(daysBetween(today, r.date))).map((r) => ({ key: r.id, on: r.date, time: r.time, title: r.title, meta: `Lembrete · ${relativeDay(r.date, today)}, ${r.time}`, href: "/lembretes" })),
  ].sort((a, b) => a.on.localeCompare(b.on) || a.time.localeCompare(b.time));

  /** "Lembrete · 14:00"; from another day, the day too. */
  const reminderMeta = (r: (typeof timed)[number]) => {
    const words = `Lembrete · ${r.date === today ? "" : `${relativeDay(r.date, today)}, `}${r.time}`;
    return Date.parse(r.due_at) < now ? <Late>{words}</Late> : words;
  };
  const shown = (n: Note) => ({ id: n.id, content: n.content, foot: signed(n, tz) });

  return (
    <Page>
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-min flex-1 basis-40">
            <p className="text-muted">{todayWords(tz)}</p>
            <h1 className="text-title-1 wrap-break-word">Olá, {session.displayName}</h1>
          </div>
          <RootButtons />
        </div>
        <p className="text-muted">
          {things > 0 ? `${counted(things, "coisa", "coisas")} para hoje` : "Nada para hoje"}
          {comingDates.length > 0 ? ` e ${counted(comingDates.length, "data", "datas")} nesta semana` : ""}.
        </p>
      </header>

      <NewsLine />

      <Columns
        left={
          <>
            <Block title="Para hoje" action={<Link href="/lembretes" className={button.tonal}>Ver lembretes</Link>}>
              {things === 0 ? (
                <Empty title="Dia livre." opens={{ label: "Deixar um recado no mural", title: "Nova nota", look: "button", form: <NewNote max={NOTE_MAX} /> }}>
                  {chores.some((c) => isStale(c.days_until)) ? "Nada vence hoje." : "Nada vence hoje e a casa está em dia."}
                </Empty>
              ) : null}
              <Rows>
                {due.reminders.map((r) => (
                  <Row key={r.id} lead={<Tick kind="reminder" id={r.id} title={r.title} />} title={r.title} meta={reminderMeta(r)} />
                ))}
                {due.chores.map((c) => (
                  <Row
                    key={c.chore_id}
                    lead={<Tick kind="chore" id={c.chore_id} title={c.title} />}
                    title={c.title}
                    meta={
                      <>
                        {c.status === "late" ? <Late>Casa · {choreState(c.days_until)}</Late> : `Casa · ${choreState(c.days_until)}`}
                        {whose(c)}
                      </>
                    }
                  />
                ))}
                {due.dates.map((d) => (
                  <Row key={d.date_id} lead={<Icon name="calendar" size={24} />} title={d.title} meta={["Data", `${dateText(d)}, ${daysLeft(d.days_until)}`, ageText(d)].filter(Boolean).join(" · ")} href="/lar?ver=datas" />
                ))}
              </Rows>
            </Block>

            <Block title="Próximos dias">
              {coming.length === 0 ? <Empty>Nada nos próximos {AHEAD} dias.</Empty> : null}
              <Rows>
                {coming.slice(0, ROWS).map((c) => (
                  <Row key={c.key} lead={<DayMonth date={c.on} />} title={c.title} meta={c.meta} href={c.href} />
                ))}
              </Rows>
              {coming.length > ROWS ? <p className="text-meta text-muted">E mais {coming.length - ROWS} nestes {AHEAD} dias.</p> : null}
            </Block>

            <Part what="Não consegui ler o que está para vencer." safe="Seus registros estão guardados." read={expiries}>
              {(all) => <ExpiriesToday expiries={all} />}
            </Part>
          </>
        }
        right={
          <>
            <Part what="Não consegui ler o mural agora." safe="Os recados estão guardados." waiting={<PartShapes><RowsShape rows={2} control /></PartShapes>} read={board}>
              {([open, ticked]) => <Board open={open.map(shown)} ticked={ticked.notes.map(shown)} tickedCount={ticked.count} max={NOTE_MAX} />}
            </Part>
            <Part what="Não consegui ler os últimos registros." safe="Eles estão guardados." waiting={<PartShapes><RowsShape rows={2} lead="tile" control /></PartShapes>} read={latest}>
              {(entries) => <Latest entries={entries} timezone={tz} />}
            </Part>
            <TalkRow example={EXAMPLE} />
          </>
        }
      />
    </Page>
  );
}
