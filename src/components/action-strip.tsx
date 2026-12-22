/**
 * The main action of a form page on a phone, in a white band right above the bar. It is sticky, not fixed: what comes
 * before it ends above it, whatever its height. On a computer it is just the end of the form.
 */
export function ActionStrip({ children }: { children: React.ReactNode }) {
  return (
    <div data-strip className="sticky bottom-(--bar) z-10 -mx-(--gutter) mt-auto flex flex-col gap-2.5 border-t border-line bg-white px-(--gutter) py-2.5 lg:static lg:mx-0 lg:mt-0 lg:items-end lg:border-0 lg:px-0">
      {children}
    </div>
  );
}
