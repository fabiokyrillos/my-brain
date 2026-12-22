import Link from "next/link";
import type { Session } from "@/lib/session";
import type { MessageData } from "@/lib/ai/agent";
import { formatDate, formatDateTime } from "@/lib/time";
import { fold, formatMoney, methodLabel, monthLabel, shortDate } from "@/lib/finance";
import { HOUSE_KEYS, type HouseIds, houseLabels, readList } from "@/lib/house";
import { usChips } from "@/lib/us";
import { confirmProposal, dismissProposal, restoreItem, undoEntry, undoHouseChip, undoPlan, undoReminder, undoTransaction, undoUsChip } from "./actions";
import { button } from "@/components/button";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";

type Message = { id: string; role: string; content: string; data: MessageData };

/** What the assistant did, in one line, with "Desfazer". `fields`: what the action needs to find it. */
function Chip({ action, fields, href, children }: { action: React.ComponentProps<typeof NoticeForm>["action"]; fields: Record<string, string | number>; href?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-white py-1 pr-3 pl-4 text-meta">
      <NoticeForm action={action} className="flex flex-wrap items-center justify-between gap-x-3" submit={<SubmitButton kind="text">Desfazer</SubmitButton>}>
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {href ? (
          <Link href={href} className="min-w-0 flex-1 basis-40 py-1.5 underline decoration-line underline-offset-4">
            {children}
          </Link>
        ) : (
          <span className="min-w-0 flex-1 basis-40 py-1.5">{children}</span>
        )}
      </NoticeForm>
    </div>
  );
}

/** What is left of it once it was undone. */
const Undone = ({ children }: { children: React.ReactNode }) => <p className="rounded-card border border-line bg-white px-4 py-2.5 text-meta text-muted">{children}</p>;

