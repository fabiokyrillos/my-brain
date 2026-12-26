"use client";

import { useSearchParams } from "next/navigation";
import { PageLoading } from "@/components/loading";
import { CardsShape, FiguresShape, LineShape, PapersShape, PictureShape, RowsShape, TextShape } from "@/components/shapes";
import { UsHead } from "../heads";

/** What the address asks for, in its shape. */
function Shape({ params }: { params: URLSearchParams }) {
  const [view, list] = [params.get("ver"), params.get("lista")];
  if (view === "retrospectiva") {
    return (
      <>
        <LineShape look="segments" />
        <LineShape look="segments" />
        {params.get("parte") === "numeros" ? (
          <>
            <FiguresShape figures={2} beside />
            <RowsShape rows={4} amount />
          </>
        ) : (
          <PapersShape papers={4} />
        )}
      </>
    );
  }
  if (view === "lugares" ? params.get("lugar") : params.get("cidade") || params.get("dica")) {
    return (
      <>
        <PictureShape />
        <TextShape lines={3} />
        <RowsShape rows={3} control />
      </>
    );
  }
  if (view === "lugares") {
    return (
      <>
        <LineShape look="segments" />
        <LineShape look="search" />
        {list === "mapa" ? <PictureShape map /> : <CardsShape cards={4} />}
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
    if (params.get("aba")) return <RowsShape rows={6} control />;
    return (
      <>
        <PictureShape />
        <TextShape />
        <RowsShape rows={3} lead="tile" head={false} />
      </>
    );
  }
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
  const trips = params.get("visao");
  return (
    <>
      <LineShape look="segments" />
      {trips === "custos" ? <RowsShape rows={5} amount bars /> : trips === "mapa" ? <PictureShape map /> : <CardsShape cards={3} />}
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
