import { CHRISTMAS_TRACKS } from "./carol-catalog";

let sharedCtx: AudioContext | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;

export type SampledCueKind = "drop" | "open" | "qr";

const BUNDLED_CUE_PATHS: Record<SampledCueKind, string> = {
  drop: "/audio/drop.wav",
  open: "/audio/open.wav",
  qr: "/audio/qr.wav",
};

const cueBufferCache = new Map<SampledCueKind, AudioBuffer | null>();
const pendingCueLoads = new Map<SampledCueKind, Promise<void>>();

export function getAudioContextBuses(initialVolume = 0.72): {
  ctx: AudioContext;
  musicBus: GainNode;
  sfxBus: GainNode;
} | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || !musicBus || !sfxBus) {
    sharedCtx = new AudioCtx();
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(3, sharedCtx.currentTime);

    const lowpass = sharedCtx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(3800, sharedCtx.currentTime);

    lowpass.connect(compressor);
    compressor.connect(sharedCtx.destination);

    musicBus = sharedCtx.createGain();
    musicBus.gain.setValueAtTime(0.44 * initialVolume, sharedCtx.currentTime);
    musicBus.connect(lowpass);

    sfxBus = sharedCtx.createGain();
    sfxBus.gain.setValueAtTime(0.65, sharedCtx.currentTime);
    sfxBus.connect(lowpass);
  }

  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume().catch(() => {});
  }
  return { ctx: sharedCtx, musicBus, sfxBus };
}

export function getExistingMusicBus(): {
  ctx: AudioContext | null;
  musicBus: GainNode | null;
} {
  return { ctx: sharedCtx, musicBus };
}

function preloadCueBuffer(
  ctx: AudioContext,
  kind: SampledCueKind,
  url: string,
): void {
  if (
    typeof fetch !== "function" ||
    cueBufferCache.has(kind) ||
    pendingCueLoads.has(kind)
  ) {
    return;
  }
  const job = fetch(url, { cache: "force-cache" })
    .then(async (res) => {
      if (!res.ok) {
        cueBufferCache.set(kind, null);
        return;
      }
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      cueBufferCache.set(kind, decoded);
    })
    .catch(() => {
      cueBufferCache.set(kind, null);
    })
    .finally(() => {
      pendingCueLoads.delete(kind);
    });
  pendingCueLoads.set(kind, job);
}

function playDecodedCueBuffer(
  ctx: AudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
): void {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.setValueAtTime(0.5, ctx.currentTime);
  source.connect(gain);
  gain.connect(destination);
  source.start();
}

/** Crystalline music-box tine voice with octave harmonic shimmer. */
export function triggerCelestaVoice(
  ctx: AudioContext,
  destination: AudioNode,
  freqHz: number,
  startTime: number,
  durationNoteSec: number,
  peakGain: number,
): void {
  if (freqHz <= 0) return;

  const mainOsc = ctx.createOscillator();
  const mainGain = ctx.createGain();
  mainOsc.type = "sine";
  mainOsc.frequency.setValueAtTime(freqHz, startTime);

  mainGain.gain.setValueAtTime(0.0001, startTime);
  mainGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
  mainGain.gain.exponentialRampToValueAtTime(
    0.0001,
    startTime + Math.max(0.22, durationNoteSec),
  );

  mainOsc.connect(mainGain);
  mainGain.connect(destination);
  mainOsc.start(startTime);
  mainOsc.stop(startTime + Math.max(0.25, durationNoteSec + 0.03));

  const harmonicOsc = ctx.createOscillator();
  const harmonicGain = ctx.createGain();
  harmonicOsc.type = "triangle";
  harmonicOsc.frequency.setValueAtTime(freqHz * 2, startTime);

  harmonicGain.gain.setValueAtTime(0.0001, startTime);
  harmonicGain.gain.linearRampToValueAtTime(peakGain * 0.22, startTime + 0.008);
  harmonicGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);

  harmonicOsc.connect(harmonicGain);
  harmonicGain.connect(destination);
  harmonicOsc.start(startTime);
  harmonicOsc.stop(startTime + 0.2);
}

/** Warm Carillon & Chamber Pad voice (bell fundamental + detuned warm pad + fifth resonance). */
export function triggerWarmCarillonVoice(
  ctx: AudioContext,
  destination: AudioNode,
  freqHz: number,
  startTime: number,
  durationNoteSec: number,
  peakGain: number,
): void {
  if (freqHz <= 0) return;

  triggerCelestaVoice(
    ctx,
    destination,
    freqHz,
    startTime,
    durationNoteSec * 1.15,
    peakGain * 0.85,
  );

  const padOsc = ctx.createOscillator();
  const padFilter = ctx.createBiquadFilter();
  const padGain = ctx.createGain();

  padOsc.type = "triangle";
  padOsc.frequency.setValueAtTime(freqHz * 0.5, startTime);
  padOsc.detune.setValueAtTime(4, startTime);

  padFilter.type = "lowpass";
  padFilter.frequency.setValueAtTime(Math.min(1800, freqHz * 2.2), startTime);

  const padDur = Math.max(0.32, durationNoteSec * 1.35);
  padGain.gain.setValueAtTime(0.0001, startTime);
  padGain.gain.linearRampToValueAtTime(peakGain * 0.42, startTime + 0.045);
  padGain.gain.exponentialRampToValueAtTime(0.0001, startTime + padDur);

  padOsc.connect(padFilter);
  padFilter.connect(padGain);
  padGain.connect(destination);
  padOsc.start(startTime);
  padOsc.stop(startTime + padDur + 0.04);
}

