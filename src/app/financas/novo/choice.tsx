import { pill } from "@/components/button";
import { Checked } from "@/components/fields";
import { useId } from "react";

export type Answer = { value: string; label: string };

/** Beside what was filled in from the last times, until the person touches it. */
export const ByCustom = ({ id }: { id?: string }) => (
  <span id={id} className="text-meta font-normal text-muted">
    Pelo costume de vocês
  </span>
);

const look = (on: boolean) => `${pill(on)} max-w-full rounded-panel! py-1.5 text-left wrap-anywhere`;

/**
 * A question of the form with its likely answers as buttons. `name`: the field that is sent, unless what `other` opens has
 * it. `other`: the last button, which opens `children`, a field that then holds the answer (`takes`), or `more`, the answers
 * that are seldom given. `missing`: what is said here when it is sent with none; `optional`: the chosen one, pressed again, is let go. `aside`: one quiet word at the right of the question.
 */
export function Choice({
  question,
  name,
  value,
  answers,
  more = [],
  choose,
  other,
  custom = false,
  missing,
  optional = false,
  aside,
  children,
}: {
  question: string;
  name: string;
  value: string;
  answers: Answer[];
  more?: Answer[];
  choose: (value: string) => void;
  other?: { label: string; open: boolean; press: () => void; takes?: boolean };
  custom?: boolean;
  missing?: string;
  optional?: boolean;
  aside?: string;
  children?: React.ReactNode;
}) {
  const id = useId();
  const taken = Boolean(other?.takes && other.open);
  const button = (a: Answer) => {
    const on = !taken && a.value === value;
    return (
      <button key={a.value} type="button" aria-pressed={on} onClick={() => choose(on && optional ? "" : a.value)} className={look(on)}>
        {a.label}
      </button>
    );
  };
  return (
    <div role="group" data-choice aria-labelledby={id} aria-describedby={custom ? `${id}-custom` : aside ? `${id}-aside` : undefined} className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span id={id} data-question className="text-label">
          {question}
        </span>
        {custom ? <ByCustom id={`${id}-custom`} /> : aside ? <span id={`${id}-aside`} className="text-meta font-normal text-muted">{aside}</span> : null}
      </div>
      <Checked>
        <div className="flex flex-wrap gap-2">
          {answers.map(button)}
          {other ? (
            <button type="button" aria-pressed={other.takes ? taken : undefined} aria-expanded={other.open} onClick={other.press} className={look(taken)}>
              {other.label}
            </button>
          ) : null}
          {other?.open ? more.map(button) : null}
        </div>
        {taken ? null : <input type="hidden" name={name} value={value} data-missing={missing} />}
      </Checked>
      {taken ? children : null}
    </div>
  );
}
