"use client";

import { useEffect, useState } from "react";
import { Row, Rows } from "@/components/block";
import { Icon } from "@/components/icons";
import { Unread } from "@/components/unread";
import { monthLabel } from "@/lib/finance";
import { TIDY } from "@/lib/tidy";
import { longDay } from "@/lib/time";
import { tidyWords } from "../mais/arrumar/actions";
import { CompleteUntil } from "./complete-until";
import { IMPORT } from "./money-ways";

/** "Ferramentas" of Finanças, in the "⋯" of a phone and behind a button of a computer: what is done now and then to all of the transactions. `complete`: until when the records are; not there while the page is on its way. */
export function ToolRows({ member = false, complete }: { member?: boolean; complete?: { until: string | null; today: string; invoice: string | null } }) {
  const { until = null, today = "", invoice = null } = complete ?? {};
  return (
    <Rows label="Ferramentas">
      <Row href={IMPORT.href} lead={<Icon name="file" />} title={IMPORT.label} meta={invoice ? `Última: vence em ${longDay(invoice, today.slice(0, 4))}` : null} />
      {member ? <Row href={TIDY} lead={<Icon name="check" />} title="Para arrumar" meta={<TidyCount />} /> : null}
      <Row href="/mais/subcategorias" lead={<Icon name="list" />} title="Subcategorias" />
      {!complete ? null : until === null ? (
        <Row title={<Unread>Não consegui ler até que mês os registros estão completos.</Unread>} />
      ) : (
        <Row
          leads
          lead={<Icon name="calendar" />}
          title={
            <CompleteUntil look="line" until={until} today={today} invoice={invoice}>
              Registros completos
            </CompleteUntil>
          }
          meta={`até ${monthLabel(until.slice(0, 7))}`}
        />
      )}
    </Rows>
  );
}

const BLANK = "\u00a0";
/** Asked for when it is on the screen, and not waited for: its line is there from the start, so that nothing moves. */
function TidyCount() {
  const [words, setWords] = useState(BLANK);
  useEffect(() => {
    let gone = false;
    const keep = (said: string | null) => {
      if (!gone) setWords(said ?? "não consegui contar");
    };
    tidyWords().then(keep, () => keep(null));
    return () => {
      gone = true;
    };
  }, []);
  return words;
}
