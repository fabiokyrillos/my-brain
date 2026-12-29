"use client";

import { useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { Block, Empty, Row, Rows, WaysBack } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { DeleteForm, formOf, sending } from "@/components/delete-form";
import { OFFLINE, useSay } from "@/components/done-line";
import type { Edit } from "@/components/edit-dialog";
import { Field, inputClass } from "@/components/fields";
import { Fold } from "@/components/fold";
import { Icon } from "@/components/icons";
import { useLeave } from "@/components/leave";
import { ListField, SentRow, useListField } from "@/components/list-field";
import { usePaneList } from "@/components/pane-list";
import { Wrong } from "@/components/row-action";
import { WorkButton } from "@/components/submit-button";
import { TickButton } from "@/components/tick";
import { type Added, type Bought, FEWEST, type Item, NAME_MAX, OFFERED_PHONE, addedText, splitQuantity } from "@/lib/shopping";
import { fold } from "@/lib/text";
import { addToList, deleteItem, listAgain, markBought, returnToList, updateItem } from "./actions";

const WORDS = { previous: "Item anterior", next: "Próximo item", left: "O item saiu da lista." };
const STARTERS = ["Leite", "Pão", "Papel-toalha"];
/** A quantity longer than this goes under the name. */
const SHORT = 16;
/** Two taps in one place closer than this, in milliseconds, are one double tap. */
const SECOND = 500;

export type Listed = Item & { added_at: string };
type Wanted = Pick<Item, "name" | "quantity">;

const editing = (i: Item): Edit => ({
  title: "Editar item",
  action: updateItem,
  before: { id: i.id, name: i.name, quantity: i.quantity ?? "" },
  fields: (
    <>
      <input type="hidden" name="id" value={i.id} />
      <Field label="Item">
        <input name="name" defaultValue={i.name} required maxLength={NAME_MAX} className={inputClass} />
      </Field>
      <Field label="Quantidade">
        <input name="quantity" defaultValue={i.quantity ?? ""} maxLength={60} className={inputClass} />
      </Field>
    </>
  ),
});

/** The way back of what was put on the list: a new item goes; one that was there has the quantity of before; one that stayed as it was has none. */
const undoOf = ({ id, name, quantity, before }: Added) =>
  before === undefined
    ? sending(deleteItem, { id }, { name, quantity })
    : before !== quantity
      ? sending(updateItem, { id, name, quantity: before ?? "" }, { name, quantity })
      : undefined;

/** The circle of an item: pressed, its line goes to the other list at once, and the focus to the line that was after it. */
function ItemTick({ i, bought, turn }: { i: Item; bought: boolean; turn: (i: Item, bought: boolean) => void }) {
  const own = useRef<HTMLButtonElement>(null);
  const remember = useLeave(own);
  return (
    <TickButton
      ref={own}
      id={i.id}
      title={i.name}
      checked={bought}
      onPress={() => {
        remember();
        turn(i, !bought);
      }}
    />
  );
}

/**
 * "Compras": the field, what is on the list, the newest first, what was bought today, which stays in sight, what was bought
 * before, and the names that are bought often. `days`: the day of each of those bought before, in words; `again`: null when
 * it could not be read.
 */
export function Shopping({ open, today, before, days, again }: { open: Listed[]; today: (Listed & Bought)[]; before: Item[]; days: Record<string, string>; again: string[] | null }) {
  const say = useSay();
  const written = useListField({
    open,
    read: splitQuantity,
    save: ({ name, quantity }: Wanted) => addToList(name, quantity),
    kept: ({ name, quantity }: Added): Wanted => ({ name, quantity }),
    said: (answer) => ({ text: addedText(answer), undo: undoOf(answer) }),
    question: "Há itens que ainda não foram salvos. Sair mesmo assim?",
  });
  const { sent, held, put, drop } = written;

  const [, start] = useTransition();
  const [turned, move] = useOptimistic<Map<string, boolean>, { id: string; bought: boolean }>(NONE, (all, x) => new Map([...all].filter(([id]) => id !== x.id)).set(x.id, x.bought));
  /** The last thing asked of each item: only that is said. */
  const asked = useRef(new Map<string, object>());
  /** What could not be ticked or put back, said in its line, where it is again. */
  const [failed, setFailed] = useState<{ id: string; error: string; bought: boolean } | null>(null);
  const turn = (i: Item, bought: boolean) => {
    say(null);
    setFailed(null);
    const own = {};
    asked.current.set(i.id, own);
    start(async () => {
      move({ id: i.id, bought });
      const error = await (bought ? markBought : returnToList)(null, formOf({ id: i.id })).catch(() => OFFLINE);
      if (asked.current.get(i.id) !== own) return;
      if (error) setFailed({ id: i.id, error, bought });
      else if (bought) say({ text: "Item comprado", undo: () => returnToList(null, formOf({ id: i.id })), tick: i.id });
    });
  };
  const wrong = (i: Item) => (failed?.id === i.id ? <Wrong onRetry={() => turn(i, failed.bought)}>{failed.error}</Wrong> : null);
  const list = useMemo(() => [...open.filter((i) => turned.get(i.id) !== true), ...today.filter((i) => turned.get(i.id) === false)].sort((a, b) => Date.parse(b.added_at) - Date.parse(a.added_at)), [open, today, turned]);
  // What was ticked last is the last of the map.
  const done = [...[...turned].reverse().flatMap(([id, bought]) => (bought ? open.filter((i) => i.id === id) : [])), ...today.filter((i) => turned.get(i.id) !== false)];

  const away = new Set([...sent.map((x) => x.what), ...list, ...done].map((i) => fold(i.name)));
  const names = (again ?? []).filter((name) => !away.has(fold(name)));
  const offered = names.length < FEWEST ? [] : names;

  const { box, id, opens, walk, pane } = usePaneList({ rows: useMemo(() => list.map((i) => ({ id: i.id, edit: editing(i) })), [list]), words: WORDS, quiet: true });

  /** When and where a name was last pressed: it goes at once, and the second tap of a double one would fall on the name that takes its place. */
  const tapped = useRef({ at: -SECOND, x: 0, y: 0 });
  const chips = (names: string[]) => (
    <ul className="flex flex-wrap gap-2">
      {names.map((name, i) => (
        <Chip
          key={name}
          name={name}
          look={i < OFFERED_PHONE ? "" : "phone:hidden"}
          add={(e) => {
            const [last, now] = [tapped.current, { at: e.timeStamp, x: e.clientX, y: e.clientY }];
            tapped.current = now;
            if (e.detail > 0 && now.at - last.at < SECOND && Math.hypot(now.x - last.x, now.y - last.y) < 12) return false;
            put({ name, quantity: null }, null);
            return true;
          }}
        />
      ))}
    </ul>
  );
  const size = list.length + sent.length;

  return (
    <Columns
      left={
        <div ref={box} className={`flex min-w-0 flex-col gap-section ${offered.length === 0 ? "desk:max-w-2xl" : ""}`}>
          <ListField of={written} label="O que está faltando?" max={NAME_MAX} />
          <Block title="Na lista" count={size || null}>
            {size === 0 ? (
              <Empty title="Nada faltando." action={offered.length === 0 ? chips(STARTERS) : null}>
                O que acabar em casa entra aqui e sai quando alguém comprar.
              </Empty>
            ) : (
              <div {...walk}>
                <Rows>
                  {sent.map((x) => (
                    <SentRow key={x.key} name={x.what.name} trail={x.what.quantity} drop={held && !x.id ? () => drop(x) : undefined} />
                  ))}
                  {list.map((i) => (
                    <Row
                      key={i.id}
                      row={i.id}
                      open={i.id === id}
                      lead={<ItemTick i={i} bought={false} turn={turn} />}
                      title={<span className="font-semibold">{i.name}</span>}
                      {...quantityOf(i)}
                      foot={wrong(i)}
                      edit={{ ...editing(i), name: `Editar: ${i.name}`, ...opens(i.id) }}
                    />
                  ))}
                </Rows>
              </div>
            )}
          </Block>
          {done.length > 0 ? (
            <Block title="Comprados hoje" count={done.length}>
              <Rows>
                {done.map((i) => (
                  <Row key={i.id} done lead={<ItemTick i={i} bought turn={turn} />} title={i.name} {...quantityOf(i)} foot={wrong(i)} />
                ))}
              </Rows>
            </Block>
          ) : null}
          {before.length > 0 ? (
            <Fold label="Comprados antes" less="Esconder os comprados antes" list>
              <Rows>
                {before.map((i) => (
                  <Row
                    key={i.id}
                    done
                    title={i.name}
                    meta={[i.quantity, days[i.id]].filter(Boolean).join(" · ")}
                    foot={
                      <WaysBack>
                        <ListAgain id={i.id} name={i.name} />
                        <DeleteForm action={deleteItem} id={i.id} />
                      </WaysBack>
                    }
                  />
                ))}
              </Rows>
            </Fold>
          ) : null}
          {pane}
        </div>
      }
      right={
        offered.length > 0 ? (
          <Block title="Comprar de novo">
            {chips(offered)}
          </Block>
        ) : null
      }
    />
  );
}
const NONE: Map<string, boolean> = new Map();

/** A name that a press puts on the list, and which then goes: the focus passes to the one beside it. `add`: whether it was. */
function Chip({ name, look, add }: { name: string; look: string; add: (e: React.MouseEvent) => boolean }) {
  const own = useRef<HTMLButtonElement>(null);
  const remember = useLeave(own);
  return (
    <li className={`max-w-full ${look}`}>
      <button ref={own} type="button" aria-label={`Pôr na lista: ${name}`} onClick={(e) => add(e) && remember()} className={`${button.tonal} max-w-full`}>
        <Icon name="plus" size={16} stroke={2.6} />
        <span className="min-w-0 wrap-anywhere">{name}</span>
      </button>
    </li>
  );
}

/** Where the quantity stands: at the right of the name, or under it when it is long. */
const quantityOf = ({ quantity }: Item) => (quantity && quantity.length > SHORT ? { meta: quantity } : { trail: quantity ? <span className="text-meta text-muted">{quantity}</span> : null });

/** "Voltar para a lista", of what was bought before today: a new item like it, and the old one stays. */
function ListAgain({ id, name }: { id: string; name: string }) {
  const say = useSay();
  const [pending, start] = useTransition();
  const press = () => {
    say(null);
    start(async () => {
      const answer = await listAgain(id).catch(() => ({ error: OFFLINE }));
      if ("error" in answer) say({ error: answer.error, retry: answer.error === OFFLINE ? press : undefined });
      else say({ text: addedText(answer), undo: undoOf(answer) });
    });
  };
  return (
    <WorkButton kind="tonal" pending={pending} onClick={press}>
      Voltar para a lista<span className="sr-only">: {name}</span>
    </WorkButton>
  );
}
