import type { Metadata } from "next";
import { rows } from "@/lib/house";
import { REMINDER, type Reminder, openReminders } from "@/lib/pending";
import { placeOf } from "@/lib/reminder-days";
import { isMember, requireSession } from "@/lib/session";
import { EXAMPLE } from "@/lib/talk";
import { formatDateTime, todayLocal } from "@/lib/time";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows, WaysBack } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { OpenTalk } from "@/components/shell";
import { Opener } from "@/components/sheet";
import { SubmitButton } from "@/components/submit-button";
import { reopenReminder } from "./actions";
import { NewReminder } from "./new-reminder";
import { ReminderLists } from "./reminder-lists";
import { removeReminder } from "./remove";

export const metadata: Metadata = { title: "Lembretes · My Brain" };

export default async function RemindersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const [all, done, member, asked] = await Promise.all([
    openReminders(db),
    rows<Reminder>(db.from("reminders").select(REMINDER).not("done_at", "is", null).order("done_at", { ascending: false }).limit(30), "done reminders"),
    isMember(),
    searchParams,
  ]);
  const now = new Date().getTime();
  const placed = all.map((r) => ({ ...r, place: placeOf(r.due_at, tz, now) }));
  const open = placed.filter((r) => r.place.group !== "old");
  const old = placed.length - open.length;
  const form = <NewReminder tz={tz} />;

  return (
    <Page>
      <PageHead title="Lembretes" back={<BackLink phone href="/mais">Conta</BackLink>} />

      {done.length > 0 ? (
        <Opener menu fields dock="more" label="Ver concluídos" title="Concluídos" open={asked.concluidos !== undefined}>
          <Rows>
            {done.map((r) => (
              <Row
                key={r.id}
                id={`lembrete-${r.id}`}
                done
                title={r.title}
                meta={formatDateTime(r.due_at, tz)}
                foot={
                  <WaysBack>
                    <NoticeForm action={reopenReminder} submit={<SubmitButton kind="tonal">Reabrir</SubmitButton>}>
                      <input type="hidden" name="id" value={r.id} />
                    </NoticeForm>
                    <DeleteForm action={removeReminder} id={r.id} />
                  </WaysBack>
                }
              />
            ))}
          </Rows>
        </Opener>
      ) : null}

      {open.length === 0 ? (
        <Block>
          <Empty
            title={old > 0 ? "Fora os antigos, nenhum lembrete em aberto." : "Nenhum lembrete em aberto."}
            opens={member ? { label: "Novo lembrete", form, look: "button" } : undefined}
            action={
              <OpenTalk to="write" text={EXAMPLE} className={button.primary}>
                <ButtonIcon name="plus" />
                Pedir um lembrete
              </OpenTalk>
            }
          >
            Crie um aqui ou peça na conversa, do seu jeito, por exemplo: “{EXAMPLE}”.
          </Empty>
        </Block>
      ) : member ? (
        <Opener phone dock="main" label="Novo lembrete">
          {form}
        </Opener>
      ) : null}

      {open.length > 0 || old > 0 ? <ReminderLists reminders={open} old={old} today={todayLocal(tz)} tz={tz} /> : null}
    </Page>
  );
}
