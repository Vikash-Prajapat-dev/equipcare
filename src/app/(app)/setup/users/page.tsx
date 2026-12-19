import { getTranslations } from "next-intl/server";
import { Role } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { createUser, erasePersonalData, resetPassword, setUserActive, updateUser } from "./actions";

interface Row {
  id: string;
  name: string;
  phone: string;
  role: Role;
  departmentId: string | null;
}

async function DetailFields({ user, departments }: { user?: Row; departments: { id: string; name: string }[] }) {
  const t = await getTranslations();
  return (
    <>
      <Field label={t("common.name")}>
        <Input name="name" defaultValue={user?.name} required maxLength={120} />
      </Field>
      <Field label={t("common.phone")}>
        <Input name="phone" type="tel" inputMode="tel" defaultValue={user?.phone} required />
      </Field>
      <Field label={t("users.role")}>
        <Select name="role" defaultValue={user?.role ?? "ENGINEER"}>
          {Object.values(Role).map((role) => (
            <option key={role} value={role}>
              {t(`roles.${role}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("users.department")}>
        <Select name="departmentId" defaultValue={user?.departmentId ?? ""}>
          <option value="">{t("common.none")}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
    </>
  );
}

export default async function UsersPage() {
  const me = await requireUser("users:manage");
  const t = await getTranslations();
  const [users, departments] = await Promise.all([
    db.user.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
      select: { id: true, name: true, phone: true, role: true, departmentId: true, active: true },
    }),
    db.department.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const passwordInput = <Input name="password" type="password" autoComplete="new-password" minLength={8} required />;

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.users")}</h1>
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer font-medium">{t("users.new")}</summary>
        <ActionForm action={createUser} resetOnSuccess className="mt-3 max-w-sm">
          <DetailFields departments={departments} />
          <Field label={t("common.password")}>{passwordInput}</Field>
          <Button type="submit" className="self-start">
            {t("common.add")}
          </Button>
        </ActionForm>
      </details>
      <ul className="flex flex-col gap-2">
        {users.map((user) => {
          const erased = user.phone.startsWith("removed-");
          return (
            <li key={user.id} className="rounded-lg border border-border p-3">
              <details>
                <summary className="cursor-pointer py-1">
                  <span className={user.active ? "font-medium" : "font-medium text-muted-foreground line-through"}>
                    {user.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {[t(`roles.${user.role}`), erased ? "" : user.phone, user.active ? "" : t("users.inactive")]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </summary>
                <a href={`/api/export/users/${user.id}`} download className="block py-2 text-sm text-primary underline">
                  {t("users.download")}
                </a>
                {!erased && (
                  <div className="mt-3 flex max-w-sm flex-col gap-5">
                    <ActionForm action={updateUser}>
                      <input type="hidden" name="id" value={user.id} />
                      <DetailFields user={user} departments={departments} />
                      <Button type="submit" size="sm" className="self-start">
                        {t("common.save")}
                      </Button>
                    </ActionForm>
                    {user.id !== me.id && (
                      <>
                        <ActionForm action={resetPassword} resetOnSuccess>
                          <input type="hidden" name="id" value={user.id} />
                          <Field label={t("users.newPassword")}>{passwordInput}</Field>
                          <Button type="submit" size="sm" variant="outline" className="self-start">
                            {t("users.resetPassword")}
                          </Button>
                        </ActionForm>
                        <ActionForm action={setUserActive}>
                          <input type="hidden" name="id" value={user.id} />
                          <input type="hidden" name="active" value={String(!user.active)} />
                          <Button type="submit" size="sm" variant="outline" className="self-start">
                            {user.active ? t("users.deactivate") : t("users.activate")}
                          </Button>
                        </ActionForm>
                        <ActionForm action={erasePersonalData}>
                          <input type="hidden" name="id" value={user.id} />
                          <label className="flex items-start gap-2 text-sm">
                            <input type="checkbox" name="confirm" className="mt-1" />
                            {t("users.eraseConfirm")}
                          </label>
                          <Button type="submit" size="sm" variant="outline" className="self-start text-destructive">
                            {t("users.erase")}
                          </Button>
                        </ActionForm>
                      </>
                    )}
                  </div>
                )}
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
