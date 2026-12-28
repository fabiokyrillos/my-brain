import type { Edit } from "@/components/edit-dialog";
import { type Transaction, formatMoney, signedMoney } from "@/lib/finance";

/** One line of a list of transactions. `edit`: what a press of it opens; a line that is there to be chosen has none. `bank`: of its card, where it was read. */
export type Line = Transaction & { edit?: Edit & { name: string; look: "line" }; bank?: string | null };
/** For a list to choose from: which are chosen, and what a press does. */
export type Choice = { chosen: ReadonlySet<string>; toggle: (id: string) => void };

/** The bank of a card, in the room of a column: "Aurora" for "Banco Aurora", and any other as it is. */
export const bankOf = (t: Line) => t.bank?.replace(/^Banco (?=\p{Lu})/u, "") || null;
/** Who paid an income; an expense has nobody. */
export const payerOf = (t: Transaction) => (t.kind === "income" ? t.counterparty?.trim() || null : null);
export const amountOf = (t: Transaction) => (t.kind === "income" ? signedMoney(t.amount) : formatMoney(t.amount));
export const toneOf = (t: Transaction) => (t.kind === "income" ? "text-positive" : "");
