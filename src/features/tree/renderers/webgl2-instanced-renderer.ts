import {
  quadEaseInOut,
  type BackdropParticles,
  type Project3DFn,
} from "@/components/tree/canvas-types";
import {
  ATLAS_COLS,
  ATLAS_ROWS,
  getMasterGlyphIndex,
  getWhiteGlyphAtlas,
  hexToRgbaFloats,
} from "@/features/tree/atlas/glyph-atlas";
import { ditheredRampIndex } from "@/features/tree/engine";
import {
  TREE_BASE_RADIUS,
  TREE_HEIGHT,
  type TreeCloudPoint,
} from "@/lib/qr-tree";
import type { TreeSceneryId, TreeShapeId } from "@/lib/tree-config";
import type { TreeTheme } from "@/lib/tree-themes";

const VERT_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_quad;       // [-0.5 .. 0.5]
layout(location = 1) in vec4 a_posSize;    // cx, cy (CSS px), halfW, halfH
layout(location = 2) in float a_glyphIdx;  // 0..31, or -1.0 for radial soft glow disc
layout(location = 3) in vec4 a_color;      // r, g, b, a (straight alpha)

uniform vec2 u_resolution;
uniform vec2 u_atlasGrid;

out vec2 v_uv;
out vec2 v_local;
out float v_glyphIdx;
out vec4 v_color;

