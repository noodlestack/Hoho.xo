import {
  CHRISTMAS_TRACKS,
  computeSynthLoopDuration,
  type ChristmasTrack,
  type MusicAudioMode,
  type PlaylistSnapshot,
} from "./carol-catalog";
import {
  createExportHolidayAudioTrack as createExportTrackWithIndex,
  getAudioContextBuses,
  getExistingMusicBus,
  triggerCelestaVoice,
  triggerWarmCarillonVoice,
} from "./synth-voices";

let currentTrackIdx = 0;
let musicPlaying = false;
let currentTimeSec = 0;
let durationSec = computeSynthLoopDuration(CHRISTMAS_TRACKS[0]);
let volumeLevel = 0.72;
let shuffleEnabled = false;
let loopOneEnabled = false;
let audioMode: MusicAudioMode = "carillon";

let schedulerId: number | null = null;
let noteIndex = 0;
let nextNoteTime = 0;
let synthStartedAt = 0;

const listeners = new Set<(snap: PlaylistSnapshot) => void>();

function emitSnapshot(): void {
  const snap = getPlaylistSnapshot();
  listeners.forEach((cb) => {
    try {
      cb(snap);
    } catch {
      // Ignore listener errors
    }
  });
}

export function getPlaylistSnapshot(): PlaylistSnapshot {
  const track = CHRISTMAS_TRACKS[currentTrackIdx] ?? CHRISTMAS_TRACKS[0];
  return {
    playing: musicPlaying,
    loading: false,
    trackIndex: currentTrackIdx,
    track,
    currentTime: currentTimeSec,
    duration: durationSec || computeSynthLoopDuration(track),
    volume: volumeLevel,
    shuffle: shuffleEnabled,
    loopOne: loopOneEnabled,
    mode: audioMode,
  };
}

