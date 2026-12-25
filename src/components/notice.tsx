import { Icon } from "./icons";

const KINDS = {
  /** Something changed and can be acted on: a triangle, and a bar at the left. */
  warning: "border-l-3 border-warning-mark bg-warning-tint text-warning",
  /** It failed: an octagon, and an edge all around. */
  danger: "edge border-danger bg-danger-tint text-danger",
};

/** Something the person should read: a warning, or what failed. `action`: the one thing to do about it, in words, at its right. */
export function Notice({ kind, role, action, children }: { kind: keyof typeof KINDS; role?: "status" | "alert"; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div role={role} className={`flex w-full items-start gap-2.5 rounded-card px-[min(1rem,5vw)] py-3 text-label wrap-anywhere ${KINDS[kind]}`}>
      <Icon name={kind} size={20} />
      {action ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
          <div className="min-w-0 flex-1 basis-40">{children}</div>
          {/* As tall as a finger, without making the notice taller. */}
          <div className="-my-3 ml-auto max-w-full shrink-0">{action}</div>
        </div>
      ) : (
        <div className="min-w-0 flex-1">{children}</div>
      )}
    </div>
  );
}
