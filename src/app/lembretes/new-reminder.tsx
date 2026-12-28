"use client";

import { making } from "@/components/delete-form";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { createReminder, deleteReminder } from "./actions";
import { ReminderFields } from "./reminder-fields";

const make = making(createReminder, deleteReminder);

export const NewReminder = ({ tz }: { tz: string }) => (
  <NoticeForm action={make} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
    <ReminderFields tz={tz} />
  </NoticeForm>
);
