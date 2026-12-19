import { apiError } from "@/lib/api";
import { columns } from "@/lib/import/parse";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in first");
  if (!can(user.role, "assets:import")) return apiError(403, "FORBIDDEN", "Only an admin can import");

  const example = [
    "",
    "Patient Monitor 1",
    "Example Make",
    "PM-100",
    "SN12345",
    "Patient Monitor",
    "ICU",
    "ICU Bay A",
    "Example Vendor",
    "15-04-2025",
    "120000",
    "14-04-2027",
    "",
    "HIGH",
    "IN_SERVICE",
  ];
  // The byte-order mark makes Excel read the file as UTF-8.
  return new Response(`\uFEFF${columns.join(",")}\r\n${example.join(",")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="equipcare-assets-template.csv"',
    },
  });
}
