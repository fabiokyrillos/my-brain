/** On a colour, a tonal button is that colour, darker. */
const shade = "[--tonal:color-mix(in_srgb,var(--color-ink)_9%,transparent)]";

/**
 * What a thing stands on: the one family of containers (docs/REDESIGN.md, 5.1). A list stands on the page itself (`ground`);
 * a set of figures, or one thing that is opened as a whole, is a `card`; a form inside a page, a table or side information a
 * `well`; the one hero of a screen a `panel`; what a person wrote a `paper`. The others are a card in the colours of what they say.
 */
const LOOKS = {
  ground: "",
  card: "rounded-card raised [--tonal:var(--color-sunken)]",
  // A list beside what the page is about: a card at the right of a computer, and on a phone the page itself.
  side: "wide:rounded-card wide:raised wide:[--tonal:var(--color-sunken)]",
  well: "rounded-field bg-sunken [--tonal:var(--color-well)]",
  // What is quiet on paper has its own quiet on night.
  panel: "rounded-panel bg-night text-on-night [--tonal:color-mix(in_srgb,var(--color-on-night)_16%,transparent)] [&_.text-muted]:text-on-night-muted",
  paper: `rounded-card bg-note ${shade}`,
  /** Where a file is let go, or chosen. */
  drop: "rounded-card border-2 border-dashed border-control bg-card data-hovering:border-ink data-hovering:bg-sunken",
  /** All of it is only foreseen: its words say so too. */
  forecast: `rounded-card foreseen ${shade}`,
  /** The one large yellow of a page: a trip that is near. All its text is in ink. */
  sun: "rounded-card bg-sun text-ink [&_.text-muted]:text-ink",
  /** The day has come. */
  today: `rounded-card border border-control bg-sun-tint ${shade}`,
  /** Something to be done about what it holds. */
  warning: `rounded-card bg-warning-tint ${shade}`,
};
const ROOM = { ground: "", card: "p-4 [--gutter:1rem]", side: "wide:p-4 wide:[--gutter:1rem]", well: "p-3 [--gutter:0.75rem]", panel: "p-6 [--gutter:1.5rem]", paper: "p-4", drop: "p-4", forecast: "p-4", sun: "p-4", today: "p-4", warning: "p-4" };
export type Ground = keyof typeof LOOKS;

/** What marks the chosen one of a list: an edge in ink, and a rule at its left. */
export const chosenEdge = "overflow-hidden border-ink before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:bg-night";
/** The focus of a link that takes all of a thing whose corners cut what passes them: drawn by the thing. Its link has no outline of its own. */
export const holdsFocus = "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ink";

/** What stands at the right of a list on a computer is a card there, and on a phone the page itself. */
export const sideCard = "wide:rounded-card wide:border wide:border-line wide:bg-card wide:shadow-e1 wide:p-4";
/** What a pressed pin tells: over the foot of the map on a phone, a card beside it on a computer. */
export const peekCard =
  "flex shrink-0 flex-col overflow-hidden border-line bg-card narrow:sticky narrow:bottom-(--bar) narrow:z-peek narrow:-mx-(--gutter) narrow:rounded-t-panel narrow:border-t narrow:shadow-e3 wide:w-90 wide:rounded-card wide:border";

type Props<T extends React.ElementType> = {
  as?: T;
  on?: Ground;
  /** Its padding, when it is not that of its kind. */
  room?: string;
  /** Pressed as a whole, by a link or a button in it that is a `stretch`. */
  pressable?: boolean;
  chosen?: boolean;
  className?: string;
};

export function Surface<T extends React.ElementType = "div">({ as, on = "card", room = ROOM[on], pressable = false, chosen = false, className = "", ...rest }: Props<T> & Omit<React.ComponentPropsWithRef<T>, keyof Props<T>>) {
  const Tag: React.ElementType = as ?? "div";
  return <Tag data-on={on} className={`${LOOKS[on]} ${room} ${pressable ? "answers relative" : ""} ${chosen ? chosenEdge : ""} ${className}`} {...rest} />;
}
