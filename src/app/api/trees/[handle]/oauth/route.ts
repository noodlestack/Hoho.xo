import { NextResponse } from "next/server";
import { getVerifiedOAuthIdentity } from "@/features/auth/server";
import {
  assertSameOrigin,
  bindTreeToOAuthSubject,
  getOwnerTokenFromRequest,
  unbindTreeFromOAuthProvider,
  verifyTreeOwner,
} from "@/lib/server-store";
import { parseHandle } from "@/lib/tree-config";

/**
 * POST /api/trees/[handle]/oauth
 * Binds an existing tree to the currently signed-in Google/OAuth subject.
 * SECURITY INVARIANT: Requires proving ownership of `handle` via the current
 * HttpOnly owner cookie FIRST so a Google sign-in can never hijack someone else's handle.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ handle: string }> },
) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.error },
      { status: originCheck.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { handle } = await context.params;
  const cleanHandle = parseHandle(handle);
  if (!cleanHandle) {
    return NextResponse.json(
      { ok: false, error: "Tree not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ownerToken = getOwnerTokenFromRequest(request, cleanHandle);
  const verifiedOwner = await verifyTreeOwner(cleanHandle, ownerToken);
  if (!verifiedOwner) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Owner authentication required before linking Google to an existing tree.",
      },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const identity = await getVerifiedOAuthIdentity(request);
  if (!identity) {
    return NextResponse.json(
      { ok: false, error: "Active Google sign-in session required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const updated = await bindTreeToOAuthSubject(
    cleanHandle,
    identity.provider,
    identity.subjectId,
  );
  if (!updated) {
    return NextResponse.json(
      { ok: false, error: "Tree not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      handle: updated.handle,
      linkedProviders: (updated.oauthBindings ?? []).map((b) => b.provider),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * DELETE /api/trees/[handle]/oauth
 * Disconnects Google/OAuth recovery from this tree while keeping the tree and its letters intact.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ handle: string }> },
) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.error },
      { status: originCheck.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { handle } = await context.params;
  const cleanHandle = parseHandle(handle);
  if (!cleanHandle) {
    return NextResponse.json(
      { ok: false, error: "Tree not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ownerToken = getOwnerTokenFromRequest(request, cleanHandle);
  const verifiedOwner = await verifyTreeOwner(cleanHandle, ownerToken);
  if (!verifiedOwner) {
    return NextResponse.json(
      { ok: false, error: "Owner authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let provider: "google" | "facebook" = "google";
  try {
    const body = (await request.json().catch(() => ({}))) as {
      provider?: string;
    };
    if (body?.provider === "facebook") provider = "facebook";
  } catch {
    // Default to google
  }

  const updated = await unbindTreeFromOAuthProvider(cleanHandle, provider);
  if (!updated) {
    return NextResponse.json(
      { ok: false, error: "Tree not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      handle: updated.handle,
      linkedProviders: (updated.oauthBindings ?? []).map((b) => b.provider),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
