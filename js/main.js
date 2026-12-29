// Haupt-Einstiegspunkt: Game-Loop, Eingabe (Tastatur & Maus / Pointer Lock) und Menü-Steuerung
(function () {
  const canvas = document.getElementById("game-canvas");
  const container = document.getElementById("game-container");
  const tex = window.DukeTextures.init();
  const renderer = window.DukeEngine.createRenderer(canvas, tex);

  // Overlays & Buttons
  const menuOverlay = document.getElementById("menu-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const winOverlay = document.getElementById("win-overlay");
  const clickHint = document.getElementById("click-hint");
  const gameoverQuote = document.getElementById("gameover-quote");
  const statsGrid = document.getElementById("stats-grid");

  const btnStart = document.getElementById("btn-start");
  const btnSoundToggle = document.getElementById("btn-sound-toggle");
  const btnCrtToggle = document.getElementById("btn-crt-toggle");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnMenuPause = document.getElementById("btn-menu-pause");
  const btnRetry = document.getElementById("btn-retry");
  const btnMenuOver = document.getElementById("btn-menu-over");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const btnMenuWin = document.getElementById("btn-menu-win");

  container.classList.add("crt-on");

  let mode = "menu"; // menu | playing | paused | gameover | win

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

  const game = window.DukeGame.createGame({
    onGameOver() {
      mode = "gameover";
      releasePointerLock();
      resetInput();
      const lines = [
        '"My boot...!"',
        '"Damn... not like this!"',
        '"That all you got?"'
      ];
      gameoverQuote.textContent = lines[Math.floor(Math.random() * lines.length)];
      gameoverOverlay.classList.remove("hidden");
      clickHint.classList.add("hidden");
    },
    onLevelWin(stats) {
      mode = "win";
      releasePointerLock();
      resetInput();
      const mins = Math.floor(stats.timeElapsed / 60);
      const secs = Math.floor(stats.timeElapsed % 60);
      const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
      statsGrid.innerHTML = `
        <span class="stat-label">Gegner eliminiert</span><span class="stat-val">${stats.kills} / ${stats.totalKills}</span>
        <span class="stat-label">Geheimnisse</span><span class="stat-val">${stats.secrets} / ${stats.totalSecrets}</span>
        <span class="stat-label">Eingesammelte Items</span><span class="stat-val">${stats.items} / ${stats.totalItems}</span>
        <span class="stat-label">Zeit</span><span class="stat-val">${timeStr}</span>
      `;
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

  // ==================== MODI & BUTTONS ====================
  function startNewGame() {
    window.DukeAudio.ensureContext();
    menuOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    winOverlay.classList.add("hidden");
    game.initState();
    mode = "playing";
    resetInput();
    requestPointerLock();
  }

  function pauseGame() {
    if (mode !== "playing") return;
    mode = "paused";
    const st = game.getState();
    if (st) st.paused = true;
    releasePointerLock();
    resetInput();
    clickHint.classList.add("hidden");
    pauseOverlay.classList.remove("hidden");
  }

  function resumeGame() {
    if (mode !== "paused") return;
    pauseOverlay.classList.add("hidden");
    const st = game.getState();
    if (st) st.paused = false;
    mode = "playing";
    resetInput();
    requestPointerLock();
  }

  function returnToMenu() {
    mode = "menu";
    releasePointerLock();
    resetInput();
    clickHint.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    winOverlay.classList.add("hidden");
    menuOverlay.classList.remove("hidden");
    setupMenuPreview();
  }

  btnStart.addEventListener("click", startNewGame);
  btnResume.addEventListener("click", resumeGame);
  btnRestartPause.addEventListener("click", startNewGame);
  btnMenuPause.addEventListener("click", returnToMenu);
  btnRetry.addEventListener("click", startNewGame);
  btnMenuOver.addEventListener("click", returnToMenu);
  btnPlayAgain.addEventListener("click", startNewGame);
  btnMenuWin.addEventListener("click", returnToMenu);

  btnSoundToggle.addEventListener("click", () => {
    const next = !window.DukeAudio.isEnabled();
    window.DukeAudio.setEnabled(next);
    btnSoundToggle.textContent = next ? "SOUND: AN" : "SOUND: AUS";
  });

  btnCrtToggle.addEventListener("click", () => {
    const on = container.classList.toggle("crt-on");
    btnCrtToggle.textContent = on ? "CRT-LOOK: AN" : "CRT-LOOK: AUS";
  });

  // ==================== MAUS & TASTATUR ====================
  canvas.addEventListener("mousedown", (e) => {
    if (mode !== "playing") return;
    window.DukeAudio.ensureContext();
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

  // Initialer Zustand für coole Hintergrund-Vorschau im Menü (Blick in die Haupthalle mit Gegnern!)
  function setupMenuPreview() {
    const st = game.initState();
    st.previewMode = true;
    st.player.x = 3.2;
    st.player.y = 13.8;
    st.player.dir = -Math.PI / 2;
    st.player.weapon = 1;
    st.player.weaponsOwned[1] = true;
  }

  setupMenuPreview();

  // ==================== GAME LOOP ====================
  let lastTime = performance.now();
  let menuTime = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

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
        st.dynamicLights = st.level.staticLights.map(sl => ({
          x: sl.x, y: sl.y, z: sl.z, radius: sl.radius, r: sl.r, g: sl.g, b: sl.b,
          intensity: sl.intensity * (sl.pulseSpeed ? 0.78 + 0.22 * Math.sin(st.level.time * sl.pulseSpeed) : 1)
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
  window.__DUKE_APP__ = {
    game,
    renderer,
    getMode: () => mode,
    startNewGame
  };

  requestAnimationFrame(frame);
})();
