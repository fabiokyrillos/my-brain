import { Page, PageHead } from "@/components/page";
import { lastInvoice, readCompleteUntil } from "@/lib/finance";
import { isMember, requireSession } from "@/lib/session";
import { todayLocal } from "@/lib/time";
import { Launcher } from "./launcher";
import { MoneyTabs, ToSummary } from "../views";
import { IMPORT, LAUNCH } from "./money-ways";
import { ToolRows } from "./tools";

/** What the three tabs of Finanças have in common, and the page `inner` that one of them leads to, which has the way back in their place: the head, "Ferramentas" ("Importar fatura" alone in the inner one) and "Lançar". `period`: its control, for the bar of a computer. `passed`: what the top bar of a phone says once the head has gone up, on the tab that keeps nothing else there but the day of its list. `choosing`: the selection has a bar of its own at the foot of a phone. */
export async function MoneyPage({ choosing = false, inner, passed, period, children }: { choosing?: boolean; inner?: string; passed?: string; period?: React.ReactNode; children: React.ReactNode }) {
  const { supabase: db, timezone } = await requireSession();
  // Each tab has read these two for its own marks.
  const [until, invoice, member] = inner ? [null, null, false] : await Promise.all([readCompleteUntil(db), lastInvoice(db).catch(() => null), isMember()]);
  const tools = inner ? IMPORT : { label: "Ferramentas", panel: <ToolRows member={member} complete={{ until, today: todayLocal(timezone), invoice }} /> };
  return (
    <Page act={{ ...LAUNCH, desk: choosing }}>
      <PageHead title={inner ?? "Finanças"} back={inner ? <ToSummary /> : null} root={!inner} passed={passed} more={[tools]} period={period} />
      {inner ? null : <MoneyTabs loose={passed !== undefined} />}
      {children}
      <Launcher />
    </Page>
  );
}
