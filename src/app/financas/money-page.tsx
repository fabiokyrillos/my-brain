import { Page, PageHead } from "@/components/page";
import { waysAtFoot, waysInHead } from "@/components/ways";
import { Launcher } from "./launcher";
import { MoneyTabs } from "../views";
import { MoneyWays } from "./money-ways";

/** What the four tabs of Finanças have in common: the head, the tabs, and "Importar fatura" and "Lançar", at the foot of a phone. `choosing`: the selection has a bar of its own there. */
export function MoneyPage({ choosing = false, children }: { choosing?: boolean; children: React.ReactNode }) {
  return (
    <Page 
      strip={
        choosing ? undefined : (
          <div className={waysAtFoot}>
            <MoneyWays />
          </div>
        )
      }
    >
      <PageHead title="Finanças" root>
        <div className={waysInHead}>
          <MoneyWays />
        </div>
      </PageHead>
      <MoneyTabs />
      {children}
      <Launcher />
    </Page>
  );
}
