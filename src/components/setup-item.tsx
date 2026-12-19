import { getTranslations } from "next-intl/server";
import { ActionForm, type FormAction } from "@/components/action-form";
import { Button } from "@/components/ui/button";

/** One row of a setup list: its name, an edit form and an archive button. */
export async function SetupItem({
  id,
  entity,
  title,
  detail,
  active,
  archive,
  children,
}: {
  id: string;
  entity: string;
  title: string;
  detail?: string;
  active: boolean;
  archive: FormAction;
  children: React.ReactNode;
}) {
  const t = await getTranslations("common");

  return (
    <li className="rounded-lg border border-border p-3">
      <details>
        <summary className="cursor-pointer py-1">
          <span className={active ? "font-medium" : "font-medium text-muted-foreground line-through"}>{title}</span>
          {!active && <span className="ml-2 text-sm text-muted-foreground">{t("archived")}</span>}
          {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {children}
          <ActionForm action={archive}>
            <input type="hidden" name="entity" value={entity} />
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="active" value={String(!active)} />
            <Button type="submit" variant="outline" size="sm" className="self-start">
              {active ? t("archive") : t("restore")}
            </Button>
          </ActionForm>
        </div>
      </details>
    </li>
  );
}
