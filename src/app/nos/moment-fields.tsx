import { type HouseMember, houseToday } from "@/lib/house";
import type { Moment } from "@/lib/us";
import { Field, Select, inputClass, pairClass } from "@/components/fields";

/** The form of a moment, in "Retrospectiva" and in the page of a trip. `day`: the one that a new one begins with, in the place of today. */
export function MomentFields({ m, members, year, userId, day = houseToday() }: { m?: Moment; members: HouseMember[]; year: number; userId: string | null; day?: string }) {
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
          <input type="date" name="date" defaultValue={m?.happened_on ?? day} max={houseToday()} required className={inputClass} />
        </Field>
        <Field label="De quem é?">
          <Select name="marked_by" options={{ ...Object.fromEntries(members.map((x) => [x.id, x.display_name])), "": "Nós dois" }} value={m ? m.marked_by : userId} />
        </Field>
      </div>
    </>
  );
}
