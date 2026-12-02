import { checkExternalModeration } from "@/lib/external-moderation";
import {
  classifyMessage,
  type ReportReason,
  type TreeMessage,
} from "@/lib/messages";
import {
  getMaxMessagesPerTree,
  type MailSummary,
  type StoredPushSubscription,
} from "@/lib/store";
import { parseHandle } from "@/lib/tree-config";
import { verifyOwnerToken } from "@/server/security/crypto-tokens";
import { getActiveTreeStore } from "@/server/store/runtime";
import type { PublicOrnamentStub } from "@/server/store/tree-auth-service";

const VALID_REPORT_REASONS = new Set<ReportReason>([
  "harassment",
  "threat",
  "sexual",
  "spam",
  "self_harm",
  "other",
]);

export async function addAnonymousMessage(
  rawHandle: string,
  rawBody: string,
  ornamentType: number | null,
  options?: { idempotencyKey?: string },
): Promise<
  | {
      ok: true;
      ornament: PublicOrnamentStub;
      totalVisible: number;
      selfHarmNotice?: boolean;
    }
  | { ok: false; status: 400 | 403 | 404 | 429; error: string }
> {
  const handle = parseHandle(rawHandle);
  if (!handle) {
    return { ok: false, status: 404, error: "Tree not found." };
  }

  const store = getActiveTreeStore();
  const meta = await store.getTree(handle);
  if (!meta || meta.ownerTokenHash.length === 0) {
    return { ok: false, status: 404, error: "Tree not found." };
  }

  if (meta.config.pauseInbox) {
    return {
      ok: false,
      status: 403,
      error: `@${handle} paused new anonymous notes for now.`,
    };
  }

  const verdict = classifyMessage(rawBody, meta.config.mutedWords);
  if (verdict.decision === "reject") {
    return {
      ok: false,
      status: 400,
      error: verdict.reason ?? "Please adjust your message.",
    };
  }

  const externalVerdict = await checkExternalModeration(rawBody);
  if (externalVerdict.reject) {
    return {
      ok: false,
      status: 400,
      error: externalVerdict.reason ?? "Please adjust your message.",
    };
  }

  const appended = await store.appendMessage(
    handle,
    { body: rawBody, ornamentType },
    {
      idempotencyKey: options?.idempotencyKey,
      cap: getMaxMessagesPerTree(),
    },
  );

  if (!appended.ok) {
    if (appended.reason === "cap") {
      return { ok: false, status: 429, error: "This tree is full for now." };
    }
    return { ok: false, status: 404, error: "Tree not found." };
  }

  const record = appended.message;
  return {
    ok: true,
    ornament: {
      id: record.id,
      seq: record.seq,
      ornamentType: record.ornamentType,
      colorIdx: record.colorIdx,
      seed: record.seed,
      status: "visible",
      readAt: null,
      createdAt: record.createdAt,
    },
    totalVisible: appended.totalVisible,
    selfHarmNotice: verdict.selfHarmNotice,
  };
}

export async function markMessageRead(
  handle: string,
  id: string,
): Promise<TreeMessage | null> {
  const store = getActiveTreeStore();
  const existing = await store.getMessage(handle, id);
  if (!existing) return null;
  if (existing.readAt) return existing;
  return store.patchMessage(handle, id, { readAt: new Date().toISOString() });
}

export async function setMessageStarred(
  handle: string,
  id: string,
  starred: boolean,
): Promise<TreeMessage | null> {
  const store = getActiveTreeStore();
  const existing = await store.getMessage(handle, id);
  if (!existing) return null;
  return store.patchMessage(handle, id, { starred });
}

export async function markMessageReplied(
  handle: string,
  id: string,
): Promise<TreeMessage | null> {
  const store = getActiveTreeStore();
  const existing = await store.getMessage(handle, id);
  if (!existing) return null;
  const now = new Date().toISOString();
  return store.patchMessage(handle, id, {
    repliedAt: existing.repliedAt ?? now,
    readAt: existing.readAt ?? now,
  });
}

export async function reportMessage(
  handle: string,
  id: string,
  rawReason: unknown,
): Promise<TreeMessage | null> {
  const reason: ReportReason =
    typeof rawReason === "string" &&
    VALID_REPORT_REASONS.has(rawReason as ReportReason)
      ? (rawReason as ReportReason)
      : "other";

  const store = getActiveTreeStore();
  const existing = await store.getMessage(handle, id);
  if (!existing) return null;
  const now = new Date().toISOString();
  return store.patchMessage(handle, id, {
    status: "reported",
    reportReason: reason,
    readAt: existing.readAt ?? now,
  });
}

export async function deleteMessage(
  handle: string,
  id: string,
): Promise<boolean> {
  return getActiveTreeStore().deleteMessage(handle, id);
}

export async function markAllMessagesRead(handle: string): Promise<number> {
  return getActiveTreeStore().markAllRead(handle);
}

export async function getMailSummary(handle: string): Promise<MailSummary> {
  return getActiveTreeStore().summary(handle);
}

export async function getOwnerMailSummary(
  handle: string,
  providedToken: string | null,
): Promise<MailSummary | null> {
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
  return store.summary(handle);
}

export async function listOwnerPushSubscriptions(
  handle: string,
): Promise<StoredPushSubscription[]> {
  return getActiveTreeStore().listPushSubscriptions(handle);
}

export async function upsertOwnerPushSubscription(
  handle: string,
  sub: StoredPushSubscription,
  maxDevices = 5,
): Promise<number> {
  return getActiveTreeStore().upsertPushSubscription(handle, sub, maxDevices);
}

export async function removeOwnerPushSubscription(
  handle: string,
  endpoint: string,
): Promise<number> {
  return getActiveTreeStore().removePushSubscription(handle, endpoint);
}

export async function claimOwnerPushCoalesceWindow(
  handle: string,
  windowMs = 60_000,
): Promise<boolean> {
  return getActiveTreeStore().claimPushCoalesceWindow(handle, windowMs);
}
