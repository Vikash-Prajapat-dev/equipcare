import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { signOut } from "@/auth";
import { ActionForm, type ActionState } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { FormError, runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { refuseInDemo } from "@/lib/demo";
import { hashPassword, passwordSchema, verifyPassword } from "@/lib/passwords";
import { createRateLimiter } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

// Stops someone at an unlocked computer from guessing the current password.
const attempts = createRateLimiter(5, 15 * 60 * 1000);

async function changePassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  "use server";
  const result = await runAction("account:manage", async (user, ip) => {
    refuseInDemo();
    if (attempts.isBlocked(user.id)) throw new FormError("rate_limited");
    const next = passwordSchema.safeParse(formData.get("password"));
    if (!next.success) throw new FormError("password_rules");
    const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(String(formData.get("current") ?? ""), passwordHash))) {
      attempts.hit(user.id);
      throw new FormError("wrong_password");
    }
    // A new session version signs out every device.
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(next.data), sessionVersion: { increment: 1 } },
    });
    await audit(db, { actorUserId: user.id, action: "user.password", entity: "user", entityId: user.id, ip });
  });
  if (result.error) return result;
  await signOut({ redirect: false });
  redirect("/login");
}

export default async function AccountPage() {
  await requireUser("account:manage");
  const t = await getTranslations();

  return (
    <>
      <h1 className="text-2xl font-bold">{t("account.title")}</h1>
      <p className="text-muted-foreground">{t("account.note")}</p>
      <ActionForm action={changePassword} className="max-w-sm">
        <Field label={t("account.current")}>
          <Input name="current" type="password" autoComplete="current-password" required />
        </Field>
        <Field label={t("account.new")}>
          <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </Field>
        <Button type="submit">{t("common.save")}</Button>
      </ActionForm>
    </>
  );
}
