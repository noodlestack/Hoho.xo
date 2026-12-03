import {
  createQrMatrix,
  generateQrTreeCloud,
  ORNAMENT_COLORS,
  ORNAMENT_TYPES,
  TREE_BASE_RADIUS,
  TREE_HEIGHT,
  type TreeTheme,
} from "@/features/tree/engine";
import { loadCanvasFont } from "@/lib/canvas-font";
import type { TreeMessage } from "@/lib/messages";
import { drawOrnamentSilhouette } from "@/lib/ornament-sprites";
import { createExportHolidayAudioTrack } from "@/lib/sound";
import type { TreeConfig } from "@/lib/tree-config";
import {
  drawAirmailStripeBar,
  drawRoundedRect,
  shareOrDownloadBlob,
  STORY_VIBE_PALETTES,
  type InviteTemplateId,
} from "./share-primitives";
import {
  renderInviteStoryCardDataUrl,
  renderStoryCardDataUrl,
  type StoryCardOptions,
} from "./story-cards";

function selectBestRecorderFormat(includeAudio: boolean): {
  mimeType: string;
  ext: "mp4" | "webm";
} | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates: Array<{ mimeType: string; ext: "mp4" | "webm" }> =
    includeAudio
      ? [
          { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
          { mimeType: "video/mp4", ext: "mp4" },
          { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
          { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
          { mimeType: "video/webm", ext: "webm" },
        ]
      : [
          { mimeType: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
          { mimeType: "video/mp4", ext: "mp4" },
          { mimeType: "video/webm;codecs=vp9", ext: "webm" },
          { mimeType: "video/webm", ext: "webm" },
        ];

  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return null;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const s = 1.70158;
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
}

/**
 * Records a 6.6-second (6–8s) looping 9:16 Story video (`1080×1920`, 30fps):
 *  - 0.0s – 1.7s: 3D ASCII conifer grows organically from trunk to star topper
 *  - 1.7s – 3.7s: Tree rotates gently as fairy lights twinkle & snow drifts
 *  - 3.7s – 4.8s: Radial-wave morph sweeps every ASCII glyph into the QR card
 *  - 4.8s – 6.2s: Scannable QR invite card holds steady for screenshots/scanning
 *  - 6.2s – 6.6s: Seamless cross-dissolve back into the loop start frame
 *
 * Delivers via Web Share API (`navigator.share({ files })`) on mobile, falling
 * back to direct `.mp4`/`.webm` download on desktop.
 */
export async function exportInviteReelClip(
  treeUrl: string,
  theme: TreeTheme,
  config: Pick<TreeConfig, "handle" | "displayName" | "prompt" | "shape">,
  template: InviteTemplateId = "qr-forward",
  durationMs = 6600,
): Promise<{
  status: "shared" | "downloaded" | "unsupported" | "failed";
  ext?: string;
}> {
  if (
    typeof document === "undefined" ||
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    return { status: "unsupported" };
  }

  const holidayAudio = createExportHolidayAudioTrack(durationMs);
  const chosen =
    selectBestRecorderFormat(Boolean(holidayAudio)) ??
    selectBestRecorderFormat(false);
  if (!chosen) {
    holidayAudio?.cleanup();
    return { status: "unsupported" };
  }

  try {
    const [bgDataUrl, monoFont, sansFont, displayFont] = await Promise.all([
      renderInviteStoryCardDataUrl(
        treeUrl,
        theme,
        config,
        template,
        "story",
        2,
      ),
      loadCanvasFont(600, 24, "--font-mono", "monospace"),
      loadCanvasFont(700, 28, "--font-sans", "system-ui, sans-serif"),
      loadCanvasFont(400, 52, "--font-display", "Georgia, serif"),
    ]);

    const bgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = bgDataUrl;
    });

    const qrMatrix = createQrMatrix(treeUrl);
    const cloud = qrMatrix.ok
      ? generateQrTreeCloud(qrMatrix, config.handle || "story", {
          dense: false,
          shape: config.shape ?? "classic",
        })
      : [];

    const width = 1080;
    const height = 1920;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      holidayAudio?.cleanup();
      return { status: "failed" };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const flakes = Array.from({ length: 72 }, (_, idx) => ({
      x: ((idx * 137) % 1000) / 1000,
      y: ((idx * 293) % 1000) / 1000,
      speed: 0.11 + (idx % 6) * 0.03,
      size: 2.2 + (idx % 4) * 1.3,
      phase: idx * 0.7,
    }));

    const stream = canvas.captureStream(30);
    if (
      holidayAudio &&
      (chosen.mimeType.includes("opus") || chosen.ext === "mp4")
    ) {
      try {
        stream.addTrack(holidayAudio.audioTrack);
      } catch {
        // Proceed cleanly with video-only if mixed track is unsupported
      }
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: chosen.mimeType,
      videoBitsPerSecond: 12_000_000,
    });
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const done = new Promise<{
      status: "shared" | "downloaded" | "failed";
      ext?: string;
    }>((resolve) => {
      recorder.onstop = () => {
        holidayAudio?.cleanup();
        void (async () => {
          try {
            const blob = new Blob(chunks, { type: chosen.mimeType });
            const filename = `hoho-xo-${config.handle || "tree"}-story-loop.${chosen.ext}`;
            const outcome = await shareOrDownloadBlob(
              blob,
              filename,
              chosen.mimeType,
              `Send an anonymous holiday letter to @${config.handle || "tree"}`,
              treeUrl,
            );
            resolve({
              status: outcome === "failed" ? "failed" : outcome,
              ext: chosen.ext,
            });
          } catch {
            resolve({ status: "failed" });
          }
        })();
      };
      recorder.onerror = () => {
        holidayAudio?.cleanup();
        resolve({ status: "failed" });
      };
    });

    const ramp = theme.glyphRamp || "@#%O*+=:-.";
    const cleanHandle = config.handle || "your_tree";

    recorder.start();
    const start = performance.now();

    const drawTreeStage = (
      tSec: number,
      growProgress: number,
      qrMorph: number,
    ) => {
      ctx.fillStyle = "#06080D";
      ctx.fillRect(0, 0, width, height);

      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        30,
        width * 0.5,
        height * 0.5,
        780,
      );
      glow.addColorStop(0, `${theme.swatch}2E`);
      glow.addColorStop(1, "rgba(6, 8, 13, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Editorial Story header (clear of IG top 14%)
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = theme.swatch;
      ctx.font = `700 24px ${monoFont}`;
      ctx.fillText(`@${cleanHandle.toUpperCase()} · HOHO.XO`, width / 2, 224);

      ctx.fillStyle = "#F6F2E9";
      ctx.font = `400 48px ${displayFont}`;
      ctx.fillText(
        (config.prompt || "Leave an anonymous letter on my tree").slice(0, 44),
        width / 2,
        290,
      );

      const angleY = tSec * 0.72;
      const cosA = Math.cos(angleY);
      const sinA = Math.sin(angleY);
      const centerX = width * 0.5;
      const baseY = 1320;
      const treePxH = 840;
      const treePxR = 360;
      const qrCenterY = 820;
      const qrHalfPx = 240;

      ctx.font = `600 20px ${monoFont}`;

      for (let i = 0; i < cloud.length; i += 2) {
        const pt = cloud[i];
        if (pt.kind === "ground") continue;
        const hNorm = pt.y / TREE_HEIGHT;
        if (hNorm > growProgress) continue;

        const rx = pt.x * cosA - pt.z * sinA;
        const tx = centerX + (rx / TREE_BASE_RADIUS) * treePxR;
        const ty = baseY - hNorm * treePxH;

        const qx = centerX + pt.qrX * qrHalfPx;
        const qy = qrCenterY + pt.qrZ * qrHalfPx;

        // Radial ripple morph from 3D tree point -> 2D QR module coordinate!
        const localMorph = easeInOutCubic(qrMorph * 1.35 - pt.qrRadius * 0.35);
        const px = tx + (qx - tx) * localMorph;
        const py = ty + (qy - ty) * localMorph;

        const twinkle =
          pt.isLight || pt.isTwinkle
            ? 0.55 + 0.45 * Math.sin(tSec * 5.2 + pt.twinklePhase)
            : 0.86;

        ctx.globalAlpha = twinkle;
        ctx.fillStyle =
          localMorph > 0.75
            ? theme.qrDark
            : pt.isLight
              ? theme.lights[pt.lightIdx % theme.lights.length]
              : pt.kind === "trunk"
                ? theme.trunk
                : pt.kind === "garland"
                  ? theme.garland
                  : theme.foliage[Math.min(3, pt.shade)];
        const glyph = pt.isLight
          ? "✦"
          : (ramp[pt.glyphIdx % ramp.length] ?? "*");
        ctx.fillText(glyph, px, py);
      }
      ctx.globalAlpha = 1;

      if (growProgress > 0.92 && qrMorph < 0.55) {
        const starAlpha =
          Math.min(1, (growProgress - 0.92) / 0.08) * (1 - qrMorph / 0.55);
        ctx.save();
        ctx.globalAlpha = starAlpha;
        ctx.fillStyle = theme.star;
        ctx.font = `700 62px ${monoFont}`;
        ctx.fillText("✦", centerX, baseY - treePxH - 24);
        ctx.restore();
      }

      ctx.fillStyle = "#B2B7C4";
      ctx.font = `600 24px ${sansFont}`;
      ctx.fillText(
        "Watch the tree morph into my QR · Tap link sticker",
        width / 2,
        1660,
      );
    };

    const drawStep = (now: number) => {
      const elapsed = now - start;
      const tSec = elapsed / 1000;
      const totalSec = durationMs / 1000;

      const growProgress = easeOutCubic(Math.min(1, tSec / 1.65));
      const qrMorph = tSec < 3.65 ? 0 : Math.min(1, (tSec - 3.65) / 1.05);
      const cardCrossfade =
        tSec < 4.35
          ? 0
          : tSec < 4.85
            ? easeInOutCubic((tSec - 4.35) / 0.5)
            : tSec > totalSec - 0.45
              ? Math.max(0, (totalSec - tSec) / 0.45)
              : 1;

      if (cardCrossfade < 1) {
        const loopSeedProgress = tSec > totalSec - 0.45 ? 0.12 : growProgress;
        const loopQrMorph = tSec > totalSec - 0.45 ? 0 : qrMorph;
        drawTreeStage(tSec, loopSeedProgress, loopQrMorph);
      }

      if (cardCrossfade > 0) {
        ctx.save();
        ctx.globalAlpha = cardCrossfade;
        ctx.drawImage(bgImg, 0, 0, width, height);
        ctx.restore();
      }

      // Continuous drifting snow across the entire 6.6s loop
      ctx.save();
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        const y = ((f.y + tSec * f.speed) % 1) * height;
        const x =
          (((f.x + Math.sin(tSec * 1.9 + f.phase) * 0.018) % 1) + 1) % 1;
        const twinkle =
          0.32 + 0.5 * (0.5 + 0.5 * Math.sin(tSec * 3.4 + f.phase));
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = i % 7 === 0 ? theme.swatch : theme.snowColor;
        ctx.beginPath();
        ctx.arc(x * width, y, f.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (elapsed < durationMs) {
        window.requestAnimationFrame(drawStep);
      } else if (recorder.state === "recording") {
        recorder.stop();
      }
    };

    window.requestAnimationFrame(drawStep);
    return await done;
  } catch {
    holidayAudio?.cleanup();
    return { status: "failed" };
  }
}

/**
 * Exports a 1080×1920 video recording the complete
 * Decoration → Sealed Holiday Mail → Envelope Opening → Unfolding Letter reveal.
 */
export async function exportLetterVideoClip(
  message: TreeMessage,
  treeUrl: string,
  options: StoryCardOptions = {},
  durationMs = 6200,
): Promise<{
  status: "shared" | "downloaded" | "unsupported" | "failed";
  ext?: string;
}> {
  if (
    typeof document === "undefined" ||
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    return { status: "unsupported" };
  }

  const holidayAudio = createExportHolidayAudioTrack(durationMs);
  const chosen =
    selectBestRecorderFormat(Boolean(holidayAudio)) ??
    selectBestRecorderFormat(false);
  if (!chosen) {
    holidayAudio?.cleanup();
    return { status: "unsupported" };
  }

  try {
    const [finalLetterDataUrl, sansFont, handFont] = await Promise.all([
      renderStoryCardDataUrl(message, treeUrl, { ...options, supersample: 2 }),
      loadCanvasFont(700, 34, "--font-sans", "system-ui, sans-serif"),
      loadCanvasFont(600, 44, "--font-handwriting", "Georgia, cursive"),
    ]);

    const finalLetterImg = await new Promise<HTMLImageElement>(
      (resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Letter render load failed"));
        img.src = finalLetterDataUrl;
      },
    );

    const width = 1080;
    const height = 1920;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      holidayAudio?.cleanup();
      return { status: "failed" };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const vibe = STORY_VIBE_PALETTES[options.vibe ?? "night"];
    const ornament = ORNAMENT_TYPES[message.ornamentType] ?? ORNAMENT_TYPES[0];
    const ornamentColor =
      ORNAMENT_COLORS[message.colorIdx % ORNAMENT_COLORS.length] ?? vibe.accent;
    const recipientName = options.displayName?.trim() || "My Holiday Tree";

    const flakes = Array.from({ length: 60 }, (_, idx) => ({
      x: ((idx * 173) % 1000) / 1000,
      y: ((idx * 311) % 1000) / 1000,
      speed: 0.1 + (idx % 5) * 0.03,
      size: 2.2 + (idx % 4) * 1.2,
      phase: idx * 0.85,
    }));

    const stream = canvas.captureStream(30);
    if (
      holidayAudio &&
      (chosen.mimeType.includes("opus") || chosen.ext === "mp4")
    ) {
      try {
        stream.addTrack(holidayAudio.audioTrack);
      } catch {
        // Ignore if mixed track unsupported
      }
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: chosen.mimeType,
      videoBitsPerSecond: 12_000_000,
    });
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const done = new Promise<{
      status: "shared" | "downloaded" | "failed";
      ext?: string;
    }>((resolve) => {
      recorder.onstop = () => {
        holidayAudio?.cleanup();
        void (async () => {
          try {
            const blob = new Blob(chunks, { type: chosen.mimeType });
            const filename = `hoho-xo-letter-${message.seq}-story.${chosen.ext}`;
            const outcome = await shareOrDownloadBlob(
              blob,
              filename,
              chosen.mimeType,
              `Holiday Letter #${message.seq} on Hoho.xo`,
              treeUrl,
            );
            resolve({
              status: outcome === "failed" ? "failed" : outcome,
              ext: chosen.ext,
            });
          } catch {
            resolve({ status: "failed" });
          }
        })();
      };
      recorder.onerror = () => {
        holidayAudio?.cleanup();
        resolve({ status: "failed" });
      };
    });

    recorder.start();
    const start = performance.now();

    const drawStep = (now: number) => {
      const elapsed = now - start;
      const tSec = elapsed / 1000;

      ctx.fillStyle = vibe.bg;
      ctx.fillRect(0, 0, width, height);
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        40,
        width * 0.5,
        height * 0.45,
        820,
      );
      glow.addColorStop(0, vibe.glow);
      glow.addColorStop(1, "rgba(11, 13, 18, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      if (tSec < 3.4) {
        const cx = width / 2;
        const cy = height * 0.48;

        if (tSec < 1.25) {
          const p = easeOutBack(Math.min(1, tSec / 0.75));
          const morphOut = tSec > 0.95 ? 1 - (tSec - 0.95) / 0.3 : 1;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(p * morphOut, p * morphOut);

          ctx.fillStyle = `${ornamentColor}24`;
          ctx.beginPath();
          ctx.arc(0, 0, 170, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = ornamentColor;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 128, 0, Math.PI * 2);
          ctx.stroke();

          drawOrnamentSilhouette(ctx, message.ornamentType, 72, ornamentColor);
          ctx.restore();

          ctx.textAlign = "center";
          ctx.fillStyle = vibe.accent;
          ctx.font = `700 32px ${sansFont}`;
          ctx.globalAlpha = morphOut;
          ctx.fillText(
            `${ornament.name} Ornament · Note #${message.seq}`,
            cx,
            cy + 230,
          );
          ctx.globalAlpha = 1;
        }

        if (tSec >= 0.95) {
          const envIn = easeOutCubic(Math.min(1, (tSec - 0.95) / 0.45));
          const flapOpen = tSec > 2.0 ? easeOutCubic((tSec - 2.0) / 0.65) : 0;
          const fadeOut = tSec > 2.9 ? Math.max(0, 1 - (tSec - 2.9) / 0.5) : 1;

          const envW = 760;
          const envH = 500;
          const envX = cx - envW / 2;
          const envY = cy - envH / 2 + 40;

          ctx.save();
          ctx.globalAlpha = envIn * fadeOut;
          ctx.translate(cx, envY + envH / 2);
          const s = 0.84 + 0.16 * envIn;
          ctx.scale(s, s);
          ctx.translate(-cx, -(envY + envH / 2));

          if (flapOpen > 0.05) {
            const rise = flapOpen * 210;
            ctx.fillStyle = "#FAF5EB";
            drawRoundedRect(
              ctx,
              envX + 44,
              envY + 24 - rise,
              envW - 88,
              envH - 40,
              20,
            );
            ctx.fill();
            ctx.fillStyle = "#1C202B";
            ctx.font = `600 40px ${handFont}`;
            ctx.textAlign = "left";
            ctx.fillText(
              `Dear ${recipientName},`,
              envX + 86,
              envY + 104 - rise,
            );
          }

          ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
          ctx.shadowBlur = 40;
          ctx.shadowOffsetY = 20;
          ctx.fillStyle = "#F4ECE0";
          drawRoundedRect(ctx, envX, envY, envW, envH, 26);
          ctx.fill();
          ctx.shadowColor = "transparent";

          drawAirmailStripeBar(ctx, envX + 24, envY + envH - 28, envW - 48, 10);

          ctx.strokeStyle = "rgba(28, 32, 43, 0.14)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(envX, envY + envH);
          ctx.lineTo(cx, envY + envH * 0.44);
          ctx.lineTo(envX + envW, envY + envH);
          ctx.stroke();

          const flapTipY = envY + (1 - flapOpen * 1.85) * (envH * 0.54);
          ctx.fillStyle = flapOpen > 0.55 ? "#E8DEC9" : "#EFE5D4";
          ctx.beginPath();
          ctx.moveTo(envX + 4, envY + 6);
          ctx.lineTo(cx, flapTipY);
          ctx.lineTo(envX + envW - 4, envY + 6);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(28, 32, 43, 0.16)";
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.fillStyle = "#202532";
          ctx.font = `600 42px ${handFont}`;
          ctx.fillText(`For ${recipientName}`, cx, envY + envH - 96);

          if (flapOpen < 0.45) {
            const sealScale = 1 - flapOpen * 2;
            ctx.save();
            ctx.translate(cx, envY + envH * 0.52);
            ctx.scale(sealScale, sealScale);
            ctx.fillStyle = vibe.seal;
            ctx.beginPath();
            ctx.arc(0, 0, 48, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#F5C451";
            ctx.lineWidth = 3;
            ctx.stroke();
            drawOrnamentSilhouette(ctx, message.ornamentType, 22, "#FAF5EB");
            ctx.restore();
          }

          ctx.restore();
        }
      }

      if (tSec >= 2.85) {
        const letterReveal = easeOutCubic(Math.min(1, (tSec - 2.85) / 0.55));
        ctx.save();
        ctx.globalAlpha = letterReveal;
        const offsetY = (1 - letterReveal) * 70;
        ctx.drawImage(finalLetterImg, 0, offsetY, width, height);
        ctx.restore();
      }

      ctx.save();
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        const y = ((f.y + tSec * f.speed) % 1) * height;
        const x =
          (((f.x + Math.sin(tSec * 1.8 + f.phase) * 0.016) % 1) + 1) % 1;
        ctx.globalAlpha =
          0.3 + 0.45 * (0.5 + 0.5 * Math.sin(tSec * 3 + f.phase));
        ctx.fillStyle = i % 6 === 0 ? vibe.accent : "#FAF6EE";
        ctx.beginPath();
        ctx.arc(x * width, y, f.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (elapsed < durationMs) {
        window.requestAnimationFrame(drawStep);
      } else if (recorder.state === "recording") {
        recorder.stop();
      }
    };

    window.requestAnimationFrame(drawStep);
    return await done;
  } catch {
    holidayAudio?.cleanup();
    return { status: "failed" };
  }
}
