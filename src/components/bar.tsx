/** How far something is, as a line: always beside the same thing in words. `thin`: in a row of a list. */
export function Bar({ done, total, thin = false }: { done: number; total: number; thin?: boolean }) {
  const height = thin ? "h-1" : "h-2";
  return (
    <div aria-hidden className={`w-full rounded-full bg-line ${height}`}>
      <div className={`rounded-full bg-ink transition-[width] ${height}`} style={{ width: total > 0 ? `${(done / total) * 100}%` : 0 }} />
    </div>
  );
}
