// Hochwertige 2.5D Raycasting-Engine im Build-Engine / Milutin 3D Stil
// Optimierte Software-Raycasting-Engine: Static-Light-Cache, überdruckfreies Floor/Ceiling-Casting,
// Zero-GC-Pixel-Loop und dynamische Auto-Resolution (320x144 bis 640x288 auf 640x360 Canvas)
window.MilutinEngine = (function () {
  const VIEW_W = 640;
  const VIEW_H = 288;
  const HUD_H = 72;
  const CANVAS_H = VIEW_H + HUD_H; // 360
  const FOV_SCALE = 0.72;
  const INV_255 = 1 / 255;

  const RES_PRESETS = [
    { id: "legacy", labelKey: "res_legacy", rw: 320, rh: 144 },
    { id: "low",    labelKey: "res_low",    rw: 400, rh: 180 },
    { id: "medium", labelKey: "res_medium", rw: 480, rh: 216 },
    { id: "high",   labelKey: "res_high",   rw: 640, rh: 288 }
  ];
  const RES_MODES = ["auto", "high", "medium", "low", "legacy"];
  const MAX_DYN_LIGHTS = 12;
  const STATIC_LIGHT_RANGE_BONUS = 16;

  function t(key, params) {
    if (window.MilutinI18n && typeof window.MilutinI18n.t === "function") {
      return window.MilutinI18n.t(key, params);
    }
    return key;
  }

  function getResPresetLabel(preset) {
    if (window.MilutinI18n && typeof window.MilutinI18n.getResLabel === "function") {
      return window.MilutinI18n.getResLabel(preset.id);
    }
    return preset.id.toUpperCase();
  }

  function createRenderer(canvas, tex) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Render-Auflösung & Auto-Resolution-Zustand
    let resMode = "auto";
    let autoTier = 3; // Startet scharf auf 640x288 und regelt bei Bedarf automatisch herunter
    let activeTier = 3;
    let RW = RES_PRESETS[activeTier].rw;
    let RH = RES_PRESETS[activeTier].rh;

    const viewCanvas = document.createElement("canvas");
    const viewCtx = viewCanvas.getContext("2d", { willReadFrequently: true });
    viewCtx.imageSmoothingEnabled = false;
    let frameImg = null;
    let pixels = null;
    let zBuffer = null;
    let wallTop = null;
    let wallBot = null;
    let wallDist = null;
    let wallTexX = null;
    let wallTileId = null;
    let wallMapX = null;
    let wallMapY = null;
    let wallSide = null;
    let wallLineH = null;
    let wallOrigStart = null;
    let wallDrawStart = null;
    let wallDrawEnd = null;

    function allocateRenderBuffers(w, h) {
      RW = w;
      RH = h;
      viewCanvas.width = RW;
      viewCanvas.height = RH;
      frameImg = viewCtx.createImageData(RW, RH);
      pixels = frameImg.data;
      zBuffer = new Float32Array(RW);
      wallTop = new Int16Array(RW);
      wallBot = new Int16Array(RW);
      wallDist = new Float32Array(RW);
      wallTexX = new Int32Array(RW);
      wallTileId = new Int16Array(RW);
      wallMapX = new Int16Array(RW);
      wallMapY = new Int16Array(RW);
      wallSide = new Uint8Array(RW);
      wallLineH = new Int32Array(RW);
      wallOrigStart = new Int32Array(RW);
      wallDrawStart = new Int32Array(RW);
      wallDrawEnd = new Int32Array(RW);
    }
    allocateRenderBuffers(RW, RH);

    // Auto-Resolution FPS-Messung mit Hysterese
    let avgFrameMs = 16.67;
    let lastFps = 60;
    let warmupFrames = 0;
    let evalCount = 0;
    let slowFrames = 0;
    let fastStreak = 0;
    let upgradeCooldown = 0;
    let onAutoResChange = null;

    function setTier(newTier, fromAuto) {
      const clamped = Math.max(0, Math.min(RES_PRESETS.length - 1, newTier));
      if (clamped === activeTier) return;
      activeTier = clamped;
      const preset = RES_PRESETS[activeTier];
      allocateRenderBuffers(preset.rw, preset.rh);
      warmupFrames = 12;
      evalCount = 0;
      slowFrames = 0;
      if (fromAuto && typeof onAutoResChange === "function") {
        onAutoResChange({ ...preset, label: getResPresetLabel(preset) });
      }
    }

    function recordFrameTime(dtMs) {
      if (!dtMs || dtMs <= 0 || dtMs > 120) return;
      avgFrameMs = avgFrameMs * 0.9 + dtMs * 0.1;
      lastFps = Math.round(1000 / Math.max(1, avgFrameMs));

      if (resMode !== "auto") return;
      if (warmupFrames < 32) {
        warmupFrames++;
        return;
      }
      if (upgradeCooldown > 0) upgradeCooldown--;

      evalCount++;
      if (dtMs > 25.0) slowFrames++;

      if (evalCount >= 36) {
        const slowRatio = slowFrames / evalCount;
        if (avgFrameMs > 23.0 || slowRatio > 0.32) {
          fastStreak = 0;
          if (autoTier > 0) {
            autoTier--;
            setTier(autoTier, true);
            upgradeCooldown = 180;
          }
        } else if (avgFrameMs < 16.8 && slowRatio < 0.03) {
          fastStreak += evalCount;
          if (autoTier < RES_PRESETS.length - 1 && upgradeCooldown <= 0 && fastStreak >= 180) {
            autoTier++;
            setTier(autoTier, true);
            fastStreak = 0;
            upgradeCooldown = 150;
          }
        } else {
          fastStreak = 0;
        }
        evalCount = 0;
        slowFrames = 0;
      }
    }

    function setResMode(mode) {
      if (RES_MODES.indexOf(mode) === -1) return;
      resMode = mode;
      fastStreak = 0;
      evalCount = 0;
      slowFrames = 0;
      if (mode === "auto") {
        avgFrameMs = 16.67;
        warmupFrames = 0;
        upgradeCooldown = 0;
        setTier(autoTier, false);
      } else {
        const idx = RES_PRESETS.findIndex((p) => p.id === mode);
        if (idx >= 0) setTier(idx, false);
      }
    }

    function cycleResMode() {
      const idx = RES_MODES.indexOf(resMode);
      const next = RES_MODES[(idx + 1) % RES_MODES.length];
      setResMode(next);
      return getResInfo();
    }

    function getResInfo() {
      const p = RES_PRESETS[activeTier];
      return {
        mode: resMode,
        tier: activeTier,
        presetId: p.id,
        label: getResPresetLabel(p),
        rw: RW,
        rh: RH,
        fps: lastFps
      };
    }

    function invalidateLevelCache() {
      cachedLevel = null;
      cachedDoorMask = -1;
    }

    // ==================== LEVEL- & LICHT-CACHE ====================
    const SUB = 3; // 3x3 Sub-Zellen pro Map-Zelle für die Dynamic Lightmap
    let cachedLevel = null;
    let cachedDoorMask = -1;
    let lightSubW = 72;
    let lightSubH = 66;
    let dynR = new Float32Array(lightSubW * lightSubH);
    let dynG = new Float32Array(lightSubW * lightSubH);
    let dynB = new Float32Array(lightSubW * lightSubH);

    let opaqueGrid = null;
    let doorGrid = null;
    let floorEdgeMask = null;
    let cellTintR = null;
    let cellTintG = null;
    let cellTintB = null;
    let floorTexArr = null;
    let ceilTexArr = null;
    let wallTexArr = null;
    let staticLightCache = [];

    // Vorberechnete Vignette
    const vignetteCanvas = document.createElement("canvas");
    vignetteCanvas.width = VIEW_W;
    vignetteCanvas.height = VIEW_H;
    {
      const vctx = vignetteCanvas.getContext("2d");
      const vg = vctx.createRadialGradient(
        VIEW_W * 0.5, VIEW_H * 0.5, VIEW_H * 0.28,
        VIEW_W * 0.5, VIEW_H * 0.5, VIEW_H * 0.62
      );
      vg.addColorStop(0, "rgba(0, 0, 0, 0)");
      vg.addColorStop(0.75, "rgba(0, 0, 0, 0.14)");
      vg.addColorStop(1, "rgba(0, 0, 0, 0.48)");
      vctx.fillStyle = vg;
      vctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    function getWallBuffer(tileId) {
      if (tileId === 8) return tex.walls.door_normal;
      if (tileId === 9) return tex.walls.door_blue;
      if (tileId === 10) return tex.walls.door_secret;
      if (tileId === 16) return tex.walls.door_red;
      return tex.walls[tileId] || tex.walls[1];
    }

    function computeDoorMask(level) {
      const doors = level.doors;
      let mask = 0;
      for (let i = 0; i < doors.length; i++) {
        if (doors[i].open >= 0.85) mask |= (1 << i);
      }
      return mask;
    }

    function isOpaqueFast(level, cx, cy) {
      if (cx < 0 || cy < 0 || cx >= level.mapW || cy >= level.mapH) return true;
      return opaqueGrid[cy * level.mapW + cx] !== 0;
    }

    function hasLightLOSFast(level, x1, y1, x2, y2, targetCellX, targetCellY) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.25) return true;
      const steps = Math.ceil(dist * 3.0);
      const invSteps = 1 / steps;
      const mapW = level.mapW;
      const mapH = level.mapH;
      let cx = x1;
      let cy = y1;
      const sx = dx * invSteps;
      const sy = dy * invSteps;
      for (let i = 1; i < steps; i++) {
        cx += sx;
        cy += sy;
        const gx = Math.floor(cx);
        const gy = Math.floor(cy);
        if (gx === targetCellX && gy === targetCellY) return true;
        if (gx < 0 || gy < 0 || gx >= mapW || gy >= mapH) return false;
        if (opaqueGrid[gy * mapW + gx] !== 0) return false;
      }
      return true;
    }

    function buildStaticLightInfluence(level, l) {
      const rad = l.radius;
      const radSq = rad * rad;
      const mapW = level.mapW;
      const mapH = level.mapH;
      const invSub = 1 / SUB;
      const minSx = Math.max(0, Math.floor((l.x - rad) * SUB));
      const maxSx = Math.min(lightSubW - 1, Math.ceil((l.x + rad) * SUB));
      const minSy = Math.max(0, Math.floor((l.y - rad) * SUB));
      const maxSy = Math.min(lightSubH - 1, Math.ceil((l.y + rad) * SUB));
      const cap = Math.max(16, (maxSx - minSx + 1) * (maxSy - minSy + 1));
      const indices = new Uint16Array(cap);
      const weights = new Float32Array(cap);
      let len = 0;

      for (let sy = minSy; sy <= maxSy; sy++) {
        const wy = (sy + 0.5) * invSub;
        const gy = Math.floor(wy);
        if (gy < 0 || gy >= mapH) continue;
        const rowOff = sy * lightSubW;
        const dy = wy - l.y;
        const dySq = dy * dy;

        for (let sx = minSx; sx <= maxSx; sx++) {
          const wx = (sx + 0.5) * invSub;
          const dx = wx - l.x;
          const dSq = dx * dx + dySq;
          if (dSq >= radSq) continue;

          const gx = Math.floor(wx);
          if (gx < 0 || gx >= mapW) continue;
          if (opaqueGrid[gy * mapW + gx] !== 0) continue;
          if (!hasLightLOSFast(level, l.x, l.y, wx, wy, gx, gy)) continue;

          const dist = Math.sqrt(dSq);
          const falloff = 1 - dist / rad;
          indices[len] = rowOff + sx;
          weights[len] = falloff * falloff;
          len++;
        }
      }
      return { indices, weights, len };
    }

    function ensureLevelCache(level) {
      const mapW = level.mapW;
      const mapH = level.mapH;
      const doorMask = computeDoorMask(level);
      const levelChanged = (level !== cachedLevel);

      if (!levelChanged && doorMask === cachedDoorMask) return;

      const totalCells = mapW * mapH;
      if (levelChanged || !opaqueGrid || opaqueGrid.length !== totalCells) {
        cachedLevel = level;
        cachedDoorMask = -1;

        lightSubW = mapW * SUB;
        lightSubH = mapH * SUB;
        dynR = new Float32Array(lightSubW * lightSubH);
        dynG = new Float32Array(lightSubW * lightSubH);
        dynB = new Float32Array(lightSubW * lightSubH);

        opaqueGrid = new Uint8Array(totalCells);
        doorGrid = new Array(totalCells);
        floorEdgeMask = new Uint8Array(totalCells);
        cellTintR = new Float32Array(totalCells);
        cellTintG = new Float32Array(totalCells);
        cellTintB = new Float32Array(totalCells);
        floorTexArr = new Array(totalCells);
        ceilTexArr = new Array(totalCells);
        wallTexArr = new Array(totalCells);

        // Türen-Lookup einmalig aufbauen
        doorGrid.fill(null);
        for (let i = 0; i < level.doors.length; i++) {
          const d = level.doors[i];
          doorGrid[d.y * mapW + d.x] = d;
        }

        // Textur-Pointer pro Zelle einmalig auflösen
        const grid = level.grid;
        const floorMap = level.floorMap;
        const ceilMap = level.ceilMap;
        for (let cy = 0; cy < mapH; cy++) {
          const row = cy * mapW;
          for (let cx = 0; cx < mapW; cx++) {
            const idx = row + cx;
            floorTexArr[idx] = tex.floors[floorMap[cy][cx]] || tex.floors[0];
            ceilTexArr[idx] = tex.floors[ceilMap[cy][cx] === 1 ? "ceil1" : "ceil0"];
            wallTexArr[idx] = grid[cy][cx] > 0 ? getWallBuffer(grid[cy][cx]) : null;
          }
        }
      }

      cachedDoorMask = doorMask;

      // Opaque-Grid für Licht & AO aktualisieren (ändert sich nur bei Tür-Öffnen/Schließen)
      const grid = level.grid;
      for (let cy = 0; cy < mapH; cy++) {
        const row = cy * mapW;
        for (let cx = 0; cx < mapW; cx++) {
          const idx = row + cx;
          const c = grid[cy][cx];
          if (c === 0) {
            opaqueGrid[idx] = 0;
          } else if (c === 8 || c === 9 || c === 10) {
            const d = doorGrid[idx];
            opaqueGrid[idx] = (d && d.open >= 0.85) ? 0 : 1;
          } else {
            opaqueGrid[idx] = 1;
          }
        }
      }

      // Wall-Foot-AO Bitmaske pro freier Bodenzelle vorberechnen (1=L, 2=R, 4=O, 8=U)
      for (let cy = 0; cy < mapH; cy++) {
        const row = cy * mapW;
        for (let cx = 0; cx < mapW; cx++) {
          const idx = row + cx;
          if (grid[cy][cx] !== 0) {
            floorEdgeMask[idx] = 0;
            continue;
          }
          let m = 0;
          if (isOpaqueFast(level, cx - 1, cy)) m |= 1;
          if (isOpaqueFast(level, cx + 1, cy)) m |= 2;
          if (isOpaqueFast(level, cx, cy - 1)) m |= 4;
          if (isOpaqueFast(level, cx, cy + 1)) m |= 8;
          floorEdgeMask[idx] = m;
        }
      }

      // Statische Raumlichter samt 2D-Schlagschatten nur bei Level- oder Türänderung vorberechnen
      const statics = level.staticLights || [];
      staticLightCache = new Array(statics.length);
      for (let i = 0; i < statics.length; i++) {
        staticLightCache[i] = buildStaticLightInfluence(level, statics[i]);
      }
    }

    // Einmal pro Frame (für alle Zellen): Sektor-Farbstimmung levelabhängig ohne Allokationen!
    function updateMilutinTintGrid(level) {
      const mapW = level.mapW;
      const mapH = level.mapH;
      const alarm = level.alarmActive;
      const alarmR = alarm ? 1.02 + (0.5 + 0.5 * Math.sin(level.time * 5.2)) * 0.12 : 1.02;

      if (level.id === 2) {
        // E1L2: ALIEN REACTOR — eigene farbliche Raumstimmung für das große 34x32-Level
        for (let cy = 0; cy < mapH; cy++) {
          const row = cy * mapW;
          for (let cx = 0; cx < mapW; cx++) {
            const idx = row + cx;
            if (cx >= 23 && cy <= 11) {
              // Alien Reactor Dom: violett-cyan, bei Alarm/Wutphase bedrohlich rot pulsierend!
              if (alarm) { cellTintR[idx] = 1.08; cellTintG[idx] = 0.90; cellTintB[idx] = 1.12; }
              else { cellTintR[idx] = 1.14; cellTintG[idx] = 0.88; cellTintB[idx] = 0.94; }
            } else if (cx <= 13 && cy <= 10) {
              // NW-Forschungsreaktor: kühles Reaktor-Grün
              cellTintR[idx] = 0.90; cellTintG[idx] = 1.08; cellTintB[idx] = 1.0;
            } else if (cx >= 15 && cy >= 24) {
              // Südost-Kühlwerk / Toxic-Labor: leicht giftgrünlich
              cellTintR[idx] = 0.94; cellTintG[idx] = 1.07; cellTintB[idx] = 0.96;
            } else if (cx >= 14 && cy >= 11 && cy <= 23 && alarm) {
              // Sicherheits-HQ & Ost-Tresor bei aktivem Alarm
              cellTintR[idx] = alarmR; cellTintG[idx] = 0.94; cellTintB[idx] = 0.94;
            } else if (cx <= 13 && cy >= 12 && cy <= 23) {
              // Riesige Turbinenhalle: kühles Stahlblau
              cellTintR[idx] = 0.96; cellTintG[idx] = 1.01; cellTintB[idx] = 1.05;
            } else {
              cellTintR[idx] = 1.02; cellTintG[idx] = 1.0; cellTintB[idx] = 0.99;
            }
          }
        }
        return;
      }

      // E1L1: TOXIC DEPOT Sektoren
      for (let cy = 0; cy < mapH; cy++) {
        const row = cy * mapW;
        for (let cx = 0; cx < mapW; cx++) {
          const idx = row + cx;
          if (cy >= 17 && cx <= 7) {
            cellTintR[idx] = 1.02; cellTintG[idx] = 0.95; cellTintB[idx] = 1.05;
          } else if (cy <= 6 && cx <= 12) {
            cellTintR[idx] = 0.94; cellTintG[idx] = 1.05; cellTintB[idx] = 0.97;
          } else if (cx >= 12 && alarm) {
            cellTintR[idx] = alarmR; cellTintG[idx] = 0.94; cellTintB[idx] = 0.94;
          } else {
            cellTintR[idx] = 1.02; cellTintG[idx] = 1.0; cellTintB[idx] = 0.98;
          }
        }
      }
    }

    // ==================== DYNAMIC LIGHTMAP (STATIC CACHE + DYNAMIC BLITZE) ====================
    const dynLightBuf = [];

    function buildDynamicLightGrid(level, player, dynamicLights) {
      ensureLevelCache(level);
      dynR.fill(0);
      dynG.fill(0);
      dynB.fill(0);

      if (!dynamicLights || !dynamicLights.length) return;

      dynLightBuf.length = 0;
      const px = player.x;
      const py = player.y;
      const staticCount = staticLightCache.length;

      for (let i = 0; i < dynamicLights.length; i++) {
        const l = dynamicLights[i];
        const dx = l.x - px;
        const dy = l.y - py;
        const dSq = dx * dx + dy * dy;
        const maxR = STATIC_LIGHT_RANGE_BONUS + l.radius;
        if (dSq >= maxR * maxR) continue;

        // Statische Raumlichter: vorberechnete Gewichte ohne LOS-Ray-Marching anwenden!
        if (l.staticIdx !== undefined && l.staticIdx >= 0 && l.staticIdx < staticCount) {
          const sc = staticLightCache[l.staticIdx];
          if (sc) {
            const inten = l.intensity;
            const lr = l.r * inten;
            const lg = l.g * inten;
            const lb = l.b * inten;
            const indices = sc.indices;
            const weights = sc.weights;
            const len = sc.len;
            for (let k = 0; k < len; k++) {
              const idx = indices[k];
              const w = weights[k];
              dynR[idx] += lr * w;
              dynG[idx] += lg * w;
              dynB[idx] += lb * w;
            }
            continue;
          }
        }

        // Bewegliche / dynamische Lichtquellen (Mündungsfeuer, Explosionen, Projektile, Jukebox)
        const d = Math.sqrt(dSq);
        dynLightBuf.push({ l, score: d - l.intensity * 2.2 });
      }

      if (!dynLightBuf.length) return;

      dynLightBuf.sort((a, b) => a.score - b.score);
      const count = Math.min(MAX_DYN_LIGHTS, dynLightBuf.length);
      const mapW = level.mapW;
      const mapH = level.mapH;
      const invSub = 1 / SUB;

      for (let i = 0; i < count; i++) {
        const l = dynLightBuf[i].l;
        const rad = l.radius;
        const radSq = rad * rad;
        const inten = l.intensity;
        const lr = l.r * inten;
        const lg = l.g * inten;
        const lb = l.b * inten;

        const minSx = Math.max(0, Math.floor((l.x - rad) * SUB));
        const maxSx = Math.min(lightSubW - 1, Math.ceil((l.x + rad) * SUB));
        const minSy = Math.max(0, Math.floor((l.y - rad) * SUB));
        const maxSy = Math.min(lightSubH - 1, Math.ceil((l.y + rad) * SUB));

        for (let sy = minSy; sy <= maxSy; sy++) {
          const wy = (sy + 0.5) * invSub;
          const gy = Math.floor(wy);
          if (gy < 0 || gy >= mapH) continue;
          const rowOff = sy * lightSubW;
          const dy = wy - l.y;
          const dySq = dy * dy;

          for (let sx = minSx; sx <= maxSx; sx++) {
            const wx = (sx + 0.5) * invSub;
            const dx = wx - l.x;
            const dSq = dx * dx + dySq;
            if (dSq >= radSq) continue;

            const gx = Math.floor(wx);
            if (gx < 0 || gx >= mapW) continue;
            if (opaqueGrid[gy * mapW + gx] !== 0) continue;
            if (!hasLightLOSFast(level, l.x, l.y, wx, wy, gx, gy)) continue;

            const dist = Math.sqrt(dSq);
            const falloff = 1 - dist / rad;
            const weight = falloff * falloff;
            const idx = rowOff + sx;
            dynR[idx] += lr * weight;
            dynG[idx] += lg * weight;
            dynB[idx] += lb * weight;
          }
        }
      }
    }

    function sampleDynLight(wx, wy, out) {
      const sx = (wx * SUB) | 0;
      const sy = (wy * SUB) | 0;
      if (sx < 0 || sy < 0 || sx >= lightSubW || sy >= lightSubH) {
        out[0] = 0; out[1] = 0; out[2] = 0;
        return;
      }
      const idx = sy * lightSubW + sx;
      out[0] = dynR[idx];
      out[1] = dynG[idx];
      out[2] = dynB[idx];
    }

    // ==================== SCHRITT 1: 1D-DDA WAND-RAYCASTING (FÜR OVERDRAW-FREIES BODEN/DECKE) ====================
    function castWalls(level, player, dirX, dirY, planeX, planeY, horizon) {
      const posX = player.x;
      const posY = player.y;
      const mapW = level.mapW;
      const mapH = level.mapH;
      const grid = level.grid;

      for (let x = 0; x < RW; x++) {
        const cameraX = (2 * x) / RW - 1;
        const rayDirX = dirX + planeX * cameraX;
        const rayDirY = dirY + planeY * cameraX;

        let mapX = Math.floor(posX);
        let mapY = Math.floor(posY);

        const deltaDistX = Math.abs(1 / (rayDirX || 1e-9));
        const deltaDistY = Math.abs(1 / (rayDirY || 1e-9));

        let stepX, stepY;
        let sideDistX, sideDistY;

        if (rayDirX < 0) {
          stepX = -1;
          sideDistX = (posX - mapX) * deltaDistX;
        } else {
          stepX = 1;
          sideDistX = (mapX + 1.0 - posX) * deltaDistX;
        }
        if (rayDirY < 0) {
          stepY = -1;
          sideDistY = (posY - mapY) * deltaDistY;
        } else {
          stepY = 1;
          sideDistY = (mapY + 1.0 - posY) * deltaDistY;
        }

        let hit = false;
        let side = 0;
        let tileId = 1;
        let perpWallDist = 20;
        let texX = 0;

        for (let depth = 0; depth < 44; depth++) {
          if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
          } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
          }

          if (mapX < 0 || mapX >= mapW || mapY < 0 || mapY >= mapH) {
            hit = true;
            tileId = 1;
            perpWallDist = depth;
            break;
          }

          const cell = grid[mapY][mapX];
          if (cell > 0) {
            if (cell === 8 || cell === 9 || cell === 10 || cell === 16) {
              const door = doorGrid[mapY * mapW + mapX];
              if (door && door.open >= 0.99) continue;

              const dDist = side === 0
                ? (mapX - posX + (1 - stepX) / 2) / (rayDirX || 1e-9)
                : (mapY - posY + (1 - stepY) / 2) / (rayDirY || 1e-9);
              let wallX = side === 0 ? (posY + dDist * rayDirY) : (posX + dDist * rayDirX);
              wallX -= Math.floor(wallX);

              const openAmt = door ? door.open : 0;
              if (wallX < openAmt) continue;

              const doorBuf = wallTexArr[mapY * mapW + mapX] || getWallBuffer(cell);
              const texSize = doorBuf ? doorBuf.size : 256;
              const texMask = doorBuf ? doorBuf.mask : 255;
              const shiftedX = wallX - openAmt;
              perpWallDist = Math.max(0.08, dDist);
              texX = Math.floor(Math.min(0.999, Math.max(0, shiftedX)) * texSize) & texMask;
              if ((side === 0 && rayDirX < 0) || (side === 1 && rayDirY > 0)) {
                texX = texMask - texX;
              }
              tileId = cell;
              hit = true;
              break;
            } else {
              hit = true;
              tileId = cell;
              perpWallDist = Math.max(
                0.08,
                side === 0
                  ? (mapX - posX + (1 - stepX) / 2) / (rayDirX || 1e-9)
                  : (mapY - posY + (1 - stepY) / 2) / (rayDirY || 1e-9)
              );
              let wallX = side === 0 ? (posY + perpWallDist * rayDirY) : (posX + perpWallDist * rayDirX);
              wallX -= Math.floor(wallX);
              const tBuf = wallTexArr[mapY * mapW + mapX];
              const texSize = tBuf ? tBuf.size : 256;
              const texMask = tBuf ? tBuf.mask : 255;
              texX = Math.floor(wallX * texSize) & texMask;
              if ((side === 0 && rayDirX < 0) || (side === 1 && rayDirY > 0)) {
                texX = texMask - texX;
              }
              break;
            }
          }
        }

        if (!hit) {
          zBuffer[x] = 999;
          wallTop[x] = RH;
          wallBot[x] = -1;
          continue;
        }

        zBuffer[x] = perpWallDist;
        const lineHeight = Math.abs(Math.floor(RH / perpWallDist));
        const origStart = Math.floor(horizon - lineHeight * (1.0 - player.z));
        const rawStart = origStart;
        const rawEnd = Math.floor(horizon + lineHeight * player.z);

        wallDist[x] = perpWallDist;
        wallTexX[x] = texX;
        wallTileId[x] = tileId;
        wallMapX[x] = mapX;
        wallMapY[x] = mapY;
        wallSide[x] = side;
        wallLineH[x] = lineHeight;
        wallOrigStart[x] = origStart;

        if (rawStart >= RH || rawEnd < 0) {
          wallTop[x] = RH;
          wallBot[x] = -1;
          wallDrawStart[x] = 1;
          wallDrawEnd[x] = 0;
        } else {
          const ds = rawStart < 0 ? 0 : rawStart;
          const de = rawEnd >= RH ? RH - 1 : rawEnd;
          wallTop[x] = ds;
          wallBot[x] = de;
          wallDrawStart[x] = ds;
          wallDrawEnd[x] = de;
        }
      }
    }

    // ==================== SCHRITT 2: BODEN- & DECKEN-RENDERING (OVERDRAW-FREI, ZERO-GC, WALL-FOOT-AO) ====================
    function renderFloorAndCeiling(level, player, dirX, dirY, leftRayX, leftRayY, rightRayX, rightRayY, horizon, flashBoost) {
      const posX = player.x;
      const posY = player.y;
      const posZ = 0.5 * RH + (player.z - 0.5) * RH;
      const mapW = level.mapW;
      const mapH = level.mapH;
      const lightMap = level.lightMap;
      const maxDistSq = 22.0 * 22.0;

      for (let y = 0; y < RH; y++) {
        const isFloor = y >= horizon;
        const p = isFloor ? (y - horizon) : (horizon - y);
        const pClamped = p > 1 ? p : 1;
        const rowDist = posZ / pClamped;
        const clampedDist = rowDist < 22.0 ? rowDist : 22.0;

        let baseShade = 1.24 - clampedDist * 0.082;
        if (baseShade < 0.16) baseShade = 0.16;
        else if (baseShade > 0.95) baseShade = 0.95;
        if (flashBoost > 0) {
          baseShade += flashBoost * 0.25;
          if (baseShade > 1.0) baseShade = 1.0;
        }

        const floorStepX = (clampedDist * (rightRayX - leftRayX)) / RW;
        const floorStepY = (clampedDist * (rightRayY - leftRayY)) / RW;
        let floorX = posX + clampedDist * leftRayX;
        let floorY = posY + clampedDist * leftRayY;

        const rowOffset = y * RW * 4;
        const currentDistShade = baseShade;
        const checkAO = isFloor && clampedDist < 14.0;
        const fogFade = Math.max(0.25, 1.0 - clampedDist * 0.045);
        const flashR = flashBoost * 42;
        const flashG = flashBoost * 26;
        const flashB = flashBoost * 10;
        const dynFactor = isFloor ? 0.92 : 0.65;
        const dynFactorFog = dynFactor * fogFade;
        const dynAddFog = 0.16 * fogFade;
        const maxCellDistCheck = (clampedDist * clampedDist) < maxDistSq;

        for (let x = 0; x < RW; x++) {
          const cx = Math.floor(floorX);
          const cy = Math.floor(floorY);

          if (cx >= 0 && cx < mapW && cy >= 0 && cy < mapH) {
            const cIdx = cy * mapW + cx;

            // Pixel sparen, der von einer Wand vollständig übermalt wird!
            if (y >= wallTop[x] && y <= wallBot[x]) {
              floorX += floorStepX;
              floorY += floorStepY;
              continue;
            }

            const texBuf = isFloor ? floorTexArr[cIdx] : ceilTexArr[cIdx];
            const td = texBuf.data;
            const tMask = texBuf.mask;
            const tShift = texBuf.shift;

            const fx = floorX - cx;
            const fy = floorY - cy;
            const tx = (fx * texBuf.size) & tMask;
            const ty = (fy * texBuf.size) & tMask;
            const texPixIdx = (ty << tShift) | tx;
            const tIdx = texPixIdx << 2;

            const subX = (floorX * SUB) | 0;
            const subY = (floorY * SUB) | 0;
            let dr = 0, dg = 0, db = 0;
            if (subX >= 0 && subX < lightSubW && subY >= 0 && subY < lightSubH) {
              const lIdx = subY * lightSubW + subX;
              dr = dynR[lIdx];
              dg = dynG[lIdx];
              db = dynB[lIdx];
            }

            const tr = cellTintR[cIdx];
            const tg = cellTintG[cIdx];
            const tb = cellTintB[cIdx];

            if (!isFloor && texBuf.emissive && texBuf.emissive[texPixIdx] > 0) {
              let r = td[tIdx] * 1.14;
              let g = td[tIdx + 1] * 1.14;
              let b = td[tIdx + 2] * 1.14;
              if (r > 255) r = 255;
              if (g > 255) g = 255;
              if (b > 255) b = 255;
              const pIdx = rowOffset + (x << 2);
              pixels[pIdx] = r;
              pixels[pIdx + 1] = g;
              pixels[pIdx + 2] = b;
              pixels[pIdx + 3] = 255;
            } else {
              let wallFootAO = 1.0;
              if (checkAO) {
                const edgeMask = floorEdgeMask[cIdx];
                if (edgeMask !== 0) {
                  if ((edgeMask & 1) && fx < 0.24) wallFootAO *= 0.56 + (fx / 0.24) * 0.44;
                  else if ((edgeMask & 2) && fx > 0.76) wallFootAO *= 0.56 + ((1 - fx) / 0.24) * 0.44;
                  if ((edgeMask & 4) && fy < 0.24) wallFootAO *= 0.56 + (fy / 0.24) * 0.44;
                  else if ((edgeMask & 8) && fy > 0.76) wallFootAO *= 0.56 + ((1 - fy) / 0.24) * 0.44;
                }
              }

              const f = currentDistShade * lightMap[cy][cx] * wallFootAO;
              const tRVal = td[tIdx];
              const tGVal = td[tIdx + 1];
              const tBVal = td[tIdx + 2];

              let r = tRVal * f * tr + tRVal * (dr * INV_255) * dynFactorFog + dr * dynAddFog + flashR;
              let g = tGVal * f * tg + tGVal * (dg * INV_255) * dynFactorFog + dg * dynAddFog + flashG;
              let b = tBVal * f * tb + tBVal * (db * INV_255) * dynFactorFog + db * dynAddFog + flashB;
              if (r > 255) r = 255;
              if (g > 255) g = 255;
              if (b > 255) b = 255;

              const pIdx = rowOffset + (x << 2);
              pixels[pIdx] = r;
              pixels[pIdx + 1] = g;
              pixels[pIdx + 2] = b;
              pixels[pIdx + 3] = 255;
            }
          } else {
            if (!(y >= wallTop[x] && y <= wallBot[x])) {
              const pIdx = rowOffset + (x << 2);
              pixels[pIdx] = 10;
              pixels[pIdx + 1] = 9;
              pixels[pIdx + 2] = 14;
              pixels[pIdx + 3] = 255;
            }
          }

          floorX += floorStepX;
          floorY += floorStepY;
        }
      }
    }

    // ==================== SCHRITT 3: WAND- & TÜREN-ZEICHNEN (DYNAMISCHE TEXTURGRÖSSE & ECKEN-AO) ====================
    function drawWalls(level, player, dirX, dirY, planeX, planeY, horizon, flashBoost) {
      const posX = player.x;
      const posY = player.y;
      const mapW = level.mapW;
      const mapH = level.mapH;
      const lightMap = level.lightMap;
      const wallLightSample = [0, 0, 0];
      const neonPulse = 0.94 + 0.08 * Math.sin(level.time * 3.8);
      const flashR = flashBoost * 45;
      const flashG = flashBoost * 28;
      const flashB = flashBoost * 10;

      for (let x = 0; x < RW; x++) {
        const drawStart = wallDrawStart[x];
        const drawEnd = wallDrawEnd[x];
        if (drawStart > drawEnd) continue;

        const cameraX = (2 * x) / RW - 1;
        const rayDirX = dirX + planeX * cameraX;
        const rayDirY = dirY + planeY * cameraX;

        const perpWallDist = wallDist[x];
        const texX = wallTexX[x];
        const tileId = wallTileId[x];
        const mapX = wallMapX[x];
        const mapY = wallMapY[x];
        const side = wallSide[x];
        const lineHeight = wallLineH[x];
        const origStart = wallOrigStart[x];

        const texBuf = getWallBuffer(tileId);
        const td = texBuf.data;
        const em = texBuf.emissive;
        const tSize = texBuf.size;
        const tMask = texBuf.mask;
        const tShift = texBuf.shift;
        const tInv = 1 / tSize;

        const texStep = tSize / (lineHeight > 1 ? lineHeight : 1);

        // Dynamisches Punktlicht an Wandposition abfragen
        const hitWX = posX + rayDirX * (perpWallDist > 0.17 ? perpWallDist - 0.12 : 0.05);
        const hitWY = posY + rayDirY * (perpWallDist > 0.17 ? perpWallDist - 0.12 : 0.05);
        sampleDynLight(hitWX, hitWY, wallLightSample);
        const dr = wallLightSample[0];
        const dg = wallLightSample[1];
        const db = wallLightSample[2];
        const drNorm = dr * INV_255 * 0.95;
        const dgNorm = dg * INV_255 * 0.95;
        const dbNorm = db * INV_255 * 0.95;
        const drAdd = dr * 0.18;
        const dgAdd = dg * 0.18;
        const dbAdd = db * 0.18;

        // Ecken-AO
        let occludeLeft = false;
        let occludeRight = false;
        if (side === 0) {
          occludeLeft = isOpaqueFast(level, mapX, mapY - 1);
          occludeRight = isOpaqueFast(level, mapX, mapY + 1);
          if (rayDirX < 0) { const tmp = occludeLeft; occludeLeft = occludeRight; occludeRight = tmp; }
        } else {
          occludeLeft = isOpaqueFast(level, mapX - 1, mapY);
          occludeRight = isOpaqueFast(level, mapX + 1, mapY);
          if (rayDirY > 0) { const tmp = occludeLeft; occludeLeft = occludeRight; occludeRight = tmp; }
        }
        let cornerAO = 1.0;
        const cornerL = tSize * 0.203; // ~26 bei 128, ~52 bei 256
        const cornerR = tSize * 0.797; // ~102 bei 128, ~204 bei 256
        if (occludeLeft && texX < cornerL) cornerAO *= 0.64 + (texX / cornerL) * 0.36;
        if (occludeRight && texX > cornerR) cornerAO *= 0.64 + ((tSize - 1 - texX) / (tSize - 1 - cornerR)) * 0.36;

        let distShade = 1.26 - perpWallDist * 0.075;
        if (distShade < 0.2) distShade = 0.2;
        else if (distShade > 0.96) distShade = 0.96;
        if (side === 1) distShade *= 0.82;
        const cellLight = (mapX >= 0 && mapX < mapW && mapY >= 0 && mapY < mapH) ? lightMap[mapY][mapX] : 1.0;
        distShade *= cellLight;

        const cIdx = (mapY >= 0 && mapY < mapH && mapX >= 0 && mapX < mapW) ? (mapY * mapW + mapX) : 0;
        const tr = cellTintR[cIdx];
        const tg = cellTintG[cIdx];
        const tb = cellTintB[cIdx];
        const trShade = distShade * tr;
        const tgShade = distShade * tg;
        const tbShade = distShade * tb;
        const fogFade = perpWallDist < 18.75 ? (1.0 - perpWallDist * 0.04) : 0.25;
        const vDr = (drNorm + drAdd) * fogFade;
        const vDg = (dgNorm + dgAdd) * fogFade;
        const vDb = (dbNorm + dbAdd) * fogFade;

        const topAOBand = tSize * 0.125;   // 16 bei 128, 32 bei 256
        const botAOBand = tSize * 0.1484;  // 19 bei 128, 38 bei 256
        const botAOStart = tSize * 0.84375;// 108 bei 128, 216 bei 256
        const midTexY = tSize * 0.5;

        let texPos = (drawStart - origStart) * texStep;

        for (let y = drawStart; y <= drawEnd; y++) {
          const ty = Math.floor(texPos) & tMask;
          texPos += texStep;
          const texPixIdx = (ty << tShift) | (texX & tMask);
          const tIdx = texPixIdx << 2;
          const pIdx = (y * RW + x) << 2;

          if (em && em[texPixIdx] > 0) {
            let r = td[tIdx] * neonPulse;
            let g = td[tIdx + 1] * neonPulse;
            let b = td[tIdx + 2] * neonPulse;
            if (r > 255) r = 255;
            if (g > 255) g = 255;
            if (b > 255) b = 255;
            pixels[pIdx] = r;
            pixels[pIdx + 1] = g;
            pixels[pIdx + 2] = b;
          } else {
            let ao = cornerAO;
            if (ty < topAOBand) ao *= 0.62 + (ty / topAOBand) * 0.38;
            else if (ty > botAOStart) ao *= 0.64 + ((tSize - 1 - ty) / botAOBand) * 0.36;

            let vLight = 1.08 - Math.abs(ty - midTexY) * tInv * 0.32;
            const vLightFog = vLight * fogFade;
            const fAO = ao;
            const r0 = td[tIdx];
            const g0 = td[tIdx + 1];
            const b0 = td[tIdx + 2];

            let r = r0 * (trShade * fAO) + (r0 * drNorm + drAdd) * vLightFog + flashR;
            let g = g0 * (tgShade * fAO) + (g0 * dgNorm + dgAdd) * vLightFog + flashG;
            let b = b0 * (tbShade * fAO) + (b0 * dbNorm + dbAdd) * vLightFog + flashB;
            if (r > 255) r = 255;
            if (g > 255) g = 255;
            if (b > 255) b = 255;
            pixels[pIdx] = r;
            pixels[pIdx + 1] = g;
            pixels[pIdx + 2] = b;
          }
          pixels[pIdx + 3] = 255;
        }
      }
    }

    // ==================== DYNAMISCHE BODENSCHATTEN (VOR SPRITES, WANDVERDECKT!) ====================
    function renderGroundShadows(level, player, dirX, dirY, planeX, planeY, invDet, horizon, spritesToDraw, dynamicLights) {
      const findDominantLight = (wx, wy) => {
        let best = null;
        let bestScore = 0;
        if (!dynamicLights) return null;
        for (let i = 0; i < dynamicLights.length; i++) {
          const l = dynamicLights[i];
          const dx = wx - l.x;
          const dy = wy - l.y;
          const d = Math.hypot(dx, dy);
          if (d > l.radius + 1.0) continue;
          const score = l.intensity * Math.max(0, 1.2 - d / (l.radius + 0.5));
          if (score > bestScore) {
            bestScore = score;
            best = { l, dx, dy, dist: d, score };
          }
        }
        return best;
      };

      const shadows = [];
      for (let i = 0; i < spritesToDraw.length; i++) {
        const s = spritesToDraw[i];
        if (!s || !s.canvas) continue;
        if (s.fullbright || (s.z && s.z > 0.35) || s.scale < 0.3) continue;
        shadows.push({ x: s.x, y: s.y, size: s.scale || 0.8, strength: 0.52 });
      }
      const px0 = Math.floor(player.x);
      const py0 = Math.floor(player.y);
      const grid = level.grid;
      for (let cy = Math.max(0, py0 - 6); cy <= Math.min(level.mapH - 1, py0 + 6); cy++) {
        for (let cx = Math.max(0, px0 - 6); cx <= Math.min(level.mapW - 1, px0 + 6); cx++) {
          if (grid[cy][cx] === 3) {
            shadows.push({ x: cx + 0.5, y: cy + 0.5, size: 1.15, strength: 0.58 });
          }
        }
      }

      for (let i = 0; i < shadows.length; i++) {
        const sh = shadows[i];
        const dl = findDominantLight(sh.x, sh.y);
        let drawWX = sh.x;
        let drawWY = sh.y;
        let elongX = 1.0;
        let elongY = 1.0;

        if (dl && dl.dist > 0.15) {
          const nx = dl.dx / dl.dist;
          const ny = dl.dy / dl.dist;
          const shift = Math.min(0.52, 0.12 + dl.score * 0.36);
          drawWX = sh.x + nx * shift;
          drawWY = sh.y + ny * shift;
          elongX = 1.0 + dl.score * 0.25;
          elongY = 1.0 + dl.score * 0.25;
        }

        const dx = drawWX - player.x;
        const dy = drawWY - player.y;
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.25 || transformY > 13.0) continue;

        const screenX = (RW * 0.5) * (1 + transformX / transformY);
        const groundY = horizon + player.z * (RH / transformY);
        const radiusW = Math.max(2, (RH / transformY) * 0.42 * sh.size * elongX);
        const radiusH = Math.max(1, radiusW * 0.28 * elongY);

        const minX = Math.max(0, Math.floor(screenX - radiusW));
        const maxX = Math.min(RW - 1, Math.ceil(screenX + radiusW));
        const minY = Math.max(0, Math.floor(groundY - radiusH));
        const maxY = Math.min(RH - 1, Math.ceil(groundY + radiusH));

        const invRW = 1 / (radiusW * radiusW);
        const invRH = 1 / (radiusH * radiusH);

        for (let y = minY; y <= maxY; y++) {
          const ndy = y - groundY;
          const ndySq = ndy * ndy * invRH;
          const rowOff = y * RW;

          for (let x = minX; x <= maxX; x++) {
            if (transformY >= zBuffer[x]) continue;
            const ndx = x - screenX;
            const dSq = ndx * ndx * invRW + ndySq;
            if (dSq >= 1.0) continue;

            const alpha = (1.0 - dSq) * sh.strength;
            const darken = 1.0 - alpha;
            const pIdx = (rowOff + x) << 2;
            pixels[pIdx] = pixels[pIdx] * darken;
            pixels[pIdx + 1] = pixels[pIdx + 1] * darken;
            pixels[pIdx + 2] = pixels[pIdx + 2] * darken;
          }
        }
      }
    }

    // ==================== HIGH-RES SPRITES (640x288 SINGLE-PASS LAYER + 2x2 SUPERSAMPLING + Z-BUFFER) ====================
    const spriteLayerCanvas = document.createElement("canvas");
    spriteLayerCanvas.width = VIEW_W;
    spriteLayerCanvas.height = VIEW_H;
    const spriteLayerCtx = spriteLayerCanvas.getContext("2d", { willReadFrequently: true });
    spriteLayerCtx.imageSmoothingEnabled = false;
    const spriteLayerImg = spriteLayerCtx.createImageData(VIEW_W, VIEW_H);
    const spriteLayerPixels = spriteLayerImg.data;

    function renderSpritesHighRes(level, player, dirX, dirY, planeX, planeY, invDet, horizonView, spritesToDraw, flashBoost, shakeX, shakeY) {
      spriteLayerPixels.fill(0);

      const spLight = [0, 0, 0];
      const list = [];
      for (let i = 0; i < spritesToDraw.length; i++) {
        const s = spritesToDraw[i];
        if (!s || !s.canvas) continue;
        const dx = s.x - player.x;
        const dy = s.y - player.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 260) continue;
        list.push({ sprite: s, distSq });
      }
      if (!list.length) return;
      list.sort((a, b) => b.distSq - a.distSq);

      const flashR = flashBoost * 55;
      const flashG = flashBoost * 34;
      const flashB = flashBoost * 14;
      const flashAdd = flashBoost * 0.25;
      const zbScale = RW / VIEW_W;

      for (let i = 0; i < list.length; i++) {
        const sp = list[i].sprite;
        const dx = sp.x - player.x;
        const dy = sp.y - player.y;

        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.15) continue;

        const spriteScale = sp.scale !== undefined ? sp.scale : 0.85;
        const screenX = Math.floor((VIEW_W * 0.5) * (1 + transformX / transformY));
        const spriteH = Math.abs(Math.floor((VIEW_H / transformY) * spriteScale));
        const spriteW = Math.floor(spriteH * (sp.aspect || 1.0));
        if (spriteH < 2 || spriteW < 2) continue;

        const zOffset = sp.z || 0;
        const groundY = horizonView + player.z * (VIEW_H / transformY);
        const drawEndY = Math.floor(groundY - zOffset * (VIEW_H / transformY));
        const drawStartY = drawEndY - spriteH;

        const drawStartX = Math.floor(screenX - spriteW * 0.5);
        const drawEndX = drawStartX + spriteW;

        if (drawEndX + shakeX < 0 || drawStartX + shakeX >= VIEW_W || drawEndY + shakeY < 0 || drawStartY + shakeY >= VIEW_H) continue;

        const imgW = sp.canvas.width;
        const imgH = sp.canvas.height;
        let imgData = sp.canvas._cachedData;
        if (!imgData) {
          imgData = sp.canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, imgW, imgH).data;
          sp.canvas._cachedData = imgData;
        }

        const startX = drawStartX < 0 ? 0 : drawStartX;
        const endX = drawEndX >= VIEW_W ? VIEW_W - 1 : drawEndX;
        const startY = drawStartY < 0 ? 0 : drawStartY;
        const endY = drawEndY >= VIEW_H ? VIEW_H - 1 : drawEndY;
        if (endX < startX || endY < startY) continue;

        sampleDynLight(sp.x, sp.y, spLight);
        const dr = spLight[0];
        const dg = spLight[1];
        const db = spLight[2];
        const drMul = dr * INV_255 * 0.72;
        const dgMul = dg * INV_255 * 0.72;
        const dbMul = db * INV_255 * 0.72;
        const drAdd = dr * 0.12;
        const dgAdd = dg * 0.12;
        const dbAdd = db * 0.12;

        let baseShade = sp.fullbright
          ? 1.12
          : Math.max(0.28, Math.min(1.0, 1.22 - transformY * 0.072)) + flashAdd;
        if (baseShade > 1.1) baseShade = 1.1;

        const isFlashWhite = sp.flashWhite;
        const isFullbright = sp.fullbright;
        const invSpriteW = imgW / spriteW;
        const invSpriteH = imgH / spriteH;
        const useSuperSample = spriteH < imgH * 0.78 && imgW >= 160 && imgH >= 160;

        for (let stripe = startX; stripe <= endX; stripe++) {
          const dstX = stripe + shakeX;
          if (dstX < 0 || dstX >= VIEW_W) continue;

          let zbIdx = (stripe * zbScale) | 0;
          if (zbIdx < 0) zbIdx = 0;
          else if (zbIdx >= RW) zbIdx = RW - 1;
          if (transformY >= zBuffer[zbIdx]) continue;

          let texX = ((stripe - drawStartX) * invSpriteW) | 0;
          if (texX < 0) texX = 0;
          else if (texX >= imgW) texX = imgW - 1;
          const texX1 = texX + 1 < imgW ? texX + 1 : texX;
          const texXBase = texX * 4;
          const texX1Base = texX1 * 4;

          for (let y = startY; y <= endY; y++) {
            const dstY = y + shakeY;
            if (dstY < 0 || dstY >= VIEW_H) continue;

            let texY = ((y - drawStartY) * invSpriteH) | 0;
            if (texY < 0) texY = 0;
            else if (texY >= imgH) texY = imgH - 1;

            let r0, g0, b0, alpha;
            if (useSuperSample) {
              const texY1 = texY + 1 < imgH ? texY + 1 : texY;
              const row0 = texY * imgW * 4;
              const row1 = texY1 * imgW * 4;
              const i00 = row0 + texXBase;
              const i10 = row0 + texX1Base;
              const i01 = row1 + texXBase;
              const i11 = row1 + texX1Base;
              const a00 = imgData[i00 + 3];
              const a10 = imgData[i10 + 3];
              const a01 = imgData[i01 + 3];
              const a11 = imgData[i11 + 3];
              const aSum = a00 + a10 + a01 + a11;
              if (aSum < 28) continue;
              const invASum = 1 / aSum;
              r0 = (imgData[i00] * a00 + imgData[i10] * a10 + imgData[i01] * a01 + imgData[i11] * a11) * invASum;
              g0 = (imgData[i00 + 1] * a00 + imgData[i10 + 1] * a10 + imgData[i01 + 1] * a01 + imgData[i11 + 1] * a11) * invASum;
              b0 = (imgData[i00 + 2] * a00 + imgData[i10 + 2] * a10 + imgData[i01 + 2] * a01 + imgData[i11 + 2] * a11) * invASum;
              alpha = aSum * 0.25;
            } else {
              const sIdx = (texY * imgW * 4) + texXBase;
              alpha = imgData[sIdx + 3];
              if (alpha < 20) continue;
              r0 = imgData[sIdx];
              g0 = imgData[sIdx + 1];
              b0 = imgData[sIdx + 2];
            }

            let r, g, b;
            if (isFlashWhite) {
              r = 255; g = 240; b = 240;
            } else if (isFullbright) {
              r = r0 * 1.08; g = g0 * 1.08; b = b0 * 1.08;
              if (r > 255) r = 255;
              if (g > 255) g = 255;
              if (b > 255) b = 255;
            } else {
              r = r0 * baseShade + r0 * drMul + drAdd + flashR;
              g = g0 * baseShade + g0 * dgMul + dgAdd + flashG;
              b = b0 * baseShade + b0 * dbMul + dbAdd + flashB;
              if (r > 255) r = 255;
              if (g > 255) g = 255;
              if (b > 255) b = 255;
            }

            const pIdx = (dstY * VIEW_W + dstX) << 2;
            const dstA = spriteLayerPixels[pIdx + 3];
            if (alpha >= 235 && dstA === 0) {
              spriteLayerPixels[pIdx] = r;
              spriteLayerPixels[pIdx + 1] = g;
              spriteLayerPixels[pIdx + 2] = b;
              spriteLayerPixels[pIdx + 3] = alpha;
            } else {
              const sa = alpha * INV_255;
              const da = dstA * INV_255;
              const outA = sa + da * (1 - sa);
              if (outA > 0.004) {
                const invOutA = 1 / outA;
                spriteLayerPixels[pIdx] = (r * sa + spriteLayerPixels[pIdx] * da * (1 - sa)) * invOutA;
                spriteLayerPixels[pIdx + 1] = (g * sa + spriteLayerPixels[pIdx + 1] * da * (1 - sa)) * invOutA;
                spriteLayerPixels[pIdx + 2] = (b * sa + spriteLayerPixels[pIdx + 2] * da * (1 - sa)) * invOutA;
                spriteLayerPixels[pIdx + 3] = outA * 255;
              }
            }
          }
        }
      }

      spriteLayerCtx.putImageData(spriteLayerImg, 0, 0);
      ctx.drawImage(spriteLayerCanvas, 0, 0);
    }

    // ==================== 3D-PARTIKEL ====================
    function renderParticles3D(player, dirX, dirY, planeX, planeY, invDet, horizon, particles) {
      if (!particles || !particles.length) return;

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const dx = pt.x - player.x;
        const dy = pt.y - player.y;
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.2 || transformY > 15) continue;

        const sx = Math.floor((RW * 0.5) * (1 + transformX / transformY));
        const groundY = horizon + player.z * (RH / transformY);
        const sy = Math.floor(groundY - (pt.z || 0) * (RH / transformY));
        const rad = Math.max(1, Math.min(4, Math.round(((pt.size || 1.2) * 1.45) / Math.sqrt(transformY))));

        if (sx < 0 || sx >= RW || sy < 0 || sy >= RH) continue;
        if (transformY >= zBuffer[sx]) continue;

        const rgb = pt._rgb || (pt._rgb = hexToRgb(pt.color));
        const lifeRatio = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 1)));
        const shade = Math.max(0.4, lifeRatio * (1.3 - transformY * 0.06));

        for (let py = sy - rad; py <= sy + rad; py++) {
          if (py < 0 || py >= RH) continue;
          for (let px = sx - rad; px <= sx + rad; px++) {
            if (px < 0 || px >= RW) continue;
            const dSq = (px - sx) * (px - sx) + (py - sy) * (py - sy);
            if (rad >= 2 && dSq > rad * rad + 1) continue;
            if (transformY >= zBuffer[px]) continue;
            const coreBoost = (rad >= 2 && dSq <= 1) ? 1.25 : 1.0;
            const idx = (py * RW + px) << 2;
            pixels[idx] = Math.min(255, rgb[0] * shade * coreBoost);
            pixels[idx + 1] = Math.min(255, rgb[1] * shade * coreBoost);
            pixels[idx + 2] = Math.min(255, rgb[2] * shade * coreBoost);
            pixels[idx + 3] = 255;
          }
        }
      }
    }

    function hexToRgb(hex) {
      if (!hex || hex[0] !== "#") return [255, 180, 60];
      if (hex.length === 4) {
        return [
          parseInt(hex[1] + hex[1], 16),
          parseInt(hex[2] + hex[2], 16),
          parseInt(hex[3] + hex[3], 16)
        ];
      }
      return [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16)
      ];
    }

    // ==================== 3D-FRAME RENDERN ====================
    function render3D(level, player, spritesToDraw, particles, dynamicLights) {
      let shakeX = 0, shakeY = 0;
      if (player.shake > 0) {
        shakeX = (Math.random() - 0.5) * player.shake * 12;
        shakeY = (Math.random() - 0.5) * player.shake * 10;
      }

      const flashBoost = player.muzzleFlash > 0 ? player.muzzleFlash * 2.5 : 0;
      const horizon = Math.max(16, Math.min(RH - 16, Math.floor(RH * 0.5 + player.pitch * (RH / VIEW_H) + player.bobY * (RH / VIEW_H))));

      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const planeX = -dirY * FOV_SCALE;
      const planeY = dirX * FOV_SCALE;
      const leftRayX = dirX - planeX;
      const leftRayY = dirY - planeY;
      const rightRayX = dirX + planeX;
      const rightRayY = dirY + planeY;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);

      // 1. Level-Cache & Sektor-Farben aktualisieren
      ensureLevelCache(level);
      updateMilutinTintGrid(level);

      // 2. 1D-DDA Wand-Raycasting (füllt zBuffer + wallTop/wallBot zum Überspringen verdeckter Pixel!)
      castWalls(level, player, dirX, dirY, planeX, planeY, horizon);

      // 3. Dynamic Lightmap (Statische Lichter aus Cache + bewegliche Blitze/Explosionen)
      buildDynamicLightGrid(level, player, dynamicLights);

      // 4. Boden & Decke (überdruckfrei!)
      renderFloorAndCeiling(level, player, dirX, dirY, leftRayX, leftRayY, rightRayX, rightRayY, horizon, flashBoost);

      // 5. Wände & Türen zeichnen
      drawWalls(level, player, dirX, dirY, planeX, planeY, horizon, flashBoost);

      // 6. Dynamische Bodenschatten (wandverdeckt, vor den Sprites)
      renderGroundShadows(level, player, dirX, dirY, planeX, planeY, invDet, horizon, spritesToDraw, dynamicLights);

      // 7. 3D-Partikel (im Raycaster-Puffer) & High-Res-Sprites (direkt auf 640x288 Haupt-Canvas!)
      renderParticles3D(player, dirX, dirY, planeX, planeY, invDet, horizon, particles);

      viewCtx.putImageData(frameImg, 0, 0);

      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, VIEW_W, CANVAS_H);
      const sxInt = Math.round(shakeX);
      const syInt = Math.round(shakeY);
      ctx.drawImage(viewCanvas, sxInt, syInt, VIEW_W, VIEW_H);

      const horizonView = Math.max(16, Math.min(VIEW_H - 16, Math.floor(VIEW_H * 0.5 + player.pitch + player.bobY)));
      renderSpritesHighRes(level, player, dirX, dirY, planeX, planeY, invDet, horizonView, spritesToDraw, flashBoost, sxInt, syInt);

      ctx.drawImage(vignetteCanvas, 0, 0);

      if (player.muzzleFlash > 0) {
        const mf = Math.min(1, player.muzzleFlash * 5.5);
        const grad = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.72, 16, VIEW_W * 0.5, VIEW_H * 0.72, VIEW_W * 0.55);
        grad.addColorStop(0, `rgba(255, 225, 140, ${Math.min(0.32, mf * 0.34)})`);
        grad.addColorStop(0.45, `rgba(255, 130, 25, ${Math.min(0.22, mf * 0.22)})`);
        grad.addColorStop(1, "rgba(255, 80, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      renderWeapon(player);

      if (player.hurtFlash > 0) {
        const grad = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.5, VIEW_H * 0.22, VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W * 0.58);
        grad.addColorStop(0, "rgba(180, 0, 0, 0)");
        grad.addColorStop(1, `rgba(225, 16, 22, ${Math.min(0.75, player.hurtFlash * 1.15)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      if (level.bossDefeatedFlash > 0) {
        const a = Math.min(0.45, level.bossDefeatedFlash * 0.5);
        const grad = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.5, 20, VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W * 0.62);
        grad.addColorStop(0, `rgba(255, 240, 180, ${a * 0.7})`);
        grad.addColorStop(0.5, `rgba(190, 95, 255, ${a * 0.65})`);
        grad.addColorStop(1, `rgba(60, 255, 165, ${a})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      if (!player.dead) {
        renderCrosshair(player);
      }
    }

    function renderWeapon(player) {
      const w = player.weapon;
      const bobX = player.walkBob > 0 ? Math.cos(player.bobPhase) * player.walkBob * 9 : 0;
      const bobY = player.walkBob > 0 ? Math.abs(Math.sin(player.bobPhase)) * player.walkBob * 7 : 0;
      const lowerOff = player.weaponSwitchAnim * 145;
      const recoilOff = player.weaponRecoil * 22;

      if (player.bootTimer > 0) {
        const progress = 1 - player.bootTimer / 0.28;
        const kickX = (progress < 0.45 ? progress / 0.45 : (1 - progress) / 0.55);
        const bw = 272;
        const bh = 272;
        const bx = Math.floor(VIEW_W * 0.5 - bw * 0.5 + kickX * 12);
        const by = Math.floor(VIEW_H - bh + 22 + (1 - kickX) * 155);
        ctx.drawImage(tex.weapons.boot, bx, by, bw, bh);
        return;
      }

      let spriteCanvas;
      if (w === 0) {
        spriteCanvas = player.muzzleFlash > 0 ? tex.weapons.pistol.fire : tex.weapons.pistol.idle;
      } else if (w === 1) {
        if (player.shotgunPump > 0) spriteCanvas = tex.weapons.shotgun.pump;
        else if (player.muzzleFlash > 0) spriteCanvas = tex.weapons.shotgun.fire;
        else spriteCanvas = tex.weapons.shotgun.idle;
      } else {
        spriteCanvas = player.muzzleFlash > 0 ? tex.weapons.rpg.fire : tex.weapons.rpg.idle;
      }

      const drawW = 256;
      const drawH = 256;
      const dx = Math.floor(VIEW_W * 0.5 - drawW * 0.5 + bobX);
      const dy = Math.floor(VIEW_H - drawH + 44 + bobY + lowerOff - recoilOff);
      ctx.drawImage(spriteCanvas, dx, dy, drawW, drawH);
    }

    function renderCrosshair(player) {
      const cx = VIEW_W * 0.5;
      const cy = VIEW_H * 0.5 + player.pitch + player.bobY;
      let col = "rgba(255, 224, 130, 0.92)";
      if (player.targetHint === "enemy") col = "#ff3b3b";
      else if (player.targetHint === "interact") col = "#4eff9b";

      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(cx - 9, cy - 1, 7, 3);
      ctx.fillRect(cx + 3, cy - 1, 7, 3);
      ctx.fillRect(cx - 1, cy - 9, 3, 7);
      ctx.fillRect(cx - 1, cy + 3, 3, 7);

      ctx.fillStyle = col;
      ctx.fillRect(cx - 8, cy, 5, 1);
      ctx.fillRect(cx + 4, cy, 5, 1);
      ctx.fillRect(cx, cy - 8, 1, 5);
      ctx.fillRect(cx, cy + 4, 1, 5);
      ctx.fillRect(cx, cy, 1, 1);

      if (player.hitMarkerTimer > 0) {
        ctx.strokeStyle = "#ff3333";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx - 3, cy - 3);
        ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx + 3, cy - 3);
        ctx.moveTo(cx - 9, cy + 9); ctx.lineTo(cx - 3, cy + 3);
        ctx.moveTo(cx + 9, cy + 9); ctx.lineTo(cx + 3, cy + 3);
        ctx.stroke();
      }
    }

    function getActiveOverlord(state) {
      if (!state || !state.enemies) return null;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.type === "overlord" && !e.dead && (e.awakened || e.dying)) return e;
      }
      return null;
    }

    function renderBossHUD(state) {
      const ov = getActiveOverlord(state);
      if (!ov) return;

      const w = 316;
      const h = 28;
      const x = Math.floor((VIEW_W - w) * 0.5);
      const y = 4;
      const tNow = state.level ? state.level.time : 0;

      let borderCol = "#cc66ff";
      let barCol = "#c43cff";
      let titleCol = "#f0d8ff";
      let statusText = t("boss_phase1");
      let statusCol = "#d8a6ff";

      if (ov.dying) {
        const blink = Math.sin(tNow * 22) > 0;
        borderCol = blink ? "#ffee66" : "#ff5522";
        barCol = "#ff9922";
        titleCol = "#ffeeaa";
        statusText = t("boss_core_collapse_bang");
        statusCol = "#ffee66";
      } else if (ov.shieldTimer > 0) {
        const pulse = 0.78 + 0.22 * Math.sin(tNow * 12);
        borderCol = "#00f0ff";
        barCol = `rgba(0, 235, 255, ${pulse})`;
        titleCol = "#ccffff";
        statusText = t("boss_shield_active");
        statusCol = "#55f8ff";
      } else if (ov.phase === 3) {
        const blink = Math.sin(tNow * 10) > 0 ? "#ff4411" : "#ff9922";
        borderCol = blink;
        barCol = blink;
        titleCol = "#ffddaa";
        statusText = t("boss_core_collapse");
        statusCol = "#ff7755";
      } else if (ov.phase === 2) {
        borderCol = "#dd44ff";
        barCol = "#e038ff";
        titleCol = "#ffddff";
        statusText = t("boss_phase2_rage");
        statusCol = "#ff88ee";
      }

      ctx.save();
      ctx.fillStyle = "rgba(12, 6, 20, 0.90)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

      ctx.font = "bold 10px 'Courier New', monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = titleCol;
      ctx.fillText(t("boss_overlord_title"), x + 8, y + 12);

      const hpStr = `${Math.ceil(ov.hp)}/${ov.maxHp}`;
      const hpW = ctx.measureText(hpStr).width;
      ctx.textAlign = "right";
      ctx.fillStyle = "#e8d8ff";
      ctx.fillText(hpStr, x + w - 8, y + 12);

      ctx.fillStyle = statusCol;
      ctx.fillText(statusText, x + w - 16 - hpW, y + 12);

      // Breite HP-Leiste mit Phasen-Markierungen bei 60% und 30%
      const barX = x + 7;
      const barY = y + 16;
      const barW = w - 14;
      const barH = 8;
      ctx.fillStyle = "#1a0c24";
      ctx.fillRect(barX, barY, barW, barH);

      const ratio = Math.max(0, Math.min(1, ov.hp / ov.maxHp));
      ctx.fillStyle = barCol;
      ctx.fillRect(barX, barY, Math.floor(barW * ratio), barH);

      // Oberer Glanzstreifen im Balken
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(barX, barY, Math.floor(barW * ratio), 2);

      // Phasen-Trenner bei 60% und 30%
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(barX + Math.floor(barW * 0.6), barY, 1, barH);
      ctx.fillRect(barX + Math.floor(barW * 0.3), barY, 1, barH);

      ctx.strokeStyle = "#4a2a66";
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, barY, barW, barH);
      ctx.restore();
    }

    function renderEnemyHealthBars(state) {
      const p = state.player;
      const hasOverlordHud = !!getActiveOverlord(state);
      const dirX = Math.cos(p.dir);
      const dirY = Math.sin(p.dir);
      const planeX = -dirY * FOV_SCALE;
      const planeY = dirX * FOV_SCALE;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);
      const horizonRH = RH * 0.5 + p.pitch * (RH / VIEW_H) + p.bobY * (RH / VIEW_H);
      const scaleY = VIEW_H / RH;

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead || e.dying || e._visibleToPlayer === false) continue;
        const showBar = (e.hitBarTimer > 0) || (p.targetEnemy === e);
        if (!showBar) continue;

        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.35 || transformY > 11.5) continue;

        const screenX = Math.floor((VIEW_W * 0.5) * (1 + transformX / transformY));
        if (screenX < 24 || screenX > VIEW_W - 24) continue;

        const spriteHRH = (RH / transformY) * e.scale;
        const spriteHView = spriteHRH * scaleY;
        const barW = Math.max(28, Math.min(84, Math.floor(spriteHView * 0.55)));
        const groundYView = (horizonRH + p.z * (RH / transformY)) * scaleY;
        const drawEndY = Math.floor(groundYView - (e.z || 0) * (RH / transformY) * scaleY);
        const drawStartY = Math.floor(drawEndY - spriteHView);
        const msgMin = hasOverlordHud
          ? 34 + Math.min(3, (state.messages || []).length) * 15
          : state.messages && state.messages.length > 0
            ? (14 + Math.min(3, state.messages.length) * 17)
            : ((e.type === "boss" || e.type === "overlord") ? 34 : 22);
        const minTopY = Math.max(e.type === "overlord" && hasOverlordHud ? 36 : 22, msgMin);
        const barLift = e.type === "overlord" ? 34 : 10;
        const by = Math.max(minTopY, drawStartY - barLift);

        const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        let label = e.type === "boss"
          ? (e.enraged ? t("enemy_octabrain_rage") : t("enemy_octabrain"))
          : e.type === "overlord"
            ? (e.shieldTimer > 0 ? t("enemy_overlord_shield") : e.phase === 3 ? t("enemy_overlord_collapse") : t("enemy_overlord"))
            : e.type === "pigcop" ? t("enemy_pigcop") : t("enemy_trooper");

        const isBossType = e.type === "boss" || e.type === "overlord";
        ctx.font = "bold 10px 'Courier New', monospace";
        ctx.textAlign = "center";
        const lw = ctx.measureText(label).width + 6;
        const boxW = Math.max(barW, lw);
        const maxRightX = state.showMap ? VIEW_W - 174 : VIEW_W - 8;
        const boxX = Math.max(6, Math.min(maxRightX - boxW, Math.floor(screenX - boxW * 0.5)));
        const barCenterX = boxX + boxW * 0.5;

        const borderC = e.type === "overlord" && e.shieldTimer > 0 ? "#00f0ff" : e.enraged ? "#ff33aa" : "#3a2226";
        const fillC = e.type === "overlord" && e.shieldTimer > 0
          ? "#00e5ff"
          : e.enraged
            ? (e.type === "overlord" && e.phase === 3 ? "#ff5522" : "#ff22aa")
            : ratio > 0.5 ? "#ff3b30" : ratio > 0.25 ? "#ff9900" : "#ff1111";

        ctx.fillStyle = "rgba(10, 8, 12, 0.88)";
        ctx.fillRect(boxX - 2, by - 1, boxW + 4, 7);
        ctx.strokeStyle = borderC;
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX - 2, by - 1, boxW + 4, 7);
        ctx.fillStyle = fillC;
        ctx.fillRect(boxX, by + 1, Math.floor(boxW * ratio), 3);

        ctx.fillStyle = "rgba(10, 8, 12, 0.82)";
        ctx.fillRect(Math.floor(barCenterX - lw * 0.5), by - 14, lw, 11);
        ctx.fillStyle = e.type === "overlord" && e.shieldTimer > 0 ? "#aefaff" : e.enraged ? "#ffbbdd" : "#ffe8d6";
        ctx.fillText(label, barCenterX, by - 5);
      }
    }

    function renderHUD(state) {
      const p = state.player;
      const y0 = VIEW_H;

      ctx.fillStyle = "#252022";
      ctx.fillRect(0, y0, VIEW_W, HUD_H);
      ctx.fillStyle = "#63574a";
      ctx.fillRect(0, y0, VIEW_W, 4);
      ctx.fillStyle = "#0e0c0e";
      ctx.fillRect(0, y0 + 4, VIEW_W, 3);

      ctx.fillStyle = "#151214";
      ctx.fillRect(10, y0 + 10, 180, 54);
      ctx.strokeStyle = "#7a6a57";
      ctx.lineWidth = 2;
      ctx.strokeRect(10, y0 + 10, 180, 54);

      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.fillStyle = "#e0d5c2";
      ctx.textAlign = "left";
      ctx.fillText(t("hud_health"), 18, y0 + 25);
      ctx.fillText(t("hud_armor"), 104, y0 + 25);

      const hp = Math.max(0, Math.ceil(p.hp));
      ctx.font = "bold 29px 'Courier New', monospace";
      ctx.fillStyle = hp > 50 ? "#ff3b30" : hp > 25 ? "#ffaa00" : "#ff1111";
      ctx.fillText(String(hp).padStart(3, "0"), 18, y0 + 55);

      const ar = Math.max(0, Math.ceil(p.armor));
      ctx.fillStyle = "#4eff88";
      ctx.fillText(String(ar).padStart(3, "0"), 104, y0 + 55);

      const faceBoxX = VIEW_W * 0.5 - 37;
      ctx.fillStyle = "#0f0d0e";
      ctx.fillRect(faceBoxX - 2, y0 + 3, 78, 66);
      ctx.strokeStyle = "#e69320";
      ctx.lineWidth = 2;
      ctx.strokeRect(faceBoxX - 1, y0 + 4, 76, 64);

      const faceCanvas = pickMilutinFace(p);
      ctx.drawImage(faceCanvas, faceBoxX + 3, y0 + 12, 70, 56);
      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#ffbe33";
      ctx.textAlign = "center";
      ctx.fillText(t("hud_milutin"), VIEW_W * 0.5, y0 + 11);

      const rx = VIEW_W * 0.5 + 46;
      ctx.fillStyle = "#151214";
      ctx.fillRect(rx, y0 + 10, VIEW_W - rx - 10, 54);
      ctx.strokeStyle = "#7a6a57";
      ctx.strokeRect(rx, y0 + 10, VIEW_W - rx - 10, 54);

      const wNames = (window.MilutinI18n && typeof window.MilutinI18n.getWeaponNames === "function")
        ? window.MilutinI18n.getWeaponNames()
        : [t("hud_weapon_pistol"), t("hud_weapon_shotgun"), t("hud_weapon_rpg")];
      const wAmmo = [null, p.ammoShells, p.ammoRockets];

      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.fillStyle = "#ffb000";
      ctx.textAlign = "left";
      ctx.fillText(wNames[p.weapon], rx + 10, y0 + 25);

      ctx.font = "bold 29px 'Courier New', monospace";
      if (p.weapon === 0) {
        ctx.fillStyle = "#ffd866";
        ctx.fillText(t("hud_inf"), rx + 10, y0 + 55);
      } else {
        const val = wAmmo[p.weapon];
        ctx.fillStyle = val > 0 ? "#ffd866" : "#ff3b3b";
        ctx.fillText(String(val).padStart(3, "0"), rx + 10, y0 + 55);
      }

      ctx.font = "bold 11px 'Courier New', monospace";
      const wsY = y0 + 53;
      for (let i = 0; i < 3; i++) {
        const wx = rx + 76 + i * 23;
        const owned = p.weaponsOwned[i];
        const selected = p.weapon === i;
        ctx.fillStyle = selected ? "#e08e14" : owned ? "#3c352e" : "#1c191c";
        ctx.fillRect(wx, wsY - 14, 20, 17);
        ctx.strokeStyle = selected ? "#ffe8a8" : "#59504a";
        ctx.lineWidth = 1;
        ctx.strokeRect(wx, wsY - 14, 20, 17);
        ctx.fillStyle = selected ? "#120800" : owned ? "#f0e6d2" : "#5c5550";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), wx + 10, wsY);
      }

      // Zwei Keycard-Slots: BLAU & ROT
      const ky = y0 + 16;
      const bkX = VIEW_W - 70;
      const rkX = VIEW_W - 38;

      ctx.fillStyle = "#0f141c";
      ctx.fillRect(bkX, ky, 26, 20);
      if (p.hasBlueKey) {
        ctx.drawImage(tex.sprites.blue_keycard, bkX + 1, ky - 3, 24, 26);
        ctx.strokeStyle = "#00d4ff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bkX, ky, 26, 20);
      } else {
        ctx.strokeStyle = "#33455c";
        ctx.lineWidth = 1;
        ctx.strokeRect(bkX, ky, 26, 20);
        ctx.font = "bold 8px 'Courier New', monospace";
        ctx.fillStyle = "#4a5a70";
        ctx.textAlign = "center";
        ctx.fillText(t("hud_blue_key_empty"), bkX + 13, ky + 13);
      }

      ctx.fillStyle = "#1a0d10";
      ctx.fillRect(rkX, ky, 26, 20);
      if (p.hasRedKey) {
        ctx.drawImage(tex.sprites.red_keycard, rkX + 1, ky - 3, 24, 26);
        ctx.strokeStyle = "#ff3344";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rkX, ky, 26, 20);
      } else {
        ctx.strokeStyle = "#593038";
        ctx.lineWidth = 1;
        ctx.strokeRect(rkX, ky, 26, 20);
        ctx.font = "bold 8px 'Courier New', monospace";
        ctx.fillStyle = "#704048";
        ctx.textAlign = "center";
        ctx.fillText(t("hud_red_key_empty"), rkX + 13, ky + 13);
      }

      const lvlCode = state.level.code || "E1L1";
      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#c4b9a6";
      ctx.textAlign = "right";
      ctx.fillText(t("hud_kills", { code: lvlCode, kills: state.level.stats.kills, total: state.level.stats.totalKills }), VIEW_W - 10, y0 + 54);
    }

    function pickMilutinFace(p) {
      if (p.dead) return tex.faces.dead;
      if (p.grinTimer > 0) return tex.faces.grin;
      if (p.hurtFaceTimer > 0) return p.hp <= 25 ? tex.faces.low_hp : tex.faces.hurt;
      if (p.fireFaceTimer > 0) return tex.faces.fire;
      if (p.lookTimer > 0) return p.lookDir < 0 ? tex.faces.left : tex.faces.right;
      if (p.hp <= 25) return tex.faces.low_hp;
      return tex.faces.center;
    }

    function renderOverlays(state) {
      const p = state.player;
      const hasOverlordHud = !!getActiveOverlord(state);
      const msgStartY = hasOverlordHud ? 34 : 8;

      ctx.textAlign = "left";
      const maxMsgRight = state.showMap ? (VIEW_W - 168) : (VIEW_W - 8);
      const maxMsgW = Math.max(120, maxMsgRight - 8);
      const maxMsgs = Math.min(3, state.messages.length);
      for (let i = 0; i < maxMsgs; i++) {
        const msg = state.messages[i];
        const alpha = Math.min(1, msg.timer);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "bold 12px 'Courier New', monospace";
        let txtW = ctx.measureText(msg.text).width;
        if (txtW + 10 > maxMsgW) {
          ctx.font = "bold 10px 'Courier New', monospace";
          txtW = ctx.measureText(msg.text).width;
          if (txtW + 10 > maxMsgW) {
            ctx.font = "bold 9px 'Courier New', monospace";
            txtW = ctx.measureText(msg.text).width;
          }
        }
        const boxW = Math.min(maxMsgW, txtW + 10);
        ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
        ctx.fillRect(8, msgStartY + i * 17, boxW, 16);
        ctx.fillStyle = msg.color || "#f2e6c9";
        ctx.fillText(msg.text, 13, msgStartY + 12 + i * 17);
        ctx.restore();
      }

      let promptTopY = VIEW_H - 32;
      if (state.promptText && !p.dead) {
        ctx.font = "bold 13px 'Courier New', monospace";
        ctx.textAlign = "center";
        const tw = ctx.measureText(state.promptText).width + 20;
        ctx.fillStyle = "rgba(10, 12, 18, 0.88)";
        ctx.fillRect(VIEW_W * 0.5 - tw * 0.5, promptTopY, tw, 22);
        ctx.strokeStyle = "#5ef2ff";
        ctx.lineWidth = 1;
        ctx.strokeRect(VIEW_W * 0.5 - tw * 0.5, promptTopY, tw, 22);
        ctx.fillStyle = "#9ef7ff";
        ctx.fillText(state.promptText, VIEW_W * 0.5, promptTopY + 15);
      } else {
        promptTopY = VIEW_H - 8;
      }

      if (state.milutinLineTimer > 0 && state.milutinLine) {
        const alpha = Math.min(1, state.milutinLineTimer * 2);
        const by = Math.max(36, promptTopY - 32);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "bold 14px 'Courier New', monospace";
        ctx.textAlign = "center";
        const text = `"${state.milutinLine}"`;
        const tw = ctx.measureText(text).width + 28;
        ctx.fillStyle = "rgba(20, 10, 4, 0.88)";
        ctx.fillRect(VIEW_W * 0.5 - tw * 0.5, by, tw, 23);
        ctx.strokeStyle = "#ffb000";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(VIEW_W * 0.5 - tw * 0.5, by, tw, 23);
        ctx.fillStyle = "#ffdd77";
        ctx.fillText(text, VIEW_W * 0.5, by + 16);
        ctx.restore();
      }

      if (state.showMap) {
        renderAutomap(state);
      }
    }

    function renderAutomap(state) {
      const level = state.level;
      const isLarge = level.mapW > 28 || level.mapH > 28;
      const cellSize = isLarge ? 4 : 6;
      const pad = isLarge ? 6 : 8;
      const mw = level.mapW * cellSize + pad * 2;
      const mh = level.mapH * cellSize + pad * 2;
      const ox = VIEW_W - mw - 8;
      const oy = 8;

      ctx.save();
      ctx.fillStyle = "rgba(10, 10, 16, 0.88)";
      ctx.fillRect(ox, oy, mw, mh);
      ctx.strokeStyle = "#d98218";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox, oy, mw, mh);

      const x0 = ox + pad;
      const y0 = oy + pad;

      for (let y = 0; y < level.mapH; y++) {
        for (let x = 0; x < level.mapW; x++) {
          const c = level.grid[y][x];
          if (c === 0) {
            ctx.fillStyle = "#24222e";
          } else if (c === 8) {
            ctx.fillStyle = "#ffb000";
          } else if (c === 9) {
            ctx.fillStyle = "#00b8ff";
          } else if (c === 16) {
            ctx.fillStyle = "#ff3344";
          } else if (c === 5) {
            ctx.fillStyle = "#33ff77";
          } else if (c === 15) {
            ctx.fillStyle = "#1f6e4a";
          } else if (c === 10) {
            const d = doorGrid[y * level.mapW + x];
            ctx.fillStyle = d && d.open > 0.1 ? "#ff44ff" : "#4b4652";
          } else {
            ctx.fillStyle = "#595262";
          }
          ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
        }
      }

      const dotR = isLarge ? 1.3 : 2;
      for (let i = 0; i < state.pickups.length; i++) {
        const pk = state.pickups[i];
        if (pk.taken) continue;
        if (pk.type === "blue_keycard") {
          ctx.fillStyle = "#00e5ff";
          ctx.fillRect(x0 + pk.x * cellSize - dotR, y0 + pk.y * cellSize - dotR, dotR * 2, dotR * 2);
        } else if (pk.type === "red_keycard") {
          ctx.fillStyle = "#ff3344";
          ctx.fillRect(x0 + pk.x * cellSize - dotR, y0 + pk.y * cellSize - dotR, dotR * 2, dotR * 2);
        }
      }

      const exR = isLarge ? 1.8 : 2.5;
      for (let i = 0; i < state.objects.length; i++) {
        const ob = state.objects[i];
        if (ob.type === "exit_terminal") {
          ctx.fillStyle = "#44ff88";
          ctx.fillRect(x0 + ob.x * cellSize - exR, y0 + ob.y * cellSize - exR, exR * 2, exR * 2);
        }
      }

      const enR = isLarge ? 1.1 : 1.5;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        if (e.type === "overlord") {
          const or = enR * 1.65;
          ctx.fillStyle = (Math.floor((level.time || 0) * 8) % 2 === 0) ? "#ff44ff" : "#ffbb33";
          ctx.fillRect(x0 + e.x * cellSize - or, y0 + e.y * cellSize - or, or * 2, or * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(x0 + e.x * cellSize - 1, y0 + e.y * cellSize - 1, 2, 2);
        } else {
          ctx.fillStyle = e.type === "boss" ? "#ff00aa" : "#ff3333";
          ctx.fillRect(x0 + e.x * cellSize - enR, y0 + e.y * cellSize - enR, enR * 2, enR * 2);
        }
      }

      const px = x0 + state.player.x * cellSize;
      const py = y0 + state.player.y * cellSize;
      const dir = state.player.dir;
      const arrowLen = isLarge ? 4 : 5;
      ctx.fillStyle = "#ffee55";
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(dir) * arrowLen, py + Math.sin(dir) * arrowLen);
      ctx.lineTo(px + Math.cos(dir + 2.5) * (arrowLen * 0.8), py + Math.sin(dir + 2.5) * (arrowLen * 0.8));
      ctx.lineTo(px + Math.cos(dir - 2.5) * (arrowLen * 0.8), py + Math.sin(dir - 2.5) * (arrowLen * 0.8));
      ctx.closePath();
      ctx.fill();

      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#ffb000";
      ctx.textAlign = "left";
      ctx.fillText(t("automap_label", { code: level.code || "" }), ox + 6, oy + mh - 3);
      ctx.restore();
    }

    function render(state) {
      render3D(state.level, state.player, state.renderSprites, state.renderParticles, state.dynamicLights);
      if (!state.previewMode) {
        renderEnemyHealthBars(state);
      }
      renderHUD(state);
      if (!state.previewMode) {
        renderBossHUD(state);
        renderOverlays(state);
      }
    }

    return {
      render,
      recordFrameTime,
      setResMode,
      cycleResMode,
      getResInfo,
      invalidateLevelCache,
      set onAutoResChange(fn) { onAutoResChange = fn; },
      VIEW_W,
      VIEW_H,
      HUD_H,
      CANVAS_H
    };
  }

  return { createRenderer, VIEW_W, VIEW_H, HUD_H, CANVAS_H, RES_PRESETS };
})();
