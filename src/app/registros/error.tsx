"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { EntriesHead } from "../heads";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} head={<EntriesHead unnamed="Registro" />} {...(useSearchParams().get("id") ? { what: "Não consegui abrir este registro.", safe: "Ele está guardado, com os seus anexos." } : { what: "Não consegui ler os registros.", safe: "Eles estão guardados." })} />;
}
