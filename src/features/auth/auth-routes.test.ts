import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as oauthStatusGet } from "@/app/api/auth/oauth-status/route";
import { POST as oauthTreesPost } from "@/app/api/auth/oauth-trees/route";
import {
  DELETE as treeOAuthDelete,
  POST as treeOAuthPost,
} from "@/app/api/trees/[handle]/oauth/route";
import {
  DELETE as treeDelete,
  GET as treeGet,
} from "@/app/api/trees/[handle]/route";
import { POST as messagesPost } from "@/app/api/trees/[handle]/messages/route";
import { POST as treesPost } from "@/app/api/trees/route";
import {
  resetBetterAuthForTests,
  setTestOAuthIdentityResolver,
} from "@/features/auth/server";
import { resetMemoryStoreForTests } from "@/lib/server-store";

const tempDir = path.join(os.tmpdir(), `hoho-xo-oauth-${process.pid}`);
const tempStoreFile = path.join(tempDir, "store.json");

function extractCookiePair(setCookie: string | null): string {
  expect(setCookie).toBeTruthy();
  return (setCookie ?? "").split(";")[0];
}

function jsonReq(
  url: string,
  method: "GET" | "POST" | "DELETE",
  opts: { body?: unknown; cookie?: string; oauthSub?: string } = {},
): Request {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
  };
  if (method !== "GET") {
    headers["content-type"] = "application/json";
  }
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.oauthSub) headers["x-test-oauth-sub"] = opts.oauthSub;
  return new Request(url, {
    method,
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
}

describe("Phase H — Google OAuth binding, recovery, disconnect, and full tree deletion", () => {
  const savedStoreFile = process.env.HOHO_STORE_FILE;

  beforeEach(async () => {
    process.env.HOHO_STORE_FILE = tempStoreFile;
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    process.env.GOOGLE_CLIENT_ID = "test-google-client-id";
    process.env.GOOGLE_CLIENT_SECRET = "test-google-client-secret";
    process.env.BETTER_AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    resetBetterAuthForTests();
    resetMemoryStoreForTests();
    setTestOAuthIdentityResolver((req) => {
      const sub = req.headers.get("x-test-oauth-sub");
      return sub ? { provider: "google", subjectId: sub } : null;
    });
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  afterAll(async () => {
    setTestOAuthIdentityResolver(null);
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.BETTER_AUTH_SECRET;
    if (savedStoreFile === undefined) delete process.env.HOHO_STORE_FILE;
    else process.env.HOHO_STORE_FILE = savedStoreFile;
    resetBetterAuthForTests();
    resetMemoryStoreForTests();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("rejects binding Google to an existing tree without the current owner cookie (prevents handle hijacking)", async () => {
    const createRes = await treesPost(
      jsonReq("http://localhost:3000/api/trees", "POST", {
        body: {
          handle: "mia_tree",
          mode: "register",
          password: "SecretPassword123",
        },
      }),
    );
    expect(createRes.status).toBe(201);

    // Attacker signed into Google WITHOUT mia_tree's owner cookie tries to bind or unlock mia_tree
    const hijackBind = await treeOAuthPost(
      jsonReq("http://localhost:3000/api/trees/mia_tree/oauth", "POST", {
        body: {},
        oauthSub: "google-attacker-sub-999",
      }),
      { params: Promise.resolve({ handle: "mia_tree" }) },
    );
    expect(hijackBind.status).toBe(401);

    const hijackUnlock = await oauthTreesPost(
      jsonReq("http://localhost:3000/api/auth/oauth-trees", "POST", {
        body: { action: "unlock", handle: "mia_tree" },
        oauthSub: "google-attacker-sub-999",
      }),
    );
    expect(hijackUnlock.status).toBe(401);

    const hijackClaim = await oauthTreesPost(
      jsonReq("http://localhost:3000/api/auth/oauth-trees", "POST", {
        body: { action: "claim", handle: "mia_tree" },
        oauthSub: "google-attacker-sub-999",
      }),
    );
    expect(hijackClaim.status).toBe(409);
  });

  it("binds Google with owner cookie proof, stores zero raw sub/email on disk, recovers on a new device, disconnects, and deletes tree + letters", async () => {
    const createRes = await treesPost(
      jsonReq("http://localhost:3000/api/trees", "POST", {
        body: {
          handle: "noel_2026",
          mode: "register",
          password: "WinterPassword99",
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const ownerCookie = extractCookiePair(createRes.headers.get("set-cookie"));

    // Visitor drops a note so we verify full message deletion too
    const msgRes = await messagesPost(
      jsonReq("http://localhost:3000/api/trees/noel_2026/messages", "POST", {
        body: { body: "Merry Christmas from afar!", ornamentType: 2 },
      }),
      { params: Promise.resolve({ handle: "noel_2026" }) },
    );
    expect(msgRes.status).toBe(201);

    // Legitimate owner binds Google while holding ownerCookie
    const rawGoogleSub = "109876543210123456789";
    const bindRes = await treeOAuthPost(
      jsonReq("http://localhost:3000/api/trees/noel_2026/oauth", "POST", {
        cookie: ownerCookie,
        oauthSub: rawGoogleSub,
        body: {},
      }),
      { params: Promise.resolve({ handle: "noel_2026" }) },
    );
    expect(bindRes.status).toBe(200);
    const bindJson = (await bindRes.json()) as {
      ok: boolean;
      linkedProviders: string[];
    };
    expect(bindJson.linkedProviders).toEqual(["google"]);

    // Verify raw store file contains ONLY hashed digest — never raw Google sub or email!
    const rawStoreOnDisk = await fs.readFile(tempStoreFile, "utf8");
    expect(rawStoreOnDisk).not.toContain(rawGoogleSub);
    expect(rawStoreOnDisk).not.toContain("@gmail.com");

    // On a brand-new device (no owner cookie), oauth-status discovers @noel_2026 and oauth-trees unlocks it!
    const statusRes = await oauthStatusGet(
      jsonReq("http://localhost:3000/api/auth/oauth-status", "GET", {
        oauthSub: rawGoogleSub,
      }),
    );
    const statusJson = (await statusRes.json()) as {
      googleEnabled: boolean;
      oauthSession: { provider: string; linkedHandles: string[] } | null;
    };
    expect(statusJson.googleEnabled).toBe(true);
    expect(statusJson.oauthSession?.linkedHandles).toEqual(["noel_2026"]);

    const unlockRes = await oauthTreesPost(
      jsonReq("http://localhost:3000/api/auth/oauth-trees", "POST", {
        oauthSub: rawGoogleSub,
        body: { action: "unlock", handle: "noel_2026" },
      }),
    );
    expect(unlockRes.status).toBe(200);
    const recoveredCookie = extractCookiePair(
      unlockRes.headers.get("set-cookie"),
    );

    // Owner clicks "Disconnect Google"
    const unbindRes = await treeOAuthDelete(
      jsonReq("http://localhost:3000/api/trees/noel_2026/oauth", "DELETE", {
        cookie: recoveredCookie,
        body: { provider: "google" },
      }),
      { params: Promise.resolve({ handle: "noel_2026" }) },
    );
    expect(unbindRes.status).toBe(200);
    const unbindJson = (await unbindRes.json()) as {
      linkedProviders: string[];
    };
    expect(unbindJson.linkedProviders).toEqual([]);

    // Google unlock no longer works after disconnect
    const unlockAfterDisconnect = await oauthTreesPost(
      jsonReq("http://localhost:3000/api/auth/oauth-trees", "POST", {
        oauthSub: rawGoogleSub,
        body: { action: "unlock", handle: "noel_2026" },
      }),
    );
    expect(unlockAfterDisconnect.status).toBe(401);

    // Owner clicks "Delete my tree and data"
    const delRes = await treeDelete(
      jsonReq("http://localhost:3000/api/trees/noel_2026", "DELETE", {
        cookie: recoveredCookie,
        body: {},
      }),
      { params: Promise.resolve({ handle: "noel_2026" }) },
    );
    expect(delRes.status).toBe(200);
    expect(delRes.headers.get("set-cookie")).toContain("Max-Age=0");

    // Public GET confirms tree & ornaments are completely wiped
    const afterGet = await treeGet(
      new Request("http://localhost:3000/api/trees/noel_2026"),
      { params: Promise.resolve({ handle: "noel_2026" }) },
    );
    const afterJson = (await afterGet.json()) as {
      claimed: boolean;
      totalVisible: number;
    };
    expect(afterJson.claimed).toBe(false);
    expect(afterJson.totalVisible).toBe(0);
  });
});
