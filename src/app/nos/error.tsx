"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { UsHead } from "../heads";

/** What the address asked for, and what of it is safe. */
function what(params: URLSearchParams): { what: string; safe: string } {
  const view = params.get("ver");
  if (view === "retrospectiva") return params.get("parte") === "numeros" ? { what: "Não consegui somar o ano agora.", safe: "O que vocês guardaram continua aqui." } : { what: "Não consegui abrir os momentos agora.", safe: "Eles estão guardados." };
  if (view === "lugares") return params.get("lugar") ? { what: "Não consegui abrir este lugar.", safe: "As visitas e as fotos estão guardadas." } : { what: "Não consegui ler os lugares.", safe: "Eles estão guardados, com as visitas." };
  if (params.get("viagem")) return { what: "Não consegui abrir esta viagem.", safe: "O roteiro, as reservas e o checklist estão guardados." };
  if (params.get("dica")) return { what: "Não consegui abrir esta dica.", safe: "Ela está guardada, com as fotos." };
  if (params.get("cidade")) return { what: "Não consegui abrir esta cidade.", safe: "As dicas estão guardadas." };
  const list = params.get("lista");
  if (list === "cidades") return { what: "Não consegui ler as cidades.", safe: "Elas estão guardadas, com as dicas." };
  return list === "paises" ? { what: "Não consegui ler onde vocês já estiveram.", safe: "As marcas estão guardadas." } : { what: "Não consegui ler as viagens.", safe: "Elas estão guardadas." };
}

export default function Failed(failure: Failure) {
  const params = useSearchParams();
  const unnamed = params.get("ver") === "lugares" ? "Lugar" : params.get("dica") ? "Dica" : params.get("cidade") ? "Cidade" : "Viagem";
  return <PageFailed {...failure} head={<UsHead unnamed={unnamed} />} {...what(params)} />;
}