const HOUSE_UNDONE = {
  completions: "Registro da tarefa desfeito.",
  chores: "Tarefa desfeita.",
  items: "Item desfeito.",
  bought: "Compra desfeita.",
  dates: "Data desfeita.",
};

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

  const transactionIds = all("transactions");
  const planIds = all("plans");

  const readReminders = async (ids: string[]) => (ids.length ? ((await db.from("reminders").select("id, title, due_at").in("id", ids)).data ?? []) : []);

  const [reminders, house, usChip, list, entries, proposals, transactions, plans] = await Promise.all([
    readReminders(all("reminders")),
    houseLabels(db, Object.fromEntries(HOUSE_KEYS.map((k) => [k, all(k)])) as HouseIds),
    usChips(db, messages.flatMap((m) => m.data?.us ?? [])),
    messages.some((m) => m.data?.removed?.length) ? readList(db) : [],
    entryIds.length ? db.from("entries").select("id, summary, occurred_at").in("id", entryIds) : { data: [] },
    proposalIds.length
      ? db.from("pending_actions").select("id, payload, status, result").in("id", proposalIds)
      : { data: [] },
    transactionIds.length
      ? db.from("transactions").select("id, description, amount, occurred_on, payment_method, categories(name)").in("id", transactionIds)
      : { data: [] },
    planIds.length
      ? db.from("installment_plans").select("id, description, installments, transactions(amount, occurred_on, installment_number)").in("id", planIds)
      : { data: [] },
  ]);
  // The reminders that came from a proposal: only the proposal says which.
  const proposed = await readReminders((proposals.data ?? []).flatMap((p) => (p.result as { reminder_id?: string } | null)?.reminder_id ?? []));

  const entryById = new Map((entries.data ?? []).map((e) => [e.id as string, e]));
  const reminderById = new Map([...reminders, ...proposed].map((r) => [r.id as string, r]));
  const proposalById = new Map((proposals.data ?? []).map((p) => [p.id as string, p]));
  type Tx = { id: string; description: string; amount: number; occurred_on: string; payment_method: string | null; categories: { name: string } | null };
  type Plan = { id: string; description: string; installments: number; transactions: { amount: number; occurred_on: string; installment_number: number }[] };
  const transactionById = new Map(((transactions.data ?? []) as unknown as Tx[]).map((t) => [t.id, t]));
  const planById = new Map(((plans.data ?? []) as unknown as Plan[]).map((p) => [p.id, p]));
  const tz = session.timezone;

  const reminderChip = (id: string) => {
    const r = reminderById.get(id);
    return r ? (
      <Chip key={id} action={undoReminder} fields={{ id }}>
        Lembrete: {r.title} · {formatDateTime(r.due_at, tz)}
      </Chip>
    ) : (
      <Undone key={id}>Lembrete desfeito.</Undone>
    );
  };

  return (
    <ol className="flex flex-col gap-3 wrap-anywhere">
      {messages.map((m) =>
        m.role === "user" ? (
          <li key={m.id} data-sent className="ml-8 scroll-mt-4 self-end rounded-card bg-ink px-4 py-2.5 whitespace-pre-wrap text-white">
            {m.content}
          </li>
        ) : (
          <li key={m.id} className="mr-8 flex flex-col gap-2">
            <p className="whitespace-pre-wrap">{m.content}</p>

            {(m.data?.entries ?? []).map((id) => {
              const e = entryById.get(id);
              return e ? (
                <Chip key={id} action={undoEntry} fields={{ id }} href={`/registros?id=${id}`}>
                  Salvo: {e.summary ?? "registro"} · {formatDate(e.occurred_at, tz)}
                </Chip>
              ) : (
                <Undone key={id}>Registro desfeito.</Undone>
              );
            })}

            {(m.data?.reminders ?? []).map(reminderChip)}

            {(m.data?.transactions ?? []).map((id) => {
              const t = transactionById.get(id);
              return t ? (
                <Chip key={id} action={undoTransaction} fields={{ id }}>
                  Lançado: {t.description} · {formatMoney(Number(t.amount))} · {t.categories?.name ?? "—"}
                  {t.payment_method ? ` · ${methodLabel(t.payment_method)}` : ""} · {shortDate(t.occurred_on)}
                </Chip>
              ) : (
                <Undone key={id}>Lançamento desfeito.</Undone>
              );
            })}

            {(m.data?.plans ?? []).map((id) => {
              const p = planById.get(id);
              const rows = [...(p?.transactions ?? [])].sort((a, b) => a.installment_number - b.installment_number);
              return p && rows.length > 0 ? (
                <Chip key={id} action={undoPlan} fields={{ id }}>
                  Parcelado: {p.description} · {rows.length}× {formatMoney(Number(rows[rows.length - 1].amount))} · até{" "}
                  {monthLabel(rows[rows.length - 1].occurred_on.slice(0, 7))}
                </Chip>
              ) : (
                <Undone key={id}>Parcelamento desfeito.</Undone>
              );
            })}

            {HOUSE_KEYS.flatMap((key) =>
              (m.data?.[key] ?? []).map((id) => {
                const label = house[key].get(id);
                return label ? (
                  <Chip key={`${key}-${id}`} action={undoHouseChip} fields={{ key, id }}>
                    {label}
                  </Chip>
                ) : (
                  <Undone key={`${key}-${id}`}>{HOUSE_UNDONE[key]}</Undone>
                );
              }),
            )}

            {(m.data?.us ?? []).map((done, at) => {
              const c = usChip(done);
              return "undone" in c ? (
                <Undone key={`us-${at}`}>{c.undone}</Undone>
              ) : (
                <Chip key={`us-${at}`} action={undoUsChip} fields={{ id: m.id, at }} href={c.href}>
                  {c.text}
                </Chip>
              );
            })}

            {(m.data?.removed ?? []).map((item) =>
              list.some((i) => fold(i.name) === fold(item.name)) ? (
                <Undone key={item.name}>De volta à lista: {item.name}</Undone>
              ) : (
                <Chip key={item.name} action={restoreItem} fields={{ name: item.name, quantity: item.quantity ?? "" }}>
                  Tirado da lista: {item.name}
                </Chip>
              ),
            )}

            {(m.data?.proposals ?? []).map((id) => {
              const p = proposalById.get(id);
              if (!p) return null;
              const payload = p.payload as { title: string; due_at: string };
              const created = (p.result as { reminder_id?: string } | null)?.reminder_id;
              if (p.status === "confirmed" && created) return reminderChip(created);
              if (p.status !== "proposed") {
                return (
                  <Undone key={id}>Sugestão dispensada: {payload.title}</Undone>
                );
              }
              return (
                <div key={id} className="flex flex-col gap-3 rounded-card border-2 border-ink bg-white p-4">
                  <p>
                    Criar lembrete? <strong className="font-bold">{payload.title}</strong> · {formatDateTime(payload.due_at, tz)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <NoticeForm action={confirmProposal} submit={<SubmitButton>Criar</SubmitButton>}>
                      <input type="hidden" name="id" value={id} />
                    </NoticeForm>
                    <NoticeForm action={dismissProposal} submit={<SubmitButton>Dispensar</SubmitButton>}>
                      <input type="hidden" name="id" value={id} />
                    </NoticeForm>
                  </div>
                </div>
              );
            })}

            {(m.data?.sources ?? []).length > 0 ? (
              <div className="flex flex-col text-meta">
                <span className="text-muted">Fontes</span>
                {(m.data.sources ?? []).map((id) => {
                  const e = entryById.get(id);
                  return e ? (
                    <Link key={id} href={`/registros?id=${id}`} className={`self-start ${button.text}`}>
                      {formatDate(e.occurred_at, tz)} · {e.summary ?? "registro"}
                    </Link>
                  ) : null;
                })}
              </div>
            ) : null}
          </li>
        ),
      )}
    </ol>
  );
}
