import { Columns } from "@/components/columns";
import { BarsShape, MapShape, MonthPanelShape } from "@/components/shapes";
import { MoneyLoading } from "./money-loading";

export default function Loading() {
  return (
    <MoneyLoading page="finanças">
      <Columns
        mixed
        left={
          <>
            <div className="narrow:order-1">
              <MonthPanelShape />
            </div>
            <div className="narrow:order-3">
              <BarsShape />
            </div>
          </>
        }
        right={
          <div className="narrow:order-2">
            <MapShape />
          </div>
        }
      />
    </MoneyLoading>
  );
}
