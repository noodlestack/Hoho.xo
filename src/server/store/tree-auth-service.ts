import { resolveTreeOrnaments } from "@/lib/qr-tree";
import {
  getMaxMessagesPerTree,
  type MailSummary,
  type OAuthBinding,
  type OAuthProviderId,
  type StoredPushSubscription,
  type StoredTreeRecord,
  type TreeMeta,
} from "@/lib/store";
import {
  defaultTreeConfig,
  isTreeSceneryId,
  isTreeShapeId,
  isTreeTopperId,
  parseHandle,
  parseInstagramHandle,
  type TreeConfig,
} from "@/lib/tree-config";
import { isTreeThemeId } from "@/lib/tree-themes";
import {
  deriveOwnerSessionToken,
  generateOwnerToken,
  hashOAuthSubject,
  hashOwnerToken,
  hashPassword,
  verifyOwnerToken,
  verifyPassword,
} from "@/server/security/crypto-tokens";
import { getActiveTreeStore } from "@/server/store/runtime";

export interface PublicOrnamentStub {
  id: string;
  seq: number;
  ornamentType: number;
  colorIdx: number;
  seed: number;
  status: "visible";
  readAt: null;
  createdAt: string;
}

export interface PublicTreeData {
  handle: string;
  claimed: boolean;
  config: TreeConfig;
  ornaments: PublicOrnamentStub[];
  totalVisible: number;
}

export function sanitizeConfigPatch(
  patch: unknown,
  base: TreeConfig,
): TreeConfig {
  if (!patch || typeof patch !== "object") return { ...base };
  const obj = patch as Record<string, unknown>;
  const candidateTheme = typeof obj.themeId === "string" ? obj.themeId : null;

  return {
    handle: base.handle,
    displayName:
      typeof obj.displayName === "string" && obj.displayName.trim().length > 0
        ? obj.displayName.trim().slice(0, 40)
        : base.displayName,
    avatar:
      typeof obj.avatar === "string" ? obj.avatar.slice(0, 4) : base.avatar,
    prompt:
      typeof obj.prompt === "string" && obj.prompt.trim().length > 0
        ? obj.prompt.trim().slice(0, 140)
        : base.prompt,
    mutedWords:
      typeof obj.mutedWords === "string"
        ? obj.mutedWords.slice(0, 240)
        : base.mutedWords,
    instagramHandle:
      obj.instagramHandle !== undefined
        ? parseInstagramHandle(obj.instagramHandle)
        : (base.instagramHandle ?? ""),
    themeId: isTreeThemeId(candidateTheme) ? candidateTheme : base.themeId,
    topper: isTreeTopperId(obj.topper) ? obj.topper : base.topper,
    shape: isTreeShapeId(obj.shape) ? obj.shape : base.shape,
    scenery: isTreeSceneryId(obj.scenery) ? obj.scenery : base.scenery,
    showSnow: typeof obj.showSnow === "boolean" ? obj.showSnow : base.showSnow,
    showGarland:
      typeof obj.showGarland === "boolean" ? obj.showGarland : base.showGarland,
    showOrnaments:
      typeof obj.showOrnaments === "boolean"
        ? obj.showOrnaments
        : base.showOrnaments,
    pauseInbox:
      typeof obj.pauseInbox === "boolean" ? obj.pauseInbox : base.pauseInbox,
    christmasLock:
      typeof obj.christmasLock === "boolean"
        ? obj.christmasLock
        : base.christmasLock,
    supporter: Boolean(base.supporter),
  };
}

