/* Hoho.xo v3 — Grounded Arctic Night World, WebGL2 Instanced ASCII Tree,
 * PixelFX-Inspired 4x4 Bayer Ordered Dithering & CRT Warm-Up/Refresh Band/RGB Split,
 * Top-to-Bottom Tree Growth Bloom, 3D Explode Toy, Rocket Fireworks & 16 MIT SVG Ornaments.
 * Zero external dependencies. Respects prefers-reduced-motion & adaptive device scaling.
 */
(function () {
  const TREE_HEIGHT = 10;
  const TREE_BASE_RADIUS = 3.72;
  const ATLAS_GLYPHS = "@#%O*+=:-.~|✦";
  // 4x4 Bayer ordered dithering matrix (normalized via (v + 0.5) / 16)
  const BAYER_4X4 = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
  ];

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
    const clean = (hex || "#E8BE5A").replace("#", "");
    const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function buildCloud(qrMatrix, seedKey, lowPower) {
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

    const target = lowPower ? 2200 : 3600;
    const golden = 2.399963229728653;
    let attempts = 0;
    let lightCount = 0;
    while (pts.length < target && attempts < target * 6) {
      attempts += 1;
      const u = Math.max(0.002, Math.min(0.998, (pts.length + 0.5 + (rand() - 0.5) * 0.35) / target));
      const hFrac = Math.pow(u, 0.78);
      // Strictly clamped above y >= 1.48 so zero stray ASCII glyphs ever spill onto trunk, skirt, or gifts
      const y = 1.48 + hFrac * (TREE_HEIGHT - 1.65);
      const tierPhase = (hFrac * 5.0) % 1;
      const tierFactor = 0.66 + 0.34 * (1 - tierPhase);
      const maxR = TREE_BASE_RADIUS * 0.92 * (1 - hFrac * 0.93) * tierFactor;
      const radialBias = Math.pow(0.24 + 0.76 * rand(), 0.42);
      const r = maxR * radialBias;
      const theta = pts.length * golden + (rand() - 0.5) * 0.22;
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      const qrX = x / TREE_BASE_RADIUS;
      const qrZ = z / TREE_BASE_RADIUS;

      if (!isDark(qrX, qrZ) && rand() < 0.62) continue;

      const normA = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
      const isGarland = radialBias > 0.78 && Math.abs(((normA + hFrac * 3.5) % 1) - 0.5) < 0.048;
      const isLight = !isGarland && radialBias > 0.68 && hFrac > 0.06 && hFrac < 0.95 && rand() < 0.24;
      if (isLight) lightCount += 1;

      const nebR = 4.6 + rand() * 5.4;
      const nebPhi = Math.acos(2 * rand() - 1);
      const nebTh = rand() * Math.PI * 2;
      const expR = 7.5 + rand() * 9.5;
      pts.push({
        x, y, z, hFrac, qrX, qrZ,
        qrR: Math.min(1, Math.hypot(qrX, qrZ) / 1.42),
        nx: nebR * Math.sin(nebPhi) * Math.cos(nebTh),
        ny: 5.2 + nebR * Math.cos(nebPhi) * 0.85,
        nz: nebR * Math.sin(nebPhi) * Math.sin(nebTh),
        ex: x * 2.2 + Math.cos(theta) * expR,
        ey: y + (rand() - 0.4) * expR,
        ez: z * 2.2 + Math.sin(theta) * expR,
        kind: isGarland ? "garland" : isLight ? "light" : "foliage",
        shade: Math.min(3, Math.floor(rand() * 4)),
        lightIdx: Math.floor(rand() * 4),
        glyphIdx: isLight ? 12 : isGarland ? 10 : Math.floor(rand() * 10),
        phase: rand() * Math.PI * 2,
      });
    }

    // Trunk is now rendered as a sculpted layered walnut cone + festive tree skirt in _drawSolidConiferCore
    // (eliminates scattered vertical '|' pipe artifacts at the tree base).
    return { pts, lightCount };
  }

  // Crisp 16-bit Pixel-Art Layered Evergreen Sprite (96x124 virtual pixel grid, imageSmoothingEnabled = false)
  function buildPixelTreeSprite(theme, isPhosphor, shapeId = "classic", topperId = "star", showGarland = true) {
    const W = 96, H = 124;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };

    const cx = 48;
    const baseY = 114;
    const outline = isPhosphor ? "#031208" : "#0a1813";
    const dark = isPhosphor ? "#052612" : (theme.foliage[0] || "#143d2b");
    const mid = isPhosphor ? "#0d4d24" : (theme.foliage[1] || "#216144");
    const bright = isPhosphor ? "#1f8543" : (theme.foliage[2] || "#378f65");
    const hi = isPhosphor ? "#68e896" : (theme.foliage[3] || "#76e0a8");
    const snowHi = isPhosphor ? "#bbf7d0" : "#ffffff";
    const snowMid = isPhosphor ? "#86efac" : "#cfe0eb";
    const snowSh = isPhosphor ? "#227a43" : "#5a7499";
    const starCol = isPhosphor ? "#86efac" : (theme.star || "#ffe082");

    // 1. Pixel scalloped crimson-and-gold tree skirt
    for (let dy = -4; dy <= 4; dy += 1) {
      const rw = Math.round(Math.sqrt(Math.max(0, 1 - (dy * dy) / 22)) * 22);
      px(cx - rw, baseY + dy, isPhosphor ? "#0c3d1e" : (dy > 1 ? "#59131a" : "#9c2530"), rw * 2, 1);
      px(cx - rw, baseY + dy, isPhosphor ? "#4ade80" : "#e8be5a", 1, 1);
      px(cx + rw - 1, baseY + dy, isPhosphor ? "#4ade80" : "#e8be5a", 1, 1);
    }
    px(cx - 19, baseY + 4, isPhosphor ? "#4ade80" : "#e8be5a", 38, 1);

    // 2. Crisp pixel-art tapered walnut trunk
    for (let y = 96; y <= baseY; y += 1) {
      const t = (y - 96) / (baseY - 96);
      const hw = Math.round(4 + t * 2.4);
      px(cx - hw, y, isPhosphor ? "#041c0d" : "#26150c", hw * 2, 1);
      px(cx - hw + 1, y, isPhosphor ? "#0a361a" : "#4d2d1b", hw * 2 - 2, 1);
      px(cx - hw + 2, y, isPhosphor ? "#15592e" : "#73472c", Math.max(2, hw - 1), 1);
      if (y % 4 === 0) px(cx + 1, y, isPhosphor ? "#041c0d" : "#2b180e", 1, 2);
    }

    // 3. Shape-aware overlapping stair-stepped pixel-art pine bough tiers
    const shapeMult = shapeId === "spire" ? 0.78 : shapeId === "wide" ? 1.14 : shapeId === "layered" ? 1.04 : 1.0;
    const baseTiers = shapeId === "layered"
      ? [
          { yTop: 76, yBot: 103, halfW: 40, lobes: 8 },
          { yTop: 62, yBot: 86, halfW: 34, lobes: 7 },
          { yTop: 48, yBot: 70, halfW: 28, lobes: 6 },
          { yTop: 35, yBot: 55, halfW: 22, lobes: 5 },
          { yTop: 23, yBot: 41, halfW: 15, lobes: 4 },
          { yTop: 12, yBot: 28, halfW: 9, lobes: 3 },
        ]
      : [
          { yTop: 72, yBot: 102, halfW: 39, lobes: 7 },
          { yTop: 55, yBot: 84, halfW: 33, lobes: 6 },
          { yTop: 40, yBot: 67, halfW: 26, lobes: 5 },
          { yTop: 26, yBot: 50, halfW: 19, lobes: 4 },
          { yTop: 12, yBot: 34, halfW: 12, lobes: 3 },
        ];
    const tiers = baseTiers.map((tr) => ({
      ...tr,
      halfW: Math.min(44, Math.max(8, Math.round(tr.halfW * shapeMult))),
    }));

    tiers.forEach((tier, ti) => {
      const h = tier.yBot - tier.yTop;
      // Under-bough ambient occlusion shadow band
      for (let x = -tier.halfW + 3; x <= tier.halfW - 3; x += 1) {
        const sc = Math.round(Math.abs(Math.sin((x / Math.max(1, tier.halfW)) * tier.lobes * 1.4)) * 2.5);
        px(cx + x, tier.yBot + sc + 1, outline, 1, 2);
      }
      for (let y = tier.yTop; y <= tier.yBot; y += 1) {
        const frac = (y - tier.yTop) / Math.max(1, h);
        const wAtY = Math.max(1, Math.round((0.14 + 0.86 * Math.pow(frac, 0.86)) * tier.halfW));
        for (let dx = -wAtY; dx <= wAtY; dx += 1) {
          const nx = dx / Math.max(1, wAtY);
          const scallop = frac > 0.78 ? Math.round(Math.abs(Math.sin(nx * tier.lobes * Math.PI * 0.5)) * 2.4) : 0;
          const py = y + scallop;
          if (Math.abs(dx) === wAtY) {
            px(cx + dx, py, outline, 1, 1);
            continue;
          }
          const dither = ((dx + py) & 1) === 0;
          let col = mid;
          if (nx < -0.25 && frac < 0.65) col = dither ? hi : bright;
          else if (nx < 0.18 && frac < 0.78) col = dither ? bright : mid;
          else if (nx > 0.42 || frac > 0.86) col = dither ? dark : outline;
          else col = dither ? mid : dark;
          px(cx + dx, py, col, 1, 1);
        }
      }
      if (ti < tiers.length) {
        const snowY = tier.yBot - 2;
        for (let dx = -tier.halfW + 2; dx <= tier.halfW - 2; dx += 1) {
          const wave = Math.sin((dx / Math.max(1, tier.halfW)) * tier.lobes * Math.PI * 0.55);
          if (wave > 0.25) {
            px(cx + dx, snowY - 1, snowHi, 1, 1);
            px(cx + dx, snowY, snowMid, 1, 1);
            px(cx + dx, snowY + 1, snowSh, 1, 1);
          }
        }
      }
    });

    // 4. Draped golden pixel-art garland arcs across tiers
    if (showGarland) {
      const garCol = isPhosphor ? "#86efac" : (theme.garland || "#e8be5a");
      [31, 46, 63, 80, 96].forEach((gy, gi) => {
        const span = Math.round((9 + gi * 6.5) * shapeMult);
        for (let x = -span; x <= span; x += 2) {
          const u = x / Math.max(1, span);
          const droop = Math.round((1 - u * u) * 3.5);
          px(cx + Math.round(x), gy + droop, garCol, 2, 1);
        }
      });
    }

    // 4b. Selectable 16-bit Pixel Tree Topper (star | angel | bow | snowflake | crown)
    if (topperId === "bow") {
      const bowCol = isPhosphor ? "#4ade80" : "#e11d48";
      const bowHi = isPhosphor ? "#bbf7d0" : "#fda4af";
      px(cx - 6, 8, bowCol, 5, 4);
      px(cx + 2, 8, bowCol, 5, 4);
      px(cx - 5, 9, bowHi, 2, 2);
      px(cx + 3, 9, bowHi, 2, 2);
      px(cx - 1, 9, starCol, 3, 3);
      px(cx - 3, 12, bowCol, 2, 4);
      px(cx + 2, 12, bowCol, 2, 4);
    } else if (topperId === "snowflake") {
      const ice = isPhosphor ? "#bbf7d0" : "#e0f2fe";
      px(cx, 4, ice, 1, 11);
      px(cx - 5, 9, ice, 11, 1);
      px(cx - 3, 6, ice, 1, 1); px(cx + 3, 6, ice, 1, 1);
      px(cx - 3, 12, ice, 1, 1); px(cx + 3, 12, ice, 1, 1);
      px(cx - 1, 8, "#ffffff", 3, 3);
    } else if (topperId === "crown") {
      px(cx - 5, 8, starCol, 11, 5);
      px(cx - 5, 6, starCol, 2, 2);
      px(cx - 1, 5, starCol, 3, 3);
      px(cx + 4, 6, starCol, 2, 2);
      px(cx - 3, 10, "#e11d48", 2, 2);
      px(cx + 2, 10, "#38bdf8", 2, 2);
    } else if (topperId === "angel") {
      px(cx - 2, 3, starCol, 5, 1); // halo
      px(cx - 1, 5, "#fde68a", 3, 3); // head
      px(cx - 6, 8, "#f8fafc", 4, 3); // left wing
      px(cx + 3, 8, "#f8fafc", 4, 3); // right wing
      px(cx - 2, 8, "#fef3c7", 5, 5); // robe
    } else {
      // Classic Pixel Golden Star
      px(cx, 3, starCol, 1, 11);
      px(cx - 5, 8, starCol, 11, 1);
      px(cx - 2, 6, starCol, 5, 5);
      px(cx - 1, 7, "#fffdf0", 3, 3);
    }

    // 5. Cute pixel-art wrapped gift boxes sitting cleanly IN FRONT of the tree skirt
    const drawGift = (gx, gy, gw, gh, bodyCol, shadeCol, ribCol) => {
      px(gx - 1, gy - 1, outline, gw + 2, gh + 2);
      px(gx, gy, bodyCol, gw, gh);
      px(gx + Math.floor(gw * 0.6), gy, shadeCol, Math.ceil(gw * 0.4), gh);
      px(gx + Math.floor(gw / 2) - 1, gy, ribCol, 2, gh);
      px(gx, gy + Math.floor(gh / 2), ribCol, gw, 2);
      px(gx + Math.floor(gw / 2) - 2, gy - 2, ribCol, 2, 2);
      px(gx + Math.floor(gw / 2) + 1, gy - 2, ribCol, 2, 2);
    };
    drawGift(cx - 22, baseY - 4, 11, 9, isPhosphor ? "#15803d" : "#c53b41", isPhosphor ? "#0f5428" : "#8c2026", "#f5c451");
    drawGift(cx + 10, baseY - 3, 10, 8, isPhosphor ? "#166534" : "#2a6d50", isPhosphor ? "#0d4021" : "#1a4a36", "#faf5eb");
    drawGift(cx - 5, baseY - 2, 9, 7, isPhosphor ? "#22c55e" : "#e8be5a", isPhosphor ? "#15803d" : "#b88a28", "#c53b41");

    return c;
  }

  // Handcrafted 16x14 Pixel Cat Sprites ("Mochi") & 14x9 Milk Bowl (empty / full)
  function buildPixelCatSprites() {
    const make = (w, h, rows, pal) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x += 1) {
          const ch = row[x];
          if (ch !== "." && pal[ch]) {
            g.fillStyle = pal[ch];
            g.fillRect(x, y, 1, 1);
          }
        }
      });
      return c;
    };

    const catPal = {
      K: "#1b141a", // dark outline / eyes
      W: "#fff7ea", // warm cream fur
      S: "#e8d5bc", // soft cream shadow
      G: "#e39652", // ginger tabby patch
      P: "#f4a6b8", // pink inner ear / nose
      R: "#c53b41", // cozy holiday red scarf
      Y: "#f5c451", // scarf gold trim
    };

    const sit = make(16, 14, [
      "....K....K......",
      "...KPK..KPK.....",
      "...KGGKKWWK.....",
      "..KWWGWWWWWK....",
      "..KWKWWWWKWK....",
      "..KWWWPWWWWK....",
      "...KRRRRRRK.....",
      "..KWWYRRWWWK..K.",
      "..KWWWWWWWWK.KCK".replace("C", "G"),
      "..KWWWWWSWWKKWK.",
      "..KWWWWWSWWWWW..",
      "..KWWK..KWWKK...",
      "...KK....KK.....",
      "................",
    ], catPal);

    const blink = make(16, 14, [
      "....K....K......",
      "...KPK..KPK.....",
      "...KGGKKWWK.....",
      "..KWWGWWWWWK....",
      "..KWWWWWWWWK....",
      "..KWWWPWWWWK....",
      "...KRRRRRRK.....",
      "..KWWYRRWWWK..K.",
      "..KWWWWWWWWK.KGK",
      "..KWWWWWSWWKKWK.",
      "..KWWWWWSWWWWW..",
      "..KWWK..KWWKK...",
      "...KK....KK.....",
      "................",
    ], catPal);

    const walk1 = make(16, 14, [
      "..........K..K..",
      ".........KPKKPK.",
      ".........KGGWWK.",
      ".K......KWWGWWWK",
      "KGK.....KWWKWWKW",
      ".KWK....KWWWWPWK",
      "..KWWKKKKRRRRRK.",
      "..KWWGGWWWWYRWK.",
      "..KWWWWWWWWWWWK.",
      "..KWWWSWWWSWWWK.",
      "..KWK.KWK..KWK..",
      ".KWK...KK...KWK.",
      "..K..........K..",
      "................",
    ], catPal);

    const walk2 = make(16, 14, [
      "..........K..K..",
      ".........KPKKPK.",
      ".........KGGWWK.",
      "..K.....KWWGWWWK",
      ".KGK....KWWKWWKW",
      "..KWK...KWWWWPWK",
      "..KWWKKKKRRRRRK.",
      "..KWWGGWWWWYRWK.",
      "..KWWWWWWWWWWWK.",
      "..KWWWSWWWSWWWK.",
      "...KWK.KWK.KWK..",
      "...KWK..KK.KWK..",
      "....K.......K...",
      "................",
    ], catPal);

    const drink1 = make(16, 14, [
      "................",
      "................",
      ".K..............",
      "KGK....KKKK.....",
      ".KWK..KWWWWK....",
      "..KWWKWWGGWWK...",
      "..KWWWWWWWWWWK..",
      "..KWWWWWSWRRRK..",
      "..KWWWWWWKWWPK..",
      "...KWK..KWKWWK..",
      "...KWK..KWKPK...",
      "....K....K......",
      "................",
      "................",
    ], catPal);

    const drink2 = make(16, 14, [
      "................",
      "................",
      "..K.............",
      ".KGK...KKKK.....",
      "..KWK.KWWWWK....",
      "..KWWKWWGGWWK...",
      "..KWWWWWWWWWWK..",
      "..KWWWWWSWRRRK..",
      "..KWWWWWWKWWWK..",
      "...KWK..KWKWP...",
      "...KWK..KWK.....",
      "....K....K......",
      "................",
      "................",
    ], catPal);

    const bowlPal = {
      K: "#141926",
      B: "#7aa2c9",
      L: "#b8d4ee",
      D: "#466382",
      M: "#fffdf8",
      C: "#e8eef5",
      Y: "#f5c451",
    };

    const bowlEmpty = make(14, 9, [
      "..............",
      "..............",
      "..KKKKKKKKKK..",
      ".KDDDDDDDDDDK.",
      ".KBLBBBBBBBKK.",
      ".KBLLBBYBBBDK.",
      "..KBBBBBBBDK..",
      "...KKKKKKKK...",
      "..............",
    ], bowlPal);

    const bowlFull = make(14, 9, [
      "..............",
      "...MMMMMMMM...",
      "..KMMMMMMMMK..",
      ".KMMCMMMMMMMK.",
      ".KBLBBBBBBBKK.",
      ".KBLLBBYBBBDK.",
      "..KBBBBBBBDK..",
      "...KKKKKKKK...",
      "..............",
    ], bowlPal);

    return { sit, blink, walk1, walk2, drink1, drink2, bowlEmpty, bowlFull };
  }

  // Handcrafted 16-bit Top-Down Pixel Evergreen Wreath Sprite (96x96) for Top View
  function buildPixelTreeTopSprite(theme, isPhosphor) {
    const S = 96;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    const cx = 48, cy = 48;
    const outline = isPhosphor ? "#031208" : "#0a1813";
    const dark = isPhosphor ? "#052612" : (theme.foliage[0] || "#143d2b");
    const mid = isPhosphor ? "#0d4d24" : (theme.foliage[1] || "#216144");
    const bright = isPhosphor ? "#1f8543" : (theme.foliage[2] || "#378f65");
    const hi = isPhosphor ? "#68e896" : (theme.foliage[3] || "#76e0a8");
    const snow = isPhosphor ? "#bbf7d0" : "#e6f2fa";
    const starCol = isPhosphor ? "#86efac" : (theme.star || "#ffe082");

    const rings = [
      { r: 42, lobes: 14, base: dark, edge: mid },
      { r: 33, lobes: 12, base: mid, edge: bright },
      { r: 24, lobes: 10, base: bright, edge: hi },
      { r: 15, lobes: 8, base: mid, edge: hi },
      { r: 8, lobes: 6, base: bright, edge: hi },
    ];
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        const dx = x - cx, dy = y - cy;
        const d = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        for (let ri = rings.length - 1; ri >= 0; ri -= 1) {
          const ring = rings[ri];
          const maxR = ring.r + Math.sin(ang * ring.lobes + ri * 0.9) * 3.2;
          if (d <= maxR) {
            if (d > maxR - 1.4) {
              g.fillStyle = outline;
            } else if (d > maxR - 3.2 && Math.sin(ang * ring.lobes * 0.5) > 0.35) {
              g.fillStyle = snow;
            } else {
              const lit = dx * -0.7 + dy * -0.7 > 0;
              const dither = ((x + y) & 1) === 0;
              g.fillStyle = lit ? (dither ? ring.edge : ring.base) : (dither ? ring.base : dark);
            }
            g.fillRect(x, y, 1, 1);
            break;
          }
        }
      }
    }
    // Pixel golden star topper right in center
    g.fillStyle = starCol;
    g.fillRect(cx - 1, cy - 6, 3, 13);
    g.fillRect(cx - 6, cy - 1, 13, 3);
    g.fillRect(cx - 3, cy - 3, 7, 7);
    g.fillStyle = "#fff9e0";
    g.fillRect(cx - 1, cy - 1, 3, 3);
    return c;
  }

  function createGlyphAtlasCanvas() {
    const cell = 32;
    const c = document.createElement("canvas");
    c.width = cell * ATLAS_GLYPHS.length;
    c.height = cell;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#ffffff";
    // Pure crisp square pixel-voxel tiles + pixel star sparkles (no messy ASCII letter static!)
    for (let i = 0; i < ATLAS_GLYPHS.length; i += 1) {
      const x0 = i * cell;
      if (i === 12) {
        // Crisp 16-bit pixel starlight sparkle for fairy lights
        ctx.fillRect(x0 + 13, 5, 6, 22);
        ctx.fillRect(x0 + 5, 13, 22, 6);
        ctx.fillRect(x0 + 10, 10, 12, 12);
      } else if (i === 10) {
        // Crisp pixel garland bead
        ctx.fillRect(x0 + 9, 9, 14, 14);
      } else {
        // Crisp solid square pixel block
        const pad = 6 + (i % 3) * 2;
        ctx.fillRect(x0 + pad, pad, cell - pad * 2, cell - pad * 2);
      }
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
      this.ornamentColors = this.opts.ornamentColors || ["#E8BE5A"];
      this.themeId = "fairy";
      this.scenery = "aurora"; // aurora | cabin | city | forest | village | lake | hearth | dusk
      this.viewMode = "front";
      this.shaderMode = "ascii"; // "ascii" | "bayer" | "phosphor" | "nebula" | "dim"
      this.showSnow = true;
      this.snowDensity = 1.0;
      this.paused = false;
      this.hearthOn = false;
      this.showGarland = true;
      this.showOrnaments = true;
      this.ornaments = [];
      this.qrMatrix = null;
      this.seedKey = "hoho";
      this.milkCount = 0;
      this.topperId = "star";
      this.shapeId = "classic";
      this.pixelTreeCache = new Map();
      this.catSprites = buildPixelCatSprites();
      this.cat = {
        offsetX: -168,
        dir: 1,
        state: "sit", // "walk" | "sit" | "drink"
        timer: 3.2,
        targetX: -168,
        hearts: [],
        hovered: false,
        jumpY: 0,
        jumpV: 0,
        bubbleText: "",
        bubbleTimer: 0,
        autoTalkTimer: 3.4,
        petCount: 0,
        lastPetAt: 0,
      };
      this.catHit = { x: -999, y: -999, r: 28 };
      this.bowlHit = { x: -999, y: -999, r: 24 };
      this.ornPendulums = new Map();

      const urlSeed = typeof window !== "undefined" && window.location
        ? new URLSearchParams(window.location.search).get("seed")
        : null;
      this.sceneSeed = urlSeed || "hoho";
      this._motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
      this.reducedMotion = Boolean(this._motionQuery && this._motionQuery.matches);
      if (this._motionQuery && this._motionQuery.addEventListener) {
        this._motionQuery.addEventListener("change", (ev) => {
          this.reducedMotion = ev.matches;
          if (ev.matches) this.growProgress = 1;
        });
      }
      this.lowPower = Boolean(
        (window.matchMedia && window.matchMedia("(max-width: 700px), (pointer: coarse)").matches) ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
      );

      const built = buildCloud(null, this.sceneSeed, this.lowPower);
      this.cloud = built.pts;
      this.lightCount = built.lightCount;

      this.svgSprites = new Map();
      this._ornLoading = new Set();
      // Lazy-load only core tree sprites initially (star, gift, snowman) — active ornament SVGs load on demand
      this._ensureOrnamentSprite(1);
      this._ensureOrnamentSprite(4);
      this._ensureOrnamentSprite(10);

      this.propSprites = new Map();
      this._propLoading = new Set();
      this._ensurePropsForScenery(this.scenery);

      this.embers = Array.from({ length: 28 }, (_, i) => ({
        x: 0.12 + ((i * 137) % 760) / 1000,
        y: 0.65 + ((i * 211) % 350) / 1000,
        r: 1.4 + (i % 4) * 0.85,
        vy: 0.055 + (i % 5) * 0.02,
        phase: i * 1.17,
      }));

      this.rotY = 0;
      this.tiltX = 0.07;
      this.zoom = 1.0;
      this.morph = 0;
      this.nebula = 0;
      this.growProgress = this.reducedMotion ? 1 : 0;
      this.explodeTimer = 0; // >0 when Elevate-North-style Explode animation runs
      this.crtWarmup = 0;    // PixelFX CRT power-on flash decay (1 -> 0)
      this.glitchBurst = 0;  // PixelFX RGB-split burst (1 -> 0)

      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.mouseX = -999;
      this.mouseY = -999;
      this.hoveredOrnamentId = null;
      this.hitOrnaments = [];
      this.starHit = { x: 0, y: 0, r: 30 };
      this.fireworks = [];
      this.rockets = [];
      this.dropAnim = null;

      // Telemetry FPS tracking
      this._fpsFrames = 0;
      this._fpsLast = performance.now();
      this.fps = 60;

      const snowCount = this.lowPower ? 64 : 110;
      this.snow = Array.from({ length: snowCount }, (_, i) => ({
        x: ((i * 73) % 1000) / 1000,
        y: ((i * 197) % 1000) / 1000,
        r: 0.85 + (i % 4) * 0.7,
        vy: 0.026 + (i % 6) * 0.013,
        vx: ((i % 7) - 3) * 0.007,
        alpha: 0.22 + (i % 5) * 0.13,
      }));

      this.webgl = null;
      try {
        this.webgl = new WebGL2InstancedLayer(9600);
        this.backend = "webgl2";
      } catch (_) {
        this.backend = "canvas2d";
      }

      this._bindPointer();
      this._resize();
      this._ro = new ResizeObserver(() => this._resize());
      this._ro.observe(this.canvas.parentElement || this.canvas);

      this._running = true;
      this._pausedHidden = false;
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", () => {
          this._pausedHidden = document.hidden;
          this._lastT = performance.now();
        });
      }
      this._lastT = performance.now();
      this._loop = (t) => {
        if (!this._running) return;
        if (this._pausedHidden || document.hidden) {
          this._lastT = t;
          requestAnimationFrame(this._loop);
          return;
        }
        const dt = Math.min(0.05, (t - this._lastT) / 1000);
        this._lastT = t;
        this._fpsFrames += 1;
        if (t - this._fpsLast >= 500) {
          this.fps = Math.round((this._fpsFrames * 1000) / (t - this._fpsLast));
          this._fpsFrames = 0;
          this._fpsLast = t;
          if (this.opts.onTelemetry) {
            this.opts.onTelemetry({
              fps: this.fps,
              glyphs: Math.round(this.cloud.length * this.growProgress),
              lights: this.lightCount,
              backend: this.backend,
            });
          }
        }
        this._draw(t / 1000, dt);
        requestAnimationFrame(this._loop);
      };
      requestAnimationFrame(this._loop);
    }

    _resize() {
      const parent = this.canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.5 : 2);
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
      const activePointers = new Map();
      let ptrPinchDist = 0;
      let ptrPinchZoom = this.zoom;
      let lastTapTime = 0;
      if (this.webgl && this.webgl.canvas) {
        this.webgl.canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          this.webgl = null;
          this.backend = "canvas2d";
        });
      }
      this.canvas.addEventListener("pointerdown", (e) => {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 2) {
          const pts = Array.from(activePointers.values());
          ptrPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          ptrPinchZoom = this.zoom;
          this.dragging = false;
          return;
        }
        this.dragging = true;
        moved = false;
        downX = this.lastX = e.clientX;
        downY = this.lastY = e.clientY;
        this.canvas.setPointerCapture(e.pointerId);
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (activePointers.has(e.pointerId)) {
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePointers.size === 2 && ptrPinchDist > 10) {
            const pts = Array.from(activePointers.values());
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            this.setZoom(ptrPinchZoom * (dist / ptrPinchDist));
            return;
          }
        }
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left;
        this.mouseY = e.clientY - rect.top;

        if (!this.dragging) {
          let hit = null;
          for (let i = this.hitOrnaments.length - 1; i >= 0; i -= 1) {
            const h = this.hitOrnaments[i];
            const hitCircle = Math.hypot(this.mouseX - h.x, this.mouseY - h.y) <= h.r + 8;
            const hitLabel = h.labelRect &&
              this.mouseX >= h.labelRect.x && this.mouseX <= h.labelRect.x + h.labelRect.w &&
              this.mouseY >= h.labelRect.y && this.mouseY <= h.labelRect.y + h.labelRect.h;
            if (hitCircle || hitLabel) {
              hit = h.ornament.id;
              break;
            }
          }
          this.hoveredOrnamentId = hit;
          const overStar = Math.hypot(this.mouseX - this.starHit.x, this.mouseY - this.starHit.y) <= this.starHit.r;
          const overCat = Math.hypot(this.mouseX - this.catHit.x, this.mouseY - this.catHit.y) <= this.catHit.r + 8;
          const overBowl = Math.hypot(this.mouseX - this.bowlHit.x, this.mouseY - this.bowlHit.y) <= this.bowlHit.r + 8;
          this.cat.hovered = Boolean(overCat || overBowl);
          this.canvas.style.cursor = hit || overStar || overCat || overBowl ? "pointer" : "grab";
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
      this.canvas.addEventListener("pointercancel", (e) => {
        activePointers.delete(e.pointerId);
        this.dragging = false;
      });
      this.canvas.addEventListener("pointerup", (e) => {
        activePointers.delete(e.pointerId);
        this.dragging = false;
        try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
        if (moved) return;
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        for (let i = this.hitOrnaments.length - 1; i >= 0; i -= 1) {
          const h = this.hitOrnaments[i];
          const hitCircle = Math.hypot(cx - h.x, cy - h.y) <= h.r + 10;
          const hitLabel = h.labelRect &&
            cx >= h.labelRect.x - 4 && cx <= h.labelRect.x + h.labelRect.w + 4 &&
            cy >= h.labelRect.y - 4 && cy <= h.labelRect.y + h.labelRect.h + 4;
          if (hitCircle || hitLabel) {
            this.launchFirework(h.x, h.y, "#E8BE5A", 20);
            if (this.opts.onOrnamentClick) this.opts.onOrnamentClick(h.ornament);
            return;
          }
        }
        const hitBowl = Math.hypot(cx - this.bowlHit.x, cy - this.bowlHit.y) <= this.bowlHit.r + 10;
        const hitCat = Math.hypot(cx - this.catHit.x, cy - this.catHit.y) <= this.catHit.r + 10;
        if (hitBowl) {
          this.cat.hearts.push({ x: this.bowlHit.x, y: this.bowlHit.y - 16, life: 1.0 });
          if (this.opts.onCatClick) this.opts.onCatClick();
          return;
        }
        if (hitCat) {
          this.petMochi();
          return;
        }
        if (Math.hypot(cx - this.starHit.x, cy - this.starHit.y) <= this.starHit.r + 8) {
          this.launchRocketFirework(this.starHit.x, this.starHit.y);
          if (window.HohoAudio) window.HohoAudio.playCue("firework");
          if (this.opts.onStarClick) this.opts.onStarClick();
          return;
        }
        // Subtle celebratory sparkle on empty-sky tap (double-tap launches holiday fireworks!)
        const nowTap = performance.now();
        if (nowTap - lastTapTime < 340) {
          this.launchRocketFirework(cx, cy);
          if (window.HohoAudio) window.HohoAudio.playCue("firework");
          lastTapTime = 0;
          return;
        }
        lastTapTime = nowTap;
        const th = this.themes[this.themeId];
        this.launchFirework(cx, cy, (th && th.swatch) || "#E8BE5A", 14);
      });
      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.setZoom(this.zoom + (e.deltaY > 0 ? -0.1 : 0.1));
      }, { passive: false });

      // Two-finger mobile pinch-to-zoom
      let pinchStartDist = 0;
      let pinchStartZoom = 1;
      this.canvas.addEventListener("touchstart", (e) => {
        if (e.touches.length === 2) {
          pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          pinchStartZoom = this.zoom;
        }
      }, { passive: true });
      this.canvas.addEventListener("touchmove", (e) => {
        if (e.touches.length === 2 && pinchStartDist > 10) {
          e.preventDefault();
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          this.setZoom(pinchStartZoom * (d / pinchStartDist));
        }
      }, { passive: false });
    }

    setPaused(flag) {
      this.paused = Boolean(flag);
    }

    setHearthGlow(flag) {
      this.hearthOn = Boolean(flag);
    }

    setMilkCount(count) {
      this.milkCount = Math.max(0, Number(count) || 0);
    }

    setTopper(topperId) {
      this.topperId = topperId || "star";
    }

    setShape(shapeId) {
      this.shapeId = shapeId || "classic";
    }

    sayMochi(text, seconds = 4.6) {
      this.cat.bubbleText = text;
      this.cat.bubbleTimer = seconds;
    }

    petMochi() {
      const now = performance.now();
      const quickSecondTap = now - this.cat.lastPetAt < 1800 && this.cat.petCount > 0;
      this.cat.lastPetAt = now;
      this.cat.petCount += 1;
      this.cat.jumpV = -125;
      this.cat.hearts.push(
        { x: this.catHit.x - 8, y: this.catHit.y - 18, life: 1.0 },
        { x: this.catHit.x + 8, y: this.catHit.y - 24, life: 1.0 },
        { x: this.catHit.x, y: this.catHit.y - 30, life: 1.0 }
      );
      if (window.HohoAudio) window.HohoAudio.playCue("open");
      if (quickSecondTap && this.opts.onCatClick) {
        this.opts.onCatClick();
        return;
      }
      if (window.HohoMochiDialogues && window.HohoMochiDialogues.next && this.cat.petCount % 3 !== 0) {
        this.sayMochi(window.HohoMochiDialogues.next(), 4.8);
        return;
      }
      const pool = this.milkCount > 0
        ? [
            "*purrrrr* warm milk makes me so happy! ♥",
            "thank you milk sponsors! tap bowl to see!",
            "mrrp~ my whiskers smell like warm milk!",
          ]
        : [
            "*purrrrr* right behind the ears! ♥",
            "meow~ my milk bowl is empty... tap bowl!",
            "one warm Ko-fi fills my little milk bowl!",
          ];
      this.sayMochi(pool[this.cat.petCount % pool.length], 4.4);
    }

    _ensureOrnamentSprite(idx) {
      if (!this.ornamentTypes.length) return;
      const safeIdx = ((idx % this.ornamentTypes.length) + this.ornamentTypes.length) % this.ornamentTypes.length;
      if (this.svgSprites.has(safeIdx) || this._ornLoading.has(safeIdx)) return;
      const o = this.ornamentTypes[safeIdx];
      if (!o || !o.svg) return;
      this._ornLoading.add(safeIdx);
      const img = new Image();
      img.decoding = "async";
      img.src = o.svg;
      img.onload = () => this.svgSprites.set(safeIdx, img);
    }

    setSnowDensity(val) {
      const n = Number(val);
      this.snowDensity = Number.isFinite(n) ? Math.max(0, Math.min(2, n)) : 1.0;
    }

    triggerExplode() {
      if (this.reducedMotion) return;
      this.explodeTimer = 2.4;
      this.glitchBurst = 0.85;
      this.launchFirework(this.cssW * 0.5, this.cssH * 0.48, "#E8BE5A", 48);
      this.sayMochi("eep! snowy pixel burst! ❄", 3.0);
      if (window.HohoAudio) window.HohoAudio.playCue("firework");
    }

    launchRocketFirework(targetX, targetY) {
      const tx = typeof targetX === "number" ? targetX : this.cssW * (0.28 + Math.random() * 0.44);
      const ty = typeof targetY === "number" ? targetY : this.cssH * (0.16 + Math.random() * 0.24);
      this.sayMochi("woah! sparkly sky lights! ✦", 3.0);
      this.rockets.push({
        x: tx + (Math.random() - 0.5) * 40,
        y: this.cssH * 0.9,
        tx, ty,
        progress: 0,
      });
    }

    launchFirework(x, y, color, count = 36) {
      const glyphs = ["✦", "★", "*", "+", "·", "o"];
      const palette = [color || "#E8BE5A", "#7EF0B4", "#F87171", "#93C5FD", "#FFF2C2"];
      for (let i = 0; i < count; i += 1) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const spd = 75 + Math.random() * 195;
        this.fireworks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 1.0,
          decay: 0.72 + Math.random() * 0.5,
          glyph: glyphs[i % glyphs.length],
          color: palette[i % palette.length],
          size: 11 + Math.random() * 9,
        });
      }
    }

    triggerLiveDrop(ornament) {
      this.dropAnim = { id: ornament.id, progress: 0 };
      this.launchRocketFirework(this.cssW * 0.5, this.cssH * 0.24);
    }

    _ensurePropsForScenery(sc) {
      const map = {
        aurora: ["sleigh"],
        cabin: ["snowy-house"],
        forest: ["sleigh", "reindeer"],
        village: ["snowy-house"],
        hearth: ["fireplace", "candle", "hot-chocolate"],
        dusk: ["candle"],
      };
      (map[sc] || []).forEach((name) => {
        if (this.propSprites.has(name) || this._propLoading.has(name)) return;
        this._propLoading.add(name);
        const img = new Image();
        img.decoding = "async";
        img.src = `/assets/props/${name}.svg`;
        img.onload = () => this.propSprites.set(name, img);
      });
    }

    setQuality(mode) {
      const nextLow = mode === "low" ? true : mode === "high" ? false : Boolean(
        (window.matchMedia && window.matchMedia("(max-width: 700px), (pointer: coarse)").matches) ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
      );
      if (nextLow !== this.lowPower) {
        this.lowPower = nextLow;
        const built = buildCloud(this.qrMatrix, "hoho", this.lowPower);
        this.cloud = built.pts;
        this.lightCount = built.lightCount;
        this._resize();
      }
    }

    setState(patch) {
      if (patch.themeId && this.themes[patch.themeId]) {
        if (patch.themeId !== this.themeId && !this.reducedMotion) this.growProgress = 0.05;
        this.themeId = patch.themeId;
      }
      if (patch.scenery) {
        this.scenery = patch.scenery;
        this._ensurePropsForScenery(patch.scenery);
      }
      if (patch.viewMode) this.viewMode = patch.viewMode;
      if (patch.shaderMode) {
        if (patch.shaderMode === "phosphor" && this.shaderMode !== "phosphor") {
          this.crtWarmup = 1.0;
          this.glitchBurst = 0.65;
        }
        this.shaderMode = patch.shaderMode;
      }
      if (typeof patch.showSnow === "boolean") this.showSnow = patch.showSnow;
      if (typeof patch.showGarland === "boolean") this.showGarland = patch.showGarland;
      if (typeof patch.showOrnaments === "boolean") this.showOrnaments = patch.showOrnaments;
      if (Array.isArray(patch.ornaments)) {
        this.ornaments = patch.ornaments;
        this.ornaments.forEach((o) => this._ensureOrnamentSprite(o.ornamentType || 0));
      }
      if (patch.seedKey) this.seedKey = patch.seedKey;
      if (patch.qrMatrix && patch.qrMatrix !== this.qrMatrix) {
        this.qrMatrix = patch.qrMatrix;
        const built = buildCloud(this.qrMatrix, patch.seedKey || "hoho", this.lowPower);
        this.cloud = built.pts;
        this.lightCount = built.lightCount;
      }
    }

    setZoom(z) {
      this.zoom = Math.max(0.65, Math.min(2.1, z));
      if (this.opts.onZoomChange) this.opts.onZoomChange(this.zoom);
    }

    resetCamera() {
      this.rotY = 0;
      this.tiltX = 0.07;
      this.setZoom(1.0);
    }

    // 8 Distinct Holiday Environments locked to the exact 3D projected tree base (zoom & tilt safe)
    _drawWorld(ctx, w, h, t, theme, cam) {
      const dimMul = this.shaderMode === "dim" ? 0.42 : 1.0;
      const isPhosphor = this.shaderMode === "phosphor";
      const sc = this.scenery || "aurora";
      const baseX = cam.cx;
      const baseY = cam.baseY;
      const gs = cam.groundScale;

      // 1. Environment Sky Gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (isPhosphor) {
        bg.addColorStop(0, "#030b06");
        bg.addColorStop(0.62, "#05140b");
        bg.addColorStop(1, "#040d07");
      } else if (sc === "cabin") {
        bg.addColorStop(0, "#0d0a14");
        bg.addColorStop(0.55, "#1b1420");
        bg.addColorStop(1, "#18100d");
      } else if (sc === "city") {
        bg.addColorStop(0, "#050712");
        bg.addColorStop(0.6, "#0d1428");
        bg.addColorStop(1, "#090c16");
      } else if (sc === "forest") {
        bg.addColorStop(0, "#040b0c");
        bg.addColorStop(0.58, "#081b1a");
        bg.addColorStop(1, "#050d0c");
      } else if (sc === "village") {
        bg.addColorStop(0, "#081020");
        bg.addColorStop(0.6, "#14223a");
        bg.addColorStop(1, "#090e1a");
      } else if (sc === "lake") {
        bg.addColorStop(0, "#040914");
        bg.addColorStop(0.56, "#0a1c2e");
        bg.addColorStop(1, "#06101c");
      } else if (sc === "hearth") {
        bg.addColorStop(0, "#140b0a");
        bg.addColorStop(0.58, "#22120f");
        bg.addColorStop(1, "#120907");
      } else if (sc === "dusk") {
        bg.addColorStop(0, "#160d1c");
        bg.addColorStop(0.52, "#2f1b2e");
        bg.addColorStop(1, "#1b121b");
      } else {
        bg.addColorStop(0, "#05070d");
        bg.addColorStop(0.62, "#0a101d");
        bg.addColorStop(1, "#070b14");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Sky Features (Moon / Sleigh / Lanterns / Fairy String)
      if (this.morph < 0.85) {
        const aVis = (1 - this.morph) * dimMul;
        ctx.save();
        ctx.globalAlpha = aVis;

        if (sc === "aurora" || sc === "forest" || sc === "lake" || sc === "village" || sc === "city") {
          const mx = w * (sc === "city" ? 0.78 : 0.22);
          const my = h * 0.2;
          const mr = Math.max(12, Math.min(w, h) * 0.022);
          const mHalo = ctx.createRadialGradient(mx, my, 4, mx, my, Math.min(w, h) * 0.16);
          mHalo.addColorStop(0, isPhosphor ? "rgba(134, 239, 172, 0.36)" : "rgba(246, 242, 233, 0.32)");
          mHalo.addColorStop(0.35, "rgba(186, 214, 245, 0.08)");
          mHalo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = mHalo;
          ctx.beginPath();
          ctx.arc(mx, my, Math.min(w, h) * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isPhosphor ? "#bbf7d0" : "#f6f2e9";
          ctx.beginPath();
          ctx.arc(mx, my, mr, 0, Math.PI * 2);
          ctx.fill();
        }

        if ((sc === "aurora" || sc === "forest") && this.propSprites.get("sleigh")) {
          const slX = ((t * 28) % (w + 180)) - 90;
          const slY = h * 0.15 + Math.sin(t * 1.1) * 10;
          ctx.globalAlpha = aVis * 0.72;
          ctx.drawImage(this.propSprites.get("sleigh"), slX, slY, 54, 34);
          ctx.globalAlpha = aVis;
        }

        if (sc === "dusk") {
          for (let i = 0; i < 9; i += 1) {
            const lx = ((i * 173 + t * (8 + (i % 3) * 4)) % (w + 60)) - 30;
            const ly = h * (0.72 - ((t * 0.03 + i * 0.13) % 0.62));
            const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 24);
            lg.addColorStop(0, "rgba(255, 224, 150, 0.85)");
            lg.addColorStop(0.4, "rgba(244, 114, 182, 0.28)");
            lg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, ly, 24, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (sc === "hearth") {
          ctx.strokeStyle = "rgba(232, 190, 90, 0.25)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.08);
          ctx.quadraticCurveTo(w * 0.5, h * 0.16, w, h * 0.08);
          ctx.stroke();
          for (let i = 1; i < 16; i += 1) {
            const u = i / 16;
            const bx = u * w;
            const by = (1 - u) * (1 - u) * h * 0.08 + 2 * (1 - u) * u * h * 0.16 + u * u * h * 0.08;
            const pulse = 0.6 + 0.4 * Math.sin(t * 3 + i * 0.9);
            const bglow = ctx.createRadialGradient(bx, by, 1, bx, by, 14);
            bglow.addColorStop(0, `rgba(255, 232, 160, ${0.85 * pulse})`);
            bglow.addColorStop(1, "rgba(255, 190, 80, 0)");
            ctx.fillStyle = bglow;
            ctx.beginPath();
            ctx.arc(bx, by, 14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 3. Atmospheric Aurora / Warm Hearth Glow
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let band = 0; band < 2; band += 1) {
        const yBase = h * (0.22 + band * 0.15);
        const shift = Math.sin(t * (0.2 + band * 0.09) + band * 2.1) * w * 0.11;
        const grad = ctx.createRadialGradient(
          w * (0.36 + band * 0.28) + shift, yBase, 10,
          w * (0.36 + band * 0.28) + shift, yBase, Math.max(w, h) * 0.46
        );
        if (isPhosphor) {
          grad.addColorStop(0, `rgba(62, 232, 132, ${0.14 * dimMul})`);
        } else if (sc === "cabin" || sc === "hearth") {
          grad.addColorStop(0, `rgba(245, 158, 66, ${0.13 * dimMul})`);
        } else if (sc === "dusk") {
          grad.addColorStop(0, `rgba(244, 114, 182, ${0.14 * dimMul})`);
        } else if (sc === "city") {
          grad.addColorStop(0, `rgba(96, 165, 250, ${0.11 * dimMul})`);
        } else if (band === 0) {
          grad.addColorStop(0, `rgba(52, 211, 153, ${0.13 * dimMul})`);
          grad.addColorStop(0.5, `rgba(56, 189, 248, ${0.05 * dimMul})`);
        } else {
          grad.addColorStop(0, `rgba(232, 190, 90, ${0.09 * dimMul})`);
        }
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.56, 16, w * 0.5, h * 0.56, Math.min(w, h) * 0.42);
      glow.addColorStop(0, theme.swatch + (this.shaderMode === "dim" ? "14" : "20"));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // 4. Midground Environment Architecture + Physically Planted Terrain & MIT SVG Props (anchored to baseY & gs)
      if (this.morph < 0.85) {
        ctx.save();
        ctx.globalAlpha = (1 - this.morph) * (this.shaderMode === "dim" ? 0.65 : 0.96);
        const groundY = baseY - 12 * gs;

        if (sc === "city") {
          const bldgs = [
            [-0.46, 0.08, 0.22], [-0.37, 0.07, 0.30], [-0.29, 0.09, 0.18],
            [0.21, 0.09, 0.25], [0.31, 0.07, 0.32], [0.39, 0.09, 0.20],
          ];
          bldgs.forEach(([bx, bw, bh], bi) => {
            const x = baseX + bx * w * gs, width = bw * w * gs, height = bh * h * gs, top = groundY - height + 34 * gs;
            ctx.fillStyle = isPhosphor ? "#05190c" : "#0b1120";
            ctx.fillRect(x, top, width, height + h);
            ctx.fillStyle = isPhosphor ? "rgba(134,239,172,0.5)" : "rgba(246, 200, 103, 0.55)";
            for (let r = 0; r < 6; r += 1) {
              for (let c = 0; c < 3; c += 1) {
                if ((r + c + bi) % 2 === 0) {
                  ctx.fillRect(x + 8 * gs + c * (width * 0.28), top + 12 * gs + r * 18 * gs, 6 * gs, 8 * gs);
                }
              }
            }
          });
        }

        if (sc === "forest" || sc === "aurora" || sc === "cabin" || sc === "lake") {
          ctx.fillStyle = isPhosphor ? "#06190d" : sc === "cabin" ? "#120f17" : "#08121d";
          ctx.beginPath();
          ctx.moveTo(0, h);
          ctx.lineTo(0, groundY + 4 * gs);
          const steps = 32;
          for (let i = 0; i <= steps; i += 1) {
            const px = (i / steps) * w;
            const spire = sc === "forest" && (i < 9 || i > 23) ? -Math.abs(Math.sin(i * 2.1)) * 44 * gs : 0;
            const wave = (Math.sin(i * 0.9) * 12 + Math.cos(i * 2.3) * 7) * gs + spire;
            ctx.lineTo(px, groundY + wave);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();
        }

        if (sc === "lake") {
          const lakeTop = baseY - 18 * gs;
          const iceGrad = ctx.createLinearGradient(0, lakeTop, 0, Math.max(h, lakeTop + 180 * gs));
          iceGrad.addColorStop(0, "rgba(18, 42, 68, 0.86)");
          iceGrad.addColorStop(0.5, "rgba(10, 24, 42, 0.94)");
          iceGrad.addColorStop(1, "rgba(5, 11, 20, 0.99)");
          ctx.fillStyle = iceGrad;
          ctx.fillRect(0, lakeTop, w, Math.max(h - lakeTop, 220));

          const refl = ctx.createRadialGradient(baseX, baseY + 40 * gs, 6 * gs, baseX, baseY + 40 * gs, 180 * gs);
          refl.addColorStop(0, "rgba(126, 240, 180, 0.24)");
          refl.addColorStop(0.5, "rgba(232, 190, 90, 0.14)");
          refl.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = refl;
          ctx.fillRect(0, lakeTop, w, Math.max(h - lakeTop, 220));
        }

        const hillTopY = baseY - 38 * gs;
        const hillEdgeY = baseY + 54 * gs;
        const hillGrad = ctx.createLinearGradient(0, hillTopY, 0, Math.max(h, baseY + 180 * gs));
        if (sc === "hearth") {
          hillGrad.addColorStop(0, "rgba(44, 24, 18, 0.92)");
          hillGrad.addColorStop(1, "rgba(16, 9, 7, 0.99)");
        } else if (sc === "dusk") {
          hillGrad.addColorStop(0, "rgba(48, 30, 52, 0.84)");
          hillGrad.addColorStop(1, "rgba(16, 10, 20, 0.98)");
        } else if (sc === "city") {
          hillGrad.addColorStop(0, "rgba(22, 28, 42, 0.92)");
          hillGrad.addColorStop(1, "rgba(9, 12, 18, 0.99)");
        } else {
          hillGrad.addColorStop(0, isPhosphor ? "rgba(24, 72, 44, 0.65)" : "rgba(28, 42, 64, 0.82)");
          hillGrad.addColorStop(1, isPhosphor ? "rgba(6, 20, 12, 0.98)" : "rgba(8, 11, 18, 0.99)");
        }
        ctx.fillStyle = hillGrad;
        ctx.beginPath();
        ctx.moveTo(0, Math.max(h, hillEdgeY + 400));
        ctx.lineTo(0, hillEdgeY);
        ctx.quadraticCurveTo(baseX, hillTopY, w, hillEdgeY);
        ctx.lineTo(w, Math.max(h, hillEdgeY + 400));
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isPhosphor ? "rgba(134, 239, 172, 0.24)" : "rgba(246, 242, 233, 0.16)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, hillEdgeY);
        ctx.quadraticCurveTo(baseX, hillTopY, w, hillEdgeY);
        ctx.stroke();

        // Exact snow-hill curved ground elevation at any screen X (2.5D Painter's Algorithm anchor)
        const groundYAt = (px) => {
          const u = Math.max(0, Math.min(1, px / Math.max(1, w)));
          const curve = (1 - u) * (1 - u) * hillEdgeY + 2 * (1 - u) * u * hillTopY + u * u * hillEdgeY;
          return curve + 18 * gs;
        };

        // Hide horizon props in Top view so nothing floats over the top-down pixel tree
        if (this.viewMode !== "top") {
          // Physically Planted Tree Base shadow (locked 1:1 to baseX, baseY, gs on zoom/tilt)
          const shRad = Math.min(w, h) * 0.16 * gs;
          const shadow = ctx.createRadialGradient(baseX, baseY, 6 * gs, baseX, baseY, shRad);
          shadow.addColorStop(0, "rgba(0, 0, 0, 0.78)");
          shadow.addColorStop(0.55, "rgba(0, 0, 0, 0.34)");
          shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = shadow;
          ctx.beginPath();
          ctx.ellipse(baseX, baseY + 2 * gs, shRad, 20 * gs, 0, 0, Math.PI * 2);
          ctx.fill();

          const drawGroundedProp = (sprite, offX, sz) => {
            if (!sprite) return;
            const px = baseX + offX * gs;
            if (px < -40 || px > w + 40) return;
            const gy = groundYAt(px);
            const s = sz * gs;
            ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
            ctx.beginPath();
            ctx.ellipse(px, gy + 2, s * 0.38, 4.5 * gs, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.drawImage(sprite, Math.round(px - s / 2), Math.round(gy - s * 0.88), Math.round(s), Math.round(s));
          };

          const snowmanSvg = this.svgSprites.get(10);
          const houseSvg = this.propSprites.get("snowy-house");
          const fireSvg = this.propSprites.get("fireplace");
          const reindeerSvg = this.propSprites.get("reindeer");
          const candleSvg = this.propSprites.get("candle");
          const cocoaSvg = this.propSprites.get("hot-chocolate");

          // Non-overlapping X-slots per world (left meadow reserved for Milk Bowl & Mochi; center for Tree & Gifts!)
          if (sc === "aurora" || sc === "lake") {
            drawGroundedProp(snowmanSvg, 148, 44);
          } else if (sc === "cabin" || sc === "village") {
            drawGroundedProp(houseSvg, 248, 70);
            drawGroundedProp(snowmanSvg, 142, 40);
            if (sc === "village") drawGroundedProp(houseSvg, -268, 60);
          } else if (sc === "forest") {
            drawGroundedProp(reindeerSvg, 152, 48);
          } else if (sc === "hearth") {
            drawGroundedProp(fireSvg, 232, 74);
            drawGroundedProp(candleSvg, 144, 34);
            drawGroundedProp(cocoaSvg, 114, 28);
          } else if (sc === "dusk") {
            drawGroundedProp(candleSvg, 144, 34);
            drawGroundedProp(candleSvg, -252, 34);
          }
        }

        if (sc === "village" && this.viewMode !== "top") {
          // Sit Snowglobe dome neatly on a walnut pedestal on the horizon, clear of the top headline
          const maxTopR = Math.max(96, (baseY - h * 0.19) * 0.51);
          const gr = Math.min(w * 0.41, maxTopR) * Math.min(1.18, Math.max(0.85, gs));
          const gcy = baseY - gr + 16 * gs;
          ctx.strokeStyle = "rgba(246, 242, 233, 0.24)";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(baseX, gcy, gr, Math.PI * 0.88, Math.PI * 2.12);
          ctx.stroke();
          // Subtle glass specular rim on top-left
          ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(baseX, gcy, gr - 6, Math.PI * 1.15, Math.PI * 1.38);
          ctx.stroke();
          // Cozy wooden snowglobe base pedestal
          const pedW = gr * 1.12;
          const pedH = 18 * gs;
          const pedGrad = ctx.createLinearGradient(baseX - pedW / 2, baseY, baseX + pedW / 2, baseY);
          pedGrad.addColorStop(0, "#24150e");
          pedGrad.addColorStop(0.5, "#4a2c1d");
          pedGrad.addColorStop(1, "#1e110b");
          ctx.fillStyle = pedGrad;
          ctx.beginPath();
          ctx.roundRect(baseX - pedW / 2, baseY + 4 * gs, pedW, pedH, [6 * gs, 6 * gs, 12 * gs, 12 * gs]);
          ctx.fill();
          ctx.strokeStyle = "rgba(232, 190, 90, 0.35)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Crisp 16-bit Pixel-Art Layered Evergreen Core (Front/Orbit sprite + Top-Down Wreath sprite!)
    _drawSolidConiferCore(ctx, theme, cam, explodeFactor) {
      const morphFade = Math.pow(Math.max(0, 1 - this.morph), 2.5);
      const vis = morphFade * (1 - this.nebula) * (1 - explodeFactor);
      if (vis < 0.05 || this.growProgress < 0.08) return;
      const isPhosphor = this.shaderMode === "phosphor";
      const isDim = this.shaderMode === "dim";

      if (this.viewMode === "top") {
        const topKey = `top_${theme.id || "fairy"}_${isPhosphor ? "p" : "n"}`;
        let topSprite = this.pixelTreeCache.get(topKey);
        if (!topSprite) {
          topSprite = buildPixelTreeTopSprite(theme, isPhosphor);
          this.pixelTreeCache.set(topKey, topSprite);
        }
        const sz = Math.round(Math.min(this.cssW, this.cssH) * 0.52 * this.zoom);
        ctx.save();
        ctx.globalAlpha = vis * (isDim ? 0.56 : 0.98);
        ctx.imageSmoothingEnabled = false;
        ctx.translate(cam.cx, cam.cy);
        ctx.rotate(this.rotY * 0.5);
        ctx.drawImage(topSprite, Math.round(-sz / 2), Math.round(-sz / 2), sz, sz);
        ctx.restore();
        return;
      }

      const cacheKey = `${theme.id || "fairy"}_${isPhosphor ? "p" : "n"}_${this.shapeId}_${this.topperId}_${this.showGarland ? 1 : 0}`;
      let sprite = this.pixelTreeCache.get(cacheKey);
      if (!sprite) {
        sprite = buildPixelTreeSprite(theme, isPhosphor, this.shapeId, this.topperId, this.showGarland);
        this.pixelTreeCache.set(cacheKey, sprite);
      }

      const topRy = (TREE_HEIGHT - TREE_HEIGHT * 0.48) * cam.cosX;
      const topRz = (TREE_HEIGHT - TREE_HEIGHT * 0.48) * cam.sinX;
      const topPersp = 18 / (18 - topRz);
      const topY = cam.cy - topRy * cam.scale * topPersp;
      const fullH = Math.max(80, (cam.baseY - topY) * 1.15);
      const drawW = fullH * (sprite.width / sprite.height);
      const drawX = Math.round(cam.cx - drawW / 2);
      const drawY = Math.round(cam.baseY - fullH * (114 / 124));

      ctx.save();
      ctx.globalAlpha = vis * (isDim ? 0.56 : 0.98);
      // Warm volumetric tree-light pool & grounded ambient occlusion on snow
      const poolR = Math.max(60, drawW * 0.62);
      const pool = ctx.createRadialGradient(cam.cx, cam.baseY + 2, 6, cam.cx, cam.baseY + 4, poolR);
      pool.addColorStop(0, isPhosphor ? "rgba(74, 222, 128, 0.24)" : "rgba(245, 196, 81, 0.24)");
      pool.addColorStop(0.55, isPhosphor ? "rgba(34, 197, 94, 0.09)" : "rgba(245, 196, 81, 0.08)");
      pool.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(cam.cx, cam.baseY + 4, poolR, poolR * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(4, 8, 16, 0.42)";
      ctx.beginPath();
      ctx.ellipse(cam.cx, cam.baseY + 4, drawW * 0.34, Math.max(7, drawW * 0.07), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = false;
      if (this.growProgress < 0.99) {
        ctx.beginPath();
        ctx.rect(drawX - 10, drawY - 10, drawW + 20, (fullH + 20) * this.growProgress);
        ctx.clip();
      }
      ctx.drawImage(sprite, drawX, drawY, Math.round(drawW), Math.round(fullH));
      ctx.restore();
    }

    // Interactive Roaming Pixel Cat ("Mochi") & Ko-fi Milk Bowl grounded 1:1 on the curved snow hill (NEVER walks over gifts/tree!)
    _updateAndDrawMochi(ctx, w, h, t, dt, cam) {
      if (this.morph > 0.65 || this.nebula > 0.5 || this.viewMode === "top") {
        this.catHit = { x: -999, y: -999, r: 0 };
        this.bowlHit = { x: -999, y: -999, r: 0 };
        return;
      }
      const gs = cam.groundScale;
      const baseX = cam.cx;
      const baseY = cam.baseY;
      const vis = (1 - this.morph * 1.4) * (1 - this.nebula * 1.8);
      const pxScale = Math.max(2, Math.round(2.5 * Math.min(1.5, gs)));

      const hillTopY = baseY - 38 * gs;
      const hillEdgeY = baseY + 54 * gs;
      const groundYAt = (px) => {
        const u = Math.max(0, Math.min(1, px / Math.max(1, w)));
        const curve = (1 - u) * (1 - u) * hillEdgeY + 2 * (1 - u) * u * hillTopY + u * u * hillEdgeY;
        return curve + 22 * gs;
      };

      // Place Milk Bowl comfortably away from the tree & gifts on the left snowy meadow (clamped inside screen on mobile)
      const maxReach = Math.max(118, (w * 0.38) / Math.max(0.55, gs));
      const bowlOffX = -Math.min(188, maxReach - 18);
      const bowlX = Math.round(baseX + bowlOffX * gs);
      const bowlY = Math.round(groundYAt(bowlX));
      const bowlImg = this.milkCount > 0 ? this.catSprites.bowlFull : this.catSprites.bowlEmpty;
      const bw = bowlImg.width * pxScale;
      const bh = bowlImg.height * pxScale;
      this.bowlHit = { x: bowlX, y: bowlY - bh * 0.45, r: Math.max(22, bw * 0.68) };

      // Strict collision corridor: Mochi stays on the left snowy meadow [minOff .. -108], NEVER overlapping tree/gifts [-92..+92]!
      const minOff = -Math.min(242, maxReach + 12);
      const maxOff = -108;
      if (this.cat.offsetX > maxOff || this.cat.offsetX < minOff) {
        this.cat.offsetX = Math.max(minOff, Math.min(maxOff, bowlOffX - 28));
      }

      if (!this.reducedMotion && !this.paused) {
        this.cat.timer -= dt;
        if (this.cat.bubbleTimer > 0) {
          this.cat.bubbleTimer = Math.max(0, this.cat.bubbleTimer - dt);
        } else {
          this.cat.autoTalkTimer = (this.cat.autoTalkTimer || 0) - dt;
          if (this.cat.autoTalkTimer <= 0) {
            this.cat.autoTalkTimer = 5.5 + Math.random() * 4.5;
            if (window.HohoMochiDialogues && window.HohoMochiDialogues.next && Math.random() < 0.82) {
              this.sayMochi(window.HohoMochiDialogues.next(), 4.8);
            } else {
              this.sayMochi(
                this.milkCount > 0 ? `♥ ${this.milkCount} milk! tap bowl` : "milk bowl empty · tap bowl for Ko-fi!",
                4.0
              );
            }
          }
        }
        // Happy hop physics when petted
        if (this.cat.jumpY < 0 || this.cat.jumpV !== 0) {
          this.cat.jumpY += this.cat.jumpV * dt;
          this.cat.jumpV += 480 * dt;
          if (this.cat.jumpY >= 0) {
            this.cat.jumpY = 0;
            this.cat.jumpV = 0;
          }
        }
        if (this.cat.state === "walk") {
          const dx = this.cat.targetX - this.cat.offsetX;
          const speed = 32;
          if (Math.abs(dx) < 3) {
            this.cat.offsetX = this.cat.targetX;
            const nearBowl = Math.abs(this.cat.offsetX - (bowlOffX - 24)) < 18 || Math.abs(this.cat.offsetX - (bowlOffX + 26)) < 18;
            this.cat.state = nearBowl && this.milkCount > 0 ? "drink" : "sit";
            this.cat.dir = this.cat.offsetX < bowlOffX ? 1 : -1;
            this.cat.timer = this.cat.state === "drink" ? 4.8 : 3.6;
          } else {
            this.cat.dir = dx > 0 ? 1 : -1;
            this.cat.offsetX += Math.sign(dx) * speed * dt;
          }
        } else if (this.cat.timer <= 0) {
          const visitBowl = Math.random() < (this.milkCount > 0 ? 0.68 : 0.58);
          const bowlSide = Math.max(minOff, Math.min(maxOff, bowlOffX + (Math.random() < 0.65 ? -24 : 26)));
          this.cat.targetX = visitBowl
            ? bowlSide
            : minOff + Math.random() * Math.max(10, maxOff - minOff);
          this.cat.state = "walk";
          this.cat.timer = 6;
        }
        if (this.cat.state === "drink" && Math.random() < dt * 1.4) {
          const cxNow = baseX + this.cat.offsetX * gs;
          this.cat.hearts.push({ x: cxNow, y: groundYAt(cxNow) - 34, life: 1.0 });
        }
      }

      const catX = Math.round(baseX + this.cat.offsetX * gs);
      const catGroundY = Math.round(groundYAt(catX));
      const catY = Math.round(catGroundY + this.cat.jumpY);
      let frame = this.catSprites.sit;
      if (this.cat.state === "walk") {
        frame = Math.floor(t * 6) % 2 === 0 ? this.catSprites.walk1 : this.catSprites.walk2;
      } else if (this.cat.state === "drink") {
        frame = Math.floor(t * 4.5) % 2 === 0 ? this.catSprites.drink1 : this.catSprites.drink2;
      } else if (Math.sin(t * 1.4) > 0.92) {
        frame = this.catSprites.blink;
      }

      const cw = frame.width * pxScale;
      const ch = frame.height * pxScale;
      this.catHit = { x: catX, y: catY - ch * 0.45, r: Math.max(24, cw * 0.58) };

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, vis));
      ctx.imageSmoothingEnabled = false;

      // Ground-contact shadows strictly on the snow curve (cat shadow shrinks slightly during happy hop!)
      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      ctx.ellipse(bowlX, bowlY + 1, bw * 0.44, 4 * gs, 0, 0, Math.PI * 2);
      ctx.fill();
      const hopScale = Math.max(0.55, 1 + this.cat.jumpY * 0.015);
      ctx.beginPath();
      ctx.ellipse(catX, catGroundY + 1, cw * 0.36 * hopScale, 4.5 * gs * hopScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Y-sort Mochi and Milk Bowl cleanly by their ground foot Y!
      const drawBowl = () => ctx.drawImage(bowlImg, Math.round(bowlX - bw / 2), Math.round(bowlY - bh + 3), bw, bh);
      const drawCat = () => {
        ctx.save();
        ctx.translate(catX, catY - ch + 4);
        if (this.cat.dir < 0 && this.cat.state === "walk") ctx.scale(-1, 1);
        ctx.drawImage(frame, Math.round(-cw / 2), 0, cw, ch);
        ctx.restore();
      };
      if (bowlY < catGroundY) { drawBowl(); drawCat(); } else { drawCat(); drawBowl(); }

      // Auto-random global meme & situational Mochi Speech Bubble (viewport-clamped for mobile!)
      const activeText = this.cat.bubbleTimer > 0
        ? this.cat.bubbleText
        : this.cat.hovered
          ? (this.milkCount > 0 ? `♥ ${this.milkCount} milk! tap bowl` : "milk bowl empty · tap bowl for Ko-fi!")
          : "";
      if (activeText) {
        ctx.font = '600 11px "Nunito", system-ui, sans-serif';
        const maxBubW = Math.min(260, w - 24);
        let displayLine = activeText;
        if (ctx.measureText(displayLine).width + 18 > maxBubW) {
          while (displayLine.length > 8 && ctx.measureText(displayLine + "…").width + 18 > maxBubW) {
            displayLine = displayLine.slice(0, -1);
          }
          displayLine += "…";
        }
        const tw = Math.min(maxBubW, ctx.measureText(displayLine).width + 18);
        const bx = Math.max(12, Math.min(w - tw - 12, catX - tw / 2));
        const by = Math.max(58, catY - ch - 28);
        ctx.fillStyle = "rgba(15, 19, 30, 0.94)";
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 24, 12);
        ctx.fill();
        ctx.strokeStyle = this.milkCount > 0 ? "#7ef0b4" : "#e8be5a";
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.fillStyle = this.milkCount > 0 ? "#bbf7d0" : "#fce8b2";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(displayLine, bx + tw / 2, by + 12.5);
      }

      // Floating pixel hearts when petted or drinking milk
      for (let i = this.cat.hearts.length - 1; i >= 0; i -= 1) {
        const ht = this.cat.hearts[i];
        ht.y -= 28 * dt;
        ht.life -= 0.72 * dt;
        if (ht.life <= 0) {
          this.cat.hearts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, ht.life) * vis;
        ctx.fillStyle = "#f472b6";
        ctx.font = '700 13px "Nunito", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText("♥", ht.x, ht.y);
      }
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

      if (this.growProgress < 1) {
        this.growProgress = Math.min(1, this.growProgress + dt * 0.95);
      }
      if (this.explodeTimer > 0) {
        this.explodeTimer = Math.max(0, this.explodeTimer - dt);
      }
      if (this.crtWarmup > 0) this.crtWarmup = Math.max(0, this.crtWarmup - dt * 1.6);
      if (this.glitchBurst > 0) this.glitchBurst = Math.max(0, this.glitchBurst - dt * 2.2);

      // Smooth bell-curve burst factor for Elevate-North-style Explode (0 -> 1 -> 0)
      let explodeFactor = 0;
      if (this.explodeTimer > 0) {
        const u = 1 - this.explodeTimer / 2.4;
        explodeFactor = Math.sin(Math.min(1, u) * Math.PI);
        explodeFactor = explodeFactor * explodeFactor;
      }

      if (this.dropAnim) {
        this.dropAnim.progress = Math.min(1, this.dropAnim.progress + dt * 1.4);
        if (this.dropAnim.progress >= 1) this.dropAnim = null;
      }

      if (!this.dragging && !this.reducedMotion && !this.paused && this.morph < 0.85) {
        this.rotY += dt * (this.shaderMode === "nebula" ? 0.52 : 0.26);
      }

      const cx = w * 0.5;
      const cy = h * 0.52;
      const scale = Math.min(w, h) * 0.066 * this.zoom;
      const pitch = this.viewMode === "top" ? 1.38 : this.tiltX;
      const cosY = Math.cos(this.rotY), sinY = Math.sin(this.rotY);
      const cosX = Math.cos(pitch), sinX = Math.sin(pitch);

      // Project exact 3D trunk base (0, 0.05, 0) so environment & props stay 100% locked to the tree on zoom/tilt
      const baseRy0 = 0.05 - TREE_HEIGHT * 0.48;
      const baseRy = baseRy0 * cosX;
      const baseRz = baseRy0 * sinX;
      const basePersp = 18 / (18 - baseRz);
      const cam = {
        cx, cy, scale, pitch, cosX, sinX,
        baseY: cy - baseRy * scale * basePersp,
        groundScale: this.zoom * basePersp,
      };

      ctx.save();
      ctx.scale(dpr, dpr);
      this._drawWorld(ctx, w, h, t, theme, cam);

      // Snowfall (scaled by user Snow Density Slider)
      if (this.showSnow && this.snowDensity > 0.01 && this.morph < 0.9) {
        ctx.fillStyle = this.shaderMode === "phosphor" ? "#86efac" : theme.snowColor || "#f2ede4";
        const activeSnow = Math.min(this.snow.length, Math.round(this.snow.length * Math.min(1, this.snowDensity)));
        const speedMul = this.snowDensity > 1 ? 1 + (this.snowDensity - 1) * 0.65 : 1;
        for (let i = 0; i < activeSnow; i += 1) {
          const f = this.snow[i];
          if (!this.reducedMotion && !this.paused) {
            f.y = (f.y + f.vy * speedMul * dt) % 1;
            f.x = (f.x + f.vx * dt + Math.sin(t * 0.7 + i) * 0.0005 + 1) % 1;
          }
          ctx.globalAlpha = f.alpha * (1 - this.morph * 0.8);
          ctx.beginPath();
          ctx.arc(f.x * w, f.y * h, f.r * (this.snowDensity > 1.2 ? 1.15 : 1), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Draw volumetric solid conifer body behind ASCII foliage so tree never looks hollow or see-through
      this._drawSolidConiferCore(ctx, theme, cam, explodeFactor);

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
      const isBayer = this.shaderMode === "bayer";

      let instCount = 0;
      const data = this.webgl ? this.webgl.data : null;

      const purePixelIdle = this.morph < 0.06 && this.nebula < 0.06 && explodeFactor < 0.02 && !isBayer;
      for (let i = 0; i < this.cloud.length; i += 1) {
        const p = this.cloud[i];
        if (p.kind === "garland" && !this.showGarland) continue;
        // In pure pixel tree view, only render twinkling pixel fairy lights over the crisp 16-bit conifer sprite!
        if (purePixelIdle && p.kind !== "light") continue;
        // Top-to-bottom growth bloom (star -> trunk)
        if (1 - p.hFrac > this.growProgress) continue;

        let px0 = p.x + (p.nx - p.x) * this.nebula;
        let py0 = p.y + (p.ny - p.y) * this.nebula;
        let pz0 = p.z + (p.nz - p.z) * this.nebula;

        if (explodeFactor > 0.001) {
          px0 += (p.ex - px0) * explodeFactor;
          py0 += (p.ey - py0) * explodeFactor;
          pz0 += (p.ez - pz0) * explodeFactor;
        }

        const rx = px0 * cosY - pz0 * sinY;
        const rz = px0 * sinY + pz0 * cosY;
        const ry0 = py0 - TREE_HEIGHT * 0.48;
        const ry = ry0 * cosX - rz * sinX;
        const rz2 = ry0 * sinX + rz * cosX;

        const persp = 18 / (18 - rz2);
        let sxTree = cx + rx * scale * persp;
        let syTree = cy - ry * scale * persp;

        if (isBayer) {
          // Snap onto crisp 6px PixelFX virtual grid
          sxTree = Math.round(sxTree / 6) * 6;
          syTree = Math.round(syTree / 6) * 6;
        }

        const wave = Math.max(0, Math.min(1, (this.morph * 1.45) - p.qrR * 0.45));
        const ease = wave * wave * (3 - 2 * wave);
        const sx = sxTree + (cx + p.qrX * qrHalf - sxTree) * ease;
        const sy = syTree + (cy + p.qrZ * qrHalf - syTree) * ease;

        const distCursor = Math.hypot(sx - this.mouseX, sy - this.mouseY);
        const cursorBoost = distCursor < 110 ? (1 - distCursor / 110) * 0.42 : 0;

        let rgb = foliageRgb[p.shade];
        let alpha = Math.max(0.72, Math.min(1, 0.82 + (rz2 + 4) * 0.055));
        let size = Math.max(10, 14.5 * persp * (0.88 + 0.16 * this.zoom));

        if (isDim && p.kind === "foliage") alpha *= 0.34;
        if (p.kind === "trunk") {
          rgb = trunkRgb;
          alpha *= 1 - ease;
        } else if (p.kind === "garland") {
          rgb = garlandRgb;
          alpha = Math.min(1, alpha + 0.25);
          size *= 1.08;
        } else if (p.kind === "light") {
          rgb = lightRgb[p.lightIdx];
          const tw = 0.55 + 0.45 * Math.sin(t * 3.8 + p.phase) + audioPulse * 0.35;
          alpha = Math.min(1, tw);
          size *= 1.16 + 0.22 * tw;
        }

        // PixelFX 4x4 Bayer Ordered Dither thresholding
        if (isBayer && ease < 0.4) {
          const bx = (Math.floor(sx / 6) & 3);
          const by = (Math.floor(sy / 6) & 3);
          const threshold = (BAYER_4X4[by * 4 + bx] + 0.5) / 16;
          if (alpha < threshold * 0.92 && p.kind === "foliage") continue;
          alpha = 1.0;
          size = 11.5;
        }

        if (isPhosphor) {
          rgb = p.kind === "light" ? [0.78, 1.0, 0.86] : phosphorRgb;
        }

        if (cursorBoost > 0) {
          rgb = [
            Math.min(1, rgb[0] + cursorBoost * 0.6),
            Math.min(1, rgb[1] + cursorBoost * 0.52),
            Math.min(1, rgb[2] + cursorBoost * 0.28),
          ];
          size *= 1 + cursorBoost * 0.26;
          alpha = Math.min(1, alpha + cursorBoost * 0.32);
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
        // PixelFX RGB-split glitch ghost during CRT warm-up or Explode burst
        if (this.glitchBurst > 0.05) {
          const split = Math.round(this.glitchBurst * 7);
          ctx.save();
          ctx.globalAlpha = 0.45 * this.glitchBurst;
          ctx.globalCompositeOperation = "screen";
          ctx.drawImage(this.webgl.canvas, -split, 0, w, h);
          ctx.drawImage(this.webgl.canvas, split, 0, w, h);
          ctx.restore();
        }
        ctx.drawImage(this.webgl.canvas, 0, 0, w, h);
      }

      // Golden Star Topper
      if (this.morph < 0.85) {
        const starY = (TREE_HEIGHT * 0.53) * cosX;
        const starZ = (TREE_HEIGHT * 0.53) * sinX;
        const sp = 18 / (18 - starZ);
        const sx = cx;
        const sy = cy - starY * scale * sp - explodeFactor * 64;
        this.starHit = { x: sx, y: sy, r: 30 };

        ctx.save();
        ctx.globalAlpha = (1 - this.morph) * (1 - this.nebula * 0.5);
        const starPulse = 1 + 0.09 * Math.sin(t * 2.8) + audioPulse * 0.24;
        const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 36 * starPulse);
        sg.addColorStop(0, "#FFF9D9");
        sg.addColorStop(0.35, theme.star || "#FFD86B");
        sg.addColorStop(1, "rgba(255,216,107,0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, 36 * starPulse, 0, Math.PI * 2);
        ctx.fill();

        const starImg = this.svgSprites.get(1);
        if (starImg) {
          const sz = 31 * starPulse;
          ctx.drawImage(starImg, sx - sz / 2, sy - sz / 2, sz, sz);
        }
        ctx.restore();
      }

      // Living Fireplace Hearth Glow & Rising Golden Embers (activated by Hearth button!)
      if (this.hearthOn && this.morph < 0.85) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const flicker = 0.84 + 0.16 * Math.sin(t * 6.7) * Math.sin(t * 2.9);
        const hearthGrad = ctx.createRadialGradient(w * 0.5, h * 1.02, 20, w * 0.5, h * 0.92, Math.max(w, h) * 0.54);
        hearthGrad.addColorStop(0, `rgba(255, 168, 76, ${(0.34 * flicker).toFixed(3)})`);
        hearthGrad.addColorStop(0.45, `rgba(232, 108, 48, ${(0.15 * flicker).toFixed(3)})`);
        hearthGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = hearthGrad;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < this.embers.length; i += 1) {
          const em = this.embers[i];
          if (!this.reducedMotion && !this.paused) {
            em.y -= em.vy * dt;
            if (em.y < 0.34) {
              em.y = 0.98;
              em.x = 0.15 + ((i * 193 + t * 17) % 700) / 1000;
            }
          }
          const ex = em.x * w + Math.sin(t * 2.2 + em.phase) * 14;
          const ey = em.y * h;
          const lifeA = Math.min(1, (em.y - 0.34) / 0.25) * Math.min(1, (1 - em.y) / 0.12);
          ctx.globalAlpha = Math.max(0, lifeA * 0.85 * flicker);
          ctx.fillStyle = i % 3 === 0 ? "#FFE299" : "#FF9642";
          ctx.beginPath();
          ctx.arc(ex, ey, em.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Physically Branch-Attached Pendulum Ornaments (clasp pin + twine string + contact shadow + damped sway)
      this.hitOrnaments = [];
      const placedLabels = [];
      if (this.showOrnaments && this.morph < 0.55 && this.nebula < 0.5 && this.ornaments.length) {
        const projected = [];
        for (let i = 0; i < this.ornaments.length; i += 1) {
          const orn = this.ornaments[i];
          const count = this.ornaments.length;
          // Distribute cleanly across 4 staggered bough tiers (alternating left/right front arcs when <= 6)
          const frac = count <= 6
            ? 0.16 + (i / Math.max(1, count - 1)) * 0.62
            : ((i + 0.5) / Math.max(6, count + 1)) * 0.72 + 0.14;
          if (1 - frac > this.growProgress) continue;
          const tierPhase = (frac * 5.0) % 1;
          const tierFactor = 0.72 + 0.28 * (1 - tierPhase);
          const r = TREE_BASE_RADIUS * 0.88 * (1 - frac * 0.88) * tierFactor * (1 + explodeFactor * 1.9);
          const ang = count <= 6
            ? ((i % 2 === 0 ? -0.68 : 0.68) + (i - 1.5) * 0.28)
            : (i * 2.39996 + (orn.seed || i) * 0.001);
          const ox = r * Math.cos(ang);
          const oz = r * Math.sin(ang);
          let oy = 1.65 + frac * (TREE_HEIGHT - 2.35);
          if (this.dropAnim && this.dropAnim.id === orn.id) {
            const e = 1 - Math.pow(1 - this.dropAnim.progress, 3);
            oy = oy + (1 - e) * 6.5;
          }

          const rx = ox * cosY - oz * sinY;
          const rz = ox * sinY + oz * cosY;
          const ry0 = oy - TREE_HEIGHT * 0.48;
          const ry = ry0 * cosX - rz * sinX;
          const rz2 = ry0 * sinX + rz * cosX;
          if (rz2 < -2.4) continue;

          const persp = 18 / (18 - rz2);
          const hookX = cx + rx * scale * persp;
          const hookY = cy - ry * scale * persp;
          const rad = Math.max(13, 16.5 * persp * Math.min(1.2, this.zoom));
          const stringLen = Math.max(7, 10 * persp * Math.min(1.2, this.zoom));
          projected.push({
            orn,
            hookX,
            hookY,
            stringLen,
            x: hookX,
            y: hookY + stringLen + rad * 0.85,
            z: rz2,
            r: rad,
          });
        }
        projected.sort((a, b) => a.z - b.z);

        for (let i = 0; i < projected.length; i += 1) {
          const item = projected[i];
          const orn = item.orn;
          const isHover = this.hoveredOrnamentId === orn.id;
          const col = this.ornamentColors[orn.colorIdx % this.ornamentColors.length] || "#E8BE5A";

          // Real damped pendulum spring per ornament pivoted strictly at its branch clasp (hookX, hookY)
          let pState = this.ornPendulums.get(orn.id);
          if (!pState) {
            pState = { angle: 0, vel: 0 };
            this.ornPendulums.set(orn.id, pState);
          }
          if (!this.reducedMotion && !this.paused) {
            const breeze = Math.sin(t * 2.1 + i * 1.7) * 0.045;
            const hoverKick = isHover ? Math.sin(t * 9.5) * 0.14 : 0;
            const targetA = breeze + hoverKick;
            const acc = (targetA - pState.angle) * 26 - pState.vel * 4.8;
            pState.vel += acc * dt;
            pState.angle += pState.vel * dt;
          }
          const sway = pState.angle;
          const drawR = item.r * (isHover ? 1.18 : 1.0);
          const pivotLen = item.stringLen + drawR * 0.88;
          const bobX = item.hookX - Math.sin(sway) * pivotLen;
          const bobY = item.hookY + Math.cos(sway) * pivotLen;

          ctx.save();
          ctx.globalAlpha = (1 - this.morph * 1.8) * (1 - this.nebula * 1.8);

          // 1. Contact shadow cast onto the pine bough directly behind the hanging ornament
          ctx.fillStyle = "rgba(3, 10, 8, 0.45)";
          ctx.beginPath();
          ctx.ellipse(bobX + 2, bobY + 3, drawR * 0.82, drawR * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();

          // 2. Pivot from exact branch attachment pin (hookX, hookY) so ornament is physically attached!
          ctx.translate(item.hookX, item.hookY);
          // Gold branch clasp loop pinned onto pine needles
          ctx.fillStyle = "#e8be5a";
          ctx.beginPath();
          ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#3a2510";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.rotate(sway);

          // Metallic gold hanging wire / twine from clasp down to ornament crown cap
          ctx.strokeStyle = "rgba(246, 208, 114, 0.9)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, 1);
          ctx.lineTo(0, item.stringLen);
          ctx.stroke();

          // Tiny metallic gold ornament crown cap at top of bauble
          ctx.fillStyle = "#e8be5a";
          ctx.fillRect(-3, item.stringLen - 1, 6, 4);

          ctx.translate(0, item.stringLen + drawR * 0.85);

          const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, drawR * 1.45);
          halo.addColorStop(0, col + (isHover ? "AA" : "45"));
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, drawR * 1.45, 0, Math.PI * 2);
          ctx.fill();

          const sprite = this.svgSprites.get(orn.ornamentType % this.ornamentTypes.length);
          if (sprite) {
            ctx.drawImage(sprite, -drawR, -drawR, drawR * 2, drawR * 2);
          } else {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(0, 0, drawR * 0.72, 0, Math.PI * 2);
            ctx.fill();
          }

          let labelRect = null;
          if (isHover || orn.badge) {
            const label = orn.badge || `#${orn.seq}`;
            ctx.restore();
            ctx.save();
            ctx.globalAlpha = (1 - this.morph * 1.8) * (1 - this.nebula * 1.8);
            ctx.font = '600 10.5px "Nunito", system-ui, sans-serif';
            const tw = ctx.measureText(label).width + 16;
            const lh = 20;
            let lx = Math.max(10, Math.min(w - tw - 10, bobX - tw / 2));
            let ly = bobY + drawR + 5;
            for (let pass = 0; pass < 5; pass += 1) {
              const collides = placedLabels.some((r) =>
                lx < r.x + r.w + 4 && lx + tw + 4 > r.x && ly < r.y + r.h + 4 && ly + lh + 4 > r.y
              );
              if (!collides) break;
              ly += pass % 2 === 0 ? 24 : -48;
            }
            ctx.fillStyle = "rgba(11, 14, 23, 0.92)";
            ctx.beginPath();
            ctx.roundRect(lx, ly, tw, lh, 10);
            ctx.fill();
            ctx.strokeStyle = isHover ? "#E8BE5A" : "rgba(246,242,233,0.18)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = isHover ? "#E8BE5A" : "#F6F2E9";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, lx + tw / 2, ly + lh / 2 + 0.5);
            labelRect = { x: lx, y: ly, w: tw, h: lh };
            placedLabels.push(labelRect);
          }
          ctx.restore();
          this.hitOrnaments.push({ x: bobX, y: bobY, r: drawR, labelRect, ornament: orn });
        }
      }

      // Draw Mochi the Roaming Pixel Cat & Milk Bowl right beside the tree base
      this._updateAndDrawMochi(ctx, w, h, t, dt, cam);

      // Rocket Trails rising from snow hill -> burst into ASCII fireworks
      for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
        const rk = this.rockets[i];
        rk.progress += dt * 1.85;
        const e = 1 - Math.pow(1 - Math.min(1, rk.progress), 2);
        const rx = rk.x + (rk.tx - rk.x) * e;
        const ry = rk.y + (rk.ty - rk.y) * e;
        ctx.save();
        ctx.strokeStyle = "rgba(232, 190, 90, 0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx, ry + 18);
        ctx.lineTo(rx, ry);
        ctx.stroke();
        ctx.fillStyle = "#FFF7D6";
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (rk.progress >= 1) {
          this.rockets.splice(i, 1);
          this.launchFirework(rk.tx, rk.ty, "#E8BE5A", 42);
        }
      }

      // 3D ASCII Fireworks
      for (let i = this.fireworks.length - 1; i >= 0; i -= 1) {
        const fw = this.fireworks[i];
        fw.x += fw.vx * dt;
        fw.y += fw.vy * dt;
        fw.vy += 205 * dt;
        fw.life -= fw.decay * dt;
        if (fw.life <= 0) {
          this.fireworks.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, fw.life);
        ctx.fillStyle = fw.color;
        ctx.font = `600 ${Math.round(fw.size)}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fw.glyph, fw.x, fw.y);
        ctx.restore();
      }

      // Scannable Theme-Matched QR Plate Overlay (>12:1 WCAG contrast on warm snow quiet zone)
      if (this.morph > 0.68 && this.qrMatrix && this.qrMatrix.grid) {
        const a = Math.min(1, (this.morph - 0.68) / 0.3);
        const s = this.qrMatrix.size;
        const pad = Math.round(qrPlateSize * 0.115);
        const footerH = Math.round(qrPlateSize * 0.085);
        const plateH = qrPlateSize + footerH;
        const cell = (qrPlateSize - pad * 2) / s;
        const left = cx - qrPlateSize / 2;
        const top = cy - plateH / 2;
        const qrModCol = isPhosphor ? "#06361A" : (theme.qrModule || "#0E3C2D");
        const qrFindCol = isPhosphor ? "#0D5E2E" : (theme.qrFinderDark || "#1E6049");
        const borderCol = isPhosphor ? "#4ADE80" : (theme.swatch || "#E8BE5A");

        ctx.save();
        ctx.globalAlpha = a;
        // Soft theme halo behind QR card
        ctx.shadowColor = borderCol + "45";
        ctx.shadowBlur = 28;
        ctx.fillStyle = "#FAF5EB";
        ctx.beginPath();
        ctx.roundRect(left, top, qrPlateSize, plateH, 24);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 3;
        ctx.stroke();

        for (let r = 0; r < s; r += 1) {
          for (let c = 0; c < s; c += 1) {
            if (this.qrMatrix.grid[r * s + c] === 1) {
              const isFinder = (r < 7 && c < 7) || (r < 7 && c >= s - 7) || (r >= s - 7 && c < 7);
              ctx.fillStyle = isFinder ? qrFindCol : qrModCol;
              ctx.fillRect(
                Math.floor(left + pad + c * cell),
                Math.floor(top + pad + r * cell),
                Math.ceil(cell),
                Math.ceil(cell)
              );
            }
          }
        }
        // Clean themed caption well outside the 4-module QR quiet zone
        ctx.fillStyle = qrModCol;
        ctx.font = `600 ${Math.max(12, Math.round(qrPlateSize * 0.042))}px "Fredoka", "Nunito", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const tag = this.seedKey && this.seedKey !== "hoho" ? `Scan to message @${this.seedKey}` : "Scan to plant your own tree";
        ctx.fillText(tag, cx, top + qrPlateSize + footerH * 0.34);
        ctx.restore();
      }

      // PixelFX CRT Scanlines (respects prefers-reduced-motion: freezes flicker & rolling band)
      if (isPhosphor) {
        ctx.save();
        const flicker = this.reducedMotion ? 1.0 : 0.92 + 0.08 * Math.sin(t * 188.5);
        ctx.fillStyle = `rgba(0, 0, 0, ${(0.22 * flicker).toFixed(3)})`;
        for (let y = 0; y < h; y += 3) {
          ctx.fillRect(0, y, w, 1);
        }
        if (!this.reducedMotion) {
          const bandY = ((t * 120) % (h + 40)) - 20;
          const bandGrad = ctx.createLinearGradient(0, bandY - 14, 0, bandY + 14);
          bandGrad.addColorStop(0, "rgba(134, 239, 172, 0)");
          bandGrad.addColorStop(0.5, "rgba(134, 239, 172, 0.12)");
          bandGrad.addColorStop(1, "rgba(134, 239, 172, 0)");
          ctx.fillStyle = bandGrad;
          ctx.fillRect(0, bandY - 14, w, 28);
        }

        if (this.crtWarmup > 0) {
          ctx.fillStyle = `rgba(187, 247, 208, ${(0.22 * this.crtWarmup * this.crtWarmup).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }

        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,12,6,0.52)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  window.HohoTreeRenderer = HohoTreeRenderer;
})();
