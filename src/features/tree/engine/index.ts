export {
  createQrMatrix,
  generateQrTreeCloud,
  resolveTreeOrnaments,
  TREE_BASE_RADIUS,
  TREE_HEIGHT,
  type QrMatrixResult,
  type TreeCloudPoint,
} from "@/lib/qr-tree";
export {
  computeTreeLayout,
  type TreeLayoutInput,
  type TreeLayoutMetrics,
  type TreeQualityTier,
} from "@/lib/tree-layout";
export {
  ORNAMENT_COLORS,
  ORNAMENT_TYPES,
  TREE_THEMES,
  TREE_THEME_LIST,
  isTreeThemeId,
  type OrnamentStyle,
  type TreeTheme,
  type TreeThemeId,
} from "@/lib/tree-themes";

/**
 * 4×4 normalized Bayer ordered-dither matrix (`[-0.46875, +0.46875]`),
 * eliminating horizontal luminance banding across ASCII conifer shade steps.
 */
const BAYER_4X4 = [
  0 / 16 - 0.5 + 1 / 32,
  8 / 16 - 0.5 + 1 / 32,
  2 / 16 - 0.5 + 1 / 32,
  10 / 16 - 0.5 + 1 / 32,
  12 / 16 - 0.5 + 1 / 32,
  4 / 16 - 0.5 + 1 / 32,
  14 / 16 - 0.5 + 1 / 32,
  6 / 16 - 0.5 + 1 / 32,
  3 / 16 - 0.5 + 1 / 32,
  11 / 16 - 0.5 + 1 / 32,
  1 / 16 - 0.5 + 1 / 32,
  9 / 16 - 0.5 + 1 / 32,
  15 / 16 - 0.5 + 1 / 32,
  7 / 16 - 0.5 + 1 / 32,
  13 / 16 - 0.5 + 1 / 32,
  5 / 16 - 0.5 + 1 / 32,
] as const;

export function bayerDither4x4(col: number, row: number): number {
  const cx = ((col % 4) + 4) % 4;
  const cy = ((row % 4) + 4) % 4;
  return BAYER_4X4[cy * 4 + cx];
}

export function ditheredRampIndex(
  luminance: number,
  rampLength: number,
  col: number,
  row: number,
  strength = 0.14,
): number {
  if (rampLength <= 1) return 0;
  const clamped = Math.max(0, Math.min(1, luminance));
  const jittered = Math.max(
    0,
    Math.min(1, clamped + bayerDither4x4(col, row) * strength),
  );
  return Math.min(
    rampLength - 1,
    Math.floor((1 - jittered * 0.9) * (rampLength - 1)),
  );
}
