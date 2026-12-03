import QRCode from "qrcode";
import { loadCanvasFont } from "@/lib/canvas-font";
import type { TreeTheme } from "@/lib/tree-themes";

export type StoryVibe = "night" | "pine" | "ember" | "blush";

export type InviteTemplateId =
  | "qr-forward"
  | "big-prompt"
  | "minimal"
  | "polaroid"
  | "receipt"
  | "sticker-note";

export type StoryAspectId = "story" | "portrait" | "square";

export const STORY_ASPECT_FORMATS: ReadonlyArray<{
  id: StoryAspectId;
  label: string;
  width: number;
  height: number;
  exportWidth: number;
  exportHeight: number;
}> = [
  {
    id: "story",
    label: "9:16 Story (4K)",
    width: 1080,
    height: 1920,
    exportWidth: 2160,
    exportHeight: 3840,
  },
  {
    id: "portrait",
    label: "4:5 Post (UHD)",
    width: 1080,
    height: 1350,
    exportWidth: 2160,
    exportHeight: 2700,
  },
  {
    id: "square",
    label: "1:1 Square (UHD)",
    width: 1080,
    height: 1080,
    exportWidth: 2160,
    exportHeight: 2160,
  },
];

export const INVITE_TEMPLATES: ReadonlyArray<{
  id: InviteTemplateId;
  label: string;
  caption: string;
}> = [
  { id: "qr-forward", label: "QR Forward", caption: "Scannable QR + prompt" },
  { id: "big-prompt", label: "Big Prompt", caption: "Editorial headline" },
  { id: "minimal", label: "Minimal", caption: "Quiet luxury card" },
  { id: "polaroid", label: "Polaroid", caption: "Instant holiday snapshot" },
  { id: "receipt", label: "Post Slip", caption: "North Pole dispatch" },
  { id: "sticker-note", label: "Stationery", caption: "Handwritten note" },
];

export const STORY_REPLY_MAX_LENGTH = 140;

export const STORY_VIBE_PALETTES: Record<
  StoryVibe,
  { bg: string; glow: string; accent: string; seal: string; ascii: string }
> = {
  night: {
    bg: "#0B0E17",
    glow: "rgba(245, 196, 81, 0.22)",
    accent: "#F5C451",
    seal: "#B83238",
    ascii: "#5BD18B",
  },
  pine: {
    bg: "#091712",
    glow: "rgba(91, 209, 139, 0.26)",
    accent: "#5BD18B",
    seal: "#B83238",
    ascii: "#7EF0B4",
  },
  ember: {
    bg: "#170D0C",
    glow: "rgba(255, 159, 67, 0.25)",
    accent: "#FF9F43",
    seal: "#9E2A2B",
    ascii: "#FFB86B",
  },
  blush: {
    bg: "#160D15",
    glow: "rgba(255, 143, 177, 0.25)",
    accent: "#FF8FB1",
    seal: "#A63A64",
    ascii: "#FFACD0",
  },
};

export function clampStoryReply(reply?: string): string {
  return (reply ?? "").trim().slice(0, STORY_REPLY_MAX_LENGTH);
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number],
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

export function wrapParagraphs(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export function drawHighContrastQrBadge(
  ctx: CanvasRenderingContext2D,
  url: string,
  centerX: number,
  topY: number,
  boxSize: number,
  borderColor: string,
): void {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const quiet = 4;
  const qrX = centerX - boxSize / 2;
  const cell = boxSize / (n + quiet * 2);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#FAF6EE";
  drawRoundedRect(ctx, qrX, topY, boxSize, boxSize, 20);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!modules.data[r * n + c]) continue;
      ctx.fillStyle = isFinder(r, c) ? "#0B1320" : "#111827";
      const x = Math.floor(qrX + (c + quiet) * cell);
      const y = Math.floor(topY + (r + quiet) * cell);
      const w = Math.ceil(qrX + (c + quiet + 1) * cell) - x;
      const h = Math.ceil(topY + (r + quiet + 1) * cell) - y;
      ctx.fillRect(x, y, w, h);
    }
  }
  ctx.restore();
}

