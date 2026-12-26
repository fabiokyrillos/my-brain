import Link from "next/link";
import { ButtonIcon, button } from "@/components/button";

/** The two actions of the four tabs of Finanças. */
export const MoneyWays = () => (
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
