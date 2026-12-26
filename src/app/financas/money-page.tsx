import { Page, PageHead } from "@/components/page";
import { Launcher } from "./launcher";
import { MoneyTabs, ToSummary } from "../views";
import { IMPORT, LAUNCH, MoneyWays } from "./money-ways";

/** What the three tabs of Finanças have in common, and the page `inner` that one of them leads to, which has the way back in their place: the head, and "Importar fatura" and "Lançar". `choosing`: the selection has a bar of its own at the foot of a phone. */
export function MoneyPage({ choosing = false, inner, children }: { choosing?: boolean; inner?: string; children: React.ReactNode }) {
  return (
    <Page act={choosing ? undefined : LAUNCH}>
      <PageHead title={inner ?? "Finanças"} back={inner ? <ToSummary /> : null} root={!inner} more={[IMPORT]}>
        <MoneyWays />
      </PageHead>
      {inner ? null : <MoneyTabs />}
      {children}
      <Launcher />
    </Page>
  );
}
