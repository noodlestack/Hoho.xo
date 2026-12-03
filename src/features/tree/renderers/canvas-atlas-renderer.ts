import { quadEaseInOut } from "@/components/tree/canvas-types";
import type { DrawFoliageParams } from "@/components/tree/draw-foliage-and-topper";
import { ditheredRampIndex } from "@/features/tree/engine";
import {
  getMasterGlyphIndex,
  getTintedCanvasAtlas,
} from "@/features/tree/atlas/glyph-atlas";
import { TREE_BASE_RADIUS, TREE_HEIGHT } from "@/lib/qr-tree";
import type { TreeTopperId } from "@/lib/tree-config";

export function drawFoliageWithSpriteAtlas(
  ctx: CanvasRenderingContext2D,
  p: DrawFoliageParams & { dpr: number },
): void {
  const {
    curCloud,
    curTheme,
    curTopper,
    curShape,
    curReduced,
    curShowGarland,
    curSupporter,
    qrMix,
    targetQrMix,
    fromQrMix,
    inTransition,
    isQrMorph,
    qrElapsedSec,
    tSec,
    cosY,
    sinY,
    topMix,
    isCompact,
    activeScale,
    activeTier,
    fontSize,
    cellW,
    cellH,
    cols,
    rows,
    fontFamily,
    grow,
    activeGlowCanvas,
    zBuf,
    glyphBuf,
    colorBuf,
    alphaBuf,
    project3D,
    dpr,
  } = p;

  const glyphAlpha = Math.max(0, 1 - qrMix * 1.35);
  if (glyphAlpha <= 0.02) return;

  const cellTotal = cols * rows;
  const ramp = curTheme.glyphRamp;
  const swirlPeak = Math.sin(qrMix * Math.PI) * 0.52;
  const lightYaw = curReduced ? -0.58 : -0.58 + tSec * ((Math.PI * 2) / 24);
  const lightDirX = Math.sin(lightYaw);
  const lightDirZ = Math.cos(lightYaw);
  const windWave = curReduced ? 0 : Math.sin(tSec * 0.7) * (1 - qrMix);
  const brightLightHalos: Array<{
    x: number;
    y: number;
    alpha: number;
  }> = [];
  let lightPassCount = 0;
  const maxSparseLights = Math.floor(curCloud.length * 0.075);

  const morphingToQr = targetQrMix > fromQrMix;
  const useRadialWave = inTransition && isQrMorph && !curReduced;

  for (let i = 0; i < curCloud.length; i += 1) {
    const pt = curCloud[i];
    if (pt.kind !== "ground" && grow.foliage < 0.999) {
      if (pt.y > TREE_HEIGHT * grow.foliage) continue;
    }

    let ptQrMix = qrMix;
    if (useRadialWave) {
      const normRad = Math.min(1, Math.max(0, pt.qrRadius / 1.414));
      const delay = morphingToQr ? normRad * 0.45 : (1 - normRad) * 0.45;
      const localT = Math.max(0, Math.min(1, (qrElapsedSec - delay) / 0.7));
      ptQrMix = fromQrMix + (targetQrMix - fromQrMix) * quadEaseInOut(localT);
    }

    const swayX =
      pt.kind === "ground"
        ? 0
        : Math.pow(Math.max(0, pt.y), 1.5) * 0.008 * windWave;
    let px =
      (pt.x + swayX) * (1 - ptQrMix) + pt.qrX * TREE_BASE_RADIUS * ptQrMix;
    let pz = pt.z * (1 - ptQrMix) + pt.qrZ * TREE_BASE_RADIUS * ptQrMix;
    const py = pt.y * (1 - ptQrMix);

    if (swirlPeak > 0.01) {
      const sAng = swirlPeak * (1 - pt.qrRadius * 0.25);
      const cs = Math.cos(sAng);
      const sn = Math.sin(sAng);
      const sx2 = px * cs - pz * sn;
      const sz2 = px * sn + pz * cs;
      px = sx2;
      pz = sz2;
    }

    if (pt.kind === "ground") {
      const distSq = pt.x * pt.x + pt.z * pt.z;
      const ringBand = Math.floor(
        Math.sqrt(distSq) / (TREE_BASE_RADIUS * 0.72),
      );
      if (ringBand > 2 || pt.glyphIdx % 4 !== 0) continue;
    }

    const { sx, sy, dz } = project3D(px, py, pz);
    const col = Math.floor(sx / cellW);
    const row = Math.floor(sy / cellH);
    if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

    const cIdx = row * cols + col;
    if (dz <= zBuf[cIdx]) continue;
    zBuf[cIdx] = dz;

    if (pt.kind === "ground") {
      glyphBuf[cIdx] = pt.glyphIdx % 3 === 0 ? ":" : ".";
      colorBuf[cIdx] = curTheme.foliage[1];
      alphaBuf[cIdx] = 0.34 * glyphAlpha * (1 - topMix * 0.5);
    } else if (pt.kind === "trunk") {
      glyphBuf[cIdx] = pt.glyphIdx % 2 === 0 ? "|" : "#";
      colorBuf[cIdx] = curTheme.trunk;
      alphaBuf[cIdx] = 0.9 * glyphAlpha;
    } else if (
      pt.isLight &&
      curShowGarland &&
      lightPassCount < maxSparseLights &&
      pt.glyphIdx % 3 === 0
    ) {
      const lightAlpha = Math.max(
        0,
        Math.min(1, grow.lights * 1.4 - (pt.y / TREE_HEIGHT) * 0.4),
      );
      if (lightAlpha > 0.02) {
        lightPassCount += 1;
        const pulse = curReduced
          ? 0.9
          : 0.55 + 0.45 * Math.sin(tSec * 1.6 + pt.twinklePhase);
        const lColor =
          curTheme.lights[pt.lightIdx % curTheme.lights.length] ??
          curTheme.garland;
        glyphBuf[cIdx] = pulse > 0.8 ? "✦" : pulse > 0.55 ? "O" : "*";
        colorBuf[cIdx] = lColor;
        alphaBuf[cIdx] = (0.74 + 0.26 * pulse) * glyphAlpha * lightAlpha;
        if (pulse > 0.88 && qrMix < 0.2 && dz > -0.5) {
          brightLightHalos.push({
            x: (col + 0.5) * cellW,
            y: (row + 0.5) * cellH,
            alpha: (pulse - 0.85) * 2.2 * glyphAlpha * lightAlpha,
          });
        }
      }
    } else {
      const rnx = pt.nx * cosY - pt.nz * sinY;
      const rnz = pt.nx * sinY + pt.nz * cosY;
      const lambert = Math.max(
        0,
        rnx * lightDirX * 0.88 + rnz * lightDirZ * 0.88 + 0.36,
      );
      const depthNorm = Math.max(
        0,
        Math.min(1, (dz + TREE_BASE_RADIUS) / (TREE_BASE_RADIUS * 2)),
      );
      const lit = Math.max(
        0.08,
        Math.min(1, lambert * 0.62 + depthNorm * 0.38),
      );
      const rampIdx = ditheredRampIndex(lit, ramp.length, col, row);
      glyphBuf[cIdx] = ramp[rampIdx] ?? "*";
      const shadeIdx = Math.min(3, Math.max(0, Math.floor(lit * 3.99)));
      colorBuf[cIdx] = curTheme.foliage[shadeIdx];
      alphaBuf[cIdx] = (0.5 + 0.48 * lit) * glyphAlpha;
    }
  }

  if (curShowGarland && qrMix < 0.45) {
    const rScale =
      curShape === "spire"
        ? 0.74
        : curShape === "wide"
          ? 1.2
          : curShape === "layered"
            ? 1.04
            : 1.0;
    const hMult =
      curShape === "spire" ? 1.05 : curShape === "wide" ? 0.94 : 1.0;
    const tiers = curShape === "layered" ? 6 : 5;
    const tDepth =
      curShape === "layered" ? 0.46 : curShape === "wide" ? 0.22 : 0.34;
    const steps = isCompact ? 130 : 190;
    const maxGarlandStep = Math.floor(steps * grow.garland);
    for (let s = 0; s <= maxGarlandStep; s += 1) {
      const frac = 0.07 + (s / steps) * 0.86;
      const y = 0.55 + frac * (TREE_HEIGHT * hMult - 0.75);
      const tierPhase = (frac * tiers) % 1;
      const tierFactor = 1 - tDepth + tDepth * (1 - tierPhase);
      const maxR =
        TREE_BASE_RADIUS *
        rScale *
        (1 - frac * (curShape === "wide" ? 0.88 : 0.94)) *
        tierFactor *
        1.03;
      const theta = frac * Math.PI * 2 * 3.5;
      const swayX = Math.pow(Math.max(0, y), 1.5) * 0.008 * windWave;
      const gx = Math.cos(theta) * maxR + swayX;
      const gz = Math.sin(theta) * maxR;
      const { sx, sy, dz } = project3D(
        gx * (1 - qrMix),
        y * (1 - qrMix),
        gz * (1 - qrMix),
      );
      const col = Math.floor(sx / cellW);
      const row = Math.floor(sy / cellH);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
      const cIdx = row * cols + col;
      if (dz + 0.12 <= zBuf[cIdx]) continue;
      zBuf[cIdx] = dz + 0.12;
      glyphBuf[cIdx] = s % 3 === 0 ? "•" : "~";
      colorBuf[cIdx] = curTheme.garland;
      alphaBuf[cIdx] = 0.86 * glyphAlpha;
    }
  }

  if (brightLightHalos.length > 0 && activeGlowCanvas && activeTier !== "low") {
    const lightGlowSize = activeScale * 0.85;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < brightLightHalos.length; i += 1) {
      const h = brightLightHalos[i];
      ctx.globalAlpha = Math.min(0.24, h.alpha * 0.3);
      ctx.drawImage(
        activeGlowCanvas,
        h.x - lightGlowSize * 0.5,
        h.y - lightGlowSize * 0.5,
        lightGlowSize,
        lightGlowSize,
      );
    }
    ctx.restore();
  }

  const paletteColors = [
    ...curTheme.foliage,
    ...curTheme.lights,
    curTheme.garland,
    curTheme.trunk,
    curTheme.star,
  ];
  const atlas = getTintedCanvasAtlas(
    paletteColors,
    fontFamily,
    fontSize,
    cellW,
    cellH,
    dpr,
  );

  if (atlas) {
    const halfW = atlas.logicalW * 0.5;
    const halfH = atlas.logicalH * 0.5;
    let lastAlpha = -1;
    for (let idx = 0; idx < cellTotal; idx += 1) {
      if (zBuf[idx] === -Infinity) continue;
      const colorRow = atlas.colorRowMap.get(colorBuf[idx]);
      if (colorRow === undefined) continue;
      const glyphCol = getMasterGlyphIndex(glyphBuf[idx]);
      if (glyphCol === 0) continue;

      const qAlpha = Math.round(alphaBuf[idx] * 20) * 0.05;
      if (qAlpha !== lastAlpha) {
        lastAlpha = qAlpha;
        ctx.globalAlpha = qAlpha;
      }
      const col = idx % cols;
      const row = (idx / cols) | 0;
      ctx.drawImage(
        atlas.canvas,
        glyphCol * atlas.tileW,
        colorRow * atlas.tileH,
        atlas.tileW,
        atlas.tileH,
        Math.round((col + 0.5) * cellW - halfW),
        Math.round((row + 0.5) * cellH - halfH),
        atlas.logicalW,
        atlas.logicalH,
      );
    }
    ctx.globalAlpha = 1;
  }

  drawSharedApexTopper(ctx, {
    curTopper,
    curSupporter,
    curReduced,
    starColor: curTheme.star,
    glyphAlpha,
    tSec,
    windWave,
    activeScale,
    fontSize,
    cellW,
    fontFamily,
    starScale: grow.starScale,
    project3D,
  });
}