export function subscribePlaylist(
  listener: (snap: PlaylistSnapshot) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function advanceToNextIndex(): void {
  if (shuffleEnabled && CHRISTMAS_TRACKS.length > 1) {
    let pick = currentTrackIdx;
    for (let i = 0; i < 6 && pick === currentTrackIdx; i += 1) {
      pick = Math.floor(Math.random() * CHRISTMAS_TRACKS.length);
    }
    currentTrackIdx = pick;
  } else {
    currentTrackIdx = (currentTrackIdx + 1) % CHRISTMAS_TRACKS.length;
  }
}

function scheduleMusicTick(): void {
  const { ctx, musicBus } = getExistingMusicBus();
  if (!musicPlaying || !ctx || !musicBus) return;
  if (typeof document !== "undefined" && document.hidden) return;

  const track = CHRISTMAS_TRACKS[currentTrackIdx] ?? CHRISTMAS_TRACKS[0];
  const secPerBeat = 60 / track.tempoBpm;
  const loopDur = Math.max(4, computeSynthLoopDuration(track));
  durationSec = loopDur;
  currentTimeSec = Math.max(0, (ctx.currentTime - synthStartedAt) % loopDur);

  while (nextNoteTime < ctx.currentTime + 0.28) {
    const [freq, beats] = track.notes[noteIndex % track.notes.length];
    const stepSec = Math.max(0.08, beats * secPerBeat);

    if (freq > 0) {
      if (audioMode === "carillon") {
        triggerWarmCarillonVoice(
          ctx,
          musicBus,
          freq,
          nextNoteTime,
          Math.min(1.45, stepSec * 1.35),
          0.062,
        );
      } else {
        triggerCelestaVoice(
          ctx,
          musicBus,
          freq,
          nextNoteTime,
          Math.min(1.35, stepSec * 1.35),
          0.058,
        );
        if (beats >= 2) {
          triggerCelestaVoice(
            ctx,
            musicBus,
            freq * 0.5,
            nextNoteTime,
            Math.min(1.4, stepSec * 1.25),
            0.026,
          );
        }
      }
    }

    nextNoteTime += stepSec;
    noteIndex += 1;
    if (noteIndex >= track.notes.length) {
      noteIndex = 0;
      if (!loopOneEnabled) {
        advanceToNextIndex();
      }
      synthStartedAt = nextNoteTime;
    }
  }
  emitSnapshot();
}

function stopSynthPlayback(): void {
  if (schedulerId !== null && typeof window !== "undefined") {
    window.clearInterval(schedulerId);
    schedulerId = null;
  }
  const { ctx, musicBus } = getExistingMusicBus();
  if (ctx && musicBus) {
    try {
      const now = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setValueAtTime(musicBus.gain.value, now);
      musicBus.gain.linearRampToValueAtTime(0.0001, now + 0.1);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function startSynthPlayback(startOffsetSec = 0): boolean {
  const buses = getAudioContextBuses(volumeLevel);
  if (!buses) return false;
  const { ctx, musicBus } = buses;
  stopSynthPlayback();
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setValueAtTime(0.44 * volumeLevel, ctx.currentTime);

  const track = CHRISTMAS_TRACKS[currentTrackIdx] ?? CHRISTMAS_TRACKS[0];
  const secPerBeat = 60 / track.tempoBpm;
  durationSec = Math.max(4, computeSynthLoopDuration(track));

  let elapsed = 0;
  let targetNoteIdx = 0;
  for (let i = 0; i < track.notes.length; i += 1) {
    const step = Math.max(0.08, track.notes[i][1] * secPerBeat);
    if (elapsed + step > startOffsetSec) {
      targetNoteIdx = i;
      break;
    }
    elapsed += step;
  }

  musicPlaying = true;
  noteIndex = targetNoteIdx;
  currentTimeSec = elapsed;
  synthStartedAt = ctx.currentTime - elapsed;
  nextNoteTime = ctx.currentTime + 0.04;
  scheduleMusicTick();

  if (typeof window !== "undefined") {
    schedulerId = window.setInterval(scheduleMusicTick, 120);
  }
  emitSnapshot();
  return true;
}

export function getCurrentChristmasTrack(): ChristmasTrack {
  return CHRISTMAS_TRACKS[currentTrackIdx] ?? CHRISTMAS_TRACKS[0];
}

export function isChristmasMusicPlaying(): boolean {
  return musicPlaying;
}

export function startChristmasMusic(trackIndex?: number): boolean {
  try {
    if (typeof trackIndex === "number" && Number.isFinite(trackIndex)) {
      currentTrackIdx =
        ((Math.floor(trackIndex) % CHRISTMAS_TRACKS.length) +
          CHRISTMAS_TRACKS.length) %
        CHRISTMAS_TRACKS.length;
    }
    return startSynthPlayback(0);
  } catch {
    musicPlaying = false;
    emitSnapshot();
    return false;
  }
}

export function stopChristmasMusic(): void {
  musicPlaying = false;
  stopSynthPlayback();
  emitSnapshot();
}

export function toggleChristmasMusic(): boolean {
  if (musicPlaying) {
    stopChristmasMusic();
    return false;
  }
  return startChristmasMusic(currentTrackIdx);
}

export function nextChristmasTrack(): ChristmasTrack {
  advanceToNextIndex();
  currentTimeSec = 0;
  durationSec = computeSynthLoopDuration(getCurrentChristmasTrack());
  if (musicPlaying) {
    startChristmasMusic(currentTrackIdx);
  } else {
    emitSnapshot();
  }
  return getCurrentChristmasTrack();
}

export function prevChristmasTrack(): ChristmasTrack {
  if (currentTimeSec > 3 && musicPlaying) {
    startSynthPlayback(0);
    return getCurrentChristmasTrack();
  }
  currentTrackIdx =
    (currentTrackIdx - 1 + CHRISTMAS_TRACKS.length) % CHRISTMAS_TRACKS.length;
  currentTimeSec = 0;
  durationSec = computeSynthLoopDuration(getCurrentChristmasTrack());
  if (musicPlaying) {
    startChristmasMusic(currentTrackIdx);
  } else {
    emitSnapshot();
  }
  return getCurrentChristmasTrack();
}

export function selectChristmasTrack(index: number): ChristmasTrack {
  startChristmasMusic(index);
  return getCurrentChristmasTrack();
}

export function seekChristmasMusic(nextTimeSec: number): void {
  if (!Number.isFinite(nextTimeSec) || nextTimeSec < 0) return;
  const clamped = Math.min(Math.max(0, nextTimeSec), Math.max(1, durationSec));
  if (musicPlaying) {
    startSynthPlayback(clamped);
  } else {
    currentTimeSec = clamped;
    emitSnapshot();
  }
}

export function setChristmasVolume(nextVolume: number): void {
  volumeLevel = Math.max(0, Math.min(1, nextVolume));
  const { ctx, musicBus } = getExistingMusicBus();
  if (ctx && musicBus && musicPlaying) {
    musicBus.gain.setValueAtTime(0.44 * volumeLevel, ctx.currentTime);
  }
  emitSnapshot();
}

export function setChristmasShuffle(enabled: boolean): void {
  shuffleEnabled = enabled;
  emitSnapshot();
}

export function setChristmasLoopOne(enabled: boolean): void {
  loopOneEnabled = enabled;
  emitSnapshot();
}

export function setChristmasAudioMode(mode: MusicAudioMode): void {
  if (audioMode === mode) return;
  audioMode = mode;
  if (musicPlaying) {
    startSynthPlayback(currentTimeSec);
  } else {
    emitSnapshot();
  }
}

export function createExportHolidayAudioTrack(
  durationMs: number,
  trackIndex = currentTrackIdx,
): { audioTrack: MediaStreamTrack; cleanup: () => void } | null {
  return createExportTrackWithIndex(durationMs, trackIndex);
}
