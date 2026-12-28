import Link from "next/link";
import { Badge } from "@/components/badge";
import { Block, Row } from "@/components/block";
import { button } from "@/components/button";
import { Icon, type IconName } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Unread } from "@/components/unread";
import type { Account } from "@/lib/account";
import { type AttentionRow, ATTENTION_ID, attentionCount } from "@/lib/attention";
import { counted } from "@/lib/text";
import { Missing } from "./account";
import { Some } from "./compromissos/some";

/** The rows that stand before the fold. */
const FIRST = 5;

/** What to put in order in the transactions has none: it is there every day. */
const ICONS: Record<Exclude<AttentionRow["kind"], "tidy">, IconName> = { statement_missing: "file", limit_over: "warning", recurring_not_launched: "calendar", recurring_up: "up", card_stale: "money" };

/**
 * "Pede atenção": what asks for something in the month, each a row that leads to where it is solved. The page waits for it
 * as for the panel, as it keeps no place; with nothing to say there is nothing of it. When its read fails (`read`) it says so in one
 * line, after the statement that the `account` of the month lacks, if any, which is never left untold.
 */
export async function AttentionBlock({ read, account, className }: { read: Promise<AttentionRow[]>; account: Promise<Account>; className: string }) {
  const rows = await read.catch((error) => (console.error(error), null));
  if (rows?.length === 0) return null;
  if (rows) {
    const n = attentionCount(rows);
    return (
      <div className={className}>
        <Block
          id={ATTENTION_ID}
          on="card"
          icon="warning"
          title="Pede atenção"
          count={
            <Badge look="count">
              <span aria-hidden>{n}</span>
              <span className="sr-only">{counted(n, "item", "itens")}</span>
            </Badge>
          }
        >
          <Some all={rows} first={FIRST} label={`Ver mais ${rows.length - FIRST}`}>
            {(row: AttentionRow) => <Asks key={row.key} row={row} />}
          </Some>
        </Block>
      </div>
    );
  }
  const lacks = await account.catch(() => null);
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {lacks ? <Missing account={lacks} /> : null}
      <Unread quiet>Não consegui ver o que pede atenção agora.</Unread>
    </div>
  );
}

function Asks({ row: { kind, said, under, href, launch } }: { row: AttentionRow }) {
  return (
    <Row
      lead={kind === "tidy" ? undefined : <Icon name={ICONS[kind]} className="text-warning" />}
      quiet={kind === "tidy"}
      title={<span className="fit-body/5.5">{said}</span>}
      meta={under ? <span className="fit-meta/5">{under}</span> : null}
      href={href}
    >
      {launch ? (
        // Over the link of the row, which leads elsewhere.
        <Link href={launch} className={`relative z-over my-1 self-start ${button.tonal}`}>
          Lançar
          <LinkPending />
        </Link>
      ) : null}
    </Row>
  );
}
