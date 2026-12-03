"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createBackdropParticles } from "@/components/tree/canvas-types";
import {
  drawBackdropParticles,
  drawTreeGlowAndGround,
} from "@/components/tree/draw-backdrop";
import { drawFoliageAndTopper } from "@/components/tree/draw-foliage-and-topper";
import { drawQrPlateAndOrnaments } from "@/components/tree/draw-qr-and-ornaments";
import {
  drawFoliageWithSpriteAtlas,
  drawSharedApexTopper,
} from "@/features/tree/renderers/canvas-atlas-renderer";
import { createWebGL2InstancedTreePass } from "@/features/tree/renderers/webgl2-instanced-renderer";
import { createPostAsciiShaderPass } from "@/features/tree/renderers/webgl2-post-ascii-renderer";
import { resolveCssFontFamily } from "@/lib/canvas-font";
import {
  createQrMatrix,
  generateQrTreeCloud,
  TREE_HEIGHT,
} from "@/lib/qr-tree";
import { computeTreeLayout } from "@/lib/tree-layout";
import { TREE_THEMES } from "@/lib/tree-themes";

export type RendererCandidateId =
  | "c1-filltext"
  | "c2-canvas-atlas"
  | "c3-webgl2-instanced"
  | "c4-webgl2-post-shader";

export interface BenchResultRow {
  candidate: RendererCandidateId;
  label: string;
  frames: number;
  points: number;
  meanMs: number;
  p95Ms: number;
  fps: number;
  heapDeltaMb: number;
}

const CANDIDATES: Array<{ id: RendererCandidateId; label: string }> = [
  { id: "c1-filltext", label: "1. Canvas2D fillText (Baseline)" },
  { id: "c2-canvas-atlas", label: "2. Canvas2D Pre-Rendered Glyph Atlas" },
  {
    id: "c3-webgl2-instanced",
    label: "3. WebGL2 Instanced Quads + Glyph Atlas",
  },
  {
    id: "c4-webgl2-post-shader",
    label: "4. WebGL2 Offscreen 3D + Post-ASCII Shader",
  },
];

