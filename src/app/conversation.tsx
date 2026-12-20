import Link from "next/link";
import type { Session } from "@/lib/session";
import type { MessageData } from "@/lib/ai/agent";
import { formatDate, formatDateTime } from "@/lib/time";
import { confirmProposal, dismissProposal, undoEntry, undoReminder } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { ScrollToLatest } from "./scroll-to-latest";

type Message = { id: string; role: string; content: string; data: MessageData };

const chip = "flex items-center justify-between gap-3 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm";
const undoBtn = "shrink-0 text-neutral-700 underline";

/** The current conversation, with a chip for every saved entry and created reminder, and the answer's sources. */
export async function Conversation({ session, conversationId }: { session: Session; conversationId: string }) {
  const db = session.supabase;
  const { data } = await db
    .from("messages")
    .select("id, role, content, data")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at")
    .limit(100);
  const messages = (data ?? []) as Message[];

  const all = (key: keyof MessageData) => [
    ...new Set(messages.flatMap((m) => (Array.isArray(m.data?.[key]) ? (m.data[key] as string[]) : []))),
  ];
  const entryIds = [...new Set([...all("entries"), ...all("sources")])];
  const proposalIds = all("proposals");

  const [entries, proposals] = await Promise.all([
    entryIds.length ? db.from("entries").select("id, summary, occurred_at").in("id", entryIds) : { data: [] },
    proposalIds.length
      ? db.from("pending_actions").select("id, payload, status, result").in("id", proposalIds)
      : { data: [] },
  ]);
  const reminderIds = [
    ...all("reminders"),
    ...(proposals.data ?? []).map((p) => (p.result as { reminder_id?: string } | null)?.reminder_id).filter(Boolean),
  ] as string[];
  const reminders = reminderIds.length
    ? await db.from("reminders").select("id, title, due_at").in("id", reminderIds)
    : { data: [] };

  const entryById = new Map((entries.data ?? []).map((e) => [e.id as string, e]));
  const reminderById = new Map((reminders.data ?? []).map((r) => [r.id as string, r]));
  const proposalById = new Map((proposals.data ?? []).map((p) => [p.id as string, p]));
  const tz = session.timezone;

  const reminderChip = (id: string) => {
    const r = reminderById.get(id);
    return r ? (
      <form key={id} action={undoReminder} className={chip}>
        <input type="hidden" name="id" value={id} />
        <span>
          Lembrete: {r.title} · {formatDateTime(r.due_at, tz)}
        </span>
        <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
      </form>
    ) : (
      <p key={id} className={`${chip} text-neutral-500`}>
        Lembrete desfeito.
      </p>
    );
  };

  return (
    <ol className="flex flex-col gap-3">
      {messages.map((m) =>
        m.role === "user" ? (
          <li key={m.id} className="ml-8 self-end whitespace-pre-wrap rounded-lg bg-neutral-900 px-3 py-2 text-white">
            {m.content}
          </li>
        ) : (
          <li key={m.id} className="mr-8 flex flex-col gap-2">
            <p className="whitespace-pre-wrap">{m.content}</p>

            {(m.data?.entries ?? []).map((id) => {
              const e = entryById.get(id);
              return e ? (
                <form key={id} action={undoEntry} className={chip}>
                  <input type="hidden" name="id" value={id} />
                  <Link href={`/registros?id=${id}`} className="min-w-0">
                    Salvo: {e.summary ?? "registro"} · {formatDate(e.occurred_at, tz)}
                  </Link>
                  <SubmitButton className={undoBtn}>Desfazer</SubmitButton>
                </form>
              ) : (
                <p key={id} className={`${chip} text-neutral-500`}>
                  Registro desfeito.
                </p>
              );
            })}

            {(m.data?.reminders ?? []).map(reminderChip)}

            {(m.data?.proposals ?? []).map((id) => {
              const p = proposalById.get(id);
              if (!p) return null;
              const payload = p.payload as { title: string; due_at: string };
              const created = (p.result as { reminder_id?: string } | null)?.reminder_id;
              if (p.status === "confirmed" && created) return reminderChip(created);
              if (p.status !== "proposed") {
                return (
                  <p key={id} className={`${chip} text-neutral-500`}>
                    Sugestão dispensada: {payload.title}
                  </p>
                );
              }
              return (
                <div key={id} className="flex flex-col gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
                  <p>
                    Criar lembrete? <strong>{payload.title}</strong> · {formatDateTime(payload.due_at, tz)}
                  </p>
                  <div className="flex gap-2">
                    <form action={confirmProposal}>
                      <input type="hidden" name="id" value={id} />
                      <SubmitButton className="rounded-md bg-neutral-900 px-3 py-1 text-white">Criar</SubmitButton>
                    </form>
                    <form action={dismissProposal}>
                      <input type="hidden" name="id" value={id} />
                      <SubmitButton className="rounded-md border border-neutral-300 px-3 py-1">Dispensar</SubmitButton>
                    </form>
                  </div>
                </div>
              );
            })}

            {(m.data?.sources ?? []).length > 0 ? (
              <div className="flex flex-col gap-1 text-sm">
                <span className="text-neutral-500">Fontes</span>
                {(m.data.sources ?? []).map((id) => {
                  const e = entryById.get(id);
                  return e ? (
                    <Link key={id} href={`/registros?id=${id}`} className="text-blue-700 underline">
                      {formatDate(e.occurred_at, tz)} · {e.summary ?? "registro"}
                    </Link>
                  ) : null;
                })}
              </div>
            ) : null}
          </li>
        ),
      )}
      {/* Renders nothing; scrolls the page to the latest message. */}
      <ScrollToLatest count={messages.length} />
    </ol>
  );
}
