/** How far something is, as a line: always beside the same thing in words. `thin`: in a row of a list. */
export function Bar({ done, total, thin = false }: { done: number; total: number; thin?: boolean }) {
  const height = thin ? "h-1" : "h-2";
  return (
    <div aria-hidden className={`w-full rounded-full track ${height}`}>
      <div className={`rounded-full bg-night transition-[width] duration-base ${height}`} style={{ width: total > 0 ? `${(done / total) * 100}%` : 0 }} />
    </div>
  );
}

/** A whole in two parts, what is done and what is still to come: always over the same two in words. */
export function TwoPartBar({ done, rest }: { done: number; rest: number }) {
  return (
    <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
      {done > 0 ? <span className="min-w-2 basis-0 bg-night" style={{ flexGrow: done }} /> : null}
      {rest > 0 ? <span className="min-w-2 basis-0 bg-control" style={{ flexGrow: rest }} /> : null}
    </div>
  );
}