export function toPublicTreeData(
  handleOrRecord: string | StoredTreeRecord,
): PublicTreeData {
  if (typeof handleOrRecord === "string") {
    const clean = parseHandle(handleOrRecord) ?? "";
    return {
      handle: clean,
      claimed: false,
      config: { ...defaultTreeConfig(clean), mutedWords: "" },
      ornaments: [],
      totalVisible: 0,
    };
  }

  const record = handleOrRecord;
  const totalVisible = record.messages.filter(
    (m) => m.status === "visible",
  ).length;
  const resolved = resolveTreeOrnaments(record.messages);
  const ornaments: PublicOrnamentStub[] = resolved.map((m) => ({
    id: m.id,
    seq: m.seq,
    ornamentType: m.ornamentType,
    colorIdx: m.colorIdx,
    seed: m.seed,
    status: "visible",
    readAt: null,
    createdAt: m.createdAt,
  }));

  return {
    handle: record.handle,
    claimed: record.ownerTokenHash.length > 0,
    config: {
      ...record.config,
      mutedWords: "",
    },
    ornaments,
    totalVisible,
  };
}

export async function getTreeRecord(
  handle: string,
): Promise<StoredTreeRecord | null> {
  const store = getActiveTreeStore();
  const meta = await store.getTree(handle);
  if (!meta) return null;
  const messages = await store.listMessages(handle);
  return { ...meta, messages };
}

export async function claimOrVerifyTree(
  rawHandle: string,
  providedToken: string | null,
  initialConfig?: unknown,
  authOptions?: {
    mode?: "login" | "register";
    password?: string;
    oauth?: { provider: OAuthProviderId; subjectId: string };
  },
): Promise<
  | {
      ok: true;
      created: boolean;
      ownerToken?: string;
      sessionToken?: string;
      hasPassword: boolean;
      linkedProviders: OAuthProviderId[];
      record: StoredTreeRecord;
    }
  | { ok: false; status: 400 | 401 | 404 | 409; error: string }
