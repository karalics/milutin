// Prozedurale Retro-90er-Soundeffekte (Web Audio API) & Duke-One-Liner
window.DukeAudio = (function () {
  let ctx = null;
  let enabled = true;
  let noiseBuffer = null;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const len = ctx.sampleRate * 1.0;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return ctx;
  }

  function playNoise(duration, filterFreq, filterType, gainPeak, delay) {
    const ac = ensureContext();
    if (!ac || !noiseBuffer) return;
    const t = ac.currentTime + (delay || 0);
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = filterType || "lowpass";
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t, Math.random() * 0.3, duration);
  }

  function playTone(type, startFreq, endFreq, duration, gainPeak, delay) {
    const ac = ensureContext();
    if (!ac) return;
    const t = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  function playPistol() {
    playNoise(0.11, 1600, "bandpass", 0.45);
    playTone("square", 220, 55, 0.09, 0.32);
  }

  function playShotgun() {
    playNoise(0.26, 900, "lowpass", 0.75);
    playTone("sawtooth", 150, 35, 0.2, 0.45);
    // Pump-Geräusch danach
    playNoise(0.05, 2200, "bandpass", 0.14, 0.34);
    playTone("square", 320, 190, 0.05, 0.12, 0.42);
  }

  function playRPG() {
    playNoise(0.38, 1400, "bandpass", 0.45);
    playTone("sawtooth", 360, 110, 0.32, 0.25);
  }

  function playExplosion() {
    playNoise(0.65, 500, "lowpass", 0.9);
    playNoise(0.35, 1600, "bandpass", 0.45);
    playTone("sawtooth", 110, 22, 0.55, 0.6);
  }

  function playDoor() {
    playNoise(0.32, 950, "bandpass", 0.3);
    playTone("triangle", 140, 220, 0.16, 0.18, 0.04);
    playTone("triangle", 220, 140, 0.16, 0.16, 0.18);
  }

  function playLocked() {
    playTone("sawtooth", 130, 95, 0.18, 0.25);
    playTone("sawtooth", 95, 75, 0.16, 0.22, 0.19);
  }

  function playPickup() {
    playTone("square", 520, 780, 0.07, 0.2, 0);
    playTone("square", 780, 1040, 0.1, 0.2, 0.07);
  }

  function playWeaponPickup() {
    playTone("square", 330, 440, 0.08, 0.22, 0);
    playTone("square", 440, 660, 0.08, 0.22, 0.08);
    playTone("square", 660, 880, 0.14, 0.25, 0.16);
  }

  function playKeycard() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      playTone("triangle", f, f * 1.02, 0.12, 0.25, idx * 0.07);
    });
  }

  function playHurt() {
    playTone("sawtooth", 160, 65, 0.18, 0.35);
    playNoise(0.12, 650, "lowpass", 0.25);
  }

  function playEnemyHit() {
    playTone("square", 420, 180, 0.08, 0.22);
    playNoise(0.07, 1400, "bandpass", 0.2);
  }

  function playEnemyDie(isPig) {
    if (isPig) {
      playTone("sawtooth", 190, 85, 0.28, 0.35);
      playTone("square", 140, 60, 0.24, 0.25, 0.08);
    } else {
      playTone("sawtooth", 620, 110, 0.26, 0.32);
      playNoise(0.2, 900, "bandpass", 0.28, 0.05);
    }
  }

  function playPlasma() {
    playTone("sawtooth", 740, 190, 0.14, 0.22);
  }

  function playToilet() {
    // Spülgeräusch
    playNoise(0.45, 1000, "bandpass", 0.25, 0);
    playTone("sine", 240, 110, 0.25, 0.16, 0.18);
    playNoise(0.35, 750, "lowpass", 0.22, 0.25);
  }

  function playSwitch() {
    playTone("square", 440, 660, 0.06, 0.2, 0);
    playTone("square", 660, 990, 0.1, 0.2, 0.07);
  }

  function playJukebox() {
    // Kurzes Duke-Nukem-Rock-Riff
    const notes = [146.8, 146.8, 174.6, 196.0, 146.8, 220.0, 196.0, 174.6];
    notes.forEach((n, i) => {
      playTone("sawtooth", n, n * 0.98, 0.13, 0.24, i * 0.13);
      playNoise(0.05, 2400, "highpass", 0.12, i * 0.13);
    });
  }

  function playBoot() {
    playTone("triangle", 160, 50, 0.14, 0.45);
    playNoise(0.08, 500, "lowpass", 0.35);
  }

  function playEmptyClick() {
    playTone("square", 300, 180, 0.04, 0.14);
  }

  function playLevelWin() {
    const notes = [262, 330, 392, 523, 659, 784];
    notes.forEach((n, i) => {
      playTone("square", n, n, 0.16, 0.22, i * 0.09);
    });
  }

  // Duke-One-Liner über optionale SpeechSynthesis (tiefe Retro-Stimme)
  let speechEnabled = true;
  function speakDuke(line) {
    if (!enabled || !speechEnabled) return;
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(line);
        utt.lang = "en-US";
        utt.pitch = 0.55;
        utt.rate = 0.96;
        utt.volume = 0.85;
        window.speechSynthesis.speak(utt);
      }
    } catch (_) {
      // Ignorieren falls TTS im Browser blockiert ist
    }
  }

  function setEnabled(val) {
    enabled = !!val;
    if (!enabled && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  return {
    ensureContext,
    setEnabled,
    isEnabled,
    speakDuke,
    playPistol,
    playShotgun,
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
    playPlasma,
    playToilet,
    playSwitch,
    playJukebox,
    playBoot,
    playEmptyClick,
    playLevelWin
  };
})();
