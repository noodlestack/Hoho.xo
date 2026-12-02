import crypto from "node:crypto";
import type { OAuthProviderId } from "@/lib/store/types";

export function getSessionSigningSecret(): string {
  const configured =
    process.env.HOHO_SESSION_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.HOHO_IP_SALT?.trim();
  if (configured) return configured;
  return "hoho-xo-dev-session-secret";
}

export function generateOwnerToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function hashOwnerToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Derives an opaque, non-reversible HMAC-SHA256 digest of an OAuth provider's
 * subject ID (`sub`) so raw provider subjects, emails, and names never touch storage.
 */
export function hashOAuthSubject(
  provider: OAuthProviderId,
  subjectId: string,
): string {
  return crypto
    .createHmac("sha256", getSessionSigningSecret())
    .update(`oauth:${provider}:${subjectId.trim()}`)
    .digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  if (!password || !storedHash || !storedHash.startsWith("scrypt:")) {
    return false;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length === 0 || derived.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function deriveOwnerSessionToken(
  handle: string,
  ownerTokenHash: string,
  passwordHash = "",
): string {
  const mac = crypto
    .createHmac("sha256", getSessionSigningSecret())
    .update(`session:${handle}:${ownerTokenHash}:${passwordHash}`)
    .digest("hex");
  return `sess_${mac}`;
}

export function verifyOwnerToken(
  token: string,
  expectedHash: string,
  context?: { handle: string; passwordHash?: string },
): boolean {
  if (!token || !expectedHash) return false;
  if (token.startsWith("sess_") && context?.handle) {
    try {
      const expectedSess = deriveOwnerSessionToken(
        context.handle,
        expectedHash,
        context.passwordHash ?? "",
      );
      const a = Buffer.from(token, "utf8");
      const b = Buffer.from(expectedSess, "utf8");
      if (a.length === 0 || a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }
  try {
    const actualHash = hashOwnerToken(token);
    const a = Buffer.from(actualHash, "hex");
    const b = Buffer.from(expectedHash, "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
