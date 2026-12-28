import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { moneyLine, readAccount, readVerdict } from "@/lib/account";
import { attentionCount, attentionRows, readAttention } from "@/lib/attention";

/** The line of money of Hoje, read as "Resumo" reads what it opens with. */

/** Kept on the device, and read by the server: what is hidden is not sent. */
export const HIDE_COOKIE = "valor-escondido";
export const amountHidden = async () => (await cookies()).get(HIDE_COOKIE)?.value === "1";

/** Whether anything was ever launched; when that cannot be read, the line itself says so. */
export async function anyMoney(db: SupabaseClient) {
  const { data, error } = await db.from("transactions").select("id").limit(1);
  return error !== null || data.length > 0;
}

/** Of a `YYYY-MM` month. The verdict may fail alone, and what asks for attention too (null), as in "Resumo". */
export async function readMoney(db: SupabaseClient, month: string) {
  const quietly = (error: unknown) => (console.error(error), null);
  const [account, verdict, attention] = await Promise.all([readAccount(db, month), readVerdict(db, month).catch(quietly), readAttention(db, month).catch(quietly)]);
  return { ...moneyLine(account, verdict, month), asks: attention && attentionCount(attentionRows(attention, account.missing)) };
}
