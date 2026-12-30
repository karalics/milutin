// Haupt-Einstiegspunkt: Game-Loop, Eingabe (Tastatur & Maus / Pointer Lock) und Menü-Steuerung
(function () {
  const canvas = document.getElementById("game-canvas");
  const container = document.getElementById("game-container");
  const tex = window.MilutinTextures.init();
  const renderer = window.MilutinEngine.createRenderer(canvas, tex);

  // Overlays & Buttons
  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const winOverlay = document.getElementById("win-overlay");
  const clickHint = document.getElementById("click-hint");
  const gameoverQuote = document.getElementById("gameover-quote");
  const statsGrid = document.getElementById("stats-grid");

  const btnStart = document.getElementById("btn-start");
  const btnLvl1 = document.getElementById("btn-lvl-1");
  const btnLvl2 = document.getElementById("btn-lvl-2");
  const menuBadge = document.getElementById("menu-badge");
  const menuSubtitle = document.getElementById("menu-subtitle");
  const pauseLevelInfo = document.getElementById("pause-level-info");
  const winBadge = document.getElementById("win-badge");
  const winHeading = document.getElementById("win-heading");
  const winSub = document.getElementById("win-sub");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnSoundToggle = document.getElementById("btn-sound-toggle");
  const btnMusicToggle = document.getElementById("btn-music-toggle");
  const btnCrtToggle = document.getElementById("btn-crt-toggle");
  const btnResToggle = document.getElementById("btn-res-toggle");
  const btnResPause = document.getElementById("btn-res-pause");
  const btnSoundPause = document.getElementById("btn-sound-pause");
  const btnMusicPause = document.getElementById("btn-music-pause");
  const menuPerfInfo = document.getElementById("menu-perf-info");
  const pausePerfInfo = document.getElementById("pause-perf-info");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnMenuPause = document.getElementById("btn-menu-pause");
  const btnRetry = document.getElementById("btn-retry");
  const btnMenuOver = document.getElementById("btn-menu-over");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const btnMenuWin = document.getElementById("btn-menu-win");

  container.classList.add("crt-on");

  let mode = "menu"; // menu | playing | paused | gameover | win
  let selectedLevelId = 1;
  let activeLevelId = 1;
  let pendingNextLevelId = null;
  let pendingCarryOver = null;

  // Input-Zustand
  const input = {
    up: false,
    down: false,
    strafeLeft: false,
    strafeRight: false,
    left: false,
    right: false,
    lookUp: false,
    lookDown: false,
    sprint: false,
    crouch: false,
    jump: false,
    fire: false,
    mouseDeltaX: 0,
    mouseDeltaY: 0
  };

  function resetInput() {
    input.up = false;
    input.down = false;
    input.strafeLeft = false;
    input.strafeRight = false;
    input.left = false;
    input.right = false;
    input.lookUp = false;
    input.lookDown = false;
    input.sprint = false;
    input.crouch = false;
    input.jump = false;
    input.fire = false;
    input.mouseDeltaX = 0;
    input.mouseDeltaY = 0;
  }

  const game = window.MilutinGame.createGame({
    onGameOver() {
      mode = "gameover";
      releasePointerLock();
      resetInput();
      window.MilutinAudio.setMusicTrack("none");
      const lines = [
        '"My boot...!"',
        '"Damn... not like this!"',
        '"That all you got?"'
      ];
      gameoverQuote.textContent = lines[Math.floor(Math.random() * lines.length)];
      gameoverOverlay.classList.remove("hidden");
      clickHint.classList.add("hidden");
    },
    onLevelWin(stats, levelMeta) {
      mode = "win";
      releasePointerLock();
      resetInput();
      window.MilutinAudio.setMusicTrack("none");
      const lvl = levelMeta || { id: activeLevelId, code: activeLevelId === 2 ? "E1L2" : "E1L1", title: activeLevelId === 2 ? "ALIEN REACTOR" : "TOXIC DEPOT", nextLevelId: activeLevelId === 1 ? 2 : null };
      activeLevelId = lvl.id;
      pendingNextLevelId = lvl.nextLevelId;

      // Ausrüstung für den Übergang E1L1 -> E1L2 sichern
      const st = game.getState();
      if (st && pendingNextLevelId) {
        pendingCarryOver = {
          armor: st.player.armor,
          hasRpg: !!st.player.weaponsOwned[2],
          ammoShells: st.player.ammoShells,
          ammoRockets: st.player.ammoRockets
        };
      } else {
        pendingCarryOver = null;
      }

      const mins = Math.floor(stats.timeElapsed / 60);
      const secs = Math.floor(stats.timeElapsed % 60);
      const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
      statsGrid.innerHTML = `
        <span class="stat-label">Gegner eliminiert</span><span class="stat-val">${stats.kills} / ${stats.totalKills}</span>
        <span class="stat-label">Geheimnisse</span><span class="stat-val">${stats.secrets} / ${stats.totalSecrets}</span>
        <span class="stat-label">Eingesammelte Items</span><span class="stat-val">${stats.items} / ${stats.totalItems}</span>
        <span class="stat-label">Zeit</span><span class="stat-val">${timeStr}</span>
      `;

      if (lvl.id === 1) {
        if (winBadge) winBadge.textContent = "E1L1 ABGESCHLOSSEN";
        if (winHeading) winHeading.textContent = "HAIL TO THE KING, BABY!";
        if (winSub) winSub.textContent = "Toxic Depot gesäubert. Bereit für das große E1L2 — ALIEN REACTOR!";
        if (btnNextLevel) btnNextLevel.classList.remove("hidden");
      } else {
        if (winBadge) winBadge.textContent = "E1L2 ABGESCHLOSSEN";
        if (winHeading) winHeading.textContent = "ENDBOSS BESIEGT! EPISODE 1 KOMPLETT!";
        if (winSub) winSub.textContent = "Alien Overlord besiegt! Reactor neutralisiert. Hail to the King, Baby!";
        if (btnNextLevel) btnNextLevel.classList.add("hidden");
      }

      winOverlay.classList.remove("hidden");
      clickHint.classList.add("hidden");
    }
  });

  // ==================== POINTER LOCK ====================
  function requestPointerLock() {
    if (document.pointerLockElement === canvas) return;
    try {
      if (canvas.requestPointerLock) {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === "function") {
          res.catch(() => {});
        }
      }
    } catch (_) {}
  }

  function releasePointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
  }

  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) {
      clickHint.classList.add("hidden");
    } else if (mode === "playing") {
      clickHint.classList.remove("hidden");
    }
  });

  // ==================== LEVEL-AUSWAHL & MODI ====================
  function syncLevelSelectorUI() {
    const lvls = (window.MilutinLevel && window.MilutinLevel.LEVEL_CATALOG) || [];
    const meta = lvls.find((l) => l.id === selectedLevelId) || lvls[0] || { id: 1, code: "E1L1", title: "TOXIC DEPOT", size: "26×26" };
    if (menuBadge) menuBadge.textContent = `BUILD-ENGINE TRIBUTE • ${meta.code} • ${meta.size}`;
    if (menuSubtitle) menuSubtitle.textContent = meta.title;
    if (btnStart) btnStart.textContent = `${meta.code} STARTEN`;
    if (btnLvl1) btnLvl1.classList.toggle("btn-level-active", selectedLevelId === 1);
    if (btnLvl2) btnLvl2.classList.toggle("btn-level-active", selectedLevelId === 2);
  }

  function selectMenuLevel(lvlId) {
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    selectedLevelId = lvlId === 2 ? 2 : 1;
    syncLevelSelectorUI();
    if (mode === "menu") {
      setupMenuPreview(selectedLevelId);
      renderer.setResMode(renderer.getResInfo().mode); // setzt Level-Cache für neue Karte sauber zurück
    }
  }

  function startNewGame(levelId, carryOver) {
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    const targetId = levelId || selectedLevelId || 1;
    activeLevelId = targetId;
    selectedLevelId = targetId;
    syncLevelSelectorUI();
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    winOverlay.classList.add("hidden");
    game.initState(targetId, carryOver || null);
    const st = game.getState();
    if (st && pauseLevelInfo) {
      pauseLevelInfo.textContent = `${st.level.name} • Drücke ESC zum Fortsetzen.`;
    }
    mode = "playing";
    window.MilutinAudio.setMusicPaused(false);
    window.MilutinAudio.setCombatIntensity(0.25, false);
    window.MilutinAudio.setMusicTrack("gameplay");
    resetInput();
    requestPointerLock();
  }

  function startNextCampaignLevel() {
    if (!pendingNextLevelId) return;
    const nextId = pendingNextLevelId;
    const carry = pendingCarryOver;
    pendingNextLevelId = null;
    pendingCarryOver = null;
    startNewGame(nextId, carry);
  }

  function pauseGame() {
    if (mode !== "playing") return;
    mode = "paused";
    const st = game.getState();
    if (st) st.paused = true;
    window.MilutinAudio.playUiClick();
    window.MilutinAudio.setMusicPaused(true);
    releasePointerLock();
    resetInput();
    clickHint.classList.add("hidden");
    pauseOverlay.classList.remove("hidden");
  }

  function resumeGame() {
    if (mode !== "paused") return;
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    pauseOverlay.classList.add("hidden");
    const st = game.getState();
    if (st) st.paused = false;
    mode = "playing";
    window.MilutinAudio.setMusicPaused(false);
    resetInput();
    requestPointerLock();
  }

  function returnToMenu() {
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    mode = "menu";
    releasePointerLock();
    resetInput();
    clickHint.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    winOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    window.MilutinAudio.setMusicPaused(false);
    window.MilutinAudio.setMusicTrack("menu");
    setupMenuPreview();
  }

  function syncAudioButtons() {
    const sOn = window.MilutinAudio.isEnabled();
    const mOn = window.MilutinAudio.isMusicEnabled();
    const sTxt = sOn ? "SOUND: AN" : "SOUND: AUS";
    const mTxt = mOn ? "MUSIK: AN" : "MUSIK: AUS";
    if (btnSoundToggle) btnSoundToggle.textContent = sTxt;
    if (btnSoundPause) btnSoundPause.textContent = sTxt;
    if (btnMusicToggle) btnMusicToggle.textContent = mTxt;
    if (btnMusicPause) btnMusicPause.textContent = mTxt;
  }

  function handleToggleSound() {
    const next = !window.MilutinAudio.isEnabled();
    window.MilutinAudio.setEnabled(next);
    if (next) {
      window.MilutinAudio.ensureContext(true);
      window.MilutinAudio.playUiClick();
      window.MilutinAudio.setMusicPaused(mode === "paused");
      if (mode === "menu") window.MilutinAudio.setMusicTrack("menu");
      else if (mode === "playing" || mode === "paused") window.MilutinAudio.setMusicTrack("gameplay");
    }
    syncAudioButtons();
  }

  function handleToggleMusic() {
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    const next = !window.MilutinAudio.isMusicEnabled();
    window.MilutinAudio.setMusicEnabled(next);
    if (next && window.MilutinAudio.isEnabled()) {
      window.MilutinAudio.setMusicPaused(mode === "paused");
      if (mode === "menu") window.MilutinAudio.setMusicTrack("menu");
      else if (mode === "playing" || mode === "paused") window.MilutinAudio.setMusicTrack("gameplay");
    }
    syncAudioButtons();
  }

  btnStart.addEventListener("click", () => startNewGame(selectedLevelId, null));
  if (btnLvl1) btnLvl1.addEventListener("click", () => selectMenuLevel(1));
  if (btnLvl2) btnLvl2.addEventListener("click", () => selectMenuLevel(2));
  if (btnNextLevel) btnNextLevel.addEventListener("click", startNextCampaignLevel);
  btnResume.addEventListener("click", resumeGame);
  btnRestartPause.addEventListener("click", () => startNewGame(activeLevelId, null));
  btnMenuPause.addEventListener("click", returnToMenu);
  btnRetry.addEventListener("click", () => startNewGame(activeLevelId, null));
  btnMenuOver.addEventListener("click", returnToMenu);
  btnPlayAgain.addEventListener("click", () => startNewGame(activeLevelId, null));
  btnMenuWin.addEventListener("click", returnToMenu);

  if (btnSoundToggle) btnSoundToggle.addEventListener("click", handleToggleSound);
  if (btnSoundPause) btnSoundPause.addEventListener("click", handleToggleSound);
  if (btnMusicToggle) btnMusicToggle.addEventListener("click", handleToggleMusic);
  if (btnMusicPause) btnMusicPause.addEventListener("click", handleToggleMusic);

  btnCrtToggle.addEventListener("click", () => {
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    if (mode === "menu") window.MilutinAudio.setMusicTrack("menu");
    const on = container.classList.toggle("crt-on");
    btnCrtToggle.textContent = on ? "CRT-LOOK: AN" : "CRT-LOOK: AUS";
  });

  // ==================== GRAFIK-AUFLÖSUNG & AUTO-RESOLUTION UI ====================
  let lastPerfUiUpdate = 0;

  function updateResUI() {
    const info = renderer.getResInfo();
    const modeLabel = info.mode === "auto" ? "AUTO" : info.label;
    const btnText = `GRAFIK: ${modeLabel}`;
    if (btnResToggle) btnResToggle.textContent = btnText;
    if (btnResPause) btnResPause.textContent = btnText;

    const statusText = info.mode === "auto"
      ? `Auflösung: AUTO (${info.label} ${info.rw}×${info.rh}) • ${info.fps} FPS`
      : `Auflösung: ${info.label} (${info.rw}×${info.rh}) • ${info.fps} FPS`;
    if (menuPerfInfo) menuPerfInfo.textContent = statusText;
    if (pausePerfInfo) pausePerfInfo.textContent = statusText;
  }

  function handleCycleRes() {
    renderer.cycleResMode();
    updateResUI();
  }

  if (btnResToggle) btnResToggle.addEventListener("click", handleCycleRes);
  if (btnResPause) btnResPause.addEventListener("click", handleCycleRes);

  renderer.onAutoResChange = (preset) => {
    updateResUI();
    if (mode === "playing") {
      game.addSystemMessage(`Auto-Auflösung: ${preset.label} (${preset.rw}×${preset.rh})`, "#5ef2ff", 2.4);
    }
  };

  // ==================== MAUS & TASTATUR ====================
  canvas.addEventListener("mousedown", (e) => {
    if (mode !== "playing") return;
    window.MilutinAudio.ensureContext(true);
    if (document.pointerLockElement !== canvas) {
      requestPointerLock();
    }
    if (e.button === 0) input.fire = true;
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) input.fire = false;
  });

  window.addEventListener("mousemove", (e) => {
    if (mode !== "playing") return;
    if (document.pointerLockElement === canvas) {
      input.mouseDeltaX += e.movementX || 0;
      input.mouseDeltaY += e.movementY || 0;
    }
  });

  window.addEventListener("wheel", (e) => {
    if (mode !== "playing") return;
    e.preventDefault();
    game.cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener("keydown", (e) => {
    const code = e.code;

    if (code === "Escape" || code === "KeyP") {
      if (mode === "playing") {
        pauseGame();
        e.preventDefault();
      } else if (mode === "paused") {
        resumeGame();
        e.preventDefault();
      }
      return;
    }

    if (mode !== "playing") return;

    if (code === "KeyW" || code === "ArrowUp") { input.up = true; e.preventDefault(); }
    else if (code === "KeyS" || code === "ArrowDown") { input.down = true; e.preventDefault(); }
    else if (code === "KeyA") { input.strafeLeft = true; e.preventDefault(); }
    else if (code === "KeyD") { input.strafeRight = true; e.preventDefault(); }
    else if (code === "ArrowLeft") { input.left = true; e.preventDefault(); }
    else if (code === "ArrowRight") { input.right = true; e.preventDefault(); }
    else if (code === "PageUp" || code === "KeyQ") { input.lookUp = true; e.preventDefault(); }
    else if (code === "PageDown" || code === "KeyZ") { input.lookDown = true; e.preventDefault(); }
    else if (code === "ShiftLeft" || code === "ShiftRight") { input.sprint = true; }
    else if (code === "KeyC") { input.crouch = true; }
    else if (code === "Space") { input.jump = true; e.preventDefault(); }
    else if (code === "ControlLeft" || code === "ControlRight") { input.fire = true; e.preventDefault(); }
    else if (code === "KeyE") { game.tryInteract(); e.preventDefault(); }
    else if (code === "KeyF") { game.tryBoot(); e.preventDefault(); }
    else if (code === "Digit1") { game.switchWeapon(0); }
    else if (code === "Digit2") { game.switchWeapon(1); }
    else if (code === "Digit3") { game.switchWeapon(2); }
    else if (code === "KeyM" || code === "Tab") { game.toggleMap(); e.preventDefault(); }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "KeyW" || code === "ArrowUp") input.up = false;
    else if (code === "KeyS" || code === "ArrowDown") input.down = false;
    else if (code === "KeyA") input.strafeLeft = false;
    else if (code === "KeyD") input.strafeRight = false;
    else if (code === "ArrowLeft") input.left = false;
    else if (code === "ArrowRight") input.right = false;
    else if (code === "PageUp" || code === "KeyQ") input.lookUp = false;
    else if (code === "PageDown" || code === "KeyZ") input.lookDown = false;
    else if (code === "ShiftLeft" || code === "ShiftRight") input.sprint = false;
    else if (code === "KeyC") input.crouch = false;
    else if (code === "ControlLeft" || code === "ControlRight") input.fire = false;
  });

  window.addEventListener("blur", () => {
    if (mode === "playing") pauseGame();
  });

  // Initialer Zustand für coole Hintergrund-Vorschau im Menü (je nach gewähltem Level E1L1 oder E1L2!)
  function setupMenuPreview(levelId) {
    const st = game.initState(levelId || selectedLevelId || 1, null);
    st.previewMode = true;
    const cam = st.level.previewCam || { x: 3.2, y: 13.8, dir: -Math.PI / 2 };
    st.player.x = cam.x;
    st.player.y = cam.y;
    st.player.dir = cam.dir;
    st.player.weapon = 1;
    st.player.weaponsOwned[1] = true;
    if (pauseLevelInfo) {
      pauseLevelInfo.textContent = `${st.level.name} • Drücke ESC zum Fortsetzen.`;
    }
  }

  if (menuOverlay) {
    menuOverlay.addEventListener("click", () => {
      if (mode === "menu") {
        window.MilutinAudio.ensureContext(true);
        window.MilutinAudio.setMusicTrack("menu");
      }
    });
  }

  syncLevelSelectorUI();
  setupMenuPreview(selectedLevelId);
  updateResUI();
  syncAudioButtons();

  // ==================== GAME LOOP ====================
  let lastTime = performance.now();
  let menuTime = 0;

  function frame(now) {
    const rawDtMs = now - lastTime;
    const dt = Math.min(0.05, rawDtMs / 1000);
    lastTime = now;

    if (!document.hidden && rawDtMs > 0 && rawDtMs < 120) {
      renderer.recordFrameTime(rawDtMs);
    }
    if ((mode === "menu" || mode === "paused") && now - lastPerfUiUpdate > 500) {
      lastPerfUiUpdate = now;
      updateResUI();
    }

    if (mode === "playing") {
      game.update(dt, input);
    } else if (mode === "menu") {
      // Dynamische Live-Kamera-Schwenk-Demo in der Haupthalle im Hintergrund des Titelmenüs
      const st = game.getState();
      if (st) {
        menuTime += dt;
        st.previewMode = true;
        st.player.dir = -Math.PI / 2 + Math.sin(menuTime * 0.6) * 0.45;
        st.player.bobPhase += dt * 1.6;
        st.player.bobY = Math.sin(st.player.bobPhase) * 1.4;
        for (let i = 0; i < st.enemies.length; i++) {
          st.enemies[i].animTimer += dt;
        }
        st.level.time += dt;
        st.dynamicLights = st.level.staticLights.map((sl, i) => ({
          staticIdx: i,
          x: sl.x, y: sl.y, z: sl.z, radius: sl.radius, r: sl.r, g: sl.g, b: sl.b,
          intensity: sl.intensity * (sl.pulseSpeed ? 0.78 + 0.22 * Math.sin(st.level.time * sl.pulseSpeed + i * 1.3) : 1)
        }));
      }
    }

    const st = game.getState();
    if (st) {
      if (mode === "playing") st.previewMode = false;
      renderer.render(st);
    }

    requestAnimationFrame(frame);
  }

  // Debug-Zugriff im Fenster (hilfreich für Tests)
  window.__MILUTIN_APP__ = {
    game,
    renderer,
    getMode: () => mode,
    getSelectedLevel: () => selectedLevelId,
    selectMenuLevel,
    startNewGame,
    startNextCampaignLevel
  };

  requestAnimationFrame(frame);
})();
