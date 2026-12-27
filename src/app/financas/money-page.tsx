import { Page, PageHead } from "@/components/page";
import { Launcher } from "./launcher";
import { MoneyTabs, ToSummary } from "../views";
import { IMPORT, LAUNCH } from "./money-ways";

/** What the three tabs of Finanças have in common, and the page `inner` that one of them leads to, which has the way back in their place: the head, and "Importar fatura" and "Lançar". `period`: its control, for the bar of a computer. `passed`: what the top bar of a phone says once the head has gone up, on the tab that keeps nothing else there but the day of its list. `choosing`: the selection has a bar of its own at the foot of a phone. */
export function MoneyPage({ choosing = false, inner, passed, period, children }: { choosing?: boolean; inner?: string; passed?: string; period?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Page act={{ ...LAUNCH, desk: choosing }}>
      <PageHead title={inner ?? "Finanças"} back={inner ? <ToSummary /> : null} root={!inner} passed={passed} more={[IMPORT]} period={period} />
      {inner ? null : <MoneyTabs loose={passed !== undefined} />}
      {children}
      <Launcher />
    </Page>
  );
}