export function drawAirmailStripeBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 4);
  ctx.clip();
  const stripeW = 24;
  const colors = ["#C53B41", "#FAF5EB", "#2A6D50", "#FAF5EB"];
  for (let i = -2; i < Math.ceil(w / stripeW) + 2; i += 1) {
    ctx.fillStyle =
      colors[((i % colors.length) + colors.length) % colors.length];
    ctx.beginPath();
    ctx.moveTo(x + i * stripeW, y + h);
    ctx.lineTo(x + i * stripeW + 10, y);
    ctx.lineTo(x + (i + 1) * stripeW + 10, y);
    ctx.lineTo(x + (i + 1) * stripeW, y + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  mimeType: string,
  title: string,
  text?: string,
): Promise<"shared" | "downloaded" | "failed"> {
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    try {
      const file = new File([blob], filename, { type: mimeType });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
          ...(text ? { text } : {}),
        });
        return "shared";
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "failed";
      }
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    return "downloaded";
  } catch {
    return "failed";
  }
}

export async function shareOrDownloadPngDataUrl(
  dataUrl: string,
  filename: string,
  title: string,
  text?: string,
): Promise<"shared" | "downloaded" | "failed"> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return await shareOrDownloadBlob(blob, filename, "image/png", title, text);
  } catch {
    try {
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = filename;
      link.click();
      return "downloaded";
    } catch {
      return "failed";
    }
  }
}

export async function renderThemedQrDataUrl(
  value: string,
  theme: TreeTheme,
  sizePx = 2400,
  handle = "noodlestack",
): Promise<string> {
  const [sansFont, monoFont] = await Promise.all([
    loadCanvasFont(700, 48, "--font-sans", "system-ui, sans-serif"),
    loadCanvasFont(600, 40, "--font-mono", "monospace"),
  ]);

  const { modules } = QRCode.create(value, { errorCorrectionLevel: "H" });
  const n = modules.size;
  const quiet = 4;
  const total = n + quiet * 2;
  const footerPx = Math.round(sizePx * 0.18);
  const totalH = sizePx + footerPx;

  const canvas = document.createElement("canvas");
  canvas.width = sizePx;
  canvas.height = totalH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = "#FAF6EE";
  ctx.fillRect(0, 0, sizePx, sizePx);

  ctx.fillStyle = "#0F141F";
  ctx.fillRect(0, sizePx, sizePx, footerPx);

  const borderW = Math.max(8, Math.round(sizePx * 0.008));
  ctx.strokeStyle = theme.swatch;
  ctx.lineWidth = borderW;
  ctx.strokeRect(borderW / 2, borderW / 2, sizePx - borderW, totalH - borderW);

  const cell = sizePx / total;
  const isFinderCell = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!modules.data[r * n + c]) continue;
      ctx.fillStyle = isFinderCell(r, c) ? "#0B1320" : "#111827";
      const x = Math.floor((c + quiet) * cell);
      const y = Math.floor((r + quiet) * cell);
      const w = Math.ceil((c + quiet + 1) * cell) - x;
      const h = Math.ceil((r + quiet + 1) * cell) - y;
      ctx.fillRect(x, y, w, h);
    }
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.swatch;
  ctx.font = `700 ${Math.round(sizePx * 0.036)}px ${sansFont}`;
  ctx.fillText(
    `Send a Holiday Letter to @${handle}`.slice(0, 40),
    sizePx / 2,
    sizePx + footerPx * 0.36,
  );

  const cleanDisplayUrl = value.replace(/^https?:\/\//i, "").slice(0, 52);
  ctx.fillStyle = "#D6D1C7";
  ctx.font = `600 ${Math.round(sizePx * 0.024)}px ${monoFont}`;
  ctx.fillText(cleanDisplayUrl, sizePx / 2, sizePx + footerPx * 0.72);

  return canvas.toDataURL("image/png");
}

export async function downloadThemedQrPng(
  value: string,
  theme: TreeTheme,
  handle = "noodlestack",
): Promise<boolean> {
  try {
    const dataUrl = await renderThemedQrDataUrl(value, theme, 2400, handle);
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `hoho-xo-${handle}-${theme.id}-qr-uhd.png`;
    link.click();
    return true;
  } catch {
    return false;
  }
}
