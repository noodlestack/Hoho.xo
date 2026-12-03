/**
 * Candidate 4 (Benchmark Comparison):
 * WebGL2 offscreen point-splat FBO followed by a fullscreen GLSL ES 3.00
 * ASCII post-processing shader with 4×4 Bayer dithering.
 */

import {
  ATLAS_COLS,
  ATLAS_ROWS,
  getMasterGlyphIndex,
  getWhiteGlyphAtlas,
  hexToRgbaFloats,
} from "@/features/tree/atlas/glyph-atlas";
import {
  TREE_BASE_RADIUS,
  TREE_HEIGHT,
  type TreeCloudPoint,
} from "@/lib/qr-tree";
import type { TreeTheme } from "@/lib/tree-themes";

const SCENE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec4 a_col;
uniform vec2 u_res;
uniform vec2 u_center;
uniform float u_scale;
uniform float u_cosY;
uniform float u_sinY;
uniform float u_qrMix;
out vec4 v_col;
void main() {
  float yRel = (a_pos.y - ${(TREE_HEIGHT * 0.525).toFixed(3)}) * (1.0 - u_qrMix);
  float rx = a_pos.x * u_cosY - a_pos.z * u_sinY;
  float rz = a_pos.x * u_sinY + a_pos.z * u_cosY;
  float ry = yRel * 0.975 - rz * 0.218;
  float dz = yRel * 0.218 + rz * 0.975;
  float persp = 1.0 / (1.0 - dz * 0.022 * (1.0 - u_qrMix));
  vec2 sxSy = vec2(u_center.x + rx * u_scale * persp, u_center.y - ry * u_scale * persp);
  vec2 ndc = vec2((sxSy.x / u_res.x) * 2.0 - 1.0, 1.0 - (sxSy.y / u_res.y) * 2.0);
  gl_Position = vec4(ndc, clamp(-dz * 0.08, -0.95, 0.95), 1.0);
  gl_PointSize = 11.0;
  v_col = a_col;
}
`;

const SCENE_FS = `#version 300 es
precision mediump float;
in vec4 v_col;
out vec4 outColor;
void main() {
  outColor = v_col;
}
`;

const POST_VS = `#version 300 es
precision highp float;
const vec2 POS[4] = vec2[4](vec2(-1,-1), vec2(1,-1), vec2(-1,1), vec2(1,1));
out vec2 v_uv;
void main() {
  vec2 p = POS[gl_VertexID];
  v_uv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const POST_FS = `#version 300 es
precision mediump float;
uniform sampler2D u_scene;
uniform sampler2D u_atlas;
uniform vec2 u_res;
uniform vec2 u_cell;
uniform vec2 u_atlasGrid;
uniform float u_rampIndices[6];
in vec2 v_uv;
out vec4 outColor;

float bayer4(ivec2 c) {
  int x = c.x & 3;
  int y = c.y & 3;
  int idx = y * 4 + x;
  const float M[16] = float[16](
    -0.468, 0.031, -0.343, 0.156,
     0.281,-0.218,  0.406,-0.093,
    -0.281, 0.218, -0.406, 0.093,
     0.468,-0.031,  0.343,-0.156
  );
  return M[idx];
}

void main() {
  vec2 px = vec2(v_uv.x * u_res.x, (1.0 - v_uv.y) * u_res.y);
  ivec2 cellCoord = ivec2(floor(px / u_cell));
  vec2 cellCenterPx = (vec2(cellCoord) + 0.5) * u_cell;
  vec2 sceneUv = vec2(cellCenterPx.x / u_res.x, 1.0 - cellCenterPx.y / u_res.y);
  vec4 sampleCol = texture(u_scene, sceneUv);
  float lum = dot(sampleCol.rgb, vec3(0.299, 0.587, 0.114));
  if (sampleCol.a < 0.05 || lum < 0.03) discard;

  float d = clamp(lum + bayer4(cellCoord) * 0.12, 0.0, 1.0);
  int rIdx = clamp(int(floor((1.0 - d) * 5.99)), 0, 5);
  float gSlot = u_rampIndices[rIdx];

  vec2 localUv = fract(px / u_cell);
  float col = mod(gSlot, u_atlasGrid.x);
  float row = floor(gSlot / u_atlasGrid.x);
  vec2 atlasUv = (vec2(col, row) + localUv) / u_atlasGrid;
  float mask = texture(u_atlas, atlasUv).a;
  if (mask < 0.03) discard;
  outColor = vec4(sampleCol.rgb * mask, mask);
}
`;

export interface PostAsciiShaderBenchPass {
  render(opts: {
    cssW: number;
    cssH: number;
    dpr: number;
    cellW: number;
    cellH: number;
    fontSize: number;
    fontFamily: string;
    activeScale: number;
    cosY: number;
    sinY: number;
    qrMix: number;
    theme: TreeTheme;
    cloud: TreeCloudPoint[];
  }): void;
  dispose(): void;
}

function mkProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
): WebGLProgram | null {
  const vs = gl.createShader(gl.VERTEX_SHADER)!;
  gl.shaderSource(vs, vsSrc);
  gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) return null;
  const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
  gl.shaderSource(fs, fsSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

export function createPostAsciiShaderPass(
  canvas: HTMLCanvasElement,
): PostAsciiShaderBenchPass | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: true,
    premultipliedAlpha: true,
  });
  if (!gl) return null;

  const sceneProg = mkProgram(gl, SCENE_VS, SCENE_FS);
  const postProg = mkProgram(gl, POST_VS, POST_FS);
  if (!sceneProg || !postProg) return null;

  const vao = gl.createVertexArray()!;
  const vbo = gl.createBuffer()!;
  const emptyVao = gl.createVertexArray()!;
  const fbo = gl.createFramebuffer()!;
  const fboTex = gl.createTexture()!;
  const depthRb = gl.createRenderbuffer()!;
  const atlasTex = gl.createTexture()!;
  const ptBuf = new Float32Array(8000 * 7);
  let fboW = 0;
  let fboH = 0;
  let atlasKey = "";

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, ptBuf.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  gl.bindVertexArray(null);

  return {
    render(o) {
      const pxW = Math.max(1, Math.round(o.cssW * o.dpr));
      const pxH = Math.max(1, Math.round(o.cssH * o.dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
      if (fboW !== pxW || fboH !== pxH) {
        fboW = pxW;
        fboH = pxH;
        gl.bindTexture(gl.TEXTURE_2D, fboTex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          pxW,
          pxH,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, pxW, pxH);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          fboTex,
          0,
        );
        gl.framebufferRenderbuffer(
          gl.FRAMEBUFFER,
          gl.DEPTH_ATTACHMENT,
          gl.RENDERBUFFER,
          depthRb,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      const atlas = getWhiteGlyphAtlas(o.fontFamily, o.fontSize, o.dpr);
      if (!atlas) return;
      if (atlas.key !== atlasKey) {
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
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
        atlasKey = atlas.key;
      }

      const foliage = o.theme.foliage.map(hexToRgbaFloats);
      const n = Math.min(8000, o.cloud.length);
      for (let i = 0; i < n; i += 1) {
        const pt = o.cloud[i];
        const base = i * 7;
        ptBuf[base] =
          pt.x * (1 - o.qrMix) + pt.qrX * TREE_BASE_RADIUS * o.qrMix;
        ptBuf[base + 1] = pt.y * (1 - o.qrMix);
        ptBuf[base + 2] =
          pt.z * (1 - o.qrMix) + pt.qrZ * TREE_BASE_RADIUS * o.qrMix;
        const c = foliage[pt.shade % foliage.length] ?? foliage[2];
        ptBuf[base + 3] = c[0];
        ptBuf[base + 4] = c[1];
        ptBuf[base + 5] = c[2];
        ptBuf[base + 6] = 1;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, pxW, pxH);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(sceneProg);
      gl.uniform2f(gl.getUniformLocation(sceneProg, "u_res"), o.cssW, o.cssH);
      gl.uniform2f(
        gl.getUniformLocation(sceneProg, "u_center"),
        o.cssW * 0.5,
        o.cssH * 0.5,
      );
      gl.uniform1f(gl.getUniformLocation(sceneProg, "u_scale"), o.activeScale);
      gl.uniform1f(gl.getUniformLocation(sceneProg, "u_cosY"), o.cosY);
      gl.uniform1f(gl.getUniformLocation(sceneProg, "u_sinY"), o.sinY);
      gl.uniform1f(gl.getUniformLocation(sceneProg, "u_qrMix"), o.qrMix);

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ptBuf.subarray(0, n * 7));
      gl.drawArrays(gl.POINTS, 0, n);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, pxW, pxH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(postProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.uniform1i(gl.getUniformLocation(postProg, "u_scene"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.uniform1i(gl.getUniformLocation(postProg, "u_atlas"), 1);
      gl.uniform2f(gl.getUniformLocation(postProg, "u_res"), o.cssW, o.cssH);
      gl.uniform2f(gl.getUniformLocation(postProg, "u_cell"), o.cellW, o.cellH);
      gl.uniform2f(
        gl.getUniformLocation(postProg, "u_atlasGrid"),
        ATLAS_COLS,
        ATLAS_ROWS,
      );
      const rampSlots = new Float32Array(6);
      for (let r = 0; r < 6; r += 1) {
        rampSlots[r] = getMasterGlyphIndex(
          o.theme.glyphRamp[r % o.theme.glyphRamp.length] ?? "*",
        );
      }
      gl.uniform1fv(
        gl.getUniformLocation(postProg, "u_rampIndices"),
        rampSlots,
      );
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.deleteTexture(fboTex);
      gl.deleteTexture(atlasTex);
      gl.deleteRenderbuffer(depthRb);
      gl.deleteFramebuffer(fbo);
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteVertexArray(emptyVao);
      gl.deleteProgram(sceneProg);
      gl.deleteProgram(postProg);
    },
  };
}
