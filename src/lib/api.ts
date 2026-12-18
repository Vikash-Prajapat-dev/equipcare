import { NextResponse } from "next/server";

export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 503;

/** The one error shape every API route returns (SPEC.md section 7). */
export function apiError(status: ErrorStatus, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
