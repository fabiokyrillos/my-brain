import { type HouseMember, houseToday, readMembers } from "@/lib/house";
import { another, byMonth, dayInFull, dayInShort, monthName, signature } from "@/lib/moments";
import type { Session } from "@/lib/session";
import { counted } from "@/lib/text";
import { type Moment, momentCounts, momentYears, readMoments } from "@/lib/us";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/disclosure";
import { EditDialog } from "@/components/edit-dialog";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Paper, type PaperWords } from "@/components/paper";
import { SubmitButton } from "@/components/submit-button";
import { Segments } from "@/components/tabs";
import { JarTick } from "@/components/tick";
import { deleteMoment, writeMoment } from "./actions";
import { Remember } from "./remember";

/** "Retrospectiva": the year of the two, each moment on a paper like the one that goes into the jar at home. */
export async function YearView({ session, year }: { session: Session; year: number }) {
  const db = session.supabase;
  const [years, counts, moments, members] = await Promise.all([momentYears(db), momentCounts(db, year), readMoments(db, year), readMembers(db)]);
  const total = counts.reduce((sum, c) => sum + c.total, 0);
  const inJar = counts.reduce((sum, c) => sum + c.in_pot, 0);
  const today = houseToday();
  /** The year is under way, and its month has no moment. */
  const inviting = year === Number(today.slice(0, 4)) && !moments.some((m) => m.happened_on.startsWith(today.slice(0, 7)));
  const wordsOf = (m: Moment): PaperWords => ({ id: m.id, title: m.title, body: m.body, full: dayInFull(m.happened_on), short: dayInShort(m.happened_on), by: signature(members, m.marked_by) });
  const first = another(moments.map((m) => m.id));

  return (
    <Columns
      wide="right"
      stays
      left={
        // Beside the months it stays in view, so what does not fit in the window scrolls by itself.
        <div className={`flex flex-col gap-6 ${first ? "wide:-mx-4 wide:-my-2 wide:max-h-[calc(100dvh-3rem)] wide:overflow-x-hidden wide:overflow-y-auto wide:px-4 wide:py-2" : "wide:max-w-xl"}`}>
          {years.length > 1 ? <Segments label="Ano" tabs={years.map((y) => ({ href: `/nos?ver=retrospectiva&ano=${y}`, label: String(y), active: y === year }))} /> : null}
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-1 basis-44 flex-col gap-1">
              <p className="text-label text-muted">O nosso ano</p>
              <h2 className="text-year">{year}</h2>
              <p className="pt-1">{total > 0 ? counted(total, "momento guardado", "momentos guardados") : "Nenhum momento guardado ainda"}</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <Jar papers={inJar} />
              <p className="text-label text-muted">{inJar > 0 ? `${inJar} no potinho` : "potinho vazio"}</p>
            </div>
          </header>
          {first ? <Remember key={year} year={year} papers={moments.map(wordsOf).reverse()} first={first} /> : null}
          <div className={inviting ? "flex flex-col items-start gap-1 rounded-card border-2 border-dashed border-control p-4" : ""}>
            {inviting ? (
              <>
                <p className="font-bold">{monthName(today)} ainda não tem um momento.</p>
                <p className="pb-2 text-muted">O que valeu a pena este mês?</p>
              </>
            ) : null}
            <Fold label="Guardar um momento" look={inviting ? "primary" : "secondary"}>
              <NoticeForm action={writeMoment} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
                <MomentFields members={members} year={year} userId={session.userId} />
              </NoticeForm>
            </Fold>
          </div>
        </div>
      }
      right={
        moments.length > 0 ? (
          <>
            {byMonth(moments).map((month) => (
              <section key={month.month} className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <h2 tabIndex={-1} className="font-extrabold">
                    {month.name}
                  </h2>
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </div>
                <ul className="-mx-(--gutter) grid gap-4 overflow-x-clip px-(--gutter) wide:grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] wide:items-start">
                  {month.moments.map((m, i) => (
                    <li key={m.id} className="min-w-0">
                      <Paper size="small" words={wordsOf(m)} position={i}>
                        <div className="-mx-2 -mb-2 flex items-center justify-between gap-1">
                          <JarTick id={m.id} title={m.title} at={m.in_pot_at} />
                          <EditDialog
                            look="edit"
                            name={`Editar: ${m.title}`}
                            title="Editar momento"
                            action={writeMoment}
                            save="Guardar"
                            fields={<MomentFields m={m} members={members} year={year} userId={null} />}
                            remove={{ action: deleteMoment, id: m.id }}
                          />
                        </div>
                      </Paper>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="text-meta text-muted">O potinho é o pote de casa: o papel de cada momento vai para lá.</p>
          </>
        ) : null
      }
    />
  );
}

function MomentFields({ m, members, year, userId }: { m?: Moment; members: HouseMember[]; year: number; userId: string | null }) {
  return (
    <>
      <input type="hidden" name="id" value={m?.id ?? ""} />
      <input type="hidden" name="year" value={year} />
      <Field label="O que aconteceu?">
        <input data-focus={m ? undefined : ""} name="title" defaultValue={m?.title} required maxLength={120} className={inputClass} />
      </Field>
      <Field label="Conte um pouco mais (opcional)">
        <textarea name="body" defaultValue={m?.body ?? ""} rows={4} maxLength={4000} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Quando foi?">
          <input type="date" name="date" defaultValue={m?.happened_on ?? houseToday()} max={houseToday()} required className={inputClass} />
        </Field>
        <Field label="De quem é?">
          <Select name="marked_by" options={{ ...Object.fromEntries(members.map((x) => [x.id, x.display_name])), "": "Nós dois" }} value={m ? m.marked_by : userId} />
        </Field>
      </div>
    </>
  );
}

/** Where each paper lies in the jar: its corner and how it leans. */
const LYING = [
  [17, 66, -8],
  [37, 65, 12],
  [26, 53, 5],
  [42, 49, -14],
  [15, 45, 18],
];

/** The jar at home, with a small paper for each moment whose paper is in it, five at most. The words under it say how many. */
function Jar({ papers }: { papers: number }) {
  return (
    <svg aria-hidden viewBox="0 0 72 88" className="h-22 w-18">
      <path d="M16 18c0 5-8 7-8 16v40a10 10 0 0 0 10 10h36a10 10 0 0 0 10-10V34c0-9-8-11-8-16" className="fill-white" />
      {LYING.slice(0, papers).map(([x, y, lean]) => (
        <rect key={x} x={x} y={y} width="16" height="12" rx="1.5" transform={`rotate(${lean} ${x + 8} ${y + 6})`} strokeWidth="1.5" className="fill-note stroke-ink" />
      ))}
      <path d="M16 18c0 5-8 7-8 16v40a10 10 0 0 0 10 10h36a10 10 0 0 0 10-10V34c0-9-8-11-8-16" strokeWidth="3" className="fill-none stroke-ink" />
      <rect x="11" y="4" width="50" height="14" rx="4" className="fill-ink" />
    </svg>
  );
}
