import Link from "next/link";
import { Block, Empty, Rows } from "@/components/block";
import { button, chipLine, pill } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { LinkPending } from "@/components/link-pending";
import { OpenTalk } from "@/components/shell";
import { FOUND, type Item, MOST, PAGE, type Place, type WorkPerson, byMonth, openGroups, workHref } from "@/lib/work";
import { DoneRow, FoundRow, MeetingRow, OpenRow } from "./rows";

export type Shown = { items: Item[]; outcomes: Map<string, string[]>; asked: Place; today: string; tz: string; /** The page is of one company, whose name is not repeated in each line. */ one: boolean };

/** The people of the company that was chosen, when there are two or more to choose from. */
export function PeopleChips({ people, asked }: { people: WorkPerson[]; asked: Place }) {
  const chip = (label: string, person: string | null) => (
    <Link key={person ?? "todas"} href={workHref({ ...asked, person })} prefetch={false} scroll={false} aria-current={asked.person === person ? "true" : undefined} className={`${pill(asked.person === person)} whitespace-nowrap`}>
      {label}
      <LinkPending />
    </Link>
  );
  return (
    <nav aria-label="Pessoas" className={`${chipLine} wide:mx-0 wide:flex-wrap wide:px-0`}>
      {chip("Todas as pessoas", null)}
      {people.map((p) => chip(p.name, p.id))}
    </nav>
  );
}

/** What the page is asked for: what is open by when it is due, the meetings by month, what is done, or what a search finds. */
export function List({ items, outcomes, asked, today, tz, one }: Shown) {
  const { q, view, person } = asked;
  const found = items[0]?.found ?? 0;
  if (items.length === 0) {
    if (q) {
      return (
        <Empty
          title="Nada do trabalho com essas palavras."
          action={
            <OpenTalk to="write" fresh text={q} className={button.secondary}>
              Perguntar na conversa
            </OpenTalk>
          }
        >
          A conversa procura pelo sentido, não só pelas palavras.
        </Empty>
      );
    }
    if (person) {
      return (
        <Empty title="Nada desta pessoa aqui." action={<ClearLink href={workHref({ ...asked, person: null })}>Ver todas as pessoas</ClearLink>}>
          Escolha outra pessoa ou outra parte.
        </Empty>
      );
    }
    return <Empty>{view === "reunioes" ? "Nenhuma reunião ainda." : view === "feitas" ? "Nenhuma demanda feita ainda." : "Nenhuma demanda aberta."}</Empty>;
  }
  if (q) {
    return (
      <Block title="Encontrados" count={items.length === FOUND ? `os ${FOUND} mais próximos` : String(items.length)}>
        <Rows>
          {items.map((i) => (
            <FoundRow key={i.id} item={i} kinds={outcomes.get(i.id) ?? []} today={today} tz={tz} one={one} />
          ))}
        </Rows>
      </Block>
    );
  }
  const next = found > items.length && items.length < MOST ? Math.min(asked.many + PAGE, MOST) : null;
  const more = next ? (
    <Link href={workHref({ ...asked, many: next })} scroll={false} className={`relative self-start ${button.tonal}`}>
      Ver mais
      <LinkPending />
    </Link>
  ) : found > items.length ? (
    <p className="text-meta text-muted">
      Estas são {items.length} de {found}. Para achar as outras, busque ou escolha uma empresa.
    </p>
  ) : null;

  if (view === "reunioes") {
    return (
      <>
        {byMonth(items, today, tz).map((m) => (
          <Block key={m.key} title={m.name}>
            <Rows>
              {m.items.map((i) => (
                <MeetingRow key={i.id} meeting={i} kinds={outcomes.get(i.id) ?? []} today={today} tz={tz} one={one} />
              ))}
            </Rows>
          </Block>
        ))}
        {more}
      </>
    );
  }
  if (view === "feitas") {
    return (
      <>
        <Rows label="Demandas feitas">
          {items.map((i) => (
            <DoneRow key={i.id} item={i} today={today} tz={tz} one={one} />
          ))}
        </Rows>
        {more}
      </>
    );
  }
  return (
    <>
      {openGroups(items, today).map((g) => (
        <Block key={g.key} title={g.name} count={String(g.items.length)}>
          <Rows>
            {g.items.map((i) => (
              <OpenRow key={i.id} item={i} today={today} one={one} />
            ))}
          </Rows>
        </Block>
      ))}
      {more}
    </>
  );
}
