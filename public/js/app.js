/* Hoho.xo v2 — Full-Bleed Interactive 3D Tree Controller, Tactile 3D Wax Envelope,
 * Live SSE Ornament Drops, Christmas Day Lock, Shader Modes & Genuine MIT SVG Ornaments.
 */
(function () {
  const bootEl = document.getElementById("hoho-bootstrap");
  if (!bootEl) return;
  const BOOT = JSON.parse(bootEl.textContent || "{}");
  const $ = (id) => document.getElementById(id);

  const DEMO_LETTERS = [
    {
      id: "demo-1", seq: 1, ornamentType: 0, colorIdx: 1, seed: 101, badge: "Tap to unwrap",
      body: "Honestly, you were the calmest part of my chaotic year. Thank you for always checking in when nobody else noticed. Merry Christmas!",
    },
    {
      id: "demo-2", seq: 2, ornamentType: 3, colorIdx: 0, seed: 202, badge: "Paskong chika",
      body: "Confession: I still laugh every time I remember our late-night coffee run in the rain. Here's to an even warmer 2026!",
    },
    {
      id: "demo-3", seq: 3, ornamentType: 4, colorIdx: 3, seed: 303, badge: "Secret wish",
      body: "Wishing you soft mornings, good health, and every quiet dream you never say out loud. You deserve the world.",
    },
    {
      id: "demo-4", seq: 4, ornamentType: 9, colorIdx: 2, seed: 404, badge: "2026 note",
      body: "Plant your own tree and share your QR on Stories — watching ornaments drop onto your 3D tree in real time feels like magic.",
    },
  ];

  const STATIONERY_LIST = BOOT.stationeryThemes || [
    { id: "cotton", label: "Warm Cotton", bg: "#FAF5EB", ink: "#181B24", top: "#C53B41", bottom: "#2A6D50" },
    { id: "pine", label: "Midnight Pine", bg: "#111D19", ink: "#F6F2E9", top: "#E8BE5A", bottom: "#3E9B70" },
    { id: "kraft", label: "Vintage Kraft", bg: "#EFE2C8", ink: "#2A2016", top: "#8F5A32", bottom: "#2A6D50" },
    { id: "frost", label: "Frosted Sky", bg: "#EDF4FC", ink: "#142136", top: "#5582AB", bottom: "#1E3A5F" },
    { id: "berry", label: "Holly Berry", bg: "#FDF1F2", ink: "#2A1519", top: "#B91C1C", bottom: "#166534" },
    { id: "gold", label: "Candle Gold", bg: "#FBF5E2", ink: "#241D12", top: "#CA8A04", bottom: "#854D0E" },
  ];
  const WAX_SEAL_LIST = BOOT.waxSeals || [
    { id: "star", label: "North Star", mark: "✦" },
    { id: "heart", label: "Warm Heart", mark: "♥" },
    { id: "snow", label: "Snowflake", mark: "❄" },
    { id: "pine", label: "Evergreen", mark: "▲" },
  ];

  const state = {
    mode: BOOT.mode || "studio",
    handle: BOOT.handle || "",
    authenticated: false,
    authTab: "register",
    viewMode: "front",
    shaderMode: "ascii",
    exportFmt: "story",
    exportRes: "hd",
    exportQr: true,
    selectedStationery: "cotton",
    selectedSeal: "star",
    paused: false,
    snowDensity: 1.0,
    config: (BOOT.publicTree && BOOT.publicTree.config) || {
      displayName: "Your Holiday Tree",
      themeId: "fairy",
      prompt: "Paskong chika o confession — hang it on my tree.",
      showSnow: true,
      showGarland: true,
      showOrnaments: true,
      pauseInbox: false,
      christmasLock: false,
    },
    ornaments: (BOOT.publicTree && BOOT.publicTree.ornaments) || [],
    messages: [],
    sealed: false,
    sealedUntil: null,
    linkedProviders: [],
    googleEnabled: false,
    oauthSession: null,
    selectedOrnament: -1,
    activeLetter: null,
    qrMatrix: null,
    sse: null,
  };

  let toastTimer = null;
  function showToast(msg) {
    const el = $("stage-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3400);
  }

  function currentShareUrl() {
    if (state.handle) {
      return `${window.location.origin}/t/${state.handle}`;
    }
    return `${window.location.origin}/`;
  }

  // Initialize 3D WebGL2 Multi-Mode Tree Renderer
  const canvas = $("tree-canvas");
  const renderer = new window.HohoTreeRenderer(canvas, {
    themes: BOOT.themes,
    ornamentTypes: BOOT.ornamentTypes,
    ornamentColors: BOOT.ornamentColors,
    onZoomChange(z) {
      const zp = $("zoom-pct");
      if (zp) zp.textContent = `${Math.round(z * 100)}%`;
    },
    onTelemetry(t) {
      const tp = $("telemetry-pill");
      if (tp) tp.textContent = `${t.fps} fps · ${t.glyphs} glyphs`;
    },
    onStageTap() {
      setViewMode(state.viewMode === "qr" ? "front" : "qr");
    },
    onStarClick() {
      showToast("✦ Happy Holidays from Hoho.xo!");
    },
    onCatClick() {
      openModal("support-modal");
    },
    onOrnamentClick(orn) {
      if (orn.id && String(orn.id).startsWith("demo-")) {
        openLetterModal(orn, true);
        return;
      }
      if (state.mode === "studio" && state.authenticated) {
        const found = state.messages.find((m) => m.id === orn.id);
        if (found) openLetterModal(found, false);
        else openMailModal();
      } else {
        showToast("✦ Secret letter — only the tree owner can unwrap it!");
      }
    },
  });

  const PREFS_KEY = "hoho_prefs_v1";
  function loadPrefs() {
    try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"); } catch (_) { return {}; }
  }
  function savePrefs(patch) {
    try {
      const next = { ...loadPrefs(), ...patch };
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch (_) {}
  }
  const SAVED_PREFS = loadPrefs();

  function syncAccessibleOrnaments(list) {
    const nav = $("accessible-ornaments");
    const moreList = $("more-ornaments-list");
    const renderInto = (container, isMore) => {
      if (!container) return;
      container.innerHTML = "";
      if (!list.length) {
        if (isMore) container.innerHTML = `<p class="lead">No ornaments on this tree yet.</p>`;
        return;
      }
      list.slice(0, 12).forEach((orn) => {
        const info = BOOT.ornamentTypes[orn.ornamentType % BOOT.ornamentTypes.length] || BOOT.ornamentTypes[0];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = isMore ? "mail-row" : "sr-ornament-btn";
        const label = orn.badge ? `${orn.badge} (${info.name})` : `Ornament #${orn.seq} (${info.name})`;
        if (isMore) {
          btn.innerHTML = `<img src="${info.svg || "/assets/ornaments/ornament-red.svg"}" alt="" /><div><p class="mail-preview"><strong>${label}</strong></p><p class="mail-sub">${String(orn.id || "").startsWith("demo-") ? "Sample demo letter" : "Tree ornament"}</p></div>`;
        } else {
          btn.textContent = label;
        }
        btn.addEventListener("click", () => {
          if (isMore) closeModal("more-modal");
          if (String(orn.id || "").startsWith("demo-")) {
            openLetterModal(orn, true);
          } else if (state.mode === "studio" && state.authenticated) {
            const found = state.messages.find((m) => m.id === orn.id);
            if (found) openLetterModal(found, false);
            else openMailModal();
          } else {
            showToast("Secret letter — only the tree owner can unwrap it");
          }
        });
        container.appendChild(btn);
      });
    };
    renderInto(nav, false);
    renderInto(moreList, true);
  }

  function syncRenderer() {
    const activeOrnaments =
      state.mode === "studio" && !state.authenticated ? DEMO_LETTERS : state.ornaments;
    syncAccessibleOrnaments(activeOrnaments);
    renderer.setTopper(state.config.topper || "star");
    renderer.setShape(state.config.shape || "classic");
    renderer.setState({
      themeId: state.config.themeId || "fairy",
      scenery: state.config.scenery || "aurora",
      viewMode: state.viewMode,
      shaderMode: state.shaderMode,
      showSnow: state.config.showSnow !== false,
      showGarland: state.config.showGarland !== false,
      showOrnaments: state.config.showOrnaments !== false,
      ornaments: activeOrnaments,
      qrMatrix: state.qrMatrix,
      seedKey: state.handle || "hoho",
    });
  }

  async function refreshQrMatrix() {
    try {
      const res = await fetch(`/api/qr?url=${encodeURIComponent(currentShareUrl())}`);
      if (res.ok) {
        state.qrMatrix = await res.json();
        syncRenderer();
      }
    } catch (_) {}
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    document.querySelectorAll(".view-tab").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.view === mode));
    });
    const qrBtn = $("btn-stage-qr");
    if (qrBtn) qrBtn.textContent = mode === "qr" ? "Tree" : "QR";
    const qrDlBtn = $("btn-stage-qr-dl");
    if (qrDlBtn) qrDlBtn.hidden = mode !== "qr";
    if (window.HohoAudio) window.HohoAudio.playCue("qr");
    if (mode === "qr" && !state.qrMatrix) refreshQrMatrix();
    syncRenderer();
  }

  function setShaderMode(mode) {
    state.shaderMode = mode;
    savePrefs({ shaderMode: mode });
    document.querySelectorAll("[data-shader]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.shader === mode));
    });
    if (mode === "nebula" && state.viewMode === "qr") setViewMode("front");
    if (mode === "nebula" && window.HohoAudio) window.HohoAudio.playCue("firework");
    syncRenderer();
  }

  // ==================== 8 PLANTED ENVIRONMENTS ====================
  const ENVS = BOOT.environments || [
    { id: "aurora", label: "Arctic Aurora" },
    { id: "cabin", label: "Timber Cabin" },
    { id: "city", label: "Midnight City" },
    { id: "forest", label: "Pine Forest" },
    { id: "village", label: "Snowglobe" },
    { id: "lake", label: "Frozen Lake" },
    { id: "hearth", label: "Cozy Hearth" },
    { id: "dusk", label: "Sakura Dusk" },
  ];

  function setScenery(envId, persist) {
    const found = ENVS.find((e) => e.id === envId) || ENVS[0];
    state.config.scenery = found.id;
    if (state.mode === "studio") savePrefs({ scenery: found.id });
    document.querySelectorAll("[data-env-id]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.envId === found.id));
    });
    if ($("env-cycle-label")) $("env-cycle-label").textContent = found.label;
    syncRenderer();
    if (persist && state.authenticated && state.handle) {
      patchTreeConfig({ scenery: found.id });
    }
  }

  function initEnvironmentControls() {
    const modalGrid = $("env-modal-grid");
    const studioGrid = $("env-grid");
    ENVS.forEach((env) => {
      if (modalGrid) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "env-card-btn";
        b.dataset.envId = env.id;
        b.setAttribute("aria-pressed", String((state.config.scenery || "aurora") === env.id));
        b.innerHTML = `<strong>${env.label}</strong><span>${env.desc || ""}</span>`;
        b.addEventListener("click", () => {
          setScenery(env.id, state.authenticated);
          if ($("env-modal")) $("env-modal").hidden = true;
          showToast(`World: ${env.label}`);
        });
        modalGrid.appendChild(b);
      }
      if (studioGrid) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mini-pill";
        b.dataset.envId = env.id;
        b.setAttribute("aria-pressed", String((state.config.scenery || "aurora") === env.id));
        b.textContent = env.label;
        b.addEventListener("click", () => setScenery(env.id, true));
        studioGrid.appendChild(b);
      }
    });
    const openBtn = $("btn-env-open");
    if (openBtn) {
      openBtn.addEventListener("click", () => openModal("env-modal"));
    }
    setScenery(state.config.scenery || "aurora", false);
  }
  initEnvironmentControls();

  // ==================== SPOTIFY CONNECT & IMPORT ====================
  function renderSpotifyEmbed(embedUrl, title) {
    const wrap = $("spotify-embed-wrap");
    const iframe = $("spotify-iframe");
    const lbl = $("spotify-now-title");
    const pill = $("spotify-pill-label");
    if (!embedUrl) {
      if (wrap) wrap.hidden = true;
      if (iframe) iframe.src = "about:blank";
      if (pill) pill.textContent = "Spotify";
      return;
    }
    if (iframe) iframe.src = embedUrl;
    if (lbl) lbl.textContent = title || "Connected Spotify track";
    if (wrap) wrap.hidden = false;
    if (pill) pill.textContent = title ? (title.length > 18 ? title.slice(0, 17) + "…" : title) : "Spotify";
  }

  async function importSpotifyUrl(rawUrl, persist) {
    const err = $("spotify-error");
    if (err) err.hidden = true;
    try {
      const res = await fetch(`/api/spotify/oembed?url=${encodeURIComponent(rawUrl)}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (err) {
          err.textContent = data.error || "Paste a valid open.spotify.com track, album, or playlist link.";
          err.hidden = false;
        }
        return false;
      }
      renderSpotifyEmbed(data.embedUrl, data.title);
      if ($("input-spotify-url")) $("input-spotify-url").value = data.canonicalUrl;
      if (persist && state.authenticated && state.handle) {
        await patchTreeConfig({ spotifyUrl: data.canonicalUrl, spotifyTitle: data.title });
      }
      showToast(`Connected Spotify: ${data.title}`);
      return true;
    } catch (_) {
      if (err) {
        err.textContent = "Could not load Spotify track right now.";
        err.hidden = false;
      }
      return false;
    }
  }

  function initSpotifyControls() {
    document.querySelectorAll("[data-music-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        const t = b.dataset.musicTab;
        document.querySelectorAll("[data-music-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        if ($("music-tab-spotify")) $("music-tab-spotify").hidden = t !== "spotify";
        if ($("music-tab-carols")) $("music-tab-carols").hidden = t !== "carols";
      });
    });

    const spForm = $("spotify-import-form");
    if (spForm) {
      spForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const url = ($("input-spotify-url").value || "").trim();
        if (!url) return;
        await importSpotifyUrl(url, true);
      });
    }

    if ($("btn-spotify-clear")) {
      $("btn-spotify-clear").addEventListener("click", async () => {
        renderSpotifyEmbed("", "");
        if ($("input-spotify-url")) $("input-spotify-url").value = "";
        if (state.authenticated && state.handle) {
          await patchTreeConfig({ spotifyUrl: "", spotifyTitle: "" });
        }
        showToast("Spotify track removed.");
      });
    }

    const presetsList = $("spotify-presets-list");
    if (presetsList) {
      (BOOT.spotifyPresets || []).forEach((p) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mail-row";
        btn.innerHTML = `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M8 10.5c2.8-.8 5.8-.5 8 .8"/><path d="M8.8 13.5c2.2-.6 4.6-.4 6.4.6"/></svg><div><p class="mail-preview"><strong>${p.title}</strong></p><p class="mail-sub">${p.artist}</p></div>`;
        btn.addEventListener("click", () => importSpotifyUrl(p.url, true));
        presetsList.appendChild(btn);
      });
    }

    if (state.config.spotifyUrl) {
      importSpotifyUrl(state.config.spotifyUrl, false);
    }
  }
  initSpotifyControls();

  // Real-Time Live Ornament Drops via FastAPI SSE
  function connectLiveStream(handle) {
    if (state.sse) {
      try { state.sse.close(); } catch (_) {}
      state.sse = null;
    }
    if (!handle || typeof window.EventSource === "undefined") return;
    try {
      const es = new EventSource(`/api/trees/${encodeURIComponent(handle)}/stream`);
      es.addEventListener("ornament", (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          const orn = payload.ornament;
          if (!orn || state.ornaments.some((o) => o.id === orn.id)) return;
          state.ornaments.push(orn);
          syncRenderer();
          renderer.triggerLiveDrop(orn);
          if (window.HohoAudio) window.HohoAudio.playCue("drop");
          const vc = $("visitor-orn-count");
          if (vc) vc.textContent = String(state.ornaments.length);
          showToast("✦ A new secret ornament just landed on the tree!");
          if (state.mode === "studio" && state.authenticated) {
            fetch(`/api/trees/${encodeURIComponent(handle)}/mail`)
              .then((r) => r.json())
              .then((d) => {
                if (d.ok) {
                  state.messages = d.messages || [];
                  state.sealed = Boolean(d.sealed);
                  state.sealedUntil = d.sealedUntil || null;
                  updateStudioUI();
                }
              })
              .catch(() => {});
          }
        } catch (_) {}
      });
      state.sse = es;
    } catch (_) {}
  }

  // Christmas Day Live Countdown (celebrates all day Dec 25, then automatically counts down to next Christmas!)
  function formatChristmasCountdown() {
    const now = new Date();
    const mNow = now.getMonth();
    const dNow = now.getDate();
    if (mNow === 11 && dNow === 25) {
      return "🎄 Merry Christmas! Letters are ready";
    }
    const targetYear = mNow === 11 && dNow > 25 ? now.getFullYear() + 1 : now.getFullYear();
    const target = new Date(targetYear, 11, 25, 0, 0, 0);
    const diff = target.getTime() - now.getTime();
    if (diff <= 0) return "🎄 Merry Christmas! Letters are ready";
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return targetYear > now.getFullYear()
      ? `✦ ${d}d ${h}h ${m}m until Christmas ${targetYear}`
      : `✦ ${d}d ${h}h ${m}m ${s}s until Christmas`;
  }

  function updateCountdownPills() {
    const text = formatChristmasCountdown();
    const hc = $("header-countdown");
    if (hc) hc.textContent = text;
    const cp = $("countdown-pill");
    if (cp) cp.textContent = state.config.christmasLock ? `🔒 Sealed · ${text}` : text;
    const vcp = $("visitor-countdown-pill");
    if (vcp) vcp.textContent = `🔒 Sealed · ${text}`;
  }
  updateCountdownPills();
  setInterval(updateCountdownPills, 1000);

  // Header & Stage Controls
  document.querySelectorAll(".view-tab").forEach((b) => {
    b.addEventListener("click", () => setViewMode(b.dataset.view));
  });
  document.querySelectorAll("[data-shader]").forEach((b) => {
    b.addEventListener("click", () => setShaderMode(b.dataset.shader));
  });
  if ($("btn-stage-qr")) $("btn-stage-qr").addEventListener("click", () => setViewMode(state.viewMode === "qr" ? "front" : "qr"));
  if ($("btn-zoom-in")) $("btn-zoom-in").addEventListener("click", () => renderer.setZoom(renderer.zoom + 0.18));
  if ($("btn-zoom-out")) $("btn-zoom-out").addEventListener("click", () => renderer.setZoom(renderer.zoom - 0.18));
  if ($("btn-zoom-reset")) $("btn-zoom-reset").addEventListener("click", () => renderer.resetCamera());
  if ($("btn-explode")) {
    $("btn-explode").addEventListener("click", () => {
      renderer.triggerExplode();
      showToast("Tree scattered — reassembling");
    });
  }
  if ($("btn-fireworks")) {
    $("btn-fireworks").addEventListener("click", () => {
      renderer.launchRocketFirework(renderer.cssW * 0.35, renderer.cssH * 0.24);
      renderer.launchRocketFirework(renderer.cssW * 0.65, renderer.cssH * 0.2);
      if (window.HohoAudio) window.HohoAudio.playCue("firework");
    });
  }

  // Landing Hero CTAs
  function openAuthModal(tab) {
    clearAuthDraft();
    setAuthTab(tab || "register");
    openModal("auth-modal");
    setTimeout(() => {
      const inp = tab === "login" ? $("input-handle") : $("input-display-name");
      if (inp) inp.focus();
    }, 60);
  }
  if ($("btn-hero-plant")) $("btn-hero-plant").addEventListener("click", () => openAuthModal("register"));
  if ($("btn-landing-login")) $("btn-landing-login").addEventListener("click", () => openAuthModal("login"));
  if ($("btn-hero-demo")) $("btn-hero-demo").addEventListener("click", () => openLetterModal(DEMO_LETTERS[0], true));

  // Mobile sheet snap bar
  document.querySelectorAll(".snap-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const snap = b.dataset.snap;
      const col = $("panel-column");
      if (col) col.dataset.snap = snap;
      document.querySelectorAll(".snap-btn").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    });
  });

  // Accessible Modal Focus Trap & Focus Return
  let activeModalId = null;
  let lastFocusedEl = null;

  function clearAuthDraft() {
    if ($("input-display-name")) $("input-display-name").value = "";
    if ($("input-handle")) $("input-handle").value = "";
    if ($("input-password")) $("input-password").value = "";
    if ($("auth-error")) $("auth-error").hidden = true;
    if ($("handle-avail-hint")) {
      $("handle-avail-hint").hidden = true;
      $("handle-avail-hint").textContent = "";
      $("handle-avail-hint").className = "field-hint handle-avail";
    }
    updateHandlePreview("");
  }

  function updateHandlePreview(raw) {
    const el = $("handle-preview-url");
    if (!el) return;
    const clean = (raw || "").toLowerCase().replace(/[^a-z0-9_]/g, "");
    const host = window.location.host || "hoho-xo.vercel.app";
    el.innerHTML = `<span class="nowrap-domain">${host}</span><wbr>/t/${clean || "your_handle"}`;
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    if (id === "support-modal") renderSupportModal();
    lastFocusedEl = document.activeElement;
    activeModalId = id;
    el.hidden = false;
    setTimeout(() => {
      const focusable = el.querySelector('input:not([hidden]):not([disabled]), button:not([hidden]):not([disabled]), a[href]');
      if (focusable) focusable.focus();
    }, 30);
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
    if (id === "auth-modal") clearAuthDraft();
    if (activeModalId === id) {
      activeModalId = null;
      if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
        lastFocusedEl.focus();
      }
      lastFocusedEl = null;
    }
  }

  document.querySelectorAll("[data-close-modal]").forEach((b) => {
    b.addEventListener("click", () => closeModal(b.dataset.closeModal));
  });
  document.querySelectorAll(".modal-backdrop").forEach((bg) => {
    bg.addEventListener("click", (e) => { if (e.target === bg) closeModal(bg.id); });
  });
  function exitSnapshotMode() {
    const appEl = $("hoho-app");
    if (appEl) appEl.classList.remove("is-snapshot");
    if ($("btn-restore-ui")) $("btn-restore-ui").hidden = true;
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (activeModalId) {
        closeModal(activeModalId);
        return;
      }
      const appEl = $("hoho-app");
      if (appEl && appEl.classList.contains("is-snapshot")) {
        exitSnapshotMode();
        return;
      }
    }
    if (!activeModalId && (e.key === "q" || e.key === "Q") && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = (document.activeElement && document.activeElement.tagName || "").toUpperCase();
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        setViewMode(state.viewMode === "qr" ? "front" : "qr");
        return;
      }
    }
    if (e.key === "Tab" && activeModalId) {
      const modal = $(activeModalId);
      if (!modal || modal.hidden) return;
      const items = Array.from(modal.querySelectorAll('a[href], button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), textarea:not([disabled]):not([hidden]), select:not([disabled]):not([hidden]), iframe, [tabindex="0"]'))
        .filter((node) => node.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Compact / Mobile More Controls Sheet (BUG-02)
  if ($("btn-more-open")) $("btn-more-open").addEventListener("click", () => openModal("more-modal"));
  if ($("btn-more-zoom-in")) $("btn-more-zoom-in").addEventListener("click", () => renderer.setZoom(renderer.zoom + 0.18));
  if ($("btn-more-zoom-out")) $("btn-more-zoom-out").addEventListener("click", () => renderer.setZoom(renderer.zoom - 0.18));
  if ($("btn-more-qr")) $("btn-more-qr").addEventListener("click", () => { closeModal("more-modal"); setViewMode(state.viewMode === "qr" ? "front" : "qr"); });
  if ($("btn-more-reset")) $("btn-more-reset").addEventListener("click", () => { renderer.resetCamera(); closeModal("more-modal"); });
  if ($("btn-more-explode")) $("btn-more-explode").addEventListener("click", () => { closeModal("more-modal"); renderer.triggerExplode(); showToast("Tree scattered — reassembling"); });
  if ($("btn-more-fireworks")) $("btn-more-fireworks").addEventListener("click", () => { closeModal("more-modal"); renderer.launchRocketFirework(renderer.cssW * 0.4, renderer.cssH * 0.24); renderer.launchRocketFirework(renderer.cssW * 0.65, renderer.cssH * 0.2); if (window.HohoAudio) window.HohoAudio.playCue("firework"); });
  if ($("btn-more-hearth")) {
    $("btn-more-hearth").addEventListener("click", () => {
      if (window.HohoAudio) {
        window.HohoAudio.toggleFireplace();
        showToast($("btn-more-hearth").getAttribute("aria-pressed") === "true" ? "Cozy hearth glow & crackle on" : "Hearth off");
      }
    });
  }
  if ($("btn-more-pause")) {
    $("btn-more-pause").addEventListener("click", () => {
      state.paused = !state.paused;
      if (renderer.setPaused) renderer.setPaused(state.paused);
      const b = $("btn-more-pause");
      b.setAttribute("aria-pressed", String(state.paused));
      b.textContent = state.paused ? "Resume motion" : "Pause motion";
      savePrefs({ paused: state.paused });
      showToast(state.paused ? "Tree motion paused" : "Tree motion resumed");
    });
  }
  if ($("btn-stage-qr-dl")) {
    $("btn-stage-qr-dl").addEventListener("click", async () => {
      if (!window.HohoShare || !window.HohoShare.renderStandaloneQrPng) return;
      try {
        if (!state.qrMatrix) await refreshQrMatrix();
        const th = BOOT.themes[state.config.themeId] || BOOT.themes.fairy;
        const url = await window.HohoShare.renderStandaloneQrPng(state.qrMatrix, state.handle || "hoho", th);
        if (!url) { showToast("QR code not ready yet"); return; }
        window.HohoShare.downloadDataUrl(url, `hoho-${state.handle || "tree"}-qr.png`);
        showToast("Theme-matched QR PNG downloaded");
      } catch (_) {
        showToast("Could not export QR image");
      }
    });
  }
  if ($("btn-more-snapshot")) {
    $("btn-more-snapshot").addEventListener("click", () => {
      closeModal("more-modal");
      const appEl = $("hoho-app");
      if (appEl) appEl.classList.add("is-snapshot");
      if ($("btn-restore-ui")) $("btn-restore-ui").hidden = false;
      showToast("Clean snapshot mode — press Esc or tap Show controls");
    });
  }
  if ($("btn-restore-ui")) $("btn-restore-ui").addEventListener("click", exitSnapshotMode);
  if ($("input-snow-density")) {
    $("input-snow-density").addEventListener("input", (e) => {
      const v = Math.max(0, Math.min(2, parseFloat(e.target.value) || 0));
      state.snowDensity = v;
      if (renderer.setSnowDensity) renderer.setSnowDensity(v);
      if ($("snow-density-label")) $("snow-density-label").textContent = `${Math.round(v * 100)}%`;
      savePrefs({ snowDensity: v });
    });
  }
  if ($("btn-more-support")) $("btn-more-support").addEventListener("click", () => { closeModal("more-modal"); openModal("support-modal"); });
  if ($("btn-auth-support")) $("btn-auth-support").addEventListener("click", () => { closeModal("auth-modal"); openModal("support-modal"); });
  document.querySelectorAll("[data-quality]").forEach((b) => {
    b.addEventListener("click", () => {
      const q = b.dataset.quality;
      savePrefs({ quality: q });
      renderer.setQuality(q);
      document.querySelectorAll("[data-quality]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      showToast(`Renderer quality: ${q}`);
    });
  });

  // Restore saved preferences (BUG-08: World, Shader, Audio timbre, Quality, Snow density — never autoplay)
  if (state.mode === "studio" && SAVED_PREFS.scenery) setScenery(SAVED_PREFS.scenery, false);
  if (SAVED_PREFS.shaderMode) setShaderMode(SAVED_PREFS.shaderMode);
  if (SAVED_PREFS.quality) {
    renderer.setQuality(SAVED_PREFS.quality);
    document.querySelectorAll("[data-quality]").forEach((x) => x.setAttribute("aria-selected", String(x.dataset.quality === SAVED_PREFS.quality)));
  }
  if (typeof SAVED_PREFS.snowDensity === "number") {
    state.snowDensity = Math.max(0, Math.min(2, SAVED_PREFS.snowDensity));
    if (renderer.setSnowDensity) renderer.setSnowDensity(state.snowDensity);
    if ($("input-snow-density")) $("input-snow-density").value = String(state.snowDensity);
    if ($("snow-density-label")) $("snow-density-label").textContent = `${Math.round(state.snowDensity * 100)}%`;
  }
  if (typeof SAVED_PREFS.paused === "boolean" && SAVED_PREFS.paused) {
    state.paused = true;
    if (renderer.setPaused) renderer.setPaused(true);
    if ($("btn-more-pause")) {
      $("btn-more-pause").setAttribute("aria-pressed", "true");
      $("btn-more-pause").textContent = "Resume motion";
    }
  }

  // Audio, Reverb & Living Fireplace Hearth Controls (with full aria-pressed & visual ember sync)
  if (window.HohoAudio) {
    if (SAVED_PREFS.audioMode) window.HohoAudio.setMode(SAVED_PREFS.audioMode);
    if (typeof SAVED_PREFS.volume === "number" && window.HohoAudio.setVolume) window.HohoAudio.setVolume(SAVED_PREFS.volume);
    if (SAVED_PREFS.muted && window.HohoAudio.toggleMute) window.HohoAudio.toggleMute();
    const musicBtn = $("btn-music-toggle");
    const fireBtn = $("btn-fire-toggle");
    const moreFireBtn = $("btn-more-hearth");
    const musicLabel = $("music-label");
    const optFire = $("opt-fireplace");
    const muteBtn = $("btn-audio-mute");
    const volSlider = $("input-audio-volume");

    window.HohoAudio.subscribe((snap) => {
      if (musicBtn) {
        musicBtn.classList.toggle("is-playing", snap.playing);
        musicBtn.setAttribute("aria-pressed", String(snap.playing));
      }
      if (musicLabel) musicLabel.textContent = snap.playing ? snap.track.title : "Carols";
      if (fireBtn) {
        fireBtn.classList.toggle("is-playing", snap.fireOn);
        fireBtn.setAttribute("aria-pressed", String(snap.fireOn));
      }
      if (moreFireBtn) {
        moreFireBtn.setAttribute("aria-pressed", String(snap.fireOn));
        moreFireBtn.textContent = snap.fireOn ? "Hearth on" : "Cozy hearth";
      }
      if (renderer.setHearthGlow) renderer.setHearthGlow(snap.fireOn);
      if (optFire) optFire.checked = snap.fireOn;
      if (muteBtn) {
        muteBtn.setAttribute("aria-pressed", String(Boolean(snap.muted)));
        muteBtn.textContent = snap.muted ? "Unmute" : "Mute";
      }
      if (volSlider && typeof snap.volume === "number" && document.activeElement !== volSlider) {
        volSlider.value = String(snap.volume);
      }
      document.querySelectorAll("[data-audio-mode]").forEach((b) => {
        b.setAttribute("aria-selected", String(b.dataset.audioMode === snap.mode));
      });
      renderPlaylist(snap);
    });

    if (muteBtn) muteBtn.addEventListener("click", () => { if (window.HohoAudio.toggleMute) { window.HohoAudio.toggleMute(); savePrefs({ muted: muteBtn.getAttribute("aria-pressed") === "true" }); } });
    if (volSlider) volSlider.addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (window.HohoAudio.setVolume) window.HohoAudio.setVolume(v); savePrefs({ volume: v }); });

    if (musicBtn) {
      musicBtn.addEventListener("click", () => {
        window.HohoAudio.toggle();
        if (renderer.sayMochi && musicBtn.classList.contains("is-playing")) {
          renderer.sayMochi("*bobs head to the holiday carols* ♪", 3.6);
        }
      });
    }
    if (fireBtn) {
      fireBtn.addEventListener("click", () => {
        window.HohoAudio.toggleFireplace();
        const isOn = fireBtn.classList.contains("is-playing");
        if (renderer.sayMochi && isOn) {
          renderer.sayMochi("ooooh cozy hearth fire! *purrs*", 3.6);
        }
        showToast(isOn ? "Cozy hearth glow & crackle on" : "Hearth off");
      });
    }
    if (optFire) optFire.addEventListener("change", () => window.HohoAudio.toggleFireplace());
    if ($("btn-playlist-open")) $("btn-playlist-open").addEventListener("click", () => openModal("playlist-modal"));
    document.querySelectorAll("[data-audio-mode]").forEach((b) => {
      b.addEventListener("click", () => {
        savePrefs({ audioMode: b.dataset.audioMode });
        window.HohoAudio.setMode(b.dataset.audioMode);
      });
    });
  }

  function renderPlaylist(snap) {
    const list = $("playlist-tracks");
    if (!list || !window.HohoAudio) return;
    list.innerHTML = "";
    window.HohoAudio.TRACKS.forEach((tr, idx) => {
      const isAct = snap.playing && snap.trackIdx === idx;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mail-row" + (isAct ? " is-unread" : "");
      btn.setAttribute("aria-pressed", String(isAct));
      btn.innerHTML = `<span>${isAct ? "❚❚" : "♪"}</span><div><p class="mail-preview"><strong>${tr.title}</strong></p><p class="mail-sub">${tr.artist}${isAct ? " · Playing (click to pause)" : ""}</p></div>`;
      btn.addEventListener("click", () => window.HohoAudio.playTrack(idx));
      list.appendChild(btn);
    });
  }

  // Mochi's Milk Shop & Ko-fi Support Modal (loads live supporters from /api/milk-supporters; zero GitHub Sponsors)
  async function loadMilkSupporters() {
    try {
      const r = await fetch("/api/milk-supporters");
      if (!r.ok) return;
      const d = await r.json();
      if (!d.ok) return;
      const count = Number(d.milkCount || 0);
      if (renderer.setMilkCount) renderer.setMilkCount(count);
      const statusTxt = $("milk-status-text");
      const dot = $("milk-dot");
      if (dot) dot.classList.toggle("is-full", count > 0);
      if (statusTxt) {
        statusTxt.textContent = count > 0
          ? `Mochi's milk bowl is full! ${count} cup${count === 1 ? "" : "s"} shared by supporters`
          : "Mochi's milk bowl is empty — waiting for the first sponsor!";
      }
      const list = $("milk-supporters-list");
      if (list) {
        const items = d.supporters || [];
        if (!items.length) {
          list.innerHTML = `<p class="lead">No milk sponsors yet — be the first to fill Mochi's bowl on Ko-fi!</p>`;
        } else {
          list.innerHTML = "";
          items.forEach((s) => {
            const row = document.createElement("div");
            row.className = "mail-row";
            row.innerHTML = `<span aria-hidden="true">🥛</span><div><p class="mail-preview"><strong></strong></p><p class="mail-sub"></p></div>`;
            row.querySelector("strong").textContent = `${s.name} · ${s.cups} cup${s.cups === 1 ? "" : "s"}`;
            row.querySelector(".mail-sub").textContent = s.message || "Bought Mochi a warm milk on Ko-fi";
            list.appendChild(row);
          });
        }
      }
    } catch (_) {}
  }
  loadMilkSupporters();

  function renderSupportModal() {
    const kofiCard = $("kofi-featured-card");
    const kofiLink = $("kofi-cta-link");
    const kofiUrl = BOOT.kofiUrl || "";
    if (kofiUrl && kofiUrl.startsWith("https://") && kofiCard && kofiLink) {
      kofiLink.href = kofiUrl;
      kofiCard.hidden = false;
    }
    loadMilkSupporters();
  }
  if ($("btn-support-open")) $("btn-support-open").addEventListener("click", () => openModal("support-modal"));
  if ($("btn-landing-support")) $("btn-landing-support").addEventListener("click", () => openModal("support-modal"));

  // ==================== TACTILE 3D WAX-SEALED ENVELOPE & LETTER MODAL ====================
  function openLetterModal(msg, isDemo) {
    state.activeLetter = msg;
    const ornInfo = BOOT.ornamentTypes[msg.ornamentType % BOOT.ornamentTypes.length] || BOOT.ornamentTypes[0];
    $("letter-title").textContent = isDemo
      ? `Demo Letter #${msg.seq} · ${ornInfo.name}`
      : `Letter #${msg.seq} · ${ornInfo.name}`;
    $("letter-ornament-img").src = ornInfo.svg || "/assets/ornaments/ornament-red.svg";

    const envStage = $("envelope-stage");
    const env3d = $("envelope-3d");
    const envHint = $("env-hint");
    const paper = $("letter-paper");
    const actions = $("letter-actions");
    const st = STATIONERY_LIST.find((s) => s.id === (msg.stationeryTheme || "cotton")) || STATIONERY_LIST[0];
    const ws = WAX_SEAL_LIST.find((w) => w.id === (msg.waxSeal || "star")) || WAX_SEAL_LIST[0];
    if ($("wax-seal")) $("wax-seal").textContent = ws.mark || "✦";
    if (paper) {
      paper.style.background = st.bg;
      paper.style.color = st.ink;
      paper.style.borderTopColor = st.top;
      paper.style.borderBottomColor = st.bottom;
    }

    env3d.classList.remove("is-open");
    envStage.hidden = false;
    paper.hidden = true;
    actions.hidden = true;
    if ($("letter-body")) $("letter-body").classList.remove("is-hand");
    if ($("btn-letter-handwriting")) {
      $("btn-letter-handwriting").setAttribute("aria-pressed", "false");
      $("btn-letter-handwriting").textContent = "Handwriting";
    }

    const isBurned = !isDemo && (msg.oneTimeConsumed || (msg.oneTimeReveal && !msg.oneTimePending && !msg.body));
    if (!isDemo && msg.sealed) {
      envHint.textContent = "🔒 Sealed until Christmas Day (Dec 25) — disable Christmas Lock in Settings to open early.";
      env3d.onclick = () => showToast("🔒 Sealed until Dec 25! Toggle Christmas Day Seal off in Settings to peek.");
      env3d.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          showToast("🔒 Sealed until Dec 25! Toggle Christmas Day Seal off in Settings to peek.");
        }
      };
    } else if (isBurned) {
      envStage.hidden = true;
      $("letter-salutation").textContent = "🔥 One-Time Letter Burned";
      $("letter-body").textContent = "This one-time holiday letter was already opened once and has been permanently burned for privacy.";
      if ($("letter-signoff")) $("letter-signoff").textContent = "— Hoho.xo Privacy Seal";
      paper.hidden = false;
      actions.hidden = true;
      env3d.onclick = null;
      env3d.onkeydown = null;
    } else {
      envHint.textContent = msg.oneTimePending
        ? "One-time letter — tap the wax seal to reveal once"
        : "Tap the crimson wax seal to unfold this letter";
      const unfold = async () => {
        if (env3d.classList.contains("is-open")) return;
        env3d.classList.add("is-open");
        if (window.HohoAudio) window.HohoAudio.playCue("open");
        let revealedBody = msg.body || "";
        if (!isDemo && msg.oneTimePending) {
          try {
            const rr = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages/${encodeURIComponent(msg.id)}/reveal`, {
              method: "POST",
            });
            const rd = await rr.json();
            if (rr.ok && rd.ok) {
              revealedBody = rd.body || "";
              msg.body = revealedBody;
              msg.oneTimePending = false;
              msg.revealedAt = rd.revealedAt;
              msg.readAt = rd.revealedAt;
              updateStudioUI();
              renderMailList();
            } else if (rr.status === 410) {
              revealedBody = rd.error || "This one-time letter has already been revealed and burned.";
            } else {
              revealedBody = rd.error || "Could not reveal this letter right now.";
            }
          } catch (_) {
            revealedBody = "Network error revealing one-time letter.";
          }
        }
        setTimeout(() => {
          envStage.hidden = true;
          $("letter-salutation").textContent = isDemo
            ? "Dear Holiday Friend,"
            : `Dear ${state.config.displayName || state.handle},`;
          $("letter-body").textContent = revealedBody;
          if ($("letter-signoff")) {
            $("letter-signoff").textContent = `— Warmly, ${msg.senderName || "A Secret Holiday Friend"}`;
          }
          paper.hidden = false;
          actions.hidden = isDemo;
        }, 860);
      };
      env3d.onclick = unfold;
      env3d.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); unfold(); } };
    }

    openModal("letter-modal");

    if (!isDemo && !msg.readAt && !msg.sealed) {
      fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages/${encodeURIComponent(msg.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markRead: true }),
      }).then((r) => r.json()).then((d) => {
        if (d.ok) {
          msg.readAt = d.message.readAt;
          updateStudioUI();
          renderMailList();
        }
      }).catch(() => {});
    }
  }

  // ==================== STUDIO MODE (OWNER) ====================
  function setAuthTab(tab) {
    if (state.authTab !== tab) clearAuthDraft();
    state.authTab = tab;
    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
      b.setAttribute("aria-selected", String(b.dataset.authTab === tab));
    });
    if ($("field-display-name")) $("field-display-name").hidden = tab !== "register";
    if ($("label-password")) $("label-password").textContent = tab === "register" ? "Create a password (min 6 characters)" : "Enter your password";
    if ($("btn-auth-submit")) $("btn-auth-submit").textContent = tab === "register" ? "Create Tree & Get My QR →" : "Log In to My Tree →";
    if ($("auth-error")) $("auth-error").hidden = true;
  }

  if (state.mode === "studio") {
    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
      b.addEventListener("click", () => setAuthTab(b.dataset.authTab));
    });

    const handleInp = $("input-handle");
    let handleCheckTimer = null;
    if (handleInp) {
      handleInp.addEventListener("input", () => {
        updateHandlePreview(handleInp.value);
        const hint = $("handle-avail-hint");
        if (!hint) return;
        clearTimeout(handleCheckTimer);
        const raw = (handleInp.value || "").trim().toLowerCase().replace(/^@/, "");
        if (state.authTab !== "register" || raw.length < 3) {
          hint.hidden = true;
          return;
        }
        handleCheckTimer = setTimeout(async () => {
          try {
            const r = await fetch(`/api/handles/check?handle=${encodeURIComponent(raw)}`);
            const d = await r.json();
            if (!r.ok || !d.ok) return;
            hint.textContent = d.reason || "";
            hint.className = `field-hint handle-avail ${d.available ? "is-ok" : "is-taken"}`;
            hint.hidden = false;
          } catch (_) {}
        }, 320);
      });
    }

    if ($("auth-form")) {
      $("auth-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const errEl = $("auth-error");
        errEl.hidden = true;
        const handle = ($("input-handle").value || "").trim().toLowerCase().replace(/^@/, "");
        const password = ($("input-password").value || "").trim();
        const displayName = ($("input-display-name").value || "").trim();
        const btn = $("btn-auth-submit");
        btn.disabled = true;
        try {
          // 1-Click Passwordless Google Claim when already verified via Google OAuth
          const useGoogleFastClaim = Boolean(state.oauthSession && state.authTab === "register" && !password);
          const endpoint = useGoogleFastClaim ? "/api/auth/oauth-trees" : "/api/trees";
          const payload = useGoogleFastClaim
            ? {
                action: "claim",
                handle,
                config: {
                  ...(displayName ? { displayName } : {}),
                  scenery: state.config.scenery || "aurora",
                },
              }
            : {
                mode: state.authTab,
                handle,
                password,
                config:
                  state.authTab === "register"
                    ? { ...(displayName ? { displayName } : {}), scenery: state.config.scenery || "aurora" }
                    : undefined,
              };
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            errEl.textContent = data.error || "Could not sign in.";
            errEl.hidden = false;
            return;
          }
          $("auth-modal").hidden = true;
          enterAuthenticatedStudio(data);
          showToast(data.created ? "Your 3D holiday tree is planted!" : `Welcome back, @${data.handle}`);
          renderer.launchRocketFirework(renderer.cssW * 0.5, renderer.cssH * 0.25);
        } catch (_) {
          errEl.textContent = "Network error. Please try again.";
          errEl.hidden = false;
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Studio tabs
    document.querySelectorAll("[data-studio-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        const t = b.dataset.studioTab;
        document.querySelectorAll("[data-studio-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        ["share", "style", "settings"].forEach((id) => {
          const el = $(`tab-${id}`);
          if (el) el.hidden = id !== t;
        });
      });
    });

    // Theme Grid
    const themeGrid = $("theme-grid");
    if (themeGrid) {
      Object.values(BOOT.themes).forEach((th) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "theme-chip";
        btn.dataset.themeId = th.id;
        btn.innerHTML = `<span class="theme-dot" style="background:${th.swatch}"></span><span>${th.label}</span>`;
        btn.addEventListener("click", () => patchTreeConfig({ themeId: th.id }));
        themeGrid.appendChild(btn);
      });
    }

    ["opt-snow:showSnow", "opt-garland:showGarland", "opt-ornaments:showOrnaments"].forEach((pair) => {
      const [id, key] = pair.split(":");
      const el = $(id);
      if (el) el.addEventListener("change", () => patchTreeConfig({ [key]: el.checked }));
    });

    if ($("set-privacy-mode")) {
      $("set-privacy-mode").addEventListener("change", () => {
        const box = $("invite-code-box");
        if (box) box.hidden = $("set-privacy-mode").value !== "invite";
      });
    }

    if ($("btn-copy-invite")) {
      $("btn-copy-invite").addEventListener("click", async () => {
        const code = state.config.inviteCode || "";
        if (!code) { showToast("Click Rotate to generate an invite code first"); return; }
        try {
          await navigator.clipboard.writeText(code);
          showToast(`Invite code ${code} copied`);
        } catch (_) {
          showToast(`Invite code: ${code}`);
        }
      });
    }

    document.querySelectorAll("[data-topper]").forEach((b) => {
      b.addEventListener("click", () => {
        const topper = b.dataset.topper;
        state.config.topper = topper;
        document.querySelectorAll("[data-topper]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.topper === topper)));
        syncRenderer();
        patchTreeConfig({ topper });
      });
    });

    document.querySelectorAll("[data-shape]").forEach((b) => {
      b.addEventListener("click", () => {
        const shape = b.dataset.shape;
        state.config.shape = shape;
        document.querySelectorAll("[data-shape]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.shape === shape)));
        syncRenderer();
        patchTreeConfig({ shape });
      });
    });

    if ($("btn-rotate-invite")) {
      $("btn-rotate-invite").addEventListener("click", async () => {
        try {
          const r = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/invite/rotate`, { method: "POST" });
          const d = await r.json();
          if (!r.ok || !d.ok) { showToast(d.error || "Could not generate invite code"); return; }
          state.config.inviteCode = d.inviteCode;
          state.config.privacyMode = "invite";
          updateStudioUI();
          showToast(`Invite code rotated: ${d.inviteCode}`);
        } catch (_) {
          showToast("Network error rotating invite code");
        }
      });
    }

    if ($("settings-form")) {
      $("settings-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const savedOk = await patchTreeConfig({
          displayName: $("set-display-name").value,
          prompt: $("set-prompt").value,
          instagramHandle: $("set-ig").value,
          mutedWords: $("set-muted").value,
          privacyMode: $("set-privacy-mode") ? $("set-privacy-mode").value : "private",
          christmasLock: $("set-christmas-lock").checked,
          pauseInbox: $("set-pause-inbox").checked,
        });
        if (!savedOk) {
          showToast("Could not save settings. Please try again.");
          return;
        }
        try {
          const r = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/mail`);
          const d = await r.json();
          if (r.ok && d.ok) {
            state.messages = d.messages || [];
            state.sealed = Boolean(d.sealed);
            state.sealedUntil = d.sealedUntil || null;
            updateStudioUI();
          }
        } catch (_) {}
        showToast("Settings saved");
      });
    }

    if ($("btn-copy-link")) {
      $("btn-copy-link").addEventListener("click", () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(currentShareUrl())
            .then(() => showToast("Link copied"))
            .catch(() => showToast("Could not copy automatically — select the link to copy"));
        } else {
          showToast(currentShareUrl());
        }
      });
    }
    if ($("btn-native-share")) {
      $("btn-native-share").addEventListener("click", async () => {
        const shareUrl = currentShareUrl();
        const title = `${state.config.displayName || `@${state.handle}`}'s Holiday Tree`;
        const text = state.config.prompt || "Hang an anonymous ornament & secret holiday letter on my holiday tree!";
        if (navigator.share) {
          try {
            await navigator.share({ title, text, url: shareUrl });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(() => showToast("Share link copied")).catch(() => showToast(shareUrl));
        } else {
          showToast(shareUrl);
        }
      });
    }
    if ($("btn-download-qr-only")) {
      $("btn-download-qr-only").addEventListener("click", async () => {
        if (!window.HohoShare || !window.HohoShare.renderStandaloneQrPng) return;
        try {
          if (!state.qrMatrix) await refreshQrMatrix();
          const th = BOOT.themes[state.config.themeId] || BOOT.themes.fairy;
          const url = await window.HohoShare.renderStandaloneQrPng(state.qrMatrix, state.handle, th);
          if (!url) { showToast("QR code not ready yet"); return; }
          window.HohoShare.downloadDataUrl(url, `hoho-${state.handle}-qr.png`);
          showToast("Standalone QR PNG downloaded");
        } catch (_) {
          showToast("Could not export QR image");
        }
      });
    }
    if ($("btn-toggle-qr")) $("btn-toggle-qr").addEventListener("click", () => setViewMode(state.viewMode === "qr" ? "front" : "qr"));
    if ($("btn-mail-open")) $("btn-mail-open").addEventListener("click", openMailModal);
    if ($("btn-mark-all-read")) {
      $("btn-mark-all-read").addEventListener("click", async () => {
        try {
          const r = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/mail`, { method: "PATCH" });
          const d = await r.json();
          if (!r.ok || !d.ok) { showToast("Could not update mail"); return; }
          state.messages.forEach((m) => { if (!m.readAt) m.readAt = new Date().toISOString(); });
          updateStudioUI();
          renderMailList();
          showToast("All letters marked read");
        } catch (_) {
          showToast("Network error updating mail");
        }
      });
    }
    if ($("btn-letter-handwriting")) {
      $("btn-letter-handwriting").addEventListener("click", () => {
        const body = $("letter-body");
        const isHand = body.classList.toggle("is-hand");
        const btn = $("btn-letter-handwriting");
        btn.setAttribute("aria-pressed", String(isHand));
        btn.textContent = isHand ? "Rounded font" : "Handwriting";
      });
    }
    if ($("btn-letter-story")) {
      $("btn-letter-story").addEventListener("click", async () => {
        if (!state.activeLetter || !window.HohoShare) return;
        try {
          if (!state.qrMatrix) await refreshQrMatrix();
          const th = BOOT.themes[state.config.themeId] || BOOT.themes.fairy;
          const url = await window.HohoShare.renderLetterStoryPng(state.activeLetter, state.config, th, state.qrMatrix, currentShareUrl());
          window.HohoShare.downloadDataUrl(url, `hoho-letter-${state.handle}.png`);
          showToast("9:16 Letter Story PNG downloaded");
        } catch (_) {
          showToast("Could not generate letter story image");
        }
      });
    }
    if ($("btn-letter-print")) {
      $("btn-letter-print").addEventListener("click", () => {
        document.body.classList.add("is-printing-letter");
        window.print();
        setTimeout(() => document.body.classList.remove("is-printing-letter"), 400);
      });
    }
    if ($("btn-letter-delete")) {
      $("btn-letter-delete").addEventListener("click", async () => {
        if (!state.activeLetter) return;
        const id = state.activeLetter.id;
        try {
          const r = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages/${encodeURIComponent(id)}`, { method: "DELETE" });
          const d = await r.json();
          if (!r.ok || !d.ok) { showToast("Could not delete letter"); return; }
          state.messages = state.messages.filter((m) => m.id !== id);
          state.ornaments = state.ornaments.filter((o) => o.id !== id);
          closeModal("letter-modal");
          updateStudioUI();
          renderMailList();
          syncRenderer();
          showToast("Letter deleted");
        } catch (_) {
          showToast("Network error deleting letter");
        }
      });
    }

    if ($("btn-open-share")) {
      $("btn-open-share").addEventListener("click", async () => {
        openModal("share-modal");
        if (!state.qrMatrix) await refreshQrMatrix();
        await refreshExportPreview();
      });
    }
    document.querySelectorAll("[data-export-fmt]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.exportFmt = b.dataset.exportFmt;
        document.querySelectorAll("[data-export-fmt]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        await refreshExportPreview();
      });
    });
    document.querySelectorAll("[data-export-res]").forEach((b) => {
      b.addEventListener("click", async () => {
        state.exportRes = b.dataset.exportRes;
        document.querySelectorAll("[data-export-res]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        await refreshExportPreview();
      });
    });
    if ($("opt-export-qr")) {
      $("opt-export-qr").addEventListener("change", async (e) => {
        state.exportQr = Boolean(e.target.checked);
        await refreshExportPreview();
      });
    }
    if ($("btn-download-png")) {
      $("btn-download-png").addEventListener("click", async () => {
        try {
          const url = await renderCurrentExport();
          if (!url) { showToast("Could not export PNG"); return; }
          const suffix = state.exportFmt === "wallpaper" ? "wallpaper" : `${state.exportFmt}-${state.exportRes}`;
          window.HohoShare.downloadDataUrl(url, `hoho-${state.handle}-${suffix}.png`);
          showToast(`${state.exportRes === "4k" && state.exportFmt !== "wallpaper" ? "4K Ultra" : "HD"} PNG downloaded`);
        } catch (_) {
          showToast("Export failed in this browser");
        }
      });
    }
    if ($("btn-download-video")) {
      $("btn-download-video").addEventListener("click", async () => {
        const btn = $("btn-download-video");
        btn.disabled = true;
        btn.textContent = "Recording 6.6s loop...";
        try {
          const blob = await window.HohoShare.recordTreeLoopVideo(canvas, () => setViewMode("qr"), () => setViewMode("front"));
          const url = URL.createObjectURL(blob);
          window.HohoShare.downloadDataUrl(url, `hoho-${state.handle}-loop.webm`);
          showToast("6.6s Tree→QR video downloaded!");
        } catch (err) {
          showToast(err.message || "Video export unavailable in this browser.");
        } finally {
          btn.disabled = false;
          btn.textContent = "Export 6.6s Loop Video";
        }
      });
    }

    if ($("btn-google-signin")) $("btn-google-signin").addEventListener("click", () => { window.location.href = "/api/auth/google/start?callbackURL=/"; });
    if ($("btn-link-google")) $("btn-link-google").addEventListener("click", () => { window.location.href = `/api/auth/google/start?callbackURL=${encodeURIComponent(`/?link=${state.handle}`)}`; });
    if ($("btn-unlink-google")) {
      $("btn-unlink-google").addEventListener("click", async () => {
        const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/oauth`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider: "google" }),
        });
        const d = await res.json();
        if (d.ok) {
          state.linkedProviders = d.linkedProviders || [];
          updateStudioUI();
          showToast("Google recovery disconnected.");
        }
      });
    }

    if ($("btn-logout")) {
      $("btn-logout").addEventListener("click", async () => {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle: state.handle }),
        });
        try { localStorage.removeItem("hoho_last_handle"); } catch (_) {}
        window.location.reload();
      });
    }
    if ($("btn-delete-tree")) {
      $("btn-delete-tree").addEventListener("click", async () => {
        if (!window.confirm(`Permanently delete @${state.handle} and all letters? This cannot be undone.`)) return;
        const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}`, { method: "DELETE" });
        if (res.ok) {
          try { localStorage.removeItem("hoho_last_handle"); } catch (_) {}
          showToast("Tree deleted.");
          setTimeout(() => window.location.reload(), 600);
        }
      });
    }

    hydrateOwnerSession();
  }

  function updateExportMetaLabel() {
    const lbl = $("export-meta-label");
    if (!lbl) return;
    if (state.exportFmt === "wallpaper") {
      lbl.textContent = "1170 × 2532 PNG · Phone Lock Screen Wallpaper";
      return;
    }
    const base = state.exportFmt === "landscape"
      ? [1920, 1080]
      : state.exportFmt === "square"
        ? [1080, 1080]
        : state.exportFmt === "post"
          ? [1080, 1350]
          : [1080, 1920];
    const mult = state.exportRes === "4k" ? 2 : 1;
    lbl.textContent = `${base[0] * mult} × ${base[1] * mult} PNG · ${state.exportQr ? "Scannable ECC-M QR" : "Clean artwork (no QR)"}`;
  }

  async function renderCurrentExport() {
    if (!window.HohoShare) return "";
    updateExportMetaLabel();
    const th = BOOT.themes[state.config.themeId] || BOOT.themes.fairy;
    return window.HohoShare.renderInvitePng(state.exportFmt, {
      handle: state.handle,
      config: state.config,
      theme: th,
      qrMatrix: state.qrMatrix,
      shareUrl: currentShareUrl(),
      treeCanvas: canvas,
      resolution: state.exportRes,
      includeQr: state.exportQr,
    });
  }
  async function refreshExportPreview() {
    const slot = $("share-preview-slot");
    if (!slot) return;
    const url = await renderCurrentExport();
    if (!url) {
      slot.innerHTML = `<p class="lead">Preview unavailable in this browser.</p>`;
      return;
    }
    let img = $("share-preview-img");
    if (!img) {
      img = document.createElement("img");
      img.id = "share-preview-img";
      img.className = "preview-img";
      img.alt = "Generated share card preview";
      slot.innerHTML = "";
      slot.appendChild(img);
    }
    img.src = url;
  }

  async function patchTreeConfig(patch) {
    state.config = { ...state.config, ...patch };
    updateStudioUI();
    syncRenderer();
    if (!state.authenticated || !state.handle) return true;
    try {
      const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: patch }),
      });
      const data = await res.json();
      return Boolean(res.ok && data.ok);
    } catch (_) {
      return false;
    }
  }

  function enterAuthenticatedStudio(data) {
    state.authenticated = true;
    state.handle = data.handle;
    state.config = data.config || state.config;
    state.messages = data.messages || [];
    state.ornaments = state.messages.map((m) => ({
      id: m.id, seq: m.seq, ornamentType: m.ornamentType, colorIdx: m.colorIdx, seed: m.seed,
    }));
    state.sealed = Boolean(data.sealed);
    state.sealedUntil = data.sealedUntil || null;
    state.linkedProviders = data.linkedProviders || [];
    try { localStorage.setItem("hoho_last_handle", state.handle); } catch (_) {}

    // Switch from full-bleed landing to Studio split layout
    const appEl = $("hoho-app");
    if (appEl) appEl.classList.remove("is-landing");
    if ($("landing-hero")) $("landing-hero").hidden = true;
    if ($("landing-legal-dock")) $("landing-legal-dock").hidden = true;
    if ($("btn-hero-plant")) $("btn-hero-plant").hidden = true;
    if ($("btn-hero-demo")) $("btn-hero-demo").hidden = true;
    if ($("panel-column")) $("panel-column").hidden = false;
    if ($("btn-landing-login")) $("btn-landing-login").hidden = true;
    if ($("btn-mail-open")) $("btn-mail-open").hidden = false;
    if ($("btn-visitor-preview")) {
      $("btn-visitor-preview").hidden = false;
      $("btn-visitor-preview").href = `/t/${state.handle}`;
    }

    setScenery(state.config.scenery || "aurora", false);
    if (state.config.spotifyUrl) {
      importSpotifyUrl(state.config.spotifyUrl, false);
    } else {
      if ($("spotify-iframe")) $("spotify-iframe").src = "about:blank";
      if ($("spotify-embed-wrap")) $("spotify-embed-wrap").hidden = true;
      if ($("spotify-pill-label")) $("spotify-pill-label").textContent = "Spotify";
    }
    // Invalidate any pre-login landing QR so QR ALWAYS points to this owner's /t/{handle} inbox!
    state.qrMatrix = null;
    updateStudioUI();
    refreshQrMatrix();
    syncRenderer();
    connectLiveStream(state.handle);
  }

  function updateStudioUI() {
    if (!state.authenticated) return;
    const c = state.config;
    const unread = state.messages.filter((m) => !m.readAt).length;
    $("owner-avatar").textContent = (c.displayName || state.handle)[0].toUpperCase();
    $("owner-display-name").textContent = c.displayName || `@${state.handle}`;
    $("owner-handle-text").textContent = `@${state.handle}`;
    $("owner-status-dot").classList.toggle("is-paused", Boolean(c.pauseInbox));
    $("owner-status-text").textContent = c.pauseInbox ? "Inbox paused" : c.christmasLock ? "Christmas Seal ON" : "Accepting letters";
    $("owner-prompt-quote").textContent = c.prompt || "";
    $("owner-share-url").textContent = currentShareUrl().replace(/^https?:\/\//, "");
    $("btn-preview-link").href = `/t/${state.handle}`;
    $("stat-ornaments").textContent = String(state.ornaments.length);
    $("stat-letters").textContent = String(state.messages.length);
    $("stat-unread").textContent = String(unread);
    $("mail-count-badge").textContent = String(state.messages.length);

    $("countdown-pill").textContent = c.christmasLock
      ? `🔒 Sealed · ${formatChristmasCountdown()}`
      : formatChristmasCountdown();

    document.querySelectorAll(".theme-chip").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.themeId === c.themeId));
    });
    document.querySelectorAll("[data-topper]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.topper === (c.topper || "star")));
    });
    document.querySelectorAll("[data-shape]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.shape === (c.shape || "classic")));
    });
    $("opt-snow").checked = c.showSnow !== false;
    $("opt-garland").checked = c.showGarland !== false;
    $("opt-ornaments").checked = c.showOrnaments !== false;
    $("set-display-name").value = c.displayName || "";
    $("set-prompt").value = c.prompt || "";
    $("set-ig").value = c.instagramHandle || "";
    $("set-muted").value = c.mutedWords || "";
    $("set-christmas-lock").checked = Boolean(c.christmasLock);
    $("set-pause-inbox").checked = Boolean(c.pauseInbox);

    const pMode = c.privacyMode || "private";
    if ($("privacy-pill")) {
      $("privacy-pill").textContent = pMode === "invite" ? "Invite-only" : pMode === "public" ? "Public" : "Private link";
    }
    if ($("set-privacy-mode")) $("set-privacy-mode").value = pMode;
    if ($("invite-code-box")) $("invite-code-box").hidden = pMode !== "invite";
    if ($("set-invite-code-val")) $("set-invite-code-val").textContent = c.inviteCode || "Click Rotate code";

    const shareUrl = currentShareUrl();
    const shareText = `${c.prompt || "Hang a secret holiday letter on my holiday tree!"} — ${shareUrl}`;
    if ($("share-x-link")) $("share-x-link").href = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
    if ($("share-wa-link")) $("share-wa-link").href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    if ($("share-fb-link")) $("share-fb-link").href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
    if ($("share-mail-link")) {
      $("share-mail-link").href = `mailto:?subject=${encodeURIComponent(`Hang an ornament on ${c.displayName || `@${state.handle}`}'s Holiday Tree`)}&body=${encodeURIComponent(shareText)}`;
    }

    const hasGoogle = state.linkedProviders.includes("google");
    $("btn-link-google").hidden = !state.googleEnabled || hasGoogle;
    $("btn-unlink-google").hidden = !hasGoogle;
    $("oauth-link-status").textContent = hasGoogle
      ? "Google Sign-In is linked (hashed subject ID only — zero personal info stored)."
      : "Link Google Sign-In for passwordless recovery. Only an HMAC digest is stored — never your email or name.";
  }

  function openMailModal() {
    renderMailList();
    openModal("mail-modal");
  }

  function renderMailList() {
    const list = $("mail-list");
    const banner = $("mail-seal-banner");
    $("mail-modal-sub").textContent = `${state.messages.length} letter${state.messages.length === 1 ? "" : "s"}`;
    if (banner) {
      banner.hidden = !state.sealed;
      if (state.sealed) {
        banner.innerHTML = `<strong>🔒 Christmas Day Seal is active.</strong> Your letters are securely sealed on the server until December 25 (${formatChristmasCountdown()}). You can toggle this off anytime in Settings.`;
      }
    }
    if (!state.messages.length) {
      list.innerHTML = `<div class="rabbit-empty"><pre aria-hidden="true"> (\\_/) \n ( •_•)\n / &gt;✦</pre><p class="lead">No letters yet — share your QR or bio link so friends can hang the first ornament!</p></div>`;
      return;
    }
    list.innerHTML = "";
    state.messages.slice().reverse().forEach((m) => {
      const orn = BOOT.ornamentTypes[m.ornamentType % BOOT.ornamentTypes.length] || BOOT.ornamentTypes[0];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mail-row" + (!m.readAt ? " is-unread" : "");
      const previewText = m.sealed ? "🔒 Sealed until Christmas Day (Dec 25)" : m.body;
      btn.innerHTML = `<img src="${orn.svg || "/assets/ornaments/ornament-red.svg"}" alt="${orn.name}" /><div><p class="mail-preview"></p><p class="mail-sub">#${m.seq} · ${orn.name} · ${m.sealed ? "Sealed" : m.readAt ? "Opened" : "Unread"}</p></div>`;
      btn.querySelector(".mail-preview").textContent = previewText;
      btn.addEventListener("click", () => openLetterModal(m, false));
      list.appendChild(btn);
    });
  }

    // Interactive Google Account Header Pill & Tree Switcher Modal
    function updateGoogleHeaderUI() {
      const hBtn = $("btn-header-google");
      const hLbl = $("header-google-label");
      if (!hBtn) return;
      hBtn.hidden = !state.googleEnabled;
      if (state.oauthSession) {
        hBtn.classList.add("is-playing");
        const count = (state.oauthSession.linkedHandles || []).length;
        if (hLbl) hLbl.textContent = count ? `Google (${count})` : "Google Connected";
      } else {
        hBtn.classList.remove("is-playing");
        if (hLbl) hLbl.textContent = "Google";
      }
    }

    function openGoogleAccountModal() {
      if (!state.oauthSession) {
        window.location.href = "/api/auth/google/start?callbackURL=/";
        return;
      }
      const list = $("google-trees-list");
      const handles = state.oauthSession.linkedHandles || [];
      if (list) {
        list.innerHTML = "";
        if (!handles.length) {
          list.innerHTML = `<p class="lead">No trees linked to this Google account yet. Plant your first tree in one click below.</p>`;
        } else {
          handles.forEach((h) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "mail-row" + (h === state.handle ? " is-unread" : "");
            btn.innerHTML = `<span>✦</span><div><p class="mail-preview"><strong>@${h}</strong></p><p class="mail-sub">${h === state.handle ? "Active tree" : "Click to switch & open"}</p></div>`;
            btn.addEventListener("click", async () => {
              const r = await fetch("/api/auth/oauth-trees", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "unlock", handle: h }),
              });
              const d = await r.json();
              if (r.ok && d.ok) {
                $("google-account-modal").hidden = true;
                enterAuthenticatedStudio(d);
                showToast(`Switched to @${h}`);
              }
            });
            list.appendChild(btn);
          });
        }
      }
      if ($("btn-google-disconnect-modal")) {
        $("btn-google-disconnect-modal").hidden = !state.authenticated || !state.linkedProviders.includes("google");
      }
      openModal("google-account-modal");
    }

    if ($("btn-header-google")) $("btn-header-google").addEventListener("click", openGoogleAccountModal);
    if ($("btn-google-plant-new")) {
      $("btn-google-plant-new").addEventListener("click", () => {
        $("google-account-modal").hidden = true;
        openAuthModal("register");
        if ($("google-fast-banner")) $("google-fast-banner").hidden = false;
        if ($("input-password")) $("input-password").required = false;
      });
    }
    if ($("btn-google-disconnect-modal")) {
      $("btn-google-disconnect-modal").addEventListener("click", () => {
        $("google-account-modal").hidden = true;
        if ($("btn-unlink-google")) $("btn-unlink-google").click();
      });
    }

    async function hydrateOwnerSession() {
      try {
        const stRes = await fetch("/api/auth/oauth-status");
        if (stRes.ok) {
          const st = await stRes.json();
          state.googleEnabled = Boolean(st.googleEnabled);
          state.oauthSession = st.oauthSession || null;
          if ($("btn-google-signin")) $("btn-google-signin").hidden = !state.googleEnabled || Boolean(state.oauthSession);
          updateGoogleHeaderUI();
        }
      } catch (_) {}

      const params = new URLSearchParams(window.location.search);
      const linkTarget = params.get("link");
      if (linkTarget && state.oauthSession) {
        await fetch(`/api/trees/${encodeURIComponent(linkTarget)}/oauth`, { method: "POST" }).catch(() => {});
        window.history.replaceState({}, "", "/");
      }

      const lastHandle = (() => { try { return localStorage.getItem("hoho_last_handle") || ""; } catch (_) { return ""; } })();
      if (lastHandle) {
        try {
          const res = await fetch("/api/trees", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "session", handle: lastHandle }),
          });
          const data = await res.json();
          if (res.ok && data.ok && data.authenticated) {
            enterAuthenticatedStudio(data);
            return;
          }
        } catch (_) {}
      }

      if (state.oauthSession) {
        const linked = state.oauthSession.linkedHandles || [];
        if (linked.length === 1) {
          try {
            const rec = await fetch("/api/auth/oauth-trees", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "unlock", handle: linked[0] }),
            });
            const d = await rec.json();
            if (rec.ok && d.ok) {
              enterAuthenticatedStudio(d);
              showToast(`Welcome back, @${linked[0]} (Google)`);
              return;
            }
          } catch (_) {}
        } else if (linked.length > 1) {
          openGoogleAccountModal();
        } else {
          // Signed in with Google, 0 trees yet -> prompt 1-click passwordless claim!
          openAuthModal("register");
          if ($("google-fast-banner")) $("google-fast-banner").hidden = false;
          if ($("input-password")) $("input-password").required = false;
          if ($("label-password")) $("label-password").textContent = "Backup password (optional with Google)";
        }
      }

      syncRenderer();
    }

  // ==================== VISITOR MODE (/t/{handle}) ====================
  if (state.mode === "visitor") {
    const grid = $("ornament-grid");
    if (grid) {
      const surprise = document.createElement("button");
      surprise.type = "button";
      surprise.className = "orn-btn";
      surprise.setAttribute("aria-pressed", "true");
      surprise.innerHTML = `<span style="font-size:1.25rem;line-height:26px">✦</span><span>Surprise</span>`;
      surprise.addEventListener("click", () => selectOrn(-1, surprise));
      grid.appendChild(surprise);

      BOOT.ornamentTypes.forEach((o, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "orn-btn";
        btn.setAttribute("aria-pressed", "false");
        btn.innerHTML = `<img src="${o.svg}" alt="${o.name}" loading="lazy" /><span>${o.name.split(" ")[0]}</span>`;
        btn.addEventListener("click", () => selectOrn(idx, btn));
        grid.appendChild(btn);
      });

      function selectOrn(idx, el) {
        state.selectedOrnament = idx;
        grid.querySelectorAll(".orn-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      }
    }

    const bodyEl = $("visitor-body");
    const senderEl = $("visitor-sender");
    const inviteEl = $("visitor-invite-code");
    const oneTimeEl = $("visitor-onetime");
    const draftKey = `hoho_draft_${state.handle}`;

    function saveVisitorDraft() {
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          body: bodyEl ? bodyEl.value : "",
          senderName: senderEl ? senderEl.value : "",
          stationeryTheme: state.selectedStationery,
          waxSeal: state.selectedSeal,
        }));
      } catch (_) {}
    }

    const savedDraft = (() => {
      try { return JSON.parse(localStorage.getItem(draftKey) || "null"); } catch (_) { return null; }
    })();
    if (savedDraft) {
      if (savedDraft.stationeryTheme) state.selectedStationery = savedDraft.stationeryTheme;
      if (savedDraft.waxSeal) state.selectedSeal = savedDraft.waxSeal;
      if (bodyEl && savedDraft.body) {
        bodyEl.value = savedDraft.body;
        if ($("visitor-char-count")) $("visitor-char-count").textContent = `${bodyEl.value.length} / 320`;
      }
      if (senderEl && savedDraft.senderName) senderEl.value = savedDraft.senderName;
    }

    const stGrid = $("stationery-grid");
    if (stGrid) {
      STATIONERY_LIST.forEach((st) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "stationery-chip";
        b.dataset.stationery = st.id;
        b.setAttribute("aria-pressed", String(state.selectedStationery === st.id));
        b.innerHTML = `<span class="stationery-swatch" style="background:${st.bg};border-top:2px solid ${st.top};border-bottom:2px solid ${st.bottom}"></span><span>${st.label}</span>`;
        b.addEventListener("click", () => {
          state.selectedStationery = st.id;
          stGrid.querySelectorAll(".stationery-chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          saveVisitorDraft();
        });
        stGrid.appendChild(b);
      });
    }

    const sealGrid = $("wax-seal-grid");
    if (sealGrid) {
      WAX_SEAL_LIST.forEach((ws) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "seal-chip";
        b.dataset.seal = ws.id;
        b.setAttribute("aria-pressed", String(state.selectedSeal === ws.id));
        b.innerHTML = `<span class="seal-mark" aria-hidden="true">${ws.mark}</span><span>${ws.label}</span>`;
        b.addEventListener("click", () => {
          state.selectedSeal = ws.id;
          sealGrid.querySelectorAll(".seal-chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          saveVisitorDraft();
        });
        sealGrid.appendChild(b);
      });
    }

    document.querySelectorAll(".vibe-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (!bodyEl) return;
        bodyEl.value = chip.dataset.vibe || "";
        bodyEl.focus();
        if ($("visitor-char-count")) $("visitor-char-count").textContent = `${bodyEl.value.length} / 320`;
        saveVisitorDraft();
      });
    });

    if (bodyEl) {
      bodyEl.addEventListener("input", () => {
        if ($("visitor-char-count")) $("visitor-char-count").textContent = `${bodyEl.value.length} / 320`;
        saveVisitorDraft();
      });
    }
    if (senderEl) senderEl.addEventListener("input", saveVisitorDraft);

    const form = $("visitor-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = $("visitor-error");
        err.hidden = true;
        const btn = $("btn-send-note");
        btn.disabled = true;
        try {
          const payload = {
            body: bodyEl.value,
            website: $("visitor-honeypot").value,
            stationeryTheme: state.selectedStationery,
            waxSeal: state.selectedSeal,
            senderName: senderEl ? senderEl.value.trim() : "",
            oneTimeReveal: Boolean(oneTimeEl && oneTimeEl.checked),
          };
          if (inviteEl) payload.inviteCode = inviteEl.value.trim();
          if (state.selectedOrnament >= 0) payload.ornamentType = state.selectedOrnament;
          const res = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            err.textContent = data.error || "Could not send note.";
            err.hidden = false;
            return;
          }
          bodyEl.value = "";
          if (senderEl) senderEl.value = "";
          if (oneTimeEl) oneTimeEl.checked = false;
          try { localStorage.removeItem(draftKey); } catch (_) {}
          if ($("visitor-char-count")) $("visitor-char-count").textContent = "0 / 320";
          if (!state.ornaments.some((o) => o.id === data.ornament.id)) {
            state.ornaments.push(data.ornament);
          }
          if ($("visitor-orn-count")) $("visitor-orn-count").textContent = String(state.ornaments.length);
          if (data.selfHarmNotice && $("visitor-crisis")) $("visitor-crisis").hidden = false;
          if (window.HohoAudio) window.HohoAudio.playCue("drop");
          syncRenderer();
          renderer.triggerLiveDrop(data.ornament);
          showToast(`✦ Ornament hung on @${state.handle}'s tree!`);
        } catch (_) {
          err.textContent = "Network error. Please try again.";
          err.hidden = false;
        } finally {
          btn.disabled = false;
        }
      });
    }

    if ($("btn-report-tree")) {
      $("btn-report-tree").addEventListener("click", async () => {
        if (!window.confirm(`Report @${state.handle} for abusive or unsafe content?`)) return;
        try {
          const r = await fetch(`/api/trees/${encodeURIComponent(state.handle)}/report`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason: "Visitor safety report" }),
          });
          const d = await r.json();
          if (r.ok && d.ok) showToast(d.duplicate ? "Report already received — thank you" : "Report recorded — thank you");
          else showToast("Could not submit report");
        } catch (_) {
          showToast("Network error submitting report");
        }
      });
    }

    syncRenderer();
    connectLiveStream(state.handle);
  }
})();
