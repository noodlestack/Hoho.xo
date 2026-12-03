import { NextResponse } from "next/server";
import {
  getVerifiedOAuthIdentity,
  isFacebookAuthConfigured,
  isGoogleAuthConfigured,
} from "@/features/auth/server";
import { findOwnerTreesForOAuthSubject } from "@/lib/server-store";

export async function GET(request: Request) {
  const googleEnabled = isGoogleAuthConfigured();
  const facebookEnabled = isFacebookAuthConfigured();
  const identity = await getVerifiedOAuthIdentity(request);

  let oauthSession: {
    provider: "google" | "facebook";
    linkedHandles: string[];
  } | null = null;

  if (identity) {
    const linkedHandles = await findOwnerTreesForOAuthSubject(
      identity.provider,
      identity.subjectId,
    );
    oauthSession = {
      provider: identity.provider,
      linkedHandles,
    };
  }

  return NextResponse.json(
    {
      ok: true,
      googleEnabled,
      facebookEnabled,
      oauthSession,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
