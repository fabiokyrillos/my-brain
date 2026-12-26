import type { Act } from "@/components/acts";

/** The two actions of Finanças: on a phone, the pill at the foot and the "⋯" of the top; on a computer, both at the top. */
export const LAUNCH = { label: "Lançar", href: "/financas/novo" } satisfies Act;
export const IMPORT = { label: "Importar fatura", href: "/financas/importar" } satisfies Act;
