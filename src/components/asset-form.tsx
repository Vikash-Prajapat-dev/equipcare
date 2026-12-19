import { getTranslations } from "next-intl/server";
import { AssetStatus, RiskClass, type Asset } from "@prisma/client";
import { saveAsset } from "@/app/(app)/assets/actions";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { db } from "@/lib/db";
import { dateInput } from "@/lib/format";
import { can } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/session";

/** The add and edit screen. The server checks everything again. */
export async function AssetForm({ user, asset }: { user: CurrentUser; asset?: Asset }) {
  const t = await getTranslations();
  // Archived records stay selectable on equipment that already uses them.
  const [categories, departments, vendors] = await Promise.all([
    db.category.findMany({ where: { OR: [{ active: true }, { id: asset?.categoryId }] }, orderBy: { name: "asc" } }),
    db.department.findMany({
      orderBy: { name: "asc" },
      include: { locations: { orderBy: { name: "asc" } } },
    }),
    db.vendor.findMany({ where: { OR: [{ active: true }, { id: asset?.vendorId ?? "" }] }, orderBy: { name: "asc" } }),
  ]);
  const usable = (departmentActive: boolean, location: { id: string; active: boolean }) =>
    location.id === asset?.locationId || (departmentActive && location.active);

  const mayDecommission = can(user.role, "assets:decommission");
  const statuses = Object.values(AssetStatus).filter(
    (status) => mayDecommission || (status !== "DECOMMISSIONED" && asset?.status !== "DECOMMISSIONED") || status === asset?.status,
  );
  const cost = asset?.costPaise != null ? (Number(asset.costPaise) / 100).toFixed(2).replace(/\.00$/, "") : "";

  return (
    <ActionForm action={saveAsset} className="max-w-md">
      {asset ? (
        <input type="hidden" name="id" value={asset.id} />
      ) : (
        <Field label={t("assets.tag")}>
          <Input name="tag" maxLength={32} placeholder={t("assets.tagAuto")} />
        </Field>
      )}
      <Field label={t("common.name")}>
        <Input name="name" required maxLength={120} defaultValue={asset?.name} />
      </Field>
      {(["make", "model", "serial"] as const).map((field) => (
        <Field key={field} label={t(`assets.${field}`)}>
          <Input name={field} maxLength={120} defaultValue={asset?.[field]} />
        </Field>
      ))}
      <Field label={t("assets.category")}>
        <Select name="categoryId" required defaultValue={asset?.categoryId ?? ""}>
          <option value="" disabled>
            {t("assets.choose")}
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("assets.location")}>
        <Select name="locationId" required defaultValue={asset?.locationId ?? ""}>
          <option value="" disabled>
            {t("assets.choose")}
          </option>
          {departments.map((department) => (
            <optgroup key={department.id} label={department.name}>
              {department.locations
                .filter((location) => usable(department.active, location))
                .map((location) => (
                  <option key={location.id} value={location.id}>
                    {department.name} · {location.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </Field>
      <Field label={t("assets.vendor")}>
        <Select name="vendorId" defaultValue={asset?.vendorId ?? ""}>
          <option value="">{t("common.none")}</option>
          {vendors.map((vendor) => (
            <option key={vendor.id} value={vendor.id}>
              {vendor.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("assets.risk")}>
        <Select name="riskClass" defaultValue={asset?.riskClass ?? ""} required={Boolean(asset)}>
          {!asset && <option value="">{t("assets.riskFromCategory")}</option>}
          {Object.values(RiskClass).map((risk) => (
            <option key={risk} value={risk}>
              {t(`risk.${risk}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("assets.status")}>
        <Select name="status" defaultValue={asset?.status ?? "IN_SERVICE"}>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {t(`assetStatus.${status}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("assets.purchaseDate")}>
        <Input type="date" name="purchaseDate" defaultValue={dateInput(asset?.purchaseDate ?? null)} />
      </Field>
      <Field label={t("assets.cost")}>
        <Input name="cost" inputMode="decimal" defaultValue={cost} />
      </Field>
      <Field label={t("assets.warrantyEnd")}>
        <Input type="date" name="warrantyEnd" defaultValue={dateInput(asset?.warrantyEnd ?? null)} />
      </Field>
      <Field label={t("assets.amcEnd")}>
        <Input type="date" name="amcEnd" defaultValue={dateInput(asset?.amcEnd ?? null)} />
      </Field>
      <Button type="submit" className="self-start">
        {t("common.save")}
      </Button>
    </ActionForm>
  );
}
