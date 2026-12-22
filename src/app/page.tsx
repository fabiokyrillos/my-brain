import Link from "next/link";
import { requireSession } from "@/lib/session";
import { currentConversation } from "@/lib/ai/agent";
import { addDays, formatDateTime, startOfDay, todayLocal, todayWords } from "@/lib/time";
import { DONE_SHOWN, NOTE_MAX, type Note, readBoard, readTicked, signed } from "@/lib/board";
import { choreState, dateText, daysLeft, readChores, readDates } from "@/lib/house";
import { Page } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Board } from "./board";
import { Composer } from "./composer";
import { Conversation } from "./conversation";
import { completeReminder } from "./actions";

// The agent may call the model several times for one message.
export const maxDuration = 60;

export default async function TodayPage() {
  const session = await requireSession();
  const tomorrow = startOfDay(addDays(todayLocal(session.timezone), 1), session.timezone);
  const now = new Date().getTime();

  const [conversationId, { data: due }, allChores, allDates, board, ticked] = await Promise.all([
    currentConversation(session, false),
    session.supabase
      .from("reminders")
      .select("id, title, due_at")
      .is("done_at", null)
      .lt("due_at", tomorrow.toISOString())
      .order("due_at")
      .limit(20),
    readChores(session.supabase),
    readDates(session.supabase),
    readBoard(session.supabase),
    readTicked(session.supabase, DONE_SHOWN),
  ]);
  const chores = allChores.filter((c) => c.status !== "ahead");
  const dates = allDates.filter((d) => d.days_until >= 0 && d.days_until <= 7);

  const shown = (n: Note) => ({ id: n.id, content: n.content, foot: signed(n, session.timezone) });

  return (
    <Page strip={<Composer />}>
      <header>
        <p className="text-muted">{todayWords(session.timezone)}</p>
        <h1 className="text-display">Olá, {session.displayName}</h1>
      </header>

      <Board open={board.map(shown)} ticked={ticked.notes.map(shown)} tickedCount={ticked.count} max={NOTE_MAX} />

      {due && due.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2>Lembretes para hoje</h2>
          {due.map((r) => (
            <form key={r.id} action={completeReminder} className="flex items-center justify-between gap-3 text-meta">
              <input type="hidden" name="id" value={r.id} />
              <span>
                {r.title}
                <span className={Date.parse(r.due_at) < now ? "text-danger" : "text-muted"}>
                  {" "}
                  · {formatDateTime(r.due_at, session.timezone)}
                </span>
              </span>
              <SubmitButton className="shrink-0">Concluir</SubmitButton>
            </form>
          ))}
        </section>
      ) : null}

      {chores.length + dates.length > 0 ? (
        <section className="flex flex-col gap-2 text-meta">
          <h2>Casa</h2>
          {chores.map((c) => (
            <Link key={c.chore_id} href="/lar" className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{c.title}</span>
              <span className={`shrink-0 ${c.status === "late" ? "text-danger" : "text-muted"}`}>{choreState(c.days_until)}</span>
            </Link>
          ))}
          {dates.map((d) => (
            <Link key={d.date_id} href="/lar?ver=datas" className="flex justify-between gap-3">
              <span className="min-w-0 break-words">
                {d.title} · {dateText(d)}
              </span>
              <span className="shrink-0 text-muted">{daysLeft(d.days_until)}</span>
            </Link>
          ))}
        </section>
      ) : null}

      {conversationId ? (
        <section className="flex flex-col gap-3">
          <h2>Conversa</h2>
          <Conversation session={session} conversationId={conversationId} />
        </section>
      ) : null}
    </Page>
  );
}
