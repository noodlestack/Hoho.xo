import type { ClaimApiResponse } from "@/components/hoho/experience-helpers";
import type { OAuthProviderId } from "@/lib/store";
import type { TreeConfig } from "@/lib/tree-config";

export interface OAuthClientStatus {
  googleEnabled: boolean;
  facebookEnabled: boolean;
  oauthSession: {
    provider: OAuthProviderId;
    linkedHandles: string[];
  } | null;
}

export async function fetchOAuthStatus(): Promise<OAuthClientStatus> {
  try {
    const res = await fetch("/api/auth/oauth-status", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        googleEnabled: false,
        facebookEnabled: false,
        oauthSession: null,
      };
    }
    const data = (await res.json()) as Partial<OAuthClientStatus>;
    return {
      googleEnabled: Boolean(data.googleEnabled),
      facebookEnabled: Boolean(data.facebookEnabled),
      oauthSession: data.oauthSession ?? null,
    };
  } catch {
    return { googleEnabled: false, facebookEnabled: false, oauthSession: null };
  }
}

export async function startSocialSignIn(
  provider: OAuthProviderId,
  callbackURL = "/",
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch("/api/auth/sign-in/social", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        callbackURL,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      url?: string;
      error?: string;
      message?: string;
    };
    if (!res.ok || !data.url) {
      return {
        ok: false,
        error: data.error ?? data.message ?? "Could not start Google sign-in.",
      };
    }
    window.location.assign(data.url);
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error starting Google sign-in." };
  }
}

export async function signOutBetterAuthSession(): Promise<void> {
  await fetch("/api/auth/sign-out", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  }).catch(() => {});
}

export async function unlockTreeWithOAuth(
  handle: string,
): Promise<{ status: number; data: ClaimApiResponse }> {
  const res = await fetch("/api/auth/oauth-trees", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "unlock", handle }),
  });
  const data = (await res.json().catch(() => ({}))) as ClaimApiResponse;
  return { status: res.status, data };
}

export async function claimTreeWithOAuth(input: {
  handle: string;
  password?: string;
  config: TreeConfig;
}): Promise<{ status: number; data: ClaimApiResponse }> {
  const res = await fetch("/api/auth/oauth-trees", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "claim",
      handle: input.handle,
      ...(input.password ? { password: input.password } : {}),
      config: input.config,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as ClaimApiResponse;
  return { status: res.status, data };
}

export async function bindExistingTreeToOAuth(handle: string): Promise<{
  ok: boolean;
  linkedProviders?: OAuthProviderId[];
  error?: string;
}> {
  const res = await fetch(`/api/trees/${encodeURIComponent(handle)}/oauth`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  return (await res.json().catch(() => ({ ok: false }))) as {
    ok: boolean;
    linkedProviders?: OAuthProviderId[];
    error?: string;
  };
}

export async function disconnectTreeFromOAuth(
  handle: string,
  provider: OAuthProviderId = "google",
): Promise<{
  ok: boolean;
  linkedProviders?: OAuthProviderId[];
  error?: string;
}> {
  const res = await fetch(`/api/trees/${encodeURIComponent(handle)}/oauth`, {
    method: "DELETE",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider }),
  });
  return (await res.json().catch(() => ({ ok: false }))) as {
    ok: boolean;
    linkedProviders?: OAuthProviderId[];
    error?: string;
  };
}

export async function deleteTreeAccount(
  handle: string,
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`/api/trees/${encodeURIComponent(handle)}`, {
    method: "DELETE",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  return (await res.json().catch(() => ({ ok: false }))) as {
    ok: boolean;
    error?: string;
  };
}
