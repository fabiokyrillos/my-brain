import { button } from "./button";
import { Icon, Spinner } from "./icons";

const KINDS = {
  /** What is good to know, and asks for nothing. */
  info: "bg-sunken text-ink [--tonal:var(--color-well)]",
  /** What is still to come: the look of a forecast. */
  forecast: "foreseen text-forecast",
  /** Something changed and can be acted on: a triangle, and a bar at the left. */
  warning: "border-l-3 border-warning-mark bg-warning-tint text-warning [--tonal:color-mix(in_srgb,var(--color-ink)_9%,transparent)]",
  /** It failed: an octagon, and an edge all around. */
  danger: "edge border-danger bg-danger-tint text-danger [--tonal:color-mix(in_srgb,var(--color-ink)_9%,transparent)]",
};
const ICONS = { info: "info", forecast: "clock", warning: "warning", danger: "danger" } as const;

/** Something the person should read: by its meaning. What only stands (a state that is there every day) is a `Badge` where it belongs, not a notice. `action`: the one thing to do about it, in words, at its right. */
export function Notice({ kind, id, role, action, children }: { kind: keyof typeof KINDS; id?: string; role?: "status" | "alert"; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id={id} role={role} className={`flex w-full items-start gap-2.5 rounded-card px-[min(1rem,5vw)] text-label wrap-anywhere ${action ? "py-1.5" : "py-3"} ${KINDS[kind]}`}>
      <Icon name={ICONS[kind]} size={20} className={action ? "mt-1.5" : ""} />
      {action ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
          <div className="min-w-0 flex-1 basis-40 py-1.5">{children}</div>
          {/* As tall as a finger: beside two lines it makes the notice no taller, and with no room for it there it stands under them. */}
          <div className="ml-auto max-w-full shrink-0">{action}</div>
        </div>
      ) : (
        <div className="min-w-0 flex-1">{children}</div>
      )}
    </div>
  );
}

/** The action of a notice about what failed: does it again. */
export const Again = ({ onPress, pending = false }: { onPress: () => void; pending?: boolean }) => (
  <button type="button" aria-disabled={pending} aria-busy={pending} onClick={() => !pending && onPress()} className={`text-ink ${button.tonal}`}>
    {pending ? <Spinner size={16} /> : null}
    Tentar de novo
  </button>
);