export function drawSharedApexTopper(
  ctx: CanvasRenderingContext2D,
  opts: {
    curTopper: TreeTopperId;
    curSupporter: boolean;
    curReduced: boolean;
    starColor: string;
    glyphAlpha: number;
    tSec: number;
    windWave: number;
    activeScale: number;
    fontSize: number;
    cellW: number;
    fontFamily: string;
    starScale: number;
    project3D: DrawFoliageParams["project3D"];
  },
): void {
  const {
    curTopper,
    curSupporter,
    curReduced,
    starColor,
    glyphAlpha,
    tSec,
    windWave,
    activeScale,
    fontSize,
    cellW,
    fontFamily,
    starScale,
    project3D,
  } = opts;
  if (starScale <= 0.02 || glyphAlpha <= 0.02) return;

  const apexSwayX = Math.pow(TREE_HEIGHT, 1.5) * 0.002 * windWave;
  const apex = project3D(apexSwayX, TREE_HEIGHT + 0.42, 0);
  const starGlow = curReduced ? 1 : 0.84 + 0.16 * Math.sin(tSec * 2.2);
  const starRadiusPx = Math.max(15, activeScale * 0.52);

  ctx.save();
  ctx.translate(apex.sx, apex.sy);
  ctx.scale(starScale, starScale);
  ctx.translate(-apex.sx, -apex.sy);
  ctx.globalAlpha = starGlow * glyphAlpha * Math.min(1, starScale);

  const haloRgba =
    curTopper === "heart"
      ? "rgba(255, 143, 177, 0.36)"
      : curTopper === "snowflake"
        ? "rgba(143, 211, 255, 0.36)"
        : "rgba(245, 196, 81, 0.4)";
  const starGrad = ctx.createRadialGradient(
    apex.sx,
    apex.sy,
    1,
    apex.sx,
    apex.sy,
    starRadiusPx * 2.7,
  );
  starGrad.addColorStop(0, haloRgba);
  starGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = starGrad;
  ctx.beginPath();
  ctx.arc(apex.sx, apex.sy, starRadiusPx * 2.7, 0, Math.PI * 2);
  ctx.fill();

  const topperGlyphMap: Partial<Record<TreeTopperId, string>> = {
    diamond: "✦",
    snowflake: "❄",
    heart: "♥",
    crown: "♛",
    ribbon: "⋈",
  };
  const customGlyph = topperGlyphMap[curTopper];
  if (customGlyph) {
    ctx.fillStyle =
      curTopper === "heart" || curTopper === "ribbon"
        ? "#FF8FB1"
        : curTopper === "snowflake"
          ? "#8FD3FF"
          : starColor;
    ctx.font = `700 ${Math.round(starRadiusPx * 1.45)}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(customGlyph, apex.sx, apex.sy - cellW * 0.15);
  } else {
    const starX = apex.sx;
    const starY = apex.sy - fontSize * 0.25;
    const outerR = starRadiusPx * 1.04;
    const innerR = starRadiusPx * 0.43;
    const rayLen = outerR * 1.68;

    ctx.save();
    ctx.globalAlpha *= 0.58;
    ctx.strokeStyle = starColor;
    ctx.lineWidth = Math.max(1.2, outerR * 0.11);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(starX - rayLen, starY);
    ctx.lineTo(starX + rayLen, starY);
    ctx.moveTo(starX, starY - rayLen);
    ctx.lineTo(starX, starY + rayLen);
    ctx.stroke();
    ctx.restore();

    const coreGrad = ctx.createRadialGradient(
      starX,
      starY,
      innerR * 0.15,
      starX,
      starY,
      outerR,
    );
    coreGrad.addColorStop(0, "#FFFDF2");
    coreGrad.addColorStop(0.55, starColor);
    coreGrad.addColorStop(1, "#D99B26");

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = starX + Math.cos(angle) * r;
      const py = starY + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  if (curSupporter) {
    ctx.save();
    ctx.globalAlpha *= 0.72;
    ctx.strokeStyle = "#F5C451";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(
      apex.sx,
      apex.sy - fontSize * 0.2,
      starRadiusPx * 1.65,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
