import { requireSession } from "@/lib/session";
import { currentConversation } from "@/lib/ai/agent";
import { addDays, formatDateTime, startOfDay, todayLocal } from "@/lib/time";
import { Nav } from "@/components/nav";
import { SubmitButton } from "@/components/submit-button";
import { Composer } from "./composer";
import { Conversation } from "./conversation";
import { completeReminder } from "./actions";

// The agent may call the model several times for one message.
export const maxDuration = 60;

export default async function TodayPage() {
  const session = await requireSession();
  const tomorrow = startOfDay(addDays(todayLocal(session.timezone), 1), session.timezone);
  const now = new Date().getTime();

  const [conversationId, { data: due }] = await Promise.all([
    currentConversation(session, false),
    session.supabase
      .from("reminders")
      .select("id, title, due_at")
      .is("done_at", null)
      .lt("due_at", tomorrow.toISOString())
      .order("due_at")
      .limit(20),
  ]);

  return (
    // Bottom padding keeps the latest message clear of the fixed composer.
    <main className="mx-auto flex max-w-md flex-col gap-6 px-4 pt-6 pb-40">
      <Nav />
      <header>
        <p className="text-sm text-neutral-500">Hoje</p>
        <h1 className="text-2xl font-semibold">Olá, {session.displayName}</h1>
      </header>

      {due && due.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Lembretes para hoje</h2>
          {due.map((r) => (
            <form key={r.id} action={completeReminder} className="flex items-center justify-between gap-3 text-sm">
              <input type="hidden" name="id" value={r.id} />
              <span>
                {r.title}
                <span className={Date.parse(r.due_at) < now ? "text-red-700" : "text-neutral-500"}>
                  {" "}
                  · {formatDateTime(r.due_at, session.timezone)}
                </span>
              </span>
              <SubmitButton className="shrink-0 rounded-md border border-neutral-300 px-3 py-1">Concluir</SubmitButton>
            </form>
          ))}
        </section>
      ) : null}

      {conversationId ? <Conversation session={session} conversationId={conversationId} /> : null}

      <Composer />
    </main>
  );
}
