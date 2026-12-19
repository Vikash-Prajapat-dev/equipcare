import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Button } from "@/components/ui/button";
import { logOut } from "@/app/login/actions";
import { can, type Permission } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

const links: { href: string; label: string; permission: Permission }[] = [
  { href: "/dashboard", label: "dashboard", permission: "dashboard:view" },
  { href: "/scan", label: "scan", permission: "dashboard:view" },
  { href: "/assets", label: "assets", permission: "assets:view" },
  { href: "/tickets", label: "tickets", permission: "tickets:view" },
  { href: "/maintenance", label: "maintenance", permission: "maintenance:view" },
  { href: "/reports", label: "reports", permission: "reports:view" },
  { href: "/audit", label: "audit", permission: "audit:view" },
  { href: "/import", label: "import", permission: "assets:import" },
  { href: "/setup/departments", label: "departments", permission: "setup:manage" },
  { href: "/setup/categories", label: "categories", permission: "setup:manage" },
  { href: "/setup/vendors", label: "vendors", permission: "setup:manage" },
  { href: "/setup/users", label: "users", permission: "users:manage" },
  { href: "/account", label: "account", permission: "account:manage" },
];

// Shows the menu only. Each page checks the role itself.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("dashboard:view");
  const t = await getTranslations();

  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-lg font-bold text-primary">{t("app.name")}</span>
            <div className="flex flex-wrap items-center gap-2">
              <LanguageToggle />
              <form action={logOut}>
                <Button type="submit" variant="outline" size="sm">
                  {t("nav.logout")}
                </Button>
              </form>
            </div>
          </div>
          <nav className="flex gap-4 overflow-x-auto text-sm">
            {links
              .filter((link) => can(user.role, link.permission))
              .map((link) => (
                <Link key={link.href} href={link.href} className="whitespace-nowrap py-2 hover:text-primary">
                  {t(`nav.${link.label}`)}
                </Link>
              ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6">{children}</main>
    </>
  );
}
