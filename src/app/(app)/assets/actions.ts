"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { runAction } from "@/lib/action";
import { createAsset, updateAsset } from "@/lib/assets";

/** Adds equipment when the form has no id, otherwise edits it. */
export async function saveAsset(_state: ActionState, formData: FormData): Promise<ActionState> {
  let target = "";
  const state = await runAction("assets:edit", async (user, ip) => {
    const input = Object.fromEntries(formData);
    if (typeof input.id === "string" && input.id) {
      await updateAsset(user, input, ip);
      target = input.id;
    } else {
      target = (await createAsset(user, input, ip)).id;
    }
  });
  if (state.ok) redirect(`/assets/${target}`);
  return state;
}
