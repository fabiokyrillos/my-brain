import { Icon, type IconName } from "./icons";

const base = "press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-[min(1.25rem,5.5vw)] py-2 text-center text-body leading-tight font-semibold aria-disabled:opacity-60 disabled:opacity-60";

/**
 * The looks of a button, for `<button>`, `SubmitButton` and links that act as one. Primary: the main action of a page,
 * one per page at most. Secondary: every other action, a form inside a page included. Text: a link or a small action.
 */
export const button = {
  primary: `${base} bg-night text-on-night`,
  secondary: `${base} edge border-ink bg-card text-ink`,
  text: "press inline-flex min-h-11 items-center gap-1.5 text-label underline underline-offset-4 aria-disabled:opacity-60 disabled:opacity-60",
};
export type ButtonKind = keyof typeof button;

/** The sun icon inside a primary button. */
export const ButtonIcon = ({ name }: { name: IconName }) => <Icon name={name} size={20} stroke={2.6} className="text-sun" />;

/** The look of what is chosen among a few: a tab, a filter, a kind. */
export const pill = (on: boolean) =>
  `press relative inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-label ${on ? "border-night bg-night text-on-night" : "border-control bg-card"}`;
