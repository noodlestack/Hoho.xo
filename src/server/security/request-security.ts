import crypto from "node:crypto";
import { parseHandle } from "@/lib/tree-config";

export const OWNER_COOKIE_PREFIX = "hoho_owner_";

export function getOwnerCookieName(handle: string): string {
  const clean = parseHandle(handle) ?? "";
  const prefix =
    process.env.NODE_ENV === "production"
      ? `__Host-${OWNER_COOKIE_PREFIX}`
      : OWNER_COOKIE_PREFIX;
  return `${prefix}${clean}`;
}

export function buildOwnerCookie(handle: string, token: string): string {
  const name = getOwnerCookieName(handle);
  const securePart = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${securePart}`;
}

export function buildClearOwnerCookie(handle: string): string {
  const name = getOwnerCookieName(handle);
  const securePart = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${securePart}`;
}

export function getOwnerTokenFromRequest(
  request: Request,
  handle: string,
): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const targetName = getOwnerCookieName(handle);
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === targetName) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

function extractRequestOrigin(request: Request): string | null {
  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader) {
    if (originHeader === "null") return null;
    try {
      return new URL(originHeader).origin;
    } catch {
      return null;
    }
  }
  const refererHeader = request.headers.get("referer")?.trim();
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin;
    } catch {
      return null;
    }
  }
  return null;
}

function isLocalhostOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

export function assertSameOrigin(
  request: Request,
): { ok: true } | { ok: false; status: 403; error: string } {
  const contentType = request.headers.get("content-type")?.trim() ?? "";
  const mediaType = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mediaType !== "application/json") {
    return {
      ok: false,
      status: 403,
      error: "Cross-origin or invalid request.",
    };
  }

  const reqOrigin = extractRequestOrigin(request);
  if (!reqOrigin) {
    return {
      ok: false,
      status: 403,
      error: "Cross-origin or invalid request.",
    };
  }

  if (process.env.NODE_ENV !== "production" && isLocalhostOrigin(reqOrigin)) {
    return { ok: true };
  }

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredSiteUrl) {
    try {
      const allowedOrigin = new URL(configuredSiteUrl).origin;
      if (reqOrigin === allowedOrigin) {
        return { ok: true };
      }
    } catch {
      // Fall through to request URL origin
    }
  }

  try {
    const selfOrigin = new URL(request.url).origin;
    if (reqOrigin === selfOrigin) {
      return { ok: true };
    }
  } catch {
    // Reject below
  }

  return {
    ok: false,
    status: 403,
    error: "Cross-origin or invalid request.",
  };
}

function getIpSalt(): string {
  const configured = process.env.HOHO_IP_SALT?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("HOHO_IP_SALT must be configured in production.");
  }
  return "hoho-xo-dev-ip-salt";
}

function resolveTrustedClientIp(request: Request): string {
  const mode = (process.env.HOHO_TRUSTED_PROXY || "none").trim().toLowerCase();

  if (mode === "vercel") {
    const vercelFwd = request.headers.get("x-vercel-forwarded-for");
    const first = vercelFwd
      ?.split(",")
      .map((s) => s.trim())
      .find((s) => s.length > 0);
    return first || "unknown";
  }

  if (mode === "cloudflare") {
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    return cfIp && cfIp.length > 0 ? cfIp : "unknown";
  }

  // "none": take the last proxy-appended entry, never the spoofable leading entry
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const entries = fwd
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (entries.length > 0) {
      return entries[entries.length - 1];
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length > 0) {
    return realIp;
  }

  return "unknown";
}

export function getClientIpHash(request: Request): string {
  const ip = resolveTrustedClientIp(request);
  const salt = getIpSalt();
  return crypto
    .createHmac("sha256", salt)
    .update(ip)
    .digest("hex")
    .slice(0, 32);
}
