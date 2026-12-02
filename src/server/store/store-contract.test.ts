import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FileTreeStore } from "@/lib/store/file-store";
import { MemoryTreeStore } from "@/lib/store/memory-store";
import type {
  IdempotencyEntry,
  PushState,
  StoredTreeRecord,
  TreeMeta,
  TreeStore,
} from "@/lib/store/types";
import { defaultTreeConfig, parseInstagramHandle } from "@/lib/tree-config";
import { ditheredRampIndex } from "@/features/tree/engine";
import { hashOAuthSubject } from "@/server/security/crypto-tokens";

const tempDir = path.join(os.tmpdir(), `hoho-store-contract-${process.pid}`);

afterAll(async () => {
  await fs.rm(tempDir, { recursive: true, force: true });
});

function createStoreSuite(
  name: string,
  factory: () => Promise<TreeStore>,
): void {
  describe(`TreeStore contract (${name})`, () => {
    it("enforces atomic createTreeIfAbsent, OAuth opaque binding/lookup/unbinding, and full deleteTree wipe", async () => {
      const store = await factory();
      const now = new Date().toISOString();
      const meta: TreeMeta = {
        handle: "contract_tree",
        ownerTokenHash: "a".repeat(64),
        config: defaultTreeConfig("contract_tree"),
        createdAt: now,
        updatedAt: now,
      };

      const [first, second] = await Promise.all([
        store.createTreeIfAbsent(meta),
        store.createTreeIfAbsent({ ...meta, ownerTokenHash: "b".repeat(64) }),
      ]);
      expect([first, second].filter(Boolean)).toHaveLength(1);

      const subjectHash = hashOAuthSubject("google", "google-sub-12345");
      expect(subjectHash).toHaveLength(64);
      expect(subjectHash).not.toContain("google-sub-12345");

      const bound = await store.bindOAuthAccount("contract_tree", {
        provider: "google",
        subjectHash,
        linkedAt: now,
      });
      expect(bound?.oauthBindings).toHaveLength(1);
      expect(await store.findHandlesByOAuth("google", subjectHash)).toEqual([
        "contract_tree",
      ]);

      const unbound = await store.unbindOAuthAccount("contract_tree", "google");
      expect(unbound?.oauthBindings ?? []).toEqual([]);
      expect(await store.findHandlesByOAuth("google", subjectHash)).toEqual([]);

      const appended = await store.appendMessage(
        "contract_tree",
        { body: "Secret holiday wish", ornamentType: 3 },
        { idempotencyKey: "idem_01", cap: 10 },
      );
      expect(appended.ok).toBe(true);

      const deduped = await store.appendMessage(
        "contract_tree",
        { body: "Secret holiday wish", ornamentType: 3 },
        { idempotencyKey: "idem_01", cap: 10 },
      );
      expect(deduped.ok && deduped.deduped).toBe(true);

      await store.upsertPushSubscription("contract_tree", {
        endpoint: "https://push.example/sub1",
        keys: { p256dh: "k1", auth: "a1" },
        createdAt: now,
      });
      expect(await store.listPushSubscriptions("contract_tree")).toHaveLength(
        1,
      );

      expect(await store.deleteTree("contract_tree")).toBe(true);
      expect(await store.getTree("contract_tree")).toBeNull();
      expect(await store.listMessages("contract_tree")).toEqual([]);
      expect(await store.listPushSubscriptions("contract_tree")).toEqual([]);
    });
  });
}

createStoreSuite("MemoryTreeStore", async () => {
  return new MemoryTreeStore(
    new Map<string, StoredTreeRecord>(),
    new Map<string, Map<string, IdempotencyEntry>>(),
    new Map<string, PushState>(),
  );
});

let fileIdx = 0;
createStoreSuite("FileTreeStore", async () => {
  fileIdx += 1;
  const storePath = path.join(tempDir, `store-${fileIdx}.json`);
  return new FileTreeStore(
    () => storePath,
    new Map<string, StoredTreeRecord>(),
    new Map<string, Map<string, IdempotencyEntry>>(),
    () => {},
    new Map<string, PushState>(),
  );
});

describe("Instagram plain-text handle sanitizer & Bayer dither engine", () => {
  it("accepts valid plain-text Instagram handles and rejects URLs/dots/scripts", () => {
    expect(parseInstagramHandle(" @Noodle.Stack_26 ")).toBe("noodle.stack_26");
    expect(parseInstagramHandle(".leadingdot")).toBe("");
    expect(parseInstagramHandle("trailingdot.")).toBe("");
    expect(parseInstagramHandle("two..dots")).toBe("");
    expect(parseInstagramHandle("https://instagram.com/test")).toBe("");
  });

  it("maps luminance smoothly across Bayer 4x4 ordered dither cells", () => {
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const idx = ditheredRampIndex(0.65, 8, c, r);
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(8);
      }
    }
  });
});
