"use client";

import { Fragment } from "react";
import { type Order, type Ordered, putInOrder } from "@/lib/list-order";
import { Rows } from "@/components/block";
import { useKeptChoice } from "@/components/kept-choice";
import { OrderHeads } from "@/components/sort-head";

/** A line of the list, drawn by the server, with what it is put in order by. */
export type OrderedLine = Ordered & { id: string; line: React.ReactNode };

/** A list of rows under its three heads, which put it in order in the page: every line is there already. `kept`: the name that its order is kept by while the app is open; it starts by day. */
export function InOrder({ kept, label, lines }: { kept: string; label: string; lines: OrderedLine[] }) {
  const [order, put] = useKeptChoice<Order>(kept, "recente");
  return (
    <div className="flex flex-col">
      {lines.length > 1 ? <OrderHeads order={order} put={put} /> : null}
      <Rows label={label}>
        {putInOrder(lines, order, (l) => l).map((l) => (
          <Fragment key={l.id}>{l.line}</Fragment>
        ))}
      </Rows>
    </div>
  );
}
