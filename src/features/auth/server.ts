import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import type { OAuthProviderId } from "@/lib/store";
import { getSiteOriginString } from "@/lib/site-origin";
import {
  getSessionSigningSecret,
  hashOAuthSubject,
} from "@/server/security/crypto-tokens";

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
    process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export function isFacebookAuthConfigured(): boolean {
  return Boolean(
    process.env.ENABLE_FACEBOOK_AUTH?.trim() === "1" &&
    process.env.FACEBOOK_CLIENT_ID?.trim() &&
    process.env.FACEBOOK_CLIENT_SECRET?.trim(),
  );
}

function resolveBetterAuthSecret(): string {
  const raw =
    process.env.BETTER_AUTH_SECRET?.trim() || getSessionSigningSecret();
  if (raw.length >= 32) return raw;
  return raw.padEnd(32, "0");
}

function buildBetterAuthInstance() {
  const fallbackOrigin =
    process.env.BETTER_AUTH_URL?.trim() || getSiteOriginString();

  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const fbEnabled = isFacebookAuthConfigured();

  return betterAuth({
    secret: resolveBetterAuthSecret(),
    baseURL: {
      allowedHosts: [
        "localhost:*",
        "127.0.0.1:*",
        "hoho-xo.vercel.app",
        "*.vercel.app",
      ],
      fallback: fallbackOrigin,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      cookieCache: {
        enabled: true,
        maxAge: 60 * 60 * 24 * 7,
        strategy: "jwe",
        refreshCache: true,
      },
    },
    account: {
      storeStateStrategy: "cookie",
      storeAccountCookie: true,
    },
    user: {
      additionalFields: {
        oauthSub: {
          type: "string",
          required: false,
          input: true,
        },
        oauthProvider: {
          type: "string",
          required: false,
          input: true,
        },
      },
    },
    socialProviders: {
      ...(googleClientId && googleClientSecret
        ? {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
              scope: ["openid", "email", "profile"],
              mapProfileToUser: (profile) => {
                const anonId = hashOAuthSubject("google", profile.sub).slice(
                  0,
                  16,
                );
                return {
                  name: "Tree Owner",
                  email: `${anonId}@oauth.hoho.invalid`,
                  image: undefined,
                  oauthSub: profile.sub,
                  oauthProvider: "google",
                };
              },
            },
          }
        : {}),
      ...(fbEnabled
        ? {
            facebook: {
              clientId: process.env.FACEBOOK_CLIENT_ID!.trim(),
              clientSecret: process.env.FACEBOOK_CLIENT_SECRET!.trim(),
              mapProfileToUser: (profile) => {
                const fbSub = "id" in profile ? profile.id : profile.sub;
                const anonId = hashOAuthSubject("facebook", fbSub).slice(0, 16);
                return {
                  name: "Tree Owner",
                  email: `${anonId}@oauth.hoho.invalid`,
                  image: undefined,
                  oauthSub: fbSub,
                  oauthProvider: "facebook",
                };
              },
            },
          }
        : {}),
    },
    plugins: [nextCookies()],
  });
}

let cachedAuth: ReturnType<typeof buildBetterAuthInstance> | null = null;
let cachedEnvKey = "";

export function getBetterAuth() {
  const envKey = [
    process.env.BETTER_AUTH_SECRET ?? "",
    process.env.BETTER_AUTH_URL ?? "",
    process.env.GOOGLE_CLIENT_ID ?? "",
    process.env.ENABLE_FACEBOOK_AUTH ?? "",
    process.env.FACEBOOK_CLIENT_ID ?? "",
  ].join("|");

  if (!cachedAuth || cachedEnvKey !== envKey) {
    cachedAuth = buildBetterAuthInstance();
    cachedEnvKey = envKey;
  }
  return cachedAuth;
}

export function resetBetterAuthForTests(): void {
  cachedAuth = null;
  cachedEnvKey = "";
}

export interface VerifiedOAuthIdentity {
  provider: OAuthProviderId;
  subjectId: string;
}

let testIdentityOverride:
  ((request: Request) => VerifiedOAuthIdentity | null) | null = null;

export function setTestOAuthIdentityResolver(
  resolver: ((request: Request) => VerifiedOAuthIdentity | null) | null,
): void {
  testIdentityOverride = resolver;
}

/**
 * Verifies the encrypted Better Auth JWE session directly inside the Route Handler
 * (never relying on middleware/proxy alone — CVE-2025-29927).
 */
export async function getVerifiedOAuthIdentity(
  request: Request,
): Promise<VerifiedOAuthIdentity | null> {
  if (testIdentityOverride && process.env.NODE_ENV === "test") {
    return testIdentityOverride(request);
  }
  if (!isGoogleAuthConfigured() && !isFacebookAuthConfigured()) {
    return null;
  }
  try {
    const session = await getBetterAuth().api.getSession({
      headers: request.headers,
    });
    if (!session?.user) return null;
    const rawUser = session.user as {
      id?: string;
      oauthSub?: string;
      oauthProvider?: string;
    };
    const provider: OAuthProviderId =
      rawUser.oauthProvider === "facebook" ? "facebook" : "google";
    const subjectId = (rawUser.oauthSub || rawUser.id || "").trim();
    if (!subjectId) return null;
    return { provider, subjectId };
  } catch {
    return null;
  }
}
