import { Icon, type IconName } from "./icons";

const off = "aria-disabled:opacity-60 disabled:opacity-60";
const base = `press inline-flex min-h-control items-center justify-center gap-2 rounded-full px-[min(1.25rem,5vw)] py-2 text-center desk:px-4 desk:py-1 text-body leading-tight font-semibold ${off}`;
/** Its corners are those of a pill of one line, also when its words take two. */
const small = `press inline-flex min-h-control items-center justify-center gap-1.5 rounded-[1.375rem] px-[min(1rem,4vw)] py-1.5 text-center desk:px-3 desk:py-1 text-label leading-tight font-semibold ${off}`;

/**
 * The looks of a button, for `<button>`, `SubmitButton` and links that act as one. Primary: the main action of a page,
 * one per page at most. Secondary: every other action, a form inside a page included. Tonal: a small action, beside a
 * heading, at the foot of a list or in a row. Danger: what deletes (`ConfirmButton`), and `armed` while its second press is
 * awaited. Text: a link inside a sentence, or the way back.
 */
export const button = {
  primary: `${base} bg-night text-on-night`,
  secondary: `${base} edge border-ink bg-card text-ink`,
  tonal: `${small} tonal`,
  danger: `${small} tonal text-danger`,
  armed: `${small} bg-danger text-card`,
  text: `press inline-flex min-h-control items-center gap-1.5 text-label underline underline-offset-4 ${off}`,
};
export type ButtonKind = keyof typeof button;

/** The sun icon inside a primary button. */
export const ButtonIcon = ({ name }: { name: IconName }) => <Icon name={name} size={20} stroke={2.6} className="text-sun" />;

/** The look of what is chosen among a few: a tab, a filter, a kind. */
export const pill = (on: boolean) =>
  `press relative inline-flex min-h-control shrink-0 items-center rounded-full border px-4 text-label desk:px-3 ${on ? "border-night bg-night text-on-night" : "border-control bg-card"}`;

/** A line of pills that goes past both margins of a phone. */
export const chipLine = "relative -mx-(--gutter) flex shrink-0 gap-2 overflow-x-auto px-(--gutter) py-1 [scrollbar-width:none]";
