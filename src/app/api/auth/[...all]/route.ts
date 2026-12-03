import { NextResponse } from "next/server";
import {
  getBetterAuth,
  isFacebookAuthConfigured,
  isGoogleAuthConfigured,
} from "@/features/auth/server";

export async function GET(request: Request): Promise<Response> {
  if (!isGoogleAuthConfigured() && !isFacebookAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Social sign-in is not configured on this server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return getBetterAuth().handler(request);
}

export async function POST(request: Request): Promise<Response> {
  if (!isGoogleAuthConfigured() && !isFacebookAuthConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Social sign-in is not configured on this server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return getBetterAuth().handler(request);
}
