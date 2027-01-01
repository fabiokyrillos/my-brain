import type { Tone } from "@/lib/late";
import { type Dated, type Thing, whenOf } from "@/lib/today";
import { Lateness, Row } from "./block";
import { type Edit, EditDialog } from "./edit-dialog";
import { Icon, type IconName } from "./icons";
import { NameToPutOff, PutOff } from "./put-off";
import { Tick } from "./tick";

const KINDS: Record<Thing["kind"], { icon: IconName; name: string }> = {
  reminder: { icon: "bell", name: "Lembrete" },
  chore: { icon: "house", name: "Tarefa da casa" },
  demand: { icon: "work", name: "Trabalho" },
  date: { icon: "calendar", name: "Data" },
  expiry: { icon: "entries", name: "Vencimento" },
};
export const KindIcon = ({ kind, size = 18 }: { kind: Thing["kind"]; size?: number }) => (
  <>
    <Icon name={KINDS[kind].icon} size={size} className="shrink-0 text-control" />
    <span className="sr-only">{KINDS[kind].name}</span>
  </>
);

/**
 * One thing of a day, in one line (Hoje, "Tarefas", "Lembretes"): its circle, or its icon when it has nothing to tick, its
 * name, and at the right only how late it is or its hour (`when`: other words for it), or whose it is (`who`), and one
 * mark: the icon of its kind, or what a list of one kind has in its place (`mark`). The name opens what puts it off and
 * edits it, or its edit alone when it repeats, or leads where the thing is (`href`). With a mouse, the clock is on the
 * line too, under the pointer or the focus. `note`: what else there is to say of it, in what the name opens; `id`: where an address may lead.
 */
export function ThingRow({ thing, tone, who, edit, today, repeats, href, when, mark, note, id, foot }: { thing: Dated & { late: number }; tone?: Tone; who?: string | null; edit?: Edit; today: string; repeats: boolean; href?: string; when?: { words: string; tone: Tone; /** For a screen reader, after the words. */ said?: string }; mark?: React.ReactNode; note?: string; id?: string; foot?: React.ReactNode }) {
  const { kind, key, title, late, time } = thing;
  const of = whenOf({ late, time }, tone);
  const { words, tone: looks, said } = when ?? { ...of, said: of.passed ? ", já passou" : undefined };
  const ticks = kind === "date" || kind === "expiry" ? null : kind;
  const off = (kind === "reminder" || kind === "chore") && !repeats ? { kind, id: key, title, today, time: kind === "reminder" ? time : undefined } : null;
  const name = <span className="line-clamp-2 font-medium wrap-anywhere">{title}</span>;
  return (
    <Row
      id={id}
      className="group/line grid items-center"
      alike="whole"
      lead={ticks ? <Tick kind={ticks} id={key} title={title} /> : <KindIcon kind={kind} size={22} />}
      href={href}
      title={href || !edit ? name : <span className="flex">{off ? <NameToPutOff {...off} note={note} edit={edit}>{name}</NameToPutOff> : <EditDialog {...edit} look="line">{name}</EditDialog>}</span>}
      trail={
        <span className="flex items-center gap-2 text-label">
          {off ? (
            <span className="-my-2 hidden opacity-0 group-focus-within/line:opacity-100 group-hover/line:opacity-100 desk:block">
              <PutOff {...off} />
            </span>
          ) : null}
          {who ? <span className="max-w-24 truncate text-muted">{who}</span> : null}
          {words ? (
            <span className={looks === "quiet" ? "text-muted" : ""}>
              <Lateness tone={looks}>{words}</Lateness>
              {said ? <span className="sr-only">{said}</span> : null}
            </span>
          ) : null}
          {mark === undefined ? ticks ? <KindIcon kind={kind} /> : null : mark}
        </span>
      }
    >
      {foot}
    </Row>
  );
}
