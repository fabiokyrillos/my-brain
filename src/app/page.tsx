import Link from "next/link";
import { requireSession } from "@/lib/session";
import { currentConversation } from "@/lib/ai/agent";
import { addDays, localParts, relativeDay, startOfDay, todayLocal, todayWords } from "@/lib/time";
import { DONE_SHOWN, NOTE_MAX, type Note, readBoard, readTicked, signed } from "@/lib/board";
import { choreState, dateText, daysLeft, readChores, readDates, rows } from "@/lib/house";
import { Block, Empty, Late, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Icon } from "@/components/icons";
import { Page, RootButtons } from "@/components/page";
import { Tick } from "@/components/tick";
import { Board } from "./board";
import { Composer } from "./composer";
import { Conversation } from "./conversation";

// The agent may call the model several times for one message.
export const maxDuration = 60;

export default async function TodayPage() {
  const session = await requireSession();
  const today = todayLocal(session.timezone);
  const tomorrow = startOfDay(addDays(today, 1), session.timezone);
  const now = new Date().getTime();

  const [conversationId, due, allChores, allDates, board, ticked] = await Promise.all([
    currentConversation(session, false),
    rows<{ id: string; title: string; due_at: string }>(
      session.supabase
        .from("reminders")
        .select("id, title, due_at")
        .is("done_at", null)
        .lt("due_at", tomorrow.toISOString())
        .order("due_at")
        .limit(20),
      "reminders",
    ),
    readChores(session.supabase),
    readDates(session.supabase),
    readBoard(session.supabase),
    readTicked(session.supabase, DONE_SHOWN),
  ]);
  const chores = allChores.filter((c) => c.status !== "ahead");
  const dates = allDates.filter((d) => d.days_until >= 0 && d.days_until <= 7);

  /** "Lembrete · 14:00"; from another day, the day too. */
  const reminderMeta = (r: { due_at: string }) => {
    const { date, time } = localParts(r.due_at, session.timezone);
    const words = `Lembrete · ${date === today ? "" : `${relativeDay(date, today)}, `}${time}`;
    return Date.parse(r.due_at) < now ? <Late>{words}</Late> : words;
  };
  const shown = (n: Note) => ({ id: n.id, content: n.content, foot: signed(n, session.timezone) });

  return (
    <Page
      strip={<Composer />}
      beside={
        <section className="flex flex-col gap-3 lg:px-4 lg:pt-4">
          <h2>Conversa</h2>
          {conversationId ? (
            <Conversation session={session} conversationId={conversationId} />
          ) : (
            <Empty>Nenhuma conversa em andamento. Registre, pergunte ou peça no campo de baixo.</Empty>
          )}
        </section>
      }
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 lg:col-span-2">
        <div className="min-w-min flex-1 basis-40">
          <p className="text-muted">{todayWords(session.timezone)}</p>
          <h1 className="text-display wrap-break-word">Olá, {session.displayName}</h1>
        </div>
        <RootButtons />
      </header>

      <div className="flex min-w-0 flex-col gap-6">
        <Block title="Para hoje" action={<Link href="/lembretes" className={button.text}>Ver lembretes</Link>}>
          {due.length + chores.length + dates.length === 0 ? <Empty>Nada para hoje. Peça um lembrete na conversa, do seu jeito.</Empty> : null}
          <Rows>
            {due.map((r) => (
              <Row key={r.id} lead={<Tick kind="reminder" id={r.id} title={r.title} />} title={r.title} meta={reminderMeta(r)} />
            ))}
            {chores.map((c) => (
              <Row
                key={c.chore_id}
                lead={<Tick kind="chore" id={c.chore_id} title={c.title} />}
                title={c.title}
                meta={c.status === "late" ? <Late>Casa · {choreState(c.days_until)}</Late> : `Casa · ${choreState(c.days_until)}`}
              />
            ))}
            {dates.map((d) => (
              <Row
                key={d.date_id}
                lead={<Icon name="calendar" size={24} />}
                title={d.title}
                meta={`Data · ${dateText(d)}, ${daysLeft(d.days_until)}`}
                href="/lar?ver=datas"
              />
            ))}
          </Rows>
        </Block>

        <Board open={board.map(shown)} ticked={ticked.notes.map(shown)} tickedCount={ticked.count} max={NOTE_MAX} />
      </div>
    </Page>
  );
}
