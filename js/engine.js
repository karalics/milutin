// 2.5D Raycasting-Engine (Build-Engine / Duke Nukem 3D Stil)
window.DukeEngine = (function () {
  const VIEW_W = 640;
  const VIEW_H = 288;
  const HUD_H = 72;
  const CANVAS_H = VIEW_H + HUD_H; // 360

  // Interne Retro-Auflösung für rasend schnellen 320x200-VGA-Look (2x skaliert)
  const RW = 320;
  const RH = 144;

  function createRenderer(canvas, tex) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Offscreen-Canvas für 3D-Rendering
    const viewCanvas = document.createElement("canvas");
    viewCanvas.width = RW;
    viewCanvas.height = RH;
    const viewCtx = viewCanvas.getContext("2d");
    viewCtx.imageSmoothingEnabled = false;
    const frameImg = viewCtx.createImageData(RW, RH);
    const pixels = frameImg.data;

    const zBuffer = new Float32Array(RW);

    // Vorberechnete Helligkeits-Stufen für schnelles Distance Shading
    const SHADE_LEVELS = 16;

    function getWallBuffer(tileId, doors, cellX, cellY) {
      if (tileId === 8) return tex.walls.door_normal;
      if (tileId === 9) return tex.walls.door_blue;
      if (tileId === 10) return tex.walls.door_secret;
      return tex.walls[tileId] || tex.walls[1];
    }

    function findDoorAt(doors, x, y) {
      for (let i = 0; i < doors.length; i++) {
        if (doors[i].x === x && doors[i].y === y) return doors[i];
      }
      return null;
    }

    // ==================== BODEN- & DECKEN-RENDERING ====================
    function renderFloorAndCeiling(level, player, horizon, flashBoost) {
      const posX = player.x;
      const posY = player.y;
      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;

      const leftRayX = dirX - planeX;
      const leftRayY = dirY - planeY;
      const rightRayX = dirX + planeX;
      const rightRayY = dirY + planeY;

      const posZ = 0.5 * RH + (player.z - 0.5) * RH;
      const mapW = level.mapW;
      const mapH = level.mapH;
      const floorMap = level.floorMap;
      const ceilMap = level.ceilMap;
      const lightMap = level.lightMap;

      for (let y = 0; y < RH; y++) {
        const isFloor = y >= horizon;
        const p = isFloor ? (y - horizon) : (horizon - y);
        const pClamped = Math.max(1, p);
        const rowDist = posZ / pClamped;
        const clampedDist = Math.min(rowDist, 22.0);

        // Distanz-Shading + leichtes Flash-Licht (Mündungsfeuer / Alarm)
        let shade = Math.max(0.18, Math.min(1.0, 1.35 - clampedDist * 0.095));
        shade = Math.min(1.0, shade + flashBoost * 0.45);

        const floorStepX = (clampedDist * (rightRayX - leftRayX)) / RW;
        const floorStepY = (clampedDist * (rightRayY - leftRayY)) / RW;
        let floorX = posX + clampedDist * leftRayX;
        let floorY = posY + clampedDist * leftRayY;

        const rowOffset = y * RW * 4;

        for (let x = 0; x < RW; x++) {
          const cellX = Math.floor(floorX);
          const cellY = Math.floor(floorY);

          let r, g, b;
          if (cellX < 0 || cellX >= mapW || cellY < 0 || cellY >= mapH) {
            r = 12; g = 11; b = 16;
          } else {
            const localLight = (level.alarmActive && cellX >= 12) ? 1.12 : lightMap[cellY][cellX];
            const texBuf = isFloor
              ? (tex.floors[floorMap[cellY][cellX]] || tex.floors[0])
              : (tex.floors[ceilMap[cellY][cellX] === 1 ? "ceil1" : "ceil0"]);

            const tx = ((floorX - cellX) * 64) & 63;
            const ty = ((floorY - cellY) * 64) & 63;
            const tIdx = (ty * 64 + tx) * 4;
            const td = texBuf.data;

            const f = shade * localLight;
            r = Math.min(255, td[tIdx] * f);
            g = Math.min(255, td[tIdx + 1] * f);
            b = Math.min(255, td[tIdx + 2] * f);

            // Alarm-Rotblinken im Security-Sektor wenn noch nicht deaktiviert
            if (level.alarmActive && cellX >= 12 && !isFloor) {
              r = Math.min(255, r + 26 * (0.5 + 0.5 * Math.sin(level.time * 6)));
            }
          }

          const pIdx = rowOffset + x * 4;
          pixels[pIdx] = r;
          pixels[pIdx + 1] = g;
          pixels[pIdx + 2] = b;
          pixels[pIdx + 3] = 255;

          floorX += floorStepX;
          floorY += floorStepY;
        }
      }
    }

    // ==================== WAND- & TÜREN-RAYCASTER ====================
    function renderWalls(level, player, horizon, flashBoost) {
      const posX = player.x;
      const posY = player.y;
      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;

      const mapW = level.mapW;
      const mapH = level.mapH;
      const grid = level.grid;
      const doors = level.doors;
      const lightMap = level.lightMap;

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
        let hitDoor = null;

        for (let depth = 0; depth < 40; depth++) {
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
            // Prüfen, ob Tür (seitlich öffnend wie Duke 3D!)
            if (cell === 8 || cell === 9 || cell === 10) {
              const door = findDoorAt(doors, mapX, mapY);
              if (door && door.open >= 0.99) {
                continue; // Komplett offen -> Strahl geht ungehindert durch
              }
              let dDist = side === 0
                ? (mapX - posX + (1 - stepX) / 2) / (rayDirX || 1e-9)
                : (mapY - posY + (1 - stepY) / 2) / (rayDirY || 1e-9);
              let wallX = side === 0 ? (posY + dDist * rayDirY) : (posX + dDist * rayDirX);
              wallX -= Math.floor(wallX);

              const openAmt = door ? door.open : 0;
              // Seitlich öffnende Tür: Tür gleitet von links nach rechts weg (X-Achse der Textur)
              if (wallX < openAmt) {
                continue; // Strahl geht durch die offene Lücke!
              }
              // Strahl trifft das verbleibende Türblatt
              const shiftedX = wallX - openAmt;
              perpWallDist = Math.max(0.08, dDist);
              texX = Math.floor(Math.min(0.999, Math.max(0, shiftedX)) * 64);
              tileId = cell;
              hitDoor = door;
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
              texX = Math.floor(wallX * 64);
              if ((side === 0 && rayDirX < 0) || (side === 1 && rayDirY > 0)) {
                texX = 63 - texX;
              }
              break;
            }
          }
        }

        if (!hit) {
          zBuffer[x] = 999;
          continue;
        }

        zBuffer[x] = perpWallDist;

        const lineHeight = Math.abs(Math.floor(RH / perpWallDist));
        // Vertikale Verschiebung durch Springen/Ducken (player.z) & Umsehen (horizon)
        const eyeShift = (player.z - 0.5) * (RH / perpWallDist);
        let drawStart = Math.floor(horizon - lineHeight * (1.0 - player.z));
        let drawEnd = Math.floor(horizon + lineHeight * player.z);

        const origStart = drawStart;
        const texStep = 64 / Math.max(1, lineHeight);
        const texBuf = getWallBuffer(tileId, doors, mapX, mapY);
        const td = texBuf.data;

        // Distance Shading + X/Y-Seiten-Kontrast (wie klassisches Duke3D)
        let shade = Math.max(0.2, Math.min(1.0, 1.32 - perpWallDist * 0.085));
        if (side === 1) shade *= 0.78; // Nord/Süd-Wände etwas dunkler -> plastischer 3D-Effekt
        const cellLight = (mapX >= 0 && mapX < mapW && mapY >= 0 && mapY < mapH) ? lightMap[mapY][mapX] : 1.0;
        shade = Math.min(1.05, shade * cellLight + flashBoost * 0.42);

        if (drawStart < 0) drawStart = 0;
        if (drawEnd >= RH) drawEnd = RH - 1;

        let texPos = (drawStart - origStart) * texStep;

        for (let y = drawStart; y <= drawEnd; y++) {
          let ty = Math.floor(texPos) & 63;
          texPos += texStep;
          const tIdx = (ty * 64 + texX) * 4;
          const pIdx = (y * RW + x) * 4;

          pixels[pIdx] = Math.min(255, td[tIdx] * shade + flashBoost * 68);
          pixels[pIdx + 1] = Math.min(255, td[tIdx + 1] * shade + flashBoost * 46);
          pixels[pIdx + 2] = Math.min(255, td[tIdx + 2] * shade + flashBoost * 22);
          pixels[pIdx + 3] = 255;
        }

        // Schatten über und unter der Wand (Decke / Boden bereits gefüllt)
        void eyeShift;
        void hitDoor;
      }
    }

    // ==================== SPRITES RENDEREN (Z-BUFFER-OPTIMIERT) ====================
    function renderSprites(level, player, horizon, spritesToDraw, flashBoost) {
      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);

      // Entfernung berechnen & nach Tiefe sortieren (fern nach nah)
      const list = [];
      for (let i = 0; i < spritesToDraw.length; i++) {
        const s = spritesToDraw[i];
        if (!s || !s.canvas) continue;
        const dx = s.x - player.x;
        const dy = s.y - player.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 260) continue; // zu weit weg
        list.push({ sprite: s, distSq });
      }
      list.sort((a, b) => b.distSq - a.distSq);

      for (let i = 0; i < list.length; i++) {
        const sp = list[i].sprite;
        const dx = sp.x - player.x;
        const dy = sp.y - player.y;

        // Transformation in Kamera-Koordinaten
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);

        if (transformY <= 0.15) continue; // Hinter Kamera

        const spriteScale = sp.scale !== undefined ? sp.scale : 0.85;
        const screenX = Math.floor((RW / 2) * (1 + transformX / transformY));
        const spriteH = Math.abs(Math.floor((RH / transformY) * spriteScale));
        const spriteW = Math.floor(spriteH * (sp.aspect || 1.0));
        if (spriteH < 2 || spriteW < 2) continue;

        // Vertikale Position (sp.z = Höhe über Boden, 0 = am Boden)
        const zOffset = sp.z || 0;
        const groundY = horizon + player.z * (RH / transformY);
        const drawEndY = Math.floor(groundY - zOffset * (RH / transformY));
        const drawStartY = drawEndY - spriteH;

        const drawStartX = Math.floor(screenX - spriteW / 2);
        const drawEndX = drawStartX + spriteW;

        if (drawEndX < 0 || drawStartX >= RW || drawEndY < 0 || drawStartY >= RH) continue;

        const imgW = sp.canvas.width;
        const imgH = sp.canvas.height;
        let imgData = sp.canvas._cachedData;
        if (!imgData) {
          imgData = sp.canvas.getContext("2d").getImageData(0, 0, imgW, imgH).data;
          sp.canvas._cachedData = imgData;
        }

        let shade = Math.max(0.24, Math.min(1.05, 1.28 - transformY * 0.08));
        if (!sp.fullbright) {
          shade = Math.min(1.05, shade + flashBoost * 0.35);
        } else {
          shade = 1.05;
        }

        const isFlashWhite = sp.flashWhite;
        const startX = Math.max(0, drawStartX);
        const endX = Math.min(RW - 1, drawEndX);
        const startY = Math.max(0, drawStartY);
        const endY = Math.min(RH - 1, drawEndY);

        for (let stripe = startX; stripe <= endX; stripe++) {
          if (transformY >= zBuffer[stripe]) continue; // Hinter Wand/Tür

          const texX = Math.floor(((stripe - drawStartX) * imgW) / spriteW);
          if (texX < 0 || texX >= imgW) continue;

          for (let y = startY; y <= endY; y++) {
            const texY = Math.floor(((y - drawStartY) * imgH) / spriteH);
            if (texY < 0 || texY >= imgH) continue;

            const sIdx = (texY * imgW + texX) * 4;
            const alpha = imgData[sIdx + 3];
            if (alpha < 40) continue;

            const pIdx = (y * RW + stripe) * 4;
            if (isFlashWhite) {
              pixels[pIdx] = 255;
              pixels[pIdx + 1] = 240;
              pixels[pIdx + 2] = 240;
            } else {
              pixels[pIdx] = Math.min(255, imgData[sIdx] * shade);
              pixels[pIdx + 1] = Math.min(255, imgData[sIdx + 1] * shade);
              pixels[pIdx + 2] = Math.min(255, imgData[sIdx + 2] * shade);
            }
            pixels[pIdx + 3] = 255;
          }
        }
      }
    }

    // ==================== 3D-FRAME RENDERN ====================
    function render3D(level, player, spritesToDraw) {
      // Leichtes Screen-Shake bei Explosionen
      let shakeX = 0, shakeY = 0;
      if (player.shake > 0) {
        shakeX = (Math.random() - 0.5) * player.shake * 10;
        shakeY = (Math.random() - 0.5) * player.shake * 10;
      }

      const flashBoost = player.muzzleFlash > 0 ? player.muzzleFlash * 2.2 : 0;
      const horizon = Math.max(12, Math.min(RH - 12, Math.floor(RH / 2 + player.pitch + player.bobY)));

      renderFloorAndCeiling(level, player, horizon, flashBoost);
      renderWalls(level, player, horizon, flashBoost);
      renderSprites(level, player, horizon, spritesToDraw, flashBoost);

      viewCtx.putImageData(frameImg, 0, 0);

      // 3D-Ansicht 2x pixelgenau auf Haupt-Canvas zeichnen
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, VIEW_W, CANVAS_H);
      ctx.drawImage(viewCanvas, Math.round(shakeX), Math.round(shakeY), VIEW_W, VIEW_H);

      // Waffe in Egoperspektive zeichnen
      renderWeapon(player);

      // Schadens-Blitz (roter Rand)
      if (player.hurtFlash > 0) {
        const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.25, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.58);
        grad.addColorStop(0, "rgba(180, 0, 0, 0)");
        grad.addColorStop(1, `rgba(220, 15, 20, ${Math.min(0.72, player.hurtFlash * 1.15)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      // Fadenkreuz & Ziel-Anzeige
      if (!player.dead) {
        renderCrosshair(player);
      }
    }

    function renderWeapon(player) {
      const w = player.weapon;
      const bobX = player.walkBob > 0 ? Math.cos(player.bobPhase) * player.walkBob * 10 : 0;
      const bobY = player.walkBob > 0 ? Math.abs(Math.sin(player.bobPhase)) * player.walkBob * 8 : 0;
      const lowerOff = player.weaponSwitchAnim * 120;
      const recoilOff = player.weaponRecoil * 24;

      if (player.bootTimer > 0) {
        // Mighty Boot Tritt-Animation
        const progress = 1 - player.bootTimer / 0.28;
        const kickX = (progress < 0.45 ? progress / 0.45 : (1 - progress) / 0.55);
        const bx = Math.floor(VIEW_W / 2 - 120 + kickX * 12);
        const by = Math.floor(VIEW_H - 135 + (1 - kickX) * 95);
        ctx.drawImage(tex.weapons.boot, bx, by, 240, 140);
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

      const drawW = 210;
      const drawH = 123;
      const dx = Math.floor(VIEW_W / 2 - drawW / 2 + bobX);
      const dy = Math.floor(VIEW_H - drawH + 8 + bobY + lowerOff - recoilOff);
      ctx.drawImage(spriteCanvas, dx, dy, drawW, drawH);
    }

    function renderCrosshair(player) {
      const cx = VIEW_W / 2;
      const cy = VIEW_H / 2 + player.pitch + player.bobY;
      let col = "rgba(255, 220, 120, 0.9)";
      if (player.targetHint === "enemy") col = "#ff3b3b";
      else if (player.targetHint === "interact") col = "#4eff9b";

      ctx.fillStyle = col;
      ctx.fillRect(cx - 8, cy, 5, 1);
      ctx.fillRect(cx + 4, cy, 5, 1);
      ctx.fillRect(cx, cy - 8, 1, 5);
      ctx.fillRect(cx, cy + 4, 1, 5);
      ctx.fillRect(cx, cy, 1, 1);

      // Hitmarker (rotes X bei Treffer auf Gegner)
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

    // Gegner-Lebensbalken über anvisierten oder kürzlich getroffenen Gegnern
    function renderEnemyHealthBars(state) {
      const p = state.player;
      const dirX = Math.cos(p.dir);
      const dirY = Math.sin(p.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);
      const horizon = Math.floor(RH / 2 + p.pitch + p.bobY);

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead || e._visibleToPlayer === false) continue;
        const showBar = (e.hitBarTimer > 0) || (p.targetEnemy === e);
        if (!showBar) continue;

        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.3 || transformY > 12.0) continue;

        const screenX = Math.floor((VIEW_W / 2) * (1 + transformX / transformY));
        if (screenX < 20 || screenX > VIEW_W - 20) continue;

        const spriteH = Math.floor((RH / transformY) * e.scale);
        const barW = Math.max(20, Math.min(76, Math.floor(spriteH * 1.1)));
        const bx = Math.floor(screenX - barW / 2);
        const groundY = horizon + p.z * (RH / transformY);
        const drawEndY = Math.floor((groundY - (e.z || 0) * (RH / transformY)) * 2);
        const drawStartY = drawEndY - spriteH * 2;
        const by = Math.max(22, drawStartY - 9);

        const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        const label = e.type === "boss" ? "OCTABRAIN" : e.type === "pigcop" ? "PIG COP" : "TROOPER";

        ctx.fillStyle = "rgba(10, 8, 12, 0.85)";
        ctx.fillRect(bx - 2, by - 1, barW + 4, 7);
        ctx.strokeStyle = "#22181c";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 2, by - 1, barW + 4, 7);
        ctx.fillStyle = ratio > 0.5 ? "#ff3b30" : ratio > 0.25 ? "#ff9900" : "#ff1111";
        ctx.fillRect(bx, by + 1, Math.floor(barW * ratio), 3);

        ctx.font = "bold 9px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe8d6";
        ctx.fillText(label, screenX, by - 4);
      }
    }

    // ==================== DUKE 3D STATUSLEISTE (HUD) ====================
    function renderHUD(state) {
      const p = state.player;
      const y0 = VIEW_H;

      // Metallischer Duke3D-Statusbar-Hintergrund
      ctx.fillStyle = "#2b2728";
      ctx.fillRect(0, y0, VIEW_W, HUD_H);

      // Obere Zierleiste mit Industrial-Muster
      ctx.fillStyle = "#4a423a";
      ctx.fillRect(0, y0, VIEW_W, 4);
      ctx.fillStyle = "#151214";
      ctx.fillRect(0, y0 + 4, VIEW_W, 2);

      // Felder links, mitte, rechts
      // Linke Box: HEALTH & ARMOR
      ctx.fillStyle = "#181516";
      ctx.fillRect(10, y0 + 10, 178, 54);
      ctx.strokeStyle = "#6b5c4c";
      ctx.lineWidth = 2;
      ctx.strokeRect(10, y0 + 10, 178, 54);

      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.fillStyle = "#d9cdb8";
      ctx.textAlign = "left";
      ctx.fillText("HEALTH", 18, y0 + 25);
      ctx.fillText("ARMOR", 102, y0 + 25);

      // Health-Farbe je nach Wert
      const hp = Math.max(0, Math.ceil(p.hp));
      ctx.font = "bold 28px 'Courier New', monospace";
      ctx.fillStyle = hp > 50 ? "#ff3b30" : hp > 25 ? "#ffaa00" : "#ff1111";
      ctx.fillText(String(hp).padStart(3, "0"), 18, y0 + 54);

      const ar = Math.max(0, Math.ceil(p.armor));
      ctx.fillStyle = "#4eff88";
      ctx.fillText(String(ar).padStart(3, "0"), 102, y0 + 54);

      // Mitte: DUKE-GESICHT (Klassisches Duke3D-Porträt!)
      const faceBoxX = VIEW_W / 2 - 34;
      ctx.fillStyle = "#120f10";
      ctx.fillRect(faceBoxX - 4, y0 + 4, 76, 64);
      ctx.strokeStyle = "#d98218";
      ctx.strokeRect(faceBoxX - 3, y0 + 5, 74, 62);

      const faceCanvas = pickDukeFace(p);
      ctx.drawImage(faceCanvas, faceBoxX + 4, y0 + 15, 60, 48);
      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#ffb000";
      ctx.textAlign = "center";
      ctx.fillText("DUKE", VIEW_W / 2, y0 + 13);

      // Rechte Box: WAFFE, AMMO & KEYCARD
      const rx = VIEW_W / 2 + 46;
      ctx.fillStyle = "#181516";
      ctx.fillRect(rx, y0 + 10, VIEW_W - rx - 10, 54);
      ctx.strokeStyle = "#6b5c4c";
      ctx.strokeRect(rx, y0 + 10, VIEW_W - rx - 10, 54);

      const wNames = ["PISTOL", "SHOTGUN", "RPG"];
      const wAmmo = [null, p.ammoShells, p.ammoRockets];

      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.fillStyle = "#ffb000";
      ctx.textAlign = "left";
      ctx.fillText(wNames[p.weapon], rx + 10, y0 + 25);

      ctx.font = "bold 28px 'Courier New', monospace";
      ctx.fillStyle = "#ffd866";
      if (p.weapon === 0) {
        ctx.fillText("INF", rx + 10, y0 + 54);
      } else {
        const val = wAmmo[p.weapon];
        ctx.fillStyle = val > 0 ? "#ffd866" : "#ff3b3b";
        ctx.fillText(String(val).padStart(3, "0"), rx + 10, y0 + 54);
      }

      // Waffen-Leiste (1 2 3)
      ctx.font = "bold 11px 'Courier New', monospace";
      const wsY = y0 + 52;
      for (let i = 0; i < 3; i++) {
        const wx = rx + 88 + i * 26;
        const owned = p.weaponsOwned[i];
        const selected = p.weapon === i;
        ctx.fillStyle = selected ? "#d98218" : owned ? "#3a332c" : "#1c191c";
        ctx.fillRect(wx, wsY - 13, 22, 17);
        ctx.strokeStyle = selected ? "#ffe49c" : "#59504a";
        ctx.lineWidth = 1;
        ctx.strokeRect(wx, wsY - 13, 22, 17);
        ctx.fillStyle = selected ? "#120800" : owned ? "#f0e6d2" : "#5c5550";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), wx + 11, wsY);
      }

      // Keycard-Anzeige rechts oben in der Box
      const kx = VIEW_W - 46;
      const ky = y0 + 16;
      ctx.fillStyle = "#0f141c";
      ctx.fillRect(kx, ky, 26, 20);
      if (p.hasBlueKey) {
        ctx.drawImage(tex.sprites.blue_keycard, kx + 1, ky - 3, 24, 26);
        ctx.strokeStyle = "#00d4ff";
        ctx.strokeRect(kx, ky, 26, 20);
      } else {
        ctx.strokeStyle = "#3d4859";
        ctx.strokeRect(kx, ky, 26, 20);
        ctx.font = "bold 8px 'Courier New', monospace";
        ctx.fillStyle = "#4a5a70";
        ctx.textAlign = "center";
        ctx.fillText("KEY", kx + 13, ky + 13);
      }

      // Gegner-Zähler klein oben rechts in HUD-Box
      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#b8ad9a";
      ctx.textAlign = "right";
      ctx.fillText(`KILLS ${state.level.stats.kills}/${state.level.stats.totalKills}`, VIEW_W - 14, y0 + 54);
    }

    function pickDukeFace(p) {
      if (p.dead) return tex.faces.dead;
      if (p.grinTimer > 0) return tex.faces.grin;
      if (p.hurtFaceTimer > 0) return p.hp <= 25 ? tex.faces.low_hp : tex.faces.hurt;
      if (p.fireFaceTimer > 0) return tex.faces.fire;
      if (p.lookTimer > 0) return p.lookDir < 0 ? tex.faces.left : tex.faces.right;
      if (p.hp <= 25) return tex.faces.low_hp;
      return tex.faces.center;
    }

    // ==================== OVERLAYS (NACHRICHTEN, SPRÜCHE, AUTOMAP) ====================
    function renderOverlays(state) {
      const p = state.player;
      const now = performance.now() * 0.001;

      // Kurze Status-Meldungen oben links (max. 3, sauber ohne Überlappung!)
      ctx.textAlign = "left";
      ctx.font = "bold 12px 'Courier New', monospace";
      const maxMsgs = Math.min(3, state.messages.length);
      for (let i = 0; i < maxMsgs; i++) {
        const msg = state.messages[i];
        const alpha = Math.min(1, msg.timer);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
        ctx.fillRect(8, 8 + i * 17, ctx.measureText(msg.text).width + 10, 16);
        ctx.fillStyle = msg.color || "#f2e6c9";
        ctx.fillText(msg.text, 13, 20 + i * 17);
        ctx.restore();
      }

      // Kontext-Hinweis unten im Viewport (Interaktion / Tür)
      let promptTopY = VIEW_H - 32;
      if (state.promptText && !p.dead) {
        ctx.font = "bold 13px 'Courier New', monospace";
        ctx.textAlign = "center";
        const tw = ctx.measureText(state.promptText).width + 20;
        ctx.fillStyle = "rgba(10, 12, 18, 0.85)";
        ctx.fillRect(VIEW_W / 2 - tw / 2, promptTopY, tw, 22);
        ctx.strokeStyle = "#5ef2ff";
        ctx.lineWidth = 1;
        ctx.strokeRect(VIEW_W / 2 - tw / 2, promptTopY, tw, 22);
        ctx.fillStyle = "#9ef7ff";
        ctx.fillText(state.promptText, VIEW_W / 2, promptTopY + 15);
      } else {
        promptTopY = VIEW_H - 8;
      }

      // Duke-One-Liner Banner sauber unten mittig über HUD / Prompt (keine Überlappung!)
      if (state.dukeLineTimer > 0 && state.dukeLine) {
        const alpha = Math.min(1, state.dukeLineTimer * 2);
        const by = Math.max(36, promptTopY - 28);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "bold 14px 'Courier New', monospace";
        ctx.textAlign = "center";
        const text = `"${state.dukeLine}"`;
        const tw = ctx.measureText(text).width + 28;
        ctx.fillStyle = "rgba(20, 10, 4, 0.86)";
        ctx.fillRect(VIEW_W / 2 - tw / 2, by, tw, 23);
        ctx.strokeStyle = "#ffb000";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(VIEW_W / 2 - tw / 2, by, tw, 23);
        ctx.fillStyle = "#ffdd77";
        ctx.fillText(text, VIEW_W / 2, by + 16);
        ctx.restore();
      }

      // Automap (M / Tab)
      if (state.showMap) {
        renderAutomap(state);
      }

      void now;
    }

    function renderAutomap(state) {
      const level = state.level;
      const cellSize = 6;
      const pad = 8;
      const mw = level.mapW * cellSize + pad * 2;
      const mh = level.mapH * cellSize + pad * 2;
      const ox = VIEW_W - mw - 8;
      const oy = 8;

      ctx.save();
      ctx.fillStyle = "rgba(10, 10, 16, 0.86)";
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
            ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
          } else if (c === 8) {
            ctx.fillStyle = "#ffb000";
            ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
          } else if (c === 9) {
            ctx.fillStyle = "#00b8ff";
            ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
          } else if (c === 5) {
            ctx.fillStyle = "#33ff77";
            ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
          } else if (c === 10) {
            // Geheimtür auf der Karte dezent als normale Wand tarnen oder nur wenn entdeckt
            const d = findDoorAt(level.doors, x, y);
            ctx.fillStyle = d && d.open > 0.1 ? "#ff44ff" : "#4b4652";
            ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
          } else {
            ctx.fillStyle = "#595262";
            ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
          }
        }
      }

      // Keycard auf der Karte markieren, falls noch nicht eingesammelt
      for (let i = 0; i < state.pickups.length; i++) {
        const pk = state.pickups[i];
        if (pk.taken) continue;
        if (pk.type === "blue_keycard") {
          ctx.fillStyle = "#00e5ff";
          ctx.fillRect(x0 + pk.x * cellSize - 2, y0 + pk.y * cellSize - 2, 4, 4);
        } else if (pk.type === "exit_terminal") {
          ctx.fillStyle = "#44ff88";
          ctx.fillRect(x0 + pk.x * cellSize - 2, y0 + pk.y * cellSize - 2, 4, 4);
        }
      }

      // Exit-Terminal
      for (let i = 0; i < state.objects.length; i++) {
        const ob = state.objects[i];
        if (ob.type === "exit_terminal") {
          ctx.fillStyle = "#44ff88";
          ctx.fillRect(x0 + ob.x * cellSize - 2, y0 + ob.y * cellSize - 2, 5, 5);
        }
      }

      // Gegener als rote Punkte
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        ctx.fillStyle = e.type === "boss" ? "#ff00aa" : "#ff3333";
        ctx.fillRect(x0 + e.x * cellSize - 1.5, y0 + e.y * cellSize - 1.5, 3, 3);
      }

      // Spieler als heller Pfeil
      const px = x0 + state.player.x * cellSize;
      const py = y0 + state.player.y * cellSize;
      const dir = state.player.dir;
      ctx.fillStyle = "#ffee55";
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(dir) * 5, py + Math.sin(dir) * 5);
      ctx.lineTo(px + Math.cos(dir + 2.5) * 4, py + Math.sin(dir + 2.5) * 4);
      ctx.lineTo(px + Math.cos(dir - 2.5) * 4, py + Math.sin(dir - 2.5) * 4);
      ctx.closePath();
      ctx.fill();

      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#ffb000";
      ctx.textAlign = "left";
      ctx.fillText("MAP [M]", ox + 6, oy + mh - 3);
      ctx.restore();
    }

    // Kompletten Frame zeichnen
    function render(state) {
      render3D(state.level, state.player, state.renderSprites);
      if (!state.previewMode) {
        renderEnemyHealthBars(state);
      }
      renderHUD(state);
      if (!state.previewMode) {
        renderOverlays(state);
      }
    }

    return {
      render,
      VIEW_W,
      VIEW_H,
      HUD_H,
      CANVAS_H
    };
  }

  return { createRenderer, VIEW_W, VIEW_H, HUD_H, CANVAS_H };
})();
