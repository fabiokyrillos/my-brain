"use client";

import { useSearchParams } from "next/navigation";
import { PageLoading } from "@/components/loading";
import { PictureShape, RowsShape } from "@/components/shapes";
import { HouseTabs } from "../views";

export default function Loading() {
  const view = useSearchParams().get("ver");
  return (
    <PageLoading root title="Casa" more={view === "datas" ? [] : undefined} page={view === "compras" ? "a lista de compras" : view === "datas" ? "as datas" : "as tarefas"} tabs={<HouseTabs />}>
      {view === "compras" ? (
        <RowsShape rows={8} lead="disc" />
      ) : view === "datas" ? (
        <>
          <PictureShape />
          <RowsShape rows={4} control />
          <RowsShape rows={3} control />
        </>
      ) : (
        <>
          <RowsShape rows={5} lead="disc" control />
          <RowsShape rows={2} amount on="card" />
        </>
      )}
    </PageLoading>
  );
}
