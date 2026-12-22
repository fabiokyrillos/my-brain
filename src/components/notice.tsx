import { Icon } from "./icons";

const KINDS = { warning: "bg-warning-tint text-warning", danger: "bg-danger-tint text-danger" };

/** Something the person should read: a warning, or what failed. */
export function Notice({ kind, role, children }: { kind: keyof typeof KINDS; role?: "status" | "alert"; children: React.ReactNode }) {
  return (
    <div role={role} className={`flex w-full items-start gap-2.5 rounded-card px-4 py-3 text-label wrap-anywhere ${KINDS[kind]}`}>
      <Icon name="warning" size={20} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