> {
  const handle = parseHandle(rawHandle);
  if (!handle) {
    return {
      ok: false,
      status: 400,
      error: "Handles use 3–20 letters, numbers, or underscores.",
    };
  }

  const store = getActiveTreeStore();
  const existing = await store.getTree(handle);
  const mode = authOptions?.mode;
  const password = authOptions?.password?.trim() ?? "";
  const oauthOption = authOptions?.oauth;
  const oauthSubjectHash = oauthOption
    ? hashOAuthSubject(oauthOption.provider, oauthOption.subjectId)
    : "";

  const extractProviders = (meta: TreeMeta): OAuthProviderId[] =>
    (meta.oauthBindings ?? []).map((b) => b.provider);

  if (mode === "login") {
    if (!existing || existing.ownerTokenHash.length === 0) {
      return {
        ok: false,
        status: 404,
        error: `@${handle} was not found. Create your tree first!`,
      };
    }

    const oauthMatched =
      Boolean(oauthOption && oauthSubjectHash) &&
      Boolean(
        existing.oauthBindings?.some(
          (b) =>
            b.provider === oauthOption!.provider &&
            b.subjectHash === oauthSubjectHash,
        ),
      );

    if (!oauthMatched && !password && !providedToken) {
      return {
        ok: false,
        status: oauthOption ? 401 : 400,
        error: oauthOption
          ? "This Google account is not linked to that handle."
          : "Enter your password to log in.",
      };
    }

    const passwordMatched =
      !oauthMatched &&
      Boolean(password) &&
      Boolean(existing.passwordHash) &&
      verifyPassword(password, existing.passwordHash);
    const legacyKeyMatched =
      !oauthMatched &&
      !passwordMatched &&
      Boolean(password || providedToken) &&
      verifyOwnerToken(
        password || providedToken || "",
        existing.ownerTokenHash,
        {
          handle,
          passwordHash: existing.passwordHash,
        },
      );

    if (!oauthMatched && !passwordMatched && !legacyKeyMatched) {
      return {
        ok: false,
        status: 401,
        error: existing.passwordHash
          ? "Incorrect password for this handle."
          : "Incorrect password or legacy access key for this handle.",
      };
    }

    const messages = await store.listMessages(handle);
    const sessionToken = deriveOwnerSessionToken(
      handle,
      existing.ownerTokenHash,
      existing.passwordHash ?? "",
    );
    return {
      ok: true,
      created: false,
      sessionToken,
      hasPassword: Boolean(existing.passwordHash),
      linkedProviders: extractProviders(existing),
      record: { ...existing, messages },
    };
  }

  if (existing) {
    if (mode === "register") {
      return {
        ok: false,
        status: 409,
        error: `@${handle} is already taken. Log in if this is your tree, or pick another handle.`,
      };
    }
    const oauthMatched =
      Boolean(oauthOption && oauthSubjectHash) &&
      Boolean(
        existing.oauthBindings?.some(
          (b) =>
            b.provider === oauthOption!.provider &&
            b.subjectHash === oauthSubjectHash,
        ),
      );
    if (
      oauthMatched ||
      (existing.ownerTokenHash.length > 0 &&
        providedToken &&
        verifyOwnerToken(providedToken, existing.ownerTokenHash, {
          handle,
          passwordHash: existing.passwordHash,
        }))
    ) {
      const messages = await store.listMessages(handle);
      const sessionToken = deriveOwnerSessionToken(
        handle,
        existing.ownerTokenHash,
        existing.passwordHash ?? "",
      );
      return {
        ok: true,
        created: false,
        ...(oauthMatched ? { sessionToken } : {}),
        hasPassword: Boolean(existing.passwordHash),
        linkedProviders: extractProviders(existing),
        record: { ...existing, messages },
      };
    }
    if (
      existing.passwordHash &&
      password &&
      verifyPassword(password, existing.passwordHash)
    ) {
      const messages = await store.listMessages(handle);
      const sessionToken = deriveOwnerSessionToken(
        handle,
        existing.ownerTokenHash,
        existing.passwordHash,
      );
      return {
        ok: true,
        created: false,
        sessionToken,
        hasPassword: true,
        linkedProviders: extractProviders(existing),
        record: { ...existing, messages },
      };
    }
    return {
      ok: false,
      status: 409,
      error: `@${handle} is already claimed. Log in with its password to manage this tree.`,
    };
  }

  if (mode === "register" && !oauthOption && password.length < 6) {
    return {
      ok: false,
      status: 400,
      error: "Choose a password with at least 6 characters.",
    };
  }

  const now = new Date().toISOString();
  const ownerToken = generateOwnerToken();
  const ownerTokenHash = hashOwnerToken(ownerToken);
  const passwordHash =
    password.length >= 6 ? hashPassword(password) : undefined;
  const initialBindings: OAuthBinding[] =
    oauthOption && oauthSubjectHash
      ? [
          {
            provider: oauthOption.provider,
            subjectHash: oauthSubjectHash,
            linkedAt: now,
          },
        ]
      : [];
  const baseCfg = defaultTreeConfig(handle);
  const config = sanitizeConfigPatch(initialConfig, baseCfg);
  const meta: TreeMeta = {
    handle,
    ownerTokenHash,
    ...(passwordHash ? { passwordHash } : {}),
    ...(initialBindings.length > 0 ? { oauthBindings: initialBindings } : {}),
    config,
    createdAt: now,
    updatedAt: now,
  };

  const createdOk = await store.createTreeIfAbsent(meta);
  if (!createdOk) {
    const raced = await store.getTree(handle);
    if (
      raced &&
      raced.ownerTokenHash.length > 0 &&
      providedToken &&
      verifyOwnerToken(providedToken, raced.ownerTokenHash, {
        handle,
        passwordHash: raced.passwordHash,
      })
    ) {
      const messages = await store.listMessages(handle);
      return {
        ok: true,
        created: false,
        hasPassword: Boolean(raced.passwordHash),
        linkedProviders: extractProviders(raced),
        record: { ...raced, messages },
      };
    }
    return {
      ok: false,
      status: 409,
      error: `@${handle} is already taken. Log in if this is your tree, or pick another handle.`,
    };
  }

  if (initialBindings.length > 0) {
    await store.bindOAuthAccount(handle, initialBindings[0]);
  }

  const sessionToken =
    passwordHash || initialBindings.length > 0
      ? deriveOwnerSessionToken(handle, ownerTokenHash, passwordHash ?? "")
      : undefined;

  return {
    ok: true,
    created: true,
    ownerToken,
    sessionToken,
    hasPassword: Boolean(passwordHash),
    linkedProviders: extractProviders(meta),
    record: { ...meta, messages: [] },
  };
}

