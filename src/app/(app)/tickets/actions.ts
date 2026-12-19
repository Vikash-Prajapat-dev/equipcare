"use server";

import type { ActionState } from "@/components/action-form";
import { runAction } from "@/lib/action";
import { updateTicket } from "@/lib/ticket-service";

export async function saveTicket(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("tickets:work", (user, ip) => updateTicket(user, Object.fromEntries(formData), ip));
}
