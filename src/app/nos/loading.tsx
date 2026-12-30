"use client";

import { useSearchParams } from "next/navigation";
import { PageLoading } from "@/components/loading";
import { CardsShape, FiguresShape, LineShape, PapersShape, PictureShape, RowsShape, SquaresShape, TextShape } from "@/components/shapes";
import { ALBUM } from "@/lib/trip-address";
import { UsHead } from "../heads";
import { lastInCards } from "./trip-looks";

/** What the address asks for, in its shape. */
function Shape({ params }: { params: URLSearchParams }) {
  const [view, list] = [params.get("ver"), params.get("lista")];
  if (view === "retrospectiva") {
    return (
      <>
        <TextShape lines={2} />
        <PapersShape papers={4} />
      </>
    );
  }
  if (view === "lugares" ? params.get("lugar") : params.get("cidade") && !params.get("dica") && !params.get("viagem")) {
    return (
      <>
        <LineShape look="segments" />
        <RowsShape rows={3} control />
      </>
    );
  }
  if (view !== "lugares" && params.get("dica")) {
    return (
      <>
        <TextShape lines={4} />
      </>
    );
  }
  if (view === "lugares") {
    return (
      <>
        <LineShape look="search" />
        {list === "mapa" ? (
          <PictureShape map />
        ) : (
          <>
            <RowsShape rows={3} lead="tile" control />
            <RowsShape rows={8} lead="tile" amount />
          </>
        )}
      </>
    );
  }
  if (params.get("viagem")) {
    if (params.get("aba") === "custos") {
      return (
        <>
          <FiguresShape />
          <RowsShape rows={4} amount bars />
        </>
      );
    }
    if (params.get("aba") === ALBUM) return <SquaresShape squares={12} />;
    if (params.get("aba")) return <RowsShape rows={6} control />;
    return (
      <>
        <RowsShape rows={3} lead="disc" />
        <RowsShape rows={4} lead="tile" />
      </>
    );
  }
  if (list === "cidades" && params.get("fotos") === "1") return <PictureShape />;
  if (list === "cidades") {
    return (
      <>
        <LineShape look="search" />
        <CardsShape cards={6} tiles head={false} />
      </>
    );
  }
  if (list === "paises") {
    return (
      <>
        <LineShape look="segments" />
        <PictureShape map />
        <RowsShape rows={4} lead="disc" />
      </>
    );
  }
  if (params.get("visao") === "custos") {
    return (
      <>
        <LineShape look="segments" />
        {lastInCards("custos") ? <CardsShape cards={6} tiles head={false} /> : <RowsShape rows={6} lead="tile" amount bars head={false} />}
      </>
    );
  }
  return (
    <>
      <span className="block h-64 rounded-panel bg-well" />
      <RowsShape rows={2} lead="tile" />
      {lastInCards("feitas") ? <CardsShape cards={6} tiles /> : <RowsShape rows={6} lead="tile" amount />}
    </>
  );
}

export default function Loading() {
  return (
    <PageLoading head={<UsHead />} page="nós">
      <Shape params={useSearchParams()} />
    </PageLoading>
  );
}
