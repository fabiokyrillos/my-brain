"use client";

import Link from "next/link";
import { useRef } from "react";
import { Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { type DayShown, Days } from "@/components/days";
import { formOf } from "@/components/delete-form";
import type { Edit } from "@/components/edit-dialog";
import { LinkPending } from "@/components/link-pending";
import { Initial } from "@/components/people";
import { useRowAction } from "@/components/row-action";
import { ThingRow } from "@/components/thing-row";
import { Tick } from "@/components/tick";
import { type DayChore, turnFor } from "@/lib/chores";
import { type Chore, type ChoreTurn, type HouseMember, dayText, everyText } from "@/lib/house";
import { DEFAULT_TIMEZONE } from "@/lib/time";
import { type Day, dayNamed } from "@/lib/today";
import { markDone, undoDone } from "./actions";
import { choreEdit } from "./chore-fields";
import { RegisterDone, type Registered } from "./chore-form";

/** What every line of a chore needs besides the chore. `today`: the day of the house. */
export type House = { members: HouseMember[]; owners: Map<string, string | null>; turns: Map<string, ChoreTurn>; userId: string; today: string };

/** What the dialog of a chore has, with "Registrar como feita" over it: the line that it is opened from is what goes, and what says so. */
function useChore(c: Chore, { members, owners, userId, today }: House) {
  const own = useRef<HTMLSpanElement>(null);
  const sent = useRef<Registered>({ by: "", on: "" });
  const { press, problem } = useRowAction(own, {
    id: c.chore_id,
    said: "Tarefa registrada.",
    struck: true,
    run: async () => {
      const done = await markDone(null, formOf({ id: c.chore_id, ...sent.current }));
      return "error" in done ? done : { undo: () => undoDone(null, formOf({ id: done.completion })) };
    },
  });
  const send = (what: Registered) => {
    sent.current = what;
    press();
  };
  const edit: Edit = {
    ...choreEdit(c, members, owners.get(c.chore_id)),
    title: c.title,
    about: (
      <>
        {c.is_active ? <RegisterDone members={members} userId={userId} today={today} send={send} /> : null}
        <h3>Editar</h3>
      </>
    ),
  };
  return { own, edit, problem };
}

/** A chore of a day: whose turn it is is the letter at its end, and in full in what its name opens. */
function DayRow({ thing, house }: { thing: DayChore & { late: number }; house: House }) {
  const { chore: c } = thing;
  const { own, edit, problem } = useChore(c, house);
  const turn = house.turns.get(c.chore_id);
  const words = turnFor(turn, house.userId);
  return (
    <ThingRow
      thing={thing}
      edit={edit}
      today={house.today}
      repeats={false}
      note={[words, everyText(c.every_days)].filter(Boolean).join(" · ")}
      mark={turn ? <Initial name={turn.display_name} said={words} /> : null}
      foot={
        <>
          <span ref={own} />
          {problem}
        </>
      }
    />
  );
}

/** The seven days of the house, as those of Hoje: one list for the two, a day at a time. */
export function ChoreDays({ days, house }: { days: Day<DayChore>[]; house: House }) {
  const shown = days.map(
    ({ date, things }, i): DayShown => ({
      date,
      ...dayNamed(date, house.today, things.length, ["tarefa", "tarefas"]),
      dots: things.map((t) => t.late > 0),
      list:
        things.length > 0 ? (
          <Rows>
            {things.map((t) => (
              <DayRow key={t.key} thing={t} house={house} />
            ))}
          </Rows>
        ) : (
          <div className="py-5 text-center">
            <Empty>{i === 0 ? "Nada para hoje" : "Nada marcado"}</Empty>
          </div>
        ),
    }),
  );
  return <Days days={shown} timezone={DEFAULT_TIMEZONE} />;
}

/** Every chore, with its next day and how often it comes; `all`: those that are not active too, and `other` the address with them, or without. */
export function EveryChore({ chores, all, other, house }: { chores: Chore[]; all: boolean; other: string; house: House }) {
  return (
    <>
      <Rows>
        {chores.map((c) => (
          <ChoreLine key={c.chore_id} c={c} house={house} />
        ))}
      </Rows>
      <Link href={other} scroll={false} replace className={`relative self-start ${button.tonal}`}>
        {all ? "Só as ativas" : "Ver inativas"}
        <LinkPending />
      </Link>
    </>
  );
}

function ChoreLine({ c, house }: { c: Chore; house: House }) {
  const { own, edit, problem } = useChore(c, house);
  const turn = house.turns.get(c.chore_id);
  const words = turnFor(turn, house.userId);
  return (
    <Row
      alike="whole"
      quiet={!c.is_active}
      lead={c.is_active ? <Tick kind="chore" id={c.chore_id} title={c.title} /> : null}
      title={<span ref={own}>{c.title}</span>}
      meta={[c.is_active ? dayText(c.next_due_on) : "inativa", everyText(c.every_days)].join(" · ")}
      trail={c.is_active && turn ? <Initial name={turn.display_name} said={words} /> : null}
      edit={{ ...edit, look: "line" }}
    >
      {problem}
    </Row>
  );
}
