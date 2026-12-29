"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Block, DayMonth, Empty, Lateness, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { formOf } from "@/components/delete-form";
import { Fold } from "@/components/fold";
import { leavePane } from "@/components/pane";
import { usePaneList } from "@/components/pane-list";
import { PutOff } from "@/components/put-off";
import { useRowAction } from "@/components/row-action";
import { Opener } from "@/components/sheet";
import { StillRow } from "@/components/still-row";
import { Tick } from "@/components/tick";
import { type DueChore, type Theirs, stillWords, turnFor } from "@/lib/chores";
import { type Chore, type ChoreTurn, type HouseMember, dayText, everyText } from "@/lib/house";
import { lateTone, lateWords } from "@/lib/late";
import { markDone, undoDone } from "./actions";
import { choreEdit } from "./chore-fields";
import { RegisterDone, type Registered } from "./chore-form";
import { NewChore } from "./new-chore";

/** What every line of a chore needs besides the chore. `today`: the day of the house. */
export type House = { members: HouseMember[]; owners: Map<string, string | null>; turns: Map<string, ChoreTurn>; userId: string; today: string };

const WORDS = { previous: "Tarefa anterior", next: "Próxima tarefa", left: "A tarefa saiu desta lista." };

/**
 * The lines of one column of "Tarefas", each opened by its title: beside them where there is room, and the arrows of the
 * panel go through this column alone. The form that registers a chore is in what it opens, and the line is what is told.
 */
function useChores(rows: Chore[], folded: Chore[], house: House) {
  const { members, owners, userId, today } = house;
  /** What each line does when its chore is registered in what it opened. */
  const [lines] = useState(() => new Map<string, (sent: Registered) => void>());
  const lineOf = useMemo(
    () => (c: Chore) => ({
      id: c.chore_id,
      edit: {
        ...choreEdit(c, members, owners.get(c.chore_id)),
        title: c.title,
        about: (
          <>
            {c.is_active ? <RegisterDone members={members} userId={userId} today={today} send={(sent) => lines.get(c.chore_id)?.(sent)} /> : null}
            <h3>Editar</h3>
          </>
        ),
      },
    }),
    [members, owners, userId, today, lines],
  );
  const list = usePaneList({ rows: useMemo(() => rows.map(lineOf), [rows, lineOf]), folded: useMemo(() => folded.map(lineOf), [folded, lineOf]), words: WORDS, quiet: true });
  return { list, lines, lineOf };
}
type List = ReturnType<typeof useChores>;

function ChoreRow({ c, of: { list, lines, lineOf }, plain = false, children, ...row }: { c: Chore; of: List; /** Its line has a control at its end, and no chevron. */ plain?: boolean; children?: React.ReactNode } & Pick<React.ComponentProps<typeof Row>, "lead" | "meta" | "control">) {
  const own = useRef<HTMLSpanElement>(null);
  const sent = useRef<Registered>({ by: "", on: "" });
  const { press, problem } = useRowAction(own, {
    id: c.chore_id,
    said: "Tarefa registrada.",
    struck: true,
    run: async () => {
      const done = await markDone(null, formOf({ id: c.chore_id, ...sent.current }));
      if ("error" in done) return done;
      list.did(c.chore_id, { text: "" });
      return { undo: () => undoDone(null, formOf({ id: done.completion })) };
    },
  });
  const register = useEffectEvent((what: Registered) => {
    sent.current = what;
    press();
  });
  useEffect(() => {
    lines.set(c.chore_id, (what) => register(what));
    return () => void lines.delete(c.chore_id);
  }, [lines, c.chore_id]);
  return (
    <Row
      {...row}
      row={c.chore_id}
      open={list.id === c.chore_id}
      quiet={!c.is_active}
      alike={plain ? "whole" : false}
      title={
        <span ref={own} className="font-semibold">
          {c.title}
        </span>
      }
      edit={{ ...lineOf(c).edit, look: "line", ...list.opens(c.chore_id) }}
    >
      {children}
      {problem}
    </Row>
  );
}

