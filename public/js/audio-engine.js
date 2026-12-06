/* Hoho.xo v2 — Self-Hosted CC0 WAV Cues, Stereo Concert-Hall Convolution Reverb,
 * Procedural Cozy Fireplace Crackle, 10 Public-Domain Carols & Real-Time Audio Energy
 */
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
  let ctx = null, masterGain = null, musicBus = null, sfxBus = null, reverbSend = null;
  let fireNode = null, fireGain = null, fireTimer = null, fireOn = false;
  let playing = false, trackIdx = 0, mode = "carillon", timer = null, noteIdx = 0, nextTime = 0;
  let volume = 0.85, muted = false;
  let pulseEnergy = 0;
  const listeners = new Set();

  function buildHallImpulse(c, seconds = 2.1, decay = 2.6) {
    const rate = c.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = c.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i += 1) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return buf;
  }

  function ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(ctx.destination);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 4600;
      lp.connect(masterGain);

      const conv = ctx.createConvolver();
      conv.buffer = buildHallImpulse(ctx);
      reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.36;
      reverbSend.connect(conv);
      conv.connect(lp);

      musicBus = ctx.createGain();
      musicBus.gain.value = 0.36;
      musicBus.connect(lp);
      musicBus.connect(reverbSend);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.65;
      sfxBus.connect(lp);
      sfxBus.connect(reverbSend);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function emit() {
    const snap = { playing, trackIdx, track: TRACKS[trackIdx], mode, fireOn, volume, muted };
    listeners.forEach((fn) => fn(snap));
  }

  function applyGainRamp() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(muted ? 0 : volume, now, 0.08);
  }

  function voice(c, dest, freq, t, dur, gain, warm) {
    if (freq <= 0) return;
    pulseEnergy = Math.min(1, pulseEnergy + 0.55);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.28, dur));
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + Math.max(0.32, dur + 0.04));

    // Celesta harmonic shimmer (2x overtone)
    const h = c.createOscillator();
    const hg = c.createGain();
    h.type = "sine";
    h.frequency.setValueAtTime(freq * 2, t);
    hg.gain.setValueAtTime(0.0001, t);
    hg.gain.linearRampToValueAtTime(gain * 0.22, t + 0.006);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.16, dur * 0.55));
    h.connect(hg);
    hg.connect(dest);
    h.start(t);
    h.stop(t + Math.max(0.2, dur * 0.6));

    if (warm) {
      const p = c.createOscillator();
      const pg = c.createGain();
      p.type = "triangle";
      p.frequency.setValueAtTime(freq * 0.5, t);
      pg.gain.setValueAtTime(0.0001, t);
      pg.gain.linearRampToValueAtTime(gain * 0.36, t + 0.03);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.38, dur * 1.25));
      p.connect(pg);
      pg.connect(dest);
      p.start(t);
      p.stop(t + Math.max(0.42, dur * 1.3));
    }
  }

  function startFireplace() {
    const c = ensureCtx();
    if (!c || fireNode) return;
    // Warm pink-noise hearth rumble
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i += 1) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.015) * 0.45;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 340;
    fireGain = c.createGain();
    fireGain.gain.value = 0.16;
    src.connect(lp);
    lp.connect(fireGain);
    fireGain.gain.value = 0.28;
    fireGain.connect(masterGain || c.destination);
    src.start();
    fireNode = src;
    fireOn = true;

    // Gentle wood ember crackle pops (routed through masterGain so volume & mute work!)
    fireTimer = setInterval(() => {
      if (!fireOn || !ctx || document.hidden) return;
      if (Math.random() > 0.62) return;
      const now = ctx.currentTime;
      const pop = ctx.createOscillator();
      const pg = ctx.createGain();
      pop.type = "triangle";
      pop.frequency.setValueAtTime(850 + Math.random() * 1950, now);
      pop.frequency.exponentialRampToValueAtTime(130, now + 0.028);
      pg.gain.setValueAtTime(0.036 + Math.random() * 0.04, now);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
      pop.connect(pg);
      pg.connect(masterGain || ctx.destination);
      pop.start(now);
      pop.stop(now + 0.035);
    }, 170);
    emit();
  }

  function stopFireplace() {
    fireOn = false;
    if (fireTimer) { clearInterval(fireTimer); fireTimer = null; }
    if (fireNode) {
      try { fireNode.stop(); } catch (_) {}
      fireNode = null;
    }
    emit();
  }

  function tick() {
    if (!playing || !ctx || document.hidden) return;
    const tr = TRACKS[trackIdx];
    const spb = 60 / tr.bpm;
    while (nextTime < ctx.currentTime + 0.25) {
      const [f, b] = tr.notes[noteIdx % tr.notes.length];
      const step = Math.max(0.08, b * spb);
      if (f > 0) voice(ctx, musicBus, f, nextTime, Math.min(1.5, step * 1.35), 0.062, mode === "carillon");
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
    const targetIdx = typeof idx === "number" ? ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length : trackIdx;
    // Clicking the currently active track toggles playback off (BUG-04)
    if (playing && typeof idx === "number" && targetIdx === trackIdx) {
      stop();
      return;
    }
    trackIdx = targetIdx;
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
    pulseEnergy = 1.0;
    if (kind === "firework") {
      const now = c.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) =>
        voice(c, sfxBus, f, now + i * 0.045, 0.55, 0.055, true)
      );
      return;
    }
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
    seq.forEach((f, i) => voice(c, sfxBus, f, now + i * 0.05, 0.42, 0.058, false));
  }

  window.HohoAudio = {
    TRACKS,
    subscribe(fn) { listeners.add(fn); fn({ playing, trackIdx, track: TRACKS[trackIdx], mode, fireOn, volume, muted }); },
    toggle() { if (playing) stop(); else playTrack(trackIdx); },
    toggleFireplace() { if (fireOn) stopFireplace(); else startFireplace(); },
    playTrack,
    next() { playTrack(trackIdx + 1); },
    prev() { playTrack(trackIdx - 1); },
    setMode(m) { mode = m === "musicbox" ? "musicbox" : "carillon"; emit(); },
    setVolume(v) {
      const n = Number(v);
      volume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.85;
      if (volume > 0 && muted) muted = false;
      applyGainRamp();
      emit();
    },
    toggleMute() {
      muted = !muted;
      applyGainRamp();
      emit();
    },
    playCue,
    pauseForExport() {
      const wasPlaying = playing;
      if (playing) stop();
      return wasPlaying;
    },
    resumeAfterExport() {
      if (!playing) playTrack(trackIdx);
    },
    getEnergy() {
      pulseEnergy *= 0.92;
      return pulseEnergy;
    },
  };
})();
