"use server";

import { type TotalRow, totals, yearRange } from "@/lib/finance";
import { requireSession } from "@/lib/session";

/** What was spent in each category of a year, until today, for the ones that the page did not show; null when it could not be read. */
export async function yearCategories(year: number): Promise<TotalRow[] | null> {
  const { supabase: db } = await requireSession();
  if (!Number.isInteger(year) || year < 1900 || year > 2199) return null;
  try {
    return await totals(db, { ...yearRange(year), kind: "expense", category: null, method: null, query: null }, "category");
  } catch (error) {
    console.error(error);
    return null;
  }
}
