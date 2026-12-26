import Link from "next/link";
import type { Act } from "@/components/acts";
import { ButtonIcon, button } from "@/components/button";

/** The two actions of the four tabs of Finanças: on a phone, the pill at the foot and the "⋯" of the top. */
export const LAUNCH = { label: "Lançar", href: "/financas/novo" } satisfies Act;
export const IMPORT = { label: "Importar fatura", href: "/financas/importar" } satisfies Act;

/** In the head, on a computer. */
export const MoneyWays = () => (
  <div className="flex flex-wrap gap-3 max-lg:hidden">
    <Link href="/financas/importar" className={button.secondary}>
      Importar fatura
    </Link>
    <Link href="/financas/novo" className={button.primary}>
      <ButtonIcon name="plus" />
      Lançar
    </Link>
  </div>
);
