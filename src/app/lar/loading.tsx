"use client";

import { useSearchParams } from "next/navigation";
import { Columns } from "@/components/columns";
import { PageLoading } from "@/components/loading";
import { QuietShape, RowsShape, WeekShape } from "@/components/shapes";
import { HouseTabs } from "../views";

export default function Loading() {
  const view = useSearchParams().get("ver");
  return (
    <PageLoading root title="Casa" more={view === "datas" ? [] : undefined} page={view === "compras" ? "a lista de compras" : view === "datas" ? "as datas" : "as tarefas"} tabs={<HouseTabs />}>
      {view === "compras" ? (
        <RowsShape rows={8} lead="disc" />
      ) : view === "datas" ? (
        <>
          <RowsShape on="card" rows={1} head={false} />
          <RowsShape rows={5} lead="tile" />
          <RowsShape rows={3} lead="tile" />
        </>
      ) : (
        <Columns wide="left" left={<WeekShape rows={4} />} right={<QuietShape rows={4} />} />
      )}
    </PageLoading>
  );
}
