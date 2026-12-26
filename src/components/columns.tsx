/**
 * Two columns where the page has the room of a computer, else one after the other, far enough apart for lists that stand on the page itself. `wide`: the one that needs more room; `side`: the right one is what stands beside the page, 340 px of it, and stays in view while the left one scrolls.
 * `stays`: the left one stays in view while the right one scrolls. `mixed`: in one column the parts of both stand in the order of their own `narrow:order-*`.
 */
export function Columns({ left, right, wide, side, stays, mixed }: { left: React.ReactNode; right: React.ReactNode; wide?: "right"; side?: boolean; stays?: boolean; mixed?: boolean }) {
  if (!right) return left;
  const column = `flex min-w-0 flex-col gap-6 ${mixed ? "narrow:contents" : ""}`;
  return (
    <div className={`flex flex-col gap-6 wide:grid wide:items-start wide:gap-x-10 ${mixed ? "narrow:[reading-flow:flex-visual]" : ""} ${side ? "wide:grid-cols-[minmax(0,1fr)_21.25rem]" : wide ? "wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "wide:grid-cols-2"}`}>
      <div className={`${column} ${stays ? "wide:sticky wide:top-8" : ""}`}>{left}</div>
      <div className={`${column} ${side ? "wide:sticky wide:top-8" : ""}`}>{right}</div>
    </div>
  );
}
