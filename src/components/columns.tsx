/**
 * Two columns where the page has the room of a computer, else one after the other, far enough apart for lists that stand on the page itself. `wide`: the one that needs more room; `side`: the right one is what stands beside the page, 340 px of it, and stays in view while the left one scrolls.
 * `stays`: the left one stays in view while the right one scrolls. `mixed`: in one column the parts of both stand in the order of their own `narrow:order-*`.
 * `below`: what takes the width of both, under them.
 */
export function Columns({ left, right, below, wide, side, stays, mixed }: { left: React.ReactNode; right: React.ReactNode; below?: React.ReactNode; wide?: "left" | "right"; side?: boolean; stays?: boolean; mixed?: boolean }) {
  if (!right && !below) return left;
  const column = `flex min-w-0 flex-col gap-section ${mixed ? "narrow:contents" : ""}`;
  return (
    <div className={`flex flex-col gap-section wide:grid wide:items-start wide:gap-x-6 ${mixed ? "narrow:[reading-flow:flex-visual]" : ""} ${side ? "wide:grid-cols-[minmax(0,1fr)_21.25rem]" : wide === "left" ? "wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : wide ? "wide:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "wide:grid-cols-2"}`}>
      <div className={`${column} ${stays ? "wide:sticky wide:top-[calc(var(--top)+1rem)]" : ""}`}>{left}</div>
      <div className={`${column} ${side ? "wide:sticky wide:top-[calc(var(--top)+1rem)]" : ""}`}>{right}</div>
      {below ? <div className={`${column} wide:col-span-2`}>{below}</div> : null}
    </div>
  );
}

/** Three columns where the page has room to spare; with less, the first beside the other two, one under the other; and all three so on a phone. */
export function Thirds({ children: [first, second, third] }: { children: [React.ReactNode, React.ReactNode, React.ReactNode] }) {
  const column = "flex min-w-0 flex-col gap-section";
  return (
    <div className="flex flex-col gap-section wide:grid wide:grid-cols-2 wide:grid-rows-[auto_1fr] wide:items-start wide:gap-x-6 broad:grid-cols-3 broad:grid-rows-1">
      <div className={`${column} wide:row-span-2 broad:row-span-1`}>{first}</div>
      <div className={column}>{second}</div>
      <div className={column}>{third}</div>
    </div>
  );
}

/** `tall`: it has a column of its own, the first or the second; the others stand one under the other in the last one. `phone`: not on a computer; `desk`: only there. */
export type Part = { key: string; tall?: 1 | 2; only?: "desk" | "phone"; is: React.ReactNode };

/**
 * The parts of a page in the order in which a phone has them, which is that of the page itself, so that it is also the one
 * that is heard. On a computer each has its place in the columns: two, the wider one first (all of the width when there is nothing for the other), or `three` as in `Thirds`.
 */
export function Placed({ three = false, parts: all }: { three?: boolean; parts: Part[] }) {
  // A row for what is not there would have its gap.
  const parts = all.filter((p) => p.is);
  const last = parts.filter((p) => !p.tall);
  const second = three && parts.some((p) => p.tall === 2) ? 1 : 0;
  // The row at the foot takes what is left over, so that no gap opens between two parts.
  const rows = (n: number) => (n > 1 ? `repeat(${n - 1}, auto) 1fr` : "auto");
  const [two, wider] = [last.length + second, last.length];
  return (
    <div
      style={{ "--rows": rows(two), "--rows-broad": rows(wider) } as React.CSSProperties}
      className={`flex flex-col gap-section wide:grid wide:grid-rows-(--rows) wide:items-start wide:gap-x-6 ${three ? "wide:grid-cols-2 broad:grid-cols-3 broad:grid-rows-(--rows-broad)" : last.length > 0 ? "wide:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "wide:grid-cols-1"}`}
    >
      {parts.map((p) => {
        const row = last.indexOf(p) + 1;
        const at =
          p.tall === 1
            ? "wide:col-start-1 wide:row-[1/-1]"
            : p.tall === 2
              ? "wide:col-start-2 wide:row-start-1 broad:row-[1/-1]"
              : `wide:col-start-2 wide:row-start-(--row) ${three ? "broad:col-start-3 broad:row-start-(--row-broad)" : ""}`;
        return (
          <div key={p.key} style={{ "--row": row + second, "--row-broad": row } as React.CSSProperties} className={`flex min-w-0 flex-col gap-section empty:hidden ${at} ${p.only === "desk" ? "phone:hidden" : p.only === "phone" ? "desk:hidden" : ""}`}>
            {p.is}
          </div>
        );
      })}
    </div>
  );
}
