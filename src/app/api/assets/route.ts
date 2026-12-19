import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { withUser } from "@/lib/api-auth";
import { assetWhere, createAsset, filterSchema, PAGE_SIZE, updateAsset } from "@/lib/assets";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/request";

export async function GET(request: Request) {
  return withUser(request, "assets:view", async (user) => {
    const filter = filterSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const where = assetWhere(user, filter);
    const [total, assets] = await Promise.all([
      db.asset.count({ where }),
      db.asset.findMany({ where, orderBy: { tag: "asc" }, skip: (filter.page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    ]);
    return NextResponse.json({
      total,
      page: filter.page,
      // JSON has no 64-bit integers, so paise travel as a string.
      assets: assets.map((a) => ({ ...a, costPaise: a.costPaise?.toString() ?? null })),
    });
  });
}

const body = z.record(z.string(), z.unknown());
const readJson = async (request: Request) => body.parse(await request.json().catch(() => null));

export async function POST(request: Request) {
  return withUser(request, "assets:edit", async (user) => {
    const asset = await createAsset(user, await readJson(request), clientIp(request.headers));
    return NextResponse.json({ asset }, { status: 201 });
  });
}

export async function PATCH(request: Request) {
  return withUser(request, "assets:edit", async (user) => {
    const input = await readJson(request);
    if (typeof input.id !== "string") return apiError(400, "BAD_REQUEST", "Check: id");
    await updateAsset(user, input, clientIp(request.headers));
    return NextResponse.json({ ok: true });
  });
}
