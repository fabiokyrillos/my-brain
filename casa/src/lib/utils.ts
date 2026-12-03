import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const parseDateToLocal = (dateString: string) => {
  const [datePart] = dateString.split("T");
  if (!datePart) return new Date(dateString);
  const [yearStr, monthStr = "1", dayStr = "1"] = datePart.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
    return new Date(dateString);
  }
  return new Date(year, month - 1, day);
};
