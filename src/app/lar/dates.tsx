import { Badge } from "@/components/badge";
import { Block, DateFeature, DayMonth, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/fold";
import type { Edit } from "@/components/edit-dialog";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { monthLabel, monthName } from "@/lib/finance";
import { type HouseDate, ageText, dateText, dayText, houseToday, kindLabel } from "@/lib/house";
import { weekdayName } from "@/lib/time";
import { DATE_KINDS } from "@/lib/vocab";
import { deleteDate, writeDate } from "./actions";

const YEARLY = { "1": "Todo ano", "0": "Uma vez" };

/** How far "Em seguida" looks. */
const SOON = 30;

/** "em 9 dias"; the days were counted by the database. */
const far = (n: number) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);

/** The dialog that a press on a date opens. */
const editing = (d: HouseDate): Edit & { name: string; look: "line" } => ({
  look: "line",
  name: `Editar: ${d.title}`,
  title: "Editar data",
  action: writeDate,
  fields: <DateFields d={d} />,
  remove: { action: deleteDate, id: d.date_id },
});

/** `dates`: the nearest first, as `dates_overview` gives them, with the ones that are behind at the end. `expiries`: the block of what expires, of a member only. */
export function DatesView({ dates, expiries }: { dates: HouseDate[]; expiries: React.ReactNode }) {
  const year = houseToday().slice(0, 4);
  const [next, ...others] = dates.filter((d) => d.days_until >= 0);
  const soon = others.filter((d) => d.days_until <= SOON);
  const later = Map.groupBy(others.filter((d) => d.days_until > SOON), (d) => d.next_on.slice(0, 7));
  const past = dates.filter((d) => d.days_until < 0).reverse();
  const opens = { label: "Nova data", form: <NewDate /> };
  const nothing = !next ? "Nenhuma data por vir." : `Nada ${next.days_until <= SOON ? "mais " : ""}nos próximos ${SOON} dias.`;

  return (
    <Columns
      left={
        <>
          {next ? <NextDate d={next} /> : null}
          {expiries}
          <Block title="Em seguida" opens={dates.length > 0 ? opens : undefined}>
            {dates.length === 0 ? (
              <Empty title="Nenhuma data ainda." opens={opens}>
                Aniversários e datas da casa ficam aqui, com quantos dias faltam.
              </Empty>
            ) : soon.length === 0 ? (
              <Empty>{nothing}</Empty>
            ) : null}
            <Rows>
              {soon.map((d) => (
                <Row
                  key={d.date_id}
                  roomy
                  lead={<DayMonth date={d.next_on} />}
                  title={d.title}
                  meta={[far(d.days_until), weekdayName(d.next_on), ageText(d)].filter(Boolean).join(" · ")}
                  edit={editing(d)}
                />
              ))}
            </Rows>
          </Block>
        </>
      }
      right={
        later.size > 0 || past.length > 0 ? (
          <>
            {later.size > 0 ? (
              <Block title="Mais adiante">
                {[...later].map(([month, of]) => {
                  const name = month.startsWith(year) ? monthName(month) : monthLabel(month);
                  return (
                    <div key={month}>
                      <h3 className="pt-1 first-letter:uppercase">{name}</h3>
                      <Rows label={name}>
                        {of.map((d) => (
                          <Row
                            key={d.date_id}
                            lead={<b>{Number(d.next_on.slice(8))}</b>}
                            title={d.title}
                            trail={<span className="text-meta text-muted">{ageText(d)}</span>}
                            edit={editing(d)}
                          />
                        ))}
                      </Rows>
                    </div>
                  );
                })}
              </Block>
            ) : null}
            {past.length > 0 ? (
              <Block>
                <Fold label={`Já passaram (${past.length})`} less="Esconder as que já passaram" list>
                  <Rows>
                    {past.map((d) => (
                      <Row key={d.date_id} quiet title={d.title} meta={dateText(d)} edit={editing(d)} />
                    ))}
                  </Rows>
                </Fold>
              </Block>
            ) : null}
          </>
        ) : null
      }
    />
  );
}

/** The next date, before everything else. The year of its day is said only when it is more than a year away. */
function NextDate({ d }: { d: HouseDate }) {
  const age = ageText(d);
  const day = `${weekdayName(d.next_on)}, ${dayText(d.next_on, "long", d.days_until > 365)}`;
  return (
    <DateFeature
      date={d.next_on}
      label={kindLabel(d.kind)}
      title={d.title}
      today={d.days_until === 0}
      meta={`${d.days_until === 0 ? "É hoje" : far(d.days_until)} · ${day}`}
      state={age ? <Badge look="ink">{age}</Badge> : null}
      edit={editing(d)}
    />
  );
}

function NewDate() {
  return (
    <NoticeForm action={writeDate} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
      <DateFields />
    </NoticeForm>
  );
}

/** "O ano está certo" is only for a date that comes back every year: another choice in "Repete" hides it. */
function DateFields({ d }: { d?: HouseDate }) {
  return (
    <div className="group flex flex-col gap-3">
      <input type="hidden" name="id" value={d?.date_id ?? ""} />
      <Field label="Título">
        <input name="title" defaultValue={d?.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="event_date" defaultValue={d?.event_date} required className={inputClass} />
        </Field>
        <Field label="Repete">
          <Select name="is_yearly" options={YEARLY} value={d?.is_yearly === false ? "0" : "1"} />
        </Field>
        <Field label="Tipo">
          <Select name="kind" options={DATE_KINDS} value={d?.kind ?? "birthday"} />
        </Field>
        <Field label="Avisar quantos dias antes">
          <input type="number" name="notify_days_before" defaultValue={d?.notify_days_before ?? 7} required min={0} max={60} className={inputClass} />
        </Field>
      </div>
      <div className="group-has-[option[value='0']:checked]:hidden">
        <CheckField name="year_known" defaultChecked={d?.year_known}>
          O ano está certo
          <span className="block text-meta text-muted">Com ele o app diz a idade ou quantos anos faz.</span>
        </CheckField>
      </div>
    </div>
  );
}
