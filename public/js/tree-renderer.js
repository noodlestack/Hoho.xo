/* Hoho.xo v2 — Multi-Mode WebGL2 Instanced ASCII Tree, Aurora Sky,
 * Nebula Particle Scatter/Assemble, CRT Phosphor, Cozy Dim Lights,
 * 16 Genuine MIT SVG Holiday Ornaments & Interactive Star Fireworks.
 * Zero external dependencies. Respects prefers-reduced-motion.
 */
(function () {
  const TREE_HEIGHT = 10;
  const TREE_BASE_RADIUS = 3.72;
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

    const target = 4600;
    const golden = 2.399963229728653;
    let attempts = 0;
    while (pts.length < target && attempts < target * 6) {
      attempts += 1;
      const u = Math.max(0.002, Math.min(0.998, (pts.length + 0.5 + (rand() - 0.5) * 0.55) / target));
      const hFrac = Math.pow(u, 0.78);
      const y = 0.55 + hFrac * (TREE_HEIGHT - 0.72);
      const tierPhase = (hFrac * 5.5) % 1;
      const tierFactor = 0.64 + 0.36 * (1 - tierPhase);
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
      const isGarland = radialBias > 0.76 && Math.abs(((normA + hFrac * 3.5) % 1) - 0.5) < 0.052;
      const isLight = !isGarland && radialBias > 0.64 && hFrac > 0.05 && hFrac < 0.95 && rand() < 0.22;

      // Precompute nebula scatter vector (inspired by starlit-christmas-tree GPU scatter)
      const nebR = 4.5 + rand() * 5.5;
      const nebPhi = Math.acos(2 * rand() - 1);
      const nebTh = rand() * Math.PI * 2;
      pts.push({
        x, y, z, qrX, qrZ,
        qrR: Math.min(1, Math.hypot(qrX, qrZ) / 1.42),
        nx: nebR * Math.sin(nebPhi) * Math.cos(nebTh),
        ny: 5.2 + nebR * Math.cos(nebPhi) * 0.85,
        nz: nebR * Math.sin(nebPhi) * Math.sin(nebTh),
        kind: isGarland ? "garland" : isLight ? "light" : "foliage",
        shade: Math.min(3, Math.floor(rand() * 4)),
        lightIdx: Math.floor(rand() * 4),
        glyphIdx: isLight ? 12 : isGarland ? 10 : Math.floor(rand() * 10),
        phase: rand() * Math.PI * 2,
      });
    }

    // Trunk
    for (let i = 0; i < 160; i += 1) {
      const th = rand() * Math.PI * 2;
      const rr = 0.24 + rand() * 0.32;
      pts.push({
        x: Math.cos(th) * rr, y: rand() * 0.85, z: Math.sin(th) * rr,
        qrX: (rand() * 2 - 1) * 0.2, qrZ: (rand() * 2 - 1) * 0.2, qrR: 0.15,
        nx: Math.cos(th) * 4, ny: 1.5 + rand() * 4, nz: Math.sin(th) * 4,
        kind: "trunk", shade: 1, lightIdx: 0, glyphIdx: 11, phase: rand() * 6,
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
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      this.prog = prog;
      this.uRes = gl.getUniformLocation(prog, "uRes");
      this.uGlyphCount = gl.getUniformLocation(prog, "uGlyphCount");

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      const qBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5,-0.5, 0.5,-0.5, -0.5,0.5, -0.5,0.5, 0.5,-0.5, 0.5,0.5]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      this.stride = 8;
      this.data = new Float32Array(maxPoints * this.stride);
      this.iBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.iBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);

      const bp = this.stride * 4;
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, bp, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, bp, 8); gl.vertexAttribDivisor(2, 1);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, bp, 12); gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, bp, 16); gl.vertexAttribDivisor(4, 1);

      const atlas = createGlyphAtlasCanvas();
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    render(w, h, count) {
      const gl = this.gl;
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (count <= 0) return;

      gl.useProgram(this.prog);
      gl.uniform2f(this.uRes, w, h);
      gl.uniform1f(this.uGlyphCount, ATLAS_GLYPHS.length);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.iBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, count * this.stride));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
    }
  }

  class HohoTreeRenderer {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.opts = opts || {};
      this.themes = this.opts.themes || {};
      this.ornamentTypes = this.opts.ornamentTypes || [];
      this.ornamentColors = this.opts.ornamentColors || ["#F5C451"];
      this.themeId = "fairy";
      this.viewMode = "front";
      this.shaderMode = "ascii"; // "ascii" | "phosphor" | "nebula" | "dim"
      this.showSnow = true;
      this.showGarland = true;
      this.showOrnaments = true;
      this.ornaments = [];
      this.qrMatrix = null;
      this.cloud = buildCloud(null, "hoho");

      // Preload 16 genuine MIT SVG holiday ornaments
      this.svgSprites = new Map();
      this.ornamentTypes.forEach((o, idx) => {
        if (!o || !o.svg) return;
        const img = new Image();
        img.decoding = "async";
        img.src = o.svg;
        img.onload = () => this.svgSprites.set(idx, img);
      });

      this.rotY = 0;
      this.tiltX = 0.08;
      this.zoom = 1.0;
      this.morph = 0;
      this.nebula = 0;
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.mouseX = -999;
      this.mouseY = -999;
      this.hoveredOrnamentId = null;
      this.hitOrnaments = [];
      this.starHit = { x: 0, y: 0, r: 28 };
      this.fireworks = [];
      this.dropAnim = null;

      this.snow = Array.from({ length: 110 }, (_, i) => ({
        x: ((i * 73) % 1000) / 1000,
        y: ((i * 197) % 1000) / 1000,
        r: 0.9 + (i % 4) * 0.75,
        vy: 0.03 + (i % 6) * 0.014,
        vx: ((i % 7) - 3) * 0.008,
        alpha: 0.25 + (i % 5) * 0.14,
      }));
      this.reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      this.webgl = null;
      try {
        this.webgl = new WebGL2InstancedLayer(5200);
        this.backend = "webgl2";
      } catch (_) {
        this.backend = "canvas2d";
      }

      this._bindPointer();
      this._resize();
      this._ro = new ResizeObserver(() => this._resize());
      this._ro.observe(this.canvas.parentElement || this.canvas);

      this._running = true;
      this._lastT = performance.now();
      this._loop = (t) => {
        if (!this._running) return;
        const dt = Math.min(0.05, (t - this._lastT) / 1000);
        this._lastT = t;
        this._draw(t / 1000, dt);
        requestAnimationFrame(this._loop);
      };
      requestAnimationFrame(this._loop);
    }

    _resize() {
      const parent = this.canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(300, Math.floor(rect.height));
      this.cssW = w;
      this.cssH = h;
      this.dpr = dpr;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    _bindPointer() {
      let downX = 0, downY = 0, moved = false;
      this.canvas.addEventListener("pointerdown", (e) => {
        this.dragging = true;
        moved = false;
        downX = this.lastX = e.clientX;
        downY = this.lastY = e.clientY;
        this.canvas.setPointerCapture(e.pointerId);
      });
      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left;
        this.mouseY = e.clientY - rect.top;

        if (!this.dragging) {
          let hit = null;
          for (let i = this.hitOrnaments.length - 1; i >= 0; i -= 1) {
            const h = this.hitOrnaments[i];
            if (Math.hypot(this.mouseX - h.x, this.mouseY - h.y) <= h.r + 6) {
              hit = h.ornament.id;
              break;
            }
          }
          this.hoveredOrnamentId = hit;
          const overStar = Math.hypot(this.mouseX - this.starHit.x, this.mouseY - this.starHit.y) <= this.starHit.r;
          this.canvas.style.cursor = hit || overStar ? "pointer" : "grab";
          return;
        }
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) moved = true;
        this.rotY += dx * 0.008;
        this.tiltX = Math.max(-0.35, Math.min(0.65, this.tiltX + dy * 0.004));
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.mouseX = -999;
        this.mouseY = -999;
        this.hoveredOrnamentId = null;
      });
      this.canvas.addEventListener("pointerup", (e) => {
        this.dragging = false;
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
        if (moved) return;
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        // 1. Check ornament click
        for (let i = this.hitOrnaments.length - 1; i >= 0; i -= 1) {
          const h = this.hitOrnaments[i];
          if (Math.hypot(cx - h.x, cy - h.y) <= h.r + 8) {
            this.launchFirework(h.x, h.y, "#F6C867", 18);
            if (this.opts.onOrnamentClick) this.opts.onOrnamentClick(h.ornament);
            return;
          }
        }
        // 2. Check golden star topper click -> launch celebratory ASCII firework!
        if (Math.hypot(cx - this.starHit.x, cy - this.starHit.y) <= this.starHit.r + 8) {
          this.launchFirework(this.starHit.x, this.starHit.y, "#FFE394", 44);
          if (window.HohoAudio) window.HohoAudio.playCue("firework");
          if (this.opts.onStarClick) this.opts.onStarClick();
          return;
        }
        // 3. Otherwise toggle QR morph
        if (this.opts.onStageTap) this.opts.onStageTap();
      });
      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.setZoom(this.zoom + (e.deltaY > 0 ? -0.1 : 0.1));
      }, { passive: false });
    }

    launchFirework(x, y, color, count = 34) {
      const glyphs = ["✦", "★", "*", "+", "·", "o"];
      const palette = [color || "#F6C867", "#7EF0B4", "#F87171", "#93C5FD", "#FFF2C2"];
      for (let i = 0; i < count; i += 1) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const spd = 70 + Math.random() * 190;
        this.fireworks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 1.0,
          decay: 0.75 + Math.random() * 0.55,
          glyph: glyphs[i % glyphs.length],
          color: palette[i % palette.length],
          size: 11 + Math.random() * 9,
        });
      }
    }

    triggerLiveDrop(ornament) {
      this.dropAnim = { id: ornament.id, progress: 0 };
      this.launchFirework(this.cssW * 0.5, this.cssH * 0.28, "#F6C867", 42);
    }

    setState(patch) {
      if (patch.themeId && this.themes[patch.themeId]) this.themeId = patch.themeId;
      if (patch.viewMode) this.viewMode = patch.viewMode;
      if (patch.shaderMode) this.shaderMode = patch.shaderMode;
      if (typeof patch.showSnow === "boolean") this.showSnow = patch.showSnow;
      if (typeof patch.showGarland === "boolean") this.showGarland = patch.showGarland;
      if (typeof patch.showOrnaments === "boolean") this.showOrnaments = patch.showOrnaments;
      if (Array.isArray(patch.ornaments)) this.ornaments = patch.ornaments;
      if (patch.qrMatrix && patch.qrMatrix !== this.qrMatrix) {
        this.qrMatrix = patch.qrMatrix;
        this.cloud = buildCloud(this.qrMatrix, patch.seedKey || "hoho");
      }
    }

    setZoom(z) {
      this.zoom = Math.max(0.65, Math.min(2.1, z));
      if (this.opts.onZoomChange) this.opts.onZoomChange(this.zoom);
    }

    resetCamera() {
      this.rotY = 0;
      this.tiltX = 0.08;
      this.setZoom(1.0);
    }

    _drawAurora(ctx, w, h, t, theme) {
      const dimMul = this.shaderMode === "dim" ? 0.42 : 1.0;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, this.shaderMode === "phosphor" ? "#030a06" : "#05070e");
      bg.addColorStop(0.55, this.shaderMode === "dim" ? "#04060b" : "#090e1a");
      bg.addColorStop(1, "#05070c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Animated Aurora Borealis ribbons
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let band = 0; band < 2; band += 1) {
        const yBase = h * (0.22 + band * 0.14);
        const shift = Math.sin(t * (0.22 + band * 0.1) + band * 2.1) * w * 0.12;
        const grad = ctx.createRadialGradient(
          w * (0.35 + band * 0.3) + shift, yBase, 10,
          w * (0.35 + band * 0.3) + shift, yBase, Math.max(w, h) * 0.48
        );
        if (this.shaderMode === "phosphor") {
          grad.addColorStop(0, `rgba(62, 232, 132, ${0.14 * dimMul})`);
          grad.addColorStop(1, "rgba(0,0,0,0)");
        } else if (band === 0) {
          grad.addColorStop(0, `rgba(74, 222, 160, ${0.12 * dimMul})`);
          grad.addColorStop(0.5, `rgba(56, 189, 248, ${0.06 * dimMul})`);
          grad.addColorStop(1, "rgba(0,0,0,0)");
        } else {
          grad.addColorStop(0, `rgba(246, 200, 103, ${0.11 * dimMul})`);
          grad.addColorStop(1, "rgba(0,0,0,0)");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Warm floor glow under tree
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.54, 18, w * 0.5, h * 0.54, Math.min(w, h) * 0.45);
      glow.addColorStop(0, theme.swatch + (this.shaderMode === "dim" ? "18" : "24"));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    _draw(t, dt) {
      const ctx = this.ctx;
      const w = this.cssW, h = this.cssH, dpr = this.dpr;
      const theme = this.themes[this.themeId] || Object.values(this.themes)[0];
      if (!theme || !w || !h) return;

      const audioPulse = window.HohoAudio && window.HohoAudio.getEnergy ? window.HohoAudio.getEnergy() : 0;
      const targetMorph = this.viewMode === "qr" ? 1 : 0;
      const targetNebula = this.shaderMode === "nebula" && this.viewMode !== "qr" ? 1 : 0;
      const rate = this.reducedMotion ? 1 : Math.min(1, dt * 4.5);
      this.morph += (targetMorph - this.morph) * rate;
      this.nebula += (targetNebula - this.nebula) * rate;
      if (this.dropAnim) {
        this.dropAnim.progress = Math.min(1, this.dropAnim.progress + dt * 1.4);
        if (this.dropAnim.progress >= 1) this.dropAnim = null;
      }

      if (!this.dragging && !this.reducedMotion && this.morph < 0.85) {
        this.rotY += dt * (this.shaderMode === "nebula" ? 0.52 : 0.28);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      this._drawAurora(ctx, w, h, t, theme);

      // Snowfall with depth bokeh
      if (this.showSnow && this.morph < 0.9) {
        ctx.fillStyle = this.shaderMode === "phosphor" ? "#86efac" : theme.snowColor || "#f2ede4";
        for (let i = 0; i < this.snow.length; i += 1) {
          const f = this.snow[i];
          if (!this.reducedMotion) {
            f.y = (f.y + f.vy * dt) % 1;
            f.x = (f.x + f.vx * dt + Math.sin(t * 0.7 + i) * 0.0005 + 1) % 1;
          }
          ctx.globalAlpha = f.alpha * (1 - this.morph * 0.8);
          ctx.beginPath();
          ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const cx = w * 0.5;
      const cy = h * 0.53;
      const scale = Math.min(w, h) * 0.068 * this.zoom;
      const pitch = this.viewMode === "top" ? 1.38 : this.tiltX;
      const cosY = Math.cos(this.rotY), sinY = Math.sin(this.rotY);
      const cosX = Math.cos(pitch), sinX = Math.sin(pitch);

      const qrPlateSize = Math.min(w, h) * 0.56 * Math.min(1.15, this.zoom);
      const qrHalf = qrPlateSize * 0.42;

      const foliageRgb = theme.foliage.map(hexToRgb01);
      const lightRgb = theme.lights.map(hexToRgb01);
      const garlandRgb = hexToRgb01(theme.garland);
      const trunkRgb = hexToRgb01(theme.trunk);
      const qrRgb = hexToRgb01(theme.qrDark);
      const phosphorRgb = [0.22, 0.96, 0.48];

      const isDim = this.shaderMode === "dim";
      const isPhosphor = this.shaderMode === "phosphor";

      let instCount = 0;
      const data = this.webgl ? this.webgl.data : null;

      for (let i = 0; i < this.cloud.length; i += 1) {
        const p = this.cloud[i];
        if (p.kind === "garland" && !this.showGarland) continue;

        // Blend tree position with Nebula scatter coordinates
        const px0 = p.x + (p.nx - p.x) * this.nebula;
        const py0 = p.y + (p.ny - p.y) * this.nebula;
        const pz0 = p.z + (p.nz - p.z) * this.nebula;

        const rx = px0 * cosY - pz0 * sinY;
        const rz = px0 * sinY + pz0 * cosY;
        const ry0 = py0 - TREE_HEIGHT * 0.48;
        const ry = ry0 * cosX - rz * sinX;
        const rz2 = ry0 * sinX + rz * cosX;

        const persp = 18 / (18 - rz2);
        const sxTree = cx + rx * scale * persp;
        const syTree = cy - ry * scale * persp;

        const wave = Math.max(0, Math.min(1, (this.morph * 1.45) - p.qrR * 0.45));
        const ease = wave * wave * (3 - 2 * wave);
        const sx = sxTree + (cx + p.qrX * qrHalf - sxTree) * ease;
        const sy = syTree + (cy + p.qrZ * qrHalf - syTree) * ease;

        // Cursor-reactive local spotlight (inspired by egorshest/webgl-ascii-hero)
        const distCursor = Math.hypot(sx - this.mouseX, sy - this.mouseY);
        const cursorBoost = distCursor < 115 ? (1 - distCursor / 115) * 0.45 : 0;

        let rgb = foliageRgb[p.shade];
        let alpha = Math.max(0.2, Math.min(1, 0.46 + (rz2 + 4) * 0.085));
        let size = Math.max(8, 12.5 * persp * (0.85 + 0.15 * this.zoom));

        if (isDim && p.kind === "foliage") {
          alpha *= 0.34;
        }
        if (p.kind === "trunk") {
          rgb = trunkRgb;
          alpha *= 1 - ease;
        } else if (p.kind === "garland") {
          rgb = garlandRgb;
          alpha = Math.min(1, alpha + 0.25);
          size *= 1.1;
        } else if (p.kind === "light") {
          rgb = lightRgb[p.lightIdx];
          const tw = 0.55 + 0.45 * Math.sin(t * 3.8 + p.phase) + audioPulse * 0.35;
          alpha = Math.min(1, tw);
          size *= 1.16 + 0.22 * tw;
        }

        if (isPhosphor) {
          rgb = p.kind === "light" ? [0.75, 1.0, 0.85] : phosphorRgb;
        }

        if (cursorBoost > 0) {
          rgb = [
            Math.min(1, rgb[0] + cursorBoost * 0.65),
            Math.min(1, rgb[1] + cursorBoost * 0.55),
            Math.min(1, rgb[2] + cursorBoost * 0.3),
          ];
          size *= 1 + cursorBoost * 0.3;
          alpha = Math.min(1, alpha + cursorBoost * 0.35);
        }

        if (ease > 0.1) {
          rgb = [
            rgb[0] + (qrRgb[0] - rgb[0]) * ease,
            rgb[1] + (qrRgb[1] - rgb[1]) * ease,
            rgb[2] + (qrRgb[2] - rgb[2]) * ease,
          ];
          alpha = alpha + (0.95 - alpha) * ease;
        }

        if (data && instCount < this.webgl.maxPoints) {
          const o = instCount * 8;
          data[o] = sx * dpr;
          data[o + 1] = sy * dpr;
          data[o + 2] = size * dpr;
          data[o + 3] = p.glyphIdx;
          data[o + 4] = rgb[0];
          data[o + 5] = rgb[1];
          data[o + 6] = rgb[2];
          data[o + 7] = alpha;
          instCount += 1;
        } else if (!this.webgl) {
          ctx.fillStyle = `rgba(${(rgb[0]*255)|0},${(rgb[1]*255)|0},${(rgb[2]*255)|0},${alpha.toFixed(2)})`;
          ctx.font = `600 ${Math.round(size)}px "JetBrains Mono", monospace`;
          ctx.fillText(ATLAS_GLYPHS[p.glyphIdx], sx, sy);
        }
      }

      if (this.webgl) {
        this.webgl.render(Math.floor(w * dpr), Math.floor(h * dpr), instCount);
        ctx.drawImage(this.webgl.canvas, 0, 0, w, h);
      }

      // Golden Star Topper (clickable for fireworks!)
      if (this.morph < 0.85) {
        const starY = (TREE_HEIGHT * 0.53) * cosX;
        const starZ = (TREE_HEIGHT * 0.53) * sinX;
        const sp = 18 / (18 - starZ);
        const sx = cx;
        const sy = cy - starY * scale * sp;
        this.starHit = { x: sx, y: sy, r: 30 };

        ctx.save();
        ctx.globalAlpha = (1 - this.morph) * (1 - this.nebula * 0.5);
        const starPulse = 1 + 0.1 * Math.sin(t * 2.8) + audioPulse * 0.25;
        const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 38 * starPulse);
        sg.addColorStop(0, "#FFF9D9");
        sg.addColorStop(0.35, theme.star || "#FFD86B");
        sg.addColorStop(1, "rgba(255,216,107,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, 38 * starPulse, 0, Math.PI * 2);
        ctx.fill();

        // Render genuine MIT christmas-star.svg on top if loaded
        const starImg = this.svgSprites.get(1);
        if (starImg) {
          const sz = 32 * starPulse;
          ctx.drawImage(starImg, sx - sz / 2, sy - sz / 2, sz, sz);
        } else {
          ctx.fillStyle = "#FFF7D6";
          ctx.font = '700 24px "JetBrains Mono", monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("✦", sx, sy);
        }
        ctx.restore();
      }

      // Interactive Ornaments with Genuine MIT SVG Sprites
      this.hitOrnaments = [];
      if (this.showOrnaments && this.morph < 0.55 && this.nebula < 0.5 && this.ornaments.length) {
        const projected = [];
        for (let i = 0; i < this.ornaments.length; i += 1) {
          const orn = this.ornaments[i];
          const frac = ((i + 0.5) / Math.max(6, this.ornaments.length + 1)) * 0.78 + 0.1;
          const r = TREE_BASE_RADIUS * (1 - frac * 0.88) * 0.94;
          const ang = i * 2.39996 + (orn.seed || i) * 0.001;
          const ox = r * Math.cos(ang);
          const oz = r * Math.sin(ang);
          let oy = 0.9 + frac * (TREE_HEIGHT - 1.5);
          if (this.dropAnim && this.dropAnim.id === orn.id) {
            const e = 1 - Math.pow(1 - this.dropAnim.progress, 3);
            oy = oy + (1 - e) * 6.5;
          }

          const rx = ox * cosY - oz * sinY;
          const rz = ox * sinY + oz * cosY;
          const ry0 = oy - TREE_HEIGHT * 0.48;
          const ry = ry0 * cosX - rz * sinX;
          const rz2 = ry0 * sinX + rz * cosX;
          if (rz2 < -3.0) continue;

          const persp = 18 / (18 - rz2);
          projected.push({
            orn,
            x: cx + rx * scale * persp,
            y: cy - ry * scale * persp,
            z: rz2,
            r: Math.max(15, 19 * persp * Math.min(1.2, this.zoom)),
          });
        }
        projected.sort((a, b) => a.z - b.z);

        for (let i = 0; i < projected.length; i += 1) {
          const item = projected[i];
          const orn = item.orn;
          const isHover = this.hoveredOrnamentId === orn.id;
          const col = this.ornamentColors[orn.colorIdx % this.ornamentColors.length] || "#F5C451";
          const sway = isHover ? Math.sin(t * 10) * 0.16 : Math.sin(t * 2 + i) * 0.04;
          const drawR = item.r * (isHover ? 1.24 : 1.0);

          ctx.save();
          ctx.globalAlpha = (1 - this.morph * 1.8) * (1 - this.nebula * 1.8);
          ctx.translate(item.x, item.y);
          ctx.rotate(sway);

          // Warm radial halo
          const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, drawR * 1.6);
          halo.addColorStop(0, col + (isHover ? "AA" : "55"));
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 1.6, 0, Math.PI * 2);
          ctx.fill();

          // Genuine MIT SVG ornament sprite
          const sprite = this.svgSprites.get(orn.ornamentType % this.ornamentTypes.length);
          if (sprite) {
            ctx.drawImage(sprite, -drawR, -drawR, drawR * 2, drawR * 2);
          } else {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(0, 0, drawR * 0.72, 0, Math.PI * 2);
            ctx.fill();
          }

          // Floating subtle tag on hover or demo ornament
          if (isHover || orn.badge) {
            const label = orn.badge || `#${orn.seq}`;
            ctx.rotate(-sway);
            ctx.font = '600 10px "JetBrains Mono", monospace';
            const tw = ctx.measureText(label).width + 12;
            ctx.fillStyle = "rgba(10, 13, 21, 0.88)";
            ctx.beginPath();
            ctx.roundRect(-tw / 2, drawR + 4, tw, 18, 9);
            ctx.fill();
            ctx.strokeStyle = isHover ? "#F6C867" : "rgba(255,255,255,0.18)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = isHover ? "#F6C867" : "#F6F2E9";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, 0, drawR + 13);
          }
          ctx.restore();
          this.hitOrnaments.push({ x: item.x, y: item.y, r: drawR, ornament: orn });
        }
      }

      // 3D ASCII Fireworks
      if (this.fireworks.length) {
        for (let i = this.fireworks.length - 1; i >= 0; i -= 1) {
          const fw = this.fireworks[i];
          fw.x += fw.vx * dt;
          fw.y += fw.vy * dt;
          fw.vy += 210 * dt;
          fw.life -= fw.decay * dt;
          if (fw.life <= 0) {
            this.fireworks.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = Math.max(0, fw.life);
          ctx.fillStyle = fw.color;
          ctx.font = `700 ${Math.round(fw.size)}px "JetBrains Mono", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(fw.glyph, fw.x, fw.y);
          ctx.restore();
        }
      }

      // Scannable QR Plate Overlay
      if (this.morph > 0.72 && this.qrMatrix && this.qrMatrix.grid) {
        const a = Math.min(1, (this.morph - 0.72) / 0.28);
        const s = this.qrMatrix.size;
        const pad = Math.round(qrPlateSize * 0.11);
        const cell = (qrPlateSize - pad * 2) / s;
        const left = cx - qrPlateSize / 2;
        const top = cy - qrPlateSize / 2;

        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = "#FAF5EB";
        ctx.beginPath();
        ctx.roundRect(left, top, qrPlateSize, qrPlateSize, 22);
        ctx.fill();

        ctx.fillStyle = "#0B0D12";
        for (let r = 0; r < s; r += 1) {
          for (let c = 0; c < s; c += 1) {
            if (this.qrMatrix.grid[r * s + c] === 1) {
              ctx.fillRect(
                Math.floor(left + pad + c * cell),
                Math.floor(top + pad + r * cell),
                Math.ceil(cell),
                Math.ceil(cell)
              );
            }
          }
        }
        ctx.restore();
      }

      // CRT Phosphor Scanlines & Vignette Overlay
      if (isPhosphor) {
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        for (let y = 0; y < h; y += 3) {
          ctx.fillRect(0, y, w, 1);
        }
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,12,6,0.55)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  window.HohoTreeRenderer = HohoTreeRenderer;
})();