export async function setOwnerTreePassword(
  handle: string,
  newPassword: string,
): Promise<{ sessionToken: string; meta: TreeMeta } | null> {
  const clean = parseHandle(handle);
  if (!clean || newPassword.trim().length < 6) return null;
  const store = getActiveTreeStore();
  const existing = await store.getTree(clean);
  if (!existing || existing.ownerTokenHash.length === 0) return null;
  const passwordHash = hashPassword(newPassword.trim());
  const updated = await store.updateAuth(clean, { passwordHash });
  if (!updated) return null;
  const sessionToken = deriveOwnerSessionToken(
    clean,
    updated.ownerTokenHash,
    passwordHash,
  );
  return { sessionToken, meta: updated };
}

export async function verifyTreeOwner(
  handle: string,
  providedToken: string | null,
): Promise<StoredTreeRecord | null> {
  if (!providedToken) return null;
  const store = getActiveTreeStore();
  const existing = await store.getTree(handle);
  if (!existing || existing.ownerTokenHash.length === 0) {
    return null;
  }
  if (
    !verifyOwnerToken(providedToken, existing.ownerTokenHash, {
      handle: existing.handle,
      passwordHash: existing.passwordHash,
    })
  ) {
    return null;
  }
  const messages = await store.listMessages(handle);
  return { ...existing, messages };
}

export async function updateTreeConfig(
  handle: string,
  patch: unknown,
): Promise<StoredTreeRecord | null> {
  const store = getActiveTreeStore();
  const existing = await store.getTree(handle);
  if (!existing) return null;
  const nextConfig = sanitizeConfigPatch(patch, existing.config);
  const updated = await store.updateConfig(handle, nextConfig);
  if (!updated) return null;
  const messages = await store.listMessages(handle);
  return { ...updated, messages };
}

export async function bindTreeToOAuthSubject(
  handle: string,
  provider: OAuthProviderId,
  subjectId: string,
): Promise<TreeMeta | null> {
  const clean = parseHandle(handle);
  if (!clean || !subjectId.trim()) return null;
  const subjectHash = hashOAuthSubject(provider, subjectId);
  return getActiveTreeStore().bindOAuthAccount(clean, {
    provider,
    subjectHash,
    linkedAt: new Date().toISOString(),
  });
}

export async function unbindTreeFromOAuthProvider(
  handle: string,
  provider: OAuthProviderId,
): Promise<TreeMeta | null> {
  const clean = parseHandle(handle);
  if (!clean) return null;
  return getActiveTreeStore().unbindOAuthAccount(clean, provider);
}

export async function findOwnerTreesForOAuthSubject(
  provider: OAuthProviderId,
  subjectId: string,
): Promise<string[]> {
  if (!subjectId.trim()) return [];
  const subjectHash = hashOAuthSubject(provider, subjectId);
  return getActiveTreeStore().findHandlesByOAuth(provider, subjectHash);
}

export async function deleteOwnerTreeAndData(handle: string): Promise<boolean> {
  const clean = parseHandle(handle);
  if (!clean) return false;
  return getActiveTreeStore().deleteTree(clean);
}

export async function setTreeSupporter(
  handle: string,
  supporter: boolean,
): Promise<TreeMeta | null> {
  const clean = parseHandle(handle);
  if (!clean) return null;
  const store = getActiveTreeStore();
  const existing = await store.getTree(clean);
  if (!existing) return null;
  return store.updateConfig(clean, {
    ...existing.config,
    supporter: Boolean(supporter),
  });
}

export { getMaxMessagesPerTree };
export type { MailSummary, StoredPushSubscription, StoredTreeRecord };
