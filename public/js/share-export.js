/* Hoho.xo — 4K Story/Post/Square Cards, 6.6s Looping 9:16 Tree->QR Video & 1170x2532 Phone Wallpaper */
(function () {
  function wrapLines(ctx, text, maxW) {
    const out = [];
    for (const para of String(text || "").split(/\r?\n/)) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(""); continue; }
      let cur = words[0];
      for (let i = 1; i < words.length; i += 1) {
        const nxt = cur + " " + words[i];
        if (ctx.measureText(nxt).width <= maxW) cur = nxt;
        else { out.push(cur); cur = words[i]; }
      }
      out.push(cur);
    }
    return out;
  }

  function drawQrBadge(ctx, mat, cx, topY, boxSize, borderColor, moduleColor, finderColor) {
    if (!mat || !mat.grid) return;
    const n = mat.size;
    const quiet = 4;
    const x0 = cx - boxSize / 2;
    const cell = boxSize / (n + quiet * 2);
    const modCol = moduleColor || "#0E3C2D";
    const findCol = finderColor || "#1E6049";
    ctx.save();
    ctx.fillStyle = "#FAF5EB";
    ctx.beginPath();
    ctx.roundRect(x0, topY, boxSize, boxSize, 22);
    ctx.fill();
    ctx.strokeStyle = borderColor || "#E8BE5A";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (!mat.grid[r * n + c]) continue;
        const isFinder = (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
        ctx.fillStyle = isFinder ? findCol : modCol;
        ctx.fillRect(Math.floor(x0 + (c + quiet) * cell), Math.floor(topY + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }
    ctx.restore();
  }

  async function shareOrDownloadBlob(blob, filename, mime, title, text) {
    if (navigator.share && navigator.canShare) {
      try {
        const file = new File([blob], filename, { type: mime });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
          return "shared";
        }
      } catch (err) {
        if (err && err.name === "AbortError") return "cancelled";
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    return "downloaded";
  }

  async function renderInviteCard(treeUrl, qrMatrix, theme, config, aspect, opts) {
    const o = opts || {};
    const isPortrait = aspect === "portrait" || aspect === "post";
    const isSquare = aspect === "square";
    const isLandscape = aspect === "landscape";
    const isStory = !isPortrait && !isSquare && !isLandscape;
    const dims = isLandscape
      ? [1920, 1080]
      : isSquare
        ? [1080, 1080]
        : isPortrait
          ? [1080, 1350]
          : [1080, 1920];
    const [w, h] = dims;
    const scale = o.resolution === "4k" ? 2 : 1;
    const includeQr = o.includeQr !== false;
    const canvas = document.createElement("canvas");
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = "#06080D";
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.3, 30, w * 0.5, h * 0.3, Math.max(w, h) * 0.48);
    g.addColorStop(0, theme.swatch + "30");
    g.addColorStop(1, "rgba(6,8,13,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(48, 48, w - 96, h - 96, 36);
    ctx.stroke();

    const handle = config.handle || "your_tree";
    if (isLandscape) {
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = theme.swatch;
      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillText(`@${handle.toUpperCase()} · CHRISTMAS 2026 · ${theme.label.toUpperCase()} TREE`, 110, 170);
      ctx.fillStyle = "#F6F2E9";
      ctx.font = '600 68px "Fredoka", "Nunito", sans-serif';
      ctx.fillText((config.displayName || `@${handle}`).slice(0, 28), 110, 260);
      ctx.font = '500 38px "Nunito", sans-serif';
      ctx.fillStyle = "#D6DCE8";
      const lines = wrapLines(ctx, config.prompt || "Send me an anonymous holiday letter", 980).slice(0, 3);
      lines.forEach((l, i) => ctx.fillText(l, 110, 380 + i * 56));
      ctx.fillStyle = "#F6F2E9";
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText(treeUrl.replace(/^https?:\/\//i, "").slice(0, 48), 110, 880);
      ctx.fillStyle = "#9EA6B8";
      ctx.font = '600 22px "Nunito", sans-serif';
      ctx.fillText("hoho.xo · Happy Holidays · Secret Letters", 110, 930);
      if (includeQr) drawQrBadge(ctx, qrMatrix, 1520, 320, 440, theme.swatch, theme.qrModule, theme.qrFinderDark);
      return canvas.toDataURL("image/png");
    }

    const headerY = isStory ? 210 : 108;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.swatch;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(`@${handle.toUpperCase()} · ${theme.label.toUpperCase()} TREE`, w / 2, headerY);

    ctx.fillStyle = "#F6F2E9";
    ctx.font = '600 44px "Fredoka", "Nunito", sans-serif';
    ctx.fillText((config.displayName || `@${handle}`).slice(0, 32), w / 2, headerY + 56);

    const cardTop = headerY + 112;
    const boxH = isStory ? 210 : 185;
    ctx.fillStyle = "#121621";
    ctx.beginPath();
    ctx.roundRect(108, cardTop, w - 216, boxH, 26);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#F6F2E9";
    ctx.font = '600 42px "Fredoka", "Nunito", sans-serif';
    const lines = wrapLines(ctx, config.prompt || "Send me an anonymous holiday letter", w - 290).slice(0, 3);
    const startY = cardTop + boxH / 2 - ((lines.length - 1) * 52) / 2;
    lines.forEach((l, i) => ctx.fillText(l, w / 2, startY + i * 52));

    const qrSize = isStory ? 440 : isSquare ? 310 : 380;
    if (includeQr) drawQrBadge(ctx, qrMatrix, w / 2, cardTop + boxH + 34, qrSize, theme.swatch, theme.qrModule, theme.qrFinderDark);

    const footerY = h - (isStory ? 260 : 120);
    ctx.fillStyle = theme.swatch;
    ctx.font = '700 25px "Nunito", sans-serif';
    ctx.fillText(`SCAN QR OR TAP LINK STICKER · @${handle.toUpperCase()}`, w / 2, footerY);
    ctx.fillStyle = "#F6F2E9";
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(treeUrl.replace(/^https?:\/\//i, "").slice(0, 46), w / 2, footerY + 46);
    ctx.fillStyle = "#B2B7C4";
    ctx.font = '600 20px "Nunito", sans-serif';
    ctx.fillText("hoho.xo · Happy Holidays · Secret Letters", w / 2, footerY + 86);

    return canvas.toDataURL("image/png");
  }

  function renderStandaloneQrPng(qrMatrix, handle, themeOrBorder) {
    const size = 960;
    const th = typeof themeOrBorder === "object" && themeOrBorder ? themeOrBorder : null;
    const borderCol = (th && th.swatch) || (typeof themeOrBorder === "string" ? themeOrBorder : "#E8BE5A");
    const modCol = (th && th.qrModule) || "#0E3C2D";
    const findCol = (th && th.qrFinderDark) || "#1E6049";
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#07080D";
    ctx.fillRect(0, 0, size, size);
    drawQrBadge(ctx, qrMatrix, size / 2, 90, 700, borderCol, modCol, findCol);
    ctx.textAlign = "center";
    ctx.fillStyle = "#F6F2E9";
    ctx.font = '600 30px "Fredoka", "Nunito", sans-serif';
    ctx.fillText(`@${(handle || "hoho").toLowerCase()} · hoho-xo.vercel.app`, size / 2, 860);
    return canvas.toDataURL("image/png");
  }

  async function renderLetterStoryCard(msg, treeUrl, qrMatrix, theme, config, replyText) {
    const w = 1080, h = 1920, scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = "#06080D";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(44, 44, w - 88, h - 88, 40);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.swatch;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText("HOHO.XO · SECRET HOLIDAY MAIL", w / 2, 162);

    const reply = String(replyText || "").trim().slice(0, 140);
    const pX = 96, pY = 260, pW = w - 192, pH = reply ? 740 : 940;
    ctx.fillStyle = "#FAF5EB";
    ctx.beginPath();
    ctx.roundRect(pX, pY, pW, pH, 28);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#181B24";
    ctx.font = '600 42px "Caveat", cursive';
    ctx.fillText(`Dear ${config.displayName || "Friend"},`, pX + 54, pY + 86);

    ctx.font = '500 42px "Nunito", sans-serif';
    ctx.textBaseline = "top";
    const bodyLines = wrapLines(ctx, msg.body || "", pW - 108);
    let cy = pY + 152;
    for (const l of bodyLines) {
      if (cy > pY + pH - 120) break;
      ctx.fillText(l, pX + 54, cy);
      cy += 58;
    }

    ctx.textBaseline = "middle";
    ctx.fillStyle = "#5B5347";
    ctx.font = '600 34px "Caveat", cursive';
    ctx.fillText(`Warmly, ${msg.senderName || "A Secret Holiday Friend"}`, pX + 54, pY + pH - 64);

    if (reply) {
      const rY = pY + pH + 24;
      ctx.fillStyle = "#121722";
      ctx.beginPath();
      ctx.roundRect(pX, rY, pW, 196, 24);
      ctx.fill();
      ctx.strokeStyle = theme.swatch;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = theme.swatch;
      ctx.font = '700 20px "Nunito", sans-serif';
      ctx.fillText(`${(config.displayName || "OWNER").toUpperCase()}'S REPLY`, w / 2, rY + 40);
      ctx.fillStyle = "#F6F2E9";
      ctx.font = '500 34px "Nunito", sans-serif';
      wrapLines(ctx, reply, pW - 96).slice(0, 3).forEach((l, i) => ctx.fillText(l, w / 2, rY + 90 + i * 42));
    }

    drawQrBadge(ctx, qrMatrix, 220, 1545, 190, theme.swatch, theme.qrModule, theme.qrFinderDark);
    ctx.textAlign = "left";
    ctx.fillStyle = theme.swatch;
    ctx.font = '700 28px "Fredoka", "Nunito", sans-serif';
    ctx.fillText("Send me an anonymous letter", 350, 1600);
    ctx.fillStyle = "#F6F2E9";
    ctx.font = '600 25px "JetBrains Mono", monospace';
    ctx.fillText(treeUrl.replace(/^https?:\/\//i, "").slice(0, 42), 350, 1648);

    return canvas.toDataURL("image/png");
  }

  async function renderPhoneWallpaperDataUrl(treeCanvas, theme, config) {
    const w = 1170, h = 2532;
    const th = theme || { swatch: "#E8BE5A", star: "#FFD86B" };
    const cfg = config || {};
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#07080D";
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.56, 40, w * 0.5, h * 0.56, 860);
    glow.addColorStop(0, (th.swatch || "#E8BE5A") + "28");
    glow.addColorStop(1, "rgba(7,8,13,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    if (treeCanvas && treeCanvas.width > 0 && treeCanvas.height > 0) {
      const srcAspect = treeCanvas.width / treeCanvas.height;
      const drawW = w * 1.15;
      const drawH = drawW / srcAspect;
      ctx.drawImage(treeCanvas, (w - drawW) / 2, h * 0.54 - drawH / 2, drawW, drawH);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(246, 242, 233, 0.72)";
    ctx.font = '500 28px "JetBrains Mono", monospace';
    ctx.fillText(`@${(cfg.handle || "hoho").toLowerCase()} · hoho.xo`, w / 2, h - 140);
    return canvas.toDataURL("image/png");
  }

  async function exportPhoneWallpaper(treeCanvas, theme, config) {
    const dataUrl = await renderPhoneWallpaperDataUrl(treeCanvas, theme, config);
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return shareOrDownloadBlob(
      blob,
      `hoho-xo-${(config && config.handle) || "tree"}-wallpaper-1170x2532.png`,
      "image/png",
      "Hoho.xo Phone Wallpaper"
    );
  }

  async function exportStoryLoopVideo(treeUrl, qrMatrix, theme, config, opts) {
    if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) {
      return { status: "unsupported" };
    }
    const signal = opts && opts.signal ? opts.signal : null;
    if (signal && signal.aborted) return { status: "cancelled" };
    const candidates = [
      { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm;codecs=vp9", ext: "webm" },
      { mime: "video/webm", ext: "webm" },
    ];
    const picked = candidates.find((c) => MediaRecorder.isTypeSupported(c.mime));
    if (!picked) return { status: "unsupported" };

    const audioWasPaused = window.HohoAudio && window.HohoAudio.pauseForExport
      ? window.HohoAudio.pauseForExport()
      : false;
    let renderedFrames = 0;

    try {
      const cardUrl = await renderInviteCard(treeUrl, qrMatrix, theme, config, "story");
      const cardImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = cardUrl;
      });

      const w = 1080, h = 1920, durationMs = 6600;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      const cloud = window.HohoTreeRenderer.buildCloud(qrMatrix, config.handle || "video");
      const ramp = theme.glyphRamp || "@#%O*+=:-.";

      const stream = canvas.captureStream(30);
      const chunks = [];
      const rec = new MediaRecorder(stream, { mimeType: picked.mime, videoBitsPerSecond: 10_000_000 });
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

      const done = new Promise((resolve) => {
        rec.onstop = async () => {
          if (signal && signal.aborted) {
            resolve({ status: "cancelled" });
            return;
          }
          if (renderedFrames < 1 || chunks.length === 0) {
            resolve({ status: "failed", reason: "No frames captured" });
            return;
          }
          const blob = new Blob(chunks, { type: picked.mime });
          const out = await shareOrDownloadBlob(
            blob,
            `hoho-xo-${config.handle || "tree"}-story-loop.${picked.ext}`,
            picked.mime,
            `Hoho.xo Tree Story (@${config.handle || "tree"})`,
            treeUrl
          );
          resolve({ status: out, ext: picked.ext, frames: renderedFrames });
        };
        rec.onerror = () => resolve({ status: "failed" });
      });

      rec.start();
      const t0 = performance.now();
      const step = (now) => {
        if (signal && signal.aborted) {
          if (rec.state === "recording") rec.stop();
          return;
        }
        renderedFrames += 1;
        const elapsed = now - t0;
        const t = elapsed / 1000;
        const grow = Math.min(1, t / 1.65);
        const qrMorph = t < 3.65 ? 0 : Math.min(1, (t - 3.65) / 1.05);
        const fadeCard = t < 4.4 ? 0 : t < 4.9 ? (t - 4.4) / 0.5 : t > 6.15 ? Math.max(0, (6.6 - t) / 0.45) : 1;

        if (fadeCard < 1) {
          ctx.fillStyle = "#06080D";
          ctx.fillRect(0, 0, w, h);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = theme.swatch;
          ctx.font = '700 24px "JetBrains Mono", monospace';
          ctx.fillText(`@${(config.handle || "tree").toUpperCase()} · HOHO.XO`, w / 2, 224);

          const cosA = Math.cos(t * 0.72), sinA = Math.sin(t * 0.72);
          ctx.font = '600 20px "JetBrains Mono", monospace';
          for (let i = 0; i < cloud.length; i += 2) {
            const p = cloud[i];
            const hn = p.y / window.HohoTreeRenderer.TREE_HEIGHT;
            if (hn > grow) continue;
            const rx = p.x * cosA - p.z * sinA;
            const tx = w * 0.5 + (rx / window.HohoTreeRenderer.TREE_BASE_RADIUS) * 350;
            const ty = 1320 - hn * 840;
            const qx = w * 0.5 + p.qrX * 240;
            const qy = 820 + p.qrZ * 240;
            const m = Math.max(0, Math.min(1, qrMorph * 1.3 - p.qrR * 0.3));
            ctx.fillStyle = m > 0.72 ? theme.qrDark : p.kind === "light" ? theme.lights[p.lightIdx % 4] : theme.foliage[p.shade];
            ctx.fillText(p.kind === "light" ? "✦" : ramp[p.glyphIdx % ramp.length] || "*", tx + (qx - tx) * m, ty + (qy - ty) * m);
          }
        }
        if (fadeCard > 0) {
          ctx.save();
          ctx.globalAlpha = fadeCard;
          ctx.drawImage(cardImg, 0, 0, w, h);
          ctx.restore();
        }
        if (elapsed < durationMs) requestAnimationFrame(step);
        else if (rec.state === "recording") rec.stop();
      };
      requestAnimationFrame(step);
      return await done;
    } finally {
      if (audioWasPaused && window.HohoAudio && window.HohoAudio.resumeAfterExport) {
        window.HohoAudio.resumeAfterExport();
      }
    }
  }

  function downloadDataUrl(url, filename) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "hoho-export.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function renderInvitePng(format, opts) {
    const o = opts || {};
    if (format === "wallpaper") {
      return renderPhoneWallpaperDataUrl(o.treeCanvas, o.theme, o.config || {});
    }
    return renderInviteCard(o.shareUrl || "", o.qrMatrix, o.theme, o.config || {}, format || "story", {
      resolution: o.resolution || "hd",
      includeQr: o.includeQr !== false,
    });
  }

  async function renderLetterStoryPng(msg, config, theme, qrMatrix, shareUrl) {
    const th = theme || { swatch: "#E8BE5A", qrDark: "#74E39A", qrFinder: "#E8BE5A" };
    return renderLetterStoryCard(msg, shareUrl || window.location.href, qrMatrix, th, config || {}, "");
  }

  async function recordTreeLoopVideo(treeCanvas, onQr, onTree) {
    if (typeof MediaRecorder === "undefined" || !treeCanvas || !treeCanvas.captureStream) {
      throw new Error("Video recording is not supported in this browser.");
    }
    const stream = treeCanvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    const done = new Promise((resolve) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: mime }));
    });
    rec.start();
    setTimeout(() => { if (onQr) onQr(); }, 2400);
    setTimeout(() => { if (onTree) onTree(); }, 5400);
    setTimeout(() => { if (rec.state === "recording") rec.stop(); }, 6600);
    return done;
  }

  window.HohoShare = {
    renderInviteCard,
    renderLetterStoryCard,
    exportPhoneWallpaper,
    exportStoryLoopVideo,
    shareOrDownloadBlob,
    renderInvitePng,
    renderLetterStoryPng,
    renderStandaloneQrPng,
    downloadDataUrl,
    recordTreeLoopVideo,
  };
})();
