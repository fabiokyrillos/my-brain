import type { Tone } from "@/lib/late";
import { type Dated, type Thing, whenOf } from "@/lib/today";
import { Lateness, Row } from "@/components/block";
import { type Edit, EditDialog } from "@/components/edit-dialog";
import { Icon, type IconName } from "@/components/icons";
import { NameToPutOff, PutOff } from "@/components/put-off";
import { Tick } from "@/components/tick";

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
 * One thing of a day of Hoje, in one line: its circle, or its icon when it has nothing to tick, its name, and at the right
 * only how late it is or its hour, or whose it is (`who`), and the icon of its kind. The name opens what puts it off and
 * edits it, or its edit alone when it repeats, or leads where the thing is (`href`). With a mouse, the clock is on the
 * line too, under the pointer or the focus.
 */
export function ThingRow({ thing, tone, who, edit, today, repeats, href }: { thing: Dated & { late: number }; tone?: Tone; who?: string | null; edit?: Edit; today: string; repeats: boolean; href?: string }) {
  const { kind, key, title, late, time } = thing;
  const { words, tone: looks, passed } = whenOf({ late, time }, tone);
  const ticks = kind === "date" || kind === "expiry" ? null : kind;
  const off = (kind === "reminder" || kind === "chore") && !repeats ? { kind, id: key, title, today, time: kind === "reminder" ? time : undefined } : null;
  const name = <span className="line-clamp-2 font-medium wrap-anywhere">{title}</span>;
  return (
    <Row
      className="group/line grid items-center"
      alike="whole"
      lead={ticks ? <Tick kind={ticks} id={key} title={title} /> : <KindIcon kind={kind} size={22} />}
      href={href}
      title={href || !edit ? name : <span className="flex">{off ? <NameToPutOff {...off} edit={edit}>{name}</NameToPutOff> : <EditDialog {...edit} look="line">{name}</EditDialog>}</span>}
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
              {passed ? <span className="sr-only">, já passou</span> : null}
            </span>
          ) : null}
          {ticks ? <KindIcon kind={kind} /> : null}
        </span>
      }
    />
  );
}
