import Link from "next/link";
import { Block, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { type Item, WORK, demandsOpen } from "@/lib/work";
import { OpenRow } from "./rows";

/** On Hoje, what of work is late or of today, and the way to all that is open; with neither, one line; and nothing when nothing is open. `items`: the first that are due. */
export function WorkToday({ items, today }: { items: Item[]; today: string }) {
  const open = items[0]?.found ?? 0;
  if (open === 0) return null;
  const now = items.filter((i) => i.due_on !== null && i.due_on <= today);
  return (
    <Block
      title="Trabalho"
      action={
        now.length > 0 && open > now.length ? (
          <Link href={WORK} className={`relative ${button.tonal}`}>
            Ver as {open} abertas
            <LinkPending />
          </Link>
        ) : null
      }
    >
      <Rows close="two">{now.length > 0 ? now.map((i) => <OpenRow key={i.id} item={i} today={today} one={false} />) : <Row lead={<Icon name="work" />} href={WORK} title={demandsOpen(open)} />}</Rows>
    </Block>
  );
}
