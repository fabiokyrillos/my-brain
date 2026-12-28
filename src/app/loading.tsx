import { PageLoading } from "@/components/loading";
import { MoneyShape, PapersShape, PartShapes, RowsShape } from "@/components/shapes";
import { TodayBar, TodayHead } from "./heads";
import { Place, TodayGrid, place } from "./today-grid";

export default function Loading() {
  const head = (
    <>
      <TodayBar />
      <TodayGrid>
        <Place at={place.head(true, false)}>
          <TodayHead />
        </Place>
        <Place at={place.money(false)}>
          <PartShapes>
            <MoneyShape />
          </PartShapes>
        </Place>
      </TodayGrid>
    </>
  );
  return (
    <PageLoading head={head} page="hoje">
      <TodayGrid>
        <Place at={place.own}>
          <RowsShape rows={5} lead="disc" />
        </Place>
        <Place at={place.board}>
          <PapersShape papers={2} />
        </Place>
        <Place at={place.next}>
          <RowsShape rows={4} lead="disc" control />
        </Place>
      </TodayGrid>
    </PageLoading>
  );
}
