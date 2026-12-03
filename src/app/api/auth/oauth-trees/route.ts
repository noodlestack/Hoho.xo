import { NextResponse } from "next/server";
import { z } from "zod";
import { getVerifiedOAuthIdentity } from "@/features/auth/server";
import {
  assertSameOrigin,
  buildOwnerCookie,
  checkRateLimit,
  claimOrVerifyTree,
  getClientIpHash,
  isStorageConfiguredForRuntime,
  RATE_LIMIT_POLICY,
} from "@/lib/server-store";
import { parseHandle } from "@/lib/tree-config";
import { formatZodError } from "@/lib/validation";

const oauthTreeActionSchema = z.object({
  action: z.enum(["unlock", "claim"]),
  handle: z.string().min(1).max(32),
  password: z.string().max(128).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.error },
      { status: originCheck.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isStorageConfiguredForRuntime()) {
    return NextResponse.json(
      { ok: false, error: "Storage is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Always verify OAuth session directly inside the Route Handler (CVE-2025-29927)
  const identity = await getVerifiedOAuthIdentity(request);
  if (!identity) {
    return NextResponse.json(
      { ok: false, error: "Sign in with Google first to continue." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = oauthTreeActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: formatZodError(parsed.error) },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const handle = parseHandle(parsed.data.handle);
  if (!handle) {
    return NextResponse.json(
      {
        ok: false,
        error: "Handles use 3–20 letters, numbers, or underscores.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (parsed.data.action === "claim") {
    const ipHash = getClientIpHash(request);
    const maxClaimsPerHour =
      process.env.NODE_ENV === "production"
        ? RATE_LIMIT_POLICY.limits.claimHourlyProdMax
        : RATE_LIMIT_POLICY.limits.claimHourlyDevMax;
    const limit = await checkRateLimit(
      `claim:${ipHash}`,
      maxClaimsPerHour,
      RATE_LIMIT_POLICY.limits.claimHourlyWindowMs,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: limit.unavailable
            ? "Please try again in a moment."
            : "Too many claim attempts. Try again shortly.",
        },
        {
          status: limit.unavailable ? 503 : 429,
          headers: {
            "Retry-After": String(limit.retryAfterSec ?? 60),
            "Cache-Control": "no-store",
          },
        },
      );
    }
  }

  const result = await claimOrVerifyTree(handle, null, parsed.data.config, {
    mode: parsed.data.action === "claim" ? "register" : "login",
    password: parsed.data.password,
    oauth: identity,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const cookieToken = result.sessionToken ?? result.ownerToken;
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (cookieToken) {
    headers["Set-Cookie"] = buildOwnerCookie(handle, cookieToken);
  }

  return NextResponse.json(
    {
      ok: true,
      handle: result.record.handle,
      created: result.created,
      hasPassword: result.hasPassword,
      linkedProviders: result.linkedProviders,
      config: result.record.config,
      messages: result.record.messages,
    },
    { status: result.created ? 201 : 200, headers },
  );
}
