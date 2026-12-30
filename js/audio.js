// Hochwertige prozedurale 90er-Jahre-Soundeffekte & dynamischer 3-Track-Retro-Soundtrack (Web Audio API)
// Mastering-Kette: DynamicsCompressor + Stereo-Industrie-Hall (Convolver) + Gitarren-Overdrive (WaveShaper) + Stereo-Panning
window.MilutinAudio = (function () {
  let ctx = null;
  let enabled = true;
  let musicEnabled = true;
  let speechEnabled = true;

  // Audio-Graph
  let masterGain = null;
  let compressor = null;
  let sfxGain = null;
  let sfxDryBus = null;
  let reverbNode = null;
  let reverbGain = null;
  let musicGain = null;
  let musicFilter = null;

  // Vorberechnete Puffer & Kurven
  let whiteNoiseBuf = null;
  let pinkNoiseBuf = null;
  let distortionCurve = null;

  // Musik-Sequencer Zustand
  let currentTrack = "none"; // "none" | "menu" | "gameplay" | "jukebox"
  let trackBeforeJukebox = "gameplay";
  let jukeboxTimer = null;
  let musicPaused = false;
  let combatIntensity = 0.25; // 0.0 .. 1.0
  let bossMode = false;
  let endbossMode = false;
  let seqTimer = null;
  let nextStepTime = 0;
  let currentStep = 0;

  // Security-Alarm-Sirenen-Taktgeber
  let lastAlarmBeep = 0;

  function buildDistortionCurve(amount) {
    const n = 512;
    const curve = new Float32Array(n);
    const k = amount || 24;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * (1 + k * 0.25));
    }
    return curve;
  }

  function buildImpulseResponse(ac, duration, decay) {
    const rate = ac.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ac.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        // Leichte frühe Reflexionen einer Industriehalle
        const early = (i === Math.floor(rate * 0.017) || i === Math.floor(rate * 0.039)) ? 0.45 : 0;
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = (lp * 0.85 + early * (ch === 0 ? 1 : -0.85)) * env;
      }
    }
    return buf;
  }

  function buildPinkNoise(ac, seconds) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return buf;
  }

  // Autoplay-Schutz: AudioContext erst nach echter Benutzerinteraktion erzeugen/fortsetzen
  let userUnlocked = false;

  function ensureContext(fromUserGesture) {
    if (!enabled) return null;
    if (fromUserGesture) userUnlocked = true;
    if (!ctx && !userUnlocked) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (_) {
        return null;
      }

      // Master-Bus + sanfter Kompressor gegen Clipping
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.80;

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -13;
      compressor.knee.value = 14;
      compressor.ratio.value = 5.5;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.16;

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // SFX-Bus + Stereo-Industrie-Hall
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.88;
      sfxGain.connect(compressor);

      sfxDryBus = ctx.createGain();
      sfxDryBus.gain.value = 1.0;
      sfxDryBus.connect(sfxGain);

      reverbNode = ctx.createConvolver();
      reverbNode.buffer = buildImpulseResponse(ctx, 1.1, 2.8);
      reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.32;
      reverbNode.connect(reverbGain);
      reverbGain.connect(sfxGain);

      // Separater Musik-Bus mit dynamischem Tiefpass-Filter (für Pause/Ducking)
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = "lowpass";
      musicFilter.frequency.value = musicPaused ? 750 : 16000;
      musicFilter.Q.value = 0.7;

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.0001;
      musicFilter.connect(musicGain);
      musicGain.connect(compressor);

      // Rausch-Puffer & Verzerrungskurve
      const nLen = Math.floor(ctx.sampleRate * 1.5);
      whiteNoiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const wd = whiteNoiseBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) wd[i] = Math.random() * 2 - 1;

      pinkNoiseBuf = buildPinkNoise(ctx, 1.5);
      distortionCurve = buildDistortionCurve(26);
    }

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // Stereo-Panning-Helfer
  function createPanner(ac, pan) {
    if (typeof ac.createStereoPanner === "function") {
      const p = ac.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan || 0));
      return p;
    }
    return ac.createGain();
  }

  // Musik kurz sanft ducken (bei Explosionen, Shotgun, Boss-Schreien)
  let duckTimeout = null;
  function duckMusic(amount, holdSec) {
    if (!ctx || !musicGain || !musicEnabled || currentTrack === "none" || musicPaused) return;
    const t = ctx.currentTime;
    const baseVol = currentTrack === "jukebox" ? 0.38 : currentTrack === "menu" ? 0.42 : 0.34;
    const target = Math.max(0.07, baseVol * (1 - amount));
    musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(target, t, 0.02);
    if (duckTimeout) clearTimeout(duckTimeout);
    duckTimeout = setTimeout(() => {
      if (ctx && musicGain && musicEnabled && enabled && !musicPaused && currentTrack !== "none") {
        const vol = currentTrack === "jukebox" ? 0.38 : currentTrack === "menu" ? 0.42 : 0.34;
        musicGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.18);
      }
    }, (holdSec || 0.35) * 1000);
  }

  // ==================== BASIS-SYNTH-PRIMITIVE (SFX-BUS MIT HALL & PANNING) ====================
  function playNoise(opts) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.15;
    const buf = opts.pink ? pinkNoiseBuf : whiteNoiseBuf;
    if (!buf) return;

    const src = ac.createBufferSource();
    src.buffer = buf;
    if (opts.playbackRate) src.playbackRate.value = opts.playbackRate;

    const filter = ac.createBiquadFilter();
    filter.type = opts.filterType || "bandpass";
    filter.Q.value = opts.q !== undefined ? opts.q : 1.2;
    filter.frequency.setValueAtTime(opts.freq || 1000, t);
    if (opts.endFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(24, opts.endFreq), t + dur);
    }

    let lastNode = filter;
    if (opts.drive) {
      const shaper = ac.createWaveShaper();
      shaper.curve = buildDistortionCurve(opts.drive);
      shaper.oversample = "2x";
      lastNode.connect(shaper);
      lastNode = shaper;
    }

    const gain = ac.createGain();
    const peak = opts.gain !== undefined ? opts.gain : 0.3;
    const attack = opts.attack || 0.003;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filter.connect(gain);
    lastNode.connect(gain);
    const panner = createPanner(ac, opts.pan || 0);
    gain.connect(panner);
    panner.connect(sfxDryBus);

    if (opts.reverb) {
      const send = ac.createGain();
      send.gain.value = opts.reverb;
      panner.connect(send);
      send.connect(reverbNode);
    }

    src.connect(filter);
    const offset = Math.random() * Math.max(0.05, buf.duration - dur - 0.1);
    src.start(t, offset, dur + 0.02);
  }

  function playTone(opts) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.15;

    const osc = ac.createOscillator();
    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(Math.max(18, opts.startFreq || 220), t);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, opts.endFreq), t + dur);
    }

    let tail = osc;
    if (opts.filterFreq) {
      const f = ac.createBiquadFilter();
      f.type = opts.filterType || "lowpass";
      f.frequency.setValueAtTime(opts.filterFreq, t);
      if (opts.filterEndFreq) f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.filterEndFreq), t + dur);
      f.Q.value = opts.q || 1.0;
      osc.connect(f);
      tail = f;
    }

    if (opts.drive) {
      const shaper = ac.createWaveShaper();
      shaper.curve = buildDistortionCurve(opts.drive);
      tail.connect(shaper);
      tail = shaper;
    }

    const gain = ac.createGain();
    const peak = opts.gain !== undefined ? opts.gain : 0.25;
    const attack = opts.attack || 0.004;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    tail.connect(gain);
    const panner = createPanner(ac, opts.pan || 0);
    gain.connect(panner);
    panner.connect(sfxDryBus);

    if (opts.reverb) {
      const send = ac.createGain();
      send.gain.value = opts.reverb;
      panner.connect(send);
      send.connect(reverbNode);
    }

    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // ==================== DRUCKVOLLE, MEHRSCHICHTIGE 90s-SOUNDEFFEKTE ====================

  // Menü-Button-Klick
  function playUiClick() {
    playTone({ type: "triangle", startFreq: 620, endFreq: 320, duration: 0.045, gain: 0.14 });
    playNoise({ duration: 0.03, filterType: "bandpass", freq: 2400, q: 2.0, gain: 0.11, reverb: 0.15 });
  }

  // M1911 Pistole: Transient-Klick + Sub-Punch + Metall-Knall + Schlitten + Hall
  function playPistol(pan) {
    const p = pan || 0;
    duckMusic(0.22, 0.16);
    // Scharfer Initial-Transient
    playNoise({ duration: 0.025, filterType: "highpass", freq: 2800, gain: 0.36, pan: p, reverb: 0.25 });
    // Satter Mündungsknall mit leichtem Drive
    playNoise({ duration: 0.14, filterType: "bandpass", freq: 1350, endFreq: 320, q: 0.9, gain: 0.58, drive: 12, pan: p, reverb: 0.65 });
    // Druckvoller Tiefton-Punch
    playTone({ type: "triangle", startFreq: 195, endFreq: 42, duration: 0.11, gain: 0.48, drive: 8, pan: p });
    // Nachhallender Hall-Schweif
    playNoise({ pink: true, duration: 0.24, filterType: "lowpass", freq: 1100, endFreq: 280, gain: 0.22, delay: 0.02, pan: p, reverb: 0.85 });
    // Metallisches Schlitten-Klacken
    playTone({ type: "square", startFreq: 1180, endFreq: 640, duration: 0.028, gain: 0.09, delay: 0.06, filterFreq: 2600, pan: p * 0.6 });
    // Dezentes Hülsen-Klingeln kurz danach
    playTone({ type: "triangle", startFreq: 4200, endFreq: 3400, duration: 0.04, gain: 0.06, delay: 0.18, pan: Math.min(0.8, p + 0.25) });
  }

  // Shotgun: Doppel-Detonation + satter Sub-Bass + mechanisches Nachpumpen + Hall
  function playShotgun(pan) {
    const p = pan || 0;
    duckMusic(0.45, 0.45);
    // Harter Sprengknall
    playNoise({ duration: 0.045, filterType: "highpass", freq: 1800, gain: 0.45, pan: p, reverb: 0.4 });
    playNoise({ pink: true, duration: 0.34, filterType: "lowpass", freq: 1900, endFreq: 260, q: 0.8, gain: 0.85, drive: 18, pan: p, reverb: 0.95 });
    // Sub-Bass-Donner
    playTone({ type: "sawtooth", startFreq: 135, endFreq: 26, duration: 0.24, gain: 0.62, drive: 14, filterFreq: 420, pan: p });
    playTone({ type: "sine", startFreq: 90, endFreq: 24, duration: 0.28, gain: 0.55, pan: p });
    // Weiter Hallecho in der Industriehalle
    playNoise({ pink: true, duration: 0.42, filterType: "lowpass", freq: 700, endFreq: 160, gain: 0.28, delay: 0.04, pan: p, reverb: 1.0 });
    // Mechanisches Nachpumpen
    playShotgunPump(p);
  }

  function playShotgunPump(pan) {
    const p = pan || 0;
    // Zurückziehen (Schack)
    playNoise({ duration: 0.065, filterType: "bandpass", freq: 1900, endFreq: 950, q: 2.2, gain: 0.24, delay: 0.30, pan: p, reverb: 0.25 });
    playTone({ type: "square", startFreq: 290, endFreq: 140, duration: 0.05, gain: 0.14, delay: 0.31, filterFreq: 1400, pan: p });
    // Vorwärts Verriegeln (Klack)
    playNoise({ duration: 0.055, filterType: "bandpass", freq: 2500, endFreq: 1400, q: 2.5, gain: 0.28, delay: 0.45, pan: p, reverb: 0.25 });
    playTone({ type: "square", startFreq: 420, endFreq: 240, duration: 0.045, gain: 0.16, delay: 0.46, filterFreq: 2200, pan: p });
    // Kurzes Hülsen-Klimpern
    playTone({ type: "triangle", startFreq: 3600, endFreq: 2800, duration: 0.045, gain: 0.07, delay: 0.52, pan: Math.min(0.8, p + 0.3) });
  }

  // RPG-Raketenwerfer: Zündungsknall + kräftiger Raketen-Jet + Hall
  function playRPG(pan) {
    const p = pan || 0;
    duckMusic(0.42, 0.5);
    // Abschuss-Punch
    playTone({ type: "sawtooth", startFreq: 220, endFreq: 45, duration: 0.18, gain: 0.52, drive: 16, filterFreq: 600, pan: p, reverb: 0.7 });
    playNoise({ pink: true, duration: 0.52, filterType: "bandpass", freq: 2200, endFreq: 750, q: 1.4, gain: 0.56, drive: 10, pan: p, reverb: 0.85 });
    // Nachbrenner-Dröhnklang
    playTone({ type: "sawtooth", startFreq: 420, endFreq: 105, duration: 0.44, gain: 0.30, filterFreq: 1100, filterEndFreq: 260, pan: p, reverb: 0.6 });
    // Metallisches Klick des Abzugs
    playNoise({ duration: 0.03, filterType: "bandpass", freq: 3200, q: 3, gain: 0.25, pan: p });
  }

  // Explosion: Dreistufige Film-Detonation (Sub-Punch + Nachbeben + Splitter + Hall)
  function playExplosion(pan) {
    const p = pan || 0;
    duckMusic(0.65, 0.78);
    // 1. Harter Initial-Einschlag mit Overdrive
    playNoise({ duration: 0.18, filterType: "lowpass", freq: 2800, endFreq: 400, gain: 0.72, drive: 26, pan: p, reverb: 0.8 });
    playTone({ type: "sawtooth", startFreq: 115, endFreq: 20, duration: 0.42, gain: 0.65, drive: 24, filterFreq: 350, pan: p, reverb: 0.5 });
    playTone({ type: "sine", startFreq: 82, endFreq: 18, duration: 0.55, gain: 0.68, pan: p });
    // 2. Tiefes rollendes Nachbeben (rosa Rauschen)
    playNoise({ pink: true, duration: 0.88, filterType: "lowpass", freq: 820, endFreq: 110, gain: 0.66, drive: 12, delay: 0.03, pan: p, reverb: 1.0 });
    // 3. Splitter & funkelnde Trümmer
    playNoise({ duration: 0.26, filterType: "bandpass", freq: 1900, endFreq: 620, q: 1.6, gain: 0.34, delay: 0.02, pan: p, reverb: 0.7 });
    playNoise({ duration: 0.18, filterType: "highpass", freq: 2400, gain: 0.18, delay: 0.12, pan: p, reverb: 0.5 });
  }

  // Schwere Industrie-Stahltür (Hydraulik + Schienengrollen + Anschlag)
  function playDoor(pan) {
    const p = pan || 0;
    // Hydraulisches Druckluft-Zischen
    playNoise({ pink: true, duration: 0.36, filterType: "bandpass", freq: 1300, endFreq: 620, q: 1.8, gain: 0.28, pan: p, reverb: 0.4 });
    // Tiefes Schienengrollen
    playTone({ type: "triangle", startFreq: 110, endFreq: 158, duration: 0.18, gain: 0.24, pan: p });
    playTone({ type: "sawtooth", startFreq: 165, endFreq: 95, duration: 0.22, gain: 0.18, delay: 0.16, filterFreq: 520, pan: p });
    // Schweres Einrasten am Ende
    playNoise({ duration: 0.07, filterType: "lowpass", freq: 900, gain: 0.26, delay: 0.34, pan: p, reverb: 0.5 });
  }

  // Verriegelte Tür
  function playLocked() {
    playTone({ type: "sawtooth", startFreq: 155, endFreq: 115, duration: 0.14, gain: 0.26, filterFreq: 600, reverb: 0.25 });
    playTone({ type: "sawtooth", startFreq: 115, endFreq: 78, duration: 0.18, gain: 0.28, delay: 0.14, filterFreq: 500, reverb: 0.3 });
    playNoise({ duration: 0.04, filterType: "bandpass", freq: 1600, q: 3, gain: 0.18 });
  }

  // Medkit / Pickup
  function playPickup() {
    playTone({ type: "triangle", startFreq: 523.25, endFreq: 523.25, duration: 0.09, gain: 0.22, reverb: 0.35 });
    playTone({ type: "triangle", startFreq: 783.99, endFreq: 783.99, duration: 0.14, gain: 0.24, delay: 0.07, reverb: 0.45 });
    playTone({ type: "sine", startFreq: 1567.98, endFreq: 1567.98, duration: 0.12, gain: 0.12, delay: 0.07, reverb: 0.5 });
  }

  // Waffen-Pickup (metallisches Durchladen + Power-Akkord!)
  function playWeaponPickup() {
    playNoise({ duration: 0.05, filterType: "bandpass", freq: 2200, q: 2.5, gain: 0.22 });
    playTone({ type: "sawtooth", startFreq: 165, endFreq: 220, duration: 0.14, gain: 0.22, filterFreq: 1400, drive: 8, reverb: 0.35 });
    [330, 440, 659.25].forEach((f, idx) => {
      playTone({ type: "triangle", startFreq: f, endFreq: f * 1.01, duration: 0.18, gain: 0.22, delay: 0.08 + idx * 0.07, reverb: 0.45 });
    });
  }

  // Blaue Keycard (Datenleser-Piep + strahlender Akkord)
  function playKeycard() {
    playTone({ type: "sine", startFreq: 1320, endFreq: 1320, duration: 0.06, gain: 0.16 });
    playTone({ type: "sine", startFreq: 1760, endFreq: 1760, duration: 0.07, gain: 0.16, delay: 0.06 });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone({ type: "triangle", startFreq: f, endFreq: f, duration: 0.22, gain: 0.24, delay: 0.14 + idx * 0.065, reverb: 0.55 });
    });
  }

  // Spieler-Treffer (tiefer Milutin-Grunt + dumpfer Einschlag)
  function playHurt() {
    const jitter = 0.92 + Math.random() * 0.16;
    // Stimmhafter Milutin-Grunt (Sägezahn durch Vokal-Formant ~460Hz)
    playTone({ type: "sawtooth", startFreq: 165 * jitter, endFreq: 82 * jitter, duration: 0.2, gain: 0.34, filterType: "bandpass", filterFreq: 460, filterEndFreq: 260, q: 2.2, drive: 10, reverb: 0.25 });
    // Dumpfer Einschlag
    playTone({ type: "triangle", startFreq: 115, endFreq: 42, duration: 0.14, gain: 0.44 });
    playNoise({ pink: true, duration: 0.13, filterType: "lowpass", freq: 900, endFreq: 250, gain: 0.32 });
  }

  // Gegner getroffen
  function playEnemyHit(pan) {
    const p = pan || 0;
    const j = 0.88 + Math.random() * 0.24;
    playTone({ type: "square", startFreq: 380 * j, endFreq: 115 * j, duration: 0.09, gain: 0.22, filterFreq: 1600, pan: p, reverb: 0.2 });
    playNoise({ duration: 0.08, filterType: "bandpass", freq: 1450 * j, endFreq: 500, q: 1.4, gain: 0.26, pan: p, reverb: 0.25 });
  }

  // Gegner stirbt (unterschiedliche Alien- vs. Pig-Cop-Schreie, leicht variiert)
  function playEnemyDie(isPig, pan) {
    const p = pan || 0;
    const j = 0.9 + Math.random() * 0.22;
    if (isPig) {
      // Tiefes kehliges Pig-Cop-Röcheln + Fall-Thud
      playTone({ type: "sawtooth", startFreq: 195 * j, endFreq: 58 * j, duration: 0.34, gain: 0.36, filterFreq: 720, filterEndFreq: 180, q: 2.4, drive: 12, pan: p, reverb: 0.45 });
      playTone({ type: "sawtooth", startFreq: 148 * j, endFreq: 44 * j, duration: 0.28, gain: 0.28, delay: 0.07, filterFreq: 450, pan: p });
      playNoise({ pink: true, duration: 0.14, filterType: "lowpass", freq: 650, gain: 0.28, delay: 0.24, pan: p, reverb: 0.3 });
    } else {
      // Scharfer Alien-Todes Schrei + Zischen
      playTone({ type: "sawtooth", startFreq: 680 * j, endFreq: 95 * j, duration: 0.32, gain: 0.34, filterType: "bandpass", filterFreq: 1150, filterEndFreq: 320, q: 2.0, drive: 10, pan: p, reverb: 0.5 });
      playTone({ type: "square", startFreq: 410 * j, endFreq: 110 * j, duration: 0.22, gain: 0.18, delay: 0.04, filterFreq: 1400, pan: p });
      playNoise({ pink: true, duration: 0.24, filterType: "bandpass", freq: 1400, endFreq: 350, gain: 0.26, delay: 0.05, pan: p, reverb: 0.4 });
    }
  }

  // NEU: Gegner alarmiert / entdeckt den Spieler
  function playEnemyAlert(isPig, pan) {
    const p = pan || 0;
    const j = 0.92 + Math.random() * 0.16;
    if (isPig) {
      // Polizeifunk-Knistern + tiefes empörtes Grunzen
      playNoise({ duration: 0.06, filterType: "bandpass", freq: 2100, q: 3.0, gain: 0.14, pan: p });
      playTone({ type: "sawtooth", startFreq: 155 * j, endFreq: 105 * j, duration: 0.22, gain: 0.28, filterFreq: 520, q: 2.5, drive: 8, delay: 0.04, pan: p, reverb: 0.35 });
      playTone({ type: "sawtooth", startFreq: 210 * j, endFreq: 115 * j, duration: 0.16, gain: 0.24, filterFreq: 620, q: 2.2, delay: 0.16, pan: p, reverb: 0.35 });
    } else {
      // Bedrohliches Alien-Kreischen
      playTone({ type: "sawtooth", startFreq: 440 * j, endFreq: 890 * j, duration: 0.13, gain: 0.24, filterType: "bandpass", filterFreq: 1500, q: 2.5, pan: p, reverb: 0.4 });
      playTone({ type: "square", startFreq: 860 * j, endFreq: 520 * j, duration: 0.14, gain: 0.18, delay: 0.11, filterFreq: 1800, pan: p, reverb: 0.4 });
    }
  }

  // Trooper-Plasma-Projektil (heißes Knistern + FM-Zap)
  function playPlasma(pan) {
    const p = pan || 0;
    playTone({ type: "sawtooth", startFreq: 820, endFreq: 165, duration: 0.18, gain: 0.26, filterFreq: 1800, filterEndFreq: 420, drive: 12, pan: p, reverb: 0.35 });
    playNoise({ duration: 0.11, filterType: "bandpass", freq: 2400, endFreq: 900, q: 2.0, gain: 0.22, pan: p });
  }

  // NEU: Octaball-Energiegeschoss (elektrisch-doppelter Cyan-Puls!)
  function playOctaball(pan) {
    const p = pan || 0;
    playTone({ type: "sawtooth", startFreq: 1180, endFreq: 220, duration: 0.26, gain: 0.30, filterFreq: 2400, filterEndFreq: 480, drive: 14, pan: p, reverb: 0.55 });
    playTone({ type: "sine", startFreq: 1760, endFreq: 440, duration: 0.22, gain: 0.22, delay: 0.04, pan: p, reverb: 0.55 });
    playNoise({ duration: 0.16, filterType: "highpass", freq: 2600, gain: 0.18, delay: 0.02, pan: p });
  }

  // NEU: Octabrain lädt Energie-Angriff auf (aufsteigendes elektrisches Summen!)
  function playBossCharge(pan) {
    const p = pan || 0;
    playTone({ type: "sawtooth", startFreq: 180, endFreq: 920, duration: 0.48, gain: 0.26, filterFreq: 1400, filterEndFreq: 3200, drive: 14, pan: p, reverb: 0.65 });
    playTone({ type: "sine", startFreq: 360, endFreq: 1840, duration: 0.46, gain: 0.18, pan: p, reverb: 0.65 });
  }

  // NEU: Octabrain Wutphase / Brüllen (bedrohlicher mehrstimmiger Alien-Brüller!)
  function playBossRoar(pan) {
    const p = pan || 0;
    duckMusic(0.45, 0.65);
    playTone({ type: "sawtooth", startFreq: 340, endFreq: 72, duration: 0.62, gain: 0.42, filterType: "bandpass", filterFreq: 780, filterEndFreq: 220, q: 2.2, drive: 22, pan: p, reverb: 0.85 });
    playTone({ type: "sawtooth", startFreq: 510, endFreq: 118, duration: 0.54, gain: 0.30, delay: 0.05, filterType: "bandpass", filterFreq: 1300, filterEndFreq: 380, q: 2.6, drive: 16, pan: p, reverb: 0.85 });
    playNoise({ pink: true, duration: 0.55, filterType: "lowpass", freq: 1200, endFreq: 240, gain: 0.34, drive: 14, pan: p, reverb: 0.9 });
  }

  // NEU: Alien Overlord Endboss-Brüller (gigantischer, metallischer Dreiklang + Erdbeben-Subbass!)
  function playOverlordRoar(pan) {
    const p = pan || 0;
    duckMusic(0.35, 0.95);
    // Tiefe Erdbeben-Druckwelle
    playTone({ type: "sine", startFreq: 118, endFreq: 26, duration: 0.95, gain: 0.58, pan: p, reverb: 0.95 });
    // Verzerrter Alien-Herrscher-Brüller (3 verstimmte Stimmen)
    playTone({ type: "sawtooth", startFreq: 240, endFreq: 52, duration: 0.88, gain: 0.44, filterType: "bandpass", filterFreq: 640, filterEndFreq: 160, q: 2.6, drive: 28, pan: p, reverb: 0.95 });
    playTone({ type: "sawtooth", startFreq: 365, endFreq: 88, duration: 0.82, gain: 0.34, delay: 0.05, filterType: "bandpass", filterFreq: 1120, filterEndFreq: 280, q: 3.0, drive: 22, pan: p, reverb: 0.95 });
    playTone({ type: "square", startFreq: 175, endFreq: 44, duration: 0.74, gain: 0.28, delay: 0.08, filterFreq: 520, drive: 18, pan: p, reverb: 0.9 });
    playNoise({ pink: true, duration: 0.85, filterType: "lowpass", freq: 1600, endFreq: 180, gain: 0.42, drive: 16, pan: p, reverb: 1.0 });
  }

  // NEU: Overlord-Plasma-Geschoss (schweres violett-harmonisches Energietorpedo)
  function playOverlordOrb(pan) {
    const p = pan || 0;
    playTone({ type: "sawtooth", startFreq: 760, endFreq: 115, duration: 0.30, gain: 0.34, filterFreq: 2100, filterEndFreq: 320, drive: 18, pan: p, reverb: 0.65 });
    playTone({ type: "triangle", startFreq: 1140, endFreq: 190, duration: 0.26, gain: 0.24, delay: 0.03, drive: 10, pan: p, reverb: 0.65 });
    playNoise({ duration: 0.18, filterType: "bandpass", freq: 1900, endFreq: 520, q: 1.8, gain: 0.22, pan: p, reverb: 0.45 });
  }

  // NEU: Nova-Bodenangriff Vorwarnung (dringlicher, unheilvoller Zwei-Ton-Warnton)
  function playStrikeWarn(pan) {
    const p = pan || 0;
    playTone({ type: "square", startFreq: 520, endFreq: 760, duration: 0.16, gain: 0.22, filterFreq: 2200, pan: p, reverb: 0.45 });
    playTone({ type: "square", startFreq: 760, endFreq: 1080, duration: 0.18, gain: 0.24, delay: 0.22, filterFreq: 2600, pan: p, reverb: 0.5 });
    playTone({ type: "sine", startFreq: 260, endFreq: 520, duration: 0.42, gain: 0.20, delay: 0.04, pan: p, reverb: 0.5 });
  }

  // NEU: Overlord Nova-Einschlag (gewaltige Energie-Detonation)
  function playNovaBlast(pan) {
    const p = pan || 0;
    duckMusic(0.45, 0.55);
    playTone({ type: "sine", startFreq: 145, endFreq: 24, duration: 0.56, gain: 0.62, pan: p, reverb: 0.9 });
    playTone({ type: "sawtooth", startFreq: 440, endFreq: 42, duration: 0.46, gain: 0.44, filterFreq: 1600, filterEndFreq: 180, drive: 22, pan: p, reverb: 0.9 });
    playNoise({ pink: true, duration: 0.66, filterType: "lowpass", freq: 2600, endFreq: 220, gain: 0.54, drive: 14, pan: p, reverb: 0.95 });
    playTone({ type: "triangle", startFreq: 1480, endFreq: 320, duration: 0.24, gain: 0.22, delay: 0.03, pan: p, reverb: 0.7 });
  }

  // NEU: Overlord Reaktorschild aktivieren / Treffer abprallen
  function playShieldUp(pan) {
    const p = pan || 0;
    playTone({ type: "sine", startFreq: 280, endFreq: 920, duration: 0.34, gain: 0.28, pan: p, reverb: 0.7 });
    playTone({ type: "triangle", startFreq: 560, endFreq: 1840, duration: 0.30, gain: 0.22, delay: 0.05, pan: p, reverb: 0.7 });
  }

  function playShieldDeflect(pan) {
    const p = pan || 0;
    const j = 0.9 + Math.random() * 0.22;
    playTone({ type: "sine", startFreq: 1380 * j, endFreq: 620 * j, duration: 0.14, gain: 0.26, pan: p, reverb: 0.55 });
    playTone({ type: "triangle", startFreq: 840 * j, endFreq: 1520 * j, duration: 0.12, gain: 0.18, pan: p, reverb: 0.5 });
  }

  // NEU: Overlord Kern-Kollaps / dramatische Todes-Sequenz
  function playOverlordDeath(pan) {
    const p = pan || 0;
    duckMusic(0.25, 1.4);
    playTone({ type: "sawtooth", startFreq: 640, endFreq: 28, duration: 1.35, gain: 0.48, filterType: "bandpass", filterFreq: 1400, filterEndFreq: 120, q: 2.4, drive: 26, pan: p, reverb: 1.0 });
    playTone({ type: "sawtooth", startFreq: 390, endFreq: 20, duration: 1.25, gain: 0.40, delay: 0.08, filterFreq: 800, drive: 20, pan: p, reverb: 1.0 });
    playTone({ type: "sine", startFreq: 110, endFreq: 22, duration: 1.45, gain: 0.58, delay: 0.05, pan: p, reverb: 1.0 });
    playNoise({ pink: true, duration: 1.35, filterType: "lowpass", freq: 2200, endFreq: 120, gain: 0.50, drive: 16, pan: p, reverb: 1.0 });
  }

  // NEU: Giftgrüne Toxic-Fass-Explosion (zischende Säure + tiefer Dumpf-Knall)
  function playToxicExplode(pan) {
    const p = pan || 0;
    duckMusic(0.6, 0.72);
    playTone({ type: "sawtooth", startFreq: 98, endFreq: 22, duration: 0.48, gain: 0.56, drive: 22, filterFreq: 480, pan: p, reverb: 0.85 });
    playNoise({ pink: true, duration: 0.78, filterType: "lowpass", freq: 1100, endFreq: 160, gain: 0.62, drive: 12, pan: p, reverb: 0.95 });
    // Ätzendes Säure-Zischen + Blubbern
    playNoise({ duration: 0.55, filterType: "bandpass", freq: 3200, endFreq: 1100, q: 2.4, gain: 0.34, delay: 0.04, pan: p, reverb: 0.65 });
    playTone({ type: "sine", startFreq: 480, endFreq: 115, duration: 0.28, gain: 0.24, delay: 0.06, pan: p, reverb: 0.5 });
    playTone({ type: "sine", startFreq: 340, endFreq: 88, duration: 0.26, gain: 0.22, delay: 0.22, pan: p, reverb: 0.45 });
  }

  // NEU: Querschläger / Einschlag an Wand
  function playWallHit(pan) {
    const p = pan || 0;
    const j = 0.85 + Math.random() * 0.3;
    // Kurzes Beton-Bröckeln / Metall-Zing
    playNoise({ duration: 0.09, filterType: "bandpass", freq: 2600 * j, endFreq: 1100, q: 1.8, gain: 0.24, pan: p, reverb: 0.4 });
    playTone({ type: "triangle", startFreq: 1950 * j, endFreq: 780 * j, duration: 0.11, gain: 0.13, pan: p, reverb: 0.45 });
  }

  // NEU: Messing-Patronenhülse springt auf dem Boden auf!
  function playShellBounce(pan) {
    const p = pan || 0;
    const j = 0.85 + Math.random() * 0.35;
    playTone({ type: "triangle", startFreq: 4600 * j, endFreq: 3800 * j, duration: 0.035, gain: 0.11, pan: p, reverb: 0.25 });
    playTone({ type: "sine", startFreq: 6800 * j, endFreq: 6200 * j, duration: 0.028, gain: 0.08, delay: 0.015, pan: p });
    playNoise({ duration: 0.025, filterType: "highpass", freq: 4200, gain: 0.09, pan: p });
  }

  // NEU: Spielerschritte (Asphalt vs. Industrie-Fliesen/Metall)
  function playFootstep(isMetal, isSprint) {
    const j = 0.88 + Math.random() * 0.24;
    const vol = isSprint ? 0.22 : 0.14;
    if (isMetal) {
      // Industrie-Fliesen / Metallboden: leicht knackig + dumpfer Hall
      playTone({ type: "triangle", startFreq: 140 * j, endFreq: 58 * j, duration: 0.065, gain: vol, pan: (Math.random() - 0.5) * 0.2 });
      playNoise({ pink: true, duration: 0.055, filterType: "bandpass", freq: 1400 * j, endFreq: 600, q: 1.5, gain: vol * 0.85, pan: (Math.random() - 0.5) * 0.25, reverb: 0.22 });
    } else {
      // Asphalt / Beton: weicherer, dunklerer Tritt
      playTone({ type: "sine", startFreq: 105 * j, endFreq: 42 * j, duration: 0.075, gain: vol * 1.1, pan: (Math.random() - 0.5) * 0.2 });
      playNoise({ pink: true, duration: 0.07, filterType: "lowpass", freq: 820 * j, endFreq: 220, gain: vol * 0.9, pan: (Math.random() - 0.5) * 0.2 });
    }
  }

  // NEU: Dezente Security-Alarm-Sirene (solange alarmActive im Security-Bereich)
  function playAlarmSiren(pan, vol) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    if (now - lastAlarmBeep < 0.72) return;
    lastAlarmBeep = now;
    const p = pan || 0;
    const v = (vol !== undefined ? vol : 0.12) * 0.22;
    playTone({ type: "sawtooth", startFreq: 520, endFreq: 740, duration: 0.28, gain: v, filterFreq: 1200, pan: p, reverb: 0.55 });
    playTone({ type: "sawtooth", startFreq: 740, endFreq: 520, duration: 0.28, gain: v * 0.9, delay: 0.28, filterFreq: 1100, pan: p, reverb: 0.55 });
  }

  // Toilettenspülung (zweiphasig: Flush-Wasser + Glucksen + Nachlauf)
  function playToilet() {
    // Kräftiger initialer Wasser-Flush
    playNoise({ pink: true, duration: 0.55, filterType: "bandpass", freq: 1600, endFreq: 520, q: 1.4, gain: 0.44, reverb: 0.45 });
    playTone({ type: "sine", startFreq: 290, endFreq: 115, duration: 0.28, gain: 0.24, delay: 0.14, reverb: 0.3 });
    playTone({ type: "sine", startFreq: 240, endFreq: 95, duration: 0.24, gain: 0.22, delay: 0.34, reverb: 0.3 });
    // Nachlaufendes Füll-Rauschen
    playNoise({ pink: true, duration: 0.65, filterType: "lowpass", freq: 920, endFreq: 340, gain: 0.24, delay: 0.32, reverb: 0.4 });
  }

  // Sicherheitskonsole / Schalter
  function playSwitch() {
    // Solider mechanischer Kippschalter + Bestätigungspiep
    playNoise({ duration: 0.04, filterType: "bandpass", freq: 2800, q: 3.0, gain: 0.26 });
    playTone({ type: "triangle", startFreq: 440, endFreq: 440, duration: 0.07, gain: 0.22, delay: 0.04, reverb: 0.3 });
    playTone({ type: "triangle", startFreq: 659.25, endFreq: 880, duration: 0.14, gain: 0.26, delay: 0.11, reverb: 0.45 });
  }

  // Jukebox anwerfen: schaltet sofort auf den Milutin-Rock-Track (~7 Sekunden!)
  function playJukebox() {
    playNoise({ duration: 0.05, filterType: "bandpass", freq: 2600, q: 2.5, gain: 0.22 });
    playTone({ type: "sawtooth", startFreq: 146.8, endFreq: 146.8, duration: 0.14, gain: 0.28, filterFreq: 2200, drive: 20, reverb: 0.4 });
    playTone({ type: "sawtooth", startFreq: 220, endFreq: 293.66, duration: 0.16, gain: 0.28, delay: 0.12, filterFreq: 2400, drive: 22, reverb: 0.45 });
    setMusicTrack("jukebox");
  }

  // Mighty Boot Tritt
  function playBoot() {
    // Kurzer Leder-Whoosh + satter Tritt-Punch
    playNoise({ duration: 0.08, filterType: "bandpass", freq: 1400, endFreq: 420, q: 1.4, gain: 0.32 });
    playTone({ type: "triangle", startFreq: 165, endFreq: 38, duration: 0.17, gain: 0.56, drive: 12, reverb: 0.35 });
    playNoise({ pink: true, duration: 0.11, filterType: "lowpass", freq: 680, endFreq: 180, gain: 0.36 });
  }

  // Leere Waffe / Waffenwechsel
  function playEmptyClick() {
    playTone({ type: "square", startFreq: 380, endFreq: 145, duration: 0.04, gain: 0.16, filterFreq: 1800 });
    playNoise({ duration: 0.025, filterType: "highpass", freq: 2600, gain: 0.14 });
  }

  // Heroischer Level-Sieg-Jingle (90s Synth-Rock Fanfare mit Hall)
  function playLevelWin() {
    duckMusic(0.85, 1.4);
    const chord = [261.63, 329.63, 392.0, 523.25];
    chord.forEach((f) => {
      playTone({ type: "sawtooth", startFreq: f, endFreq: f, duration: 0.45, gain: 0.16, filterFreq: 2400, drive: 14, reverb: 0.65 });
    });
    const melody = [392.0, 523.25, 659.25, 783.99, 1046.5];
    melody.forEach((f, idx) => {
      playTone({ type: "triangle", startFreq: f, endFreq: f, duration: 0.24, gain: 0.24, delay: 0.14 + idx * 0.11, reverb: 0.7 });
      playTone({ type: "sawtooth", startFreq: f * 0.5, endFreq: f * 0.5, duration: 0.24, gain: 0.12, delay: 0.14 + idx * 0.11, filterFreq: 1600, drive: 10, reverb: 0.6 });
    });
  }

  // ==================== MUSIK-SYNTH-INSTRUMENTE & STEP-SEQUENCER ====================
  function noteToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // Verzerrte 90er-E-Gitarre (Power-Chord / Palm-Mute Riff über musicFilter)
  function playSynthGuitar(time, midi, dur, gainVal, muted) {
    if (!ctx || !musicFilter) return;
    const f = noteToFreq(midi);
    const endT = time + dur;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = "sawtooth";
    osc3.type = "square";
    osc1.frequency.setValueAtTime(f, time);
    osc2.frequency.setValueAtTime(f * 1.006, time); // leichtes Chorusing
    osc3.frequency.setValueAtTime(f * 1.5, time);   // Quinte (Power-Chord!)

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.Q.value = muted ? 2.6 : 1.4;
    flt.frequency.setValueAtTime(muted ? 950 : 2600, time);
    flt.frequency.exponentialRampToValueAtTime(muted ? 240 : 680, endT);

    const shaper = ctx.createWaveShaper();
    shaper.curve = distortionCurve;
    shaper.oversample = "2x";

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainVal, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, endT);

    osc1.connect(flt);
    osc2.connect(flt);
    osc3.connect(flt);
    flt.connect(shaper);
    shaper.connect(g);
    g.connect(musicFilter);

    osc1.start(time); osc2.start(time); osc3.start(time);
    osc1.stop(endT + 0.02); osc2.stop(endT + 0.02); osc3.stop(endT + 0.02);
  }

  // Druckvoller Synth-Bass
  function playSynthBass(time, midi, dur, gainVal) {
    if (!ctx || !musicFilter) return;
    const f = noteToFreq(midi);
    const endT = time + dur;

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = "sawtooth";
    sub.type = "sine";
    osc.frequency.setValueAtTime(f, time);
    sub.frequency.setValueAtTime(f * 0.5, time);

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.Q.value = 2.0;
    flt.frequency.setValueAtTime(1100, time);
    flt.frequency.exponentialRampToValueAtTime(280, endT);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainVal, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, endT);

    osc.connect(flt);
    flt.connect(g);
    sub.connect(g);
    g.connect(musicFilter);

    osc.start(time); sub.start(time);
    osc.stop(endT + 0.02); sub.stop(endT + 0.02);
  }

  // 90s Retro-Lead / Synth-Melodie
  function playSynthLead(time, midi, dur, gainVal) {
    if (!ctx || !musicFilter) return;
    const f = noteToFreq(midi);
    const endT = time + dur;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "square";
    osc2.type = "sawtooth";
    osc1.frequency.setValueAtTime(f, time);
    osc2.frequency.setValueAtTime(f * 1.004, time);

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(2400, time);
    flt.frequency.exponentialRampToValueAtTime(950, endT);
    flt.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainVal, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, endT);

    osc1.connect(flt); osc2.connect(flt);
    flt.connect(g);
    g.connect(musicFilter);

    // Leichter Hall auf dem Lead
    if (reverbNode && sfxGain) {
      const send = ctx.createGain();
      send.gain.value = gainVal * 0.25;
      g.connect(send);
      send.connect(reverbNode);
    }

    osc1.start(time); osc2.start(time);
    osc1.stop(endT + 0.02); osc2.stop(endT + 0.02);
  }

  // Drum-Synth: Kick, Snare, Hi-Hat
  function playDrumKick(time, gainVal) {
    if (!ctx || !musicFilter) return;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(142, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(g);
    g.connect(musicFilter);
    osc.start(time);
    osc.stop(time + 0.23);
  }

  function playDrumSnare(time, gainVal) {
    if (!ctx || !musicFilter || !whiteNoiseBuf) return;
    // Body
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(105, time + 0.08);
    const og = ctx.createGain();
    og.gain.setValueAtTime(gainVal * 0.7, time);
    og.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(og); og.connect(musicFilter);
    osc.start(time); osc.stop(time + 0.12);

    // Snare Wire Noise
    const src = ctx.createBufferSource();
    src.buffer = whiteNoiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.setValueAtTime(1900, time);
    flt.Q.value = 0.9;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(gainVal, time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    src.connect(flt); flt.connect(ng); ng.connect(musicFilter);
    src.start(time, Math.random() * 0.4, 0.18);
  }

  function playDrumHat(time, gainVal, open) {
    if (!ctx || !musicFilter || !whiteNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = whiteNoiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = "highpass";
    flt.frequency.setValueAtTime(6800, time);
    const dur = open ? 0.14 : 0.045;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(flt); flt.connect(g); g.connect(musicFilter);
    src.start(time, Math.random() * 0.5, dur + 0.02);
  }

  // ==================== 3-TRACK-SEQUENCER (MENU / GAMEPLAY / JUKEBOX-ROCK) ====================
  // MIDI-Noten (E2 = 40, E3 = 52, A2 = 45, G2 = 43, B2 = 47)
  const MENU_BASS = [
    40, 40, 0, 40, 40, 0, 43, 40,   40, 40, 0, 40, 45, 43, 42, 0,
    40, 40, 0, 40, 40, 0, 43, 40,   47, 45, 43, 40, 38, 38, 40, 0,
    40, 40, 0, 40, 40, 0, 43, 40,   40, 40, 0, 40, 45, 43, 42, 0,
    48, 47, 45, 43, 45, 43, 42, 40, 47, 45, 43, 40, 38, 39, 40, 0
  ];
  const MENU_GUITAR = [
    40, 0, 40, 40, 0, 40, 43, 45,   40, 0, 40, 40, 0, 43, 42, 0,
    40, 0, 40, 40, 0, 40, 43, 45,   47, 0, 45, 43, 40, 0, 38, 0,
    40, 0, 40, 40, 0, 40, 43, 45,   40, 0, 40, 40, 0, 43, 42, 0,
    48, 0, 47, 0,  45, 0, 43, 0,    47, 0, 45, 43, 42, 0, 40, 0
  ];
  const MENU_LEAD = [
    0, 0, 0, 0, 0, 0, 0, 0,   0, 0, 0, 0, 0, 0, 0, 0,
    52, 0, 55, 0, 57, 0, 59, 0,  57, 55, 52, 0, 50, 0, 52, 0,
    0, 0, 0, 0, 0, 0, 0, 0,   0, 0, 0, 0, 0, 0, 0, 0,
    64, 0, 62, 0, 59, 0, 57, 0,  55, 57, 55, 54, 52, 0, 0, 0
  ];

  const GAME_BASS = [
    45, 45, 0, 45, 45, 0, 48, 45,   45, 45, 0, 45, 50, 48, 47, 43,
    45, 45, 0, 45, 45, 0, 48, 45,   52, 50, 48, 47, 45, 43, 45, 0,
    45, 45, 0, 45, 45, 0, 48, 45,   45, 45, 0, 45, 50, 48, 47, 43,
    53, 52, 50, 48, 50, 48, 47, 45, 52, 50, 48, 45, 43, 44, 45, 0
  ];
  const GAME_GUITAR = [
    45, 45, 45, 0, 45, 0, 48, 45,   45, 45, 45, 0, 50, 0, 47, 43,
    45, 45, 45, 0, 45, 0, 48, 45,   52, 0,  50, 48, 45, 0, 43, 0,
    45, 45, 45, 0, 45, 0, 48, 45,   45, 45, 45, 0, 50, 0, 47, 43,
    53, 0,  52, 0,  50, 0,  48, 0,  52, 0,  50, 47, 44, 0, 45, 0
  ];
  const GAME_LEAD = [
    0, 0, 0, 0, 57, 0, 60, 0,  0, 0, 62, 60, 57, 0, 55, 0,
    57, 0, 60, 0, 64, 0, 62, 60, 62, 60, 57, 0, 52, 0, 55, 0,
    0, 0, 0, 0, 57, 0, 60, 0,  0, 0, 62, 60, 57, 0, 55, 0,
    65, 64, 62, 60, 64, 62, 60, 57, 60, 57, 55, 56, 57, 0, 0, 0
  ];

  const JUKE_BASS = [
    40, 40, 40, 40, 43, 43, 45, 45,   40, 40, 40, 40, 47, 45, 43, 45,
    40, 40, 40, 40, 43, 43, 45, 45,   48, 47, 45, 43, 45, 43, 40, 0,
    40, 40, 40, 40, 43, 43, 45, 45,   40, 40, 40, 40, 47, 45, 43, 45,
    52, 52, 50, 48, 47, 45, 43, 45,   47, 45, 43, 40, 47, 45, 40, 0
  ];
  const JUKE_GUITAR = [
    40, 0, 40, 40, 43, 0, 45, 0,     40, 0, 40, 40, 47, 0, 45, 43,
    40, 0, 40, 40, 43, 0, 45, 0,     48, 0, 47, 45, 43, 0, 40, 0,
    40, 0, 40, 40, 43, 0, 45, 0,     40, 0, 40, 40, 47, 0, 45, 43,
    52, 0, 50, 48, 47, 0, 45, 0,     47, 0, 45, 43, 40, 0, 40, 0
  ];
  const JUKE_LEAD = [
    64, 0, 67, 64, 69, 0, 67, 64,   71, 0, 69, 67, 64, 0, 62, 64,
    67, 0, 69, 71, 76, 0, 74, 71,   69, 67, 64, 62, 64, 0, 0, 0,
    64, 0, 67, 64, 69, 0, 67, 64,   71, 0, 74, 71, 69, 67, 64, 0,
    76, 74, 71, 69, 71, 69, 67, 64, 67, 64, 62, 59, 64, 0, 0, 0
  ];

  function scheduleStep(step, time) {
    const s = step & 63;
    if (currentTrack === "menu") {
      const stepDur = 60 / 104 / 4;
      // Schlagzeug (stampfender 90s Industrial-Beat)
      if (s % 8 === 0 || s % 8 === 6 || s % 16 === 10) playDrumKick(time, 0.42);
      if (s % 8 === 4) playDrumSnare(time, 0.34);
      if (s % 2 === 0) playDrumHat(time, s % 4 === 2 ? 0.14 : 0.08, s % 8 === 6);

      if (MENU_BASS[s]) playSynthBass(time, MENU_BASS[s], stepDur * 1.85, 0.34);
      if (MENU_GUITAR[s]) {
        const accent = s % 4 === 0;
        playSynthGuitar(time, MENU_GUITAR[s], stepDur * (accent ? 1.8 : 1.1), accent ? 0.28 : 0.22, !accent);
      }
      if (MENU_LEAD[s]) playSynthLead(time, MENU_LEAD[s], stepDur * 2.2, 0.16);
    } else if (currentTrack === "gameplay") {
      const bpm = endbossMode ? 136 : bossMode ? 130 : 122;
      const stepDur = 60 / bpm / 4;
      const highAction = combatIntensity >= 0.45 || bossMode || endbossMode;

      // Schlagzeug
      if (s % 8 === 0 || s % 8 === 3 || s % 8 === 6 || (endbossMode && s % 4 === 2)) playDrumKick(time, highAction ? 0.48 : 0.36);
      if (s % 8 === 4 || (highAction && s === 15) || (endbossMode && s % 8 === 7)) playDrumSnare(time, highAction ? 0.40 : 0.28);
      if (highAction) {
        playDrumHat(time, s % 4 === 2 ? 0.15 : 0.09, s % 8 === 6);
      } else if (s % 2 === 0) {
        playDrumHat(time, s % 4 === 2 ? 0.11 : 0.07, false);
      }

      // Bass (im Boss-Modus eine Quarte tiefer, im Endboss-Modus noch eine große Terz tiefer!)
      if (GAME_BASS[s]) {
        const transpose = endbossMode ? -4 : bossMode ? -2 : 0;
        playSynthBass(time, GAME_BASS[s] + transpose, stepDur * 1.65, highAction ? 0.38 : 0.30);
      }
      // Rhythmus-Gitarre: gedämpft beim Erkunden, voll aufgedreht im Kampf!
      if (GAME_GUITAR[s]) {
        const transpose = endbossMode ? -4 : bossMode ? -2 : 0;
        playSynthGuitar(time, GAME_GUITAR[s] + transpose, stepDur * (highAction ? 1.6 : 1.0), highAction ? 0.32 : 0.16, !highAction || (!endbossMode && s % 4 !== 0));
      }
      // Lead-Melodie im Kampf / Boss oder jeder2. Hälfte
      if (GAME_LEAD[s] && (highAction || s >= 32)) {
        const transpose = endbossMode ? -4 : bossMode ? -2 : 0;
        playSynthLead(time, GAME_LEAD[s] + transpose, stepDur * 2.0, highAction ? 0.18 : 0.11);
      }
    } else if (currentTrack === "jukebox") {
      const stepDur = 60 / 136 / 4;
      // Vollgas Milutin-Rock!
      if (s % 4 === 0 || s % 8 === 6) playDrumKick(time, 0.48);
      if (s % 8 === 4) playDrumSnare(time, 0.42);
      playDrumHat(time, s % 2 === 0 ? 0.15 : 0.09, s % 4 === 2);

      if (JUKE_BASS[s]) playSynthBass(time, JUKE_BASS[s], stepDur * 1.5, 0.38);
      if (JUKE_GUITAR[s]) playSynthGuitar(time, JUKE_GUITAR[s], stepDur * 1.7, 0.34, false);
      if (JUKE_LEAD[s]) playSynthLead(time, JUKE_LEAD[s], stepDur * 1.9, 0.20);
    }
  }

  function getStepDuration() {
    if (currentTrack === "menu") return 60 / 104 / 4;
    if (currentTrack === "gameplay") return 60 / (endbossMode ? 136 : bossMode ? 130 : 122) / 4;
    if (currentTrack === "jukebox") return 60 / 136 / 4;
    return 0.14;
  }

  function sequencerTick() {
    if (!ctx || !enabled || !musicEnabled || currentTrack === "none") return;
    const lookAhead = 0.14;
    while (nextStepTime < ctx.currentTime + lookAhead) {
      scheduleStep(currentStep, Math.max(ctx.currentTime + 0.01, nextStepTime));
      nextStepTime += getStepDuration();
      currentStep = (currentStep + 1) & 63;
    }
  }

  function startSequencer() {
    if (seqTimer) return;
    const ac = ensureContext();
    if (!ac) return;
    nextStepTime = ac.currentTime + 0.05;
    seqTimer = setInterval(sequencerTick, 40);
  }

  function stopSequencer() {
    if (seqTimer) {
      clearInterval(seqTimer);
      seqTimer = null;
    }
  }

  function updateMusicGain() {
    if (!ctx || !musicGain || !musicFilter) return;
    const t = ctx.currentTime;
    if (!enabled || !musicEnabled || currentTrack === "none") {
      musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setTargetAtTime(0.0001, t, 0.12);
      return;
    }
    const targetVol = musicPaused
      ? 0.14
      : currentTrack === "jukebox"
        ? 0.38
        : currentTrack === "menu"
          ? 0.42
          : 0.34;
    musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setTargetAtTime(targetVol, t, 0.16);
    musicFilter.frequency.cancelScheduledValues(t);
    musicFilter.frequency.setTargetAtTime(musicPaused ? 680 : 16000, t, 0.15);
  }

  function setMusicTrack(trackName) {
    if (jukeboxTimer && trackName !== "jukebox") {
      clearTimeout(jukeboxTimer);
      jukeboxTimer = null;
    }
    if (trackName === "jukebox") {
      if (currentTrack !== "jukebox") {
        trackBeforeJukebox = (currentTrack === "menu" || currentTrack === "none") ? "gameplay" : currentTrack;
      }
      currentTrack = "jukebox";
      currentStep = 0;
      const ac = ensureContext();
      if (ac) nextStepTime = ac.currentTime + 0.04;
      if (jukeboxTimer) clearTimeout(jukeboxTimer);
      jukeboxTimer = setTimeout(() => {
        jukeboxTimer = null;
        if (currentTrack === "jukebox") {
          currentTrack = trackBeforeJukebox;
          currentStep = 0;
          if (ctx) nextStepTime = ctx.currentTime + 0.04;
          updateMusicGain();
        }
      }, 7500);
    } else {
      if (currentTrack === trackName) {
        updateMusicGain();
        return;
      }
      currentTrack = trackName || "none";
      currentStep = 0;
      const ac = ensureContext();
      if (ac) nextStepTime = ac.currentTime + 0.05;
    }

    if (currentTrack === "none" || !enabled || !musicEnabled) {
      updateMusicGain();
      if (currentTrack === "none") stopSequencer();
    } else if (userUnlocked) {
      startSequencer();
      updateMusicGain();
    }
  }

  function setMusicPaused(paused) {
    musicPaused = !!paused;
    updateMusicGain();
  }

  function setCombatIntensity(val, isBoss, isEndboss) {
    combatIntensity = Math.max(0, Math.min(1, val || 0));
    endbossMode = !!isEndboss;
    bossMode = !!isBoss || endbossMode;
  }

  // Stimmen-Cache & eingebettete Männerstimmen (Goran für SR, Christopher für EN)
  let cachedVoices = [];
  const voiceBufferCache = Object.create(null);
  const voicePendingCache = Object.create(null);
  let currentVoiceSrc = null;
  let voiceSeqToken = 0;

  function refreshVoices() {
    try {
      if ("speechSynthesis" in window) {
        const list = window.speechSynthesis.getVoices();
        if (list && list.length) cachedVoices = list;
      }
    } catch (_) {}
  }
  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
  }

  function stopCurrentVoiceClip() {
    if (currentVoiceSrc) {
      try { currentVoiceSrc.stop(); } catch (_) {}
      try { currentVoiceSrc.disconnect(); } catch (_) {}
      currentVoiceSrc = null;
    }
  }

  function isLikelyFemaleVoice(name) {
    const n = (name || "").toLowerCase();
    const femaleHints = [
      "female", "woman", "ženski", "feminin",
      "lana", "samantha", "karen", "moira", "tessa", "kathy",
      "anna", "alice", "alva", "amélie", "amelie", "amira", "carmit",
      "damayanti", "daria", "ellen", "flo", "geeta", "grandma",
      "ioana", "joana", "kanya", "kyoko", "laura", "lekha", "lesya",
      "linh", "luciana", "meijia", "melina", "milena", "mónica", "monica",
      "montse", "nora", "ona", "paulina", "piya", "sandy", "sara", "satu",
      "shelley", "soumya", "tara", "tina", "tingting", "tünde", "tunde",
      "vani", "yelda", "yuna", "zosia", "zuzana"
    ];
    return femaleHints.some((h) => n.includes(h));
  }

  function isLikelyMaleVoice(name) {
    const n = (name || "").toLowerCase();
    const maleHints = [
      "male", "man", "muški", "muski",
      "alex", "daniel", "david", "fred", "ralph", "tom",
      "marko", "goran", "srecko", "srećko", "nikola", "luka", "stefan", "aleksandar",
      "thomas", "jacques", "xander", "majed", "rishi", "aman", "reed", "rocko", "grandpa", "albert"
    ];
    return maleHints.some((h) => n.includes(h));
  }

  function pickVoiceForLang(lang) {
    if (!cachedVoices.length) refreshVoices();
    const voices = cachedVoices;
    if (!voices.length) return null;

    const norm = (v) => (v.lang || "").toLowerCase().replace("_", "-");
    if (lang === "sr") {
      // Nur männliche serbische / südslawische Stimmen wählen (niemals weibliche wie Lana erzwingen)
      const srMale = voices.find((v) => {
        const l = norm(v);
        return (l.startsWith("sr")) && !isLikelyFemaleVoice(v.name) && (isLikelyMaleVoice(v.name) || !isLikelyFemaleVoice(v.name));
      });
      if (srMale) return srMale;
      const southSlavMale = voices.find((v) => {
        const l = norm(v);
        return (l.startsWith("hr") || l.startsWith("bs") || l.startsWith("sh") || l.startsWith("sl")) &&
          isLikelyMaleVoice(v.name) && !isLikelyFemaleVoice(v.name);
      });
      if (southSlavMale) return southSlavMale;
      return null;
    }

    // Englisch: explizit männliche Stimmen priorisieren (Alex, Daniel, David, Fred, Ralph)
    const enMalePriority = ["alex", "david", "daniel", "fred", "ralph", "tom"];
    for (let i = 0; i < enMalePriority.length; i++) {
      const target = enMalePriority[i];
      const match = voices.find((v) => {
        const l = norm(v);
        const name = (v.name || "").toLowerCase();
        return l.startsWith("en") && name.includes(target) && !isLikelyFemaleVoice(name);
      });
      if (match) return match;
    }
    const anyEnMale = voices.find((v) => norm(v).startsWith("en") && isLikelyMaleVoice(v.name) && !isLikelyFemaleVoice(v.name));
    if (anyEnMale) return anyEnMale;
    const nonFemaleEn = voices.find((v) => norm(v).startsWith("en") && !isLikelyFemaleVoice(v.name));
    if (nonFemaleEn) return nonFemaleEn;
    return voices.find((v) => norm(v).startsWith("en-us")) || voices.find((v) => norm(v).startsWith("en")) || null;
  }

  function getEmbeddedVoiceMap(lang) {
    if (lang === "sr") return window.MilutinVoiceSR || null;
    if (lang === "en") return window.MilutinVoiceEN || null;
    return null;
  }

  function findQuoteIdByText(line, lang) {
    const map = getEmbeddedVoiceMap(lang);
    if (!line || !map) return null;
    const i18n = window.MilutinI18n;
    if (i18n && typeof i18n.quote === "function") {
      const keys = Object.keys(map);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (i18n.quote(k) === line) return k;
      }
    }
    return null;
  }

  function decodeVoiceBuffer(ac, lang, quoteKey) {
    const cacheKey = `${lang}:${quoteKey}`;
    if (voiceBufferCache[cacheKey]) return Promise.resolve(voiceBufferCache[cacheKey]);
    if (voicePendingCache[cacheKey]) return voicePendingCache[cacheKey];
    const map = getEmbeddedVoiceMap(lang);
    if (!map || !map[quoteKey]) return Promise.resolve(null);

    const b64 = map[quoteKey];
    const p = new Promise((resolve) => {
      try {
        const binStr = atob(b64);
        const len = binStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
        const ab = bytes.buffer;
        const ok = (buf) => {
          voiceBufferCache[cacheKey] = buf;
          delete voicePendingCache[cacheKey];
          resolve(buf);
        };
        const fail = () => {
          delete voicePendingCache[cacheKey];
          resolve(null);
        };
        const res = ac.decodeAudioData(ab, ok, fail);
        if (res && typeof res.then === "function") {
          res.then(ok).catch(fail);
        }
      } catch (_) {
        delete voicePendingCache[cacheKey];
        resolve(null);
      }
    });
    voicePendingCache[cacheKey] = p;
    return p;
  }

  function playEmbeddedVoice(ac, lang, quoteKey, token) {
    return decodeVoiceBuffer(ac, lang, quoteKey).then((buf) => {
      if (!buf || token !== voiceSeqToken || !enabled || !speechEnabled) return false;
      stopCurrentVoiceClip();
      const src = ac.createBufferSource();
      src.buffer = buf;
      // Leicht tiefer für markanten Milutin-Bariton, weiterhin natürlich und klar verständlich
      src.playbackRate.value = lang === "en" ? 0.91 : 0.93;
      const gain = ac.createGain();
      gain.gain.value = 0.98;
      src.connect(gain);
      gain.connect(sfxDryBus);
      if (reverbNode) {
        const send = ac.createGain();
        send.gain.value = 0.22;
        gain.connect(send);
        send.connect(reverbNode);
      }
      currentVoiceSrc = src;
      src.onended = () => {
        if (currentVoiceSrc === src) currentVoiceSrc = null;
      };
      src.start();
      return true;
    });
  }

  function speakWithSpeechSynthesis(line, activeLang) {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(line);
        const voice = pickVoiceForLang(activeLang);
        if (voice) {
          utt.voice = voice;
          utt.lang = voice.lang;
        } else {
          utt.lang = activeLang === "sr" ? "sr-RS" : "en-US";
        }
        utt.pitch = activeLang === "sr" ? 0.42 : 0.54;
        utt.rate = activeLang === "sr" ? 0.92 : 0.95;
        utt.volume = 0.84;
        window.speechSynthesis.speak(utt);
      }
    } catch (_) {}
  }

  // Milutin-One-Liner: eingebettete Männerstimme (Goran für SR, Christopher für EN)
  function speakMilutin(line, lang, quoteId) {
    if (!enabled || !speechEnabled || !userUnlocked || !line) return;
    const activeLang = lang || (window.MilutinI18n ? window.MilutinI18n.getLanguage() : "sr");
    const ac = ensureContext();
    // Tiefer dezenter Bass-Stinger unter Milutins Spruch
    playTone({ type: "sawtooth", startFreq: 110, endFreq: 55, duration: 0.22, gain: 0.16, filterFreq: 420, drive: 14, reverb: 0.35 });
    // Musik leicht absenken, damit Milutins Stimme klar verständlich ist
    duckMusic(0.55, 1.8);

    voiceSeqToken++;
    const myToken = voiceSeqToken;
    stopCurrentVoiceClip();
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }

    const voiceMap = getEmbeddedVoiceMap(activeLang);
    if (voiceMap && ac) {
      const key = quoteId || findQuoteIdByText(line, activeLang);
      if (key && voiceMap[key]) {
        playEmbeddedVoice(ac, activeLang, key, myToken).then((played) => {
          if (!played && myToken === voiceSeqToken) {
            speakWithSpeechSynthesis(line, activeLang);
          }
        });
        return;
      }
    }

    speakWithSpeechSynthesis(line, activeLang);
  }

  function setEnabled(val) {
    enabled = !!val;
    if (!enabled) {
      stopSequencer();
      voiceSeqToken++;
      stopCurrentVoiceClip();
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
      }
      if ("speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
    } else {
      const ac = ensureContext(true);
      if (ac && masterGain) {
        masterGain.gain.setTargetAtTime(0.80, ac.currentTime, 0.05);
      }
      if (musicEnabled && currentTrack !== "none") {
        startSequencer();
        updateMusicGain();
      }
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  function setMusicEnabled(val) {
    musicEnabled = !!val;
    if (!musicEnabled) {
      updateMusicGain();
      stopSequencer();
    } else if (enabled && currentTrack !== "none") {
      if (ctx || userUnlocked) {
        startSequencer();
        updateMusicGain();
      }
    }
    return musicEnabled;
  }

  function isMusicEnabled() {
    return musicEnabled;
  }

  return {
    ensureContext,
    setEnabled,
    isEnabled,
    setMusicEnabled,
    isMusicEnabled,
    setMusicTrack,
    setMusicPaused,
    setCombatIntensity,
    speakMilutin,
    playUiClick,
    playPistol,
    playShotgun,
    playShotgunPump,
    playRPG,
    playExplosion,
    playDoor,
    playLocked,
    playPickup,
    playWeaponPickup,
    playKeycard,
    playHurt,
    playEnemyHit,
    playEnemyDie,
    playEnemyAlert,
    playPlasma,
    playOctaball,
    playBossCharge,
    playBossRoar,
    playOverlordRoar,
    playOverlordOrb,
    playStrikeWarn,
    playNovaBlast,
    playShieldUp,
    playShieldDeflect,
    playOverlordDeath,
    playToxicExplode,
    playWallHit,
    playShellBounce,
    playFootstep,
    playAlarmSiren,
    playToilet,
    playSwitch,
    playJukebox,
    playBoot,
    playEmptyClick,
    playLevelWin
  };
})();
