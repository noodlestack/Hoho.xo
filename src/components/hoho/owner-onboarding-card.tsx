"use client";

import {
  ArrowLeft,
  ArrowRight,
  Dices,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { OAuthClientStatus } from "@/features/auth/client";
import {
  OWNER_PROMPT_PRESETS,
  parseHandle,
  sanitizeHandle,
  type TreeConfig,
} from "@/lib/tree-config";
import { TREE_THEME_LIST } from "@/lib/tree-themes";

function GoogleMarkIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09A6.97 6.97 0 0 1 5.48 12c0-.72.13-1.43.36-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export interface OwnerOnboardingCardProps {
  idPrefix?: string;
  initialHandle?: string;
  config: TreeConfig;
  origin: string;
  authSubmitting: boolean;
  authError: string;
  clearAuthError: () => void;
  oauthStatus?: OAuthClientStatus;
  onStartGoogleSignIn?: () => Promise<void>;
  onUnlockWithGoogle?: (handle: string) => Promise<boolean>;
  onHandleDraftChange?: (handle: string) => void;
  onPreviewConfigChange: (patch: Partial<TreeConfig>) => void;
  onRegister: (input: {
    handle: string;
    displayName: string;
    password: string;
    configOverride?: Partial<TreeConfig>;
    bindOAuth?: boolean;
  }) => Promise<boolean>;
  onLogin: (input: { handle: string; password: string }) => Promise<boolean>;
}

/** Guided 2-step tree creation and password login card replacing raw Owner Access Keys. */
export function OwnerOnboardingCard({
  idPrefix = "owner-",
  initialHandle = "",
  config,
  origin,
  authSubmitting,
  authError,
  clearAuthError,
  oauthStatus,
  onStartGoogleSignIn,
  onUnlockWithGoogle,
  onHandleDraftChange,
  onPreviewConfigChange,
  onRegister,
  onLogin,
}: OwnerOnboardingCardProps) {
  const googleActiveSession = oauthStatus?.oauthSession;
  const googleLinkedHandles = googleActiveSession?.linkedHandles ?? [];
  const [authTab, setAuthTab] = useState<"create" | "login">("create");
  const [step, setStep] = useState<1 | 2>(1);
  const [displayName, setDisplayName] = useState<string>(
    config.displayName && !config.displayName.startsWith("@")
      ? config.displayName
      : "",
  );
  const [handleInput, setHandleInput] = useState<string>("");
  const [loginHandleInput, setLoginHandleInput] =
    useState<string>(initialHandle);
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [promptIdx, setPromptIdx] = useState<number>(0);
  const [localHint, setLocalHint] = useState<string>("");

  const cleanHandle = parseHandle(handleInput);
  const previewHost = (origin || "https://hoho-xo.vercel.app").replace(
    /^https?:\/\//i,
    "",
  );

  function switchAuthTab(next: "create" | "login") {
    setAuthTab(next);
    setStep(1);
    setLocalHint("");
    clearAuthError();
  }

  function handleStepOneNext(event: FormEvent) {
    event.preventDefault();
    setLocalHint("");
    clearAuthError();
    if (!cleanHandle) {
      setLocalHint(
        "Pick a handle using 3–20 letters, numbers, or underscores.",
      );
      return;
    }
    if (!googleActiveSession && password.trim().length < 6) {
      setLocalHint("Choose a password with at least 6 characters.");
      return;
    }
    onPreviewConfigChange({
      displayName: displayName.trim() || `@${cleanHandle}`,
    });
    setStep(2);
  }

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    if (!cleanHandle) {
      setStep(1);
      return;
    }
    await onRegister({
      handle: cleanHandle,
      displayName: displayName.trim() || `@${cleanHandle}`,
      password,
      bindOAuth: Boolean(googleActiveSession),
      configOverride: {
        themeId: config.themeId,
        prompt: config.prompt,
      },
    });
  }

  async function handleLoginSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalHint("");
    clearAuthError();
    const targetLoginHandle = parseHandle(loginHandleInput);
    if (!targetLoginHandle) {
      setLocalHint("Enter your @handle first.");
      return;
    }
    if (!password.trim()) {
      setLocalHint("Enter your password to log in.");
      return;
    }
    await onLogin({ handle: targetLoginHandle, password });
  }

  function cycleGreetingPrompt() {
    const nextIdx = (promptIdx + 1) % OWNER_PROMPT_PRESETS.length;
    setPromptIdx(nextIdx);
    onPreviewConfigChange({ prompt: OWNER_PROMPT_PRESETS[nextIdx] });
  }

  return (
    <div className="onboarding-flow">
      <div className="onboarding-hero">
        <span className="onboarding-badge">
          <Sparkles size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Holiday Tree &amp; Secret Letters</span>
        </span>
        <h1 className="onboarding-title">
          {authTab === "create"
            ? step === 1
              ? "Plant your holiday tree"
              : "Style your tree & greeting"
            : "Welcome back to your tree"}
        </h1>
        <p className="onboarding-subtitle">
          {authTab === "create"
            ? step === 1
              ? "Share one link or QR code. Friends send anonymous letters that hang on your 3D tree and unfold like real mail."
              : "Tap a theme to preview your live 3D tree, then set the question friends see when they scan your QR."
            : "Sign in with your @handle and password to unwrap your letters, customize your tree, or export HD keepsakes."}
        </p>
      </div>

      <div
        className="auth-mode-tabs"
        role="tablist"
        aria-label="Account access"
      >
        <span
          className="auth-mode-indicator"
          aria-hidden="true"
          style={{
            transform: `translateX(${authTab === "create" ? 0 : 100}%)`,
          }}
        />
        <button
          type="button"
          role="tab"
          aria-selected={authTab === "create"}
          className="auth-mode-tab"
          onClick={() => switchAuthTab("create")}
        >
          <UserPlus size={14} strokeWidth={2.1} aria-hidden="true" />
          <span>Create My Tree</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={authTab === "login"}
          className="auth-mode-tab"
          onClick={() => switchAuthTab("login")}
        >
          <LogIn size={14} strokeWidth={2.1} aria-hidden="true" />
          <span>Log In</span>
        </button>
      </div>

      {authError || localHint ? (
        <div className="error-box" role="alert">
          {authError || localHint}
        </div>
      ) : null}

      {oauthStatus?.googleEnabled ? (
        googleActiveSession ? (
          <div className="key-box">
            <span className="section-label">
              Google session ready · Private recovery
            </span>
            {googleLinkedHandles.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {googleLinkedHandles.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className="secondary-btn"
                    disabled={authSubmitting}
                    onClick={() => void onUnlockWithGoogle?.(h)}
                  >
                    <GoogleMarkIcon />
                    <span>Unlock @{h}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="tree-meta-line">
                Your new tree below will automatically link to your Google
                account (opaque ID hash only — email &amp; photo are never
                stored).
              </p>
            )}
          </div>
        ) : onStartGoogleSignIn ? (
          <button
            type="button"
            className="secondary-btn w-full"
            disabled={authSubmitting}
            onClick={() => void onStartGoogleSignIn()}
          >
            <GoogleMarkIcon />
            <span>Continue with Google (Owner recovery)</span>
          </button>
        ) : null
      ) : null}

      {authTab === "create" ? (
        step === 1 ? (
          <form className="onboarding-form" onSubmit={handleStepOneNext}>
            <div className="onboarding-step-row">
              <span className="onboarding-step-pill">
                Step 1 of 2 · Account
              </span>
              <span className="onboarding-step-note">
                Free · No email needed
              </span>
            </div>

            <div className="edit-field">
              <label
                htmlFor={`${idPrefix}setup-name`}
                className="section-label"
              >
                Your display name
              </label>
              <input
                id={`${idPrefix}setup-name`}
                type="text"
                className="social-input"
                placeholder="e.g. Mia or Mia's Holiday Tree"
                maxLength={32}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  onPreviewConfigChange({
                    displayName: e.target.value || `@${cleanHandle ?? "you"}`,
                  });
                }}
              />
            </div>

            <div className="edit-field">
              <label
                htmlFor={`${idPrefix}handle-input`}
                className="section-label"
              >
                Choose your @handle
              </label>
              <div className="handle-prefix-wrap">
                <span className="handle-at-prefix" aria-hidden="true">
                  @
                </span>
                <input
                  id={`${idPrefix}handle-input`}
                  type="text"
                  className="social-input has-at-prefix is-mono"
                  placeholder="mia_2026"
                  maxLength={20}
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={handleInput}
                  onChange={(e) => {
                    const sanitized = sanitizeHandle(e.target.value);
                    setHandleInput(sanitized);
                    onHandleDraftChange?.(sanitized);
                    if (localHint) setLocalHint("");
                    clearAuthError();
                  }}
                />
              </div>
              <p className="onboarding-url-preview">
                Friends message you at:{" "}
                <strong>
                  {previewHost}/t/{cleanHandle ?? "your_handle"}
                </strong>
              </p>
            </div>

            <div className="edit-field">
              <label
                htmlFor={`${idPrefix}password-input`}
                className="section-label"
              >
                Create a password (min 6 characters)
              </label>
              <div className="password-field-wrap">
                <Lock
                  size={15}
                  strokeWidth={2}
                  className="password-field-icon"
                  aria-hidden="true"
                />
                <input
                  id={`${idPrefix}password-input`}
                  type={showPassword ? "text" : "password"}
                  className="social-input has-leading-icon has-trailing-btn"
                  placeholder="Keep your letters private"
                  minLength={6}
                  maxLength={128}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localHint) setLocalHint("");
                    clearAuthError();
                  }}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? (
                    <EyeOff size={15} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Eye size={15} strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button type="submit" className="primary-btn">
              <span>Continue to Tree Style</span>
              <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <form
            className="onboarding-form"
            onSubmit={(e) => void handleCreateSubmit(e)}
          >
            <div className="onboarding-step-row">
              <button
                type="button"
                className="step-back-link"
                onClick={() => setStep(1)}
              >
                <ArrowLeft size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Back</span>
              </button>
              <span className="onboarding-step-pill">
                Step 2 of 2 · @{cleanHandle}
              </span>
            </div>

            <div>
              <span className="section-label">Pick your tree theme</span>
              <div
                className="theme-grid"
                role="group"
                aria-label="Tree color theme"
              >
                {TREE_THEME_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="theme-swatch-btn"
                    aria-pressed={config.themeId === item.id}
                    onClick={() => onPreviewConfigChange({ themeId: item.id })}
                  >
                    <span
                      className="theme-dot"
                      style={
                        {
                          "--swatch-color": item.swatch,
                          backgroundColor: item.swatch,
                        } as React.CSSProperties
                      }
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="edit-field">
              <div className="prompt-header-row">
                <label
                  htmlFor={`${idPrefix}setup-prompt`}
                  className="section-label m-0"
                >
                  Your holiday prompt
                </label>
                <button
                  type="button"
                  className="dice-btn"
                  aria-label="Randomize prompt"
                  onClick={cycleGreetingPrompt}
                >
                  <Dices size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Randomize</span>
                </button>
              </div>
              <textarea
                id={`${idPrefix}setup-prompt`}
                className="edit-textarea"
                maxLength={140}
                value={config.prompt}
                onChange={(e) =>
                  onPreviewConfigChange({ prompt: e.target.value })
                }
              />
            </div>

            <button
              type="submit"
              className="primary-btn"
              disabled={authSubmitting}
            >
              <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>
                {authSubmitting
                  ? "Planting your tree..."
                  : "Create Tree & Get My QR"}
              </span>
            </button>
          </form>
        )
      ) : (
        <form
          className="onboarding-form"
          onSubmit={(e) => void handleLoginSubmit(e)}
        >
          <div className="edit-field">
            <label
              htmlFor={`${idPrefix}login-handle`}
              className="section-label"
            >
              Your tree @handle
            </label>
            <div className="handle-prefix-wrap">
              <span className="handle-at-prefix" aria-hidden="true">
                @
              </span>
              <input
                id={`${idPrefix}login-handle`}
                type="text"
                className="social-input has-at-prefix is-mono"
                placeholder="your_handle"
                maxLength={20}
                autoCapitalize="none"
                autoCorrect="off"
                value={loginHandleInput}
                onChange={(e) => {
                  setLoginHandleInput(sanitizeHandle(e.target.value));
                  if (localHint) setLocalHint("");
                  clearAuthError();
                }}
              />
            </div>
          </div>

          <div className="edit-field">
            <label
              htmlFor={`${idPrefix}login-password`}
              className="section-label"
            >
              Password
            </label>
            <div className="password-field-wrap">
              <Lock
                size={15}
                strokeWidth={2}
                className="password-field-icon"
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}login-password`}
                type={showPassword ? "text" : "password"}
                className="social-input has-leading-icon has-trailing-btn"
                placeholder="Enter your password"
                maxLength={128}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localHint) setLocalHint("");
                  clearAuthError();
                }}
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff size={15} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Eye size={15} strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="tree-meta-line">
              Created a tree earlier? You can also sign in here using your saved
              access key.
            </p>
          </div>

          <button
            type="submit"
            className="primary-btn"
            disabled={authSubmitting}
          >
            <LogIn size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>
              {authSubmitting ? "Signing in..." : "Log In to My Tree"}
            </span>
          </button>
        </form>
      )}

      {authTab === "create" && initialHandle ? (
        <button
          type="button"
          className="dice-btn self-start"
          onClick={() => {
            setLoginHandleInput(initialHandle);
            switchAuthTab("login");
          }}
        >
          <LogIn size={13} strokeWidth={2} aria-hidden="true" />
          <span>Returning to @{initialHandle}? Log in →</span>
        </button>
      ) : null}

      <p
        className="tree-meta-line border-t border-white/10 pt-2.5 font-mono text-[10.5px] tracking-wide"
        aria-label="How Hoho.xo works"
      >
        01 CLAIM · 02 SHARE QR · 03 UNFOLD LETTERS
      </p>
    </div>
  );
}
