import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import { createCategorySchedules, createSchedule, scheduleScope } from "@/lib/maintenance";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/request";

const query = z.object({
  assetId: z.string().max(40).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export async function GET(request: Request) {
  return withUser(request, "maintenance:work", async (user) => {
    const { assetId, page } = query.parse(Object.fromEntries(new URL(request.url).searchParams));
    const where = { AND: [scheduleScope(user), { assetId }] };
    const [total, schedules] = await Promise.all([
      db.schedule.count({ where }),
      db.schedule.findMany({ where, orderBy: { nextDue: "asc" }, skip: (page - 1) * 100, take: 100 }),
    ]);
    return NextResponse.json({ total, page, schedules });
  });
}

const body = z.record(z.string(), z.unknown());

/** One asset with `assetId`, or every asset of a category with `categoryId`. */
export async function POST(request: Request) {
  return withUser(request, "maintenance:work", async (user) => {
    const input = body.safeParse(await request.json().catch(() => null));
    if (!input.success) return apiError(400, "BAD_REQUEST", "Invalid request");
    const ip = clientIp(request.headers);
    if (input.data.categoryId) {
      return NextResponse.json({ created: await createCategorySchedules(user, input.data, ip) }, { status: 201 });
    }
    return NextResponse.json({ schedule: await createSchedule(user, input.data, ip) }, { status: 201 });
  });
}
