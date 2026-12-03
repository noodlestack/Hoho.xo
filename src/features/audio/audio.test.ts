import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHRISTMAS_TRACKS,
  computeSynthLoopDuration,
  getPlaylistSnapshot,
  nextChristmasTrack,
  setChristmasAudioMode,
} from "@/lib/sound";

describe("self-hosted CC0 & Public Domain audio engine", () => {
  it("keeps all 10 holiday carols 100% Public Domain with zero external URLs", () => {
    expect(CHRISTMAS_TRACKS).toHaveLength(10);
    for (const track of CHRISTMAS_TRACKS) {
      expect(track.license).toBe("Public Domain");
      expect("audioUrl" in track).toBe(false);
      expect(computeSynthLoopDuration(track)).toBeGreaterThan(4);
    }
  });

  it("bundles genuine RIFF WAVE UI cues under 25 KB each in public/audio", () => {
    for (const file of ["drop.wav", "open.wav", "qr.wav"]) {
      const fullPath = path.join(process.cwd(), "public", "audio", file);
      expect(fs.existsSync(fullPath)).toBe(true);
      const buf = fs.readFileSync(fullPath);
      expect(buf.byteLength).toBeGreaterThan(44);
      expect(buf.byteLength).toBeLessThan(25 * 1024);
      expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("ascii")).toBe("WAVE");
    }
  });

  it("switches self-hosted playlist modes and advances tracks cleanly", () => {
    const initial = getPlaylistSnapshot();
    expect(initial.mode).toBe("carillon");
    setChristmasAudioMode("musicbox");
    expect(getPlaylistSnapshot().mode).toBe("musicbox");
    setChristmasAudioMode("carillon");
    const next = nextChristmasTrack();
    expect(next.id).not.toBe(initial.track.id);
  });
});
