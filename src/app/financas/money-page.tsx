import { Page, PageHead } from "@/components/page";
import { Launcher } from "./launcher";
import { MoneyTabs } from "../views";
import { IMPORT, LAUNCH, MoneyWays } from "./money-ways";

/** What the four tabs of Finanças have in common: the head, the tabs, and "Importar fatura" and "Lançar". `choosing`: the selection has a bar of its own at the foot of a phone. */
export function MoneyPage({ choosing = false, children }: { choosing?: boolean; children: React.ReactNode }) {
  return (
    <Page act={choosing ? undefined : LAUNCH}>
      <PageHead title="Finanças" root more={[IMPORT]}>
        <MoneyWays />
      </PageHead>
      <MoneyTabs />
      {children}
      <Launcher />
    </Page>
  );
}
