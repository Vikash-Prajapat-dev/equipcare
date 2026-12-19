import { getTranslations } from "next-intl/server";
import type { Vendor } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { SetupItem } from "@/components/setup-item";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { saveVendor, setArchived } from "../actions";

async function VendorForm({ vendor }: { vendor?: Vendor }) {
  const t = await getTranslations();
  return (
    <ActionForm action={saveVendor} resetOnSuccess={!vendor} className="max-w-sm">
      {vendor && <input type="hidden" name="id" value={vendor.id} />}
      <Field label={t("common.name")}>
        <Input name="name" defaultValue={vendor?.name} required maxLength={120} />
      </Field>
      <Field label={t("common.phone")}>
        <Input name="phone" type="tel" defaultValue={vendor?.phone} maxLength={30} />
      </Field>
      <Field label={t("vendors.email")}>
        <Input name="email" type="email" defaultValue={vendor?.email ?? ""} />
      </Field>
      <Field label={t("vendors.notes")}>
        <Input name="notes" defaultValue={vendor?.notes ?? ""} maxLength={500} />
      </Field>
      <Button type="submit" className="self-start">
        {vendor ? t("common.save") : t("common.add")}
      </Button>
    </ActionForm>
  );
}

export default async function VendorsPage() {
  await requireUser("setup:manage");
  const t = await getTranslations();
  const vendors = await db.vendor.findMany({ orderBy: { name: "asc" } });

  return (
    <>
      <h1 className="text-2xl font-bold">{t("nav.vendors")}</h1>
      <VendorForm />
      <ul className="flex flex-col gap-2">
        {vendors.map((vendor) => (
          <SetupItem
            key={vendor.id}
            id={vendor.id}
            entity="vendor"
            title={vendor.name}
            detail={[vendor.phone, vendor.email].filter(Boolean).join(" · ")}
            active={vendor.active}
            archive={setArchived}
          >
            <VendorForm vendor={vendor} />
          </SetupItem>
        ))}
      </ul>
    </>
  );
}
