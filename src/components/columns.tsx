/**
 * Two columns where the page has the room of a computer, else one after the other, far enough apart for lists that stand on the page itself. `wide`: the one that needs more room; `side`: the right one is what stands beside the page, 340 px of it, and stays in view while the left one scrolls.
 * `stays`: the left one stays in view while the right one scrolls. `mixed`: in one column the parts of both stand in the order of their own `narrow:order-*`; `among`: with those of what is beside it in a `Mixed`.
 */
export function Columns({ left, right, wide, side, stays, mixed, among }: { left: React.ReactNode; right: React.ReactNode; wide?: "right"; side?: boolean; stays?: boolean; mixed?: boolean; among?: boolean }) {
  if (!right) return left;
  const column = `flex min-w-0 flex-col gap-section ${mixed || among ? "narrow:contents" : ""}`;
  return (
    <div className={`flex flex-col gap-section wide:grid wide:items-start wide:gap-x-6 ${among ? "narrow:contents" : mixed ? "narrow:[reading-flow:flex-visual]" : ""} ${side ? "wide:grid-cols-[minmax(0,1fr)_21.25rem]" : wide ? "wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "wide:grid-cols-2"}`}>
      <div className={`${column} ${stays ? "wide:sticky wide:top-[calc(var(--top)+1rem)]" : ""}`}>{left}</div>
      <div className={`${column} ${side ? "wide:sticky wide:top-[calc(var(--top)+1rem)]" : ""}`}>{right}</div>
    </div>
  );
}

/** A page of `Columns` and `Thirds`, one under the other, whose parts are in one column in the order of their own `narrow:order-*`. */
export const Mixed = ({ children }: { children: React.ReactNode }) => <div className="flex flex-col gap-section narrow:[reading-flow:flex-visual]">{children}</div>;

/** Three columns where the page has room to spare; with less, the first beside the other two, one under the other. Inside a `Mixed`. */
export function Thirds({ children: [first, second, third] }: { children: [React.ReactNode, React.ReactNode, React.ReactNode] }) {
  const column = "flex min-w-0 flex-col gap-section narrow:contents";
  return (
    <div className="flex flex-col gap-section wide:grid wide:grid-cols-2 wide:grid-rows-[auto_1fr] wide:items-start wide:gap-x-6 broad:grid-cols-3 broad:grid-rows-1 narrow:contents">
      <div className={`${column} wide:row-span-2 broad:row-span-1`}>{first}</div>
      <div className={column}>{second}</div>
      <div className={column}>{third}</div>
    </div>
  );
}
