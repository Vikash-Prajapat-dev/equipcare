"use server";

import { redirect } from "next/navigation";
import { AuthError, CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";
import type { ActionState } from "@/components/action-form";

// Public: this is the way in.
export async function logIn(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await signIn("credentials", {
      phone: String(formData.get("phone") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === "rate_limited") return { error: "rate_limited" };
    if (error instanceof AuthError) return { error: "invalid_login" };
    throw error;
  }
  redirect("/dashboard");
}

export async function logOut(): Promise<void> {
  await signOut({ redirect: false });
  redirect("/login");
}
