import {
  createQrMatrix,
  generateQrTreeCloud,
  ORNAMENT_COLORS,
  TREE_BASE_RADIUS,
  TREE_HEIGHT,
  type TreeTheme,
} from "@/features/tree/engine";
import { loadCanvasFont } from "@/lib/canvas-font";
import type { TreeMessage } from "@/lib/messages";
import { drawOrnamentSilhouette } from "@/lib/ornament-sprites";
import type { TreeConfig } from "@/lib/tree-config";
import { shareOrDownloadPngDataUrl } from "./share-primitives";

/**
 * Renders a clean, zero-chrome 1170×2532 (iPhone Super Retina lock-screen)
 * ASCII conifer wallpaper with lock-screen clock headroom in the top 24%
 * and the owner's active theme, star topper, fairy lights, and hung ornaments.
 */
export async function renderPhoneWallpaperDataUrl(
  theme: TreeTheme,
  config?: Pick<TreeConfig, "handle" | "shape" | "supporter" | "showSnow">,
  ornaments: ReadonlyArray<
    Pick<TreeMessage, "id" | "ornamentType" | "colorIdx">
  > = [],
  treeUrl = "https://hoho-xo.vercel.app",
): Promise<string> {
  const monoFont = await loadCanvasFont(600, 26, "--font-mono", "monospace");

  const width = 1170;
  const height = 2532;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Deep midnight pine backdrop with subtle aurora glow
  ctx.fillStyle = "#06080D";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.58,
    40,
    width * 0.5,
    height * 0.58,
    920,
  );
  glow.addColorStop(0, `${theme.swatch}28`);
  glow.addColorStop(0.55, `${theme.foliage[1]}18`);
  glow.addColorStop(1, "rgba(6, 8, 13, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle starfield & drifting snow (leaving top 24% lock-screen clock zone calm)
  const snowCount = config?.showSnow === false ? 24 : 108;
  for (let i = 0; i < snowCount; i += 1) {
    const sx = ((i * 197 + 41) % 1000) / 1000;
    const sy = ((i * 353 + 89) % 1000) / 1000;
    const r = 1.2 + (i % 4) * 0.9;
    ctx.globalAlpha = sy < 0.24 ? 0.16 : 0.25 + (i % 5) * 0.1;
    ctx.fillStyle = i % 9 === 0 ? theme.star : theme.snowColor;
    ctx.beginPath();
    ctx.arc(sx * width, sy * height, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const qrMatrix = createQrMatrix(treeUrl);
  const cloud = qrMatrix.ok
    ? generateQrTreeCloud(qrMatrix, config?.handle || "wallpaper", {
        dense: false,
        shape: config?.shape ?? "classic",
      })
    : [];

  const angleY = 0.42;
  const cosA = Math.cos(angleY);
  const sinA = Math.sin(angleY);
  const projected = cloud
    .map((pt) => {
      const rx = pt.x * cosA - pt.z * sinA;
      const rz = pt.x * sinA + pt.z * cosA;
      return { pt, rx, rz };
    })
    .sort((a, b) => a.rz - b.rz);

  const centerX = width * 0.5;
  const baseY = height * 0.84;
  const treePxH = height * 0.52;
  const treePxR = width * 0.36;

  // Golden star topper bloom
  const starY = baseY - treePxH - 22;
  const starGlow = ctx.createRadialGradient(
    centerX,
    starY,
    6,
    centerX,
    starY,
    config?.supporter ? 165 : 125,
  );
  starGlow.addColorStop(0, `${theme.star}88`);
  starGlow.addColorStop(1, "rgba(6, 8, 13, 0)");
  ctx.fillStyle = starGlow;
  ctx.fillRect(centerX - 180, starY - 180, 360, 360);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 20px ${monoFont}`;
  const ramp = theme.glyphRamp || "@#%O*+=:-.";

  for (let i = 0; i < projected.length; i += 2) {
    const { pt, rx, rz } = projected[i];
    if (pt.kind === "ground") continue;
    const px = centerX + (rx / TREE_BASE_RADIUS) * treePxR;
    const py = baseY - (pt.y / TREE_HEIGHT) * treePxH;
    const depthFactor = Math.max(
      0.35,
      Math.min(1, 0.65 + (rz / TREE_BASE_RADIUS) * 0.35),
    );

    let color = theme.foliage[Math.min(3, pt.shade)];
    let glyph = ramp[pt.glyphIdx % ramp.length] ?? "*";
    if (pt.kind === "trunk") {
      color = theme.trunk;
      glyph = "|";
    } else if (pt.kind === "garland") {
      color = theme.garland;
      glyph = "~";
    } else if (pt.isLight) {
      color = theme.lights[pt.lightIdx % theme.lights.length];
      glyph = "✦";
    }

    ctx.globalAlpha = pt.isLight ? 0.96 : depthFactor * 0.88;
    ctx.fillStyle = color;
    ctx.fillText(glyph, px, py);
  }
  ctx.globalAlpha = 1;

  // Crisp vector 4-point star topper
  ctx.save();
  ctx.translate(centerX, starY);
  ctx.fillStyle = theme.star;
  ctx.font = `700 64px ${monoFont}`;
  ctx.fillText("✦", 0, 0);
  ctx.restore();

  // Render up to 36 hung jewel ornaments spiraling down the wallpaper tree
  const visibleOrnaments = ornaments.slice(0, 36);
  visibleOrnaments.forEach((orn, idx) => {
    const t = 0.14 + ((idx * 0.618034) % 0.76);
    const angle = idx * 2.39996;
    const coneR = t * 0.82;
    const ox = centerX + Math.cos(angle) * coneR * treePxR * 0.84;
    const oy = baseY - (1 - t) * treePxH * 0.92;
    const color = ORNAMENT_COLORS[orn.colorIdx % ORNAMENT_COLORS.length];
    ctx.save();
    ctx.translate(ox, oy);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    drawOrnamentSilhouette(ctx, orn.ornamentType, 18, color);
    ctx.restore();
  });

  return canvas.toDataURL("image/png");
}

export async function exportPhoneWallpaperPng(
  theme: TreeTheme,
  config?: Pick<TreeConfig, "handle" | "shape" | "supporter" | "showSnow">,
  ornaments: ReadonlyArray<
    Pick<TreeMessage, "id" | "ornamentType" | "colorIdx">
  > = [],
  treeUrl = "https://hoho-xo.vercel.app",
): Promise<"shared" | "downloaded" | "failed"> {
  try {
    const dataUrl = await renderPhoneWallpaperDataUrl(
      theme,
      config,
      ornaments,
      treeUrl,
    );
    const safeHandle = config?.handle || "tree";
    return await shareOrDownloadPngDataUrl(
      dataUrl,
      `hoho-xo-${safeHandle}-${theme.id}-wallpaper-1170x2532.png`,
      `Hoho.xo ${theme.label} Tree Wallpaper`,
    );
  } catch {
    return "failed";
  }
}
