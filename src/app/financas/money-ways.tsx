import type { Act } from "@/components/acts";

/** "Lançar", the main action of Finanças, and one of its tools (`tools.tsx`), which the form of a launch and "Compromissos" lead to by themselves. */
export const LAUNCH = { label: "Lançar", href: "/financas/novo" } satisfies Act;
export const IMPORT = { label: "Importar fatura", href: "/financas/importar" } satisfies Act;
