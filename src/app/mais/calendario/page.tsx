import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { Empty } from "@/components/block";
import { Page, PageHead } from "@/components/page";
import { madeWords, readWords } from "@/lib/calendar";
import { memberName, requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { CalendarLink } from "./calendar-link";

export const metadata: Metadata = { title: "Calendário · My Brain" };

/** The secret link by which a calendar reads what has a day here: each member makes, replaces and deletes their own. */
export default async function CalendarPage() {
  const { supabase: db, userId, timezone } = await requireSession();
  const member = (await memberName()) !== null;
  return (
    <Page>
      <PageHead title="Calendário" back={<BackLink href="/mais">Conta e mais</BackLink>} />
      {member ? <CalendarLink link={await linkOf()} /> : <Empty>Esta conta não é de um membro da casa, então não tem um calendário.</Empty>}
    </Page>
  );

  /** What is known of their link, in words: never the link itself, which nobody keeps. */
  async function linkOf() {
    const { data, error } = await db.from("calendar_links").select("created_at, last_read_at").eq("member_id", userId).maybeSingle();
    if (error) throw new Error(`calendar_links failed: ${error.message}`);
    return data && { read: readWords(data.last_read_at, todayLocal(timezone), timezone), made: madeWords(data.created_at, timezone) };
  }
}
