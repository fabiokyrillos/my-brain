import Link from "next/link";
import { ButtonIcon, button } from "@/components/button";
import { Page, PageHead } from "@/components/page";
import { Launcher } from "./launcher";
import { MoneyTabs } from "../views";

/** What the four tabs of Finanças have in common: the head, the tabs, and "Importar fatura" and "Lançar", at the foot of a phone. `choosing`: the selection has a bar of its own there. */
export function MoneyPage({ choosing = false, children }: { choosing?: boolean; children: React.ReactNode }) {
  const ways = (
    <>
      <Link href="/financas/importar" className={button.secondary}>
        Importar fatura
      </Link>
      <Link href="/financas/novo" className={button.primary}>
        <ButtonIcon name="plus" />
        Lançar
      </Link>
    </>
  );
  return (
    <Page strip={choosing ? undefined : <div className="flex flex-wrap gap-2 *:grow *:px-4">{ways}</div>}>
      <PageHead title="Finanças" root>
        <div className="flex flex-wrap gap-3 max-lg:hidden">{ways}</div>
      </PageHead>
      <MoneyTabs />
      {children}
      <Launcher />
    </Page>
  );
}
