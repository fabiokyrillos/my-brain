"use client";

import { useSearchParams } from "next/navigation";
import { PageLoading } from "@/components/loading";
import { FormShape, LineShape, PapersShape, RowsShape, TextShape } from "@/components/shapes";
import { EntriesHead } from "../heads";

/** The list; where there is no room for both, the record that is open or the form of a new one. */
export default function Loading() {
  const params = useSearchParams();
  const [one, form] = [Boolean(params.get("id")), Boolean(params.get("novo"))];
  return (
    <PageLoading head={<EntriesHead />} page={one ? "o registro" : "os registros"}>
      {one || form ? (
        <div className="flex flex-col gap-section wide:hidden">
          {one ? (
            <>
              <TextShape lines={1} />
              <PapersShape papers={1} />
              <RowsShape rows={2} lead="tile" />
            </>
          ) : (
            <FormShape fields={4} tall />
          )}
        </div>
      ) : null}
      <div className={`flex flex-col gap-section ${one || form ? "narrow:hidden" : ""}`}>
        <LineShape look="search" />
        <RowsShape rows={3} lead="tile" />
        <RowsShape rows={4} lead="tile" />
      </div>
    </PageLoading>
  );
}
