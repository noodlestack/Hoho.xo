"use client";

import dynamic from "next/dynamic";
import {
  STATIC_FALLBACK_ASCII,
  type AsciiTreeCanvasProps,
} from "@/components/tree/canvas-types";

export function StaticTreePlaceholder({
  label = "Loading interactive 3D ASCII Christmas tree",
}: {
  label?: string;
}) {
  return (
    <div
      className="tree-canvas-wrap flex items-center justify-center"
      role="img"
      aria-label={label}
    >
      <pre
        className="static-tree-pre text-center opacity-75 select-none"
        aria-hidden="true"
      >
        {STATIC_FALLBACK_ASCII}
      </pre>
    </div>
  );
}

const LazyAsciiTreeCanvas = dynamic(
  () =>
    import("@/components/ascii-tree-canvas").then((mod) => mod.AsciiTreeCanvas),
  {
    ssr: false,
    loading: () => <StaticTreePlaceholder />,
  },
);

export function TreeStage(props: AsciiTreeCanvasProps) {
  return <LazyAsciiTreeCanvas {...props} />;
}
