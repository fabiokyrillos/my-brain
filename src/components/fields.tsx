/** Shared form fields for entries and reminders. */

export const inputClass = "w-full rounded-md border border-neutral-300 px-2 py-1.5 text-base";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-neutral-600">
      {label}
      {children}
    </label>
  );
}

export function Select({
  name,
  options,
  value,
  empty,
}: {
  name: string;
  options: Record<string, string>;
  value: string | null;
  empty?: string;
}) {
  return (
    <select name={name} defaultValue={value ?? ""} className={inputClass}>
      {empty !== undefined ? <option value="">{empty}</option> : null}
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
