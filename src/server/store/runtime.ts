import os from "node:os";
import path from "node:path";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import {
  createStoreAdapters,
  selectTreeStore,
  type IdempotencyEntry,
  type PushState,
  type StoreAdapters,
  type StoredTreeRecord,
  type TreeStore,
} from "@/lib/store";

interface SharedStoreState {
  memoryTrees: Map<string, StoredTreeRecord>;
  idempotency: Map<string, Map<string, IdempotencyEntry>>;
  pushStates: Map<string, PushState>;
  fsUnavailable: boolean;
  adapters?: StoreAdapters;
}

const globalForHohoStore = globalThis as typeof globalThis & {
  __hohoSharedStore?: SharedStoreState;
};

export function getKvEnv(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (url && token) {
    return { url: url.replace(/\/$/, ""), token };
  }
  return null;
}

export function getStoreFilePath(): string {
  if (process.env.HOHO_STORE_FILE) {
    return process.env.HOHO_STORE_FILE;
  }
  if (process.env.NODE_ENV !== "production") {
    return path.join(os.tmpdir(), "hoho-xo-dev-store.json");
  }
  return path.join(process.cwd(), ".data", "hoho-store.json");
}

function getSharedState(): SharedStoreState {
  if (!globalForHohoStore.__hohoSharedStore) {
    globalForHohoStore.__hohoSharedStore = {
      memoryTrees: new Map<string, StoredTreeRecord>(),
      idempotency: new Map<string, Map<string, IdempotencyEntry>>(),
      pushStates: new Map<string, PushState>(),
      fsUnavailable: false,
    };
  }
  if (!globalForHohoStore.__hohoSharedStore.adapters) {
    const state = globalForHohoStore.__hohoSharedStore;
    state.adapters = createStoreAdapters({
      getKvEnv,
      getFilePath: getStoreFilePath,
      memoryTrees: state.memoryTrees,
      idempotency: state.idempotency,
      pushStates: state.pushStates,
      markFsUnavailable: () => {
        state.fsUnavailable = true;
      },
    });
  }
  return globalForHohoStore.__hohoSharedStore;
}

export function getActiveTreeStore(): TreeStore {
  const state = getSharedState();
  return selectTreeStore(getStorageMode(), state.adapters!);
}

export function getStorageMode(): "kv" | "file" | "memory" {
  if (getKvEnv()) return "kv";
  return getSharedState().fsUnavailable ? "memory" : "file";
}

export function isDurableStorage(): boolean {
  const mode = getStorageMode();
  if (mode === "kv") return true;
  if (mode === "file") return !Boolean(process.env.VERCEL);
  return false;
}

export function isStorageConfiguredForRuntime(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const requiresKv =
    Boolean(process.env.VERCEL) || process.env.HOHO_REQUIRE_DURABLE === "1";
  if (requiresKv && !getKvEnv()) {
    return false;
  }
  return true;
}

export function isSiteUrlConfigured(): boolean {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    if (
      parsed.hostname === "your-domain.example" ||
      parsed.origin === "https://hoho.xo"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function resetMemoryStoreForTests(): void {
  const state = getSharedState();
  state.memoryTrees.clear();
  state.idempotency.clear();
  state.pushStates.clear();
  state.fsUnavailable = false;
  resetRateLimitForTests();
}
