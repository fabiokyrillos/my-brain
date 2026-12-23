import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nearDay } from "@/lib/entries";
import { rows } from "@/lib/house";
import { localParts, todayLocal } from "@/lib/time";
import { AREAS, type Area, KINDS, type Kind } from "@/lib/vocab";
import { Block, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { IconTile } from "@/components/card";
import { KIND_ICONS } from "@/components/stand";

type Entry = { id: string; occurred_at: string; kind: Kind; area: Area | null; summary: string | null; raw_text: string };

/** The records that were saved last, whenever they happened, of those that the member can read. */
export const readLatest = (db: SupabaseClient) =>
  rows<Entry>(
    db.from("entries").select("id, occurred_at, kind, area, summary, raw_text").order("created_at", { ascending: false }).order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(2),
    "latest records",
  );

/** "Registros" on Hoje. Nothing without a record: the invitation is on its own page. */
export function Latest({ entries, timezone: tz }: { entries: Entry[]; timezone: string }) {
  if (entries.length === 0) return null;
  const today = todayLocal(tz);
  return (
    <Block title="Registros" action={<Link href="/registros" className={button.text}>Ver todos</Link>}>
      <Rows>
        {entries.map((e) => (
          <Row
            key={e.id}
            picture={<IconTile icon={KIND_ICONS[e.kind]} />}
            title={<span className="block truncate">{e.summary ?? e.raw_text.slice(0, 200)}</span>}
            meta={[nearDay(localParts(e.occurred_at, tz).date, today), KINDS[e.kind], e.area && AREAS[e.area]].filter(Boolean).join(" · ")}
            href={`/registros?id=${e.id}`}
          />
        ))}
      </Rows>
    </Block>
  );
}
