"use client";

import { type Failure, PageFailed } from "@/components/page-failed";
import { MoneyTabs } from "../../views";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} root title="Finanças" tabs={<MoneyTabs />} what="Não consegui abrir os lançamentos agora." safe="Eles estão guardados." />;
}
