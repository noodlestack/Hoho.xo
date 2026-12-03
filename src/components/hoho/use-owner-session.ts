import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  type ClaimApiResponse,
  type ClaimOutcome,
} from "@/components/hoho/experience-helpers";
import {
  bindExistingTreeToOAuth,
  claimTreeWithOAuth,
  deleteTreeAccount,
  disconnectTreeFromOAuth,
  fetchOAuthStatus,
  signOutBetterAuthSession,
  startSocialSignIn,
  unlockTreeWithOAuth,
  type OAuthClientStatus,
} from "@/features/auth/client";
import { saveStoredMessages, type TreeMessage } from "@/lib/messages";
import { playOrnamentChime } from "@/lib/sound";
import type { OAuthProviderId } from "@/lib/store";
import {
  clearActiveOwnerHandle,
  defaultTreeConfig,
  parseHandle,
  saveActiveOwnerHandle,
  saveTreeConfig,
  type TreeConfig,
} from "@/lib/tree-config";

const inflightClaims = new Map<string, Promise<ClaimOutcome>>();

export interface UseOwnerSessionOptions {
  isOwnerMode: boolean;
  initialSafeHandle: string;
  activeHandle: string;
  setActiveHandle: Dispatch<SetStateAction<string>>;
  config: TreeConfig;
  setConfig: Dispatch<SetStateAction<TreeConfig>>;
  setMessages: Dispatch<SetStateAction<TreeMessage[]>>;
  setServerSynced: Dispatch<SetStateAction<boolean>>;
  soundEnabled: boolean;
  seedKnownMessages: (list: TreeMessage[]) => void;
  resetMailTracking: () => void;
  showToast: (message: string, variant?: "success" | "info" | "error") => void;
}

