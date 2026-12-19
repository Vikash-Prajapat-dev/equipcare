"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { idSchema, runAction } from "@/lib/action";
import { createCategorySchedules, createSchedule, stopSchedule, updateSchedule } from "@/lib/maintenance";

/** Adds a schedule when the form has no id, otherwise edits it. */
export async function saveSchedule(_state: ActionState, formData: FormData): Promise<ActionState> {
  const input = Object.fromEntries(formData);
  const state = await runAction("maintenance:work", async (user, ip) => {
    if (input.id) await updateSchedule(user, input, ip);
    else await createSchedule(user, input, ip);
  });
  if (state.ok) redirect(`/assets/${String(input.assetId)}`);
  return state;
}

export async function endSchedule(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("maintenance:work", (user, ip) => stopSchedule(user, idSchema.parse(formData.get("id")), ip));
}

export async function saveCategorySchedules(_state: ActionState, formData: FormData): Promise<ActionState> {
  let created = 0;
  const state = await runAction("maintenance:work", async (user, ip) => {
    created = await createCategorySchedules(user, Object.fromEntries(formData), ip);
  });
  if (state.ok) redirect(`/maintenance?created=${created}`);
  return state;
}
