// Haupt-Einstiegspunkt: Game-Loop, Eingabe (Tastatur & Maus / Pointer Lock), Mehrsprachigkeit & Menü-Steuerung
(function () {
  const i18n = window.MilutinI18n;
  const canvas = document.getElementById("game-canvas");
  const container = document.getElementById("game-container");
  const tex = window.MilutinTextures.init(i18n.getLanguage());
  const renderer = window.MilutinEngine.createRenderer(canvas, tex);

  // Overlays & Buttons
  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const winOverlay = document.getElementById("win-overlay");
  const clickHint = document.getElementById("click-hint");
  const pageTitleEl = document.getElementById("page-title");
  const menuQuoteEl = document.getElementById("menu-quote");
  const levelSelectorEl = document.getElementById("level-selector");
  const gameoverHeading = document.getElementById("gameover-heading");
  const gameoverQuote = document.getElementById("gameover-quote");
  const statsGrid = document.getElementById("stats-grid");

  const btnStart = document.getElementById("btn-start");
  const btnLvl1 = document.getElementById("btn-lvl-1");
  const btnLvl2 = document.getElementById("btn-lvl-2");
  const menuBadge = document.getElementById("menu-badge");
  const menuSubtitle = document.getElementById("menu-subtitle");
  const menuLangLabel = document.getElementById("menu-lang-label");
  const pauseLangLabel = document.getElementById("pause-lang-label");
  const pauseHeading = document.getElementById("pause-heading");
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
  const btnLangButtons = Array.from(document.querySelectorAll(".btn-lang"));

  const ctrlEls = {
    keyMouse: document.getElementById("ctrl-key-mouse"),
    keyShoot: document.getElementById("ctrl-key-shoot"),
    keyWeapons: document.getElementById("ctrl-key-weapons"),
    move: document.getElementById("ctrl-move"),
    mouse: document.getElementById("ctrl-mouse"),
    shoot: document.getElementById("ctrl-shoot"),
    use: document.getElementById("ctrl-use"),
    weapons: document.getElementById("ctrl-weapons"),
    boot: document.getElementById("ctrl-boot"),
    jumpCrouch: document.getElementById("ctrl-jump-crouch"),
    sprint: document.getElementById("ctrl-sprint"),
    automap: document.getElementById("ctrl-automap"),
    pause: document.getElementById("ctrl-pause")
  };

  container.classList.add("crt-on");

  let mode = "menu"; // menu | playing | paused | gameover | win
  let selectedLevelId = 1;
  let activeLevelId = 1;
  let pendingNextLevelId = null;
  let pendingCarryOver = null;
  let lastGameOverQuoteId = "death_boot";
  let lastWinStats = null;
  let lastWinMeta = null;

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

  function updatePauseLevelInfo() {
    const st = game.getState();
    const lvlName = st && st.level ? st.level.name : i18n.getLevelMeta(activeLevelId).name;
    if (pauseLevelInfo) {
      pauseLevelInfo.textContent = i18n.t("pause_level_info", { level: lvlName });
    }
  }

  function renderWinScreen() {
    if (!lastWinStats) return;
    const stats = lastWinStats;
    const lvl = lastWinMeta || i18n.getLevelMeta(activeLevelId);

    const mins = Math.floor(stats.timeElapsed / 60);
    const secs = Math.floor(stats.timeElapsed % 60);
    const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    statsGrid.innerHTML = `
      <span class="stat-label">${i18n.t("stat_kills")}</span><span class="stat-val">${stats.kills} / ${stats.totalKills}</span>
      <span class="stat-label">${i18n.t("stat_secrets")}</span><span class="stat-val">${stats.secrets} / ${stats.totalSecrets}</span>
      <span class="stat-label">${i18n.t("stat_items")}</span><span class="stat-val">${stats.items} / ${stats.totalItems}</span>
      <span class="stat-label">${i18n.t("stat_time")}</span><span class="stat-val">${timeStr}</span>
    `;

    if (lvl.id === 1) {
      if (winBadge) winBadge.textContent = i18n.t("win_badge_lvl1");
      if (winHeading) winHeading.textContent = i18n.t("win_heading_lvl1");
      if (winSub) winSub.textContent = i18n.t("win_sub_lvl1");
      if (btnNextLevel) btnNextLevel.classList.remove("hidden");
    } else {
      if (winBadge) winBadge.textContent = i18n.t("win_badge_lvl2");
      if (winHeading) winHeading.textContent = i18n.t("win_heading_lvl2");
      if (winSub) winSub.textContent = i18n.t("win_sub_lvl2");
      if (btnNextLevel) btnNextLevel.classList.add("hidden");
    }
  }

  const game = window.MilutinGame.createGame({
    onGameOver() {
      mode = "gameover";
      releasePointerLock();
      resetInput();
      window.MilutinAudio.setMusicTrack("none");
      lastGameOverQuoteId = i18n.getRandomGameOverQuoteId();
      const quoteText = i18n.quote(lastGameOverQuoteId);
      gameoverQuote.textContent = `"${quoteText}"`;
      window.MilutinAudio.speakMilutin(quoteText, i18n.getLanguage(), lastGameOverQuoteId);
      gameoverOverlay.classList.remove("hidden");
      clickHint.classList.add("hidden");
    },
    onLevelWin(stats, levelMeta) {
      mode = "win";
      releasePointerLock();
      resetInput();
      window.MilutinAudio.setMusicTrack("none");
      const lvlId = levelMeta ? levelMeta.id : activeLevelId;
      const locMeta = i18n.getLevelMeta(lvlId);
      lastWinStats = stats;
      lastWinMeta = locMeta;
      activeLevelId = lvlId;
      pendingNextLevelId = locMeta.nextLevelId;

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

      renderWinScreen();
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

  // ==================== LOKALISIERUNG & SPRACHUMSCHALTUNG ====================
  function syncLanguageButtons() {
    const lang = i18n.getLanguage();
    for (let i = 0; i < btnLangButtons.length; i++) {
      const btn = btnLangButtons[i];
      btn.classList.toggle("btn-lang-active", btn.dataset.lang === lang);
    }
  }

  function syncLevelSelectorUI() {
    const meta = i18n.getLevelMeta(selectedLevelId);
    if (menuBadge) menuBadge.textContent = i18n.t("menu_badge", { code: meta.code, size: meta.size });
    if (menuSubtitle) menuSubtitle.textContent = meta.title;
    if (menuQuoteEl) menuQuoteEl.textContent = `"${i18n.quote("menu_intro")}"`;
    if (levelSelectorEl) levelSelectorEl.setAttribute("aria-label", i18n.t("level_selector_aria"));
    if (btnLvl1) {
      btnLvl1.textContent = i18n.getLevelMeta(1).btnLabel;
      btnLvl1.classList.toggle("btn-level-active", selectedLevelId === 1);
    }
    if (btnLvl2) {
      btnLvl2.textContent = i18n.getLevelMeta(2).btnLabel;
      btnLvl2.classList.toggle("btn-level-active", selectedLevelId === 2);
    }
    if (btnStart) btnStart.textContent = i18n.t("btn_start", { code: meta.code });
  }

  function syncAudioButtons() {
    const sOn = window.MilutinAudio.isEnabled();
    const mOn = window.MilutinAudio.isMusicEnabled();
    const sTxt = i18n.t(sOn ? "btn_sound_on" : "btn_sound_off");
    const mTxt = i18n.t(mOn ? "btn_music_on" : "btn_music_off");
    if (btnSoundToggle) btnSoundToggle.textContent = sTxt;
    if (btnSoundPause) btnSoundPause.textContent = sTxt;
    if (btnMusicToggle) btnMusicToggle.textContent = mTxt;
    if (btnMusicPause) btnMusicPause.textContent = mTxt;
  }

  function syncCrtButton() {
    const on = container.classList.contains("crt-on");
    if (btnCrtToggle) btnCrtToggle.textContent = i18n.t(on ? "btn_crt_on" : "btn_crt_off");
  }

  function updateResUI() {
    const info = renderer.getResInfo();
    const modeLabel = i18n.getResLabel(info.mode === "auto" ? "auto" : info.mode);
    const dynLabel = i18n.getResLabel(info.mode === "auto" ? "auto" : info.mode);
    const btnText = i18n.t("btn_graphics", { mode: modeLabel });
    if (btnResToggle) btnResToggle.textContent = btnText;
    if (btnResPause) btnResPause.textContent = btnText;

    const statusText = i18n.t("perf_info", {
      mode: dynLabel,
      label: i18n.getResLabel(info.mode === "auto" ? renderer.getResInfo().presetId || info.presetId : info.presetId),
      rw: info.rw,
      rh: info.rh,
      fps: info.fps
    });
    if (menuPerfInfo) menuPerfInfo.textContent = statusText;
    if (pausePerfInfo) pausePerfInfo.textContent = statusText;
  }

  function applyLocalization() {
    document.title = i18n.t("page_title");
    if (pageTitleEl) pageTitleEl.textContent = i18n.t("page_title");

    if (menuLangLabel) menuLangLabel.textContent = i18n.t("lang_label");
    if (pauseLangLabel) pauseLangLabel.textContent = i18n.t("lang_label");
    if (pauseHeading) pauseHeading.textContent = i18n.t("pause_heading");
    if (btnResume) btnResume.textContent = i18n.t("btn_resume");
    if (btnRestartPause) btnRestartPause.textContent = i18n.t("btn_restart");
    if (btnMenuPause) btnMenuPause.textContent = i18n.t("btn_main_menu");
    if (gameoverHeading) gameoverHeading.textContent = i18n.t("gameover_heading");
    if (gameoverQuote && lastGameOverQuoteId) gameoverQuote.textContent = `"${i18n.quote(lastGameOverQuoteId)}"`;
    if (btnRetry) btnRetry.textContent = i18n.t("btn_retry");
    if (btnMenuOver) btnMenuOver.textContent = i18n.t("btn_main_menu");
    if (btnNextLevel) btnNextLevel.textContent = i18n.t("btn_next_level");
    if (btnPlayAgain) btnPlayAgain.textContent = i18n.t("btn_play_again");
    if (btnMenuWin) btnMenuWin.textContent = i18n.t("btn_main_menu");
    if (clickHint) clickHint.textContent = i18n.t("click_hint");

    if (ctrlEls.keyMouse) ctrlEls.keyMouse.textContent = i18n.t("ctrl_key_mouse");
    if (ctrlEls.keyShoot) ctrlEls.keyShoot.textContent = i18n.t("ctrl_key_shoot");
    if (ctrlEls.keyWeapons) ctrlEls.keyWeapons.textContent = i18n.t("ctrl_key_weapons");
    if (ctrlEls.move) ctrlEls.move.textContent = i18n.t("ctrl_move");
    if (ctrlEls.mouse) ctrlEls.mouse.textContent = i18n.t("ctrl_mouse");
    if (ctrlEls.shoot) ctrlEls.shoot.textContent = i18n.t("ctrl_shoot");
    if (ctrlEls.use) ctrlEls.use.textContent = i18n.t("ctrl_use");
    if (ctrlEls.weapons) ctrlEls.weapons.textContent = i18n.t("ctrl_weapons");
    if (ctrlEls.boot) ctrlEls.boot.textContent = i18n.t("ctrl_boot");
    if (ctrlEls.jumpCrouch) ctrlEls.jumpCrouch.textContent = i18n.t("ctrl_jump_crouch");
    if (ctrlEls.sprint) ctrlEls.sprint.textContent = i18n.t("ctrl_sprint");
    if (ctrlEls.automap) ctrlEls.automap.textContent = i18n.t("ctrl_automap");
    if (ctrlEls.pause) ctrlEls.pause.textContent = i18n.t("ctrl_pause");

    syncLevelSelectorUI();
    syncAudioButtons();
    syncCrtButton();
    updateResUI();
    syncLanguageButtons();
    updatePauseLevelInfo();
    if (mode === "win" && lastWinStats) {
      renderWinScreen();
    }
  }

  function handleLanguageChange(lang) {
    window.MilutinTextures.setLanguage(lang);
    renderer.invalidateLevelCache();
    game.onLanguageChange();
    applyLocalization();
  }

  i18n.onChange(handleLanguageChange);

  function selectLanguage(lang) {
    window.MilutinAudio.ensureContext(true);
    window.MilutinAudio.playUiClick();
    if (mode === "menu") window.MilutinAudio.setMusicTrack("menu");
    i18n.setLanguage(lang);
  }

  for (let i = 0; i < btnLangButtons.length; i++) {
    btnLangButtons[i].addEventListener("click", (e) => {
      const targetLang = e.currentTarget.dataset.lang;
      if (targetLang) selectLanguage(targetLang);
    });
  }

  // ==================== LEVEL-AUSWAHL & MODI ====================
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
    updatePauseLevelInfo();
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
    updatePauseLevelInfo();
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
    container.classList.toggle("crt-on");
    syncCrtButton();
  });

  // ==================== GRAFIK-AUFLÖSUNG & AUTO-RESOLUTION UI ====================
  let lastPerfUiUpdate = 0;

  function handleCycleRes() {
    renderer.cycleResMode();
    updateResUI();
  }

  if (btnResToggle) btnResToggle.addEventListener("click", handleCycleRes);
  if (btnResPause) btnResPause.addEventListener("click", handleCycleRes);

  renderer.onAutoResChange = (preset) => {
    updateResUI();
    if (mode === "playing") {
      const label = i18n.getResLabel(preset.id);
      game.addSystemMessage(
        i18n.t("auto_res_msg", { label, rw: preset.rw, rh: preset.rh }),
        "#5ef2ff",
        2.4
      );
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
    updatePauseLevelInfo();
  }

  if (menuOverlay) {
    menuOverlay.addEventListener("click", () => {
      if (mode === "menu") {
        window.MilutinAudio.ensureContext(true);
        window.MilutinAudio.setMusicTrack("menu");
      }
    });
  }

  applyLocalization();
  setupMenuPreview(selectedLevelId);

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
    getLanguage: () => i18n.getLanguage(),
    setLanguage: (lang) => selectLanguage(lang),
    selectMenuLevel,
    startNewGame,
    startNextCampaignLevel
  };

  requestAnimationFrame(frame);
})();
