import Link from "next/link";
import { Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Surface } from "@/components/surface";
import { Unread } from "@/components/unread";
import type { Account } from "@/lib/account";
import { type AttentionRow, ATTENTION_ID, attentionCount } from "@/lib/attention";
import { counted } from "@/lib/text";
import { Missing } from "./account";

const line = "flex min-h-12 items-center gap-[12px] rounded-card py-1 pr-3 pl-3.5 font-semibold text-warning";
const TITLE = "Pede atenção";

/**
 * "Pede atenção": the first thing that asks for something in the month, in one line with no amount, and how many others there
 * are. Alone, it leads to where it is solved; else it opens all of them in its place, each with its way. The page waits for it
 * as for the panel, as it keeps no place; with nothing to say there is nothing of it. When its read fails (`read`) it says so in one
 * line, after the statement that the `account` of the month lacks, if any, which is never left untold.
 */
export async function AttentionLine({ read, account }: { read: Promise<AttentionRow[]>; account: Promise<Account> }) {
  const rows = await read.catch((error) => (console.error(error), null));
  if (rows?.length === 0) return null;
  if (rows) {
    const [first] = rows;
    const others = attentionCount(rows) - 1;
    const words = (
      <>
        <Icon name="warning" size={20} stroke={2.2} className="shrink-0" />
        <span className="sr-only">{TITLE}: </span>
        <span className="min-w-0 flex-1 fit-body/5.5 wrap-anywhere">{first.short}</span>
      </>
    );
    return (
      <Surface as="section" aria-label={TITLE} id={ATTENTION_ID} on="warning" room="" pressable={rows.length === 1} className="under-top">
        {rows.length === 1 ? (
          <Link href={first.href} className={`stretch ${line}`}>
            {words}
            <Icon name="right" size={18} className="shrink-0" />
            <LinkPending />
          </Link>
        ) : (
          <details className="group/asks">
            <summary className={`press list-none ${line} [&::-webkit-details-marker]:hidden`}>
              <span className="contents group-open/asks:hidden">
                {words}
                {others > 0 ? (
                  <span className="shrink-0 rounded-full bg-warning/10 px-[8px] py-0.5 fit-label/3.5">
                    <span aria-hidden>+{others}</span>
                    <span className="sr-only">e mais {counted(others, "item", "itens")}</span>
                  </span>
                ) : null}
              </span>
              <span className="hidden min-w-0 flex-1 group-open/asks:block">{TITLE}</span>
              <Icon name="down" size={18} className="shrink-0 transition-transform duration-fast group-open/asks:rotate-180" />
            </summary>
            <div className="px-3.5 pb-1">
              <Rows>
                {rows.map((row) => (
                  <Asks key={row.key} row={row} />
                ))}
              </Rows>
            </div>
          </details>
        )}
      </Surface>
    );
  }
  const lacks = await account.catch(() => null);
  return (
    <div className="flex flex-col gap-3">
      {lacks ? <Missing account={lacks} /> : null}
      <Unread quiet>Não consegui ver o que pede atenção agora.</Unread>
    </div>
  );
}

const Asks = ({ row: { kind, short, href, launch } }: { row: AttentionRow }) => (
  <Row
    quiet={kind === "tidy"}
    title={<span className="fit-body/5.5">{short}</span>}
    href={href}
    control={
      launch ? (
        <Link href={launch} aria-label={`Lançar: ${short}`} className={`relative ${button.tonal}`}>
          Lançar
          <LinkPending />
        </Link>
      ) : undefined
    }
  />
);
