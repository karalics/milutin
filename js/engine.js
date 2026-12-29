// Hochwertige 2.5D Raycasting-Engine im Build-Engine / Duke Nukem 3D Stil
// 480x216 Renderauflösung, 128x128-Texturen, Emissive-Neon, Dynamic Point Lights
// mit 2D-Schlagschattenwurf, Ecken-AO, Wand-Boden-Kontaktschatten & dynamische Bodenschatten
window.DukeEngine = (function () {
  const VIEW_W = 640;
  const VIEW_H = 288;
  const HUD_H = 72;
  const CANVAS_H = VIEW_H + HUD_H; // 360

  const RW = 480;
  const RH = 216;
  const SUB = 3; // 3x3 Sub-Zellen pro Map-Zelle für die Dynamic Lightmap

  function createRenderer(canvas, tex) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const viewCanvas = document.createElement("canvas");
    viewCanvas.width = RW;
    viewCanvas.height = RH;
    const viewCtx = viewCanvas.getContext("2d");
    viewCtx.imageSmoothingEnabled = false;
    const frameImg = viewCtx.createImageData(RW, RH);
    const pixels = frameImg.data;
    const zBuffer = new Float32Array(RW);

    // Dynamic Lightmap Puffer (wird dynamisch an Levelgröße angepasst)
    let lightSubW = 72;
    let lightSubH = 66;
    let dynR = new Float32Array(lightSubW * lightSubH);
    let dynG = new Float32Array(lightSubW * lightSubH);
    let dynB = new Float32Array(lightSubW * lightSubH);

    // Vorberechnete Vignette
    const vignetteCanvas = document.createElement("canvas");
    vignetteCanvas.width = VIEW_W;
    vignetteCanvas.height = VIEW_H;
    {
      const vctx = vignetteCanvas.getContext("2d");
      const vg = vctx.createRadialGradient(
        VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W * 0.28,
        VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W * 0.62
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
      return tex.walls[tileId] || tex.walls[1];
    }

    function findDoorAt(doors, x, y) {
      for (let i = 0; i < doors.length; i++) {
        if (doors[i].x === x && doors[i].y === y) return doors[i];
      }
      return null;
    }

    function ensureLightGrid(mapW, mapH) {
      const needW = mapW * SUB;
      const needH = mapH * SUB;
      if (needW !== lightSubW || needH !== lightSubH) {
        lightSubW = needW;
        lightSubH = needH;
        dynR = new Float32Array(lightSubW * lightSubH);
        dynG = new Float32Array(lightSubW * lightSubH);
        dynB = new Float32Array(lightSubW * lightSubH);
      }
    }

    function isCellOpaqueForLight(level, cx, cy) {
      if (cx < 0 || cy < 0 || cx >= level.mapW || cy >= level.mapH) return true;
      const c = level.grid[cy][cx];
      if (c === 0) return false;
      if (c === 8 || c === 9 || c === 10) {
        const d = findDoorAt(level.doors, cx, cy);
        return !(d && d.open >= 0.85);
      }
      return true;
    }

    // Schneller 2D-Sichttest für Schlagschatten (verhindert Licht durch Wände/Säulen)
    function hasLightLOS(level, x1, y1, x2, y2, targetCellX, targetCellY) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.25) return true;
      const steps = Math.ceil(dist * 3.2);
      const invSteps = 1 / steps;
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
        if (isCellOpaqueForLight(level, gx, gy)) return false;
      }
      return true;
    }

    // ==================== DYNAMIC LIGHTMAP MIT 2D-SCHLAGSCHATTENWERF ====================
    function buildDynamicLightGrid(level, player, dynamicLights) {
      ensureLightGrid(level.mapW, level.mapH);
      dynR.fill(0);
      dynG.fill(0);
      dynB.fill(0);

      if (!dynamicLights || !dynamicLights.length) return;

      // Lichter nach Relevanz (Nähe zum Spieler) sortieren, max. 16 verarbeiten für konstante 60 FPS
      const relevant = [];
      for (let i = 0; i < dynamicLights.length; i++) {
        const l = dynamicLights[i];
        const d = Math.hypot(l.x - player.x, l.y - player.y);
        if (d < 16 + l.radius) {
          relevant.push({ l, score: d - l.intensity * 2.2 });
        }
      }
      relevant.sort((a, b) => a.score - b.score);
      const count = Math.min(16, relevant.length);
      const invSub = 1 / SUB;

      for (let i = 0; i < count; i++) {
        const l = relevant[i].l;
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
          const rowOff = sy * lightSubW;
          const dy = wy - l.y;
          const dySq = dy * dy;

          for (let sx = minSx; sx <= maxSx; sx++) {
            const wx = (sx + 0.5) * invSub;
            const dx = wx - l.x;
            const dSq = dx * dx + dySq;
            if (dSq >= radSq) continue;

            const gx = Math.floor(wx);
            // Keine Beleuchtung tief innerhalb massiver Wände
            if (level.grid[gy][gx] > 0) continue;

            // Echter 2D-Schlagschattenwurf: blockiert Wand oder Säule das Licht?
            if (!hasLightLOS(level, l.x, l.y, wx, wy, gx, gy)) continue;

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

    // Hilfsfunktion: Dynamisches Licht an Weltposition abfragen
    function sampleDynLight(wx, wy, out) {
      const sx = Math.floor(wx * SUB);
      const sy = Math.floor(wy * SUB);
      if (sx < 0 || sy < 0 || sx >= lightSubW || sy >= lightSubH) {
        out[0] = 0; out[1] = 0; out[2] = 0;
        return;
      }
      const idx = sy * lightSubW + sx;
      out[0] = dynR[idx];
      out[1] = dynG[idx];
      out[2] = dynB[idx];
    }

    // Sektor-Grundstimmung (dezent, da echte dynamische Raumlichter jetzt die Hauptarbeit leisten)
    function getSectorTint(cellX, cellY, alarmActive, time) {
      if (cellY >= 17 && cellX <= 7) return [1.02, 0.95, 1.05];
      if (cellY <= 6 && cellX <= 12) return [0.94, 1.05, 0.97];
      if (cellX >= 12 && alarmActive) {
        const redPulse = 0.5 + 0.5 * Math.sin(time * 5.2);
        return [1.02 + redPulse * 0.12, 0.94, 0.94];
      }
      return [1.02, 1.0, 0.98];
    }

    // ==================== BODEN- & DECKEN-RENDERING (MIT DYNAMIC LIGHTS + WALL-FOOT AO) ====================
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
      const grid = level.grid;
      const floorMap = level.floorMap;
      const ceilMap = level.ceilMap;
      const lightMap = level.lightMap;
      const time = level.time;

      for (let y = 0; y < RH; y++) {
        const isFloor = y >= horizon;
        const p = isFloor ? (y - horizon) : (horizon - y);
        const pClamped = Math.max(1, p);
        const rowDist = posZ / pClamped;
        const clampedDist = Math.min(rowDist, 22.0);

        // Dezente Grundhelligkeit (Ambient), damit dynamische Lichter richtig zur Geltung kommen!
        let baseShade = Math.max(0.16, Math.min(0.95, 1.24 - clampedDist * 0.082));
        baseShade = Math.min(1.0, baseShade + flashBoost * 0.25);

        const floorStepX = (clampedDist * (rightRayX - leftRayX)) / RW;
        const floorStepY = (clampedDist * (rightRayY - leftRayY)) / RW;
        let floorX = posX + clampedDist * leftRayX;
        let floorY = posY + clampedDist * leftRayY;

        const rowOffset = y * RW * 4;
        const currentDistShade = baseShade;

        for (let x = 0; x < RW; x++) {
          const cellX = Math.floor(floorX);
          const cellY = Math.floor(floorY);

          let r, g, b;
          if (cellX < 0 || cellX >= mapW || cellY < 0 || cellY >= mapH) {
            r = 10; g = 9; b = 14;
          } else {
            const localLight = lightMap[cellY][cellX];
            const texBuf = isFloor
              ? (tex.floors[floorMap[cellY][cellX]] || tex.floors[0])
              : (tex.floors[ceilMap[cellY][cellX] === 1 ? "ceil1" : "ceil0"]);

            const fx = floorX - cellX;
            const fy = floorY - cellY;
            const tx = (fx * 128) & 127;
            const ty = (fy * 128) & 127;
            const texPixIdx = (ty << 7) | tx;
            const tIdx = texPixIdx << 2;
            const td = texBuf.data;

            const isEmissive = !isFloor && texBuf.emissive && texBuf.emissive[texPixIdx] > 0;

            // Dynamic Lightmap in O(1) auslesen (inkl. Schlagschatten!)
            const subX = (floorX * SUB) | 0;
            const subY = (floorY * SUB) | 0;
            let dr = 0, dg = 0, db = 0;
            if (subX >= 0 && subX < lightSubW && subY >= 0 && subY < lightSubH) {
              const lIdx = subY * lightSubW + subX;
              dr = dynR[lIdx];
              dg = dynG[lIdx];
              db = dynB[lIdx];
            }

            // Wall-Foot Ambient Occlusion auf dem Boden (weicher Kontaktschatten an Wänden!)
            let wallFootAO = 1.0;
            if (isFloor && clampedDist < 14) {
              if (grid[cellY][cellX] === 0) {
                if (fx < 0.24 && isCellOpaqueForLight(level, cellX - 1, cellY)) {
                  wallFootAO *= 0.56 + (fx / 0.24) * 0.44;
                } else if (fx > 0.76 && isCellOpaqueForLight(level, cellX + 1, cellY)) {
                  wallFootAO *= 0.56 + ((1 - fx) / 0.24) * 0.44;
                }
                if (fy < 0.24 && isCellOpaqueForLight(level, cellX, cellY - 1)) {
                  wallFootAO *= 0.56 + (fy / 0.24) * 0.44;
                } else if (fy > 0.76 && isCellOpaqueForLight(level, cellX, cellY + 1)) {
                  wallFootAO *= 0.56 + ((1 - fy) / 0.24) * 0.44;
                }
              }
            }

            const tint = getSectorTint(cellX, cellY, level.alarmActive, time);
            const f = currentDistShade * localLight * wallFootAO;
            const dynFactor = isFloor ? 0.92 : 0.65;
            const fogFade = Math.max(0.25, 1.0 - clampedDist * 0.045);

            if (isEmissive) {
              r = Math.min(255, td[tIdx] * 1.14);
              g = Math.min(255, td[tIdx + 1] * 1.14);
              b = Math.min(255, td[tIdx + 2] * 1.14);
            } else {
              r = Math.min(255, td[tIdx] * f * tint[0] + td[tIdx] * (dr / 255) * dynFactor * fogFade + dr * 0.16 * fogFade + flashBoost * 42);
              g = Math.min(255, td[tIdx + 1] * f * tint[1] + td[tIdx + 1] * (dg / 255) * dynFactor * fogFade + dg * 0.16 * fogFade + flashBoost * 26);
              b = Math.min(255, td[tIdx + 2] * f * tint[2] + td[tIdx + 2] * (db / 255) * dynFactor * fogFade + db * 0.16 * fogFade + flashBoost * 10);
            }
          }

          const pIdx = rowOffset + (x << 2);
          pixels[pIdx] = r;
          pixels[pIdx + 1] = g;
          pixels[pIdx + 2] = b;
          pixels[pIdx + 3] = 255;

          floorX += floorStepX;
          floorY += floorStepY;
        }
      }
    }

    // ==================== WAND- & TÜREN-RAYCASTER (MIT 3D-DYNAMIC-LIGHTS + ECKEN-AO) ====================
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
      const time = level.time;
      const neonPulse = 0.94 + 0.08 * Math.sin(time * 3.8);
      const wallLightSample = [0, 0, 0];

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
            if (cell === 8 || cell === 9 || cell === 10) {
              const door = findDoorAt(doors, mapX, mapY);
              if (door && door.open >= 0.99) continue;

              const dDist = side === 0
                ? (mapX - posX + (1 - stepX) / 2) / (rayDirX || 1e-9)
                : (mapY - posY + (1 - stepY) / 2) / (rayDirY || 1e-9);
              let wallX = side === 0 ? (posY + dDist * rayDirY) : (posX + dDist * rayDirX);
              wallX -= Math.floor(wallX);

              const openAmt = door ? door.open : 0;
              if (wallX < openAmt) continue;

              const shiftedX = wallX - openAmt;
              perpWallDist = Math.max(0.08, dDist);
              texX = Math.floor(Math.min(0.999, Math.max(0, shiftedX)) * 128);
              if ((side === 0 && rayDirX < 0) || (side === 1 && rayDirY > 0)) {
                texX = 127 - texX;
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
              texX = Math.floor(wallX * 128);
              if ((side === 0 && rayDirX < 0) || (side === 1 && rayDirY > 0)) {
                texX = 127 - texX;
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
        let drawStart = Math.floor(horizon - lineHeight * (1.0 - player.z));
        let drawEnd = Math.floor(horizon + lineHeight * player.z);
        const origStart = drawStart;

        const texStep = 128 / Math.max(1, lineHeight);
        const texBuf = getWallBuffer(tileId);
        const td = texBuf.data;
        const em = texBuf.emissive;

        // Exakte getroffene Weltposition knapp vor der Wand -> dynamisches Punktlicht abfragen!
        const hitWX = posX + rayDirX * Math.max(0.05, perpWallDist - 0.12);
        const hitWY = posY + rayDirY * Math.max(0.05, perpWallDist - 0.12);
        sampleDynLight(hitWX, hitWY, wallLightSample);
        const dr = wallLightSample[0];
        const dg = wallLightSample[1];
        const db = wallLightSample[2];

        // Ecken-AO prüfen: grenzt links oder rechts im Raum eine anstoßende Wand?
        let occludeLeft = false;
        let occludeRight = false;
        if (side === 0) {
          occludeLeft = isCellOpaqueForLight(level, mapX, mapY - 1);
          occludeRight = isCellOpaqueForLight(level, mapX, mapY + 1);
          if (rayDirX < 0) { const tmp = occludeLeft; occludeLeft = occludeRight; occludeRight = tmp; }
        } else {
          occludeLeft = isCellOpaqueForLight(level, mapX - 1, mapY);
          occludeRight = isCellOpaqueForLight(level, mapX + 1, mapY);
          if (rayDirY > 0) { const tmp = occludeLeft; occludeLeft = occludeRight; occludeRight = tmp; }
        }
        let cornerAO = 1.0;
        if (occludeLeft && texX < 26) cornerAO *= 0.64 + (texX / 26) * 0.36;
        if (occludeRight && texX > 102) cornerAO *= 0.64 + ((127 - texX) / 25) * 0.36;

        let distShade = Math.max(0.2, Math.min(0.96, 1.26 - perpWallDist * 0.075));
        if (side === 1) distShade *= 0.82;
        const cellLight = (mapX >= 0 && mapX < mapW && mapY >= 0 && mapY < mapH) ? lightMap[mapY][mapX] : 1.0;
        distShade *= cellLight;
        const tint = getSectorTint(mapX, mapY, level.alarmActive, time);
        const fogFade = Math.max(0.25, 1.0 - perpWallDist * 0.04);
        const flashR = flashBoost * 45;
        const flashG = flashBoost * 28;
        const flashB = flashBoost * 10;

        if (drawStart < 0) drawStart = 0;
        if (drawEnd >= RH) drawEnd = RH - 1;

        let texPos = (drawStart - origStart) * texStep;
        const midTexY = 64;

        for (let y = drawStart; y <= drawEnd; y++) {
          const ty = Math.floor(texPos) & 127;
          texPos += texStep;
          const texPixIdx = (ty << 7) | texX;
          const tIdx = texPixIdx << 2;
          const pIdx = (y * RW + x) << 2;

          // Vertikales Ambient Occlusion (Decke & Boden) + Ecken-AO
          let ao = cornerAO;
          if (ty < 16) ao *= 0.62 + (ty / 16) * 0.38;
          else if (ty > 108) ao *= 0.64 + ((127 - ty) / 19) * 0.36;

          if (em && em[texPixIdx] > 0) {
            pixels[pIdx] = Math.min(255, td[tIdx] * neonPulse);
            pixels[pIdx + 1] = Math.min(255, td[tIdx + 1] * neonPulse);
            pixels[pIdx + 2] = Math.min(255, td[tIdx + 2] * neonPulse);
          } else {
            // Sanfter vertikaler Verlauf des dynamischen Punktlichts auf der Wand
            const vNorm = Math.abs(ty - midTexY) / 64;
            const vLight = 1.08 - vNorm * 0.32;
            const f = distShade * ao;

            pixels[pIdx] = Math.min(255, td[tIdx] * f * tint[0] + (td[tIdx] * (dr / 255) * 0.95 + dr * 0.18) * vLight * fogFade + flashR);
            pixels[pIdx + 1] = Math.min(255, td[tIdx + 1] * f * tint[1] + (td[tIdx + 1] * (dg / 255) * 0.95 + dg * 0.18) * vLight * fogFade + flashG);
            pixels[pIdx + 2] = Math.min(255, td[tIdx + 2] * f * tint[2] + (td[tIdx + 2] * (db / 255) * 0.95 + db * 0.18) * vLight * fogFade + flashB);
          }
          pixels[pIdx + 3] = 255;
        }
      }
    }

    // ==================== DYNAMISCHE BODENSCHATTEN (VOR SPRITES, WANDVERDECKT!) ====================
    function renderGroundShadows(level, player, horizon, spritesToDraw, dynamicLights) {
      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);

      // Hilfsfunktion: Findet hellstes nahes Licht für dynamische Schattenrichtung
      function findDominantLight(wx, wy) {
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
      }

      // Schattenliste: Sprites + sichtbare Hazard-Säulen im Umkreis
      const shadows = [];
      for (let i = 0; i < spritesToDraw.length; i++) {
        const s = spritesToDraw[i];
        if (!s || !s.canvas) continue;
        // Projektilen, Explosionen, Keycard & Einschusslöcher werfen keinen Bodenschatten
        if (s.fullbright || (s.z && s.z > 0.35) || s.scale < 0.3) continue;
        shadows.push({ x: s.x, y: s.y, size: s.scale || 0.8, strength: 0.52 });
      }
      // Hazard-Säulen (tile 3) im Umkreis von 8 Einheiten werfen ebenfalls weiche Bodenschatten!
      const px0 = Math.floor(player.x);
      const py0 = Math.floor(player.y);
      for (let cy = Math.max(0, py0 - 6); cy <= Math.min(level.mapH - 1, py0 + 6); cy++) {
        for (let cx = Math.max(0, px0 - 6); cx <= Math.min(level.mapW - 1, px0 + 6); cx++) {
          if (level.grid[cy][cx] === 3) {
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

        const screenX = (RW / 2) * (1 + transformX / transformY);
        const groundY = horizon + player.z * (RH / transformY);
        const radiusW = Math.max(2, ((RH / transformY) * 0.42 * sh.size * elongX));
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
            if (transformY >= zBuffer[x]) continue; // Hinter Wand verdeckt!
            const ndx = x - screenX;
            const dSq = ndx * ndx * invRW + ndySq;
            if (dSq >= 1.0) continue;

            // Weicher Schattenabfall zum Ellipsenrand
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

    // ==================== SPRITES (Z-BUFFER + NEON-GLOW + DYNAMIC LIGHTING) ====================
    function renderSprites(level, player, horizon, spritesToDraw, flashBoost) {
      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);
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
      list.sort((a, b) => b.distSq - a.distSq);

      for (let i = 0; i < list.length; i++) {
        const sp = list[i].sprite;
        const dx = sp.x - player.x;
        const dy = sp.y - player.y;

        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.15) continue;

        const spriteScale = sp.scale !== undefined ? sp.scale : 0.85;
        const screenX = Math.floor((RW / 2) * (1 + transformX / transformY));
        const spriteH = Math.abs(Math.floor((RH / transformY) * spriteScale));
        const spriteW = Math.floor(spriteH * (sp.aspect || 1.0));
        if (spriteH < 2 || spriteW < 2) continue;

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

        // Dynamisches Licht am Standort des Sprites abfragen (inkl. Schlagschatten durch Säulen!)
        sampleDynLight(sp.x, sp.y, spLight);
        const dr = spLight[0];
        const dg = spLight[1];
        const db = spLight[2];

        let baseShade = sp.fullbright
          ? 1.12
          : Math.max(0.28, Math.min(1.0, 1.22 - transformY * 0.072)) + flashBoost * 0.25;
        if (baseShade > 1.1) baseShade = 1.1;

        const isFlashWhite = sp.flashWhite;
        const startX = Math.max(0, drawStartX);
        const endX = Math.min(RW - 1, drawEndX);
        const startY = Math.max(0, drawStartY);
        const endY = Math.min(RH - 1, drawEndY);
        const flashR = flashBoost * 55;
        const flashG = flashBoost * 34;
        const flashB = flashBoost * 14;

        for (let stripe = startX; stripe <= endX; stripe++) {
          if (transformY >= zBuffer[stripe]) continue;
          const texX = Math.floor(((stripe - drawStartX) * imgW) / spriteW);
          if (texX < 0 || texX >= imgW) continue;

          for (let y = startY; y <= endY; y++) {
            const texY = Math.floor(((y - drawStartY) * imgH) / spriteH);
            if (texY < 0 || texY >= imgH) continue;

            const sIdx = (texY * imgW + texX) << 2;
            const alpha = imgData[sIdx + 3];
            if (alpha < 36) continue;

            const pIdx = ((y * RW + stripe) << 2);
            if (isFlashWhite) {
              pixels[pIdx] = 255;
              pixels[pIdx + 1] = 240;
              pixels[pIdx + 2] = 240;
            } else if (sp.fullbright) {
              const r = imgData[sIdx] * 1.08;
              const g = imgData[sIdx + 1] * 1.08;
              const b = imgData[sIdx + 2] * 1.08;
              if (alpha < 200) {
                const a = alpha / 255;
                pixels[pIdx] = Math.min(255, pixels[pIdx] * (1 - a) + r * a);
                pixels[pIdx + 1] = Math.min(255, pixels[pIdx + 1] * (1 - a) + g * a);
                pixels[pIdx + 2] = Math.min(255, pixels[pIdx + 2] * (1 - a) + b * a);
              } else {
                pixels[pIdx] = Math.min(255, r);
                pixels[pIdx + 1] = Math.min(255, g);
                pixels[pIdx + 2] = Math.min(255, b);
              }
            } else {
              // Gegner/Objekte werden dynamisch von Raumlicht & Mündungsfeuer beleuchtet!
              const r0 = imgData[sIdx];
              const g0 = imgData[sIdx + 1];
              const b0 = imgData[sIdx + 2];
              pixels[pIdx] = Math.min(255, r0 * baseShade + (r0 * (dr / 255) * 0.72 + dr * 0.12) + flashR);
              pixels[pIdx + 1] = Math.min(255, g0 * baseShade + (g0 * (dg / 255) * 0.72 + dg * 0.12) + flashG);
              pixels[pIdx + 2] = Math.min(255, b0 * baseShade + (b0 * (db / 255) * 0.72 + db * 0.12) + flashB);
            }
            pixels[pIdx + 3] = 255;
          }
        }
      }
    }

    // ==================== 3D-PARTIKEL ====================
    function renderParticles3D(player, horizon, particles) {
      if (!particles || !particles.length) return;
      const dirX = Math.cos(player.dir);
      const dirY = Math.sin(player.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const dx = pt.x - player.x;
        const dy = pt.y - player.y;
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.2 || transformY > 15) continue;

        const sx = Math.floor((RW / 2) * (1 + transformX / transformY));
        const groundY = horizon + player.z * (RH / transformY);
        const sy = Math.floor(groundY - (pt.z || 0) * (RH / transformY));
        const rad = Math.max(1, Math.min(3, Math.round((pt.size || 1) / Math.sqrt(transformY))));

        if (sx < 0 || sx >= RW || sy < 0 || sy >= RH) continue;
        if (transformY >= zBuffer[sx]) continue;

        const rgb = pt._rgb || (pt._rgb = hexToRgb(pt.color));
        const lifeRatio = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 1)));
        const shade = Math.max(0.35, lifeRatio * (1.25 - transformY * 0.06));

        for (let py = sy - rad; py <= sy + rad; py++) {
          if (py < 0 || py >= RH) continue;
          for (let px = sx - rad; px <= sx + rad; px++) {
            if (px < 0 || px >= RW) continue;
            if (rad >= 2 && (px - sx) * (px - sx) + (py - sy) * (py - sy) > rad * rad + 1) continue;
            if (transformY >= zBuffer[px]) continue;
            const idx = (py * RW + px) << 2;
            pixels[idx] = Math.min(255, rgb[0] * shade);
            pixels[idx + 1] = Math.min(255, rgb[1] * shade);
            pixels[idx + 2] = Math.min(255, rgb[2] * shade);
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
      const horizon = Math.max(16, Math.min(RH - 16, Math.floor(RH / 2 + player.pitch * (RH / VIEW_H) + player.bobY * (RH / VIEW_H))));

      // 1. Dynamic Lightmap mit 2D-Schlagschattenwurf aufbauen
      buildDynamicLightGrid(level, player, dynamicLights);

      // 2. Boden & Decke (inkl. Dynamic Lights & Wall-Foot AO)
      renderFloorAndCeiling(level, player, horizon, flashBoost);

      // 3. Wände & Türen (inkl. Dynamic Lights & Ecken-AO)
      renderWalls(level, player, horizon, flashBoost);

      // 4. Dynamische Bodenschatten (wandverdeckt, vor den aufrechten Sprites!)
      renderGroundShadows(level, player, horizon, spritesToDraw, dynamicLights);

      // 5. Aufrechte Sprites & 3D-Partikel
      renderSprites(level, player, horizon, spritesToDraw, flashBoost);
      renderParticles3D(player, horizon, particles);

      viewCtx.putImageData(frameImg, 0, 0);

      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, VIEW_W, CANVAS_H);
      ctx.drawImage(viewCanvas, Math.round(shakeX), Math.round(shakeY), VIEW_W, VIEW_H);

      ctx.drawImage(vignetteCanvas, 0, 0);

      if (player.muzzleFlash > 0) {
        ctx.fillStyle = `rgba(255, 145, 30, ${Math.min(0.22, player.muzzleFlash * 1.4)})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      renderWeapon(player);

      if (player.hurtFlash > 0) {
        const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.22, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.58);
        grad.addColorStop(0, "rgba(180, 0, 0, 0)");
        grad.addColorStop(1, `rgba(225, 16, 22, ${Math.min(0.75, player.hurtFlash * 1.15)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      if (!player.dead) {
        renderCrosshair(player);
      }
    }

    function renderWeapon(player) {
      const w = player.weapon;
      const bobX = player.walkBob > 0 ? Math.cos(player.bobPhase) * player.walkBob * 10 : 0;
      const bobY = player.walkBob > 0 ? Math.abs(Math.sin(player.bobPhase)) * player.walkBob * 8 : 0;
      const lowerOff = player.weaponSwitchAnim * 125;
      const recoilOff = player.weaponRecoil * 26;

      if (player.bootTimer > 0) {
        const progress = 1 - player.bootTimer / 0.28;
        const kickX = (progress < 0.45 ? progress / 0.45 : (1 - progress) / 0.55);
        const bx = Math.floor(VIEW_W / 2 - 135 + kickX * 14);
        const by = Math.floor(VIEW_H - 152 + (1 - kickX) * 105);
        ctx.drawImage(tex.weapons.boot, bx, by, 270, 159);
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

      const drawW = 248;
      const drawH = 146;
      const dx = Math.floor(VIEW_W / 2 - drawW / 2 + bobX);
      const dy = Math.floor(VIEW_H - drawH + 10 + bobY + lowerOff - recoilOff);
      ctx.drawImage(spriteCanvas, dx, dy, drawW, drawH);
    }

    function renderCrosshair(player) {
      const cx = VIEW_W / 2;
      const cy = VIEW_H / 2 + player.pitch + player.bobY;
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

    function renderEnemyHealthBars(state) {
      const p = state.player;
      const dirX = Math.cos(p.dir);
      const dirY = Math.sin(p.dir);
      const fovScale = 0.72;
      const planeX = -dirY * fovScale;
      const planeY = dirX * fovScale;
      const invDet = 1.0 / (planeX * dirY - dirX * planeY);
      const horizonRH = RH / 2 + p.pitch * (RH / VIEW_H) + p.bobY * (RH / VIEW_H);
      const scaleY = VIEW_H / RH;

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead || e._visibleToPlayer === false) continue;
        const showBar = (e.hitBarTimer > 0) || (p.targetEnemy === e);
        if (!showBar) continue;

        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const transformX = invDet * (dirY * dx - dirX * dy);
        const transformY = invDet * (-planeY * dx + planeX * dy);
        if (transformY <= 0.35 || transformY > 11.5) continue;

        const screenX = Math.floor((VIEW_W / 2) * (1 + transformX / transformY));
        if (screenX < 24 || screenX > VIEW_W - 24) continue;

        const spriteHRH = (RH / transformY) * e.scale;
        const spriteHView = spriteHRH * scaleY;
        const barW = Math.max(28, Math.min(82, Math.floor(spriteHView * 0.55)));
        const bx = Math.floor(screenX - barW / 2);
        const groundYView = (horizonRH + p.z * (RH / transformY)) * scaleY;
        const drawEndY = Math.floor(groundYView - (e.z || 0) * (RH / transformY) * scaleY);
        const drawStartY = Math.floor(drawEndY - spriteHView);
        const by = Math.max(22, drawStartY - 10);

        const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        const label = e.type === "boss" ? "OCTABRAIN" : e.type === "pigcop" ? "PIG COP" : "TROOPER";

        ctx.fillStyle = "rgba(10, 8, 12, 0.88)";
        ctx.fillRect(bx - 2, by - 1, barW + 4, 7);
        ctx.strokeStyle = "#3a2226";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 2, by - 1, barW + 4, 7);
        ctx.fillStyle = ratio > 0.5 ? "#ff3b30" : ratio > 0.25 ? "#ff9900" : "#ff1111";
        ctx.fillRect(bx, by + 1, Math.floor(barW * ratio), 3);

        ctx.font = "bold 10px 'Courier New', monospace";
        ctx.textAlign = "center";
        const lw = ctx.measureText(label).width + 6;
        ctx.fillStyle = "rgba(10, 8, 12, 0.78)";
        ctx.fillRect(Math.floor(screenX - lw / 2), by - 14, lw, 11);
        ctx.fillStyle = "#ffe8d6";
        ctx.fillText(label, screenX, by - 5);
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
      ctx.fillText("HEALTH", 18, y0 + 25);
      ctx.fillText("ARMOR", 104, y0 + 25);

      const hp = Math.max(0, Math.ceil(p.hp));
      ctx.font = "bold 29px 'Courier New', monospace";
      ctx.fillStyle = hp > 50 ? "#ff3b30" : hp > 25 ? "#ffaa00" : "#ff1111";
      ctx.fillText(String(hp).padStart(3, "0"), 18, y0 + 55);

      const ar = Math.max(0, Math.ceil(p.armor));
      ctx.fillStyle = "#4eff88";
      ctx.fillText(String(ar).padStart(3, "0"), 104, y0 + 55);

      const faceBoxX = VIEW_W / 2 - 34;
      ctx.fillStyle = "#0f0d0e";
      ctx.fillRect(faceBoxX - 4, y0 + 4, 76, 64);
      ctx.strokeStyle = "#e69320";
      ctx.lineWidth = 2;
      ctx.strokeRect(faceBoxX - 3, y0 + 5, 74, 62);

      const faceCanvas = pickDukeFace(p);
      ctx.drawImage(faceCanvas, faceBoxX + 4, y0 + 14, 60, 50);
      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#ffbe33";
      ctx.textAlign = "center";
      ctx.fillText("DUKE", VIEW_W / 2, y0 + 13);

      const rx = VIEW_W / 2 + 46;
      ctx.fillStyle = "#151214";
      ctx.fillRect(rx, y0 + 10, VIEW_W - rx - 10, 54);
      ctx.strokeStyle = "#7a6a57";
      ctx.strokeRect(rx, y0 + 10, VIEW_W - rx - 10, 54);

      const wNames = ["PISTOL", "SHOTGUN", "RPG"];
      const wAmmo = [null, p.ammoShells, p.ammoRockets];

      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.fillStyle = "#ffb000";
      ctx.textAlign = "left";
      ctx.fillText(wNames[p.weapon], rx + 10, y0 + 25);

      ctx.font = "bold 29px 'Courier New', monospace";
      if (p.weapon === 0) {
        ctx.fillStyle = "#ffd866";
        ctx.fillText("INF", rx + 10, y0 + 55);
      } else {
        const val = wAmmo[p.weapon];
        ctx.fillStyle = val > 0 ? "#ffd866" : "#ff3b3b";
        ctx.fillText(String(val).padStart(3, "0"), rx + 10, y0 + 55);
      }

      ctx.font = "bold 11px 'Courier New', monospace";
      const wsY = y0 + 53;
      for (let i = 0; i < 3; i++) {
        const wx = rx + 88 + i * 26;
        const owned = p.weaponsOwned[i];
        const selected = p.weapon === i;
        ctx.fillStyle = selected ? "#e08e14" : owned ? "#3c352e" : "#1c191c";
        ctx.fillRect(wx, wsY - 14, 22, 17);
        ctx.strokeStyle = selected ? "#ffe8a8" : "#59504a";
        ctx.lineWidth = 1;
        ctx.strokeRect(wx, wsY - 14, 22, 17);
        ctx.fillStyle = selected ? "#120800" : owned ? "#f0e6d2" : "#5c5550";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), wx + 11, wsY);
      }

      const kx = VIEW_W - 46;
      const ky = y0 + 16;
      ctx.fillStyle = "#0f141c";
      ctx.fillRect(kx, ky, 26, 20);
      if (p.hasBlueKey) {
        ctx.drawImage(tex.sprites.blue_keycard, kx + 1, ky - 3, 24, 26);
        ctx.strokeStyle = "#00d4ff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(kx, ky, 26, 20);
      } else {
        ctx.strokeStyle = "#3d4859";
        ctx.lineWidth = 1;
        ctx.strokeRect(kx, ky, 26, 20);
        ctx.font = "bold 8px 'Courier New', monospace";
        ctx.fillStyle = "#4a5a70";
        ctx.textAlign = "center";
        ctx.fillText("KEY", kx + 13, ky + 13);
      }

      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.fillStyle = "#c4b9a6";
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

    function renderOverlays(state) {
      const p = state.player;

      ctx.textAlign = "left";
      ctx.font = "bold 12px 'Courier New', monospace";
      const maxMsgs = Math.min(3, state.messages.length);
      for (let i = 0; i < maxMsgs; i++) {
        const msg = state.messages[i];
        const alpha = Math.min(1, msg.timer);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
        ctx.fillRect(8, 8 + i * 17, ctx.measureText(msg.text).width + 10, 16);
        ctx.fillStyle = msg.color || "#f2e6c9";
        ctx.fillText(msg.text, 13, 20 + i * 17);
        ctx.restore();
      }

      let promptTopY = VIEW_H - 32;
      if (state.promptText && !p.dead) {
        ctx.font = "bold 13px 'Courier New', monospace";
        ctx.textAlign = "center";
        const tw = ctx.measureText(state.promptText).width + 20;
        ctx.fillStyle = "rgba(10, 12, 18, 0.88)";
        ctx.fillRect(VIEW_W / 2 - tw / 2, promptTopY, tw, 22);
        ctx.strokeStyle = "#5ef2ff";
        ctx.lineWidth = 1;
        ctx.strokeRect(VIEW_W / 2 - tw / 2, promptTopY, tw, 22);
        ctx.fillStyle = "#9ef7ff";
        ctx.fillText(state.promptText, VIEW_W / 2, promptTopY + 15);
      } else {
        promptTopY = VIEW_H - 8;
      }

      if (state.dukeLineTimer > 0 && state.dukeLine) {
        const alpha = Math.min(1, state.dukeLineTimer * 2);
        const by = Math.max(36, promptTopY - 28);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "bold 14px 'Courier New', monospace";
        ctx.textAlign = "center";
        const text = `"${state.dukeLine}"`;
        const tw = ctx.measureText(text).width + 28;
        ctx.fillStyle = "rgba(20, 10, 4, 0.88)";
        ctx.fillRect(VIEW_W / 2 - tw / 2, by, tw, 23);
        ctx.strokeStyle = "#ffb000";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(VIEW_W / 2 - tw / 2, by, tw, 23);
        ctx.fillStyle = "#ffdd77";
        ctx.fillText(text, VIEW_W / 2, by + 16);
        ctx.restore();
      }

      if (state.showMap) {
        renderAutomap(state);
      }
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
          } else if (c === 5) {
            ctx.fillStyle = "#33ff77";
          } else if (c === 10) {
            const d = findDoorAt(level.doors, x, y);
            ctx.fillStyle = d && d.open > 0.1 ? "#ff44ff" : "#4b4652";
          } else {
            ctx.fillStyle = "#595262";
          }
          ctx.fillRect(x0 + x * cellSize, y0 + y * cellSize, cellSize, cellSize);
        }
      }

      for (let i = 0; i < state.pickups.length; i++) {
        const pk = state.pickups[i];
        if (pk.taken) continue;
        if (pk.type === "blue_keycard") {
          ctx.fillStyle = "#00e5ff";
          ctx.fillRect(x0 + pk.x * cellSize - 2, y0 + pk.y * cellSize - 2, 4, 4);
        }
      }

      for (let i = 0; i < state.objects.length; i++) {
        const ob = state.objects[i];
        if (ob.type === "exit_terminal") {
          ctx.fillStyle = "#44ff88";
          ctx.fillRect(x0 + ob.x * cellSize - 2, y0 + ob.y * cellSize - 2, 5, 5);
        }
      }

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        ctx.fillStyle = e.type === "boss" ? "#ff00aa" : "#ff3333";
        ctx.fillRect(x0 + e.x * cellSize - 1.5, y0 + e.y * cellSize - 1.5, 3, 3);
      }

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

    function render(state) {
      render3D(state.level, state.player, state.renderSprites, state.renderParticles, state.dynamicLights);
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