/** What is late or of today: "Sua vez", then what is with the other, and at the end how many stand still. */
export function DueChores({ yours, theirs, still, house }: { yours: DueChore[]; theirs: Theirs[]; still: number; house: House }) {
  const rows = useMemo(() => [...yours, ...theirs.flatMap((t) => t.chores)], [yours, theirs]);
  const of = useChores(rows, NONE, house);
  const { box, walk, pane } = of.list;
  const row = (c: DueChore, meta: React.ReactNode) => (
    <ChoreRow
      key={c.chore_id}
      c={c}
      of={of}
      plain
      lead={<Tick kind="chore" id={c.chore_id} title={c.title} />}
      control={<PutOff kind="chore" id={c.chore_id} title={c.title} today={house.today} />}
      meta={
        <>
          <Lateness tone={lateTone(c.late)}>{lateWords(c.late)}</Lateness>
          {meta}
        </>
      }
    />
  );
  return (
    <>
      <Opener phone dock="main" label="Nova tarefa">
        <NewChore members={house.members} />
      </Opener>
      <div ref={box} className="flex min-w-0 flex-col gap-section" {...walk}>
        <Block title="Sua vez" count={yours.length || null}>
          {yours.length === 0 ? <Empty>{theirs.length === 0 ? "Nada para agora." : "Nada na sua vez."}</Empty> : null}
          <Rows close="two">{yours.map((c) => row(c, house.turns.has(c.chore_id) ? null : " · sem vez definida"))}</Rows>
          {theirs.length === 0 && still > 0 ? <StillRow words={stillWords(still)} /> : null}
        </Block>
        {theirs.map((t, i) => (
          <Block key={t.id} title={`Com ${t.name}`} count={t.chores.length}>
            <Rows close="two">{t.chores.map((c) => row(c, null))}</Rows>
            {i === theirs.length - 1 && still > 0 ? <StillRow words={stillWords(still)} /> : null}
          </Block>
        ))}
        {pane}
      </div>
    </>
  );
}
const NONE: never[] = [];

/** "Próximos 7 dias", and under it every other chore, closed to begin with. `all`: the inactive ones too; `other`: the address with them, or without. */
export function ChoresAhead({ days, soon, later, inactive, active, all, other, house }: { days: number; soon: Chore[]; later: Chore[]; inactive: Chore[]; active: number; all: boolean; other: string; house: House }) {
  const [unfolded, setUnfolded] = useState(all);
  const rest = useMemo(() => [...later, ...inactive], [later, inactive]);
  const of = useChores(useMemo(() => (unfolded ? [...soon, ...rest] : soon), [unfolded, soon, rest]), rest, house);
  const { box, walk, id, pane } = of.list;
  const said = (c: Chore) => turnFor(house.turns.get(c.chore_id), house.userId);
  return (
    <div ref={box} className="min-w-0" {...walk}>
      <Block title={`Próximos ${days} dias`}>
        {soon.length === 0 ? <Empty>Nada nos próximos {days} dias.</Empty> : null}
        <Rows close="two">
          {soon.map((c) => (
            <ChoreRow key={c.chore_id} c={c} of={of} lead={<DayMonth date={c.next_due_on} />} meta={said(c)} />
          ))}
        </Rows>
        <Fold
          label={active === 1 ? "Ver a única tarefa" : `Todas as ${active} tarefas`}
          less="Esconder as outras tarefas"
          open={all}
          list
          turned={(open) => {
            setUnfolded(open);
            if (!open && rest.some((c) => c.chore_id === id)) leavePane(() => {});
          }}
        >
          {rest.length === 0 ? <Empty>Nenhuma outra tarefa ativa.</Empty> : null}
          <Rows close="two">
            {later.map((c) => (
              <ChoreRow key={c.chore_id} c={c} of={of} lead={<Tick kind="chore" id={c.chore_id} title={c.title} />} meta={[dayText(c.next_due_on), everyText(c.every_days), said(c)].filter(Boolean).join(" · ")} />
            ))}
            {inactive.map((c) => (
              <ChoreRow key={c.chore_id} c={c} of={of} meta={`inativa · ${everyText(c.every_days)}`} />
            ))}
          </Rows>
          <Link href={other} scroll={false} className={button.tonal}>
            {all ? "Só as ativas" : "Ver inativas"}
          </Link>
        </Fold>
      </Block>
      {pane}
    </div>
  );
}
