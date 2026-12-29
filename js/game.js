// Spiellogik, Waffen, Gegner-KI, Interaktionen & Partikel
window.DukeGame = (function () {
  const ENEMY_SPECS = {
    trooper: { hp: 45, speed: 1.55, radius: 0.3, scale: 0.86, score: 100, isPig: false },
    pigcop: { hp: 80, speed: 1.25, radius: 0.34, scale: 0.92, score: 200, isPig: true },
    boss: { hp: 200, speed: 1.05, radius: 0.42, scale: 1.05, score: 1000, isPig: false }
  };

  function createGame(callbacks) {
    const tex = window.DukeTextures.init();
    let state = null;

    function initState() {
      const level = window.DukeLevel.createLevel();

      const player = {
        x: level.playerStart.x,
        y: level.playerStart.y,
        dir: level.playerStart.dir,
        radius: 0.24,
        z: 0.5,
        velZ: 0,
        pitch: 0,
        bobPhase: 0,
        bobY: 0,
        walkBob: 0,
        hp: 100,
        armor: 25,
        dead: false,
        hasBlueKey: false,
        weaponsOwned: [true, false, false],
        weapon: 0, // 0=Pistol, 1=Shotgun, 2=RPG
        ammoShells: 0,
        ammoRockets: 0,
        fireCooldown: 0,
        muzzleFlash: 0,
        weaponRecoil: 0,
        shotgunPump: 0,
        weaponSwitchAnim: 0,
        switchDir: 0,
        bootTimer: 0,
        hurtFlash: 0,
        shake: 0,
        hurtFaceTimer: 0,
        fireFaceTimer: 0,
        grinTimer: 0,
        lookDir: 0,
        lookTimer: 0,
        hitMarkerTimer: 0,
        targetHint: null,
        targetEnemy: null
      };

      const enemies = level.enemies.map((e, idx) => {
        const spec = ENEMY_SPECS[e.type];
        return {
          id: idx + 1,
          type: e.type,
          x: e.x,
          y: e.y,
          radius: spec.radius,
          scale: spec.scale,
          hp: spec.hp,
          maxHp: spec.hp,
          speed: spec.speed,
          dead: false,
          state: "idle", // idle | chase | attack | pain
          alerted: false,
          wakeDelay: idx === 0 ? 0.8 : 0,
          attackCooldown: 0.8 + Math.random() * 0.7,
          animTimer: Math.random() * 2,
          painTimer: 0,
          hitBarTimer: 0,
          _visibleToPlayer: false,
          flashWhite: false,
          deathTimer: 0,
          attackFlash: 0,
          knockbackX: 0,
          knockbackY: 0,
          z: e.type === "boss" ? 0.25 : 0
        };
      });

      const objects = level.objects.map((o) => ({
        ...o,
        radius: o.type === "barrel" || o.type === "crate" ? 0.3 : 0.28,
        dead: false,
        bobPhase: Math.random() * Math.PI * 2,
        animTimer: 0,
        z: 0
      }));

      const pickups = level.pickups.map((pk) => ({
        ...pk,
        taken: false,
        bobPhase: Math.random() * Math.PI * 2,
        z: 0.08
      }));

      const doors = level.doors.map((d) => ({ ...d }));

      state = {
        level: {
          ...level,
          doors,
          alarmActive: true,
          time: 0
        },
        player,
        enemies,
        objects,
        pickups,
        projectiles: [],
        effects: [], // Explosionen, Blutspritzer, Leichen, Partikel
        messages: [],
        dukeLine: "",
        dukeLineTimer: 0,
        promptText: "",
        showMap: false,
        paused: false,
        gameOver: false,
        levelWon: false,
        renderSprites: [],
        renderParticles: [],
        dynamicLights: []
      };

      rebuildRenderSprites();
      rebuildDynamicLights();
      addMessage("GEGNER VOR DIR! [LMT / STRG] Schießen, [E] Benutzen", "#5ef2ff", 4.2);
      sayDuke("It's time to kick ass and chew bubble gum!");
      return state;
    }

    // ==================== HELFER: MELDUNGEN & DUKE-SPRÜCHE ====================
    function addMessage(text, color, duration) {
      state.messages.unshift({ text, color: color || "#f2e6c9", timer: duration || 3.0 });
      if (state.messages.length > 4) state.messages.pop();
    }

    function sayDuke(line, speakAloud) {
      state.dukeLine = line;
      state.dukeLineTimer = 3.6;
      if (speakAloud !== false) {
        window.DukeAudio.speakDuke(line);
      }
    }

    // ==================== KOLLISION & LINE OF SIGHT ====================
    function isSolidCell(cx, cy, ignoreSecret) {
      const lv = state.level;
      if (cx < 0 || cy < 0 || cx >= lv.mapW || cy >= lv.mapH) return true;
      const cell = lv.grid[cy][cx];
      if (cell === 0) return false;
      if (cell === 8 || cell === 9 || cell === 10) {
        for (let i = 0; i < lv.doors.length; i++) {
          const d = lv.doors[i];
          if (d.x === cx && d.y === cy) {
            if (ignoreSecret && d.type === "secret" && d.open < 0.05) return true;
            return d.open < 0.78;
          }
        }
        return true;
      }
      return true;
    }

    function collidesWithWorld(x, y, radius, ignoreEntity) {
      // 1. Wände & geschlossene Türen (Circle vs AABB)
      const minX = Math.floor(x - radius);
      const maxX = Math.floor(x + radius);
      const minY = Math.floor(y - radius);
      const maxY = Math.floor(y + radius);

      for (let cy = minY; cy <= maxY; cy++) {
        for (let cx = minX; cx <= maxX; cx++) {
          if (isSolidCell(cx, cy, false)) {
            const closestX = Math.max(cx, Math.min(x, cx + 1));
            const closestY = Math.max(cy, Math.min(y, cy + 1));
            const dx = x - closestX;
            const dy = y - closestY;
            if (dx * dx + dy * dy < radius * radius) return true;
          }
        }
      }

      // 2. Zerstörbare & feste Objekte (Fässer, Kisten, Toilette, Terminal)
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead || o === ignoreEntity) continue;
        if (o.type === "console") continue; // Wandkonsole blockiert Laufweg nicht unnötig
        const dx = x - o.x;
        const dy = y - o.y;
        const minDist = radius + o.radius;
        if (dx * dx + dy * dy < minDist * minDist) return true;
      }

      // 3. Lebende Gegner
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead || e === ignoreEntity) continue;
        const dx = x - e.x;
        const dy = y - e.y;
        const minDist = radius + e.radius;
        if (dx * dx + dy * dy < minDist * minDist) return true;
      }

      return false;
    }

    function moveEntity(ent, dx, dy, ignoreEntity) {
      if (!collidesWithWorld(ent.x + dx, ent.y, ent.radius, ignoreEntity)) {
        ent.x += dx;
      }
      if (!collidesWithWorld(ent.x, ent.y + dy, ent.radius, ignoreEntity)) {
        ent.y += dy;
      }
    }

    // Strahlprüfung im 2D-Grid (für Sichtlinie, Schüsse, Interaktionen)
    function hasLineOfSight(x1, y1, x2, y2, ignoreCellX, ignoreCellY) {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(2, Math.ceil(dist * 6));
      const dx = (x2 - x1) / steps;
      const dy = (y2 - y1) / steps;
      let cx = x1, cy = y1;
      for (let i = 1; i < steps; i++) {
        cx += dx;
        cy += dy;
        const gx = Math.floor(cx);
        const gy = Math.floor(cy);
        if (ignoreCellX !== undefined && gx === ignoreCellX && gy === ignoreCellY) continue;
        if (isSolidCell(gx, gy, false)) return false;
      }
      return true;
    }

    // Raycast gegen Wände für Projektil-Einschläge & Hit-Scan-Waffen
    function castWallRay(ox, oy, angle, maxDist) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let d = 0.08;
      while (d <= maxDist) {
        const px = ox + dx * d;
        const py = oy + dy * d;
        const gx = Math.floor(px);
        const gy = Math.floor(py);
        if (isSolidCell(gx, gy, false)) {
          return { hit: true, dist: d, x: px, y: py, gx, gy };
        }
        d += 0.07;
      }
      return { hit: false, dist: maxDist, x: ox + dx * maxDist, y: oy + dy * maxDist };
    }

    // ==================== TÜREN & INTERAKTIONEN (E-TASTE) ====================
    function findDoor(x, y) {
      for (let i = 0; i < state.level.doors.length; i++) {
        const d = state.level.doors[i];
        if (d.x === x && d.y === y) return d;
      }
      return null;
    }

    function openDoor(door, byPlayer) {
      const p = state.player;
      if (door.type === "blue" && !p.hasBlueKey) {
        if (byPlayer) {
          window.DukeAudio.playLocked();
          addMessage("VERRIEGELT — BLAUE KEYCARD BENÖTIGT!", "#4cc9ff", 2.5);
        }
        return false;
      }

      if (door.state === "closed" || door.state === "closing") {
        door.state = "opening";
        door.timer = 0;
        window.DukeAudio.playDoor();

        if (door.type === "blue" && byPlayer) {
          addMessage("BLAUE TÜR GEÖFFNET!", "#4cc9ff", 2.5);
          sayDuke("Come get some!");
        } else if (door.type === "secret" && byPlayer) {
          state.level.stats.secrets++;
          addMessage("GEHEIMNIS ENTDECKT! (+1 SECRET)", "#ff55ff", 3.5);
          window.DukeAudio.playKeycard();
          p.grinTimer = 2.2;
          sayDuke("Damn, I'm looking good!");
        }
        return true;
      }
      return true;
    }

    function findInteractTarget() {
      const p = state.player;
      const fx = Math.cos(p.dir);
      const fy = Math.sin(p.dir);
      let best = null;
      let bestScore = 999;

      // 1. Türen vor dem Spieler prüfen (inkl. Geheimtür!)
      for (let i = 0; i < state.level.doors.length; i++) {
        const d = state.level.doors[i];
        if (d.state === "open" || d.state === "opening") continue;
        const cx = d.x + 0.5;
        const cy = d.y + 0.5;
        const dx = cx - p.x;
        const dy = cy - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.85) continue;
        const dot = (dx * fx + dy * fy) / Math.max(0.01, dist);
        if (dot < 0.45) continue;
        // Normale/blaue Tür muss freie Sicht bis zur Türzelle haben
        if (d.type !== "secret" && !hasLineOfSight(p.x, p.y, cx, cy, d.x, d.y)) continue;

        const score = dist - dot * 0.8;
        if (score < bestScore) {
          bestScore = score;
          let label = "[E] Tür öffnen";
          if (d.type === "blue") {
            label = p.hasBlueKey ? "[E] Blaue Tür öffnen" : "Blaue Keycard benötigt!";
          } else if (d.type === "secret") {
            label = "[E] Wand untersuchen";
          }
          best = { kind: "door", door: d, label };
        }
      }

      // 2. Interaktive Objekte vor dem Spieler
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (!o.interactable || o.dead) continue;
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.85) continue;
        const dot = (dx * fx + dy * fy) / Math.max(0.01, dist);
        if (dot < 0.5) continue;
        if (!hasLineOfSight(p.x, p.y, o.x, o.y)) continue;

        const score = dist - dot * 0.9 - 0.3;
        if (score < bestScore) {
          bestScore = score;
          let label = "[E] Benutzen";
          if (o.type === "toilet") label = "[E] Toilette benutzen";
          else if (o.type === "jukebox") label = "[E] Jukebox anwerfen";
          else if (o.type === "console") label = o.active ? "[E] Konsole prüfen" : "[E] Schalter betätigen";
          else if (o.type === "exit_terminal") label = "[E] EXIT — LEVEL BEENDEN";
          best = { kind: "object", obj: o, label };
        }
      }

      return best;
    }

    function tryInteract() {
      const target = findInteractTarget();
      if (!target) return;

      const p = state.player;
      if (target.kind === "door") {
        openDoor(target.door, true);
        return;
      }

      const o = target.obj;
      if (o.type === "toilet") {
        window.DukeAudio.playToilet();
        o.flashTimer = 0.9;
        if (!o.used) {
          o.used = true;
          const before = p.hp;
          p.hp = Math.min(100, p.hp + 25);
          const healed = Math.round(p.hp - before);
          if (healed > 0) {
            addMessage(`Toilette benutzt! +${healed} HEALTH`, "#4eff88", 3.0);
          } else {
            addMessage("Toilette benutzt! Fühlst dich großartig.", "#4eff88", 2.5);
          }
          p.grinTimer = 1.8;
          sayDuke("Ahhh... much better!");
        } else {
          sayDuke("Ahhh... much better!");
        }
      } else if (o.type === "jukebox") {
        window.DukeAudio.playJukebox();
        o.boostTimer = 3.2;
        p.grinTimer = 1.5;
        addMessage("Duke-Rock läuft! (+5 HP Stimmung)", "#ff77cc", 2.5);
        p.hp = Math.min(100, p.hp + 5);
        sayDuke("Shake it, baby!");
      } else if (o.type === "console") {
        window.DukeAudio.playSwitch();
        if (!o.active) {
          o.active = true;
          if (o.id === "security_console") {
            state.level.alarmActive = false;
            p.armor = Math.min(100, p.armor + 15);
            addMessage("ALARM DEAKTIVIERT! +15 ARMOR", "#4eff88", 3.5);
            sayDuke("Piece of cake!");
          } else {
            p.hp = Math.min(100, p.hp + 15);
            p.ammoShells = Math.min(50, p.ammoShells + 8);
            addMessage("GEHEIMES TERMINAL AKTIVIERT! +15 HP, +8 SHELLS", "#4eff88", 3.5);
            sayDuke("Groovy!");
          }
        } else {
          addMessage("Terminal ist bereits aktiv.", "#b8c4d4", 2.0);
        }
      } else if (o.type === "exit_terminal") {
        const bossAlive = state.enemies.some((e) => e.type === "boss" && !e.dead);
        if (bossAlive) {
          window.DukeAudio.playLocked();
          addMessage("ZUGANG VERWEIGERT — BESIEGE ERST DEN OCTABRAIN!", "#ff4444", 3.5);
        } else {
          triggerLevelWin();
        }
      }
    }

    // ==================== WAFFEN & KAMPF ====================
    function switchWeapon(idx) {
      const p = state.player;
      if (idx < 0 || idx > 2) return;
      if (!p.weaponsOwned[idx]) {
        window.DukeAudio.playEmptyClick();
        addMessage(idx === 1 ? "Shotgun noch nicht gefunden!" : "RPG noch nicht gefunden!", "#ff9966", 2.0);
        return;
      }
      if (p.weapon === idx) return;
      p.weapon = idx;
      p.weaponSwitchAnim = 1.0;
      p.fireCooldown = Math.max(p.fireCooldown, 0.22);
      p.shotgunPump = 0;
      window.DukeAudio.playEmptyClick();
    }

    function tryFire() {
      const p = state.player;
      if (p.dead || p.fireCooldown > 0 || p.weaponSwitchAnim > 0.1 || p.bootTimer > 0) return;

      if (p.weapon === 0) {
        // M1911 Pistol
        p.fireCooldown = 0.27;
        p.muzzleFlash = 0.12;
        p.weaponRecoil = 1.0;
        p.fireFaceTimer = 0.25;
        window.DukeAudio.playPistol();
        performHitscanShot(p.dir, 0.015, 1, 24, 14.0);
        alertEnemiesInRange(8.0);
      } else if (p.weapon === 1) {
        // Shotgun
        if (p.ammoShells <= 0) {
          window.DukeAudio.playEmptyClick();
          addMessage("KEINE SHOTGUN-MUNITION!", "#ff5555", 2.0);
          switchWeapon(0);
          return;
        }
        p.ammoShells--;
        p.fireCooldown = 0.85;
        p.muzzleFlash = 0.16;
        p.weaponRecoil = 1.35;
        p.shotgunPump = 0.42;
        p.shake = Math.max(p.shake, 0.35);
        p.fireFaceTimer = 0.45;
        window.DukeAudio.playShotgun();
        performHitscanShot(p.dir, 0.13, 7, 16, 10.0);
        alertEnemiesInRange(11.0);
      } else if (p.weapon === 2) {
        // RPG Raketenwerfer
        if (p.ammoRockets <= 0) {
          window.DukeAudio.playEmptyClick();
          addMessage("KEINE RAKETEN!", "#ff5555", 2.0);
          switchWeapon(p.weaponsOwned[1] ? 1 : 0);
          return;
        }
        p.ammoRockets--;
        p.fireCooldown = 0.95;
        p.muzzleFlash = 0.18;
        p.weaponRecoil = 1.5;
        p.shake = Math.max(p.shake, 0.55);
        p.fireFaceTimer = 0.4;
        window.DukeAudio.playRPG();
        spawnPlayerRocket();
        alertEnemiesInRange(13.0);
      }
    }

    function tryBoot() {
      const p = state.player;
      if (p.dead || p.bootTimer > 0 || p.fireCooldown > 0.15) return;
      p.bootTimer = 0.28;
      p.weaponRecoil = 0.5;
      window.DukeAudio.playBoot();

      const fx = Math.cos(p.dir);
      const fy = Math.sin(p.dir);

      // Kisten in Reichweite zertreten
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead || (o.type !== "crate" && o.type !== "barrel")) continue;
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 1.55 && (dx * fx + dy * fy) / Math.max(0.01, dist) > 0.55) {
          if (hasLineOfSight(p.x, p.y, o.x, o.y)) {
            damageObject(o, 26);
            return;
          }
        }
      }

      // Gegner treten & zurückstoßen
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 1.65 && (dx * fx + dy * fy) / Math.max(0.01, dist) > 0.5) {
          if (hasLineOfSight(p.x, p.y, e.x, e.y)) {
            e.knockbackX += (dx / Math.max(0.01, dist)) * 4.5;
            e.knockbackY += (dy / Math.max(0.01, dist)) * 4.5;
            damageEnemy(e, 26);
            addMessage("MIGHTY BOOT!", "#ffb000", 1.2);
            return;
          }
        }
      }
    }

    // Hit-Scan-Schuss mit mehreren Pellets (Pistole = 1, Shotgun = 7)
    function performHitscanShot(baseAngle, spread, pellets, damagePerPellet, maxRange) {
      const p = state.player;
      const enemyHits = new Map();
      const objHits = new Map();

      for (let k = 0; k < pellets; k++) {
        const angle = baseAngle + (Math.random() * 2 - 1) * spread;
        const wallHit = castWallRay(p.x, p.y, angle, maxRange);
        let maxD = wallHit.dist;
        let hitSomething = false;

        const rdx = Math.cos(angle);
        const rdy = Math.sin(angle);

        // Gegner entlang des Strahls prüfen
        for (let i = 0; i < state.enemies.length; i++) {
          const e = state.enemies[i];
          if (e.dead) continue;
          const vx = e.x - p.x;
          const vy = e.y - p.y;
          const proj = vx * rdx + vy * rdy;
          if (proj <= 0.1 || proj >= maxD) continue;

          // Perpendikular-Abstand zum Strahl
          const perp = Math.abs(vx * rdy - vy * rdx);
          const hitRadius = e.radius * 1.5;
          if (perp <= hitRadius) {
            maxD = proj;
            hitSomething = true;
            const falloff = Math.max(0.4, 1.0 - (proj / maxRange) * 0.55);
            enemyHits.set(e, (enemyHits.get(e) || 0) + Math.round(damagePerPellet * falloff));
          }
        }

        // Zerstörbare Objekte (Fässer & Kisten) entlang des Strahls prüfen
        for (let i = 0; i < state.objects.length; i++) {
          const o = state.objects[i];
          if (o.dead || (o.type !== "barrel" && o.type !== "crate")) continue;
          const vx = o.x - p.x;
          const vy = o.y - p.y;
          const proj = vx * rdx + vy * rdy;
          if (proj <= 0.1 || proj >= maxD) continue;
          const perp = Math.abs(vx * rdy - vy * rdx);
          const hitRadius = o.radius * 1.4;
          if (perp <= hitRadius) {
            maxD = proj;
            hitSomething = true;
            objHits.set(o, (objHits.get(o) || 0) + damagePerPellet);
          }
        }

        // Einschussloch an der Wand hinterlassen, wenn frei auf die Wand geschossen
        if (!hitSomething && wallHit.hit && k < 2) {
          const bx = wallHit.x - rdx * 0.14;
          const by = wallHit.y - rdy * 0.14;
          state.effects.push({
            kind: "bullet_hole",
            x: bx,
            y: by,
            z: 0.42 + (Math.random() - 0.5) * 0.14,
            scale: 0.22,
            life: 8.0,
            maxLife: 8.0
          });
        }
      }

      enemyHits.forEach((dmg, e) => {
        damageEnemy(e, dmg);
      });
      objHits.forEach((dmg, o) => {
        damageObject(o, dmg);
      });
    }

    function alertEnemiesInRange(range) {
      const p = state.player;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead || e.alerted) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= range && hasLineOfSight(e.x, e.y, p.x, p.y)) {
          e.alerted = true;
          e.state = "chase";
        }
      }
    }

    function damageEnemy(e, dmg) {
      if (e.dead) return;
      e.hp -= dmg;
      e.alerted = true;
      e.flashWhite = true;
      e.painTimer = 0.16;
      e.hitBarTimer = 2.6;
      e.state = "pain";
      state.player.hitMarkerTimer = 0.22;

      // Blut-Partikel
      spawnBurst(e.x, e.y, "#c91422", 6);

      if (e.hp <= 0) {
        killEnemy(e);
      } else {
        window.DukeAudio.playEnemyHit();
      }
    }

    function killEnemy(e) {
      e.dead = true;
      e.hp = 0;
      e.deathTimer = 0.8;
      state.level.stats.kills++;
      window.DukeAudio.playEnemyDie(e.type === "pigcop");
      spawnBurst(e.x, e.y, "#a80f1c", 10);
      spawnGroundDecal(e.x, e.y, "blood_splat");

      if (e.type === "boss") {
        pShake(0.7);
        spawnExplosionVisual(e.x, e.y);
        addMessage("OCTABRAIN BESIEGT! GEHE ZUM EXIT-TERMINAL!", "#4eff88", 5.0);
        state.player.grinTimer = 3.0;
        sayDuke("Blow it out your ass!");
      } else {
        // Gelegentlich Munition droppen
        if (Math.random() < 0.4) {
          state.pickups.push({
            type: "shells",
            x: e.x,
            y: e.y,
            amount: 4,
            taken: false,
            bobPhase: 0,
            z: 0.06
          });
        }
      }
    }

    function damageObject(o, dmg) {
      if (o.dead) return;
      o.hp -= dmg;
      spawnBurst(o.x, o.y, o.type === "barrel" ? "#ffaa00" : "#a86b35", 4);
      if (o.hp <= 0) {
        if (o.type === "barrel") {
          explodeBarrel(o);
        } else if (o.type === "crate") {
          breakCrate(o);
        }
      }
    }

    function breakCrate(o) {
      o.dead = true;
      spawnBurst(o.x, o.y, "#9e6432", 8);
      window.DukeAudio.playBoot();
      spawnGroundDecal(o.x, o.y, "crate_broken", 30);
      if (o.drop && o.drop !== "none") {
        state.pickups.push({
          type: o.drop,
          x: o.x,
          y: o.y,
          amount: o.drop === "medkit" ? 20 : 8,
          taken: false,
          bobPhase: 0,
          z: 0.06
        });
      }
    }

    // ==================== EXPLOSIONEN & PROJEKTILE ====================
    function spawnPlayerRocket() {
      const p = state.player;
      const dx = Math.cos(p.dir);
      const dy = Math.sin(p.dir);
      state.projectiles.push({
        owner: "player",
        type: "rocket",
        x: p.x + dx * 0.45,
        y: p.y + dy * 0.45,
        vx: dx * 8.5,
        vy: dy * 8.5,
        z: 0.36,
        scale: 0.22,
        dmg: 110,
        splashRadius: 3.1,
        life: 3.5
      });
    }

    function spawnEnemyProjectile(e, angle, isOcta) {
      const speed = isOcta ? 5.2 : 4.2;
      state.projectiles.push({
        owner: "enemy",
        type: isOcta ? "octaball" : "plasma_ball",
        x: e.x + Math.cos(angle) * 0.4,
        y: e.y + Math.sin(angle) * 0.4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        z: isOcta ? 0.34 : 0.28,
        scale: isOcta ? 0.22 : 0.16,
        dmg: isOcta ? 20 : 13,
        life: 4.0
      });
      window.DukeAudio.playPlasma();
    }

    function explodeBarrel(barrel) {
      barrel.dead = true;
      triggerExplosion(barrel.x, barrel.y, 2.9, 95, false);
      spawnBurst(barrel.x, barrel.y, "#ffbb22", 10);
      spawnBurst(barrel.x, barrel.y, "#ff5500", 8);
      spawnBurst(barrel.x, barrel.y, "#495057", 6);
      spawnGroundDecal(barrel.x, barrel.y, "scorch", 60);
    }

    function triggerExplosion(ex, ey, radius, maxDmg, damagePlayer) {
      window.DukeAudio.playExplosion();
      spawnExplosionVisual(ex, ey);
      spawnBurst(ex, ey, "#ff9911", 12);
      spawnBurst(ex, ey, "#ffe066", 8);
      spawnBurst(ex, ey, "#5c636b", 6);
      spawnGroundDecal(ex, ey, "scorch", 60);

      const p = state.player;
      const pd = Math.hypot(p.x - ex, p.y - ey);
      if (pd < radius + 1.2) {
        p.shake = Math.max(p.shake, Math.max(0.25, 1.0 - pd / (radius + 1.2)));
      }
      if (damagePlayer && !p.dead && pd < radius) {
        const dmg = Math.round(maxDmg * (1 - (pd / radius) * 0.75));
        if (dmg > 2) damagePlayerFn(dmg);
      }

      // Gegner im Radius treffen
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        const d = Math.hypot(e.x - ex, e.y - ey);
        if (d < radius && hasLineOfSight(ex, ey, e.x, e.y)) {
          const dmg = Math.round(maxDmg * (1 - (d / radius) * 0.75));
          if (dmg > 4) damageEnemy(e, dmg);
        }
      }

      // Kettenreaktion: Fässer & Kisten im Radius treffen
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead || (o.type !== "barrel" && o.type !== "crate")) continue;
        const d = Math.hypot(o.x - ex, o.y - ey);
        if (d < radius && hasLineOfSight(ex, ey, o.x, o.y)) {
          damageObject(o, 50);
        }
      }

      alertEnemiesInRange(10.0);
    }

    // ==================== SPIELER SCHADEN & TOD ====================
    function damagePlayerFn(dmg) {
      const p = state.player;
      if (p.dead || state.levelWon) return;

      // Rüstung schluckt 50% des Schadens (wie Duke Nukem 3D!)
      let remaining = dmg;
      if (p.armor > 0) {
        const absorbed = Math.min(p.armor, Math.ceil(dmg * 0.5));
        p.armor -= absorbed;
        remaining -= absorbed;
      }
      p.hp = Math.max(0, p.hp - remaining);
      p.hurtFlash = Math.min(1.0, p.hurtFlash + 0.55);
      p.hurtFaceTimer = 0.55;
      p.shake = Math.max(p.shake, 0.35);
      window.DukeAudio.playHurt();

      if (p.hp <= 0) {
        p.dead = true;
        p.hp = 0;
        window.DukeAudio.playEnemyDie(true);
        if (callbacks.onGameOver) callbacks.onGameOver();
      }
    }

    function pShake(val) {
      state.player.shake = Math.max(state.player.shake, val);
    }

    function triggerLevelWin() {
      state.levelWon = true;
      state.player.grinTimer = 5.0;
      window.DukeAudio.playLevelWin();
      sayDuke("Hail to the king, baby!");
      setTimeout(() => {
        if (callbacks.onLevelWin && state && state.levelWon) {
          callbacks.onLevelWin(state.level.stats);
        }
      }, 700);
    }

    // ==================== PARTIKEL & DEKALS ====================
    function spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 2.4;
        state.effects.push({
          kind: "particle",
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          z: 0.25 + Math.random() * 0.42,
          vz: 0.8 + Math.random() * 1.6,
          color,
          size: 1 + Math.floor(Math.random() * 2),
          life: 0.32 + Math.random() * 0.35,
          maxLife: 0.68
        });
      }
    }

    function spawnExplosionVisual(x, y) {
      state.effects.push({
        kind: "explosion",
        x,
        y,
        z: 0.12,
        scale: 1.25,
        life: 0.45,
        maxLife: 0.45,
        fullbright: true
      });
    }

    function spawnGroundDecal(x, y, type, duration) {
      state.effects.push({
        kind: "decal",
        x,
        y,
        z: 0,
        scale: type === "crate_broken" ? 0.55 : 0.72,
        spriteKey: type,
        life: duration || 9999,
        maxLife: duration || 9999
      });
    }

    // ==================== GEGNER-KI ====================
    function updateEnemies(dt) {
      const p = state.player;

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        e.animTimer += dt;

        if (e.dead) {
          continue;
        }

        if (e.hitBarTimer > 0) e.hitBarTimer -= dt;
        if (e.wakeDelay > 0) {
          e.wakeDelay -= dt;
          continue;
        }

        // Knockback abbauen
        if (Math.abs(e.knockbackX) > 0.05 || Math.abs(e.knockbackY) > 0.05) {
          moveEntity(e, e.knockbackX * dt, e.knockbackY * dt, e);
          e.knockbackX *= Math.max(0, 1 - dt * 8);
          e.knockbackY *= Math.max(0, 1 - dt * 8);
        }

        if (e.painTimer > 0) {
          e.painTimer -= dt;
          if (e.painTimer <= 0) {
            e.flashWhite = false;
            e.state = "chase";
          }
          continue;
        }

        if (e.attackFlash > 0) e.attackFlash -= dt;
        if (e.attackCooldown > 0) e.attackCooldown -= dt;

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy);
        const los = !p.dead && dist < 14.0 && hasLineOfSight(e.x, e.y, p.x, p.y);

        if (!e.alerted && los && dist < 11.5) {
          e.alerted = true;
          e.state = "chase";
        }

        if (!e.alerted || p.dead) continue;

        // Schießen wenn Sichtkontakt
        const attackRange = e.type === "boss" ? 10.5 : e.type === "pigcop" ? 7.5 : 9.0;
        if (los && dist < attackRange && e.attackCooldown <= 0) {
          e.state = "attack";
          e.attackFlash = 0.24;

          const aimAngle = Math.atan2(dy, dx);
          if (e.type === "boss") {
            spawnEnemyProjectile(e, aimAngle, true);
            if (e.hp < e.maxHp * 0.5) {
              // Wenn Boss unter 50% HP: Doppel-Schuss!
              spawnEnemyProjectile(e, aimAngle - 0.22, true);
              spawnEnemyProjectile(e, aimAngle + 0.22, true);
            }
            e.attackCooldown = 1.65;
          } else if (e.type === "pigcop") {
            // Pig Cop schießt mit Schrotflinte (Nah-/Mitteldistanz!)
            if (dist < 4.8) {
              // Direkter spürbarer Schrot-Treffer + sichtbares Mündungsfeuer
              spawnBurst(e.x + (dx / dist) * 0.4, e.y + (dy / dist) * 0.4, "#ffaa22", 6);
              window.DukeAudio.playShotgun();
              const dmg = Math.round(Math.max(7, 22 - dist * 2.6));
              damagePlayerFn(dmg);
            } else {
              spawnEnemyProjectile(e, aimAngle + (Math.random() - 0.5) * 0.08, false);
            }
            e.attackCooldown = 1.85 + Math.random() * 0.55;
          } else {
            spawnEnemyProjectile(e, aimAngle + (Math.random() - 0.5) * 0.08, false);
            e.attackCooldown = 1.55 + Math.random() * 0.65;
          }
          continue;
        }

        // Verfolgung (Chase)
        e.state = "chase";
        if (dist > 1.15) {
          const desiredX = dx / Math.max(0.01, dist);
          const desiredY = dy / Math.max(0.01, dist);
          const stepX = desiredX * e.speed * dt;
          const stepY = desiredY * e.speed * dt;

          // Vorwärts bewegen; wenn blockiert, seitlich ausweichen
          const oldX = e.x, oldY = e.y;
          moveEntity(e, stepX, stepY, e);
          if (Math.hypot(e.x - oldX, e.y - oldY) < 0.002) {
            // Versuch seitlich auszuweichen
            const side = (e.id % 2 === 0 ? 1 : -1);
            moveEntity(e, -desiredY * e.speed * dt * side, desiredX * e.speed * dt * side, e);
          }
        }
      }
    }

    // ==================== PROJEKTILE UPDATE ====================
    function updateProjectiles(dt) {
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const pr = state.projectiles[i];
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.life -= dt;

        let remove = pr.life <= 0;

        // Wandeinschlag prüfen
        if (!remove && isSolidCell(Math.floor(pr.x), Math.floor(pr.y), false)) {
          remove = true;
          if (pr.type === "rocket") {
            triggerExplosion(pr.x - pr.vx * 0.04, pr.y - pr.vy * 0.04, pr.splashRadius, pr.dmg, true);
          } else {
            spawnBurst(pr.x, pr.y, pr.type === "octaball" ? "#00ffff" : "#ff5500", 4);
          }
        }

        if (!remove && pr.owner === "player") {
          // Gegner treffen
          for (let j = 0; j < state.enemies.length; j++) {
            const e = state.enemies[j];
            if (e.dead) continue;
            if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.radius + 0.25) {
              remove = true;
              triggerExplosion(pr.x, pr.y, pr.splashRadius, pr.dmg, true);
              break;
            }
          }
          // Fässer & Kisten treffen
          if (!remove) {
            for (let j = 0; j < state.objects.length; j++) {
              const o = state.objects[j];
              if (o.dead || (o.type !== "barrel" && o.type !== "crate")) continue;
              if (Math.hypot(o.x - pr.x, o.y - pr.y) < o.radius + 0.25) {
                remove = true;
                triggerExplosion(pr.x, pr.y, pr.splashRadius, pr.dmg, true);
                break;
              }
            }
          }
        } else if (!remove && pr.owner === "enemy") {
          const p = state.player;
          if (!p.dead && Math.hypot(p.x - pr.x, p.y - pr.y) < p.radius + 0.28) {
            remove = true;
            damagePlayerFn(pr.dmg);
            spawnBurst(pr.x, pr.y, pr.type === "octaball" ? "#00ffff" : "#ff4400", 6);
          }
        }

        if (remove) state.projectiles.splice(i, 1);
      }
    }

    // ==================== PICKUPS ====================
    function updatePickups(dt) {
      const p = state.player;
      for (let i = 0; i < state.pickups.length; i++) {
        const pk = state.pickups[i];
        if (pk.taken) continue;
        pk.bobPhase += dt * 3.0;
        pk.z = 0.08 + Math.sin(pk.bobPhase) * 0.05;

        if (p.dead) continue;
        if (Math.hypot(p.x - pk.x, p.y - pk.y) > 0.62) continue;

        let picked = false;
        if (pk.type === "medkit") {
          if (p.hp < 100) {
            p.hp = Math.min(100, p.hp + (pk.amount || 25));
            addMessage(`MEDKIT: +${pk.amount || 25} HEALTH`, "#4eff88", 2.2);
            picked = true;
          }
        } else if (pk.type === "armor") {
          if (p.armor < 100) {
            p.armor = Math.min(100, p.armor + (pk.amount || 50));
            addMessage(`TAKTISCHE RÜSTUNG: +${pk.amount || 50} ARMOR`, "#4eff88", 2.2);
            picked = true;
          }
        } else if (pk.type === "shells") {
          if (p.ammoShells < 50) {
            p.ammoShells = Math.min(50, p.ammoShells + (pk.amount || 10));
            addMessage(`SHOTGUN-PATRONEN: +${pk.amount || 10}`, "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "rockets") {
          if (p.ammoRockets < 25) {
            p.ammoRockets = Math.min(25, p.ammoRockets + (pk.amount || 4));
            addMessage(`RPG-RAKETEN: +${pk.amount || 4}`, "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "shotgun") {
          if (!p.weaponsOwned[1]) {
            p.weaponsOwned[1] = true;
            p.weapon = 1;
            p.weaponSwitchAnim = 0.8;
            p.ammoShells = Math.min(50, p.ammoShells + 12);
            addMessage("SHOTGUN GEFUNDEN! [Taste 2]", "#ffb000", 3.0);
            sayDuke("Come get some!");
            picked = true;
          } else if (p.ammoShells < 50) {
            p.ammoShells = Math.min(50, p.ammoShells + 10);
            addMessage("+10 SHOTGUN-PATRONEN", "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "rpg") {
          if (!p.weaponsOwned[2]) {
            p.weaponsOwned[2] = true;
            p.weapon = 2;
            p.weaponSwitchAnim = 0.8;
            p.ammoRockets = Math.min(25, p.ammoRockets + 4);
            addMessage("RPG-RAKETENWERFER GEFUNDEN! [Taste 3]", "#ff6622", 3.2);
            sayDuke("Blow it out your ass!");
            picked = true;
          } else if (p.ammoRockets < 25) {
            p.ammoRockets = Math.min(25, p.ammoRockets + 4);
            addMessage("+4 RPG-RAKETEN", "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "blue_keycard") {
          p.hasBlueKey = true;
          p.armor = Math.min(100, p.armor + 10);
          p.grinTimer = 2.5;
          addMessage("BLAUE KEYCARD ERHALTEN! Öffnet die Blaue Tür im Norden.", "#00d4ff", 4.5);
          sayDuke("I've got the key, baby!");
          picked = true;
        }

        if (picked) {
          pk.taken = true;
          state.level.stats.items++;
          window.DukeAudio.playWeaponPickup();
        }
      }
    }

    // ==================== TÜREN & EFFEKTE UPDATE ====================
    function updateDoors(dt) {
      const p = state.player;
      for (let i = 0; i < state.level.doors.length; i++) {
        const d = state.level.doors[i];

        // Automatisches Öffnen bei nahem Kontakt (außer Blaue Tür & Geheimtür!)
        if (d.type === "normal" && d.state === "closed") {
          const dist = Math.hypot(p.x - (d.x + 0.5), p.y - (d.y + 0.5));
          if (dist < 1.25) {
            openDoor(d, false);
          }
        }

        if (d.state === "opening") {
          d.open += dt * 1.45;
          if (d.open >= 1) {
            d.open = 1;
            d.state = "open";
            d.timer = 4.2;
          }
        } else if (d.state === "open" && d.autoClose) {
          d.timer -= dt;
          // Nicht schließen, wenn Spieler oder Gegner in der Tür steht
          const playerInDoor = Math.hypot(p.x - (d.x + 0.5), p.y - (d.y + 0.5)) < 0.72;
          if (d.timer <= 0 && !playerInDoor) {
            d.state = "closing";
            window.DukeAudio.playDoor();
          }
        } else if (d.state === "closing") {
          d.open -= dt * 1.25;
          if (d.open <= 0) {
            d.open = 0;
            d.state = "closed";
          }
        }
      }
    }

    function updateEffects(dt) {
      for (let i = state.effects.length - 1; i >= 0; i--) {
        const ef = state.effects[i];
        ef.life -= dt;
        if (ef.life <= 0) {
          state.effects.splice(i, 1);
          continue;
        }
        if (ef.kind === "particle") {
          ef.x += ef.vx * dt;
          ef.y += ef.vy * dt;
          ef.z = Math.max(0, ef.z + ef.vz * dt);
          ef.vz -= 4.5 * dt;
        }
      }
      // Kurze Lichtblitze an interaktiven Objekten abklingen lassen
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.flashTimer > 0) o.flashTimer -= dt;
        if (o.boostTimer > 0) o.boostTimer -= dt;
      }
    }

    // ==================== SPIELER-BEWEGUNG ====================
    function updatePlayer(dt, input) {
      const p = state.player;
      if (p.dead) return;

      // Drehung (Maus horizontal + Pfeiltasten links/rechts)
      const turnSpd = 2.4;
      let turnDelta = 0;
      if (input.left) turnDelta -= turnSpd * dt;
      if (input.right) turnDelta += turnSpd * dt;
      turnDelta += input.mouseDeltaX * 0.0026;

      if (Math.abs(turnDelta) > 0.001) {
        p.dir += turnDelta;
        p.lookDir = turnDelta < 0 ? -1 : 1;
        p.lookTimer = 0.45;
      }

      // Vertikales Umsehen (Maus Y + PageUp/PageDown)
      if (input.mouseDeltaY) {
        p.pitch = Math.max(-85, Math.min(85, p.pitch - input.mouseDeltaY * 0.45));
      }
      if (input.lookUp) p.pitch = Math.min(85, p.pitch + 90 * dt);
      if (input.lookDown) p.pitch = Math.max(-85, p.pitch - 90 * dt);

      // Bewegung (WASD / Pfeiltasten hoch-runter)
      const forward = (input.up ? 1 : 0) - (input.down ? 1 : 0);
      const strafe = (input.strafeRight ? 1 : 0) - (input.strafeLeft ? 1 : 0);
      const crouching = !!input.crouch;
      const sprinting = !!input.sprint && !crouching;

      const speed = crouching ? 1.85 : sprinting ? 4.1 : 2.85;
      let moving = false;

      if (forward !== 0 || strafe !== 0) {
        const len = Math.hypot(forward, strafe);
        const f = forward / len;
        const s = strafe / len;
        const dx = (Math.cos(p.dir) * f - Math.sin(p.dir) * s) * speed * dt;
        const dy = (Math.sin(p.dir) * f + Math.cos(p.dir) * s) * speed * dt;
        const oldX = p.x, oldY = p.y;
        moveEntity(p, dx, dy, null);
        if (Math.hypot(p.x - oldX, p.y - oldY) > 0.002) {
          moving = true;
        }
      }

      // Gehen-Bobbing (wie Duke3D)
      if (moving) {
        p.bobPhase += dt * (sprinting ? 13 : 9.5);
        p.walkBob += (1 - p.walkBob) * Math.min(1, dt * 10);
      } else {
        p.walkBob += (0 - p.walkBob) * Math.min(1, dt * 10);
        p.bobY += (0 - p.bobY) * Math.min(1, dt * 10);
      }

      // Springen & Ducken (vertikale Augenhöhe)
      const targetEye = crouching ? 0.32 : 0.5;
      if (input.jump && p.z <= targetEye + 0.01 && p.velZ <= 0.01) {
        p.velZ = 3.4;
      }
      if (p.velZ !== 0 || p.z > targetEye) {
        p.z += p.velZ * dt;
        p.velZ -= 9.8 * dt;
        if (p.z <= targetEye) {
          p.z = targetEye;
          p.velZ = 0;
        }
      } else {
        p.z += (targetEye - p.z) * Math.min(1, dt * 10);
      }
      if (moving) {
        p.bobY = Math.sin(p.bobPhase * 2) * (crouching ? 1.2 : 2.2) * p.walkBob;
      }

      // Waffen-Buttons
      if (input.fire) tryFire();

      // Timer aktualisieren
      if (p.fireCooldown > 0) p.fireCooldown -= dt;
      if (p.muzzleFlash > 0) p.muzzleFlash -= dt;
      if (p.shotgunPump > 0) p.shotgunPump -= dt;
      if (p.bootTimer > 0) p.bootTimer -= dt;
      if (p.weaponRecoil > 0) p.weaponRecoil = Math.max(0, p.weaponRecoil - dt * 5.5);
      if (p.weaponSwitchAnim > 0) p.weaponSwitchAnim = Math.max(0, p.weaponSwitchAnim - dt * 3.8);
      if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt * 2.0);
      if (p.shake > 0) p.shake = Math.max(0, p.shake - dt * 2.2);
      if (p.hurtFaceTimer > 0) p.hurtFaceTimer -= dt;
      if (p.fireFaceTimer > 0) p.fireFaceTimer -= dt;
      if (p.grinTimer > 0) p.grinTimer -= dt;
      if (p.lookTimer > 0) p.lookTimer -= dt;
      if (p.hitMarkerTimer > 0) p.hitMarkerTimer -= dt;
    }

    // ==================== RENDER-LISTE BAUEN ====================
    function rebuildRenderSprites() {
      const arr = [];
      const sprites = tex.sprites;

      // 1. Boden-Dekals (Blut, Einschusslöcher, zerbrochene Kisten)
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "decal") {
          arr.push({
            x: ef.x,
            y: ef.y,
            z: 0,
            scale: ef.scale,
            canvas: sprites[ef.spriteKey] || sprites.scorch,
            fullbright: false
          });
        } else if (ef.kind === "bullet_hole") {
          arr.push({
            x: ef.x,
            y: ef.y,
            z: ef.z,
            scale: ef.scale,
            canvas: sprites.bullet_hole,
            fullbright: false
          });
        }
      }

      // 2. Tote Gegner (Leichen bleiben liegen!)
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) {
          arr.push({
            x: e.x,
            y: e.y,
            z: 0,
            scale: e.scale * 0.65,
            canvas: sprites[e.type].dead,
            fullbright: false
          });
        }
      }

      // 3. Aktive Gegner
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        let frame;
        if (e.attackFlash > 0) frame = sprites[e.type].attack;
        else if (e.type === "boss") frame = Math.floor(e.animTimer * 4) % 2 === 0 ? sprites.boss.float0 : sprites.boss.float1;
        else frame = Math.floor(e.animTimer * 5) % 2 === 0 ? sprites[e.type].walk0 : sprites[e.type].walk1;

        arr.push({
          x: e.x,
          y: e.y,
          z: e.type === "boss" ? 0.22 + Math.sin(e.animTimer * 3) * 0.05 : 0,
          scale: e.scale,
          canvas: frame,
          flashWhite: e.flashWhite,
          fullbright: false
        });
      }

      // 4. Objekte (Fässer, Kisten, Toilette, Konsolen, Jukebox, Exit)
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        let canvas = sprites[o.type];
        if (o.type === "crate" && o.dead) canvas = sprites.crate_broken;
        else if (o.type === "barrel" && o.dead) continue;
        else if (o.type === "console") canvas = o.active ? sprites.console_on : sprites.console_off;
        if (!canvas) continue;
        arr.push({
          x: o.x,
          y: o.y,
          z: 0,
          scale: o.type === "exit_terminal" ? 1.05 : o.type === "toilet" ? 0.85 : 0.82,
          canvas,
          fullbright: o.type === "exit_terminal" || o.type === "jukebox"
        });
      }

      // 5. Pickups
      for (let i = 0; i < state.pickups.length; i++) {
        const pk = state.pickups[i];
        if (pk.taken) continue;
        const canvas = sprites[pk.type];
        if (!canvas) continue;
        arr.push({
          x: pk.x,
          y: pk.y,
          z: pk.z,
          scale: pk.type === "blue_keycard" ? 0.62 : pk.type === "rpg" || pk.type === "shotgun" ? 0.72 : 0.58,
          canvas,
          fullbright: pk.type === "blue_keycard"
        });
      }

      // 6. Projektile
      for (let i = 0; i < state.projectiles.length; i++) {
        const pr = state.projectiles[i];
        const canvas = sprites[pr.type];
        if (!canvas) continue;
        arr.push({
          x: pr.x,
          y: pr.y,
          z: pr.z,
          scale: pr.scale,
          canvas,
          fullbright: true
        });
      }

      // 7. Explosionen
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "explosion") {
          const t = 1 - ef.life / ef.maxLife;
          const key = t < 0.33 ? "explosion0" : t < 0.66 ? "explosion1" : "explosion2";
          arr.push({
            x: ef.x,
            y: ef.y,
            z: ef.z,
            scale: ef.scale * (0.8 + t * 0.5),
            canvas: sprites[key],
            fullbright: true
          });
        }
      }

      // 8. 3D-Partikel (Blut, Funken, Splitter)
      const parts = [];
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "particle") parts.push(ef);
      }
      state.renderParticles = parts;
      state.renderSprites = arr;
      rebuildDynamicLights();
    }

    // ==================== DYNAMISCHE LICHTER SAMMELN ====================
    function rebuildDynamicLights() {
      const lights = [];
      const lv = state.level;
      const p = state.player;
      const t = lv.time;

      // 1. Stationäre Raumlichter (Neon, Deckenlampen, Security-Alarm, Keycard, Exit)
      const statics = lv.staticLights || [];
      for (let i = 0; i < statics.length; i++) {
        const sl = statics[i];
        if (sl.alarmOnly && !lv.alarmActive) continue;
        if (sl.alarmOffOnly && lv.alarmActive) continue;
        if (sl.keycardGlow) {
          const kc = state.pickups.find(pk => pk.type === "blue_keycard");
          if (!kc || kc.taken) continue;
        }
        let inten = sl.intensity;
        if (sl.pulseSpeed) {
          inten *= 0.78 + 0.22 * Math.sin(t * sl.pulseSpeed + i * 1.3);
        }
        lights.push({
          x: sl.x,
          y: sl.y,
          z: sl.z,
          radius: sl.radius,
          r: sl.r,
          g: sl.g,
          b: sl.b,
          intensity: inten
        });
      }

      // 2. Mündungsfeuer des Spielers (dynamischer Lichtblitz direkt vor der Waffe!)
      if (p.muzzleFlash > 0) {
        const boost = Math.min(1.25, p.muzzleFlash * 8.5);
        lights.push({
          x: p.x + Math.cos(p.dir) * 0.55,
          y: p.y + Math.sin(p.dir) * 0.55,
          z: p.z,
          radius: p.weapon === 1 ? 5.8 : 4.5,
          r: 255,
          g: 185,
          b: 75,
          intensity: boost
        });
      }

      // 3. Aktive Explosionen (gewaltiges Feuerlicht!)
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "explosion") {
          const k = Math.max(0.2, ef.life / ef.maxLife);
          lights.push({
            x: ef.x,
            y: ef.y,
            z: 0.4,
            radius: 6.8,
            r: 255,
            g: 145,
            b: 35,
            intensity: k * 1.35
          });
        }
      }

      // 4. Fliegende Projektile als dynamische bewegliche Lichtquellen!
      for (let i = 0; i < state.projectiles.length; i++) {
        const pr = state.projectiles[i];
        if (pr.type === "rocket") {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 3.4, r: 255, g: 130, b: 35, intensity: 0.95 });
        } else if (pr.type === "octaball") {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 3.8, r: 30, g: 235, b: 255, intensity: 1.0 });
        } else {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 2.9, r: 255, g: 80, b: 30, intensity: 0.9 });
        }
      }

      // 5. Gegner-Mündungsfeuer beim Schießen
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead || e.attackFlash <= 0) continue;
        if (e.type === "pigcop") {
          lights.push({ x: e.x, y: e.y, z: 0.55, radius: 3.4, r: 255, g: 170, b: 60, intensity: 1.0 });
        } else if (e.type === "boss") {
          lights.push({ x: e.x, y: e.y, z: 0.5, radius: 4.2, r: 0, g: 240, b: 255, intensity: 1.1 });
        } else {
          lights.push({ x: e.x, y: e.y, z: 0.5, radius: 2.8, r: 255, g: 95, b: 35, intensity: 0.85 });
        }
      }

      // 6. Interaktive Objekte (Jukebox, Konsolen, Exit, Toiletten-Spülblitz)
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead) continue;
        if (o.type === "jukebox") {
          const beat = 0.5 + 0.5 * Math.sin(t * (o.boostTimer > 0 ? 14 : 4.5));
          const boost = o.boostTimer > 0 ? 1.15 : 0.72;
          lights.push({ x: o.x, y: o.y, z: 0.45, radius: o.boostTimer > 0 ? 4.2 : 3.0, r: 255, g: 70 + beat * 60, b: 185, intensity: boost });
        } else if (o.type === "console") {
          if (o.active) {
            lights.push({ x: o.x, y: o.y, z: 0.55, radius: 3.2, r: 45, g: 255, b: 120, intensity: 0.85 });
          } else {
            lights.push({ x: o.x, y: o.y, z: 0.55, radius: 2.4, r: 255, g: 50, b: 50, intensity: 0.65 });
          }
        } else if (o.type === "toilet" && o.flashTimer > 0) {
          lights.push({ x: o.x, y: o.y, z: 0.45, radius: 3.2, r: 130, g: 215, b: 255, intensity: Math.min(1.1, o.flashTimer * 1.4) });
        }
      }

      state.dynamicLights = lights;
    }

    // ==================== HAUPT-UPDATE ====================
    function update(dt, input) {
      if (!state || state.paused || state.gameOver || state.levelWon) return;

      state.level.time += dt;
      state.level.stats.timeElapsed += dt;

      // Maus-Deltas auswerten und sofort zurücksetzen
      const consumedInput = { ...input };
      input.mouseDeltaX = 0;
      input.mouseDeltaY = 0;
      input.jump = false;

      updatePlayer(dt, consumedInput);
      updateDoors(dt);
      updateEnemies(dt);
      updateProjectiles(dt);
      updatePickups(dt);
      updateEffects(dt);

      // Kontext-Hinweis & Gegner-Anvisierung ermitteln
      const interact = findInteractTarget();
      state.promptText = interact ? interact.label : "";
      const p = state.player;
      const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
      let bestEnemy = null;
      let bestDot = 0.91;

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) {
          e._visibleToPlayer = false;
          continue;
        }
        const dx = e.x - p.x, dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        const los = !p.dead && d < 13.0 && hasLineOfSight(p.x, p.y, e.x, e.y);
        e._visibleToPlayer = los;
        if (los && d < 12.0) {
          const dot = (dx * fx + dy * fy) / Math.max(0.01, d);
          if (dot > bestDot) {
            bestDot = dot;
            bestEnemy = e;
          }
        }
      }

      p.targetEnemy = bestEnemy;
      if (interact) {
        p.targetHint = "interact";
      } else if (bestEnemy) {
        p.targetHint = "enemy";
      } else {
        p.targetHint = null;
      }

      // Nachrichten-Ticker
      for (let i = state.messages.length - 1; i >= 0; i--) {
        state.messages[i].timer -= dt;
        if (state.messages[i].timer <= 0) state.messages.splice(i, 1);
      }
      if (state.dukeLineTimer > 0) state.dukeLineTimer -= dt;

      rebuildRenderSprites();
    }

    // Öffentliche API
    return {
      initState,
      update,
      tryInteract,
      tryBoot,
      switchWeapon,
      toggleMap() {
        if (state) state.showMap = !state.showMap;
      },
      cycleWeapon(dir) {
        if (!state) return;
        const p = state.player;
        for (let step = 1; step <= 3; step++) {
          const idx = (p.weapon + dir * step + 9) % 3;
          if (p.weaponsOwned[idx]) {
            switchWeapon(idx);
            break;
          }
        }
      },
      getState() {
        return state;
      }
    };
  }

  return { createGame };
})();
