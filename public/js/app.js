/* Hoho.xo — Lightweight Vanilla JS Experience Controller */
(function () {
  const bootEl = document.getElementById("hoho-bootstrap");
  if (!bootEl) return;
  const BOOT = JSON.parse(bootEl.textContent || "{}");
  const isOwner = BOOT.mode === "owner";

  const state = {
    handle: BOOT.initialHandle || "",
    authenticated: false,
    config: (BOOT.initialPublicTree && BOOT.initialPublicTree.config) || {
      handle: "", displayName: "Your Holiday Tree", prompt: BOOT.ownerPrompts[0],
      mutedWords: "", instagramHandle: "", themeId: "fairy", topper: "star",
      shape: "classic", scenery: "night", showSnow: true, showGarland: true,
      showOrnaments: true, pauseInbox: false, christmasLock: false, supporter: false,
    },
    messages: (BOOT.initialPublicTree && BOOT.initialPublicTree.ornaments) || [],
    totalVisible: (BOOT.initialPublicTree && BOOT.initialPublicTree.totalVisible) || 0,
    linkedProviders: [],
    oauthStatus: { googleEnabled: false, oauthSession: null },
    viewMode: "tree",
    zoom: 1,
    activeMessage: null,
    selectedOrnament: -1,
    exportAspect: "story",
    promptIdx: 0,
    ideaIdx: 0,
    handwriting: false,
  };

  const $ = (id) => document.getElementById(id);
  const currentTheme = () => BOOT.themes[state.config.themeId] || BOOT.themes.fairy;
  const shareUrlFor = (h) => `${window.location.origin}/t/${h || "your_handle"}`;

  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function applyThemeAccent() {
    const th = currentTheme();
    document.documentElement.style.setProperty("--accent", th.swatch);
    if (renderer) {
      renderer.setTheme(th);
      renderer.setConfig(state.config);
      renderer.setOrnaments(state.messages.filter((m) => m.status !== "hidden"));
    }
  }

  // Initialize WebGL2 ASCII Tree Renderer
  const canvas = $("tree-canvas");
  const renderer = window.HohoTreeRenderer.createTreeRenderer(canvas, {
    theme: currentTheme(),
    config: state.config,
    ornaments: state.messages,
    ornamentColors: BOOT.ornamentColors,
    ornamentTypes: BOOT.ornaments,
    qrUrl: shareUrlFor(state.handle || "hoho"),
    seed: state.handle || "hoho",
    onTapCanvas: () => setViewMode(state.viewMode === "qr" ? "tree" : "qr"),
    onSelectOrnament: (orn) => {
      if (isOwner && state.authenticated) openLetterModal(orn);
    },
  });
  renderer.setQrUrl(shareUrlFor(state.handle || "hoho"), state.handle || "hoho");

  function setViewMode(mode) {
    state.viewMode = mode;
    renderer.setViewMode(mode);
    document.querySelectorAll(".view-tab").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.view === mode));
    });
    const qrBtn = $("btn-toggle-qr");
    if (qrBtn) qrBtn.textContent = mode === "qr" ? "Show Tree" : "Show QR";
    if (mode === "qr") window.HohoAudio.playCue("qr");
  }

  document.querySelectorAll(".view-tab").forEach((btn) => {
    btn.addEventListener("click", () => setViewMode(btn.dataset.view));
  });
  if ($("btn-tap-qr")) $("btn-tap-qr").addEventListener("click", () => setViewMode(state.viewMode === "qr" ? "tree" : "qr"));
  if ($("btn-zoom-in")) $("btn-zoom-in").addEventListener("click", () => { state.zoom = Math.min(1.6, +(state.zoom + 0.15).toFixed(2)); renderer.setZoom(state.zoom); $("zoom-pct").textContent = `${Math.round(state.zoom * 100)}%`; });
  if ($("btn-zoom-out")) $("btn-zoom-out").addEventListener("click", () => { state.zoom = Math.max(0.6, +(state.zoom - 0.15).toFixed(2)); renderer.setZoom(state.zoom); $("zoom-pct").textContent = `${Math.round(state.zoom * 100)}%`; });
  if ($("btn-zoom-reset")) $("btn-zoom-reset").addEventListener("click", () => { state.zoom = 1; renderer.setZoom(1); $("zoom-pct").textContent = "100%"; setViewMode("tree"); });

  // Mobile sheet snap buttons
  document.querySelectorAll(".snap-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.snapTarget;
      $("panel-column").setAttribute("data-snap", target);
      document.querySelectorAll(".snap-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  });

  // Modal close handlers
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => { $(btn.dataset.closeModal).hidden = true; });
  });
  document.querySelectorAll(".modal-backdrop").forEach((bd) => {
    bd.addEventListener("click", (e) => { if (e.target === bd) bd.hidden = true; });
  });

  // Audio & 10-Track Playlist
  window.HohoAudio.subscribe((snap) => {
    const lbl = $("music-track-label");
    const btn = $("btn-music-toggle");
    if (lbl) lbl.textContent = snap.track.title;
    if (btn) btn.classList.toggle("is-playing", snap.playing);
    if ($("pl-now-title")) $("pl-now-title").textContent = snap.track.title;
    if ($("pl-now-artist")) $("pl-now-artist").textContent = `${snap.track.artist} · ${snap.mode === "carillon" ? "Warm Carillon" : "Music Box"}`;
    if ($("btn-pl-play")) $("btn-pl-play").textContent = snap.playing ? "Pause" : "Play";
    document.querySelectorAll("[data-audio-mode]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.audioMode === snap.mode)));
  });
  if ($("btn-music-toggle")) $("btn-music-toggle").addEventListener("click", () => window.HohoAudio.toggle());
  if ($("btn-pl-play")) $("btn-pl-play").addEventListener("click", () => window.HohoAudio.toggle());
  if ($("btn-pl-next")) $("btn-pl-next").addEventListener("click", () => window.HohoAudio.next());
  if ($("btn-pl-prev")) $("btn-pl-prev").addEventListener("click", () => window.HohoAudio.prev());
  document.querySelectorAll("[data-audio-mode]").forEach((b) => b.addEventListener("click", () => window.HohoAudio.setMode(b.dataset.audioMode)));
  if ($("btn-playlist-open")) {
    $("btn-playlist-open").addEventListener("click", () => {
      const list = $("pl-track-list");
      list.innerHTML = "";
      window.HohoAudio.TRACKS.forEach((tr, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mail-row";
        b.innerHTML = `<span class="is-mono" style="color:var(--accent);">${String(idx + 1).padStart(2, "0")}</span><div><p class="mail-preview">${tr.title}</p><p class="mail-sub">${tr.artist} · Public Domain</p></div>`;
        b.addEventListener("click", () => window.HohoAudio.playTrack(idx));
        list.appendChild(b);
      });
      $("modal-playlist").hidden = false;
    });
  }

  // ==================== OWNER MODE ====================
  function renderOwnerUI() {
    if (!isOwner) return;
    $("owner-onboarding").hidden = state.authenticated;
    $("owner-studio").hidden = !state.authenticated;
    $("btn-visitor-preview").hidden = !state.authenticated;
    $("btn-mail-open").hidden = !state.authenticated;

    if (!state.authenticated) return;

    const url = shareUrlFor(state.handle);
    $("btn-visitor-preview").href = `/t/${state.handle}`;
    $("btn-preview-visitor").href = `/t/${state.handle}`;
    $("studio-display-name").textContent = state.config.displayName || `@${state.handle}`;
    $("studio-avatar").textContent = (state.config.displayName || state.handle || "H").slice(0, 1).toUpperCase();
    $("studio-handle-label").textContent = `@${state.handle}`;
    const igEl = $("studio-ig-link");
    if (state.config.instagramHandle) {
      igEl.textContent = `IG @${state.config.instagramHandle} ↗`;
      igEl.href = `https://instagram.com/${encodeURIComponent(state.config.instagramHandle)}`;
      igEl.hidden = false;
    } else {
      igEl.hidden = true;
    }
    $("studio-status-dot").classList.toggle("is-paused", Boolean(state.config.pauseInbox));
    $("studio-status-text").textContent = state.config.pauseInbox ? "Paused" : "Accepting letters";
    $("studio-prompt-text").textContent = state.config.prompt;
    $("studio-share-url").textContent = url.replace(/^https?:\/\//i, "");

    const visible = state.messages.filter((m) => m.status !== "hidden");
    const unread = visible.filter((m) => !m.readAt).length;
    $("stat-visible").textContent = String(visible.length);
    $("stat-total").textContent = String(state.messages.length);
    $("stat-unread").textContent = String(unread);
    $("btn-mail-open").textContent = `Mail (${state.messages.length})`;

    // Sync style & settings inputs
    document.querySelectorAll("[data-theme-id]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeId === state.config.themeId)));
    $("opt-snow").checked = state.config.showSnow !== false;
    $("opt-garland").checked = state.config.showGarland !== false;
    $("opt-ornaments").checked = state.config.showOrnaments !== false;
    $("opt-xmas-lock").checked = Boolean(state.config.christmasLock);
    $("opt-pause").checked = Boolean(state.config.pauseInbox);
    $("set-display-name").value = state.config.displayName || "";
    $("set-ig-handle").value = state.config.instagramHandle || "";
    $("set-prompt").value = state.config.prompt || "";
    $("set-muted").value = state.config.mutedWords || "";

    renderSettingsGoogleControls();
    applyThemeAccent();
    renderer.setQrUrl(url, state.handle);
  }

  let syncTimer = null;
  function patchOwnerConfig(patch) {
    state.config = { ...state.config, ...patch };
    applyThemeAccent();
    renderOwnerUI();
    if (!state.authenticated || !state.handle) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      fetch(`/api/trees/${encodeURIComponent(state.handle)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }).catch(() => {});
    }, 280);
  }

  function renderOnboardingGoogleSlot() {
    const slot = $("google-auth-slot");
    if (!slot) return;
    slot.innerHTML = "";
    if (!state.oauthStatus.googleEnabled) { slot.hidden = true; return; }
    slot.hidden = false;

    const sess = state.oauthStatus.oauthSession;
    if (sess && sess.linkedHandles && sess.linkedHandles.length > 0) {
      const box = document.createElement("div");
      box.className = "info-box";
      box.innerHTML = `<span class="field-label" style="margin:0;">Google session ready · Private recovery</span>`;
      sess.linkedHandles.forEach((h) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "secondary-btn full-w";
        b.textContent = `Unlock @${h} with Google`;
        b.addEventListener("click", async () => {
          const res = await fetch("/api/auth/oauth-trees", {
            method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "unlock", handle: h }),
          });
          const data = await res.json();
          if (res.ok && data.ok) {
            applyOwnerLogin(data);
            showToast(`Unlocked @${h} with Google!`);
          } else {
            showAuthError(data.error || "Could not unlock tree.");
          }
        });
        box.appendChild(b);
      });
      slot.appendChild(box);
      return;
    }

    const gBtn = document.createElement("button");
    gBtn.type = "button";
    gBtn.className = "secondary-btn full-w";
    gBtn.textContent = sess ? "Google connected — pick a @handle below" : "Continue with Google (Owner recovery)";
    if (!sess) {
      gBtn.addEventListener("click", () => startGoogleFlow("/"));
    }
    slot.appendChild(gBtn);
  }

  function renderSettingsGoogleControls() {
    const slot = $("settings-google-slot");
    if (!slot) return;
    slot.innerHTML = "";
    const linked = state.linkedProviders.includes("google");
    if (!state.oauthStatus.googleEnabled && !linked) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "secondary-btn full-w";
    if (linked) {
      btn.textContent = "Disconnect Google recovery";
      btn.addEventListener("click", async () => {
        const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/oauth`, {
          method: "DELETE", credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider: "google" }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          state.linkedProviders = data.linkedProviders || [];
          renderSettingsGoogleControls();
          showToast("Disconnected Google from this tree.");
        }
      });
    } else {
      btn.textContent = "Connect Google for cross-device recovery";
      btn.addEventListener("click", async () => {
        if (state.oauthStatus.oauthSession) {
          const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/oauth`, {
            method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          const data = await res.json();
          if (res.ok && data.ok) {
            state.linkedProviders = data.linkedProviders || ["google"];
            renderSettingsGoogleControls();
            showToast(`Connected Google recovery to @${state.handle}!`);
          }
        } else {
          startGoogleFlow(`/?google_link=${encodeURIComponent(state.handle)}`);
        }
      });
    }
    slot.appendChild(btn);
  }

  async function startGoogleFlow(callbackURL) {
    const res = await fetch("/api/auth/sign-in/social", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "google", callbackURL }),
    });
    const data = await res.json();
    if (res.ok && data.url) window.location.assign(data.url);
    else showAuthError(data.error || "Could not start Google sign-in.");
  }

  function showAuthError(msg) {
    const box = $("auth-error");
    if (!box) return;
    box.textContent = msg;
    box.hidden = !msg;
  }

  function applyOwnerLogin(data) {
    state.handle = data.handle;
    state.config = data.config || state.config;
    state.messages = data.messages || [];
    state.linkedProviders = data.linkedProviders || [];
    state.authenticated = true;
    try { localStorage.setItem("hoho_active_handle", state.handle); } catch {}
    showAuthError("");
    renderOwnerUI();
  }

  function openMailModal() {
    const list = $("mail-list");
    list.innerHTML = "";
    $("mail-modal-title").textContent = `Mail (${state.messages.length})`;
    if (state.messages.length === 0) {
      list.innerHTML = `<p class="meta-line">No anonymous letters yet — share your QR or bio link!</p>`;
    } else {
      state.messages.forEach((m) => {
        const orn = BOOT.ornaments[m.ornamentType] || BOOT.ornaments[0];
        const row = document.createElement("button");
        row.type = "button";
        row.className = "mail-row" + (!m.readAt ? " is-unread" : "");
        const bodyText = state.config.christmasLock ? "Sealed until December 25 — tap to unwrap" : m.body;
        row.innerHTML = `<span style="font-size:1.2rem;color:${BOOT.ornamentColors[m.colorIdx % BOOT.ornamentColors.length]};">${orn.glyph}</span><div><p class="mail-preview"></p><p class="mail-sub">#${m.seq} · ${orn.name}${!m.readAt ? " · Unread" : ""}</p></div>`;
        row.querySelector(".mail-preview").textContent = bodyText;
        row.addEventListener("click", () => { $("modal-mail").hidden = true; openLetterModal(m); });
        list.appendChild(row);
      });
    }
    $("modal-mail").hidden = false;
  }

  function openLetterModal(msg) {
    state.activeMessage = msg;
    window.HohoAudio.playCue("open");
    $("letter-salutation").textContent = `Dear ${state.config.displayName || `@${state.handle}`},`;
    $("letter-body").textContent = msg.body || "";
    $("story-reply-input").value = "";
    $("letter-preview-wrap").hidden = true;
    $("letter-feedback").textContent = "";
    $("modal-letter").hidden = false;
    if (!msg.readAt && state.handle) {
      msg.readAt = new Date().toISOString();
      renderOwnerUI();
      fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages/${encodeURIComponent(msg.id)}`, {
        method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markRead: true }),
      }).catch(() => {});
    }
  }

  if (isOwner) {
    // Onboarding tab switches
    $("tab-create").addEventListener("click", () => {
      $("tab-create").setAttribute("aria-selected", "true");
      $("tab-login").setAttribute("aria-selected", "false");
      $("form-register").hidden = false;
      $("form-login").hidden = true;
      $("onboarding-heading").textContent = "Plant your holiday tree";
      showAuthError("");
    });
    $("tab-login").addEventListener("click", () => {
      $("tab-create").setAttribute("aria-selected", "false");
      $("tab-login").setAttribute("aria-selected", "true");
      $("form-register").hidden = true;
      $("form-login").hidden = false;
      $("onboarding-heading").textContent = "Welcome back to your tree";
      showAuthError("");
    });

    const updateUrlPreview = () => {
      const h = ($("reg-handle").value || "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
      $("reg-url-preview").textContent = `Friends message you at: ${window.location.host}/t/${h || "your_handle"}`;
    };
    $("reg-handle").addEventListener("input", updateUrlPreview);
    updateUrlPreview();

    $("form-register").addEventListener("submit", async (e) => {
      e.preventDefault();
      const handle = $("reg-handle").value.trim().toLowerCase();
      const displayName = $("reg-name").value.trim();
      const password = $("reg-password").value;
      const useOAuth = Boolean(state.oauthStatus.oauthSession);
      const endpoint = useOAuth ? "/api/auth/oauth-trees" : "/api/trees";
      const payload = useOAuth
        ? { action: "claim", handle, password: password || undefined, config: { ...state.config, displayName: displayName || `@${handle}` } }
        : { mode: "register", handle, password, config: { ...state.config, displayName: displayName || `@${handle}` } };
      const res = await fetch(endpoint, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) { showAuthError(data.error || "Could not create tree."); return; }
      window.HohoAudio.playCue("drop");
      applyOwnerLogin(data);
      showToast(`Tree @${data.handle} is live! Share your link or QR.`);
    });

    $("form-login").addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await fetch("/api/trees", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "login", handle: $("login-handle").value.trim(), password: $("login-password").value }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) { showAuthError(data.error || "Incorrect handle or password."); return; }
      window.HohoAudio.playCue("open");
      applyOwnerLogin(data);
      showToast(`Welcome back, ${data.config.displayName || `@${data.handle}`}!`);
    });

    // Studio tabs
    document.querySelectorAll("[data-studio-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.studioTab;
        document.querySelectorAll("[data-studio-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        $("studio-tab-share").hidden = target !== "share";
        $("studio-tab-style").hidden = target !== "style";
        $("studio-tab-settings").hidden = target !== "settings";
      });
    });

    $("btn-copy-link").addEventListener("click", async () => {
      await navigator.clipboard.writeText(shareUrlFor(state.handle)).catch(() => {});
      showToast("Copied your tree link!");
    });
    $("btn-toggle-qr").addEventListener("click", () => setViewMode(state.viewMode === "qr" ? "tree" : "qr"));
    $("btn-mail-open").addEventListener("click", openMailModal);
    $("btn-mark-all-read").addEventListener("click", async () => {
      await fetch(`/api/trees/${encodeURIComponent(state.handle)}/mail`, { method: "PATCH", credentials: "same-origin" });
      state.messages.forEach((m) => { if (!m.readAt) m.readAt = new Date().toISOString(); });
      renderOwnerUI();
      openMailModal();
    });

    // Style & settings listeners
    document.querySelectorAll("[data-theme-id]").forEach((b) => b.addEventListener("click", () => patchOwnerConfig({ themeId: b.dataset.themeId })));
    $("opt-snow").addEventListener("change", (e) => patchOwnerConfig({ showSnow: e.target.checked }));
    $("opt-garland").addEventListener("change", (e) => patchOwnerConfig({ showGarland: e.target.checked }));
    $("opt-ornaments").addEventListener("change", (e) => patchOwnerConfig({ showOrnaments: e.target.checked }));
    $("opt-xmas-lock").addEventListener("change", (e) => patchOwnerConfig({ christmasLock: e.target.checked }));
    $("opt-pause").addEventListener("change", (e) => patchOwnerConfig({ pauseInbox: e.target.checked }));
    $("set-display-name").addEventListener("input", (e) => patchOwnerConfig({ displayName: e.target.value }));
    $("set-ig-handle").addEventListener("input", (e) => patchOwnerConfig({ instagramHandle: e.target.value }));
    $("set-prompt").addEventListener("input", (e) => patchOwnerConfig({ prompt: e.target.value }));
    $("set-muted").addEventListener("input", (e) => patchOwnerConfig({ mutedWords: e.target.value }));
    $("btn-random-prompt").addEventListener("click", () => {
      state.promptIdx = (state.promptIdx + 1) % BOOT.ownerPrompts.length;
      patchOwnerConfig({ prompt: BOOT.ownerPrompts[state.promptIdx] });
    });

    $("form-update-pw").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = $("set-new-pw").value.trim();
      if (pw.length < 6) return;
      const res = await fetch("/api/trees", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: state.handle, newPassword: pw }),
      });
      if (res.ok) { $("set-new-pw").value = ""; showToast("Account password updated!"); }
    });

    $("btn-signout-top").addEventListener("click", async () => {
      const prev = state.handle;
      state.authenticated = false;
      state.handle = "";
      state.messages = [];
      try { localStorage.removeItem("hoho_active_handle"); } catch {}
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle: prev }) }).catch(() => {});
      await fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" }).catch(() => {});
      renderOwnerUI();
      showToast("Signed out of your tree");
    });

    $("btn-delete-tree-init").addEventListener("click", () => { $("btn-delete-tree-init").hidden = true; $("delete-confirm-box").hidden = false; });
    $("btn-delete-cancel").addEventListener("click", () => { $("btn-delete-tree-init").hidden = false; $("delete-confirm-box").hidden = true; });
    $("btn-delete-confirm").addEventListener("click", async () => {
      const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}`, { method: "DELETE", credentials: "same-origin" });
      if (res.ok) {
        try { localStorage.removeItem("hoho_active_handle"); } catch {}
        state.authenticated = false;
        state.handle = "";
        state.messages = [];
        $("btn-delete-tree-init").hidden = false;
        $("delete-confirm-box").hidden = true;
        renderOwnerUI();
        showToast("Deleted your tree and all stored letters.");
      }
    });

    // Letter modal actions
    $("btn-letter-font").addEventListener("click", () => {
      state.handwriting = !state.handwriting;
      $("letter-body").classList.toggle("is-hand", state.handwriting);
    });
    $("btn-letter-story").addEventListener("click", async () => {
      if (!state.activeMessage) return;
      const url = shareUrlFor(state.handle);
      const dataUrl = await window.HohoShare.renderLetterStoryCard(
        state.activeMessage, url, renderer.getState().qrMatrix, currentTheme(), state.config, $("story-reply-input").value
      );
      $("letter-preview-img").src = dataUrl;
      $("letter-preview-wrap").hidden = false;
      const blob = await (await fetch(dataUrl)).blob();
      const out = await window.HohoShare.shareOrDownloadBlob(blob, `hoho-xo-letter-${state.activeMessage.seq}-4k.png`, "image/png", "Hoho.xo Holiday Letter", url);
      $("letter-feedback").textContent = out === "shared" ? "Opened system share sheet." : "Downloaded 4K Letter Story PNG.";
    });
    $("btn-letter-delete").addEventListener("click", async () => {
      if (!state.activeMessage) return;
      const id = state.activeMessage.id;
      const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin" });
      if (res.ok) {
        state.messages = state.messages.filter((m) => m.id !== id);
        $("modal-letter").hidden = true;
        renderOwnerUI();
        showToast("Letter deleted.");
      }
    });

    // Share / Export modal
    async function refreshExportPreview() {
      const url = shareUrlFor(state.handle);
      const dataUrl = await window.HohoShare.renderInviteCard(url, renderer.getState().qrMatrix, currentTheme(), state.config, state.exportAspect);
      $("export-preview-img").src = dataUrl;
      return dataUrl;
    }
    $("btn-open-export").addEventListener("click", async () => {
      $("modal-export").hidden = false;
      await refreshExportPreview();
    });
    document.querySelectorAll("[data-export-aspect]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.exportAspect = b.dataset.exportAspect;
        document.querySelectorAll("[data-export-aspect]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        await refreshExportPreview();
      });
    });
    $("btn-export-png").addEventListener("click", async () => {
      const dataUrl = await refreshExportPreview();
      const blob = await (await fetch(dataUrl)).blob();
      await window.HohoShare.shareOrDownloadBlob(blob, `hoho-xo-${state.handle}-${state.exportAspect}-4k.png`, "image/png", `Send a letter to @${state.handle}`, shareUrlFor(state.handle));
      $("export-status").textContent = "Exported 4K Story PNG.";
    });
    $("btn-export-video").addEventListener("click", async () => {
      $("export-status").textContent = "Recording 6.6s 9:16 looping Story video (Tree → Twinkle → QR morph)...";
      const out = await window.HohoShare.exportStoryLoopVideo(shareUrlFor(state.handle), renderer.getState().qrMatrix, currentTheme(), state.config);
      $("export-status").textContent = out.status === "unsupported" ? "Video recording unavailable in this browser — export 4K PNG instead." : `Exported 6.6s Story loop (.${out.ext || "webm"}).`;
    });
    $("btn-export-wallpaper").addEventListener("click", async () => {
      await window.HohoShare.exportPhoneWallpaper(currentTheme(), renderer.getState().qrMatrix, state.config);
      $("export-status").textContent = "Exported clean 1170×2532 Phone Wallpaper PNG.";
    });

    // Support modal
    $("btn-support-open").addEventListener("click", () => { $("modal-support").hidden = false; });
    $("form-supporter-code").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.authenticated) { showToast("Sign in to your tree first to unlock the halo."); return; }
      const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/supporter`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: $("supporter-code-input").value.trim() }),
      });
      if (res.ok) {
        state.config.supporter = true;
        applyThemeAccent();
        $("modal-support").hidden = true;
        showToast("Golden Star Supporter halo unlocked!");
      } else {
        showToast("Invalid supporter code.");
      }
    });

    // Hydrate OAuth status + saved owner session
    (async () => {
      try {
        const os = await (await fetch("/api/auth/oauth-status", { credentials: "same-origin" })).json();
        state.oauthStatus = os;
        renderOnboardingGoogleSlot();
      } catch {}

      let saved = "";
      try { saved = localStorage.getItem("hoho_active_handle") || ""; } catch {}
      if (saved) {
        try {
          const res = await fetch("/api/trees", {
            method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ handle: saved, mode: "session" }),
          });
          const data = await res.json();
          if (res.ok && data.ok && data.authenticated) {
            applyOwnerLogin(data);
            const params = new URLSearchParams(window.location.search);
            if (params.get("google_link") === state.handle) {
              history.replaceState({}, "", "/");
              const linkRes = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/oauth`, { method: "POST", credentials: "same-origin" });
              const linkData = await linkRes.json();
              if (linkRes.ok && linkData.ok) {
                state.linkedProviders = linkData.linkedProviders || ["google"];
                renderSettingsGoogleControls();
                showToast(`Connected Google recovery to @${state.handle}!`);
              }
            }
          }
        } catch {}
      }
    })();
  } else {
    // ==================== VISITOR MODE ====================
    $("visitor-display-name").textContent = state.config.displayName || `@${state.handle}`;
    $("visitor-avatar").textContent = (state.config.displayName || state.handle || "✦").slice(0, 1).toUpperCase();
    $("visitor-handle-label").textContent = `@${state.handle}`;
    if (state.config.instagramHandle) {
      $("visitor-ig-link").textContent = `IG @${state.config.instagramHandle} ↗`;
      $("visitor-ig-link").href = `https://instagram.com/${encodeURIComponent(state.config.instagramHandle)}`;
      $("visitor-ig-link").hidden = false;
    }
    $("visitor-prompt-text").textContent = state.config.prompt;
    const syncCount = () => {
      $("visitor-count-pill").textContent = `${state.totalVisible} ${state.totalVisible === 1 ? "letter" : "letters"} on tree`;
    };
    syncCount();
    if (state.config.pauseInbox) {
      $("visitor-status-dot").classList.add("is-paused");
      $("visitor-status-text").textContent = "Paused";
    }

    const input = $("visitor-note-input");
    const sendBtn = $("btn-visitor-send");
    const syncInput = () => {
      const len = input.value.length;
      $("visitor-char-count").textContent = `${len}/500`;
      sendBtn.disabled = input.value.trim().length === 0 || Boolean(state.config.pauseInbox);
    };
    input.addEventListener("input", syncInput);
    $("btn-visitor-idea").addEventListener("click", () => {
      state.ideaIdx = (state.ideaIdx + 1) % BOOT.visitorPrompts.length;
      input.value = BOOT.visitorPrompts[state.ideaIdx];
      syncInput();
      input.focus();
    });

    document.querySelectorAll("[data-ornament]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedOrnament = Number(btn.dataset.ornament);
        document.querySelectorAll("[data-ornament]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      });
    });

    $("form-visitor-note").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("visitor-error").hidden = true;
      sendBtn.disabled = true;
      const payload = {
        body: input.value.trim(),
        website: $("visitor-hp").value,
        ...(state.selectedOrnament >= 0 ? { ornamentType: state.selectedOrnament } : {}),
      };
      const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        $("visitor-error").textContent = data.error || "Could not hang ornament right now.";
        $("visitor-error").hidden = false;
        syncInput();
        return;
      }
      window.HohoAudio.playCue("drop");
      if (data.selfHarmNotice) $("visitor-crisis").hidden = false;
      state.messages.unshift(data.ornament);
      state.totalVisible += 1;
      syncCount();
      applyThemeAccent();
      input.value = "";
      syncInput();
      $("form-visitor-note").hidden = true;
      $("visitor-sent-title").textContent = `Ornament hung on @${state.handle}'s tree!`;
      $("visitor-sent-card").hidden = false;
      showToast(`Ornament hung on @${state.handle}'s tree!`);
    });

    $("btn-send-another").addEventListener("click", () => {
      $("visitor-sent-card").hidden = true;
      $("form-visitor-note").hidden = false;
      input.focus();
    });
  }

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;
    if (e.key === "q" || e.key === "Q") setViewMode(state.viewMode === "qr" ? "tree" : "qr");
    else if (e.key === "t" || e.key === "T") setViewMode(state.viewMode === "top" ? "tree" : "top");
    else if ((e.key === "m" || e.key === "M") && isOwner && state.authenticated) openMailModal();
    else if ((e.key === "n" || e.key === "N") && !isOwner && $("visitor-note-input")) $("visitor-note-input").focus();
    else if (e.key === "ArrowLeft") renderer.rotateBy(-0.22);
    else if (e.key === "ArrowRight") renderer.rotateBy(0.22);
    else if (e.key === "Escape") document.querySelectorAll(".modal-backdrop").forEach((m) => { m.hidden = true; });
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
})();
