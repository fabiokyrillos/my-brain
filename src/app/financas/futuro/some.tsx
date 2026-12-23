import { Rows } from "@/components/block";
import { Fold } from "@/components/disclosure";

/** Some rows, the `first` of them, and the others behind a control. */
export function Some<T>({ all, first, label, children }: { all: T[]; first: number; label: `Ver ${string}`; children: (one: T) => React.ReactNode }) {
  return (
    <>
      <Rows>{all.slice(0, first).map(children)}</Rows>
      {all.length > first ? (
        <Fold list rest label={label}>
          <Rows>{all.slice(first).map(children)}</Rows>
        </Fold>
      ) : null}
    </>
  );
}