export function RendererBenchHarness() {
  const stageRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const [activeId, setActiveId] = useState<RendererCandidateId>(
    "c3-webgl2-instanced",
  );
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BenchResultRow[]>([]);

  const qrValue = "https://hoho-xo.vercel.app/t/bench_tree";
  const matrix = useMemo(() => createQrMatrix(qrValue), [qrValue]);
  const cloud = useMemo(
    () =>
      matrix.ok
        ? generateQrTreeCloud(matrix, qrValue, {
            dense: true,
            shape: "classic",
          })
        : [],
    [matrix, qrValue],
  );
  const backdrop = useMemo(() => createBackdropParticles(), []);
  const theme = TREE_THEMES.classic;

  const runCandidateFrames = useCallback(
    async (
      candidate: RendererCandidateId,
      label: string,
      frameCount = 96,
    ): Promise<BenchResultRow> => {
      const stage = stageRef.current;
      const glCanvas = glCanvasRef.current;
      const ovCanvas = overlayCanvasRef.current;
      if (!stage || !glCanvas || !ovCanvas) {
        throw new Error("Benchmark canvases not mounted");
      }

      const rect = stage.getBoundingClientRect();
      const cssW = Math.max(320, Math.round(rect.width));
      const cssH = Math.max(420, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const fontFamily = resolveCssFontFamily("--font-mono", "monospace");
      const layout = computeTreeLayout({
        containerWidth: cssW,
        containerHeight: cssH,
      });

      const cols = Math.max(1, Math.ceil(cssW / layout.cellW));
      const rows = Math.max(1, Math.ceil(cssH / layout.cellH));
      const zBuf = new Float32Array(cols * rows);
      const cellInstBuf = new Int32Array(cols * rows);
      const glyphBuf = new Array<string>(cols * rows).fill("");
      const colorBuf = new Array<string>(cols * rows).fill("");
      const alphaBuf = new Float32Array(cols * rows);
      const glowSpriteRef = {
        current: null as { themeId: string; canvas: HTMLCanvasElement } | null,
      };
      const dummyRef = { current: { id: null as string | null, startedAt: 0 } };
      const dummyHover = { current: null as string | null };

      const ctx2d = ovCanvas.getContext("2d")!;
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      ovCanvas.width = pxW;
      ovCanvas.height = pxH;

      const wglInst =
        candidate === "c3-webgl2-instanced"
          ? createWebGL2InstancedTreePass(glCanvas)
          : null;
      const wglPost =
        candidate === "c4-webgl2-post-shader"
          ? createPostAsciiShaderPass(glCanvas)
          : null;

      if (candidate === "c1-filltext" || candidate === "c2-canvas-atlas") {
        glCanvas.style.visibility = "hidden";
      } else {
        glCanvas.style.visibility = "visible";
      }

      const perfMem = performance as Performance & {
        memory?: { usedJSHeapSize: number };
      };
      const heapStart = perfMem.memory?.usedJSHeapSize ?? 0;
      const samples: number[] = [];

      // Warmup 8 frames + measure frameCount frames along deterministic camera + QR morph curve
      for (let f = -8; f < frameCount; f += 1) {
        const progress = Math.max(0, f) / Math.max(1, frameCount - 1);
        const qrMix =
          progress < 0.65 ? 0 : Math.min(1, (progress - 0.65) / 0.3);
        const yaw = 0.25 + progress * Math.PI * 1.4 * (1 - qrMix);
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cosX = Math.cos(0.22);
        const sinX = Math.sin(0.22);
        const stageCenterX = cssW * 0.5;
        const stageCenterY = cssH * 0.5;
        const activeScale = layout.treeScale;
        const tSec = 10 + Math.max(0, f) * (1 / 60);

        const project3D = (wx: number, wy: number, wz: number) => {
          const yRel = (wy - TREE_HEIGHT * 0.525) * (1 - qrMix);
          const rx = wx * cosY - wz * sinY;
          const rz = wx * sinY + wz * cosY;
          const ry = yRel * cosX - rz * sinX;
          const dz = yRel * sinX + rz * cosX;
          const persp = 1 / (1 - dz * 0.022 * (1 - qrMix));
          return {
            sx: stageCenterX + rx * activeScale * persp,
            sy: stageCenterY - ry * activeScale * persp,
            dz,
            persp,
          };
        };

        const t0 = performance.now();

        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, cssW, cssH);
        ctx2d.textAlign = "center";
        ctx2d.textBaseline = "middle";

        if (candidate === "c1-filltext" || candidate === "c2-canvas-atlas") {
          zBuf.fill(-Infinity);
          drawBackdropParticles(ctx2d, {
            cssW,
            cssH,
            freeWidth: cssW,
            stageCenterX,
            stageCenterY,
            isCompact: cssW < 640,
            fontSize: layout.fontSize,
            fontFamily,
            tSec,
            qrMix,
            curReduced: false,
            curSnow: true,
            curScenery: "snowfall",
            curTheme: theme,
            backdrop,
            starLimit: 130,
            snowLimit: 96,
          });
          const activeGlowCanvas = drawTreeGlowAndGround(ctx2d, {
            curTheme: theme,
            glowSpriteRef,
            bloomIntensity: Math.max(0, 1 - qrMix * 1.4),
            activeScale,
            stageCenterX,
            stageCenterY,
            topMix: 0,
            project3D,
          });
          const foliageArgs = {
            curCloud: cloud,
            curTheme: theme,
            curTopper: "star" as const,
            curShape: "classic" as const,
            curReduced: false,
            curShowGarland: true,
            curSupporter: true,
            qrMix,
            targetQrMix: qrMix > 0 ? 1 : 0,
            fromQrMix: 0,
            inTransition: qrMix > 0 && qrMix < 1,
            isQrMorph: qrMix > 0,
            qrElapsedSec: qrMix * 1.15,
            tSec,
            cosY,
            sinY,
            topMix: 0,
            isCompact: cssW < 640,
            activeScale,
            activeTier: "high" as const,
            fontSize: layout.fontSize,
            cellW: layout.cellW,
            cellH: layout.cellH,
            cols,
            rows,
            fontFamily,
            grow: { foliage: 1, garland: 1, lights: 1, starScale: 1 },
            activeGlowCanvas,
            zBuf,
            glyphBuf,
            colorBuf,
            alphaBuf,
            project3D,
          };
          if (candidate === "c1-filltext") {
            drawFoliageAndTopper(ctx2d, foliageArgs);
          } else {
            drawFoliageWithSpriteAtlas(ctx2d, { ...foliageArgs, dpr });
          }
        } else if (candidate === "c3-webgl2-instanced" && wglInst) {
          wglInst.render({
            cssW,
            cssH,
            dpr,
            fontSize: layout.fontSize,
            cellW: layout.cellW,
            cellH: layout.cellH,
            cols,
            rows,
            fontFamily,
            stageCenterX,
            stageCenterY,
            activeScale,
            topMix: 0,
            isCompact: cssW < 640,
            activeTier: "high",
            tSec,
            cosY,
            sinY,
            qrMix,
            targetQrMix: qrMix > 0 ? 1 : 0,
            fromQrMix: 0,
            inTransition: qrMix > 0 && qrMix < 1,
            isQrMorph: qrMix > 0,
            qrElapsedSec: qrMix * 1.15,
            curReduced: false,
            curSnow: true,
            curShowGarland: true,
            curShape: "classic",
            curScenery: "snowfall",
            curTheme: theme,
            curCloud: cloud,
            backdrop,
            starLimit: 130,
            snowLimit: 96,
            grow: { foliage: 1, garland: 1, lights: 1, starScale: 1 },
            zBuf,
            cellInstBuf,
            project3D,
          });
          drawSharedApexTopper(ctx2d, {
            curTopper: "star",
            curSupporter: true,
            curReduced: false,
            starColor: theme.star,
            glyphAlpha: Math.max(0, 1 - qrMix * 1.35),
            tSec,
            windWave: Math.sin(tSec * 0.7) * (1 - qrMix),
            activeScale,
            fontSize: layout.fontSize,
            cellW: layout.cellW,
            fontFamily,
            starScale: 1,
            project3D,
          });
        } else if (candidate === "c4-webgl2-post-shader" && wglPost) {
          wglPost.render({
            cssW,
            cssH,
            dpr,
            cellW: layout.cellW,
            cellH: layout.cellH,
            fontSize: layout.fontSize,
            fontFamily,
            activeScale,
            cosY,
            sinY,
            qrMix,
            theme,
            cloud,
          });
        }

        drawQrPlateAndOrnaments(ctx2d, {
          now: tSec * 1000,
          tSec,
          dpr,
          isCompact: cssW < 640,
          stageCenterX,
          stageCenterY,
          qrBoxSide: layout.qrBoxSide,
          fontFamily,
          curHandle: "bench_tree",
          curMatrix: matrix,
          curTheme: theme,
          curOrnaments: [],
          curShowOrnaments: true,
          curReduced: false,
          qrMix,
          targetQrMix: qrMix > 0 ? 1 : 0,
          fromQrMix: 0,
          inTransition: qrMix > 0 && qrMix < 1,
          isQrMorph: qrMix > 0,
          qrElapsedSec: qrMix * 1.15,
          dropAnimRef: dummyRef,
          hoveredIdRef: dummyHover,
          wiggleRef: dummyRef,
          project3D,
          debugHud: false,
          perf: { lastFps: 60, emaMs: 16.6 },
          activeTier: "high",
          snowLimit: 96,
          cloudCount: cloud.length,
        });

        const dtMs = performance.now() - t0;
        if (f >= 0) samples.push(dtMs);

        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      }

      const heapEnd = perfMem.memory?.usedJSHeapSize ?? 0;
      wglInst?.dispose();
      wglPost?.dispose();

      const sorted = [...samples].sort((a, b) => a - b);
      const meanMs =
        samples.reduce((acc, v) => acc + v, 0) / Math.max(1, samples.length);
      const p95Ms =
        sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ??
        meanMs;

      return {
        candidate,
        label,
        frames: samples.length,
        points: cloud.length,
        meanMs: Number(meanMs.toFixed(2)),
        p95Ms: Number(p95Ms.toFixed(2)),
        fps: Math.round(1000 / Math.max(0.5, meanMs)),
        heapDeltaMb: Number(
          Math.max(0, (heapEnd - heapStart) / (1024 * 1024)).toFixed(2),
        ),
      };
    },
    [backdrop, cloud, matrix, theme],
  );

  const runFullSuite = useCallback(async () => {
    if (running) return;
    setRunning(true);
    const rows: BenchResultRow[] = [];
    for (const item of CANDIDATES) {
      setActiveId(item.id);
      await new Promise((r) => setTimeout(r, 80));
      const res = await runCandidateFrames(item.id, item.label, 90);
      rows.push(res);
    }
    setResults(rows);
    setRunning(false);
    return rows;
  }, [runCandidateFrames, running]);

  useEffect(() => {
    const win = window as Window & {
      __runHohoBench?: () => Promise<BenchResultRow[] | undefined>;
    };
    win.__runHohoBench = runFullSuite;
    return () => {
      delete win.__runHohoBench;
    };
  }, [runFullSuite]);

  return (
    <main className="min-h-dvh bg-[#0B0D12] p-4 text-[#F6F2E9]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <p className="font-mono text-xs tracking-widest text-[#F5C451] uppercase">
              Dev-Only Renderer Benchmark · {cloud.length} Cloud Points
            </p>
            <h1 className="font-serif text-2xl">
              Hoho.xo Renderer Candidate Suite
            </h1>
          </div>
          <button
            type="button"
            id="run-bench-btn"
            disabled={running}
            onClick={() => void runFullSuite()}
            className="rounded-full bg-[#F5C451] px-4 py-2 text-sm font-semibold text-[#0B0D12] disabled:opacity-50"
          >
            {running ? "Running Suite..." : "Run All 4 Candidates"}
          </button>
        </header>

        <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
          <div
            ref={stageRef}
            className="relative h-[540px] w-full min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0B0D12]"
          >
            <canvas
              ref={glCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            <canvas
              ref={overlayCanvasRef}
              id="bench-overlay-canvas"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            <div className="absolute top-3 left-3 rounded-full border border-white/15 bg-black/70 px-3 py-1 font-mono text-xs">
              Active: {activeId}
            </div>
          </div>

          <section className="min-w-0 rounded-2xl border border-white/10 bg-[#11141C] p-4">
            <h2 className="mb-3 font-mono text-xs tracking-wider text-[#A5ABB8] uppercase">
              Measured Frame Execution Time
            </h2>
            {results.length === 0 ? (
              <p className="text-sm text-[#A5ABB8]">
                Click &ldquo;Run All 4 Candidates&rdquo; (or invoke{" "}
                <code className="font-mono">window.__runHohoBench()</code>) to
                record deterministic 90-frame orbit + QR morph metrics.
              </p>
            ) : (
              <pre
                id="bench-results-json"
                className="overflow-x-auto rounded-xl bg-black/50 p-3 font-mono text-xs text-[#F6F2E9]"
              >
                {JSON.stringify(results, null, 2)}
              </pre>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
