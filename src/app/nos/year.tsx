import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { everyMonth } from "@/lib/finance";
import { houseToday, readMembers } from "@/lib/house";
import { another, dayInFull, dayInShort, monthName, partsOf, signature } from "@/lib/moments";
import type { Session } from "@/lib/session";
import { analysisHref } from "@/lib/money-views";
import { counted } from "@/lib/text";
import { type Moment, momentCounts, momentYears, readMoments } from "@/lib/us";
import { yearHref, yearsOf } from "@/lib/year-review";
import { pill } from "@/components/button";
import { Columns } from "@/components/columns";
import { EditDialog } from "@/components/edit-dialog";
import { NoticeForm } from "@/components/notice-form";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Paper, type PaperWords } from "@/components/paper";
import { SubmitButton } from "@/components/submit-button";
import { Opener } from "@/components/sheet";
import { Surface } from "@/components/surface";
import { JarTick } from "@/components/tick";
import { deleteMoment, writeMoment } from "./actions";
import { JarButton } from "./jar";
import { MomentFields } from "./moment-fields";
import { PaperMenu } from "./paper-menu";
import { Remember, ReviewYear } from "./remember";

/** How many papers out of the jar make "Rever o ano" worth opening. */
const TO_REVIEW = 3;

/** The years that have a moment or a transaction, and the current one. */
async function offeredYears(db: SupabaseClient) {
  const [moments, months] = await Promise.all([momentYears(db), everyMonth(db)]);
  return yearsOf([...moments, ...months.map((m) => Number(m.month.slice(0, 4)))], houseToday());
}

/** "Retrospectiva": the year of the two, each moment on a paper like the one that goes into the jar at home. */
export async function YearView({ session, year }: { session: Session; year: number }) {
  const db = session.supabase;
  const [years, months, counts, moments, members] = await Promise.all([offeredYears(db), everyMonth(db), momentCounts(db, year), readMoments(db, year), readMembers(db)]);
  const total = counts.reduce((sum, c) => sum + c.total, 0);
  const today = houseToday();
  const parts = partsOf(moments, today);
  /** The year is under way, and its month has no moment. */
  const inviting = year === Number(today.slice(0, 4)) && parts.inviting;
  const wordsOf = (m: Moment): PaperWords => ({ id: m.id, title: m.title, body: m.body, full: dayInFull(m.happened_on), short: dayInShort(m.happened_on), by: signature(members, m.marked_by) });
  const first = another(parts.papers.map((m) => m.id));
  const papers = parts.papers.map(wordsOf);
  /** Something was bought or received in the year. */
  const money = months.some((m) => m.month.startsWith(`${year}-`) && m.month <= today.slice(0, 7));
  const cards = (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
      <JarButton key={year} year={year} papers={parts.jar.map((m) => ({ ...wordsOf(m), month: monthName(m.happened_on).toLowerCase(), at: m.in_pot_at }))} />
      {money ? (
        <Surface pressable room="p-3" className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-8 shrink-0 place-items-center">
            <Icon name="money" size={24} />
          </span>
          <span className="flex min-w-0 flex-col wrap-anywhere">
            <Link href={analysisHref(year)} className="font-semibold stretch">
              Em números
              <LinkPending />
            </Link>
            <span className="text-meta text-muted">Ver na Análise</span>
          </span>
        </Surface>
      ) : null}
    </div>
  );
  const editOf = (m: Moment) => ({
    title: "Editar momento",
    action: writeMoment,
    save: "Guardar",
    fields: <MomentFields m={m} members={members} year={year} userId={null} />,
    remove: { action: deleteMoment, id: m.id },
  });
  const empty = total === 0 && inviting;
  const keep = (
    <Opener dock="main" short="Momento" label="Guardar um momento" look={empty ? "main" : "button"}>
      <NoticeForm action={writeMoment} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
        <MomentFields members={members} year={year} userId={session.userId} />
      </NoticeForm>
    </Opener>
  );

  return (
    <>
      <Columns
        wide="right"
        stays
        left={
          // Beside the months it stays in view, so what does not fit in the window scrolls by itself.
          <div className={`flex flex-col gap-section ${first ? "wide:-mx-4 wide:-my-2 wide:max-h-[calc(100dvh-var(--top)-2rem)] wide:overflow-x-hidden wide:overflow-y-auto wide:px-4 wide:py-2" : "wide:max-w-xl"}`}>
            <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="text-year">{year}</h2>
                <p>{total > 0 ? counted(total, "momento guardado", "momentos guardados") : "Nenhum momento guardado ainda"}</p>
              </div>
              {years.length > 1 ? (
                <nav aria-label="Ano" className="flex flex-wrap gap-2">
                  {years.map((y) => (
                    <Link key={y} href={yearHref(y)} aria-current={y === year ? "page" : undefined} className={pill(y === year)}>
                      {y}
                      <LinkPending />
                    </Link>
                  ))}
                </nav>
              ) : null}
            </header>
            {papers.length >= TO_REVIEW ? <ReviewYear key={year} year={year} papers={papers} /> : null}
            {empty ? (
              <div className="flex flex-col items-start gap-1 rounded-card border-2 border-dashed border-control p-4">
                <p className="font-semibold">{monthName(today)} ainda não tem um momento.</p>
                <p className="pb-2 text-muted">O que valeu a pena este mês?</p>
                {keep}
              </div>
            ) : inviting ? (
              <p className="text-muted">{monthName(today)} ainda não tem um momento.</p>
            ) : null}
            {first ? (
              <div className="phone:hidden">
                <Remember key={year} papers={papers} first={first} />
              </div>
            ) : null}
            <div className="phone:hidden">{cards}</div>
            {empty ? null : <div className="contents">{keep}</div>}
          </div>
        }
        right={
          moments.length > 0 ? (
            <>
              {parts.months.map((month) => (
                <section key={month.month} className="flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <h2 tabIndex={-1} className="font-extrabold">
                      {month.name}
                    </h2>
                    <span aria-hidden className="h-px flex-1 bg-well" />
                  </div>
                  <ul className="-mx-(--gutter) grid gap-4 overflow-x-clip px-(--gutter) wide:grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] wide:items-start">
                    {month.moments.map((m, i) => {
                      // Made once for the phone and the computer, so that it goes to the page once.
                      const edit = editOf(m);
                      return (
                        <li key={m.id} className="min-w-0">
                          <Paper
                            size="small"
                            words={wordsOf(m)}
                            position={i}
                            menu={
                              <PaperMenu id={m.id} title={m.title}>
                                <EditDialog look="button" name={`Editar: ${m.title}`} {...edit}>
                                  Editar
                                </EditDialog>
                              </PaperMenu>
                            }
                          >
                            <div className="-mx-2 -mb-2 flex items-center justify-between gap-1 phone:hidden">
                              <JarTick id={m.id} title={m.title} />
                              <EditDialog look="edit" name={`Editar: ${m.title}`} {...edit} />
                            </div>
                          </Paper>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              <p className="text-meta text-muted">
                {parts.jar.length > 0 ? "Os papéis que já foram para o potinho não aparecem aqui. Eles esperam lá dentro." : "O potinho é o pote de casa: o papel de cada momento vai para lá."}
              </p>
            </>
          ) : null
        }
      />
      <div className="desk:hidden">{cards}</div>
    </>
  );
}
