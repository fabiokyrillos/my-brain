import { Icon } from "./icons";
import { WorkButton } from "./submit-button";

/** What did not come, in the first person, `children` (what is safe) and "Tentar de novo": the one look of a read that failed, of a page or of a part of it. `quiet`: one line, for what the page is whole without. */
export function Lost({ what, pending, onRetry, quiet = false, children }: { what: React.ReactNode; pending: boolean; onRetry: () => void; quiet?: boolean; children?: React.ReactNode }) {
  if (quiet)
    return (
      <div data-lost className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p role="status" className="min-w-0 flex-1 basis-40 text-label wrap-anywhere text-muted">
          {what}
        </p>
        <WorkButton kind="tonal" pending={pending} onClick={onRetry}>
          Tentar de novo
        </WorkButton>
      </div>
    );
  return (
    <div data-lost className="flex flex-col items-start gap-3 rounded-card border border-danger bg-danger-tint p-4 [--tonal:color-mix(in_srgb,var(--color-ink)_9%,transparent)]">
      <div role="alert" className="flex w-full items-start gap-2.5">
        <Icon name="danger" size={20} className="mt-0.5 text-danger" />
        <div className="min-w-0 flex-1 wrap-anywhere">
          <p className="font-semibold text-danger">{what}</p>
          {children ? <p className="text-label">{children}</p> : null}
        </div>
      </div>
      <WorkButton pending={pending} onClick={onRetry}>
        Tentar de novo
      </WorkButton>
    </div>
  );
}
