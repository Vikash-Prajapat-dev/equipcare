"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { locales, LOCALE_COOKIE } from "./config";

const localeSchema = z.enum(locales);

// Open to everyone: it only stores the visitor's own language choice.
export async function setLocale(formData: FormData): Promise<void> {
  const parsed = localeSchema.safeParse(formData.get("locale"));
  if (!parsed.success) return;
  (await cookies()).set(LOCALE_COOKIE, parsed.data, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
  });
}
