export {
  CHRISTMAS_TRACKS,
  computeSynthLoopDuration,
  type ChristmasTrack,
  type MusicAudioMode,
  type PlaylistSnapshot,
} from "@/features/audio/carol-catalog";

export {
  createExportHolidayAudioTrack,
  getCurrentChristmasTrack,
  getPlaylistSnapshot,
  isChristmasMusicPlaying,
  nextChristmasTrack,
  prevChristmasTrack,
  seekChristmasMusic,
  selectChristmasTrack,
  setChristmasAudioMode,
  setChristmasLoopOne,
  setChristmasShuffle,
  setChristmasVolume,
  startChristmasMusic,
  stopChristmasMusic,
  subscribePlaylist,
  toggleChristmasMusic,
} from "@/features/audio/playlist-engine";

export { playOrnamentChime } from "@/features/audio/synth-voices";
