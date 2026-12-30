// Spiellogik, Waffen, Gegner-KI, Interaktionen & Partikel
window.MilutinGame = (function () {
  const ENEMY_SPECS = {
    trooper: { hp: 45, speed: 1.65, radius: 0.3, scale: 0.86, score: 100, isPig: false },
    pigcop: { hp: 85, speed: 1.42, radius: 0.34, scale: 0.92, score: 200, isPig: true },
    boss: { hp: 240, speed: 1.18, radius: 0.42, scale: 1.05, score: 1000, isPig: false },
    overlord: { hp: 420, speed: 1.28, radius: 0.48, scale: 1.26, score: 2500, isPig: false }
  };

  function createGame(callbacks) {
    const tex = window.MilutinTextures.init(
      window.MilutinI18n ? window.MilutinI18n.getLanguage() : "sr"
    );
    let state = null;

    function t(key, params) {
      if (window.MilutinI18n && typeof window.MilutinI18n.t === "function") {
        let resolved = params;
        if (params && params.levelId && !params.level && typeof window.MilutinI18n.getLevelMeta === "function") {
          resolved = { ...params, level: window.MilutinI18n.getLevelMeta(params.levelId).name };
        }
        return window.MilutinI18n.t(key, resolved);
      }
      return key;
    }

    function quote(qId) {
      if (window.MilutinI18n && typeof window.MilutinI18n.quote === "function") {
        return window.MilutinI18n.quote(qId);
      }
      return qId;
    }

    function getLang() {
      return window.MilutinI18n ? window.MilutinI18n.getLanguage() : "sr";
    }

    function initState(levelId, carryOver) {
      const level = window.MilutinLevel.createLevel(levelId || 1);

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
        armor: carryOver ? Math.max(50, Math.min(100, (carryOver.armor || 25) + 25)) : 25,
        dead: false,
        hasBlueKey: false,
        hasRedKey: false,
        weaponsOwned: carryOver ? [true, true, !!carryOver.hasRpg] : [true, false, false],
        weapon: carryOver ? (carryOver.hasRpg && (carryOver.ammoRockets || 0) >= 3 ? 2 : 1) : 0,
        ammoShells: carryOver ? Math.max(18, Math.min(50, (carryOver.ammoShells || 0) + 14)) : 0,
        ammoRockets: carryOver ? Math.max(carryOver.hasRpg ? 6 : 0, Math.min(25, (carryOver.ammoRockets || 0) + 4)) : 0,
        fireCooldown: 0,
        muzzleFlash: 0,
        weaponRecoil: 0,
        shotgunPump: 0,
        weaponSwitchAnim: carryOver ? 0.5 : 0,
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
        const maxHp = e.hp || spec.hp;
        return {
          id: idx + 1,
          type: e.type,
          x: e.x,
          y: e.y,
          radius: spec.radius,
          scale: e.scale || spec.scale,
          hp: maxHp,
          maxHp,
          speed: spec.speed,
          dead: false,
          state: "idle", // idle | chase | strafe | windup | charge | attack | pain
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
          chargeFlash: 0,
          windupTimer: 0,
          chargeTimer: 0,
          attackPattern: idx % 2,
          burstLeft: 0,
          burstTimer: 0,
          strafeDir: idx % 2 === 0 ? 1 : -1,
          strafeTimer: 0.8 + Math.random() * 1.1,
          orbitDir: idx % 2 === 0 ? 1 : -1,
          lastSeenX: e.x,
          lastSeenY: e.y,
          enraged: false,
          blinkCooldown: 7.5,
          blinkFlash: 0,
          dodgeTimer: 0,
          dodgeDirX: 0,
          dodgeDirY: 0,
          knockbackX: 0,
          knockbackY: 0,
          z: (e.type === "boss" || e.type === "overlord") ? 0.24 : 0,
          // Endboss-spezifische Felder (Alien Overlord in Level 2)
          awakened: false,
          phase: 1,
          shieldTimer: 0,
          shieldCooldown: 5.0,
          shieldSfxCooldown: 0,
          minionsSummoned: false,
          dying: false,
          dyingTimer: 0,
          dyingExplodeTick: 0,
          chargeKind: "fan"
        };
      });

      const objects = level.objects.map((o) => ({
        ...o,
        radius: o.type === "generator" ? 0.36 : (o.type === "barrel" || o.type === "toxic_barrel" || o.type === "crate") ? 0.3 : 0.28,
        dead: false,
        bobPhase: Math.random() * Math.PI * 2,
        animTimer: 0,
        sparkTimer: 0.3 + Math.random() * 0.9,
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
        strikes: [],
        effects: [], // Explosionen, Blutspritzer, Leichen, Partikel
        bossDefeatedFlash: 0,
        messages: [],
        milutinQuoteId: null,
        milutinLine: "",
        milutinLineTimer: 0,
        promptText: "",
        promptKey: null,
        showMap: false,
        paused: false,
        gameOver: false,
        levelWon: false,
        renderSprites: [],
        renderParticles: [],
        dynamicLights: [],
        flowDist: new Int16Array(level.mapW * level.mapH),
        flowTimer: 0,
        flowPlayerCell: -1
      };

      rebuildRenderSprites();
      rebuildDynamicLights();
      if (level.id === 2) {
        addMsgKey("msg_lvl2_start", { levelId: level.id }, "#5ef2ff", 4.4);
      } else {
        addMsgKey("msg_lvl1_start", { levelId: level.id }, "#5ef2ff", 4.4);
      }
      sayMilutin(level.id === 2 ? "lvl2_start" : "lvl1_start");
      return state;
    }

    // ==================== HELFER: MELDUNGEN & MILUTIN-SPRÜCHE ====================
    function addMsgKey(key, params, color, duration) {
      const text = t(key, params);
      state.messages.unshift({ key, params: params || null, text, color: color || "#f2e6c9", timer: duration || 3.0 });
      if (state.messages.length > 4) state.messages.pop();
    }

    function addMessage(text, color, duration) {
      state.messages.unshift({ key: null, params: null, text, color: color || "#f2e6c9", timer: duration || 3.0 });
      if (state.messages.length > 4) state.messages.pop();
    }

    function sayMilutin(quoteId, speakAloud) {
      const line = quote(quoteId);
      state.milutinQuoteId = quoteId;
      state.milutinLine = line;
      state.milutinLineTimer = 3.6;
      if (speakAloud !== false) {
        window.MilutinAudio.speakMilutin(line, getLang(), quoteId);
      }
    }

    // ==================== KOLLISION & LINE OF SIGHT ====================
    function isSolidCell(cx, cy, ignoreSecret) {
      const lv = state.level;
      if (cx < 0 || cy < 0 || cx >= lv.mapW || cy >= lv.mapH) return true;
      const cell = lv.grid[cy][cx];
      if (cell === 0) return false;
      if (cell === 8 || cell === 9 || cell === 10 || cell === 16) {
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
        if (e.dead || e.dying || e === ignoreEntity) continue;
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
          window.MilutinAudio.playLocked();
          addMsgKey("msg_locked_blue", null, "#4cc9ff", 2.5);
        }
        return false;
      }
      if (door.type === "red" && !p.hasRedKey) {
        if (byPlayer) {
          window.MilutinAudio.playLocked();
          addMsgKey("msg_locked_red", null, "#ff4455", 2.5);
        }
        return false;
      }

      if (door.state === "closed" || door.state === "closing") {
        door.state = "opening";
        door.timer = 0;
        window.MilutinAudio.playDoor(getStereoPan(door.x + 0.5, door.y + 0.5));

        if (door.type === "blue" && byPlayer) {
          addMsgKey("msg_blue_door_opened", null, "#4cc9ff", 2.5);
          sayMilutin("come_get_some");
        } else if (door.type === "red" && byPlayer) {
          addMsgKey("msg_red_door_opened", null, "#ff4455", 3.2);
          sayMilutin("take_out_trash");
        } else if (door.type === "secret" && byPlayer) {
          state.level.stats.secrets++;
          addMsgKey("msg_secret_found", { count: state.level.stats.secrets, total: state.level.stats.totalSecrets }, "#ff55ff", 3.5);
          window.MilutinAudio.playKeycard();
          p.grinTimer = 2.2;
          sayMilutin("looking_good");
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
          let promptKey = "prompt_door_normal";
          if (d.type === "blue") {
            promptKey = p.hasBlueKey ? "prompt_door_blue_open" : "prompt_door_blue_locked";
          } else if (d.type === "red") {
            promptKey = p.hasRedKey ? "prompt_door_red_open" : "prompt_door_red_locked";
          } else if (d.type === "secret") {
            promptKey = "prompt_door_secret";
          }
          best = { kind: "door", door: d, promptKey, label: t(promptKey) };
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
          let promptKey = "prompt_use";
          if (o.type === "toilet") promptKey = "prompt_toilet";
          else if (o.type === "jukebox") promptKey = "prompt_jukebox";
          else if (o.type === "console") promptKey = o.active ? "prompt_console_active" : "prompt_console_inactive";
          else if (o.type === "exit_terminal") {
            const bossLiving = state.enemies.some((e) => (e.type === "boss" || e.type === "overlord") && !e.dead);
            promptKey = bossLiving ? "prompt_exit_locked" : "prompt_exit_ready";
          }
          best = { kind: "object", obj: o, promptKey, label: t(promptKey) };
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
        window.MilutinAudio.playToilet();
        o.flashTimer = 0.9;
        if (!o.used) {
          o.used = true;
          const before = p.hp;
          p.hp = Math.min(100, p.hp + 25);
          const healed = Math.round(p.hp - before);
          if (healed > 0) {
            addMsgKey("msg_toilet_healed", { healed }, "#4eff88", 3.0);
          } else {
            addMsgKey("msg_toilet_great", null, "#4eff88", 2.5);
          }
          p.grinTimer = 1.8;
          sayMilutin("much_better");
        } else {
          sayMilutin("much_better");
        }
      } else if (o.type === "jukebox") {
        window.MilutinAudio.playJukebox();
        o.boostTimer = 3.2;
        p.grinTimer = 1.5;
        addMsgKey("msg_jukebox", null, "#ff77cc", 2.5);
        p.hp = Math.min(100, p.hp + 5);
        sayMilutin("shake_it");
      } else if (o.type === "console") {
        window.MilutinAudio.playSwitch();
        if (!o.active) {
          o.active = true;
          if (o.id === "security_console") {
            state.level.alarmActive = false;
            p.armor = Math.min(100, p.armor + 15);
            addMsgKey("msg_alarm_off", null, "#4eff88", 3.5);
            sayMilutin("piece_of_cake");
          } else if (o.id === "depot_console") {
            p.hp = Math.min(100, p.hp + 25);
            p.armor = Math.min(100, p.armor + 20);
            p.ammoRockets = Math.min(25, p.ammoRockets + 4);
            addMsgKey("msg_depot_terminal", null, "#4eff88", 3.8);
            sayMilutin("looking_good");
          } else {
            p.hp = Math.min(100, p.hp + 15);
            p.ammoShells = Math.min(50, p.ammoShells + 8);
            addMsgKey("msg_secret_terminal", null, "#4eff88", 3.5);
            sayMilutin("groovy");
          }
        } else {
          addMsgKey("msg_terminal_already_active", null, "#b8c4d4", 2.0);
        }
      } else if (o.type === "exit_terminal") {
        const activeBoss = state.enemies.find((e) => (e.type === "boss" || e.type === "overlord") && !e.dead);
        if (activeBoss) {
          window.MilutinAudio.playLocked();
          const msgKey = activeBoss.type === "overlord" ? "msg_exit_denied_overlord" : "msg_exit_denied_octabrain";
          addMsgKey(msgKey, null, "#ff4444", 3.5);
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
        window.MilutinAudio.playEmptyClick();
        addMsgKey(idx === 1 ? "msg_no_shotgun_yet" : "msg_no_rpg_yet", null, "#ff9966", 2.0);
        return;
      }
      if (p.weapon === idx) return;
      p.weapon = idx;
      p.weaponSwitchAnim = 1.0;
      p.fireCooldown = Math.max(p.fireCooldown, 0.22);
      p.shotgunPump = 0;
      window.MilutinAudio.playEmptyClick();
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
        window.MilutinAudio.playPistol();
        spawnShellCasing(false);
        performHitscanShot(p.dir, 0.015, 1, 24, 14.0);
        alertEnemiesInRange(8.0);
      } else if (p.weapon === 1) {
        // Shotgun
        if (p.ammoShells <= 0) {
          window.MilutinAudio.playEmptyClick();
          addMsgKey("msg_no_shells", null, "#ff5555", 2.0);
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
        window.MilutinAudio.playShotgun();
        spawnShellCasing(true);
        performHitscanShot(p.dir, 0.13, 7, 16, 10.0);
        alertEnemiesInRange(11.0);
      } else if (p.weapon === 2) {
        // RPG Raketenwerfer
        if (p.ammoRockets <= 0) {
          window.MilutinAudio.playEmptyClick();
          addMsgKey("msg_no_rockets", null, "#ff5555", 2.0);
          switchWeapon(p.weaponsOwned[1] ? 1 : 0);
          return;
        }
        p.ammoRockets--;
        p.fireCooldown = 0.95;
        p.muzzleFlash = 0.18;
        p.weaponRecoil = 1.5;
        p.shake = Math.max(p.shake, 0.55);
        p.fireFaceTimer = 0.4;
        window.MilutinAudio.playRPG();
        spawnPlayerRocket();
        alertEnemiesInRange(13.0);
      }
    }

    function tryBoot() {
      const p = state.player;
      if (p.dead || p.bootTimer > 0 || p.fireCooldown > 0.15) return;
      p.bootTimer = 0.28;
      p.weaponRecoil = 0.5;
      window.MilutinAudio.playBoot();

      const fx = Math.cos(p.dir);
      const fy = Math.sin(p.dir);

      // Kisten & Fässer in Reichweite zertreten
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead || (o.type !== "crate" && o.type !== "barrel" && o.type !== "toxic_barrel")) continue;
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
            damageEnemy(e, 26, true);
            addMsgKey("msg_mighty_boot", null, "#ffb000", 1.2);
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
          const hitRadius = e.type === "overlord" ? 0.88 : e.radius * 1.5;
          if (perp <= hitRadius) {
            maxD = proj;
            hitSomething = true;
            const falloff = Math.max(0.4, 1.0 - (proj / maxRange) * 0.55);
            enemyHits.set(e, (enemyHits.get(e) || 0) + Math.round(damagePerPellet * falloff));
          }
        }

        // Zerstörbare Objekte (Fässer, Toxic-Fässer & Kisten) entlang des Strahls prüfen
        for (let i = 0; i < state.objects.length; i++) {
          const o = state.objects[i];
          if (o.dead || (o.type !== "barrel" && o.type !== "toxic_barrel" && o.type !== "crate")) continue;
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

        // Einschussloch & Funkenblitz an der Wand hinterlassen, wenn frei auf die Wand geschossen
        if (!hitSomething && wallHit.hit && k < 2) {
          const bx = wallHit.x - rdx * 0.14;
          const by = wallHit.y - rdy * 0.14;
          state.effects.push({
            kind: "bullet_hole",
            x: bx,
            y: by,
            z: 0.42 + (Math.random() - 0.5) * 0.14,
            scale: 0.24,
            life: 12.0,
            maxLife: 12.0
          });
          if (k === 0) {
            spawnSparkFlash(bx, by, 0.22);
            spawnBurst(bx, by, "#ffcc55", 4);
            if (state.level.time - lastWallHitSfxTime > 0.08) {
              lastWallHitSfxTime = state.level.time;
              window.MilutinAudio.playWallHit(getStereoPan(bx, by));
            }
          }
        }
      }

      enemyHits.forEach((dmg, e) => {
        damageEnemy(e, dmg, pellets > 1);
      });
      objHits.forEach((dmg, o) => {
        damageObject(o, dmg);
      });
    }

    function alertNearbyEnemies(caller, radius) {
      const r = radius || 6.5;
      const enemies = state.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const other = enemies[i];
        if (other === caller || other.dead || other.alerted) continue;
        const d = Math.hypot(other.x - caller.x, other.y - caller.y);
        if (d <= r && hasLineOfSight(caller.x, caller.y, other.x, other.y)) {
          other.alerted = true;
          other.state = "chase";
          other.lastSeenX = state.player.x;
          other.lastSeenY = state.player.y;
          other.attackCooldown = Math.max(other.attackCooldown, 0.45 + Math.random() * 0.5);
        }
      }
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
          e.lastSeenX = p.x;
          e.lastSeenY = p.y;
          alertNearbyEnemies(e, 5.5);
        }
      }
    }

    // Schneller BFS-Flow-Field-Wegfinder vom Spieler aus (Grid-basiert, <0.05 ms!)
    const bfsQueue = new Int16Array(2048);

    function updatePlayerFlowField(dt) {
      const lv = state.level;
      const p = state.player;
      const mapW = lv.mapW;
      const mapH = lv.mapH;
      const pcx = Math.max(0, Math.min(mapW - 1, Math.floor(p.x)));
      const pcy = Math.max(0, Math.min(mapH - 1, Math.floor(p.y)));
      const pCell = pcy * mapW + pcx;

      state.flowTimer -= dt;
      if (state.flowTimer > 0 && pCell === state.flowPlayerCell) return;
      state.flowTimer = 0.34;
      state.flowPlayerCell = pCell;

      const flow = state.flowDist;
      flow.fill(32000);

      let head = 0;
      let tail = 0;
      flow[pCell] = 0;
      bfsQueue[tail++] = pCell;

      const grid = lv.grid;

      while (head < tail) {
        const cur = bfsQueue[head++];
        const cx = cur % mapW;
        const cy = (cur / mapW) | 0;
        const curD = flow[cur];

        for (let dir = 0; dir < 4; dir++) {
          const nx = cx + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
          const ny = cy + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= mapW || ny >= mapH) continue;
          const nIdx = ny * mapW + nx;
          const cell = grid[ny][nx];

          let stepCost = 0;
          if (cell === 0) {
            stepCost = 1;
          } else if (cell === 8) {
            stepCost = 3;
          } else {
            continue;
          }

          const nd = curD + stepCost;
          if (nd < flow[nIdx] && nd < 120) {
            flow[nIdx] = nd;
            if (tail < bfsQueue.length) bfsQueue[tail++] = nIdx;
          }
        }
      }
    }

    function getFlowSteerTarget(e) {
      const lv = state.level;
      const mapW = lv.mapW;
      const mapH = lv.mapH;
      const grid = lv.grid;
      const flow = state.flowDist;
      const cx = Math.max(0, Math.min(mapW - 1, Math.floor(e.x)));
      const cy = Math.max(0, Math.min(mapH - 1, Math.floor(e.y)));
      const curD = flow[cy * mapW + cx];

      let bestX = null;
      let bestY = null;
      let bestD = curD;
      let doorToOpen = null;
      let bestDoorD = curD + 5;

      for (let dir = 0; dir < 4; dir++) {
        const nx = cx + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
        const ny = cy + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= mapW || ny >= mapH) continue;
        const nIdx = ny * mapW + nx;
        const nd = flow[nIdx];
        if (nd >= 32000) continue;
        const cell = grid[ny][nx];

        if (cell === 8) {
          for (let i = 0; i < lv.doors.length; i++) {
            const d = lv.doors[i];
            if (d.x === nx && d.y === ny && d.type === "normal" && d.open < 0.78) {
              if (nd < bestDoorD) {
                bestDoorD = nd;
                doorToOpen = d;
              }
            }
          }
        }
        if (nd < bestD) {
          bestD = nd;
          bestX = nx + 0.5;
          bestY = ny + 0.5;
        }
      }

      if (doorToOpen && (bestX === null || bestDoorD <= bestD + 2)) {
        openDoor(doorToOpen, false);
        return { x: doorToOpen.x + 0.5, y: doorToOpen.y + 0.5 };
      }

      if (bestX !== null) return { x: bestX, y: bestY };
      return null;
    }

    // Stereo-Positionierung einer Weltposition relativ zum Spieler (-0.85 .. +0.85)
    function getStereoPan(wx, wy) {
      if (!state) return 0;
      const p = state.player;
      const dx = wx - p.x;
      const dy = wy - p.y;
      const rightX = -Math.sin(p.dir);
      const rightY = Math.cos(p.dir);
      const dist = Math.max(0.5, Math.hypot(dx, dy));
      const side = (dx * rightX + dy * rightY) / dist;
      return Math.max(-0.85, Math.min(0.85, side * Math.min(1, dist * 0.25)));
    }

    let lastWallHitSfxTime = -1;
    let lastShieldDeflectSfxTime = -1;

    function summonOverlordGuards(overlord) {
      const ba = state.level.bossArena || { x1: 23.6, y1: 1.8, x2: 32.2, y2: 10.6 };
      const p = state.player;
      // 8 garantierte freie Positionen im Alien Reactor Dom (abseits von Säulen, Fässern & Terminal!)
      const spawns = [
        { x: 27.4, y: 3.0 },
        { x: 27.4, y: 9.4 },
        { x: 24.8, y: 3.8 },
        { x: 24.8, y: 8.2 },
        { x: 30.4, y: 3.8 },
        { x: 30.4, y: 8.2 },
        { x: 28.2, y: 2.6 },
        { x: 28.2, y: 9.4 }
      ];
      let added = 0;
      const baseId = state.enemies.length + 10;
      for (let i = 0; i < spawns.length && added < 2; i++) {
        const sp = spawns[i];
        if (sp.x < ba.x1 + 0.3 || sp.x > ba.x2 - 0.3 || sp.y < ba.y1 + 0.3 || sp.y > ba.y2 - 0.3) continue;
        if (Math.hypot(sp.x - p.x, sp.y - p.y) < 2.2) continue;
        if (Math.hypot(sp.x - overlord.x, sp.y - overlord.y) < 1.5) continue;
        if (collidesWithWorld(sp.x, sp.y, 0.34, null)) continue;
        const spec = ENEMY_SPECS.trooper;
        state.enemies.push({
          id: baseId + added,
          type: "trooper",
          summonedByBoss: true,
          x: sp.x,
          y: sp.y,
          radius: spec.radius,
          scale: spec.scale,
          hp: spec.hp,
          maxHp: spec.hp,
          speed: spec.speed * 1.08,
          dead: false,
          state: "chase",
          alerted: true,
          wakeDelay: 0,
          attackCooldown: 1.0,
          animTimer: Math.random() * 2,
          painTimer: 0,
          hitBarTimer: 0,
          _visibleToPlayer: false,
          flashWhite: false,
          deathTimer: 0,
          attackFlash: 0,
          chargeFlash: 0,
          windupTimer: 0,
          chargeTimer: 0,
          attackPattern: added % 2,
          burstLeft: 0,
          burstTimer: 0,
          strafeDir: added === 0 ? 1 : -1,
          strafeTimer: 0.9,
          orbitDir: 1,
          lastSeenX: p.x,
          lastSeenY: p.y,
          enraged: false,
          blinkCooldown: 7.5,
          blinkFlash: 0,
          dodgeTimer: 0,
          dodgeDirX: 0,
          dodgeDirY: 0,
          knockbackX: 0,
          knockbackY: 0,
          z: 0
        });
        spawnBurst(sp.x, sp.y, "#cc44ff", 10);
        spawnSparkFlash(sp.x, sp.y, 0.35);
        added++;
      }
    }

    function spawnNovaStrike(tx, ty, warnTime, radius, dmg) {
      const ba = state.level.bossArena || { x1: 24.0, y1: 2.0, x2: 31.8, y2: 10.2 };
      const cx = Math.max(ba.x1 + 0.6, Math.min(ba.x2 - 0.6, tx));
      const cy = Math.max(ba.y1 + 0.6, Math.min(ba.y2 - 0.6, ty));
      if (isSolidCell(Math.floor(cx), Math.floor(cy), false)) return;
      state.strikes.push({
        x: cx,
        y: cy,
        timer: warnTime || 1.15,
        maxTimer: warnTime || 1.15,
        radius: radius || 1.65,
        dmg: dmg || 28
      });
    }

    function updateOverlordPhase(e) {
      if (e.type !== "overlord" || e.dead || e.dying || e.hp <= 0) return;
      const p = state.player;

      if (e.hp <= e.maxHp * 0.6 && e.phase < 2) {
        e.phase = 2;
        e.enraged = true;
        e.state = "chase";
        e.chargeTimer = 0;
        e.shieldTimer = 2.4;
        e.shieldCooldown = 8.5;
        window.MilutinAudio.playOverlordRoar(getStereoPan(e.x, e.y));
        window.MilutinAudio.playShieldUp(getStereoPan(e.x, e.y));
        addMsgKey("msg_overlord_phase2", null, "#00f0ff", 4.0);
        spawnBurst(e.x, e.y, "#00f0ff", 18);
        spawnBurst(e.x, e.y, "#cc44ff", 14);
        spawnSparkFlash(e.x, e.y, 0.5);
        pShake(0.58);
        if (!e.minionsSummoned) {
          e.minionsSummoned = true;
          summonOverlordGuards(e);
        }
      } else if (e.hp <= e.maxHp * 0.3 && e.phase < 3) {
        e.phase = 3;
        e.enraged = true;
        e.state = "chase";
        e.shieldTimer = 0;
        e.chargeTimer = 0;
        e.attackCooldown = Math.min(e.attackCooldown, 0.5);
        window.MilutinAudio.playOverlordRoar(getStereoPan(e.x, e.y));
        addMsgKey("msg_overlord_phase3", null, "#ff5522", 3.8);
        spawnBurst(e.x, e.y, "#ff4422", 20);
        spawnBurst(e.x, e.y, "#ffdd44", 14);
        spawnSparkFlash(e.x, e.y, 0.55);
        pShake(0.72);
      }
    }

    function damageEnemy(e, dmg, isHeavyHit) {
      if (e.dead || e.dying) return;
      const wasAlerted = e.alerted;

      // Overlord-Reaktorschild reduziert eingehenden Schaden um 60%!
      if (e.type === "overlord") {
        e.awakened = true;
        if (e.shieldTimer > 0) {
          dmg = Math.max(1, Math.round(dmg * 0.4));
          spawnSparkFlash(e.x + (Math.random() - 0.5) * 0.4, e.y + (Math.random() - 0.5) * 0.4, 0.34);
          spawnBurst(e.x, e.y, "#55f6ff", 6);
          if (state.level.time - lastShieldDeflectSfxTime > 0.14) {
            lastShieldDeflectSfxTime = state.level.time;
            window.MilutinAudio.playShieldDeflect(getStereoPan(e.x, e.y));
          }
        }
      }

      e.hp -= dmg;
      e.alerted = true;
      e.lastSeenX = state.player.x;
      e.lastSeenY = state.player.y;
      e.hitBarTimer = 2.6;
      e.burstLeft = 0;

      const triggerPain = e.type === "overlord"
        ? (isHeavyHit || (e.shieldTimer <= 0 && Math.random() < 0.28))
        : (isHeavyHit || dmg >= 22 || Math.random() < 0.35);
      if (triggerPain) {
        e.flashWhite = true;
        e.painTimer = (e.type === "boss" || e.type === "overlord") ? 0.1 : 0.15;
        if (e.type !== "overlord") e.state = "pain";
      }
      state.player.hitMarkerTimer = 0.22;

      if (!wasAlerted) alertNearbyEnemies(e, 6.5);

      if (e.type === "boss" && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
        e.enraged = true;
        e.state = "chase";
        e.chargeTimer = 0;
        e.blinkCooldown = Math.min(e.blinkCooldown, 2.2);
        window.MilutinAudio.playBossRoar(getStereoPan(e.x, e.y));
        addMsgKey("msg_octabrain_rage", null, "#ff44aa", 3.0);
        spawnBurst(e.x, e.y, "#00f0ff", 16);
        spawnSparkFlash(e.x, e.y, 0.45);
        pShake(0.45);
      } else if (e.type === "overlord") {
        updateOverlordPhase(e);
      }

      // Treffer-Funken & Blut-Partikel
      if (!(e.type === "overlord" && e.shieldTimer > 0)) {
        spawnSparkFlash(e.x, e.y, 0.2);
        spawnBurst(e.x, e.y, e.type === "overlord" ? "#d944ff" : "#c91422", 7);
      }

      if (e.hp <= 0) {
        killEnemy(e);
      } else {
        if (!(e.type === "overlord" && e.shieldTimer > 0)) {
          window.MilutinAudio.playEnemyHit(getStereoPan(e.x, e.y));
        }
      }
    }

    function killEnemy(e) {
      if (e.type === "overlord") {
        // Spektakuläre Kern-Kollaps-Todessequenz (~2.1s) vor Freischaltung des Exit-Terminals!
        e.hp = 0;
        e.dying = true;
        e.dyingTimer = 2.1;
        e.dyingExplodeTick = 0.05;
        e.shieldTimer = 0;
        e.chargeTimer = 0;
        e.burstLeft = 0;
        e.flashWhite = true;
        // Alle aktiven Nova-Bodenangriffe sofort entschärfen
        for (let k = 0; k < state.strikes.length; k++) {
          spawnBurst(state.strikes[k].x, state.strikes[k].y, "#cc55ff", 8);
        }
        state.strikes.length = 0;
        window.MilutinAudio.playOverlordDeath(getStereoPan(e.x, e.y));
        addMsgKey("msg_overlord_dying", null, "#ffbb33", 2.8);
        pShake(0.65);
        return;
      }

      e.dead = true;
      e.hp = 0;
      e.deathTimer = 0.8;
      state.level.stats.kills++;
      window.MilutinAudio.playEnemyDie(e.type === "pigcop", getStereoPan(e.x, e.y));
      spawnBurst(e.x, e.y, "#a80f1c", 10);
      spawnGroundDecal(e.x, e.y, "blood_splat");

      if (e.type === "boss") {
        pShake(0.7);
        spawnExplosionVisual(e.x, e.y);
        addMsgKey("msg_octabrain_defeated", null, "#4eff88", 5.0);
        state.player.grinTimer = 3.0;
        sayMilutin("blow_it_out");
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
      spawnSparkFlash(o.x, o.y, 0.22);
      spawnBurst(o.x, o.y, o.type === "toxic_barrel" ? "#44ff77" : o.type === "barrel" ? "#ffaa00" : "#a86b35", 5);
      if (o.hp <= 0) {
        if (o.type === "barrel") {
          explodeBarrel(o);
        } else if (o.type === "toxic_barrel") {
          explodeToxicBarrel(o);
        } else if (o.type === "crate") {
          breakCrate(o);
        }
      }
    }

    function breakCrate(o) {
      o.dead = true;
      spawnBurst(o.x, o.y, "#9e6432", 8);
      window.MilutinAudio.playBoot();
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

    function spawnEnemyProjectile(e, angle, isOcta, speedMult, silent, isOverlord) {
      const baseSpd = isOverlord ? 5.4 : isOcta ? 5.0 : e.type === "pigcop" ? 5.4 : 4.4;
      const speed = baseSpd * (speedMult || 1.0);
      const isPellet = e.type === "pigcop" && !isOcta && !isOverlord;
      state.projectiles.push({
        owner: "enemy",
        type: isOverlord ? "overlord_orb" : isOcta ? "octaball" : "plasma_ball",
        x: e.x + Math.cos(angle) * 0.45,
        y: e.y + Math.sin(angle) * 0.45,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        z: isOverlord ? 0.36 : isOcta ? 0.34 : isPellet ? 0.3 : 0.28,
        scale: isOverlord ? 0.27 : isOcta ? 0.22 : isPellet ? 0.11 : 0.16,
        dmg: isOverlord ? 17 : isOcta ? 18 : isPellet ? 7 : 12,
        life: 4.2
      });
      if (!silent) {
        if (isOverlord) {
          window.MilutinAudio.playOverlordOrb(getStereoPan(e.x, e.y));
        } else if (isOcta) {
          window.MilutinAudio.playOctaball(getStereoPan(e.x, e.y));
        } else if (isPellet) {
          window.MilutinAudio.playShotgun(getStereoPan(e.x, e.y));
        } else {
          window.MilutinAudio.playPlasma(getStereoPan(e.x, e.y));
        }
      }
    }

    function explodeBarrel(barrel) {
      barrel.dead = true;
      triggerExplosion(barrel.x, barrel.y, 2.9, 95, false);
      spawnBurst(barrel.x, barrel.y, "#ffbb22", 10);
      spawnBurst(barrel.x, barrel.y, "#ff5500", 8);
      spawnBurst(barrel.x, barrel.y, "#495057", 6);
      spawnGroundDecal(barrel.x, barrel.y, "scorch", 60);
    }

    function explodeToxicBarrel(barrel) {
      barrel.dead = true;
      const ex = barrel.x, ey = barrel.y;
      window.MilutinAudio.playToxicExplode(getStereoPan(ex, ey));
      spawnExplosionVisual(ex, ey, true);
      spawnBurst(ex, ey, "#38ff77", 14);
      spawnBurst(ex, ey, "#a8ff44", 10);
      spawnBurst(ex, ey, "#11aa44", 8);
      spawnGroundDecal(ex, ey, "toxic_splat", 60);

      const p = state.player;
      const pd = Math.hypot(p.x - ex, p.y - ey);
      if (pd < 3.0) {
        p.shake = Math.max(p.shake, Math.max(0.25, 1.0 - pd / 3.0));
      }
      if (!p.dead && pd < 2.35) {
        const dmg = Math.round(32 * (1 - (pd / 2.35) * 0.72));
        if (dmg > 2) {
          damagePlayerFn(dmg);
          addMsgKey("msg_toxic_acid", null, "#44ff77", 2.2);
        }
      }

      // Gegner im Säure-Radius stark verätzen!
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        const d = Math.hypot(e.x - ex, e.y - ey);
        if (d < 3.3 && hasLineOfSight(ex, ey, e.x, e.y)) {
          const dmg = Math.round(115 * (1 - (d / 3.3) * 0.72));
          if (dmg > 4) damageEnemy(e, dmg, true);
        }
      }

      // Kettenreaktion mit anderen Fässern, Toxic-Fässern & Kisten!
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead || (o.type !== "barrel" && o.type !== "toxic_barrel" && o.type !== "crate")) continue;
        const d = Math.hypot(o.x - ex, o.y - ey);
        if (d < 3.1 && hasLineOfSight(ex, ey, o.x, o.y)) {
          damageObject(o, 55);
        }
      }
      alertEnemiesInRange(10.0);
    }

    function triggerExplosion(ex, ey, radius, maxDmg, damagePlayer) {
      window.MilutinAudio.playExplosion(getStereoPan(ex, ey));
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
          if (dmg > 4) damageEnemy(e, dmg, true);
        }
      }

      // Kettenreaktion: Fässer, Toxic-Fässer & Kisten im Radius treffen
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.dead || (o.type !== "barrel" && o.type !== "toxic_barrel" && o.type !== "crate")) continue;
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

      // Rüstung schluckt 50% des Schadens (wie Milutin 3D!)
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
      window.MilutinAudio.playHurt();

      if (p.hp <= 0) {
        p.dead = true;
        p.hp = 0;
        window.MilutinAudio.playEnemyDie(true);
        if (callbacks.onGameOver) callbacks.onGameOver();
      }
    }

    function pShake(val) {
      state.player.shake = Math.max(state.player.shake, val);
    }

    function triggerLevelWin() {
      state.levelWon = true;
      state.player.grinTimer = 5.0;
      window.MilutinAudio.playLevelWin();
      sayMilutin(state.level.id === 2 ? "win_lvl2" : "hail_to_king");
      setTimeout(() => {
        if (callbacks.onLevelWin && state && state.levelWon) {
          const nextLevelId = state.level.id === 1 ? 2 : null;
          callbacks.onLevelWin(state.level.stats, {
            id: state.level.id,
            code: state.level.code,
            title: state.level.title,
            nextLevelId
          });
        }
      }, 700);
    }

    // ==================== PARTIKEL & DEKALS ====================
    function spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 2.6;
        state.effects.push({
          kind: "particle",
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          z: 0.25 + Math.random() * 0.42,
          vz: 0.8 + Math.random() * 1.7,
          color,
          size: 1.3 + Math.floor(Math.random() * 2),
          life: 0.34 + Math.random() * 0.38,
          maxLife: 0.72
        });
      }
    }

    function spawnSparkFlash(x, y, duration) {
      state.effects.push({
        kind: "spark_flash",
        x,
        y,
        z: 0.42,
        scale: 0.46,
        life: duration || 0.22,
        maxLife: duration || 0.22
      });
    }

    function spawnShellCasing(isShotgun) {
      // Max. 12 Hülsen gleichzeitig, damit die Renderliste schlank bleibt
      let count = 0;
      for (let i = 0; i < state.effects.length; i++) {
        if (state.effects[i].kind === "shell_casing") count++;
      }
      if (count >= 12) return;

      const p = state.player;
      const rightX = -Math.sin(p.dir);
      const rightY = Math.cos(p.dir);
      const fwdX = Math.cos(p.dir);
      const fwdY = Math.sin(p.dir);
      const ejectSpd = 1.6 + Math.random() * 0.9;
      const backSpd = 0.3 + Math.random() * 0.4;
      state.effects.push({
        kind: "shell_casing",
        x: p.x + rightX * 0.26 + fwdX * 0.18,
        y: p.y + rightY * 0.26 + fwdY * 0.18,
        vx: rightX * ejectSpd - fwdX * backSpd,
        vy: rightY * ejectSpd - fwdY * backSpd,
        z: 0.36,
        vz: 1.9 + Math.random() * 0.9,
        scale: isShotgun ? 0.17 : 0.13,
        life: 6.0,
        maxLife: 6.0,
        bounced: 0
      });
    }

    function spawnExplosionVisual(x, y, isToxic) {
      state.effects.push({
        kind: "explosion",
        x,
        y,
        z: 0.16,
        scale: 1.48,
        life: 0.62,
        maxLife: 0.62,
        fullbright: true,
        toxic: !!isToxic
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

    // Hilfsfunktion: freie Blink-Position im Boss-Raum suchen (abseits vom Spieler & Wänden)
    function findBossBlinkSpot(e) {
      const p = state.player;
      const ba = state.level.bossArena || { x1: 2.0, y1: 1.5, x2: 10.8, y2: 6.0 };
      const minX = Math.max(1.8, ba.x1 + 0.6);
      const maxX = Math.min(state.level.mapW - 1.8, ba.x2 - 0.6);
      const minY = Math.max(1.4, ba.y1 + 0.5);
      const maxY = Math.min(state.level.mapH - 1.6, ba.y2 - 0.7);
      for (let attempt = 0; attempt < 22; attempt++) {
        const bx = minX + Math.random() * Math.max(0.5, maxX - minX);
        const by = minY + Math.random() * Math.max(0.5, maxY - minY);
        const distP = Math.hypot(bx - p.x, by - p.y);
        const distE = Math.hypot(bx - e.x, by - e.y);
        if (distP < 2.8 || distE < 2.2) continue;
        if (!collidesWithWorld(bx, by, e.radius + 0.12, e)) {
          return { x: bx, y: by };
        }
      }
      return null;
    }

    // Gegner-Separation (verhindert ineinander Steckenbleiben)
    function computeEnemySeparation(e) {
      let sx = 0;
      let sy = 0;
      const enemies = state.enemies;
      for (let j = 0; j < enemies.length; j++) {
        const o = enemies[j];
        if (o === e || o.dead) continue;
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const minD = e.radius + o.radius + 0.35;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.0001 && dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          const push = (minD - d) / minD;
          sx += (dx / d) * push;
          sy += (dy / d) * push;
        }
      }
      return { x: sx, y: sy };
    }

    // ==================== ERWEITERTE GEGNER-KI (FLOW-FIELD, TAKTIKEN, BOSS-PHASEN) ====================
    function updateEnemies(dt) {
      const p = state.player;
      const projectiles = state.projectiles;

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        e.animTimer += dt;

        if (e.dead) continue;

        if (e.hitBarTimer > 0) e.hitBarTimer -= dt;
        if (e.attackFlash > 0) e.attackFlash -= dt;
        if (e.chargeFlash > 0) e.chargeFlash -= dt;
        if (e.blinkFlash > 0) e.blinkFlash -= dt;
        if (e.attackCooldown > 0) e.attackCooldown -= dt;
        if (e.dodgeTimer > 0) e.dodgeTimer -= dt;
        if (e.strafeTimer > 0) e.strafeTimer -= dt;
        if (e.burstTimer > 0) e.burstTimer -= dt;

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
            if (e.state === "pain") e.state = "chase";
          }
          continue;
        }

        // Ausweichen vor nahen Spieler-Raketen (nicht bei großen Bossen!)
        if (e.type !== "boss" && e.type !== "overlord" && e.alerted && projectiles.length > 0) {
          for (let k = 0; k < projectiles.length; k++) {
            const pr = projectiles[k];
            if (pr.owner === "player" && pr.type === "rocket") {
              const rdx = e.x - pr.x;
              const rdy = e.y - pr.y;
              if (rdx * rdx + rdy * rdy < 6.25) {
                const prSpd = Math.max(0.01, Math.hypot(pr.vx, pr.vy));
                const perpX = -pr.vy / prSpd;
                const perpY = pr.vx / prSpd;
                const side = (rdx * perpX + rdy * perpY) >= 0 ? 1 : -1;
                e.dodgeDirX = perpX * side;
                e.dodgeDirY = perpY * side;
                e.dodgeTimer = 0.28;
                break;
              }
            }
          }
        }
        if (e.dodgeTimer > 0) {
          moveEntity(e, e.dodgeDirX * e.speed * 1.45 * dt, e.dodgeDirY * e.speed * 1.45 * dt, e);
          continue;
        }

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy);
        const los = !p.dead && dist < 15.0 && hasLineOfSight(e.x, e.y, p.x, p.y);

        // Sichtkontakt + Gruppen-Alarm
        if (!e.alerted && los && dist < 11.5) {
          e.alerted = true;
          e.state = "chase";
          e.lastSeenX = p.x;
          e.lastSeenY = p.y;
          if (e.type === "overlord") {
            e.awakened = true;
            e.attackCooldown = 1.1;
            e.shieldCooldown = 4.5;
            window.MilutinAudio.playOverlordRoar(getStereoPan(e.x, e.y));
            pShake(0.55);
            addMsgKey("msg_overlord_awake", null, "#ff55ff", 4.2);
            sayMilutin("take_out_trash");
            spawnBurst(e.x, e.y, "#cc44ff", 18);
          } else {
            window.MilutinAudio.playEnemyAlert(e.type === "pigcop", getStereoPan(e.x, e.y));
            alertNearbyEnemies(e, 6.2);
          }
        }

        if (!e.alerted || p.dead) continue;

        if (los) {
          e.lastSeenX = p.x;
          e.lastSeenY = p.y;
        }

        const sep = computeEnemySeparation(e);
        const sepX = sep.x * e.speed * 0.72 * dt;
        const sepY = sep.y * e.speed * 0.72 * dt;

        // Ausstehende Burst-Schüsse (Trooper 2er-Burst / Boss Triple-Burst)
        if (e.burstLeft > 0 && e.burstTimer <= 0) {
          e.burstLeft--;
          e.burstTimer = 0.24;
          e.attackFlash = 0.18;
          const aim = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.07;
          if (e.type === "boss") {
            spawnEnemyProjectile(e, aim, true, e.enraged ? 1.25 : 1.0, false);
          } else {
            spawnEnemyProjectile(e, aim, false, 1.12, false);
          }
          if (e.burstLeft === 0) e.state = "chase";
          continue;
        }

        // ==================== OCTABRAIN BOSS KI ====================
        if (e.type === "boss") {
          // Sicherheits-Check: Wutphase unter 50% HP auch bei direkter HP-Änderung auslösen
          if (!e.enraged && e.hp <= e.maxHp * 0.5) {
            e.enraged = true;
            e.chargeTimer = 0;
            e.blinkCooldown = Math.min(e.blinkCooldown, 2.2);
            window.MilutinAudio.playBossRoar(getStereoPan(e.x, e.y));
            addMsgKey("msg_octabrain_rage", null, "#ff44aa", 3.0);
            spawnBurst(e.x, e.y, "#00f0ff", 16);
            spawnSparkFlash(e.x, e.y, 0.45);
            pShake(0.45);
          }
          // Boss-Blink in Wutphase unter 45% HP (alle ~8.5s)
          if (e.enraged && e.hp < e.maxHp * 0.45 && e.blinkCooldown <= 0 && e.chargeTimer <= 0) {
            const spot = findBossBlinkSpot(e);
            if (spot) {
              spawnSparkFlash(e.x, e.y, 0.3);
              spawnBurst(e.x, e.y, "#00f0ff", 12);
              e.x = spot.x;
              e.y = spot.y;
              e.blinkFlash = 0.35;
              spawnSparkFlash(e.x, e.y, 0.35);
              spawnBurst(e.x, e.y, "#00f0ff", 12);
              window.MilutinAudio.playOctaball(getStereoPan(e.x, e.y));
              e.blinkCooldown = 8.5;
              e.attackCooldown = Math.min(e.attackCooldown, 0.5);
              continue;
            }
          }

          // Auflade-Phase (Telegraphing mit cyanfarbenem Blitzen & Summen!)
          if (e.chargeTimer > 0) {
            e.chargeTimer -= dt;
            e.chargeFlash = 0.12;
            if (e.chargeTimer <= 0) {
              e.attackFlash = 0.28;
              const aim = Math.atan2(dy, dx);
              const spdMult = e.enraged ? 1.24 : 1.0;
              const pattern = e.attackPattern % 3;
              e.attackPattern++;

              if (pattern === 0) {
                if (e.enraged) {
                  for (let f = -2; f <= 2; f++) {
                    spawnEnemyProjectile(e, aim + f * 0.23, true, spdMult, f !== 0);
                  }
                } else {
                  for (let f = -1; f <= 1; f++) {
                    spawnEnemyProjectile(e, aim + f * 0.22, true, spdMult, f !== 0);
                  }
                }
              } else if (pattern === 1) {
                spawnEnemyProjectile(e, aim, true, spdMult, false);
                e.burstLeft = 2;
                e.burstTimer = 0.24;
              } else {
                const count = e.enraged ? 8 : 6;
                for (let rIdx = 0; rIdx < count; rIdx++) {
                  const ra = aim + (rIdx * Math.PI * 2) / count;
                  spawnEnemyProjectile(e, ra, true, spdMult * 0.9, rIdx !== 0);
                }
              }
              e.state = "attack";
              e.attackCooldown = e.enraged ? 1.25 : 1.75;
            }
            continue;
          }

          // Boss startet Aufladung bei Sichtkontakt
          if (los && dist < 11.5 && e.attackCooldown <= 0) {
            e.state = "charge";
            e.chargeTimer = e.enraged ? 0.42 : 0.54;
            e.chargeFlash = 0.18;
            window.MilutinAudio.playBossCharge(getStereoPan(e.x, e.y));
            continue;
          }

          // Boss schwebt dynamisch seitlich & hält Abstand (~3.5 .. 7.5)
          e.state = "strafe";
          if (e.strafeTimer <= 0) {
            e.orbitDir = Math.random() < 0.5 ? -1 : 1;
            e.strafeTimer = 1.2 + Math.random() * 1.4;
          }
          const ba = state.level.bossArena || { x1: 1.0, y1: 1.0, x2: 11.2, y2: 6.4 };
          const bossSpd = e.speed * (e.enraged ? 1.38 : 1.08);
          let mvx = sepX;
          let mvy = sepY;
          if (los) {
            const nx = dx / Math.max(0.01, dist);
            const ny = dy / Math.max(0.01, dist);
            const perpX = -ny * e.orbitDir;
            const perpY = nx * e.orbitDir;
            const radial = dist > 6.8 ? 0.62 : dist < 3.4 ? -0.55 : 0.05;
            mvx += (nx * radial + perpX * 0.78) * bossSpd * dt;
            mvy += (ny * radial + perpY * 0.78) * bossSpd * dt;
            if (e.y + mvy > ba.y2 - 1.0 && mvy > 0) mvy = -mvy;
            if (e.y + mvy < ba.y1 + 0.4 && mvy < 0) mvy = -mvy;
            if (e.x + mvx < ba.x1 + 0.5 && mvx < 0) mvx = -mvx;
            if (e.x + mvx > ba.x2 - 0.5 && mvx > 0) mvx = -mvx;
            const ox = e.x, oy = e.y;
            moveEntity(e, mvx, mvy, e);
            if (Math.hypot(e.x - ox, e.y - oy) < 0.002) {
              e.orbitDir = -e.orbitDir;
            }
          } else {
            moveEntity(e, mvx, mvy, e);
          }
          continue;
        }

        // ==================== ALIEN OVERLORD ENDBOSS KI (3 PHASEN!) ====================
        if (e.type === "overlord") {
          if (!e.awakened) {
            e.awakened = true;
            window.MilutinAudio.playOverlordRoar(getStereoPan(e.x, e.y));
            pShake(0.55);
            addMsgKey("msg_overlord_awake", null, "#ff55ff", 4.2);
            spawnBurst(e.x, e.y, "#cc44ff", 16);
          }

          // Sicherheits-Check für Phasenübergänge (Phase 2 <60%, Phase 3 <30%)
          updateOverlordPhase(e);

          // Reaktorschild (nur in Phase 2 zwischen 30% und 60% HP)
          if (e.phase === 2) {
            if (e.shieldTimer > 0) {
              e.shieldTimer -= dt;
            } else {
              e.shieldCooldown -= dt;
              if (e.shieldCooldown <= 0) {
                e.shieldTimer = 2.4;
                e.shieldCooldown = 8.8;
                window.MilutinAudio.playShieldUp(getStereoPan(e.x, e.y));
                spawnBurst(e.x, e.y, "#00f0ff", 14);
                spawnSparkFlash(e.x, e.y, 0.42);
              }
            }
          } else {
            e.shieldTimer = 0;
          }

          // Auflade-Phase (Telegraphing für Fächer, Radialwelle oder Nova-Bodeneinschlag!)
          if (e.chargeTimer > 0) {
            e.chargeTimer -= dt;
            e.chargeFlash = 0.14;
            if (e.chargeTimer <= 0) {
              e.attackFlash = 0.30;
              const aim = Math.atan2(dy, dx);
              const pPhase = e.phase;
              const pat = e.attackPattern;

              if (pPhase === 1) {
                if (e.chargeKind === "nova") {
                  spawnNovaStrike(p.x, p.y, 1.15, 1.65, 28);
                } else {
                  for (let f = -1; f <= 1; f++) {
                    spawnEnemyProjectile(e, aim + f * 0.22, true, 1.12, f !== 0, true);
                  }
                }
              } else if (pPhase === 2) {
                if (e.chargeKind === "nova") {
                  const perpX = -Math.sin(p.dir);
                  const perpY = Math.cos(p.dir);
                  spawnNovaStrike(p.x, p.y, 1.05, 1.7, 30);
                  spawnNovaStrike(p.x + perpX * 1.25, p.y + perpY * 1.25, 1.15, 1.5, 26);
                } else if (e.chargeKind === "radial") {
                  for (let rIdx = 0; rIdx < 6; rIdx++) {
                    const ra = aim + (rIdx * Math.PI * 2) / 6;
                    spawnEnemyProjectile(e, ra, true, 1.05, rIdx !== 0, true);
                  }
                } else {
                  for (let f = -2; f <= 2; f++) {
                    spawnEnemyProjectile(e, aim + f * 0.2, true, 1.18, f !== 0, true);
                  }
                }
              } else {
                // Phase 3: KERN-KOLLAPS (maximale Feuerkraft!)
                if (e.chargeKind === "nova") {
                  const perpX = -Math.sin(p.dir);
                  const perpY = Math.cos(p.dir);
                  spawnNovaStrike(p.x, p.y, 0.9, 1.78, 34);
                  spawnNovaStrike(p.x - perpX * 1.35, p.y - perpY * 1.35, 1.02, 1.6, 30);
                } else if (e.chargeKind === "radial") {
                  for (let rIdx = 0; rIdx < 8; rIdx++) {
                    const ra = aim + (rIdx * Math.PI * 2) / 8;
                    spawnEnemyProjectile(e, ra, true, 1.22, rIdx !== 0, true);
                  }
                } else {
                  for (let f = -2; f <= 2; f++) {
                    spawnEnemyProjectile(e, aim + f * 0.19, true, 1.34, f !== 0, true);
                  }
                }
              }

              e.attackPattern++;
              e.state = "attack";
              e.attackCooldown = pPhase === 3 ? 1.0 : pPhase === 2 ? 1.32 : 1.62;
            }
            continue;
          }

          // Overlord startet Aufladung bei Sichtkontakt
          if (los && dist < 12.5 && e.attackCooldown <= 0) {
            if (e.phase === 1) {
              e.chargeKind = (e.attackPattern % 2 === 0) ? "fan" : "nova";
            } else if (e.phase === 2) {
              const m = e.attackPattern % 3;
              e.chargeKind = m === 0 ? "fan" : m === 1 ? "nova" : "radial";
            } else {
              const m = e.attackPattern % 3;
              e.chargeKind = m === 0 ? "radial" : m === 1 ? "nova" : "fan";
            }
            e.state = "charge";
            e.chargeTimer = e.phase === 3 ? 0.36 : e.phase === 2 ? 0.46 : 0.54;
            e.chargeFlash = 0.20;
            if (e.chargeKind === "nova") {
              window.MilutinAudio.playStrikeWarn(getStereoPan(e.x, e.y));
            } else {
              window.MilutinAudio.playBossCharge(getStereoPan(e.x, e.y));
            }
            continue;
          }

          // Overlord schwebt imposant im Alien Reactor Dom & hält Abstand (~3.2..7.2)
          e.state = "strafe";
          if (e.strafeTimer <= 0) {
            e.orbitDir = Math.random() < 0.5 ? -1 : 1;
            e.strafeTimer = 1.1 + Math.random() * 1.3;
          }
          const ba = state.level.bossArena || { x1: 23.6, y1: 1.8, x2: 32.2, y2: 10.6 };
          const bossSpd = e.speed * (e.phase === 3 ? 1.42 : e.phase === 2 ? 1.22 : 1.05);
          let mvx = sepX;
          let mvy = sepY;
          if (los) {
            const nx = dx / Math.max(0.01, dist);
            const ny = dy / Math.max(0.01, dist);
            const perpX = -ny * e.orbitDir;
            const perpY = nx * e.orbitDir;
            const radial = dist > 7.2 ? 0.68 : dist < 3.2 ? -0.58 : 0.06;
            mvx += (nx * radial + perpX * 0.72) * bossSpd * dt;
            mvy += (ny * radial + perpY * 0.72) * bossSpd * dt;
            if (e.y + mvy > ba.y2 - 1.1 && mvy > 0) mvy = -mvy;
            if (e.y + mvy < ba.y1 + 0.5 && mvy < 0) mvy = -mvy;
            if (e.x + mvx < ba.x1 + 0.6 && mvx < 0) mvx = -mvx;
            if (e.x + mvx > ba.x2 - 0.6 && mvx > 0) mvx = -mvx;
            const ox = e.x, oy = e.y;
            moveEntity(e, mvx, mvy, e);
            if (Math.hypot(e.x - ox, e.y - oy) < 0.002) {
              e.orbitDir = -e.orbitDir;
            }
          } else {
            moveEntity(e, mvx, mvy, e);
          }
          continue;
        }

        // ==================== ASSAULT TROOPER KI (AGIL, STRAFE, 2ER-BURST, KITING) ====================
        if (e.type === "trooper") {
          const attackRange = 9.2;
          if (los && dist < attackRange && e.attackCooldown <= 0 && e.burstLeft === 0) {
            e.state = "attack";
            e.attackFlash = 0.2;
            const aimAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.07;
            spawnEnemyProjectile(e, aimAngle, false, 1.05, false);
            if (Math.random() < 0.4) {
              e.burstLeft = 1;
              e.burstTimer = 0.24;
              e.attackCooldown = 1.5 + Math.random() * 0.55;
            } else {
              e.attackCooldown = 1.35 + Math.random() * 0.55;
            }
          }

          if (los) {
            if (e.strafeTimer <= 0) {
              e.strafeDir = Math.random() < 0.5 ? -1 : 1;
              e.strafeTimer = 0.85 + Math.random() * 1.1;
            }
            const nx = dx / Math.max(0.01, dist);
            const ny = dy / Math.max(0.01, dist);
            const perpX = -ny * e.strafeDir;
            const perpY = nx * e.strafeDir;
            const radial = dist < 2.3 ? -0.72 : dist > 6.2 ? 0.78 : 0.05;
            const strafeWeight = dist < 8.0 ? 0.82 : 0.25;
            const ox = e.x, oy = e.y;
            e.state = dist >= 2.3 && dist <= 6.2 ? "strafe" : "chase";
            moveEntity(e, (nx * radial + perpX * strafeWeight) * e.speed * dt + sepX, (ny * radial + perpY * strafeWeight) * e.speed * dt + sepY, e);
            if (Math.hypot(e.x - ox, e.y - oy) < 0.002 && strafeWeight > 0.4) {
              e.strafeDir = -e.strafeDir;
              e.strafeTimer = 0.6;
            }
          } else {
            e.state = "chase";
            const flowTarget = getFlowSteerTarget(e);
            const tx = flowTarget ? flowTarget.x : e.lastSeenX;
            const ty = flowTarget ? flowTarget.y : e.lastSeenY;
            const fdx = tx - e.x, fdy = ty - e.y;
            const fd = Math.hypot(fdx, fdy);
            if (fd > 0.08) {
              const ox = e.x, oy = e.y;
              moveEntity(e, (fdx / fd) * e.speed * dt + sepX, (fdy / fd) * e.speed * dt + sepY, e);
              if (Math.hypot(e.x - ox, e.y - oy) < 0.002) {
                const side = (e.id % 2 === 0 ? 1 : -1);
                moveEntity(e, (-fdy / fd) * e.speed * 0.85 * side * dt, (fdx / fd) * e.speed * 0.85 * side * dt, e);
              }
            }
          }
          continue;
        }

        // ==================== PIG COP KI (STÜRMER, TELEGRAPH + SICHTBARE SCHROTGARBE!) ====================
        if (e.type === "pigcop") {
          if (e.windupTimer > 0) {
            e.windupTimer -= dt;
            if (e.windupTimer <= 0) {
              e.attackFlash = 0.26;
              const aim = Math.atan2(dy, dx);
              if (dist < 3.2 && los) {
                spawnBurst(e.x + Math.cos(aim) * 0.45, e.y + Math.sin(aim) * 0.45, "#ffaa22", 7);
                window.MilutinAudio.playShotgun(getStereoPan(e.x, e.y));
                const dmg = Math.round(Math.max(9, 20 - dist * 2.5));
                damagePlayerFn(dmg);
              } else {
                for (let s = -1; s <= 1; s++) {
                  spawnEnemyProjectile(e, aim + s * 0.13 + (Math.random() - 0.5) * 0.04, false, 1.08, s !== 0);
                }
              }
              e.state = "attack";
              e.attackCooldown = 1.55 + Math.random() * 0.55;
            }
            continue;
          }

          const attackRange = 7.2;
          if (los && dist < attackRange && e.attackCooldown <= 0) {
            e.state = "windup";
            e.windupTimer = dist < 4.6 ? 0.26 : 0.16;
            e.attackFlash = 0.1;
            continue;
          }

          if (los) {
            e.state = "chase";
            const nx = dx / Math.max(0.01, dist);
            const ny = dy / Math.max(0.01, dist);
            const approach = dist > 2.1 ? 0.95 : 0.1;
            const weave = dist > 3.2 ? Math.sin(e.animTimer * 3.1 + e.id) * 0.32 : 0;
            moveEntity(e, (nx * approach - ny * weave) * e.speed * dt + sepX, (ny * approach + nx * weave) * e.speed * dt + sepY, e);
          } else {
            e.state = "chase";
            const flowTarget = getFlowSteerTarget(e);
            const tx = flowTarget ? flowTarget.x : e.lastSeenX;
            const ty = flowTarget ? flowTarget.y : e.lastSeenY;
            const fdx = tx - e.x, fdy = ty - e.y;
            const fd = Math.hypot(fdx, fdy);
            if (fd > 0.08) {
              const ox = e.x, oy = e.y;
              moveEntity(e, (fdx / fd) * e.speed * dt + sepX, (fdy / fd) * e.speed * dt + sepY, e);
              if (Math.hypot(e.x - ox, e.y - oy) < 0.002) {
                const side = (e.id % 2 === 0 ? 1 : -1);
                moveEntity(e, (-fdy / fd) * e.speed * 0.85 * side * dt, (fdx / fd) * e.speed * 0.85 * side * dt, e);
              }
            }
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
            spawnBurst(pr.x, pr.y, pr.type === "overlord_orb" ? "#dd44ff" : pr.type === "octaball" ? "#00ffff" : "#ff5500", 4);
          }
        }

        if (!remove && pr.owner === "player") {
          for (let j = 0; j < state.enemies.length; j++) {
            const e = state.enemies[j];
            if (e.dead || e.dying) continue;
            const hitDist = e.type === "overlord" ? 0.88 : e.radius + 0.25;
            if (Math.hypot(e.x - pr.x, e.y - pr.y) < hitDist) {
              remove = true;
              triggerExplosion(pr.x, pr.y, pr.splashRadius, pr.dmg, true);
              break;
            }
          }
          if (!remove) {
            for (let j = 0; j < state.objects.length; j++) {
              const o = state.objects[j];
              if (o.dead || (o.type !== "barrel" && o.type !== "toxic_barrel" && o.type !== "crate")) continue;
              if (Math.hypot(o.x - pr.x, o.y - pr.y) < o.radius + 0.25) {
                remove = true;
                if (o.type === "toxic_barrel") explodeToxicBarrel(o);
                else triggerExplosion(pr.x, pr.y, pr.splashRadius, pr.dmg, true);
                break;
              }
            }
          }
        } else if (!remove && pr.owner === "enemy") {
          const p = state.player;
          if (!p.dead && Math.hypot(p.x - pr.x, p.y - pr.y) < p.radius + (pr.type === "overlord_orb" ? 0.34 : 0.28)) {
            remove = true;
            damagePlayerFn(pr.dmg);
            spawnBurst(pr.x, pr.y, pr.type === "overlord_orb" ? "#ee44ff" : pr.type === "octaball" ? "#00ffff" : "#ff4400", 6);
          } else {
            for (let j = 0; j < state.objects.length; j++) {
              const o = state.objects[j];
              if (o.dead || (o.type !== "barrel" && o.type !== "toxic_barrel")) continue;
              if (Math.hypot(o.x - pr.x, o.y - pr.y) < o.radius + 0.2) {
                remove = true;
                if (o.type === "toxic_barrel") explodeToxicBarrel(o);
                else explodeBarrel(o);
                break;
              }
            }
          }
        }

        if (remove) state.projectiles.splice(i, 1);
      }
    }

    // Aktive Overlord Nova-Bodenangriffe (Warnrune -> Detonation!)
    function updateStrikes(dt) {
      if (!state.strikes.length) return;
      const p = state.player;
      for (let i = state.strikes.length - 1; i >= 0; i--) {
        const st = state.strikes[i];
        st.timer -= dt;
        if (st.timer <= 0) {
          state.strikes.splice(i, 1);
          window.MilutinAudio.playNovaBlast(getStereoPan(st.x, st.y));
          spawnExplosionVisual(st.x, st.y, false);
          spawnExplosionVisual(st.x, st.y, true);
          spawnBurst(st.x, st.y, "#ff33cc", 16);
          spawnBurst(st.x, st.y, "#00f0ff", 12);
          spawnGroundDecal(st.x, st.y, "scorch", 45);

          const pd = Math.hypot(p.x - st.x, p.y - st.y);
          if (pd < st.radius + 1.4) {
            pShake(Math.max(p.shake, 0.62 * (1 - pd / (st.radius + 1.4))));
          }
          if (!p.dead && pd < st.radius) {
            const dmg = Math.round(st.dmg * (1 - (pd / st.radius) * 0.45));
            if (dmg > 2) {
              damagePlayerFn(dmg);
              addMsgKey("msg_nova_hit", null, "#ff44aa", 1.6);
            }
          }
          // Nahe Fässer durch Nova-Druckwelle auslösen
          for (let j = 0; j < state.objects.length; j++) {
            const o = state.objects[j];
            if (o.dead || (o.type !== "barrel" && o.type !== "toxic_barrel")) continue;
            if (Math.hypot(o.x - st.x, o.y - st.y) < st.radius + 0.5) {
              damageObject(o, 40);
            }
          }
        }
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
            addMsgKey("msg_medkit", { amount: pk.amount || 25 }, "#4eff88", 2.2);
            picked = true;
          }
        } else if (pk.type === "armor") {
          if (p.armor < 100) {
            p.armor = Math.min(100, p.armor + (pk.amount || 50));
            addMsgKey("msg_armor", { amount: pk.amount || 50 }, "#4eff88", 2.2);
            picked = true;
          }
        } else if (pk.type === "shells") {
          if (p.ammoShells < 50) {
            p.ammoShells = Math.min(50, p.ammoShells + (pk.amount || 10));
            addMsgKey("msg_shells", { amount: pk.amount || 10 }, "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "rockets") {
          if (p.ammoRockets < 25) {
            p.ammoRockets = Math.min(25, p.ammoRockets + (pk.amount || 4));
            addMsgKey("msg_rockets", { amount: pk.amount || 4 }, "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "shotgun") {
          if (!p.weaponsOwned[1]) {
            p.weaponsOwned[1] = true;
            p.weapon = 1;
            p.weaponSwitchAnim = 0.8;
            p.ammoShells = Math.min(50, p.ammoShells + 12);
            addMsgKey("msg_shotgun_found", null, "#ffb000", 3.0);
            sayMilutin("come_get_some");
            picked = true;
          } else if (p.ammoShells < 50) {
            p.ammoShells = Math.min(50, p.ammoShells + 10);
            addMsgKey("msg_shells_bonus", { amount: 10 }, "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "rpg") {
          if (!p.weaponsOwned[2]) {
            p.weaponsOwned[2] = true;
            p.weapon = 2;
            p.weaponSwitchAnim = 0.8;
            p.ammoRockets = Math.min(25, p.ammoRockets + 4);
            addMsgKey("msg_rpg_found", null, "#ff6622", 3.2);
            sayMilutin("blow_it_out");
            picked = true;
          } else if (p.ammoRockets < 25) {
            p.ammoRockets = Math.min(25, p.ammoRockets + 4);
            addMsgKey("msg_rockets_bonus", { amount: 4 }, "#ffd866", 2.0);
            picked = true;
          }
        } else if (pk.type === "blue_keycard") {
          p.hasBlueKey = true;
          p.armor = Math.min(100, p.armor + 10);
          p.grinTimer = 2.5;
          addMsgKey("msg_blue_keycard", null, "#00d4ff", 4.5);
          sayMilutin("got_the_key");
          picked = true;
        } else if (pk.type === "red_keycard") {
          p.hasRedKey = true;
          p.armor = Math.min(100, p.armor + 15);
          p.grinTimer = 2.5;
          addMsgKey("msg_red_keycard", null, "#ff4455", 4.5);
          sayMilutin("come_get_some");
          picked = true;
        }

        if (picked) {
          pk.taken = true;
          state.level.stats.items++;
          window.MilutinAudio.playWeaponPickup();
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
            window.MilutinAudio.playDoor(getStereoPan(d.x + 0.5, d.y + 0.5));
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
        } else if (ef.kind === "shell_casing") {
          if (ef.bounced < 2) {
            ef.x += ef.vx * dt;
            ef.y += ef.vy * dt;
            ef.z += ef.vz * dt;
            ef.vz -= 8.5 * dt;
            if (ef.z <= 0.02) {
              ef.z = 0.02;
              if (ef.vz < -1.0) {
                ef.vz = -ef.vz * 0.34;
                ef.vx *= 0.5;
                ef.vy *= 0.5;
                ef.bounced++;
                window.MilutinAudio.playShellBounce(getStereoPan(ef.x, ef.y));
              } else {
                ef.vz = 0;
                ef.vx = 0;
                ef.vy = 0;
                ef.bounced = 2;
              }
            }
          }
        }
      }
      // Kurze Lichtblitze an interaktiven Objekten abklingen lassen
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        if (o.flashTimer > 0) o.flashTimer -= dt;
        if (o.boostTimer > 0) o.boostTimer -= dt;
      }

      // Dezente Umgebungs-Partikel (Generator-Funken & Bio-Dunst an Reaktoren)
      let ambientCount = 0;
      for (let i = 0; i < state.effects.length; i++) {
        if (state.effects[i].ambient) ambientCount++;
      }
      if (ambientCount < 22) {
        const p = state.player;
        for (let i = 0; i < state.objects.length; i++) {
          const o = state.objects[i];
          if (o.dead || !o.emitsSparks) continue;
          const dSq = (o.x - p.x) * (o.x - p.x) + (o.y - p.y) * (o.y - p.y);
          if (dSq > 110) continue;
          o.sparkTimer = (o.sparkTimer || 0.5) - dt;
          if (o.sparkTimer <= 0) {
            o.sparkTimer = 0.35 + Math.random() * 0.95;
            state.effects.push({
              kind: "particle",
              ambient: true,
              x: o.x + (Math.random() - 0.5) * 0.35,
              y: o.y + (Math.random() - 0.5) * 0.35,
              vx: (Math.random() - 0.5) * 0.5,
              vy: (Math.random() - 0.5) * 0.5,
              z: 0.9 + Math.random() * 0.25,
              vz: -0.3 + Math.random() * 0.6,
              color: Math.random() < 0.5 ? "#00e5ff" : "#ffaa33",
              size: 1.2,
              life: 0.32 + Math.random() * 0.25,
              maxLife: 0.55
            });
          }
        }
        const vents = state.level.ambientVents;
        if (vents && vents.length && Math.random() < dt * 3.8) {
          const v = vents[Math.floor(Math.random() * vents.length)];
          const dSq = (v.x - p.x) * (v.x - p.x) + (v.y - p.y) * (v.y - p.y);
          if (dSq < 140) {
            state.effects.push({
              kind: "particle",
              ambient: true,
              x: v.x + (Math.random() - 0.5) * v.spread,
              y: v.y + (Math.random() - 0.5) * v.spread,
              vx: (Math.random() - 0.5) * 0.25,
              vy: (Math.random() - 0.5) * 0.25,
              z: v.z,
              vz: v.vz,
              color: v.color,
              size: 1.4,
              life: 0.75 + Math.random() * 0.45,
              maxLife: 1.2
            });
          }
        }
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

      // Gehen-Bobbing & Schrittgeräusche (wie in Milutin 3D)
      if (moving) {
        const prevBob = p.bobPhase;
        p.bobPhase += dt * (sprinting ? 13 : 9.5);
        const prevStep = Math.floor(prevBob / Math.PI);
        const nextStep = Math.floor(p.bobPhase / Math.PI);
        if (nextStep > prevStep) {
          const gx = Math.max(0, Math.min(state.level.mapW - 1, Math.floor(p.x)));
          const gy = Math.max(0, Math.min(state.level.mapH - 1, Math.floor(p.y)));
          const floorType = state.level.floorMap[gy][gx];
          window.MilutinAudio.playFootstep(floorType !== 1, sprinting);
        }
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

      // 2b. Telegrafierte Overlord Nova-Bodenangriffe (kompakte Warn-Bake am Boden, verdeckt die Sicht nicht!)
      for (let i = 0; i < state.strikes.length; i++) {
        const st = state.strikes[i];
        const urgency = 1 - Math.max(0, st.timer / st.maxTimer);
        const pulse = 0.42 + urgency * 0.16 + Math.sin(state.level.time * (14 + urgency * 16)) * 0.05;
        arr.push({
          x: st.x,
          y: st.y,
          z: 0.04,
          scale: pulse,
          canvas: sprites.strike_warn,
          fullbright: true
        });
      }

      // 3. Aktive Gegner
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        let frame;
        if (e.type === "overlord") {
          if (e.dying) {
            frame = e.flashWhite
              ? sprites.overlord.pain
              : (Math.floor(e.animTimer * 8) % 2 === 0 ? sprites.overlord.enraged0 : sprites.overlord.enraged1);
          } else if (e.flashWhite) {
            frame = sprites.overlord.pain;
          } else if (e.attackFlash > 0) {
            frame = sprites.overlord.attack;
          } else if (e.enraged) {
            frame = Math.floor(e.animTimer * 5.5) % 2 === 0 ? sprites.overlord.enraged0 : sprites.overlord.enraged1;
          } else {
            frame = Math.floor(e.animTimer * 4) % 2 === 0 ? sprites.overlord.float0 : sprites.overlord.float1;
          }
        } else if (e.attackFlash > 0) frame = sprites[e.type].attack;
        else if (e.type === "boss") frame = Math.floor(e.animTimer * 4) % 2 === 0 ? sprites.boss.float0 : sprites.boss.float1;
        else frame = Math.floor(e.animTimer * 5) % 2 === 0 ? sprites[e.type].walk0 : sprites[e.type].walk1;

        const eZ = e.type === "overlord"
          ? 0.22 + Math.sin(e.animTimer * 3.2) * 0.055
          : e.type === "boss" ? 0.22 + Math.sin(e.animTimer * 3) * 0.05 : 0;
        arr.push({
          x: e.x,
          y: e.y,
          z: eZ,
          scale: e.scale,
          canvas: frame,
          flashWhite: e.type === "overlord" && !e.dying ? false : e.flashWhite,
          fullbright: e.type === "overlord" && e.dying
        });

        // Overlord-Reaktorschild-Aura (deutlich sichtbar, solange Schild aktiv ist!)
        if (e.type === "overlord" && e.shieldTimer > 0) {
          arr.push({
            x: e.x,
            y: e.y,
            z: eZ - 0.04,
            scale: e.scale * 1.44 + Math.sin(e.animTimer * 9) * 0.04,
            canvas: sprites.overlord_shield,
            fullbright: true
          });
        }

        // Boss-Auflade-Energie-Orb / Blink-Blitz direkt am Boss sichtbar machen!
        if (e.type === "overlord" && e.chargeFlash > 0) {
          arr.push({
            x: e.x + (Math.random() - 0.5) * 0.14,
            y: e.y + (Math.random() - 0.5) * 0.14,
            z: e.chargeKind === "nova" ? eZ + 0.55 : eZ + 0.18,
            scale: e.chargeKind === "nova" ? 0.62 : 0.68,
            canvas: e.chargeKind === "nova" ? sprites.strike_warn : sprites.overlord_orb,
            fullbright: true
          });
        } else if (e.type === "boss" && (e.chargeFlash > 0 || e.blinkFlash > 0)) {
          arr.push({
            x: e.x + (Math.random() - 0.5) * 0.12,
            y: e.y + (Math.random() - 0.5) * 0.12,
            z: eZ + 0.16,
            scale: e.blinkFlash > 0 ? 0.95 : 0.56,
            canvas: e.blinkFlash > 0 ? sprites.spark_hit : sprites.octaball,
            fullbright: true
          });
        }
      }

      // 4. Objekte (Fässer, Toxic-Fässer, Kisten, Generatoren, Toilette, Konsolen, Jukebox, Exit)
      for (let i = 0; i < state.objects.length; i++) {
        const o = state.objects[i];
        let canvas = sprites[o.type];
        if (o.type === "crate" && o.dead) canvas = sprites.crate_broken;
        else if ((o.type === "barrel" || o.type === "toxic_barrel") && o.dead) continue;
        else if (o.type === "console") canvas = o.active ? sprites.console_on : sprites.console_off;
        if (!canvas) continue;
        arr.push({
          x: o.x,
          y: o.y,
          z: 0,
          scale:
            o.type === "exit_terminal" ? 1.02 :
            o.type === "jukebox" ? 0.88 :
            o.type === "generator" ? 0.86 :
            o.type === "console" ? 0.84 :
            o.type === "toilet" ? 0.72 :
            o.type === "crate" ? 0.78 : 0.74,
          canvas,
          fullbright: o.type === "exit_terminal" || o.type === "jukebox" || o.type === "generator" || o.type === "toxic_barrel"
        });
      }

      // 5. Pickups
      for (let i = 0; i < state.pickups.length; i++) {
        const pk = state.pickups[i];
        if (pk.taken) continue;
        const canvas = sprites[pk.type];
        if (!canvas) continue;
        const isKey = pk.type === "blue_keycard" || pk.type === "red_keycard";
        arr.push({
          x: pk.x,
          y: pk.y,
          z: pk.z,
          scale: isKey ? 0.62 : pk.type === "rpg" || pk.type === "shotgun" ? 0.72 : 0.58,
          canvas,
          fullbright: isKey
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

      // 7. Explosionen, Treffer-Funken & ausgeworfene Patronenhülsen
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "explosion") {
          const t = 1 - ef.life / ef.maxLife;
          const prefix = ef.toxic ? "toxic_explosion" : "explosion";
          const key = t < 0.3 ? prefix + "0" : t < 0.65 ? prefix + "1" : prefix + "2";
          arr.push({
            x: ef.x,
            y: ef.y,
            z: ef.z + t * 0.22,
            scale: ef.scale * (0.75 + t * 0.62),
            canvas: sprites[key],
            fullbright: true
          });
        } else if (ef.kind === "spark_flash") {
          const t = 1 - ef.life / ef.maxLife;
          arr.push({
            x: ef.x,
            y: ef.y,
            z: ef.z,
            scale: ef.scale * (0.8 + t * 0.5),
            canvas: sprites.spark_hit,
            fullbright: true
          });
        } else if (ef.kind === "shell_casing") {
          arr.push({
            x: ef.x,
            y: ef.y,
            z: ef.z,
            scale: ef.scale,
            canvas: sprites.shell_casing,
            fullbright: false
          });
        }
      }

      // 8. 3D-Partikel (Blut, Funken, Splitter + Warn-Ring für Overlord Nova-Einschläge!)
      const parts = [];
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "particle") parts.push(ef);
      }
      for (let i = 0; i < state.strikes.length; i++) {
        const st = state.strikes[i];
        const urg = 1 - Math.max(0, st.timer / st.maxTimer);
        const ringPts = 12;
        const baseRot = state.level.time * (2.2 + urg * 3.5);
        for (let k = 0; k < ringPts; k++) {
          const a = baseRot + (k * Math.PI * 2) / ringPts;
          const px = st.x + Math.cos(a) * st.radius;
          const py = st.y + Math.sin(a) * st.radius;
          if (!isSolidCell(Math.floor(px), Math.floor(py), false)) {
            parts.push({
              x: px,
              y: py,
              z: 0.06 + urg * 0.14,
              color: k % 2 === 0 ? "#ff44cc" : "#ffee66",
              size: 1.5 + urg * 0.8
            });
          }
        }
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

      // 1. Stationäre Raumlichter (Neon, Deckenlampen, Security-Alarm, Keycard, Exit, Boss-Reaktoren)
      const statics = lv.staticLights || [];
      const bossEntity = state.enemies.find(e => (e.type === "boss" || e.type === "overlord") && !e.dead);
      const bossEnraged = !!(bossEntity && bossEntity.enraged);
      const bossPhase3 = !!(bossEntity && bossEntity.type === "overlord" && bossEntity.phase === 3);
      const bossDying = !!(bossEntity && bossEntity.dying);

      for (let i = 0; i < statics.length; i++) {
        const sl = statics[i];
        if (sl.alarmOnly && !lv.alarmActive) continue;
        if (sl.alarmOffOnly && lv.alarmActive) continue;
        if (sl.keycardGlow) {
          const wantType = sl.keyType === "red" ? "red_keycard" : "blue_keycard";
          const kc = state.pickups.find(pk => pk.type === wantType);
          if (!kc || kc.taken) continue;
        }
        // Boss-Reaktorlichter schalten in der Wut-/Kern-Kollapsphase auf bedrohliches Rot-Magenta/Glutrot um!
        if (sl.reactorLight && (bossEnraged || bossDying)) {
          const fastPulse = 0.72 + 0.28 * Math.sin(t * (bossPhase3 ? 9.5 : 6.8) + i);
          lights.push({
            x: sl.x,
            y: sl.y,
            z: sl.z,
            radius: sl.radius + (bossPhase3 ? 1.4 : 0.8),
            r: 255,
            g: bossPhase3 ? 65 + Math.floor(Math.sin(t * 7.5) * 45) : 40 + Math.floor(Math.sin(t * 4.5) * 25),
            b: bossPhase3 ? 30 + Math.floor(Math.sin(t * 5.0) * 20) : 155,
            intensity: (bossPhase3 ? 1.2 : 1.05) * fastPulse
          });
          continue;
        }
        let inten = sl.intensity;
        if (sl.pulseSpeed) {
          inten *= 0.78 + 0.22 * Math.sin(t * sl.pulseSpeed + i * 1.3);
        }
        lights.push({
          staticIdx: i,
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

      // 3. Aktive Explosionen (Feuerlicht ODER giftgrünes Säurelicht!)
      for (let i = 0; i < state.effects.length; i++) {
        const ef = state.effects[i];
        if (ef.kind === "explosion") {
          const k = Math.max(0.2, ef.life / ef.maxLife);
          if (ef.toxic) {
            lights.push({
              x: ef.x,
              y: ef.y,
              z: 0.45,
              radius: 7.0,
              r: 55,
              g: 255,
              b: 110,
              intensity: k * 1.4
            });
          } else {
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
      }

      // 4. Fliegende Projektile als dynamische bewegliche Lichtquellen!
      for (let i = 0; i < state.projectiles.length; i++) {
        const pr = state.projectiles[i];
        if (pr.type === "rocket") {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 3.4, r: 255, g: 130, b: 35, intensity: 0.95 });
        } else if (pr.type === "overlord_orb") {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 4.1, r: 220, g: 65, b: 255, intensity: 1.15 });
        } else if (pr.type === "octaball") {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 3.8, r: 30, g: 235, b: 255, intensity: 1.0 });
        } else {
          lights.push({ x: pr.x, y: pr.y, z: pr.z, radius: 2.9, r: 255, g: 80, b: 30, intensity: 0.9 });
        }
      }

      // 4b. Aktive Nova-Bodenwarnungen des Alien Overlords
      for (let i = 0; i < state.strikes.length; i++) {
        const st = state.strikes[i];
        const urg = 1 - Math.max(0, st.timer / st.maxTimer);
        const blink = 0.65 + 0.35 * Math.sin(t * (12 + urg * 18));
        lights.push({
          x: st.x,
          y: st.y,
          z: 0.25,
          radius: 3.4,
          r: 255,
          g: 45,
          b: 165,
          intensity: 0.95 * blink
        });
      }

      // 5. Gegner-Mündungsfeuer & Boss-Auflade-/Blink-/Kernlicht
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        if (e.type === "overlord") {
          if (e.dying) {
            lights.push({ x: e.x, y: e.y, z: 0.75, radius: 6.2, r: 255, g: 185, b: 65, intensity: 1.35 });
          } else if (e.shieldTimer > 0) {
            lights.push({ x: e.x, y: e.y, z: 0.65, radius: 5.2, r: 40, g: 235, b: 255, intensity: 1.15 });
          } else if (e.chargeFlash > 0 || e.attackFlash > 0) {
            lights.push({ x: e.x, y: e.y, z: 0.65, radius: 5.4, r: 220, g: 85, b: 255, intensity: 1.3 });
          } else if (e.phase === 3) {
            lights.push({ x: e.x, y: e.y, z: 0.65, radius: 5.0, r: 255, g: 75, b: 35, intensity: 1.08 });
          } else {
            const glowPulse = 0.78 + 0.22 * Math.sin(t * 4.2);
            lights.push({ x: e.x, y: e.y, z: 0.6, radius: 4.4, r: 185, g: 75, b: 255, intensity: 0.85 * glowPulse });
          }
        } else if (e.type === "boss" && (e.chargeFlash > 0 || e.blinkFlash > 0)) {
          lights.push({ x: e.x, y: e.y, z: 0.55, radius: 4.2, r: 0, g: 240, b: 255, intensity: 1.25 });
        } else if (e.attackFlash > 0) {
          if (e.type === "pigcop") {
            lights.push({ x: e.x, y: e.y, z: 0.55, radius: 3.4, r: 255, g: 170, b: 60, intensity: 1.0 });
          } else if (e.type === "boss") {
            lights.push({ x: e.x, y: e.y, z: 0.5, radius: 4.2, r: 0, g: 240, b: 255, intensity: 1.1 });
          } else {
            lights.push({ x: e.x, y: e.y, z: 0.5, radius: 2.8, r: 255, g: 95, b: 35, intensity: 0.85 });
          }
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
      updatePlayerFlowField(dt);
      updateEnemies(dt);
      updateProjectiles(dt);
      updateStrikes(dt);
      updatePickups(dt);
      updateEffects(dt);
      if (state.bossDefeatedFlash > 0) state.bossDefeatedFlash = Math.max(0, state.bossDefeatedFlash - dt * 1.1);

      // Kontext-Hinweis & Gegner-Anvisierung ermitteln
      const interact = findInteractTarget();
      state.promptText = interact ? interact.label : "";
      const p = state.player;
      const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
      let bestEnemy = null;
      let bestDot = 0.91;

      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];

        // Overlord Todes-Sequenz (Kern-Kollaps über ~2.1s)
        if (e.dying) {
          e.dyingTimer -= dt;
          e.animTimer += dt * 5.5;
          e.flashWhite = Math.floor(e.animTimer * 6) % 2 === 0;
          e.dyingExplodeTick -= dt;
          if (e.dyingExplodeTick <= 0) {
            e.dyingExplodeTick = 0.24 + Math.random() * 0.1;
            const ox = e.x + (Math.random() - 0.5) * 1.15;
            const oy = e.y + (Math.random() - 0.5) * 1.15;
            const isTox = Math.random() < 0.4;
            spawnExplosionVisual(ox, oy, isTox);
            spawnBurst(ox, oy, isTox ? "#55ff99" : "#ff66ff", 10);
            spawnBurst(ox, oy, "#ffaa33", 6);
            window.MilutinAudio.playExplosion(getStereoPan(ox, oy));
            pShake(0.35 + (2.1 - Math.max(0, e.dyingTimer)) * 0.25);
          }
          if (e.dyingTimer <= 0) {
            e.dying = false;
            e.dead = true;
            e.hp = 0;
            e.flashWhite = false;
            e.deathTimer = 0.9;
            state.level.stats.kills++;
            state.bossDefeatedFlash = 0.85;
            pShake(1.0);
            spawnExplosionVisual(e.x, e.y, false);
            spawnExplosionVisual(e.x + 0.35, e.y - 0.25, true);
            spawnExplosionVisual(e.x - 0.3, e.y + 0.25, false);
            spawnBurst(e.x, e.y, "#ff55ff", 22);
            spawnBurst(e.x, e.y, "#ffaa22", 18);
            spawnBurst(e.x, e.y, "#00f5ff", 16);
            spawnGroundDecal(e.x, e.y, "toxic_splat", 80);
            window.MilutinAudio.playExplosion(getStereoPan(e.x, e.y));
            // Belohnungs-Pickups direkt am gefallenen Endboss
            const dropSpots = [
              { type: "medkit", x: e.x - 0.8, y: e.y - 0.6, amount: 50 },
              { type: "armor", x: e.x + 0.8, y: e.y - 0.5, amount: 50 },
              { type: "rockets", x: e.x, y: e.y + 0.9, amount: 6 }
            ];
            for (let d = 0; d < dropSpots.length; d++) {
              const ds = dropSpots[d];
              if (!isSolidCell(Math.floor(ds.x), Math.floor(ds.y), false)) {
                state.pickups.push({ ...ds, taken: false, bobPhase: d, z: 0.08 });
              }
            }
            state.player.grinTimer = 4.5;
            addMsgKey("msg_overlord_defeated", null, "#4eff88", 6.0);
            sayMilutin("hail_to_king");
          }
          continue;
        }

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

      // Security-Alarm-Sirene (räumlich aus dem levelabhängigen alarmZone-Bereich!)
      const az = state.level.alarmZone;
      if (state.level.alarmActive && az && p.x >= az.x1 && p.y >= az.y1 && p.x <= az.x2 && p.y <= az.y2) {
        let nearestLight = null;
        let bestDist = 11.0;
        const sls = state.level.staticLights || [];
        for (let i = 0; i < sls.length; i++) {
          const sl = sls[i];
          if (!sl.alarmOnly) continue;
          const d = Math.hypot(p.x - sl.x, p.y - sl.y);
          if (d < bestDist) { bestDist = d; nearestLight = sl; }
        }
        if (nearestLight) {
          const vol = Math.max(0.15, 1.0 - bestDist / 10.5);
          window.MilutinAudio.playAlarmSiren(getStereoPan(nearestLight.x, nearestLight.y), vol);
        }
      }

      // Adaptive Musik-Intensität anhand naher alarmierter Gegner, Kampflärm & Boss-Raum
      let alertedNear = 0;
      let bossAlive = false;
      let endbossAlive = false;
      const ba = state.level.bossArena;
      const pInBossArena = !ba || (p.x >= ba.x1 && p.x <= ba.x2 && p.y >= ba.y1 && p.y <= ba.y2);
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.dead) continue;
        if (e.type === "overlord") {
          bossAlive = true;
          endbossAlive = true;
          // Betritt der Spieler die Boss-Arena, erwacht der Alien Overlord sofort!
          if (!e.awakened && !p.dead && pInBossArena) {
            e.awakened = true;
            e.alerted = true;
            e.state = "chase";
            e.attackCooldown = 1.1;
            e.shieldCooldown = 4.5;
            window.MilutinAudio.playOverlordRoar(getStereoPan(e.x, e.y));
            p.shake = Math.max(p.shake, 0.55);
            addMsgKey("msg_overlord_awake", null, "#ff55ff", 4.2);
            sayMilutin("take_out_trash");
            spawnBurst(e.x, e.y, "#cc44ff", 18);
          }
          if (e.alerted || e.awakened) alertedNear += 3;
        } else if (e.type === "boss") {
          bossAlive = true;
          if (e.alerted) alertedNear += 2;
        } else if (e.alerted && Math.hypot(e.x - p.x, e.y - p.y) < 13.0) {
          alertedNear++;
        }
      }
      const inBossRoom = bossAlive && (!ba || pInBossArena || state.enemies.some((e) => e.type === "overlord" && !e.dead && e.awakened));
      const combat = Math.min(1.0, 0.22 + alertedNear * 0.26 + (p.muzzleFlash > 0 ? 0.25 : 0));
      window.MilutinAudio.setCombatIntensity(combat, inBossRoom, inBossRoom && endbossAlive);

      // Nachrichten-Ticker
      for (let i = state.messages.length - 1; i >= 0; i--) {
        state.messages[i].timer -= dt;
        if (state.messages[i].timer <= 0) state.messages.splice(i, 1);
      }
      if (state.milutinLineTimer > 0) state.milutinLineTimer -= dt;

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
      addSystemMessage(text, color, duration) {
        if (state) addMessage(text, color, duration);
      },
      onLanguageChange() {
        if (!state) return;
        if (window.MilutinI18n && typeof window.MilutinI18n.getLevelMeta === "function") {
          const locMeta = window.MilutinI18n.getLevelMeta(state.level.id);
          state.level.title = locMeta.title;
          state.level.name = locMeta.name;
        }
        for (let i = 0; i < state.messages.length; i++) {
          const msg = state.messages[i];
          if (msg.key) {
            msg.text = t(msg.key, msg.params);
          }
        }
        if (state.milutinQuoteId) {
          state.milutinLine = quote(state.milutinQuoteId);
        }
        const interact = findInteractTarget();
        state.promptKey = interact ? interact.promptKey : null;
        state.promptText = interact ? interact.label : "";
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