export function useOwnerSession({
  isOwnerMode,
  initialSafeHandle,
  activeHandle,
  setActiveHandle,
  config,
  setConfig,
  setMessages,
  setServerSynced,
  soundEnabled,
  seedKnownMessages,
  resetMailTracking,
  showToast,
}: UseOwnerSessionOptions) {
  const [handleDraft, setHandleDraft] = useState<string>(initialSafeHandle);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(isOwnerMode);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [hasPassword, setHasPassword] = useState<boolean>(true);
  const [linkedProviders, setLinkedProviders] = useState<OAuthProviderId[]>([]);
  const [oauthStatus, setOauthStatus] = useState<OAuthClientStatus>({
    googleEnabled: false,
    facebookEnabled: false,
    oauthSession: null,
  });
  const [ownerKey, setOwnerKey] = useState<string>("");
  const [unlockDraft, setUnlockDraft] = useState<string>("");
  const [ownerClaimError, setOwnerClaimError] = useState<string>("");
  const handledLinkQueryRef = useRef<boolean>(false);

  const refreshOAuthStatus = useCallback(async () => {
    if (!isOwnerMode) return;
    const status = await fetchOAuthStatus();
    setOauthStatus(status);
  }, [isOwnerMode]);

  useEffect(() => {
    if (!isOwnerMode) return;
    let cancelled = false;
    void fetchOAuthStatus().then((status) => {
      if (!cancelled) setOauthStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [isOwnerMode]);

  const applyAuthenticatedOwnerPayload = useCallback(
    (clean: string, data: ClaimApiResponse, fallbackCfg?: TreeConfig) => {
      const savedCfg = data.config ?? fallbackCfg ?? defaultTreeConfig(clean);
      const list = Array.isArray(data.messages) ? data.messages : [];
      resetMailTracking();
      setActiveHandle(clean);
      setHandleDraft(clean);
      setConfig(savedCfg);
      seedKnownMessages(list);
      setMessages(list);
      saveActiveOwnerHandle(clean);
      saveTreeConfig(clean, savedCfg);
      saveStoredMessages(list, clean);
      setHasPassword(Boolean(data.hasPassword));
      setLinkedProviders(data.linkedProviders ?? []);
      setIsAuthenticated(true);
      setServerSynced(true);
      setOwnerClaimError("");
    },
    [
      resetMailTracking,
      seedKnownMessages,
      setActiveHandle,
      setConfig,
      setMessages,
      setServerSynced,
    ],
  );

  const checkSession = useCallback(
    async (targetHandle: string): Promise<boolean> => {
      const clean = parseHandle(targetHandle);
      if (!isOwnerMode || !clean) {
        setAuthChecking(false);
        return false;
      }
      try {
        const res = await fetch("/api/trees", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle: clean, mode: "session" }),
        });
        const data = (await res.json().catch(() => ({}))) as ClaimApiResponse;
        if (res.ok && data.ok && data.authenticated) {
          setIsAuthenticated(true);
          setServerSynced(true);
          setHasPassword(Boolean(data.hasPassword));
          setLinkedProviders(data.linkedProviders ?? []);
          setOwnerClaimError("");
          setActiveHandle(clean);
          setHandleDraft(clean);
          if (data.config) {
            setConfig(data.config);
            saveTreeConfig(clean, data.config);
          }
          if (Array.isArray(data.messages)) {
            seedKnownMessages(data.messages);
            setMessages(data.messages);
            saveStoredMessages(data.messages, clean);
          }
          return true;
        }
        setIsAuthenticated(false);
        setServerSynced(false);
        return false;
      } catch {
        setServerSynced(false);
        return false;
      } finally {
        setAuthChecking(false);
      }
    },
    [
      isOwnerMode,
      seedKnownMessages,
      setActiveHandle,
      setConfig,
      setMessages,
      setServerSynced,
    ],
  );

  // Auto-complete `?google_link=<handle>` after returning from Google OAuth in Owner Settings
  useEffect(() => {
    if (
      !isOwnerMode ||
      !isAuthenticated ||
      !activeHandle ||
      handledLinkQueryRef.current ||
      typeof window === "undefined"
    ) {
      return;
    }
    const url = new URL(window.location.href);
    const linkTarget = parseHandle(url.searchParams.get("google_link") ?? "");
    if (!linkTarget || linkTarget !== activeHandle) return;
    handledLinkQueryRef.current = true;
    url.searchParams.delete("google_link");
    window.history.replaceState({}, "", url.pathname + url.search);

    void bindExistingTreeToOAuth(activeHandle).then((res) => {
      if (res.ok) {
        setLinkedProviders(res.linkedProviders ?? ["google"]);
        void refreshOAuthStatus();
        showToast(`Connected Google recovery to @${activeHandle}!`);
      } else {
        showToast(res.error ?? "Could not link Google right now.", "error");
      }
    });
  }, [
    activeHandle,
    isAuthenticated,
    isOwnerMode,
    refreshOAuthStatus,
    showToast,
  ]);

  const registerTreeAccount = useCallback(
    async (input: {
      handle: string;
      displayName: string;
      password: string;
      configOverride?: Partial<TreeConfig>;
      bindOAuth?: boolean;
    }): Promise<boolean> => {
      const clean = parseHandle(input.handle);
      if (!clean) {
        setOwnerClaimError(
          "Handles use 3–20 letters, numbers, or underscores.",
        );
        return false;
      }
      const useOAuthClaim = Boolean(
        input.bindOAuth && oauthStatus.oauthSession,
      );
      if (!useOAuthClaim && input.password.trim().length < 6) {
        setOwnerClaimError("Choose a password with at least 6 characters.");
        return false;
      }

      setAuthSubmitting(true);
      setOwnerClaimError("");
      try {
        const nextCfg: TreeConfig = {
          ...defaultTreeConfig(clean),
          ...config,
          ...(input.configOverride ?? {}),
          handle: clean,
          displayName: input.displayName.trim() || `@${clean}`,
        };

        let ok = false;
        let data: ClaimApiResponse = {};

        if (useOAuthClaim) {
          const out = await claimTreeWithOAuth({
            handle: clean,
            password: input.password.trim() || undefined,
            config: nextCfg,
          });
          ok = out.status >= 200 && out.status < 300 && Boolean(out.data.ok);
          data = out.data;
        } else {
          const res = await fetch("/api/trees", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              handle: clean,
              mode: "register",
              password: input.password.trim(),
              config: nextCfg,
            }),
          });
          data = (await res.json().catch(() => ({}))) as ClaimApiResponse;
          ok = res.ok && Boolean(data.ok);
        }

        if (!ok) {
          setOwnerClaimError(
            data.error ?? "Could not create your tree right now.",
          );
          return false;
        }

        applyAuthenticatedOwnerPayload(clean, data, nextCfg);
        if (useOAuthClaim) void refreshOAuthStatus();
        if (soundEnabled) playOrnamentChime("celebrate");
        showToast(`Tree @${clean} is live! Share your link or QR.`);
        return true;
      } catch {
        setOwnerClaimError("Network error — please try again.");
        return false;
      } finally {
        setAuthSubmitting(false);
      }
    },
    [
      applyAuthenticatedOwnerPayload,
      config,
      oauthStatus.oauthSession,
      refreshOAuthStatus,
      showToast,
      soundEnabled,
    ],
  );

  const loginTreeAccount = useCallback(
    async (input: { handle: string; password: string }): Promise<boolean> => {
      const clean = parseHandle(input.handle);
      if (!clean) {
        setOwnerClaimError(
          "Enter a valid handle (3–20 letters, numbers, or underscores).",
        );
        return false;
      }
      if (!input.password.trim()) {
        setOwnerClaimError("Enter your password to log in.");
        return false;
      }

      setAuthSubmitting(true);
      setOwnerClaimError("");
      try {
        const res = await fetch("/api/trees", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: clean,
            mode: "login",
            password: input.password.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as ClaimApiResponse;
        if (!res.ok || !data.ok) {
          setOwnerClaimError(
            data.error ?? "Invalid handle or password. Please try again.",
          );
          return false;
        }

        applyAuthenticatedOwnerPayload(clean, data);
        if (soundEnabled) playOrnamentChime("open");
        showToast(`Welcome back, ${data.config?.displayName || `@${clean}`}!`);
        return true;
      } catch {
        setOwnerClaimError("Network error — please try again.");
        return false;
      } finally {
        setAuthSubmitting(false);
      }
    },
    [applyAuthenticatedOwnerPayload, showToast, soundEnabled],
  );

  const unlockWithGoogle = useCallback(
    async (targetHandle: string): Promise<boolean> => {
      const clean = parseHandle(targetHandle);
      if (!clean) return false;
      setAuthSubmitting(true);
      setOwnerClaimError("");
      try {
        const { status, data } = await unlockTreeWithOAuth(clean);
        if (status < 200 || status >= 300 || !data.ok) {
          setOwnerClaimError(
            data.error ?? `Could not unlock @${clean} with Google.`,
          );
          return false;
        }
        applyAuthenticatedOwnerPayload(clean, data);
        if (soundEnabled) playOrnamentChime("open");
        showToast(`Unlocked @${clean} with Google!`);
        return true;
      } catch {
        setOwnerClaimError("Network error unlocking tree.");
        return false;
      } finally {
        setAuthSubmitting(false);
      }
    },
    [applyAuthenticatedOwnerPayload, showToast, soundEnabled],
  );

  const startGoogleSignInFlow = useCallback(
    async (callbackPath = "/"): Promise<void> => {
      setOwnerClaimError("");
      const res = await startSocialSignIn("google", callbackPath);
      if (!res.ok) {
        setOwnerClaimError(res.error ?? "Could not start Google sign-in.");
      }
    },
    [],
  );

  const connectGoogleToActiveTree = useCallback(async (): Promise<void> => {
    const clean = parseHandle(activeHandle);
    if (!clean) return;
    if (oauthStatus.oauthSession?.provider === "google") {
      const res = await bindExistingTreeToOAuth(clean);
      if (res.ok) {
        setLinkedProviders(res.linkedProviders ?? ["google"]);
        void refreshOAuthStatus();
        showToast(`Connected Google recovery to @${clean}!`);
      } else {
        showToast(res.error ?? "Could not connect Google.", "error");
      }
      return;
    }
    await startGoogleSignInFlow(`/?google_link=${encodeURIComponent(clean)}`);
  }, [
    activeHandle,
    oauthStatus.oauthSession?.provider,
    refreshOAuthStatus,
    showToast,
    startGoogleSignInFlow,
  ]);

  const disconnectGoogleFromActiveTree =
    useCallback(async (): Promise<boolean> => {
      const clean = parseHandle(activeHandle);
      if (!clean) return false;
      const res = await disconnectTreeFromOAuth(clean, "google");
      if (!res.ok) {
        showToast(res.error ?? "Could not disconnect Google.", "error");
        return false;
      }
      setLinkedProviders(res.linkedProviders ?? []);
      void refreshOAuthStatus();
      showToast(`Disconnected Google from @${clean}.`, "info");
      return true;
    }, [activeHandle, refreshOAuthStatus, showToast]);

  const deleteActiveTreeAndData = useCallback(async (): Promise<boolean> => {
    const clean = parseHandle(activeHandle);
    if (!clean) return false;
    const res = await deleteTreeAccount(clean);
    if (!res.ok) {
      showToast(res.error ?? "Could not delete tree.", "error");
      return false;
    }
    clearActiveOwnerHandle();
    try {
      window.localStorage.removeItem(`hoho_config_${clean}`);
      window.localStorage.removeItem(`hoho_messages_${clean}`);
    } catch {
      // Ignore storage errors
    }
    resetMailTracking();
    setIsAuthenticated(false);
    setServerSynced(false);
    setActiveHandle("");
    setMessages([]);
    setLinkedProviders([]);
    setOwnerKey("");
    setOwnerClaimError("");
    void refreshOAuthStatus();
    showToast(`Deleted @${clean} and all stored letters.`, "info");
    return true;
  }, [
    activeHandle,
    refreshOAuthStatus,
    resetMailTracking,
    setActiveHandle,
    setMessages,
    setServerSynced,
    showToast,
  ]);

  const logoutOwner = useCallback(async () => {
    const prevHandle = activeHandle;
    clearActiveOwnerHandle();
    resetMailTracking();
    setIsAuthenticated(false);
    setServerSynced(false);
    setActiveHandle("");
    setMessages([]);
    setLinkedProviders([]);
    setOwnerKey("");
    setOwnerClaimError("");
    if (prevHandle) {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: prevHandle }),
      }).catch(() => {});
    }
    if (oauthStatus.oauthSession) {
      await signOutBetterAuthSession();
      void refreshOAuthStatus();
    }
    showToast("Signed out of your tree", "info");
  }, [
    activeHandle,
    oauthStatus.oauthSession,
    refreshOAuthStatus,
    resetMailTracking,
    setActiveHandle,
    setMessages,
    setServerSynced,
    showToast,
  ]);

  const updateOwnerPassword = useCallback(
    async (newPassword: string): Promise<boolean> => {
      const clean = parseHandle(activeHandle);
      if (!clean) return false;
      if (newPassword.trim().length < 6) {
        showToast("Password must be at least 6 characters.", "error");
        return false;
      }
      try {
        const res = await fetch("/api/trees", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: clean,
            newPassword: newPassword.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as ClaimApiResponse;
        if (!res.ok || !data.ok) {
          showToast(data.error ?? "Could not update password.", "error");
          return false;
        }
        setHasPassword(true);
        showToast("Account password updated!");
        return true;
      } catch {
        showToast("Network error updating password.", "error");
        return false;
      }
    },
    [activeHandle, showToast],
  );

  const claimOrSyncOwner = useCallback(
    async (
      targetHandle: string,
      explicitKey?: string,
      seedConfig?: TreeConfig,
    ): Promise<boolean> => {
      if (!isOwnerMode || !parseHandle(targetHandle)) return false;
      const providedKey = explicitKey?.trim() ?? "";
      const dedupeKey = `${targetHandle}:${providedKey || "cookie"}`;

      try {
        let pending = inflightClaims.get(dedupeKey);
        if (!pending) {
          pending = (async () => {
            const res = await fetch("/api/trees", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                handle: targetHandle,
                ...(providedKey ? { ownerKey: providedKey } : {}),
                ...(seedConfig ? { config: seedConfig } : {}),
              }),
            });
            const data = (await res
              .json()
              .catch(() => ({}))) as ClaimApiResponse;
            return { status: res.status, data, usedKey: providedKey };
          })().finally(() => {
            inflightClaims.delete(dedupeKey);
          });
          inflightClaims.set(dedupeKey, pending);
        }

        const { status, data } = await pending;
        if (status === 409) {
          setServerSynced(false);
          setOwnerKey("");
          setOwnerClaimError(
            data.error ??
              `@${targetHandle} is already taken. Log in with your password or choose another handle.`,
          );
          return false;
        }

        if (status < 200 || status >= 300 || !data.ok) {
          setServerSynced(false);
          return false;
        }

        if (data.created && data.ownerKey) {
          setOwnerKey(data.ownerKey);
        } else {
          setOwnerKey("");
        }

        setHasPassword(Boolean(data.hasPassword));
        setLinkedProviders(data.linkedProviders ?? []);
        setIsAuthenticated(true);
        setOwnerClaimError("");
        setServerSynced(true);

        if (data.config) {
          setConfig(data.config);
          saveTreeConfig(targetHandle, data.config);
        }
        if (Array.isArray(data.messages)) {
          seedKnownMessages(data.messages);
          setMessages(data.messages);
          saveStoredMessages(data.messages, targetHandle);
        }
        return true;
      } catch {
        setServerSynced(false);
        return false;
      }
    },
    [isOwnerMode, seedKnownMessages, setConfig, setMessages, setServerSynced],
  );

  const commitHandleChange = useCallback(
    async (rawValue: string) => {
      if (!isOwnerMode) return;
      const nextHandle = parseHandle(rawValue);
      if (!nextHandle) {
        showToast(
          "Handles use 3–20 letters, numbers, or underscores.",
          "error",
        );
        return;
      }
      setHandleDraft(nextHandle);
      if (nextHandle === activeHandle && isAuthenticated) return;

      const sessionOk = await checkSession(nextHandle);
      if (sessionOk) {
        saveActiveOwnerHandle(nextHandle);
        showToast(`Switched to @${nextHandle}`);
        return;
      }

      setOwnerClaimError(
        `Log in with the password for @${nextHandle} or create a new tree.`,
      );
      setIsAuthenticated(false);
    },
    [activeHandle, checkSession, isAuthenticated, isOwnerMode, showToast],
  );

  const handleUnlockWithKey = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      const targetHandle =
        parseHandle(activeHandle) ?? parseHandle(handleDraft);
      if (!targetHandle) {
        showToast("Enter a valid handle first.", "error");
        return;
      }
      const cleanedKey = unlockDraft.trim();
      if (!cleanedKey) return;
      const ok = await loginTreeAccount({
        handle: targetHandle,
        password: cleanedKey,
      });
      if (ok) {
        setUnlockDraft("");
      }
    },
    [activeHandle, handleDraft, loginTreeAccount, showToast, unlockDraft],
  );

  return {
    handleDraft,
    setHandleDraft,
    isAuthenticated,
    setIsAuthenticated,
    authChecking,
    setAuthChecking,
    authSubmitting,
    hasPassword,
    linkedProviders,
    oauthStatus,
    ownerKey,
    setOwnerKey,
    unlockDraft,
    setUnlockDraft,
    ownerClaimError,
    setOwnerClaimError,
    checkSession,
    registerTreeAccount,
    loginTreeAccount,
    unlockWithGoogle,
    startGoogleSignInFlow,
    connectGoogleToActiveTree,
    disconnectGoogleFromActiveTree,
    deleteActiveTreeAndData,
    logoutOwner,
    updateOwnerPassword,
    claimOrSyncOwner,
    commitHandleChange,
    handleUnlockWithKey,
  };
}
