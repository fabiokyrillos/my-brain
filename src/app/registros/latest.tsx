import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nearDay, entryTitle } from "@/lib/entries";
import { type Expiry, cardWords, expiriesOf } from "@/lib/expiries";
import { rows } from "@/lib/house";
import { localParts, todayLocal } from "@/lib/time";
import { AREAS, type Area, KINDS, type Kind } from "@/lib/vocab";
import { Block, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { IconTile } from "@/components/card";
import { KIND_ICONS } from "@/components/stand";

type Entry = { id: string; occurred_at: string; kind: Kind; area: Area | null; summary: string | null; raw_text: string; expires_on: string | null };
type Shown = Entry & { expiry?: Expiry };

/** The records that were saved last, whenever they happened, of those that the member can read. */
export async function readLatest(db: SupabaseClient): Promise<Shown[]> {
  const entries = await rows<Entry>(
    db.from("entries").select("id, occurred_at, kind, area, summary, raw_text, expires_on").order("created_at", { ascending: false }).order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(2),
    "latest records",
  );
  const expiries = await expiriesOf(db, entries);
  return entries.map((e) => ({ ...e, expiry: expiries.get(e.id) }));
}

/** "Registros" on Hoje. Nothing without a record: the invitation is on its own page. */
export function Latest({ entries, timezone: tz }: { entries: Shown[]; timezone: string }) {
  if (entries.length === 0) return null;
  const today = todayLocal(tz);
  return (
    <Block title="Registros" action={<Link href="/registros" className={button.tonal}>Ver todos</Link>}>
      <Rows>
        {entries.map((e) => (
          <Row
            key={e.id}
            picture={<IconTile icon={KIND_ICONS[e.kind]} />}
            title={<span className="block truncate">{entryTitle(e)}</span>}
            meta={[nearDay(localParts(e.occurred_at, tz).date, today), KINDS[e.kind], e.area && AREAS[e.area], e.expiry && cardWords(e.expiry)].filter(Boolean).join(" · ")}
            href={`/registros?id=${e.id}`}
          />
        ))}
      </Rows>
    </Block>
  );
}
