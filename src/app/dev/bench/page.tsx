import { notFound } from "next/navigation";

export default async function DevBenchPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  const { RendererBenchHarness } =
    await import("@/features/tree/bench/renderer-bench-harness");
  return <RendererBenchHarness />;
}
