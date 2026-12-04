/* Hoho.xo — 100% Self-Hosted CC0 WAV Cues & 10 Public Domain Holiday Carols */
(function () {
  const N = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0,
  };

  const TRACKS = [
    { id: "jingle-bells", title: "Jingle Bells", artist: "James Lord Pierpont (1857)", bpm: 142,
      notes: [[N.E5,1],[N.E5,1],[N.E5,2],[N.E5,1],[N.E5,1],[N.E5,2],[N.E5,1],[N.G5,1],[N.C5,1.5],[N.D5,0.5],[N.E5,3],[0,1],[N.F5,1],[N.F5,1],[N.F5,1.5],[N.F5,0.5],[N.F5,1],[N.E5,1],[N.E5,1],[N.D5,1],[N.D5,1],[N.E5,1],[N.D5,2],[N.G5,2]] },
    { id: "carol-of-the-bells", title: "Carol of the Bells", artist: "Mykola Leontovych (1916)", bpm: 156,
      notes: [[N.Bb4,1],[N.A4,0.5],[N.Bb4,0.5],[N.G4,1],[N.Bb4,1],[N.A4,0.5],[N.Bb4,0.5],[N.G4,1],[N.D5,1],[N.C5,0.5],[N.D5,0.5],[N.Bb4,1],[N.G5,1],[N.F5,0.5],[N.Eb5,0.5],[N.D5,1.5]] },
    { id: "silent-night", title: "Silent Night", artist: "Franz Xaver Gruber (1818)", bpm: 92,
      notes: [[N.G4,1.5],[N.A4,0.5],[N.G4,1],[N.E4,3],[N.G4,1.5],[N.A4,0.5],[N.G4,1],[N.E4,3],[N.D5,2],[N.D5,1],[N.B4,3],[N.C5,2],[N.C5,1],[N.G4,3]] },
    { id: "merry-christmas", title: "We Wish You a Merry Christmas", artist: "Traditional (16th c.)", bpm: 132,
      notes: [[N.G4,1],[N.C5,1],[N.C5,0.5],[N.D5,0.5],[N.C5,0.5],[N.B4,0.5],[N.A4,1],[N.A4,1],[N.D5,1],[N.D5,0.5],[N.E5,0.5],[N.D5,0.5],[N.C5,0.5],[N.B4,1],[N.G4,1],[N.C5,2]] },
    { id: "deck-the-halls", title: "Deck the Halls", artist: "Traditional Welsh Air (1862)", bpm: 138,
      notes: [[N.G5,1.5],[N.F5,0.5],[N.E5,1],[N.D5,1],[N.C5,1],[N.D5,1],[N.E5,1],[N.C5,1],[N.D5,0.5],[N.E5,0.5],[N.F5,0.5],[N.D5,0.5],[N.E5,1.5],[N.D5,0.5],[N.C5,2]] },
    { id: "sugar-plum-fairy", title: "Dance of the Sugar Plum Fairy", artist: "P. I. Tchaikovsky (1892)", bpm: 124,
      notes: [[N.G5,0.5],[N.E5,0.5],[N.G5,1],[N.Fs5,1],[N.Eb5,1],[N.E5,1],[N.D5,0.5],[N.D5,0.5],[N.D5,1],[N.Cs5,0.5],[N.Cs5,0.5],[N.Cs5,1],[N.C5,0.5],[N.C5,0.5],[N.C5,1],[N.B4,2]] },
    { id: "o-holy-night", title: "O Holy Night", artist: "Adolphe Adam (1847)", bpm: 88,
      notes: [[N.E4,1.5],[N.E4,0.5],[N.E4,1],[N.G4,2],[N.G4,1],[N.A4,1.5],[N.A4,0.5],[N.F4,1],[N.A4,2],[N.C5,1],[N.G4,2],[N.E4,1],[N.C4,2]] },
    { id: "joy-to-the-world", title: "Joy to the World", artist: "Lowell Mason (1839)", bpm: 120,
      notes: [[N.C5,2],[N.B4,1.5],[N.A4,0.5],[N.G4,3],[N.F4,1],[N.E4,2],[N.D4,2],[N.C4,3],[N.G4,1],[N.A4,2],[N.B4,2],[N.C5,3]] },
    { id: "hark-the-herald", title: "Hark! The Herald Angels Sing", artist: "Felix Mendelssohn (1840)", bpm: 116,
      notes: [[N.C4,1],[N.F4,1],[N.F4,1.5],[N.E4,0.5],[N.F4,1],[N.A4,1],[N.A4,1],[N.G4,1],[N.C5,1],[N.C5,1],[N.C5,1.5],[N.Bb4,0.5],[N.A4,1],[N.G4,1],[N.A4,2]] },
    { id: "o-tannenbaum", title: "O Christmas Tree", artist: "Ernst Anschütz (1824)", bpm: 108,
      notes: [[N.C4,1],[N.F4,1.5],[N.F4,0.5],[N.F4,1],[N.G4,1],[N.A4,1.5],[N.A4,0.5],[N.A4,1],[N.G4,0.5],[N.A4,0.5],[N.Bb4,1],[N.E4,1],[N.G4,1],[N.F4,2]] },
  ];

  const CUE_URLS = { drop: "/audio/drop.wav", open: "/audio/open.wav", qr: "/audio/qr.wav" };
  const cueCache = new Map();
  let ctx = null, musicBus = null, sfxBus = null;
  let playing = false, trackIdx = 0, mode = "carillon", timer = null, noteIdx = 0, nextTime = 0;
  const listeners = new Set();

  function ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 3800;
      lp.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.34;
      musicBus.connect(lp);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.6;
      sfxBus.connect(lp);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function emit() {
    const snap = { playing, trackIdx, track: TRACKS[trackIdx], mode };
    listeners.forEach((fn) => fn(snap));
  }

  function voice(c, dest, freq, t, dur, gain, warm) {
    if (freq <= 0) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.22, dur));
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + Math.max(0.25, dur + 0.03));

    if (warm) {
      const p = c.createOscillator();
      const pg = c.createGain();
      p.type = "triangle";
      p.frequency.setValueAtTime(freq * 0.5, t);
      pg.gain.setValueAtTime(0.0001, t);
      pg.gain.linearRampToValueAtTime(gain * 0.38, t + 0.04);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.32, dur * 1.2));
      p.connect(pg);
      pg.connect(dest);
      p.start(t);
      p.stop(t + Math.max(0.35, dur * 1.25));
    }
  }

  function tick() {
    if (!playing || !ctx || document.hidden) return;
    const tr = TRACKS[trackIdx];
    const spb = 60 / tr.bpm;
    while (nextTime < ctx.currentTime + 0.25) {
      const [f, b] = tr.notes[noteIdx % tr.notes.length];
      const step = Math.max(0.08, b * spb);
      if (f > 0) voice(ctx, musicBus, f, nextTime, Math.min(1.4, step * 1.3), 0.065, mode === "carillon");
      nextTime += step;
      noteIdx += 1;
      if (noteIdx >= tr.notes.length) {
        noteIdx = 0;
        trackIdx = (trackIdx + 1) % TRACKS.length;
        emit();
      }
    }
  }

  function playTrack(idx) {
    if (typeof idx === "number") trackIdx = ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    const c = ensureCtx();
    if (!c) return;
    if (timer) clearInterval(timer);
    playing = true;
    noteIdx = 0;
    nextTime = c.currentTime + 0.04;
    tick();
    timer = setInterval(tick, 120);
    emit();
  }

  function stop() {
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    emit();
  }

  function playCue(kind) {
    const c = ensureCtx();
    if (!c || !sfxBus) return;
    if (CUE_URLS[kind]) {
      const cached = cueCache.get(kind);
      if (cached) {
        const src = c.createBufferSource();
        src.buffer = cached;
        src.connect(sfxBus);
        src.start();
        return;
      }
      if (!cueCache.has(kind)) {
        cueCache.set(kind, null);
        fetch(CUE_URLS[kind])
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .then((ab) => (ab ? c.decodeAudioData(ab) : null))
          .then((buf) => { if (buf) cueCache.set(kind, buf); })
          .catch(() => {});
      }
    }
    const now = c.currentTime;
    const seq = kind === "open" ? [587.33, 880, 1174.66] : kind === "qr" ? [783.99, 1174.66] : [1046.5, 1318.51, 1567.98];
    seq.forEach((f, i) => voice(c, sfxBus, f, now + i * 0.05, 0.36, 0.055, false));
  }

  window.HohoAudio = {
    TRACKS,
    subscribe(fn) { listeners.add(fn); fn({ playing, trackIdx, track: TRACKS[trackIdx], mode }); },
    toggle() { if (playing) stop(); else playTrack(trackIdx); },
    playTrack,
    next() { playTrack(trackIdx + 1); },
    prev() { playTrack(trackIdx - 1); },
    setMode(m) { mode = m; if (playing) playTrack(trackIdx); else emit(); },
    playCue,
  };
})();