/**
 * Creates a clean WebAudio MediaStream playing the current Christmas track's celesta arrangement
 * for embedding crystal-clear holiday audio inside exported HD MP4/WebM videos.
 */
export function createExportHolidayAudioTrack(
  durationMs: number,
  trackIndex = 0,
): { audioTrack: MediaStreamTrack; cleanup: () => void } | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const offlineLiveCtx = new AudioCtx();
    if (typeof offlineLiveCtx.createMediaStreamDestination !== "function") {
      void offlineLiveCtx.close().catch(() => {});
      return null;
    }
    const dest = offlineLiveCtx.createMediaStreamDestination();
    const masterGain = offlineLiveCtx.createGain();
    masterGain.gain.setValueAtTime(0.45, offlineLiveCtx.currentTime);
    masterGain.connect(dest);

    if (offlineLiveCtx.state === "suspended") {
      void offlineLiveCtx.resume().catch(() => {});
    }

    const track = CHRISTMAS_TRACKS[trackIndex] ?? CHRISTMAS_TRACKS[0];
    const secPerBeat = 60 / track.tempoBpm;
    const totalSec = durationMs / 1000;
    let cursor = offlineLiveCtx.currentTime + 0.05;
    let idx = 0;

    while (cursor < offlineLiveCtx.currentTime + totalSec) {
      const [freq, beats] = track.notes[idx % track.notes.length];
      const stepSec = Math.max(0.08, beats * secPerBeat);
      if (freq > 0) {
        triggerWarmCarillonVoice(
          offlineLiveCtx,
          masterGain,
          freq,
          cursor,
          Math.min(1.2, stepSec * 1.3),
          0.14,
        );
      }
      cursor += stepSec;
      idx += 1;
    }

    const fadeStart =
      offlineLiveCtx.currentTime + Math.max(0.2, totalSec - 0.35);
    masterGain.gain.setValueAtTime(0.45, fadeStart);
    masterGain.gain.linearRampToValueAtTime(
      0.0001,
      offlineLiveCtx.currentTime + totalSec,
    );

    const streamTrack = dest.stream.getAudioTracks()[0];
    if (!streamTrack) {
      void offlineLiveCtx.close().catch(() => {});
      return null;
    }

    return {
      audioTrack: streamTrack,
      cleanup: () => {
        try {
          streamTrack.stop();
        } catch {
          // Ignore
        }
        void offlineLiveCtx.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}

/**
 * Plays warm winter sound effects synced to user gestures (ornament hang, unwrap, QR morph, UI click),
 * using self-hosted CC0 `/audio/{drop,open,qr}.wav` samples with instant Web Audio fallback.
 */
export function playOrnamentChime(
  kind: "drop" | "open" | "qr" | "click" | "celebrate" | "seal",
): void {
  try {
    const buses = getAudioContextBuses();
    if (!buses) return;
    const { ctx, sfxBus: dest } = buses;

    if (kind === "drop" || kind === "open" || kind === "qr") {
      const cached = cueBufferCache.get(kind);
      if (cached) {
        playDecodedCueBuffer(ctx, dest, cached);
        return;
      }
      const url = BUNDLED_CUE_PATHS[kind];
      if (url && !cueBufferCache.has(kind)) {
        preloadCueBuffer(ctx, kind, url);
      }
    }

    const now = ctx.currentTime;
    const patterns: Record<
      typeof kind,
      { freqs: number[]; spacing: number; duration: number; gain: number }
    > = {
      drop: {
        freqs: [1046.5, 1318.51, 1567.98, 2093.0],
        spacing: 0.06,
        duration: 0.6,
        gain: 0.055,
      },
      open: {
        freqs: [587.33, 880.0, 1174.66],
        spacing: 0.05,
        duration: 0.5,
        gain: 0.048,
      },
      seal: {
        freqs: [523.25, 659.25, 783.99, 1046.5],
        spacing: 0.055,
        duration: 0.52,
        gain: 0.05,
      },
      qr: {
        freqs: [783.99, 1174.66, 1567.98],
        spacing: 0.04,
        duration: 0.38,
        gain: 0.036,
      },
      click: {
        freqs: [1318.51],
        spacing: 0,
        duration: 0.14,
        gain: 0.022,
      },
      celebrate: {
        freqs: [659.25, 783.99, 1046.5, 1318.51],
        spacing: 0.075,
        duration: 0.65,
        gain: 0.055,
      },
    };

    const spec = patterns[kind];
    spec.freqs.forEach((freq, idx) => {
      triggerCelestaVoice(
        ctx,
        dest,
        freq,
        now + idx * spec.spacing,
        spec.duration,
        spec.gain,
      );
    });
  } catch {
    // Ignore audio context restrictions gracefully
  }
}
