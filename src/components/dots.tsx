/** Three dots, one after the other: an answer is on its way. Still under `prefers-reduced-motion`. */
export const Dots = ({ className, dot = "size-2" }: { className?: string; dot?: string }) => (
  <span aria-hidden data-dots className={`flex shrink-0 items-center gap-1 ${className ?? ""}`}>
    {[0, 1, 2].map((n) => (
      <span key={n} className={`${dot} animate-dot rounded-full bg-current`} style={{ animationDelay: `${n * 200}ms` }} />
    ))}
  </span>
);
