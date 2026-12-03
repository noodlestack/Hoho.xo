import fs from "node:fs";
import path from "node:path";

/**
 * Generates three tiny, tactile, 100% original CC0 WAV UI cues (< 25 KB each)
 * for Hoho.xo:
 *  - public/audio/drop.wav (~16 KB): warm celesta arpeggio + brass hook transient
 *  - public/audio/open.wav (~14 KB): soft parchment envelope brush + D5/A5/D6 chord
 *  - public/audio/qr.wav   (~11 KB): crisp tactile G5 -> D6 harmonic morph cue
 *
 * Format: 16-bit PCM mono @ 16,000 Hz (universally decoded by Web Audio API).
 * License: Creative Commons Zero v1.0 Universal (CC0 1.0).
 */

const SAMPLE_RATE = 16000;
const OUT_DIR = path.join(process.cwd(), "public", "audio");

function writeWavMono16(filePath, samplesFloat) {
  const numSamples = samplesFloat.length;
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // 1 channel (mono)
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-0.98, Math.min(0.98, samplesFloat[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buf);
  return buf.byteLength;
}

function addBellTone(out, freq, startSec, durSec, peak) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const endIdx = Math.min(
    out.length,
    Math.floor((startSec + durSec) * SAMPLE_RATE),
  );
  for (let i = startIdx; i < endIdx; i += 1) {
    const t = (i - startIdx) / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const decay = Math.exp(-t * (5.8 / Math.max(0.18, durSec)));
    const fundamental = Math.sin(2 * Math.PI * freq * t);
    const overtone =
      0.24 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 14);
    const shimmer =
      freq * 3 < SAMPLE_RATE * 0.45
        ? 0.08 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 22)
        : 0;
    out[i] += peak * attack * decay * (fundamental + overtone + shimmer);
  }
}

// Deterministic LCG PRNG for clean repeatable parchment rustle
let seed = 0x5f3759df;
function nextNoise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed / 0xffffffff) * 2 - 1;
}

function generateDropCue() {
  const out = new Float32Array(Math.floor(0.48 * SAMPLE_RATE));
  // Subtle pine-branch hook click at t=0
  addBellTone(out, 1760, 0.0, 0.05, 0.14);
  // Warm C6 -> E6 -> G6 -> C7 celesta bloom
  const notes = [1046.5, 1318.51, 1567.98, 2093.0];
  notes.forEach((f, idx) => {
    addBellTone(out, f, 0.02 + idx * 0.052, 0.34 - idx * 0.03, 0.24);
  });
  return out;
}

function generateOpenCue() {
  const out = new Float32Array(Math.floor(0.42 * SAMPLE_RATE));
  // Soft filtered paper rustle envelope over first 95ms
  let lp = 0;
  const rustleSamples = Math.floor(0.095 * SAMPLE_RATE);
  for (let i = 0; i < rustleSamples; i += 1) {
    const t = i / SAMPLE_RATE;
    const env = Math.sin((Math.PI * i) / rustleSamples);
    const raw = nextNoise();
    lp = lp * 0.62 + raw * 0.38;
    out[i] += lp * env * 0.11 * Math.exp(-t * 8);
  }
  // Warm D5 -> A5 -> F#6 wax-seal & parchment chord
  addBellTone(out, 587.33, 0.04, 0.36, 0.24);
  addBellTone(out, 880.0, 0.085, 0.32, 0.2);
  addBellTone(out, 1479.98, 0.13, 0.27, 0.16);
  return out;
}

function generateQrCue() {
  const out = new Float32Array(Math.floor(0.32 * SAMPLE_RATE));
  // Crisp tactile two-step harmonic lock (G5 -> D6 -> G6)
  addBellTone(out, 783.99, 0.0, 0.22, 0.22);
  addBellTone(out, 1174.66, 0.045, 0.24, 0.22);
  addBellTone(out, 1567.98, 0.09, 0.21, 0.16);
  return out;
}

const results = [
  [
    "drop.wav",
    writeWavMono16(path.join(OUT_DIR, "drop.wav"), generateDropCue()),
  ],
  [
    "open.wav",
    writeWavMono16(path.join(OUT_DIR, "open.wav"), generateOpenCue()),
  ],
  ["qr.wav", writeWavMono16(path.join(OUT_DIR, "qr.wav"), generateQrCue())],
];

for (const [name, bytes] of results) {
  if (bytes >= 25 * 1024) {
    throw new Error(`${name} exceeded 25 KB budget (${bytes} bytes)`);
  }
  console.log(`Generated public/audio/${name}: ${bytes} bytes (< 25 KB)`);
}
