import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { isDatabaseUp } from "@/lib/health";

export const dynamic = "force-dynamic";

// Public on purpose: Docker calls it without a login. It reveals no data.
export async function GET() {
  if (!(await isDatabaseUp())) {
    return apiError(503, "DATABASE_UNAVAILABLE", "The database is not reachable");
  }
  return NextResponse.json({ status: "ok", database: "ok" });
}