void main() {
  vec2 px = a_posSize.xy + a_quad * (a_posSize.zw * 2.0);
  vec2 ndc = vec2(
    (px.x / u_resolution.x) * 2.0 - 1.0,
    1.0 - (px.y / u_resolution.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_local = a_quad * 2.0;

  float col = mod(max(0.0, a_glyphIdx), u_atlasGrid.x);
  float row = floor(max(0.0, a_glyphIdx) / u_atlasGrid.x);
  vec2 uv01 = a_quad + vec2(0.5);
  v_uv = (vec2(col, row) + uv01) / u_atlasGrid;
  v_glyphIdx = a_glyphIdx;
  v_color = a_color;
}
`;

const FRAG_SRC = `#version 300 es
precision mediump float;

uniform sampler2D u_atlas;

in vec2 v_uv;
in vec2 v_local;
in float v_glyphIdx;
in vec4 v_color;

out vec4 outColor;

void main() {
  if (v_glyphIdx < -0.5) {
    float r = length(v_local);
    float soft = pow(max(0.0, 1.0 - r), 2.35);
    float a = v_color.a * soft;
    outColor = vec4(v_color.rgb * a, a);
    return;
  }
  float mask = texture(u_atlas, v_uv).a;
  if (mask < 0.02) discard;
  float a = v_color.a * mask;
  outColor = vec4(v_color.rgb * a, a);
}
`;

const FLOATS_PER_INSTANCE = 9; // cx, cy, halfW, halfH, glyphIdx, r, g, b, a
const MAX_INSTANCES = 12_288;

export interface WebGL2InstancedTreePass {
  isReady(): boolean;
  render(params: WebGL2TreePassParams): boolean;
  dispose(): void;
}

export interface WebGL2TreePassParams {
  cssW: number;
  cssH: number;
  dpr: number;
  fontSize: number;
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
  fontFamily: string;
  stageCenterX: number;
  stageCenterY: number;
  activeScale: number;
  topMix: number;
  isCompact: boolean;
  activeTier: "high" | "medium" | "low";
  tSec: number;
  cosY: number;
  sinY: number;
  qrMix: number;
  targetQrMix: number;
  fromQrMix: number;
  inTransition: boolean;
  isQrMorph: boolean;
  qrElapsedSec: number;
  curReduced: boolean;
  curSnow: boolean;
  curShowGarland: boolean;
  curShape: TreeShapeId;
  curScenery: TreeSceneryId;
  curTheme: TreeTheme;
  curCloud: TreeCloudPoint[];
  backdrop: BackdropParticles;
  starLimit: number;
  snowLimit: number;
  grow: { foliage: number; garland: number; lights: number; starScale: number };
  zBuf: Float32Array;
  cellInstBuf: Int32Array;
  project3D: Project3DFn;
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function createWebGL2InstancedTreePass(
  canvas: HTMLCanvasElement,
): WebGL2InstancedTreePass | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  let lost = false;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const vao = gl.createVertexArray();
  const quadVbo = gl.createBuffer();
  const instVbo = gl.createBuffer();
  const atlasTex = gl.createTexture();
  if (!vao || !quadVbo || !instVbo || !atlasTex) return null;

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const instanceData = new Float32Array(MAX_INSTANCES * FLOATS_PER_INSTANCE);
  gl.bindBuffer(gl.ARRAY_BUFFER, instVbo);
  gl.bufferData(gl.ARRAY_BUFFER, instanceData.byteLength, gl.DYNAMIC_DRAW);

  const stride = FLOATS_PER_INSTANCE * 4;
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
  gl.vertexAttribDivisor(1, 1);

  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16);
  gl.vertexAttribDivisor(2, 1);

  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 20);
  gl.vertexAttribDivisor(3, 1);

  gl.bindVertexArray(null);

  const uRes = gl.getUniformLocation(program, "u_resolution");
  const uGrid = gl.getUniformLocation(program, "u_atlasGrid");
  const uAtlas = gl.getUniformLocation(program, "u_atlas");
  let uploadedAtlasKey = "";

  const pushInstance = (
    cursor: number,
    cx: number,
    cy: number,
    halfW: number,
    halfH: number,
    glyphIdx: number,
    r: number,
    g: number,
    b: number,
    a: number,
  ): number => {
    if (cursor >= MAX_INSTANCES) return cursor;
    const base = cursor * FLOATS_PER_INSTANCE;
    instanceData[base] = cx;
    instanceData[base + 1] = cy;
    instanceData[base + 2] = halfW;
    instanceData[base + 3] = halfH;
    instanceData[base + 4] = glyphIdx;
    instanceData[base + 5] = r;
    instanceData[base + 6] = g;
    instanceData[base + 7] = b;
    instanceData[base + 8] = a;
    return cursor + 1;
  };

  return {
    isReady: () => !lost && !gl.isContextLost(),
    render(p: WebGL2TreePassParams): boolean {
      if (lost || gl.isContextLost()) return false;

      const pxW = Math.max(1, Math.round(p.cssW * p.dpr));
      const pxH = Math.max(1, Math.round(p.cssH * p.dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      const atlas = getWhiteGlyphAtlas(p.fontFamily, p.fontSize, p.dpr);
      if (!atlas) return false;
      if (atlas.key !== uploadedAtlasKey) {
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          atlas.canvas,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        uploadedAtlasKey = atlas.key;
      }

      const foliageRgb = p.curTheme.foliage.map(hexToRgbaFloats);
      const lightRgb = p.curTheme.lights.map(hexToRgbaFloats);
      const garlandRgb = hexToRgbaFloats(p.curTheme.garland);
      const trunkRgb = hexToRgbaFloats(p.curTheme.trunk);
      const swatchRgb = hexToRgbaFloats(p.curTheme.swatch);
      const snowRgb = hexToRgbaFloats(p.curTheme.snowColor);
      const starBgRgb =
        p.curScenery === "starlight"
          ? hexToRgbaFloats("#D6E8FF")
          : hexToRgbaFloats("#9A968D");

      let count = 0;
      const halfGlyph = Math.max(5.5, p.fontSize * 0.82);

      // 1. Ambient tree & ground glow quads (glyphIdx = -1)
      const bloomIntensity = Math.max(0, 1 - p.qrMix * 1.4);
      if (bloomIntensity > 0.04) {
        const glowR = p.activeScale * 4.8;
        count = pushInstance(
          count,
          p.stageCenterX,
          p.stageCenterY - p.activeScale * 0.15,
          glowR,
          glowR,
          -1,
          swatchRgb[0],
          swatchRgb[1],
          swatchRgb[2],
          0.16 * bloomIntensity,
        );
        const basePt = p.project3D(0, 0.04, 0);
        count = pushInstance(
          count,
          basePt.sx,
          basePt.sy,
          p.activeScale * 4.2,
          p.activeScale * 1.15,
          -1,
          foliageRgb[2][0],
          foliageRgb[2][1],
          foliageRgb[2][2],
          0.2 * bloomIntensity * (1 - p.topMix * 0.5),
        );
      }

      // 2. Backdrop stars & snow/embers
      const bgAlphaScale = 1 - p.qrMix * 0.65;
      for (let i = 0; i < p.starLimit; i += 1) {
        const star = p.backdrop.stars[i];
        const twinkle = p.curReduced
          ? 0.78
          : 0.42 + 0.58 * Math.sin(p.tSec * 1.55 + star.phase);
        const a = Math.min(
          0.82,
          star.alpha *
            twinkle *
            bgAlphaScale *
            (p.curScenery === "starlight" ? 1.3 : 1),
        );
        count = pushInstance(
          count,
          star.x * p.cssW,
          star.y * p.cssH,
          halfGlyph * 0.85,
          halfGlyph * 0.85,
          getMasterGlyphIndex(star.glyph),
          starBgRgb[0],
          starBgRgb[1],
          starBgRgb[2],
          a,
        );
      }

      const sceneryFade = Math.max(0, 1 - p.qrMix / 0.52);
      if (p.curSnow && sceneryFade > 0.01) {
        if (p.curScenery === "hearth") {
          for (let i = 0; i < p.backdrop.embers.length; i += 1) {
            const spark = p.backdrop.embers[i];
            const ey = p.curReduced
              ? spark.y
              : 1 - ((1 - spark.y + p.tSec * spark.speed) % 1);
            const ex = p.curReduced
              ? spark.x
              : spark.x +
                Math.sin(p.tSec * spark.driftFreq + spark.phase) * 0.022;
            const cRgb = i % 2 === 0 ? [1, 0.62, 0.26] : [1, 0.85, 0.49];
            count = pushInstance(
              count,
              ex * p.cssW,
              ey * p.cssH,
              halfGlyph * 0.9,
              halfGlyph * 0.9,
              getMasterGlyphIndex(spark.glyph),
              cRgb[0],
              cRgb[1],
              cRgb[2],
              Math.max(0.15, Math.sin(ey * Math.PI)) * 0.72 * sceneryFade,
            );
          }
        } else {
          const isBlizzard = p.curScenery === "blizzard";
          const speedMult = isBlizzard ? 2.15 : 1;
          const windBase = isBlizzard && !p.curReduced ? p.tSec * 0.095 : 0;
          const maxFlakes = Math.min(p.snowLimit, p.backdrop.flakes.length);
          for (let i = 0; i < maxFlakes; i += 1) {
            const fl = p.backdrop.flakes[i];
            const fy = p.curReduced
              ? fl.y
              : (fl.y + p.tSec * fl.speed * speedMult) % 1;
            const fx = p.curReduced
              ? fl.x
              : (((fl.x +
                  (isBlizzard ? windBase + fl.phase : 0) +
                  Math.sin(p.tSec * fl.swayFreq + fl.phase) * fl.swayAmp) %
                  1) +
                  1) %
                1;
            const gChar = isBlizzard && fl.layer === "near" ? "/" : fl.glyph;
            const sz =
              fl.layer === "near" ? halfGlyph * 1.02 : halfGlyph * 0.84;
            count = pushInstance(
              count,
              fx * p.cssW,
              fy * p.cssH,
              sz,
              sz,
              getMasterGlyphIndex(gChar),
              snowRgb[0],
              snowRgb[1],
              snowRgb[2],
              fl.alpha * sceneryFade,
            );
          }
        }
      }

      // 3. Volumetric 3D conifer foliage, lights & garland
      const glyphAlpha = Math.max(0, 1 - p.qrMix * 1.35);
      if (glyphAlpha > 0.02) {
        const cellTotal = p.cols * p.rows;
        p.zBuf.fill(-Infinity);
        p.cellInstBuf.fill(-1);

        const ramp = p.curTheme.glyphRamp;
        const swirlPeak = Math.sin(p.qrMix * Math.PI) * 0.52;
        const lightYaw = p.curReduced
          ? -0.58
          : -0.58 + p.tSec * ((Math.PI * 2) / 24);
        const lightDirX = Math.sin(lightYaw);
        const lightDirZ = Math.cos(lightYaw);
        const windWave = p.curReduced
          ? 0
          : Math.sin(p.tSec * 0.7) * (1 - p.qrMix);
        const morphingToQr = p.targetQrMix > p.fromQrMix;
        const useRadialWave = p.inTransition && p.isQrMorph && !p.curReduced;
        let lightPassCount = 0;
        const maxSparseLights = Math.floor(p.curCloud.length * 0.08);

        for (let i = 0; i < p.curCloud.length; i += 1) {
          const pt = p.curCloud[i];
          if (pt.kind !== "ground" && p.grow.foliage < 0.999) {
            if (pt.y > TREE_HEIGHT * p.grow.foliage) continue;
          }

          let ptQrMix = p.qrMix;
          if (useRadialWave) {
            const normRad = Math.min(1, Math.max(0, pt.qrRadius / 1.414));
            const delay = morphingToQr ? normRad * 0.45 : (1 - normRad) * 0.45;
            const localT = Math.max(
              0,
              Math.min(1, (p.qrElapsedSec - delay) / 0.7),
            );
            ptQrMix =
              p.fromQrMix +
              (p.targetQrMix - p.fromQrMix) * quadEaseInOut(localT);
          }

          const swayX =
            pt.kind === "ground"
              ? 0
              : Math.pow(Math.max(0, pt.y), 1.5) * 0.008 * windWave;
          let px =
            (pt.x + swayX) * (1 - ptQrMix) +
            pt.qrX * TREE_BASE_RADIUS * ptQrMix;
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
            if (
              Math.floor(Math.sqrt(distSq) / (TREE_BASE_RADIUS * 0.72)) > 2 ||
              pt.glyphIdx % 4 !== 0
            ) {
              continue;
            }
          }

          const { sx, sy, dz, persp } = p.project3D(px, py, pz);
          const col = Math.floor(sx / p.cellW);
          const row = Math.floor(sy / p.cellH);
          if (col < 0 || col >= p.cols || row < 0 || row >= p.rows) continue;

          const cIdx = row * p.cols + col;
          if (dz <= p.zBuf[cIdx]) continue;
          p.zBuf[cIdx] = dz;

          let gIdx = 6;
          let cr = 1;
          let cg = 1;
          let cb = 1;
          let ca = 1;

          if (pt.kind === "ground") {
            gIdx = getMasterGlyphIndex(pt.glyphIdx % 3 === 0 ? ":" : ".");
            [cr, cg, cb] = foliageRgb[1];
            ca = 0.36 * glyphAlpha * (1 - p.topMix * 0.5);
          } else if (pt.kind === "trunk") {
            gIdx = getMasterGlyphIndex(pt.glyphIdx % 2 === 0 ? "|" : "#");
            [cr, cg, cb] = trunkRgb;
            ca = 0.92 * glyphAlpha;
          } else if (
            pt.isLight &&
            p.curShowGarland &&
            lightPassCount < maxSparseLights &&
            pt.glyphIdx % 3 === 0
          ) {
            const lightAlpha = Math.max(
              0,
              Math.min(1, p.grow.lights * 1.4 - (pt.y / TREE_HEIGHT) * 0.4),
            );
            if (lightAlpha <= 0.02) continue;
            lightPassCount += 1;
            const pulse = p.curReduced
              ? 0.9
              : 0.55 + 0.45 * Math.sin(p.tSec * 1.6 + pt.twinklePhase);
            const lc = lightRgb[pt.lightIdx % lightRgb.length] ?? garlandRgb;
            [cr, cg, cb] = lc;
            gIdx = getMasterGlyphIndex(
              pulse > 0.8 ? "✦" : pulse > 0.55 ? "O" : "*",
            );
            ca = (0.76 + 0.24 * pulse) * glyphAlpha * lightAlpha;

            if (
              pulse > 0.86 &&
              p.qrMix < 0.2 &&
              dz > -0.5 &&
              p.activeTier !== "low"
            ) {
              const haloR = p.activeScale * 0.44;
              count = pushInstance(
                count,
                (col + 0.5) * p.cellW,
                (row + 0.5) * p.cellH,
                haloR,
                haloR,
                -1,
                cr,
                cg,
                cb,
                Math.min(0.26, (pulse - 0.84) * 1.5 * glyphAlpha * lightAlpha),
              );
            }
          } else {
            const rnx = pt.nx * p.cosY - pt.nz * p.sinY;
            const rnz = pt.nx * p.sinY + pt.nz * p.cosY;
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
            gIdx = getMasterGlyphIndex(ramp[rampIdx] ?? "*");
            const shadeIdx = Math.min(3, Math.max(0, Math.floor(lit * 3.99)));
            [cr, cg, cb] = foliageRgb[shadeIdx];
            ca = (0.5 + 0.48 * lit) * glyphAlpha;
          }

          const perspScale = Math.max(0.88, Math.min(1.14, persp));
          const cx = (col + 0.5) * p.cellW;
          const cy = (row + 0.5) * p.cellH;
          const hw = halfGlyph * perspScale;

          const prevSlot = p.cellInstBuf[cIdx];
          if (prevSlot >= 0) {
            const base = prevSlot * FLOATS_PER_INSTANCE;
            instanceData[base] = cx;
            instanceData[base + 1] = cy;
            instanceData[base + 2] = hw;
            instanceData[base + 3] = hw;
            instanceData[base + 4] = gIdx;
            instanceData[base + 5] = cr;
            instanceData[base + 6] = cg;
            instanceData[base + 7] = cb;
            instanceData[base + 8] = ca;
          } else if (count < MAX_INSTANCES) {
            p.cellInstBuf[cIdx] = count;
            count = pushInstance(count, cx, cy, hw, hw, gIdx, cr, cg, cb, ca);
          }
        }

        // Helical garland overwrite into cellInstBuf
        if (p.curShowGarland && p.qrMix < 0.45 && cellTotal > 0) {
          const rScale =
            p.curShape === "spire"
              ? 0.74
              : p.curShape === "wide"
                ? 1.2
                : p.curShape === "layered"
                  ? 1.04
                  : 1.0;
          const hMult =
            p.curShape === "spire" ? 1.05 : p.curShape === "wide" ? 0.94 : 1.0;
          const tiers = p.curShape === "layered" ? 6 : 5;
          const tDepth =
            p.curShape === "layered"
              ? 0.46
              : p.curShape === "wide"
                ? 0.22
                : 0.34;
          const steps = p.isCompact ? 130 : 190;
          const maxStep = Math.floor(steps * p.grow.garland);
          for (let s = 0; s <= maxStep; s += 1) {
            const frac = 0.07 + (s / steps) * 0.86;
            const y = 0.55 + frac * (TREE_HEIGHT * hMult - 0.75);
            const tierPhase = (frac * tiers) % 1;
            const tierFactor = 1 - tDepth + tDepth * (1 - tierPhase);
            const maxR =
              TREE_BASE_RADIUS *
              rScale *
              (1 - frac * (p.curShape === "wide" ? 0.88 : 0.94)) *
              tierFactor *
              1.03;
            const theta = frac * Math.PI * 2 * 3.5;
            const swayX = Math.pow(Math.max(0, y), 1.5) * 0.008 * windWave;
            const { sx, sy, dz } = p.project3D(
              (Math.cos(theta) * maxR + swayX) * (1 - p.qrMix),
              y * (1 - p.qrMix),
              Math.sin(theta) * maxR * (1 - p.qrMix),
            );
            const col = Math.floor(sx / p.cellW);
            const row = Math.floor(sy / p.cellH);
            if (col < 0 || col >= p.cols || row < 0 || row >= p.rows) continue;
            const cIdx = row * p.cols + col;
            if (dz + 0.12 <= p.zBuf[cIdx]) continue;
            p.zBuf[cIdx] = dz + 0.12;
            const gIdx = getMasterGlyphIndex(s % 3 === 0 ? "•" : "~");
            const cx = (col + 0.5) * p.cellW;
            const cy = (row + 0.5) * p.cellH;
            const prevSlot = p.cellInstBuf[cIdx];
            if (prevSlot >= 0) {
              const base = prevSlot * FLOATS_PER_INSTANCE;
              instanceData[base] = cx;
              instanceData[base + 1] = cy;
              instanceData[base + 2] = halfGlyph;
              instanceData[base + 3] = halfGlyph;
              instanceData[base + 4] = gIdx;
              instanceData[base + 5] = garlandRgb[0];
              instanceData[base + 6] = garlandRgb[1];
              instanceData[base + 7] = garlandRgb[2];
              instanceData[base + 8] = 0.88 * glyphAlpha;
            } else if (count < MAX_INSTANCES) {
              p.cellInstBuf[cIdx] = count;
              count = pushInstance(
                count,
                cx,
                cy,
                halfGlyph,
                halfGlyph,
                gIdx,
                garlandRgb[0],
                garlandRgb[1],
                garlandRgb[2],
                0.88 * glyphAlpha,
              );
            }
          }
        }
      }

      gl.viewport(0, 0, pxW, pxH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      if (count === 0) return true;

      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.uniform2f(uRes, p.cssW, p.cssH);
      gl.uniform2f(uGrid, ATLAS_COLS, ATLAS_ROWS);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.uniform1i(uAtlas, 0);

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instVbo);
      gl.bufferSubData(
        gl.ARRAY_BUFFER,
        0,
        instanceData.subarray(0, count * FLOATS_PER_INSTANCE),
      );
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.bindVertexArray(null);

      return true;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteTexture(atlasTex);
      gl.deleteBuffer(quadVbo);
      gl.deleteBuffer(instVbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
