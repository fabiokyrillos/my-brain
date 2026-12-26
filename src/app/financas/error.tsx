"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { namedMonth } from "@/lib/finance";
import { DEFAULT_TIMEZONE, todayLocal } from "@/lib/time";
import { MoneyTabs } from "../views";

export default function Failed(failure: Failure) {
  const [asked, today] = [useSearchParams().get("mes") ?? "", todayLocal(DEFAULT_TIMEZONE)];
  const month = namedMonth(/^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : today.slice(0, 7), today);
  return <PageFailed {...failure} root title="Finanças" tabs={<MoneyTabs />} what={`Não consegui somar ${month} agora.`} safe="Seus lançamentos estão guardados." />;
}
