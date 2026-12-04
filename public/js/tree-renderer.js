/* Hoho.xo — WebGL2 Instanced Quads + Glyph Atlas ASCII Tree & QR Morph Renderer
 * Falls back automatically to 2D Canvas when WebGL2 is unavailable.
 * Respects prefers-reduced-motion. Zero external dependencies.
 */
(function () {
  const TREE_HEIGHT = 10;
  const TREE_BASE_RADIUS = 3.65;
  const ATLAS_GLYPHS = "@#%O*+=:-.~|✦";

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb01(hex) {
    const clean = (hex || "#F5C451").replace("#", "");
    const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function buildCloud(qrMatrix, seedKey) {
    const rand = mulberry32(hashStr(seedKey || "hoho"));
    const pts = [];
    const size = qrMatrix && qrMatrix.size ? qrMatrix.size : 25;
    const grid = qrMatrix && qrMatrix.grid ? qrMatrix.grid : null;

    const isDark = (nx, nz) => {
      if (!grid) return true;
      const col = Math.floor((nx + 1) * 0.5 * size);
      const row = Math.floor((nz + 1) * 0.5 * size);
      if (col < 0 || col >= size || row < 0 || row >= size) return false;
      return grid[row * size + col] === 1;
    };

    const target = 4200;
    const golden = 2.399963229728653;
    let attempts = 0;
    while (pts.length < target && attempts < target * 6) {
      attempts += 1;
      const u = Math.max(0.002, Math.min(0.998, (pts.length + 0.5 + (rand() - 0.5) * 0.6) / target));
      const hFrac = Math.pow(u, 0.78);
      const y = 0.55 + hFrac * (TREE_HEIGHT - 0.75);
      const tierPhase = (hFrac * 5) % 1;
      const tierFactor = 0.66 + 0.34 * (1 - tierPhase);
      const maxR = TREE_BASE_RADIUS * (1 - hFrac * 0.94) * tierFactor;
      const radialBias = Math.pow(0.18 + 0.82 * rand(), 0.42);
      const r = maxR * radialBias;
      const theta = pts.length * golden + (rand() - 0.5) * 0.35;
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      const qrX = x / TREE_BASE_RADIUS;
      const qrZ = z / TREE_BASE_RADIUS;

      if (!isDark(qrX, qrZ) && rand() < 0.62) continue;

      const normA = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
      const isGarland = radialBias > 0.76 && Math.abs(((normA + hFrac * 3.5) % 1) - 0.5) < 0.05;
      const isLight = !isGarland && radialBias > 0.64 && hFrac > 0.05 && hFrac < 0.95 && rand() < 0.2;

      pts.push({
        x, y, z, qrX, qrZ,
        qrR: Math.min(1, Math.hypot(qrX, qrZ) / 1.42),
        kind: isGarland ? "garland" : isLight ? "light" : "foliage",
        shade: Math.min(3, Math.floor(rand() * 4)),
        lightIdx: Math.floor(rand() * 4),
        glyphIdx: isLight ? 12 : isGarland ? 10 : Math.floor(rand() * 10),
        phase: rand() * Math.PI * 2,
      });
    }

    // Trunk points
    for (let i = 0; i < 160; i += 1) {
      const th = rand() * Math.PI * 2;
      const rr = 0.25 + rand() * 0.32;
      pts.push({
        x: Math.cos(th) * rr,
        y: rand() * 0.85,
        z: Math.sin(th) * rr,
        qrX: (rand() * 2 - 1) * 0.2,
        qrZ: (rand() * 2 - 1) * 0.2,
        qrR: 0.15,
        kind: "trunk",
        shade: 1,
        lightIdx: 0,
        glyphIdx: 11,
        phase: rand() * 6,
      });
    }
    return pts;
  }

  function createGlyphAtlasCanvas() {
    const cell = 32;
    const c = document.createElement("canvas");
    c.width = cell * ATLAS_GLYPHS.length;
    c.height = cell;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < ATLAS_GLYPHS.length; i += 1) {
      ctx.fillText(ATLAS_GLYPHS[i], i * cell + cell / 2, cell / 2 + 1);
    }
    return c;
  }

  class WebGL2InstancedLayer {
    constructor(maxPoints) {
      this.canvas = document.createElement("canvas");
      const gl = this.canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
      if (!gl) throw new Error("WebGL2 unavailable");
      this.gl = gl;
      this.maxPoints = maxPoints;

      const vs = `#version 300 es
        layout(location=0) in vec2 aQuad;
        layout(location=1) in vec2 aPos;
        layout(location=2) in float aSize;
        layout(location=3) in float aGlyph;
        layout(location=4) in vec4 aColor;
        uniform vec2 uRes;
        uniform float uGlyphCount;
        out vec2 vUv;
        out vec4 vColor;
        void main() {
          vec2 px = aPos + aQuad * aSize;
          vec2 clip = (px / uRes) * 2.0 - 1.0;
          gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
          float u0 = aGlyph / uGlyphCount;
          float u1 = (aGlyph + 1.0) / uGlyphCount;
          vUv = vec2(mix(u0, u1, aQuad.x + 0.5), aQuad.y + 0.5);
          vColor = aColor;
        }`;
      const fs = `#version 300 es
        precision mediump float;
        uniform sampler2D uAtlas;
        in vec2 vUv;
        in vec4 vColor;
        out vec4 outColor;
        void main() {
          float a = texture(uAtlas, vUv).a * vColor.a;
          if (a < 0.02) discard;
          outColor = vec4(vColor.rgb * a, a);
        }`;

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("Link failed");
      this.prog = prog;

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5]),
        gl.STATIC_DRAW
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      this.strideFloats = 8;
      this.data = new Float32Array(maxPoints * this.strideFloats);
      this.instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);

      const bStride = this.strideFloats * 4;
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, bStride, 0);
      gl.vertexAttribDivisor(1, 1);

      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, bStride, 8);
      gl.vertexAttribDivisor(2, 1);

      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, bStride, 12);
      gl.vertexAttribDivisor(3, 1);

      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, bStride, 16);
      gl.vertexAttribDivisor(4, 1);

      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.uploadAtlas();

      this.uRes = gl.getUniformLocation(prog, "uRes");
      this.uGlyphCount = gl.getUniformLocation(prog, "uGlyphCount");
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    uploadAtlas() {
      const gl = this.gl;
      const atlas = createGlyphAtlasCanvas();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    }

    render(width, height, count) {
      const gl = this.gl;
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (count <= 0) return;
      gl.useProgram(this.prog);
      gl.uniform2f(this.uRes, width, height);
      gl.uniform1f(this.uGlyphCount, ATLAS_GLYPHS.length);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, count * this.strideFloats));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    }
  }

  function createTreeRenderer(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let glLayer = null;
    try {
      glLayer = new WebGL2InstancedLayer(5000);
    } catch {
      glLayer = null;
    }

    const state = {
      theme: opts.theme,
      config: opts.config,
      ornaments: opts.ornaments || [],
      qrMatrix: null,
      qrUrl: opts.qrUrl || window.location.origin,
      cloud: buildCloud(null, opts.seed || "hoho"),
      viewMode: "tree",
      zoom: 1,
      yaw: 0.35,
      qrMorph: 0,
      topMorph: 0,
      grow: reduced ? 1 : 0,
      dragging: false,
      lastX: 0,
      ornamentHits: [],
    };

    const flakes = Array.from({ length: 68 }, (_, i) => ({
      x: ((i * 137) % 1000) / 1000,
      y: ((i * 293) % 1000) / 1000,
      speed: 0.045 + (i % 5) * 0.015,
      r: 1 + (i % 3) * 0.65,
      phase: i * 0.8,
    }));

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(300, Math.floor(rect.width * dpr));
      const h = Math.max(300, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
    resize();
    window.addEventListener("resize", resize);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (glLayer) glLayer.uploadAtlas();
      });
    }

    canvas.addEventListener("pointerdown", (e) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.downX = e.clientX;
      state.downY = e.clientY;
    });
    window.addEventListener("pointermove", (e) => {
      if (!state.dragging) return;
      state.yaw += (e.clientX - state.lastX) * 0.008;
      state.lastX = e.clientX;
    });
    window.addEventListener("pointerup", (e) => {
      if (!state.dragging) return;
      state.dragging = false;
      const moved = Math.hypot(e.clientX - state.downX, e.clientY - state.downY);
      if (moved < 6) {
        const rect = canvas.getBoundingClientRect();
        const dpr = canvas.width / Math.max(1, rect.width);
        const cx = (e.clientX - rect.left) * dpr;
        const cy = (e.clientY - rect.top) * dpr;
        for (const hit of state.ornamentHits) {
          if (Math.hypot(cx - hit.x, cy - hit.y) <= hit.r + 12 * dpr) {
            if (opts.onSelectOrnament) opts.onSelectOrnament(hit.ornament);
            return;
          }
        }
        if (opts.onTapCanvas) opts.onTapCanvas();
      }
    });

    let lastTs = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const tSec = now / 1000;

      if (!reduced && !state.dragging && state.viewMode !== "qr") {
        state.yaw += dt * 0.36;
      }
      if (state.grow < 1) state.grow = Math.min(1, state.grow + dt * 0.9);
      const targetQr = state.viewMode === "qr" ? 1 : 0;
      const targetTop = state.viewMode === "top" ? 1 : 0;
      state.qrMorph += (targetQr - state.qrMorph) * (reduced ? 1 : Math.min(1, dt * 8));
      state.topMorph += (targetTop - state.topMorph) * (reduced ? 1 : Math.min(1, dt * 8));

      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.clearRect(0, 0, w, h);

      const theme = state.theme;
      const cx = w * 0.5;
      const treeH = Math.min(h * 0.68, w * 0.85) * state.zoom;
      const treeR = treeH * 0.35;
      const baseY = h * 0.5 + treeH * 0.48;
      const starY = baseY - treeH - 12 * dpr;

      // Ambient glow
      const glow = ctx.createRadialGradient(cx, h * 0.48, 20, cx, h * 0.48, treeH * 0.72);
      glow.addColorStop(0, theme.swatch + "22");
      glow.addColorStop(1, "rgba(6, 8, 13, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Snowfall
      if (state.config.showSnow !== false && !reduced) {
        ctx.save();
        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          const fy = ((f.y + tSec * f.speed) % 1) * h;
          const fx = (((f.x + Math.sin(tSec * 1.4 + f.phase) * 0.014) % 1) + 1) % 1;
          ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(tSec * 2.4 + f.phase));
          ctx.fillStyle = i % 7 === 0 ? theme.swatch : theme.snowColor;
          ctx.beginPath();
          ctx.arc(fx * w, fy, f.r * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Render ASCII points via WebGL2 Instanced Quads (or 2D fallback)
      const cosY = Math.cos(state.yaw);
      const sinY = Math.sin(state.yaw);
      const qrHalf = Math.min(w, h) * 0.28 * state.zoom;
      const qrCy = h * 0.5;
      const glyphPx = Math.max(10, Math.round(treeH * 0.026));

      const foliageRgb = theme.foliage.map(hexToRgb01);
      const lightRgb = theme.lights.map(hexToRgb01);
      const garlandRgb = hexToRgb01(theme.garland);
      const trunkRgb = hexToRgb01(theme.trunk);
      const qrRgb = hexToRgb01(theme.qrDark);

      let instCount = 0;
      const pts = state.cloud;
      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i];
        if (p.kind === "garland" && state.config.showGarland === false) continue;
        const hNorm = p.y / TREE_HEIGHT;
        if (hNorm > state.grow) continue;

        const rx = p.x * cosY - p.z * sinY;
        const rz = p.x * sinY + p.z * cosY;

        const treeX = cx + (rx / TREE_BASE_RADIUS) * treeR;
        const treeY = baseY - hNorm * treeH;
        const topX = cx + (rx / TREE_BASE_RADIUS) * treeR * 1.12;
        const topY = qrCy + (rz / TREE_BASE_RADIUS) * treeR * 1.12;

        const sx = treeX + (topX - treeX) * state.topMorph;
        const sy = treeY + (topY - treeY) * state.topMorph;

        const qx = cx + p.qrX * qrHalf;
        const qy = qrCy + p.qrZ * qrHalf;
        const m = Math.max(0, Math.min(1, state.qrMorph * 1.3 - p.qrR * 0.3));
        const px = sx + (qx - sx) * m;
        const py = sy + (qy - sy) * m;

        const depthAlpha = Math.max(0.32, Math.min(1, 0.68 + (rz / TREE_BASE_RADIUS) * 0.35));
        const twinkle =
          p.kind === "light" ? 0.55 + 0.45 * Math.sin(tSec * 4.2 + p.phase) : depthAlpha;

        let rgb = foliageRgb[p.shade] || foliageRgb[2];
        if (m > 0.72) rgb = qrRgb;
        else if (p.kind === "light") rgb = lightRgb[p.lightIdx % lightRgb.length];
        else if (p.kind === "garland") rgb = garlandRgb;
        else if (p.kind === "trunk") rgb = trunkRgb;

        if (glLayer && instCount < glLayer.maxPoints) {
          const o = instCount * 8;
          glLayer.data[o] = px;
          glLayer.data[o + 1] = py;
          glLayer.data[o + 2] = p.kind === "light" ? glyphPx * 1.25 : glyphPx;
          glLayer.data[o + 3] = p.glyphIdx;
          glLayer.data[o + 4] = rgb[0];
          glLayer.data[o + 5] = rgb[1];
          glLayer.data[o + 6] = rgb[2];
          glLayer.data[o + 7] = twinkle * (1 - state.qrMorph * 0.55);
          instCount += 1;
        }
      }

      if (glLayer) {
        glLayer.render(w, h, instCount);
        ctx.drawImage(glLayer.canvas, 0, 0);
      }

      // Apex Star Topper
      if (state.grow > 0.92 && state.qrMorph < 0.6 && state.topMorph < 0.6) {
        const starAlpha = (1 - state.qrMorph) * (1 - state.topMorph);
        ctx.save();
        ctx.globalAlpha = starAlpha;
        const sg = ctx.createRadialGradient(cx, starY, 2, cx, starY, (state.config.supporter ? 56 : 38) * dpr);
        sg.addColorStop(0, theme.star);
        sg.addColorStop(1, "rgba(255, 216, 107, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(cx, starY, (state.config.supporter ? 56 : 38) * dpr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.star;
        ctx.font = `700 ${Math.round(30 * dpr)}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✦", cx, starY);
        ctx.restore();
      }

      // Interactive Hung Jewel Ornaments
      state.ornamentHits = [];
      if (state.config.showOrnaments !== false && state.qrMorph < 0.35 && state.ornaments.length > 0) {
        const colors = opts.ornamentColors || ["#F5C451", "#F87171", "#60A5FA", "#34D399"];
        const types = opts.ornamentTypes || [{ glyph: "●" }];
        const shown = state.ornaments.slice(0, 40);
        for (let i = 0; i < shown.length; i += 1) {
          const orn = shown[i];
          const t = 0.14 + ((i * 0.618034) % 0.74);
          const a = i * 2.39996 + state.yaw;
          const rz = Math.sin(a);
          if (rz < -0.25 && state.topMorph < 0.5) continue;
          const coneR = t * 0.84;
          const ox = cx + Math.cos(a) * coneR * treeR * 0.86;
          const oy = baseY - (1 - t) * treeH * 0.92;
          const rad = 12 * dpr;
          const col = colors[orn.colorIdx % colors.length];

          ctx.save();
          ctx.fillStyle = "#0F1420";
          ctx.strokeStyle = col;
          ctx.lineWidth = 2 * dpr;
          ctx.beginPath();
          ctx.arc(ox, oy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = `700 ${Math.round(12 * dpr)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText((types[orn.ornamentType] || types[0]).glyph, ox, oy + 0.5);
          ctx.restore();
          state.ornamentHits.push({ x: ox, y: oy, r: rad, ornament: orn });
        }
      }

      // Scannable High-Contrast QR Plate when morphed into QR mode
      if (state.qrMorph > 0.65 && state.qrMatrix && state.qrMatrix.grid) {
        const alpha = Math.min(1, (state.qrMorph - 0.65) / 0.3);
        const n = state.qrMatrix.size;
        const quiet = 4;
        const box = qrHalf * 2.15;
        const x0 = cx - box / 2;
        const y0 = qrCy - box / 2;
        const cell = box / (n + quiet * 2);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#FAF6EE";
        ctx.beginPath();
        ctx.roundRect(x0, y0, box, box, 18 * dpr);
        ctx.fill();
        ctx.strokeStyle = theme.swatch;
        ctx.lineWidth = 3 * dpr;
        ctx.stroke();

        ctx.fillStyle = "#0B1320";
        for (let r = 0; r < n; r += 1) {
          for (let c = 0; c < n; c += 1) {
            if (!state.qrMatrix.grid[r * n + c]) continue;
            ctx.fillRect(
              Math.floor(x0 + (c + quiet) * cell),
              Math.floor(y0 + (r + quiet) * cell),
              Math.ceil(cell),
              Math.ceil(cell)
            );
          }
        }
        ctx.restore();
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    return {
      setTheme(t) { state.theme = t; },
      setConfig(c) { state.config = c; },
      setOrnaments(list) { state.ornaments = list || []; },
      setViewMode(m) { state.viewMode = m; },
      setZoom(z) { state.zoom = Math.max(0.6, Math.min(1.6, z)); },
      rotateBy(delta) { state.yaw += delta; },
      getState() { return state; },
      async setQrUrl(url, seed) {
        state.qrUrl = url;
        try {
          const res = await fetch(`/api/qr?url=${encodeURIComponent(url)}`);
          const mat = await res.json();
          if (mat && mat.ok) {
            state.qrMatrix = mat;
            state.cloud = buildCloud(mat, seed || url);
          }
        } catch {
          // Keep existing cloud
        }
      },
    };
  }

  window.HohoTreeRenderer = { createTreeRenderer, buildCloud, TREE_HEIGHT, TREE_BASE_RADIUS };
})();
