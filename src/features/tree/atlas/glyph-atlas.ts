/**
 * Pre-rendered glyph sprite atlases for:
 *  - Candidate 2: 2D Canvas `drawImage` pre-tinted (color × glyph) tile sheet
 *  - Candidate 3 & 4: WebGL2 RGBA white-ink glyph atlas texture (8×4 = 32 slots)
 */

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 4;

export const MASTER_GLYPHS: readonly string[] = [
  " ",
  ".",
  ":",
  "-",
  "~",
  "+",
  "*",
  "x",
  "o",
  "O",
  "0",
  "#",
  "%",
  "@",
  "|",
  "/",
  "\\",
  "^",
  "v",
  "=",
  "<",
  ">",
  "✦",
  "•",
  "▀",
  "▄",
  "░",
  "▒",
  "▓",
  "★",
  "❄",
  "♥",
];

const glyphToIndexMap = new Map<string, number>(
  MASTER_GLYPHS.map((g, idx) => [g, idx]),
);

export function getMasterGlyphIndex(glyph: string): number {
  return glyphToIndexMap.get(glyph) ?? 6; // fallback '*'
}

export interface WhiteGlyphAtlas {
  key: string;
  canvas: HTMLCanvasElement;
  tilePx: number;
  cols: number;
  rows: number;
}

let cachedWhiteAtlas: WhiteGlyphAtlas | null = null;

/** Builds an 8×4 white-ink RGBA glyph atlas for GPU instanced / shader tinting. */
export function getWhiteGlyphAtlas(
  fontFamily: string,
  fontSizePx: number,
  dpr: number,
): WhiteGlyphAtlas | null {
  if (typeof document === "undefined") return null;
  const effectiveDpr = Math.min(2, Math.max(1, dpr));
  const tilePx = Math.max(24, Math.ceil(fontSizePx * effectiveDpr * 1.65));
  const key = `${fontFamily}:${tilePx}`;
  if (cachedWhiteAtlas && cachedWhiteAtlas.key === key) {
    return cachedWhiteAtlas;
  }

  const canvas = document.createElement("canvas");
  canvas.width = tilePx * ATLAS_COLS;
  canvas.height = tilePx * ATLAS_ROWS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const drawFontPx = Math.round(tilePx * 0.64);
  ctx.font = `600 ${drawFontPx}px ${fontFamily}`;

  for (let i = 0; i < MASTER_GLYPHS.length; i += 1) {
    const ch = MASTER_GLYPHS[i];
    if (ch === " ") continue;
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    const cx = (col + 0.5) * tilePx;
    const cy = (row + 0.52) * tilePx;

    if (ch === "✦" || ch === "★") {
      // Soft pre-baked radial halo slot at index 29 ('★') or crisp glyph
      ctx.fillText(ch, cx, cy);
    } else {
      ctx.fillText(ch, cx, cy);
    }
  }

  cachedWhiteAtlas = {
    key,
    canvas,
    tilePx,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
  };
  return cachedWhiteAtlas;
}

export interface TintedCanvasAtlas {
  key: string;
  canvas: HTMLCanvasElement;
  tileW: number;
  tileH: number;
  logicalW: number;
  logicalH: number;
  colorRowMap: Map<string, number>;
}

const tintedAtlasCache = new Map<string, TintedCanvasAtlas>();

/**
 * Builds a 2D pre-tinted `(colorRow × glyphCol)` sprite sheet so Candidate 2
 * blits glyphs via `ctx.drawImage` with zero per-frame `fillText` rasterization.
 */
export function getTintedCanvasAtlas(
  colors: readonly string[],
  fontFamily: string,
  fontSize: number,
  cellW: number,
  cellH: number,
  dpr: number,
): TintedCanvasAtlas | null {
  if (typeof document === "undefined") return null;
  const effectiveDpr = Math.min(2, Math.max(1, dpr));
  const uniqueColors = Array.from(new Set(colors));
  const logicalW = Math.max(8, Math.ceil(cellW * 1.35));
  const logicalH = Math.max(10, Math.ceil(cellH * 1.35));
  const tileW = Math.round(logicalW * effectiveDpr);
  const tileH = Math.round(logicalH * effectiveDpr);
  const key = `${fontFamily}:${fontSize.toFixed(1)}:${tileW}x${tileH}:${uniqueColors.join(",")}`;

  const hit = tintedAtlasCache.get(key);
  if (hit) return hit;

  if (tintedAtlasCache.size > 12) {
    const oldest = tintedAtlasCache.keys().next().value;
    if (oldest) tintedAtlasCache.delete(oldest);
  }

  const canvas = document.createElement("canvas");
  canvas.width = tileW * MASTER_GLYPHS.length;
  canvas.height = tileH * Math.max(1, uniqueColors.length);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(effectiveDpr, effectiveDpr);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${fontSize}px ${fontFamily}`;

  const colorRowMap = new Map<string, number>();
  for (let r = 0; r < uniqueColors.length; r += 1) {
    const color = uniqueColors[r];
    colorRowMap.set(color, r);
    ctx.fillStyle = color;
    const cy = (r + 0.52) * logicalH;
    for (let c = 1; c < MASTER_GLYPHS.length; c += 1) {
      const cx = (c + 0.5) * logicalW;
      ctx.fillText(MASTER_GLYPHS[c], cx, cy);
    }
  }

  const built: TintedCanvasAtlas = {
    key,
    canvas,
    tileW,
    tileH,
    logicalW,
    logicalH,
    colorRowMap,
  };
  tintedAtlasCache.set(key, built);
  return built;
}

export function hexToRgbaFloats(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [
      Number.isFinite(r) ? r : 1,
      Number.isFinite(g) ? g : 1,
      Number.isFinite(b) ? b : 1,
    ];
  }
  return [0.96, 0.77, 0.32];
}
