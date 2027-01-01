import { PageLoading } from "@/components/loading";
import { WeekShape } from "@/components/shapes";
import { TodayBar, TodayHead } from "../heads";
import { PaperShape, TileShape, Tiles, TodayColumns } from "./layout-parts";

/** Of "Hoje" alone, which is why both are in a folder of their own: "Entrar" would show it first. Its sun comes with the page, which knows how high it is. */
export default function Loading() {
  const head = (
    <>
      <TodayBar />
      <TodayHead />
    </>
  );
  return (
    <PageLoading head={head} page="hoje">
      <TodayColumns
        side={
          <>
            <Tiles>
              <TileShape />
            </Tiles>
            <PaperShape />
          </>
        }
      >
        <WeekShape rows={5} />
      </TodayColumns>
    </PageLoading>
  );
}
