"use client";

import type { NoticeAction } from "@/components/notice-form";
import { deleteReminder, restoreReminder } from "./actions";

/** "Excluir" of a reminder, with its way back. */
export const removeReminder: NoticeAction = async (_, form) => {
  const answer = await deleteReminder(null, form);
  if (typeof answer === "string") return answer;
  const { was } = answer;
  return { done: { text: "Excluído.", removed: true, ...(was && { undo: () => restoreReminder(was) }) } };
};
