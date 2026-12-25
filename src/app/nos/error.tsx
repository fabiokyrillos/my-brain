"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { UsHead } from "../heads";

/** What the address asked for. */
function what(params: URLSearchParams) {
  const view = params.get("ver");
  if (view === "retrospectiva") return "a retrospectiva";
  if (view === "lugares") return params.get("lugar") ? "este lugar" : "os lugares";
  if (params.get("viagem")) return "esta viagem";
  if (params.get("dica")) return "esta dica";
  if (params.get("cidade")) return "esta cidade";
  const list = params.get("lista");
  return list === "cidades" ? "as cidades" : list === "paises" ? "onde vocês já estiveram" : "as viagens";
}

export default function Failed(failure: Failure) {
  const params = useSearchParams();
  const unnamed = params.get("dica") ? "Dica" : params.get("cidade") ? "Cidade" : "Viagem";
  return <PageFailed {...failure} head={<UsHead unnamed={unnamed} />} what={what(params)} />;
}
