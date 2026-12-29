// Prozedurale Retro-Pixel-Texturen, Sprites, Waffen und Duke-HUD-Porträt
window.DukeTextures = (function () {
  const TEX_SIZE = 64;
  const SPRITE_SIZE = 64;

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function makeCtx(c) {
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return ctx;
  }

  // Deterministischer Zufallsgenerator für konsistente Pixel-Texturen
  function seededRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function toPixelBuffer(canvas) {
    const ctx = makeCtx(canvas);
    return {
      canvas,
      width: canvas.width,
      height: canvas.height,
      data: ctx.getImageData(0, 0, canvas.width, canvas.height).data
    };
  }

  // ==================== WANDTEXTUREN (64x64) ====================
  function buildWallTextures() {
    const walls = {};

    // 1: Industrie-Beton + Neon-Leuchtstreifen (Neo-Los Angeles / Duke3D Stil)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(101);
      ctx.fillStyle = "#4e4b52";
      ctx.fillRect(0, 0, 64, 64);
      // Beton-Körnung
      for (let i = 0; i < 650; i++) {
        const v = 60 + Math.floor(rnd() * 45);
        ctx.fillStyle = `rgb(${v},${v - 2},${v + 4})`;
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
      }
      // Betonplatten-Fugen
      ctx.fillStyle = "#2b292e";
      ctx.fillRect(0, 0, 64, 3);
      ctx.fillRect(0, 61, 64, 3);
      ctx.fillRect(0, 0, 3, 64);
      ctx.fillRect(61, 0, 3, 64);
      ctx.fillRect(0, 31, 64, 2);
      // Dübellöcher
      ctx.fillStyle = "#1c1a1f";
      [[6, 6], [55, 6], [6, 55], [55, 55], [6, 25], [55, 25]].forEach(([x, y]) => {
        ctx.fillRect(x, y, 3, 3);
      });
      // Neon-Cyan & Magenta Zierleiste
      ctx.fillStyle = "#1d1b24";
      ctx.fillRect(0, 34, 64, 12);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(2, 36, 60, 3);
      ctx.fillStyle = "#ff2e93";
      ctx.fillRect(2, 41, 60, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(4, 36, 16, 1);
      ctx.fillRect(38, 41, 18, 1);
      walls[1] = toPixelBuffer(c);
    }

    // 2: Alien- / Tech-Wand (dunkles Metall mit grün-leuchtenden Adern)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(202);
      ctx.fillStyle = "#252b29";
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 8) {
        for (let x = 0; x < 64; x += 16) {
          const shade = 32 + Math.floor(rnd() * 18);
          ctx.fillStyle = `rgb(${shade},${shade + 10},${shade + 5})`;
          ctx.fillRect(x + 1, y + 1, 14, 6);
        }
      }
      // Vertikale Tech-Säulen & Rohre
      ctx.fillStyle = "#121614";
      ctx.fillRect(28, 0, 8, 64);
      ctx.fillStyle = "#39ff6a";
      ctx.fillRect(30, 2, 4, 60);
      ctx.fillStyle = "#b8ffcc";
      ctx.fillRect(31, 6, 2, 12);
      ctx.fillRect(31, 38, 2, 14);
      // Lüftungsschlitze links
      ctx.fillStyle = "#101412";
      for (let y = 10; y < 54; y += 6) {
        ctx.fillRect(6, y, 16, 3);
      }
      walls[2] = toPixelBuffer(c);
    }

    // 3: Gefahren-Säule / Warnbeton (Gelb-Schwarz)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(303);
      ctx.fillStyle = "#56524a";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 450; i++) {
        const v = 55 + Math.floor(rnd() * 45);
        ctx.fillStyle = `rgb(${v},${v - 3},${v - 7})`;
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
      }
      ctx.fillStyle = "#24211e";
      ctx.fillRect(0, 0, 64, 4);
      ctx.fillRect(0, 60, 64, 4);
      ctx.fillRect(0, 0, 4, 64);
      ctx.fillRect(60, 0, 4, 64);
      // Diagonal-Warnstreifen oben und unten
      for (let band of [8, 44]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(4, band, 56, 12);
        ctx.clip();
        ctx.fillStyle = "#e6a800";
        ctx.fillRect(0, band, 64, 12);
        ctx.fillStyle = "#181512";
        for (let x = -20; x < 84; x += 12) {
          ctx.beginPath();
          ctx.moveTo(x, band);
          ctx.lineTo(x + 6, band);
          ctx.lineTo(x - 2, band + 12);
          ctx.lineTo(x - 8, band + 12);
          ctx.fill();
        }
        ctx.restore();
      }
      // Mittlere Metallplatte
      ctx.fillStyle = "#6c675e";
      ctx.fillRect(10, 24, 44, 16);
      ctx.fillStyle = "#36332e";
      ctx.fillRect(12, 26, 40, 12);
      ctx.fillStyle = "#ff4400";
      ctx.fillRect(26, 29, 12, 6);
      ctx.fillStyle = "#ffaa66";
      ctx.fillRect(28, 30, 4, 2);
      walls[3] = toPixelBuffer(c);
    }

    // 4: Security-Wand (dunkles Metall, roter Alarmstreifen)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(404);
      ctx.fillStyle = "#2a262d";
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 16) {
        ctx.fillStyle = "#18161c";
        ctx.fillRect(0, y, 64, 2);
        ctx.fillStyle = "#3b3540";
        ctx.fillRect(0, y + 2, 64, 2);
      }
      for (let i = 0; i < 350; i++) {
        const v = 30 + Math.floor(rnd() * 30);
        ctx.fillStyle = `rgb(${v},${v - 4},${v})`;
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
      }
      // Rotes Warnband
      ctx.fillStyle = "#7a1018";
      ctx.fillRect(0, 26, 64, 12);
      ctx.fillStyle = "#ff2438";
      ctx.fillRect(0, 28, 64, 3);
      ctx.fillStyle = "#ff8894";
      ctx.fillRect(4, 28, 14, 2);
      ctx.fillRect(44, 28, 14, 2);
      // Warnleuchte
      ctx.fillStyle = "#111";
      ctx.fillRect(22, 44, 20, 12);
      ctx.fillStyle = "#ff2a2a";
      ctx.fillRect(25, 47, 14, 6);
      ctx.fillStyle = "#ffbbbb";
      ctx.fillRect(27, 48, 4, 2);
      walls[4] = toPixelBuffer(c);
    }

    // 5: Exit-Wand (Industrie-Rahmen mit grün leuchtendem EXIT-Schild)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#35393c";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#1d2022";
      ctx.fillRect(0, 0, 64, 4);
      ctx.fillRect(0, 60, 64, 4);
      ctx.fillRect(0, 0, 4, 64);
      ctx.fillRect(60, 0, 4, 64);
      // Grünes Leuchtschild
      ctx.fillStyle = "#0b3d1f";
      ctx.fillRect(8, 14, 48, 24);
      ctx.strokeStyle = "#38ff80";
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 14, 48, 24);
      ctx.fillStyle = "#4cff92";
      ctx.font = "bold 15px monospace";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", 32, 31);
      // Grüner Pfeil darunter
      ctx.fillStyle = "#2de66e";
      ctx.fillRect(26, 46, 12, 8);
      walls[5] = toPixelBuffer(c);
    }

    // 6: Neon-Mauerwerk / Kanalisations-Ziegel (Duke3D L.A. Rumble Flair)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(606);
      ctx.fillStyle = "#2c2230";
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 8) {
        const offset = (y / 8) % 2 === 0 ? 0 : 8;
        for (let x = -16; x < 64; x += 16) {
          const bx = x + offset;
          const r = 58 + Math.floor(rnd() * 26);
          ctx.fillStyle = `rgb(${r},${Math.floor(r * 0.72)},${Math.floor(r * 0.85)})`;
          ctx.fillRect(bx + 1, y + 1, 14, 6);
        }
      }
      ctx.fillStyle = "#17111a";
      for (let y = 0; y < 64; y += 8) {
        ctx.fillRect(0, y, 64, 1);
      }
      // Pink-Magenta Neon-Röhre in der Mitte
      ctx.fillStyle = "#180818";
      ctx.fillRect(0, 26, 64, 12);
      ctx.fillStyle = "#ff1e8e";
      ctx.fillRect(2, 29, 60, 6);
      ctx.fillStyle = "#ffb8de";
      ctx.fillRect(4, 30, 56, 2);
      walls[6] = toPixelBuffer(c);
    }

    // 7: Geheimwand (Wartungspaneel — sieht fast normal aus, verräterische Schrauben)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#4a484e";
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = "#242228";
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 56, 56);
      ctx.fillStyle = "#3a383f";
      ctx.fillRect(8, 8, 48, 48);
      ctx.fillStyle = "#595660";
      ctx.fillRect(10, 10, 44, 44);
      ctx.fillStyle = "#221f26";
      [[12, 12], [48, 12], [12, 48], [48, 48]].forEach(([x, y]) => ctx.fillRect(x, y, 4, 4));
      // Dezentes grünes Blinklicht oben
      ctx.fillStyle = "#22aa44";
      ctx.fillRect(28, 12, 8, 4);
      walls[7] = toPixelBuffer(c);
    }

    // Tür normal (slide door — Stahl + gelb/orange Warnbalken)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#3f444d";
      ctx.fillRect(0, 0, 64, 64);
      // Türrahmen oben & unten
      ctx.fillStyle = "#1d2026";
      ctx.fillRect(0, 0, 64, 6);
      ctx.fillRect(0, 58, 64, 6);
      // Paneele
      ctx.fillStyle = "#525966";
      ctx.fillRect(4, 8, 26, 18);
      ctx.fillRect(34, 8, 26, 18);
      ctx.fillRect(4, 38, 26, 18);
      ctx.fillRect(34, 38, 26, 18);
      // Mittelnaht
      ctx.fillStyle = "#14161a";
      ctx.fillRect(30, 6, 4, 52);
      // Warnstreifen in der Mitte
      ctx.fillStyle = "#e68a00";
      ctx.fillRect(2, 28, 60, 8);
      ctx.fillStyle = "#141414";
      for (let x = 4; x < 60; x += 10) {
        ctx.fillRect(x, 28, 4, 8);
      }
      walls.door_normal = toPixelBuffer(c);
    }

    // Tür blau (Blue Keycard Door)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#1f3554";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#0e1a2c";
      ctx.fillRect(0, 0, 64, 6);
      ctx.fillRect(0, 58, 64, 6);
      ctx.fillRect(30, 6, 4, 52);
      ctx.fillStyle = "#2c4f80";
      ctx.fillRect(4, 8, 24, 48);
      ctx.fillRect(36, 8, 24, 48);
      // Leuchtendes blaues Band
      ctx.fillStyle = "#00a8ff";
      ctx.fillRect(2, 22, 60, 14);
      ctx.fillStyle = "#c7f0ff";
      ctx.fillRect(4, 24, 56, 3);
      // Schloss-Symbol
      ctx.fillStyle = "#091524";
      ctx.fillRect(25, 25, 14, 10);
      ctx.fillStyle = "#4cd4ff";
      ctx.fillRect(27, 27, 10, 6);
      walls.door_blue = toPixelBuffer(c);
    }

    // Geheimtür (ähnlich wie Wand 7)
    walls.door_secret = walls[7];

    return walls;
  }

  // ==================== BODEN & DECKE (64x64) ====================
  function buildFloorCeilTextures() {
    const floors = {};

    // Boden 0: Industrie-Fliesen
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(901);
      ctx.fillStyle = "#3a383d";
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 32) {
        for (let x = 0; x < 64; x += 32) {
          const v = 54 + Math.floor(rnd() * 16);
          ctx.fillStyle = `rgb(${v},${v - 2},${v + 2})`;
          ctx.fillRect(x + 1, y + 1, 30, 30);
        }
      }
      ctx.fillStyle = "#1f1e22";
      ctx.fillRect(0, 0, 64, 2);
      ctx.fillRect(0, 32, 64, 2);
      ctx.fillRect(0, 0, 2, 64);
      ctx.fillRect(32, 0, 2, 64);
      for (let i = 0; i < 200; i++) {
        const v = 35 + Math.floor(rnd() * 30);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
      }
      floors[0] = toPixelBuffer(c);
    }

    // Boden 1: Asphalt / Straße (Startbereich)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(902);
      ctx.fillStyle = "#2e2d33";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 500; i++) {
        const v = 32 + Math.floor(rnd() * 28);
        ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
      }
      // Markierung
      ctx.fillStyle = "#5a5022";
      ctx.fillRect(28, 8, 6, 18);
      ctx.fillRect(28, 38, 6, 18);
      floors[1] = toPixelBuffer(c);
    }

    // Boden 2: Tech-Metallboden (grün/dunkel)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#242d29";
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 16) {
        ctx.fillStyle = "#121815";
        ctx.fillRect(0, y, 64, 3);
        ctx.fillStyle = "#33453d";
        ctx.fillRect(0, y + 3, 64, 2);
      }
      ctx.fillStyle = "#1d2622";
      ctx.fillRect(0, 0, 3, 64);
      ctx.fillRect(61, 0, 3, 64);
      ctx.fillStyle = "#2ea65a";
      ctx.fillRect(8, 14, 6, 2);
      ctx.fillRect(50, 46, 6, 2);
      floors[2] = toPixelBuffer(c);
    }

    // Decke 0: Betondecke mit Neon-Lampe
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(911);
      ctx.fillStyle = "#26252b";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 250; i++) {
        const v = 28 + Math.floor(rnd() * 20);
        ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
        ctx.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 2, 2);
      }
      ctx.fillStyle = "#151419";
      ctx.fillRect(0, 0, 64, 4);
      ctx.fillRect(0, 60, 64, 4);
      ctx.fillRect(0, 0, 4, 64);
      ctx.fillRect(60, 0, 4, 64);
      // Deckenleuchte in der Mitte
      ctx.fillStyle = "#181a22";
      ctx.fillRect(14, 24, 36, 16);
      ctx.fillStyle = "#b8f4ff";
      ctx.fillRect(18, 28, 28, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(22, 30, 20, 4);
      floors.ceil0 = toPixelBuffer(c);
    }

    // Decke 1: Tech-Decke (dunkelgrün)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#17201c";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#0c120f";
      ctx.fillRect(0, 0, 64, 6);
      ctx.fillRect(0, 58, 64, 6);
      ctx.fillRect(0, 0, 6, 64);
      ctx.fillRect(58, 0, 6, 64);
      ctx.fillStyle = "#293a33";
      ctx.fillRect(10, 28, 44, 8);
      ctx.fillStyle = "#44ff88";
      ctx.fillRect(16, 30, 32, 4);
      floors.ceil1 = toPixelBuffer(c);
    }

    return floors;
  }

  // ==================== SPRITES (64x64) ====================
  function buildSpriteCanvas(drawFn) {
    const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = makeCtx(c);
    drawFn(ctx);
    return c;
  }

  function buildSprites() {
    const sp = {};

    // --- ASSAULT TROOPER (Alien-Soldat in roter Kampfrüstung, Duke3D-Klassiker) ---
    function drawTrooper(ctx, pose) {
      // pose: 'walk0', 'walk1', 'attack', 'pain', 'dead'
      if (pose === "dead") {
        ctx.fillStyle = "#5a0f14";
        ctx.fillRect(10, 48, 44, 12);
        ctx.fillStyle = "#b81d28";
        ctx.fillRect(16, 46, 16, 10);
        ctx.fillRect(34, 48, 14, 8);
        ctx.fillStyle = "#4ad65e";
        ctx.fillRect(26, 46, 12, 8);
        ctx.fillStyle = "#1b171c";
        ctx.fillRect(32, 50, 22, 6);
        return;
      }
      const legOff = pose === "walk0" ? -2 : pose === "walk1" ? 2 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const armorMain = isPain ? "#ffffff" : "#c9222e";
      const armorDark = isPain ? "#ffb8b8" : "#7e131c";
      const alienSkin = isPain ? "#ffffff" : "#56d962";

      // Beine
      ctx.fillStyle = "#1e1c24";
      ctx.fillRect(22, 44 + legOff, 8, 16);
      ctx.fillRect(34, 44 - legOff, 8, 16);
      ctx.fillStyle = armorDark;
      ctx.fillRect(20, 38 + legOff, 10, 8);
      ctx.fillRect(34, 38 - legOff, 10, 8);
      ctx.fillStyle = "#111";
      ctx.fillRect(20, 58, 11, 4);
      ctx.fillRect(33, 58, 11, 4);

      // Torso / Rüstung
      ctx.fillStyle = armorMain;
      ctx.fillRect(18, 20, 28, 22);
      ctx.fillStyle = armorDark;
      ctx.fillRect(18, 20, 6, 22);
      ctx.fillRect(40, 20, 6, 22);
      // Brustpanzer & Details
      ctx.fillStyle = "#2a0b10";
      ctx.fillRect(24, 26, 16, 12);
      ctx.fillStyle = "#ffae00";
      ctx.fillRect(28, 28, 8, 4);

      // Schultern
      ctx.fillStyle = armorMain;
      ctx.fillRect(13, 18, 8, 10);
      ctx.fillRect(43, 18, 8, 10);

      // Alien-Kopf
      ctx.fillStyle = alienSkin;
      ctx.fillRect(22, 6, 20, 14);
      ctx.fillRect(19, 10, 4, 8);
      ctx.fillRect(41, 10, 4, 8);
      // Helm-Kappe
      ctx.fillStyle = armorDark;
      ctx.fillRect(21, 4, 22, 5);
      // Glühende Augen
      ctx.fillStyle = isAttack ? "#ffee55" : "#ff2020";
      ctx.fillRect(25, 11, 5, 4);
      ctx.fillRect(34, 11, 5, 4);
      ctx.fillStyle = "#fff";
      ctx.fillRect(26, 11, 2, 2);
      ctx.fillRect(35, 11, 2, 2);

      // Blastergun
      if (isAttack) {
        ctx.fillStyle = "#2b2d36";
        ctx.fillRect(22, 29, 20, 10);
        ctx.fillStyle = "#ff4422";
        ctx.fillRect(26, 27, 12, 14);
        ctx.fillStyle = "#ffff88";
        ctx.fillRect(29, 30, 6, 8);
      } else {
        ctx.fillStyle = "#282b34";
        ctx.fillRect(36, 32, 18, 7);
        ctx.fillStyle = "#00e5ff";
        ctx.fillRect(49, 33, 4, 4);
      }
    }

    sp.trooper = {
      walk0: buildSpriteCanvas((ctx) => drawTrooper(ctx, "walk0")),
      walk1: buildSpriteCanvas((ctx) => drawTrooper(ctx, "walk1")),
      attack: buildSpriteCanvas((ctx) => drawTrooper(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawTrooper(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawTrooper(ctx, "dead"))
    };

    // --- PIG COP (Duke3D-Ikone: Schweine-Polizist in blauer Uniform) ---
    function drawPigCop(ctx, pose) {
      if (pose === "dead") {
        ctx.fillStyle = "#183766";
        ctx.fillRect(8, 48, 48, 12);
        ctx.fillStyle = "#d98894";
        ctx.fillRect(22, 46, 20, 10);
        ctx.fillStyle = "#111";
        ctx.fillRect(34, 50, 18, 6);
        return;
      }
      const legOff = pose === "walk0" ? -2 : pose === "walk1" ? 2 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const uniMain = isPain ? "#ffffff" : "#21569e";
      const uniDark = isPain ? "#b8d4ff" : "#12335e";
      const skin = isPain ? "#ffffff" : "#e08e9a";

      // Beine
      ctx.fillStyle = uniDark;
      ctx.fillRect(19, 44 + legOff, 10, 16);
      ctx.fillRect(35, 44 - legOff, 10, 16);
      ctx.fillStyle = "#0d0d12";
      ctx.fillRect(18, 58, 12, 4);
      ctx.fillRect(34, 58, 12, 4);

      // Bulliger Körper
      ctx.fillStyle = uniMain;
      ctx.fillRect(14, 20, 36, 24);
      ctx.fillStyle = "#10243d";
      ctx.fillRect(16, 34, 32, 6);
      ctx.fillStyle = "#f0c040";
      ctx.fillRect(29, 35, 6, 4); // Gürtelschnalle
      // Polizeisterne
      ctx.fillStyle = "#ffd700";
      ctx.fillRect(19, 25, 5, 5);

      // Schweinekopf
      ctx.fillStyle = skin;
      ctx.fillRect(18, 4, 28, 17);
      // Ohren
      ctx.fillStyle = "#c86b78";
      ctx.fillRect(15, 2, 6, 7);
      ctx.fillRect(43, 2, 6, 7);
      // Polizeimütze
      ctx.fillStyle = uniDark;
      ctx.fillRect(17, 3, 30, 6);
      ctx.fillStyle = "#ffd700";
      ctx.fillRect(28, 4, 8, 3);
      // Rüssel
      ctx.fillStyle = "#f0a2ae";
      ctx.fillRect(23, 11, 18, 8);
      ctx.fillStyle = "#521b22";
      ctx.fillRect(26, 13, 3, 4);
      ctx.fillRect(35, 13, 3, 4);
      // Augen / Visier
      ctx.fillStyle = "#111";
      ctx.fillRect(20, 8, 7, 3);
      ctx.fillRect(37, 8, 7, 3);
      ctx.fillStyle = "#ff2a2a";
      ctx.fillRect(22, 8, 3, 2);
      ctx.fillRect(39, 8, 3, 2);

      // Shotgun vor der Brust
      ctx.fillStyle = "#4a2a16";
      ctx.fillRect(24, 28, 16, 8);
      ctx.fillStyle = "#2b2d34";
      ctx.fillRect(28, 22, 8, 14);
      if (isAttack) {
        ctx.fillStyle = "#ff8800";
        ctx.fillRect(24, 14, 16, 10);
        ctx.fillStyle = "#ffffaa";
        ctx.fillRect(27, 16, 10, 6);
      }
    }

    sp.pigcop = {
      walk0: buildSpriteCanvas((ctx) => drawPigCop(ctx, "walk0")),
      walk1: buildSpriteCanvas((ctx) => drawPigCop(ctx, "walk1")),
      attack: buildSpriteCanvas((ctx) => drawPigCop(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawPigCop(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawPigCop(ctx, "dead"))
    };

    // --- OCTABRAIN / ALIEN BOSS ---
    function drawBoss(ctx, pose) {
      if (pose === "dead") {
        ctx.fillStyle = "#6e1428";
        ctx.fillRect(10, 46, 44, 14);
        ctx.fillStyle = "#c92a54";
        ctx.fillRect(16, 44, 32, 12);
        ctx.fillStyle = "#290812";
        ctx.fillRect(24, 48, 16, 8);
        return;
      }
      const floatOff = pose === "float0" ? -3 : pose === "float1" ? 3 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const brain = isPain ? "#ffffff" : "#d62e5c";
      const brainDark = isPain ? "#ffaaaa" : "#801432";

      ctx.save();
      ctx.translate(0, floatOff);

      // Tentakel unten
      ctx.fillStyle = brainDark;
      for (let i = 0; i < 4; i++) {
        const tx = 14 + i * 10;
        const len = 14 + ((i + (pose === "float1" ? 1 : 0)) % 2) * 4;
        ctx.fillRect(tx, 42, 6, len);
      }

      // Gehirn-Körper
      ctx.fillStyle = brain;
      ctx.fillRect(12, 10, 40, 34);
      ctx.fillRect(16, 4, 32, 40);
      // Hirnwindungen
      ctx.fillStyle = brainDark;
      ctx.fillRect(18, 8, 28, 3);
      ctx.fillRect(14, 16, 6, 14);
      ctx.fillRect(44, 16, 6, 14);
      ctx.fillRect(20, 6, 3, 10);
      ctx.fillRect(30, 5, 3, 9);
      ctx.fillRect(40, 6, 3, 10);

      // Großes glühendes Auge
      ctx.fillStyle = "#20050c";
      ctx.fillRect(20, 18, 24, 16);
      ctx.fillStyle = isAttack ? "#ffffff" : "#ffaa00";
      ctx.fillRect(23, 20, 18, 12);
      ctx.fillStyle = isAttack ? "#ff2200" : "#ff3300";
      ctx.fillRect(28, 22, 8, 8);
      ctx.fillStyle = "#000";
      ctx.fillRect(30, 24, 4, 4);
      ctx.fillStyle = "#fff";
      ctx.fillRect(31, 22, 2, 2);

      // Kiefer / Zähne
      ctx.fillStyle = "#fff6d6";
      ctx.fillRect(22, 34, 4, 4);
      ctx.fillRect(30, 34, 4, 4);
      ctx.fillRect(38, 34, 4, 4);

      if (isAttack) {
        ctx.fillStyle = "#00ffff";
        ctx.fillRect(22, 46, 20, 8);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(26, 48, 12, 4);
      }
      ctx.restore();
    }

    sp.boss = {
      float0: buildSpriteCanvas((ctx) => drawBoss(ctx, "float0")),
      float1: buildSpriteCanvas((ctx) => drawBoss(ctx, "float1")),
      attack: buildSpriteCanvas((ctx) => drawBoss(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawBoss(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawBoss(ctx, "dead"))
    };

    // --- EXPLOSIVES FASS (Duke3D-Klassiker) ---
    sp.barrel = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#1a1a1e";
      ctx.fillRect(16, 14, 32, 46);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(18, 12, 28, 46);
      ctx.fillStyle = "#e03131";
      ctx.fillRect(20, 16, 8, 38);
      ctx.fillStyle = "#7a1515";
      ctx.fillRect(38, 14, 6, 44);
      // Metallreifen
      ctx.fillStyle = "#2b2b30";
      ctx.fillRect(16, 12, 32, 5);
      ctx.fillRect(16, 27, 32, 4);
      ctx.fillRect(16, 48, 32, 5);
      ctx.fillStyle = "#868e96";
      ctx.fillRect(18, 13, 28, 2);
      // Gefahren-Warnband & Totenkopf/Blitz
      ctx.fillStyle = "#ffd43b";
      ctx.fillRect(18, 33, 28, 14);
      ctx.fillStyle = "#111";
      // Blitz-Symbol
      ctx.fillRect(31, 34, 4, 5);
      ctx.fillRect(27, 38, 8, 3);
      ctx.fillRect(29, 40, 4, 6);
    });

    // --- HOLZKISTE (zerstörbar) ---
    sp.crate = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#4e3118";
      ctx.fillRect(10, 14, 44, 46);
      ctx.fillStyle = "#8a5628";
      ctx.fillRect(12, 16, 40, 42);
      ctx.fillStyle = "#a86b35";
      ctx.fillRect(14, 18, 36, 38);
      // Verstrebungen
      ctx.fillStyle = "#5e3919";
      ctx.fillRect(10, 14, 44, 5);
      ctx.fillRect(10, 55, 44, 5);
      ctx.fillRect(10, 14, 5, 46);
      ctx.fillRect(49, 14, 5, 46);
      // Diagonaler Balken
      for (let i = 0; i < 34; i++) {
        ctx.fillRect(15 + i, 18 + i, 5, 5);
      }
    });

    sp.crate_broken = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#5e3919";
      ctx.fillRect(8, 48, 18, 10);
      ctx.fillRect(26, 52, 16, 6);
      ctx.fillRect(42, 46, 16, 12);
      ctx.fillStyle = "#9e6432";
      ctx.fillRect(14, 44, 12, 8);
      ctx.fillRect(36, 48, 14, 8);
    });

    // --- TOILETTE (Duke3D-Easter-Egg & Heilung!) ---
    sp.toilet = buildSpriteCanvas((ctx) => {
      // Spülkasten
      ctx.fillStyle = "#d8dee9";
      ctx.fillRect(16, 16, 16, 20);
      ctx.fillStyle = "#eceff4";
      ctx.fillRect(18, 18, 12, 12);
      ctx.fillStyle = "#8892a6";
      ctx.fillRect(26, 21, 4, 3);
      // Schüssel
      ctx.fillStyle = "#e5e9f0";
      ctx.fillRect(24, 30, 26, 16);
      ctx.fillRect(28, 44, 16, 14);
      ctx.fillStyle = "#9aa5b8";
      ctx.fillRect(26, 32, 22, 4);
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(30, 33, 14, 3); // Wasser
      ctx.fillStyle = "#7b869c";
      ctx.fillRect(26, 56, 20, 3);
    });

    // --- SCHALTER / KONSOLE (Interaktiv) ---
    sp.console_off = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#2c3038";
      ctx.fillRect(16, 18, 32, 42);
      ctx.fillStyle = "#474e5c";
      ctx.fillRect(18, 20, 28, 38);
      ctx.fillStyle = "#141820";
      ctx.fillRect(22, 24, 20, 14);
      ctx.fillStyle = "#ff3333";
      ctx.fillRect(25, 27, 14, 8);
      ctx.fillStyle = "#ffaaaa";
      ctx.fillRect(27, 28, 4, 2);
      // Tastenfeld
      ctx.fillStyle = "#111";
      ctx.fillRect(22, 42, 20, 12);
      ctx.fillStyle = "#ffb000";
      ctx.fillRect(25, 45, 6, 6);
    });

    sp.console_on = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#2c3038";
      ctx.fillRect(16, 18, 32, 42);
      ctx.fillStyle = "#474e5c";
      ctx.fillRect(18, 20, 28, 38);
      ctx.fillStyle = "#141820";
      ctx.fillRect(22, 24, 20, 14);
      ctx.fillStyle = "#22ff66";
      ctx.fillRect(25, 27, 14, 8);
      ctx.fillStyle = "#ccffdd";
      ctx.fillRect(27, 28, 4, 2);
      ctx.fillStyle = "#111";
      ctx.fillRect(22, 42, 20, 12);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(25, 45, 6, 6);
    });

    // --- NEON JUKEBOX ---
    sp.jukebox = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#3b1d12";
      ctx.fillRect(12, 16, 40, 44);
      ctx.fillStyle = "#b3261e";
      ctx.fillRect(14, 20, 36, 38);
      ctx.fillStyle = "#ff9900";
      ctx.fillRect(16, 22, 32, 8);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(18, 33, 28, 8);
      ctx.fillStyle = "#ff2e93";
      ctx.fillRect(18, 45, 28, 4);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(22, 24, 20, 3);
      ctx.fillStyle = "#111";
      ctx.fillRect(24, 34, 16, 6);
    });

    // --- EXIT TERMINAL ---
    sp.exit_terminal = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#1a2420";
      ctx.fillRect(14, 8, 36, 52);
      ctx.strokeStyle = "#33ff77";
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 10, 32, 48);
      ctx.fillStyle = "#0d3d1e";
      ctx.fillRect(20, 14, 24, 22);
      ctx.fillStyle = "#55ff99";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", 32, 28);
      ctx.fillStyle = "#22cc55";
      ctx.fillRect(22, 42, 20, 12);
      ctx.fillStyle = "#aaffcc";
      ctx.fillRect(26, 45, 12, 6);
    });

    // --- PICKUPS ---
    sp.medkit = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#f1f3f5";
      ctx.fillRect(16, 24, 32, 26);
      ctx.fillStyle = "#adb5bd";
      ctx.fillRect(18, 26, 28, 22);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(20, 28, 24, 18);
      ctx.fillStyle = "#e03131";
      ctx.fillRect(28, 30, 8, 14);
      ctx.fillRect(24, 34, 16, 6);
      ctx.fillStyle = "#495057";
      ctx.fillRect(25, 20, 14, 4);
    });

    sp.armor = buildSpriteCanvas((ctx) => {
      // Duke3D Tactical Armor (grüne Schulterpanzer + Schutzweste)
      ctx.fillStyle = "#1b4332";
      ctx.fillRect(12, 18, 14, 14);
      ctx.fillRect(38, 18, 14, 14);
      ctx.fillRect(18, 22, 28, 32);
      ctx.fillStyle = "#2d936c";
      ctx.fillRect(14, 20, 10, 10);
      ctx.fillRect(40, 20, 10, 10);
      ctx.fillRect(20, 24, 24, 26);
      ctx.fillStyle = "#74c69d";
      ctx.fillRect(24, 28, 16, 10);
      ctx.fillStyle = "#d8f3dc";
      ctx.fillRect(29, 30, 6, 6);
    });

    sp.ammo_shells = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#8b1e24";
      ctx.fillRect(14, 32, 36, 22);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(16, 34, 32, 18);
      // Patronen oben
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "#e03131";
        ctx.fillRect(18 + i * 8, 22, 5, 12);
        ctx.fillStyle = "#fcc419";
        ctx.fillRect(18 + i * 8, 30, 5, 4);
      }
    });

    sp.ammo_rockets = buildSpriteCanvas((ctx) => {
      for (let i = 0; i < 3; i++) {
        const x = 16 + i * 11;
        ctx.fillStyle = "#495057";
        ctx.fillRect(x, 26, 7, 28);
        ctx.fillStyle = "#ff5722";
        ctx.fillRect(x + 1, 20, 5, 7);
        ctx.fillStyle = "#adb5bd";
        ctx.fillRect(x + 1, 34, 5, 12);
      }
    });

    sp.shotgun_pickup = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#5c3317";
      ctx.fillRect(8, 38, 22, 12);
      ctx.fillStyle = "#2b2d34";
      ctx.fillRect(26, 28, 30, 8);
      ctx.fillRect(26, 36, 26, 5);
      ctx.fillStyle = "#868e96";
      ctx.fillRect(34, 29, 20, 3);
      ctx.fillStyle = "#d97706";
      ctx.fillRect(26, 36, 10, 7);
    });

    sp.rpg_pickup = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#2b593f";
      ctx.fillRect(8, 26, 42, 16);
      ctx.fillStyle = "#1e3b2a";
      ctx.fillRect(12, 40, 10, 12);
      ctx.fillStyle = "#4c8c6a";
      ctx.fillRect(12, 28, 34, 5);
      ctx.fillStyle = "#ff3b1f";
      ctx.fillRect(48, 29, 8, 10);
      ctx.fillStyle = "#adb5bd";
      ctx.fillRect(18, 23, 8, 4);
    });

    sp.blue_keycard = buildSpriteCanvas((ctx) => {
      // Leuchtende blaue Keycard
      ctx.fillStyle = "rgba(0, 180, 255, 0.28)";
      ctx.fillRect(8, 14, 48, 36);
      ctx.fillStyle = "#0077cc";
      ctx.fillRect(14, 20, 36, 24);
      ctx.strokeStyle = "#7ce8ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 20, 36, 24);
      ctx.fillStyle = "#00d4ff";
      ctx.fillRect(17, 23, 30, 6);
      ctx.fillStyle = "#e6faff";
      ctx.fillRect(19, 32, 12, 8);
      ctx.fillStyle = "#004488";
      ctx.fillRect(34, 32, 10, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(36, 34, 6, 4);
    });

    // --- PROJEKTILE & EFFEKTE ---
    sp.plasma_ball = buildSpriteCanvas((ctx) => {
      // Runder glühender Plasma-Ball mit Strahlenkranz
      ctx.fillStyle = "rgba(255, 50, 20, 0.28)";
      ctx.fillRect(8, 22, 48, 20);
      ctx.fillRect(22, 8, 20, 48);
      ctx.fillRect(14, 14, 36, 36);
      ctx.fillStyle = "#ff3b1f";
      ctx.beginPath();
      ctx.arc(32, 32, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffaa22";
      ctx.beginPath();
      ctx.arc(32, 32, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(32, 32, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    sp.octaball = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(0, 240, 255, 0.28)";
      ctx.fillRect(8, 22, 48, 20);
      ctx.fillRect(22, 8, 20, 48);
      ctx.fillRect(14, 14, 36, 36);
      ctx.fillStyle = "#00d8ff";
      ctx.beginPath();
      ctx.arc(32, 32, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#a8ffff";
      ctx.beginPath();
      ctx.arc(32, 32, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(32, 32, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    sp.rocket_proj = buildSpriteCanvas((ctx) => {
      // Kompakte Retro-Rakete mit Feuerschweif
      ctx.fillStyle = "#ff5500";
      ctx.fillRect(22, 42, 20, 12);
      ctx.fillStyle = "#ffee55";
      ctx.fillRect(26, 42, 12, 10);
      ctx.fillStyle = "#adb5bd";
      ctx.fillRect(24, 18, 16, 24);
      ctx.fillStyle = "#ff3b1f";
      ctx.beginPath();
      ctx.moveTo(32, 8);
      ctx.lineTo(41, 20);
      ctx.lineTo(23, 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#495057";
      ctx.fillRect(20, 36, 6, 10);
      ctx.fillRect(38, 36, 6, 10);
    });

    sp.bullet_hole = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(15, 12, 14, 0.78)";
      ctx.fillRect(22, 22, 20, 20);
      ctx.fillStyle = "rgba(90, 82, 85, 0.55)";
      ctx.fillRect(16, 28, 32, 8);
      ctx.fillRect(28, 16, 8, 32);
      ctx.fillStyle = "#050505";
      ctx.fillRect(27, 27, 10, 10);
    });

    // Explosion (3 Frames)
    sp.explosion0 = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#ff4500";
      ctx.fillRect(10, 10, 44, 44);
      ctx.fillStyle = "#ffaa00";
      ctx.fillRect(16, 16, 32, 32);
      ctx.fillStyle = "#ffffbb";
      ctx.fillRect(24, 24, 16, 16);
    });
    sp.explosion1 = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#d9480f";
      ctx.fillRect(4, 8, 56, 48);
      ctx.fillStyle = "#ff922b";
      ctx.fillRect(10, 12, 44, 38);
      ctx.fillStyle = "#fff3bf";
      ctx.fillRect(18, 18, 28, 26);
    });
    sp.explosion2 = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#495057";
      ctx.fillRect(10, 14, 44, 40);
      ctx.fillStyle = "#868e96";
      ctx.fillRect(16, 18, 32, 32);
      ctx.fillStyle = "#ff6b6b";
      ctx.fillRect(24, 26, 16, 14);
    });

    // Bodenflecken (Blut / Einschussloch)
    sp.blood_splat = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(145, 12, 22, 0.85)";
      ctx.fillRect(14, 42, 36, 16);
      ctx.fillRect(8, 46, 48, 8);
      ctx.fillStyle = "rgba(190, 22, 34, 0.85)";
      ctx.fillRect(20, 44, 24, 10);
    });

    sp.scorch = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(20, 18, 22, 0.85)";
      ctx.fillRect(12, 42, 40, 16);
      ctx.fillStyle = "rgba(45, 42, 48, 0.85)";
      ctx.fillRect(18, 45, 28, 10);
    });

    return sp;
  }

  // ==================== WAFFEN (EGOPERSPEKTIVE 240x140) ====================
  function buildWeapons() {
    const W = 240, H = 140;

    // 1. PISTOLE (M1911 + Duke-Arm mit rotem Armband)
    function drawPistol(ctx, firing) {
      // Rechter Arm (muskulös, Duke-Style)
      ctx.fillStyle = "#d99873";
      ctx.fillRect(134, 74, 46, 66);
      ctx.fillRect(122, 92, 62, 48);
      ctx.fillStyle = "#b67652";
      ctx.fillRect(134, 74, 12, 66);
      // Rotes Duke-Armband
      ctx.fillStyle = "#d92626";
      ctx.fillRect(124, 108, 60, 14);
      ctx.fillStyle = "#ff6666";
      ctx.fillRect(128, 110, 52, 4);

      if (firing) {
        // Rückstoß nach oben
        ctx.fillStyle = "#1d1f26";
        ctx.fillRect(114, 56, 30, 48);
        ctx.fillStyle = "#3d424f";
        ctx.fillRect(117, 54, 24, 44);
        ctx.fillStyle = "#868e96";
        ctx.fillRect(120, 58, 18, 12);
        // Großes gezacktes Duke-Mündungsfeuer
        ctx.fillStyle = "#ff5500";
        ctx.fillRect(98, 14, 62, 44);
        ctx.fillRect(108, 4, 42, 58);
        ctx.fillStyle = "#ffbb00";
        ctx.fillRect(106, 16, 46, 34);
        ctx.fillRect(114, 8, 30, 46);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(116, 22, 26, 24);
      } else {
        // Pistolenlauf
        ctx.fillStyle = "#1b1d24";
        ctx.fillRect(114, 42, 30, 62);
        ctx.fillStyle = "#464d5e";
        ctx.fillRect(117, 42, 24, 54);
        ctx.fillStyle = "#6e778a";
        ctx.fillRect(119, 44, 6, 42);
        ctx.fillStyle = "#0e1016";
        ctx.fillRect(123, 44, 12, 6); // Kimme/Korn
        // Griff / Schlitten
        ctx.fillStyle = "#2c2f3a";
        ctx.fillRect(118, 82, 22, 28);
      }
    }

    // 2. SHOTGUN (Pump-Action Schrotflinte)
    function drawShotgun(ctx, mode) {
      // mode: 'idle', 'fire', 'pump'
      // Beide Arme
      ctx.fillStyle = "#d99873";
      ctx.fillRect(48, 96, 44, 44);
      ctx.fillRect(152, 96, 44, 44);
      ctx.fillStyle = "#d92626";
      ctx.fillRect(54, 112, 38, 14);
      ctx.fillRect(152, 112, 38, 14);

      const kickY = mode === "fire" ? -16 : mode === "pump" ? 8 : 0;
      const pumpOff = mode === "pump" ? 18 : 0;

      // Holzschaft & Vorderschaft
      ctx.fillStyle = "#6b3a18";
      ctx.fillRect(92, 92 + kickY, 56, 48);
      ctx.fillStyle = "#8f4e23";
      ctx.fillRect(96, 96 + kickY, 48, 42);
      ctx.fillStyle = "#a8622e";
      ctx.fillRect(96, 78 + kickY + pumpOff, 48, 26);
      ctx.fillStyle = "#5c2f12";
      for (let y = 82 + kickY + pumpOff; y < 102 + kickY + pumpOff; y += 5) {
        ctx.fillRect(96, y, 48, 2);
      }

      // Stahllauf (Doppellauf / dicker Lauf)
      ctx.fillStyle = "#1f2229";
      ctx.fillRect(96, 26 + kickY, 48, 62);
      ctx.fillStyle = "#4b5262";
      ctx.fillRect(99, 28 + kickY, 16, 58);
      ctx.fillRect(125, 28 + kickY, 16, 58);
      ctx.fillStyle = "#7b8499";
      ctx.fillRect(101, 30 + kickY, 4, 50);
      ctx.fillRect(127, 30 + kickY, 4, 50);
      // Mündung
      ctx.fillStyle = "#0c0d11";
      ctx.fillRect(99, 26 + kickY, 16, 8);
      ctx.fillRect(125, 26 + kickY, 16, 8);

      if (mode === "fire") {
        // Großes gezacktes Shotgun-Mündungsfeuer
        ctx.fillStyle = "#ff4400";
        ctx.fillRect(60, 0, 120, 52);
        ctx.fillRect(76, 0, 88, 62);
        ctx.fillStyle = "#ffaa00";
        ctx.fillRect(74, 4, 92, 42);
        ctx.fillRect(88, 6, 64, 50);
        ctx.fillStyle = "#ffffcc";
        ctx.fillRect(96, 12, 48, 30);
      }
    }

    // 3. RPG / RAKETENWERFER
    function drawRPG(ctx, firing) {
      const kickY = firing ? -18 : 0;
      // Arme
      ctx.fillStyle = "#d99873";
      ctx.fillRect(40, 98, 42, 42);
      ctx.fillRect(158, 98, 42, 42);

      // Dicker olivgrüner Raketenwerfer-Zylinder
      ctx.fillStyle = "#1c2e22";
      ctx.fillRect(78, 22 + kickY, 84, 118);
      ctx.fillStyle = "#2f5a40";
      ctx.fillRect(82, 26 + kickY, 76, 114);
      ctx.fillStyle = "#468565";
      ctx.fillRect(86, 28 + kickY, 18, 108);
      ctx.fillStyle = "#182b1f";
      ctx.fillRect(142, 26 + kickY, 16, 114);

      // Warnstreifen & Zielvisier
      ctx.fillStyle = "#ffb000";
      ctx.fillRect(82, 66 + kickY, 76, 12);
      ctx.fillStyle = "#111";
      for (let x = 86; x < 152; x += 14) {
        ctx.fillRect(x, 66 + kickY, 6, 12);
      }
      ctx.fillStyle = "#14161c";
      ctx.fillRect(108, 6 + kickY, 24, 20);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(113, 10 + kickY, 14, 10);

      // Mündungsöffnung
      ctx.fillStyle = "#0a0d0b";
      ctx.fillRect(88, 22 + kickY, 64, 12);
      if (firing) {
        ctx.fillStyle = "#ff4400";
        ctx.fillRect(66, 0, 108, 32);
        ctx.fillStyle = "#ffee66";
        ctx.fillRect(84, 4, 72, 24);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(100, 8, 40, 16);
      }
    }

    // 4. MIGHTY BOOT TRITT (F-Taste)
    function drawBoot(ctx) {
      // Großer Duke-Stiefel mit rotem Sneaker-Akzent
      ctx.fillStyle = "#d99873";
      ctx.fillRect(72, 92, 96, 48);
      ctx.fillStyle = "#d92626";
      ctx.fillRect(76, 96, 88, 26);
      ctx.fillStyle = "#f1f3f5";
      ctx.fillRect(72, 80, 96, 18); // weiße Sohle
      ctx.fillStyle = "#222";
      ctx.fillRect(82, 38, 76, 46);
      ctx.fillStyle = "#d92626";
      ctx.fillRect(88, 42, 64, 34);
      ctx.fillStyle = "#f8f9fa";
      ctx.fillRect(96, 50, 48, 10); // Schnürsenkel
      ctx.fillStyle = "#111";
      ctx.fillRect(78, 74, 84, 8);
    }

    const weapons = {};
    weapons.pistol = {
      idle: (() => { const c = makeCanvas(W, H); drawPistol(makeCtx(c), false); return c; })(),
      fire: (() => { const c = makeCanvas(W, H); drawPistol(makeCtx(c), true); return c; })()
    };
    weapons.shotgun = {
      idle: (() => { const c = makeCanvas(W, H); drawShotgun(makeCtx(c), "idle"); return c; })(),
      fire: (() => { const c = makeCanvas(W, H); drawShotgun(makeCtx(c), "fire"); return c; })(),
      pump: (() => { const c = makeCanvas(W, H); drawShotgun(makeCtx(c), "pump"); return c; })()
    };
    weapons.rpg = {
      idle: (() => { const c = makeCanvas(W, H); drawRPG(makeCtx(c), false); return c; })(),
      fire: (() => { const c = makeCanvas(W, H); drawRPG(makeCtx(c), true); return c; })()
    };
    weapons.boot = (() => { const c = makeCanvas(W, H); drawBoot(makeCtx(c)); return c; })();

    return weapons;
  }

  // ==================== DUKE-GESICHT IM HUD (40x40) ====================
  function buildDukeFaces() {
    const faces = {};

    function drawFace(expr) {
      const c = makeCanvas(40, 40);
      const ctx = makeCtx(c);

      // Hintergrund im Porträtrahmen
      ctx.fillStyle = "#1b1614";
      ctx.fillRect(0, 0, 40, 40);

      const isDead = expr === "dead";
      const isHurt = expr === "hurt" || expr === "low_hp";
      const isFire = expr === "fire";
      const isGrin = expr === "grin";

      // Nacken & Hals
      ctx.fillStyle = isDead ? "#a6785e" : "#d4936c";
      ctx.fillRect(13, 28, 14, 12);
      ctx.fillStyle = "#9b6446";
      ctx.fillRect(16, 30, 8, 10);

      // Kopf / Kiefer (markantes Duke-Kinn)
      ctx.fillStyle = isDead ? "#a6785e" : "#dfa07a";
      ctx.fillRect(9, 8, 22, 22);
      ctx.fillRect(11, 28, 18, 4);
      // Kinn-Grübchen
      ctx.fillStyle = "#a86d4c";
      ctx.fillRect(18, 29, 4, 3);

      // Ikonischer blondierter Flat-Top / Scheitel
      ctx.fillStyle = isDead ? "#8f7d3a" : "#e8c24c";
      ctx.fillRect(8, 3, 24, 7);
      ctx.fillRect(10, 1, 20, 4);
      ctx.fillStyle = "#fff099";
      ctx.fillRect(11, 2, 16, 3);
      ctx.fillStyle = "#9c7c24";
      ctx.fillRect(8, 9, 3, 5);
      ctx.fillRect(29, 9, 3, 5);

      // Augenposition je nach Blickrichtung
      let eyeShift = 0;
      if (expr === "left") eyeShift = -3;
      if (expr === "right") eyeShift = 3;

      if (isDead) {
        // Sonnenbrille oder X-Augen
        ctx.fillStyle = "#111";
        ctx.fillRect(11, 13, 7, 5);
        ctx.fillRect(22, 13, 7, 5);
        ctx.fillStyle = "#333";
        ctx.fillRect(10, 14, 20, 2);
        // Blut auf Stirn
        ctx.fillStyle = "#a80f1c";
        ctx.fillRect(10, 8, 18, 4);
      } else {
        // Augenbrauen
        ctx.fillStyle = "#8f6820";
        ctx.fillRect(11 + eyeShift, 11, 7, 2);
        ctx.fillRect(22 + eyeShift, 11, 7, 2);
        // Augenweiß
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(12 + eyeShift, 14, 6, 4);
        ctx.fillRect(22 + eyeShift, 14, 6, 4);
        // Pupillen
        ctx.fillStyle = "#1d88e5";
        ctx.fillRect(14 + eyeShift, 14, 3, 4);
        ctx.fillRect(24 + eyeShift, 14, 3, 4);
        ctx.fillStyle = "#000";
        ctx.fillRect(15 + eyeShift, 15, 2, 2);
        ctx.fillRect(25 + eyeShift, 15, 2, 2);
      }

      // Nase
      ctx.fillStyle = "#b57652";
      ctx.fillRect(18 + Math.floor(eyeShift / 2), 17, 4, 5);

      // Mund
      if (isGrin) {
        ctx.fillStyle = "#6b1d1d";
        ctx.fillRect(12, 23, 16, 5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(13, 23, 14, 3);
      } else if (isFire) {
        // Grimmig / Zähne gefletscht
        ctx.fillStyle = "#fff";
        ctx.fillRect(13, 24, 14, 3);
        ctx.fillStyle = "#2b0d0d";
        ctx.fillRect(13, 25, 14, 1);
      } else if (isHurt) {
        // Schmerzverzerrt
        ctx.fillStyle = "#3b0d12";
        ctx.fillRect(15, 23, 10, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(16, 23, 8, 2);
      } else if (isDead) {
        ctx.fillStyle = "#3b0d12";
        ctx.fillRect(15, 24, 10, 3);
      } else {
        // Cooles selbstbewusstes Lächeln
        ctx.fillStyle = "#7a3a2a";
        ctx.fillRect(13, 24, 14, 3);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(14, 24, 12, 2);
      }

      // Blut bei Schaden / niedriger Gesundheit
      if (expr === "hurt") {
        ctx.fillStyle = "#cc111f";
        ctx.fillRect(9, 16, 4, 8);
        ctx.fillRect(27, 10, 4, 7);
        ctx.fillStyle = "#ff4444";
        ctx.fillRect(10, 17, 2, 4);
      } else if (expr === "low_hp" || isDead) {
        ctx.fillStyle = "#b30f1c";
        ctx.fillRect(8, 8, 5, 15);
        ctx.fillRect(26, 9, 6, 16);
        ctx.fillRect(14, 25, 5, 7);
        ctx.fillStyle = "#ff2a3a";
        ctx.fillRect(10, 9, 3, 6);
        ctx.fillRect(28, 11, 3, 7);
      }

      return c;
    }

    ["center", "left", "right", "hurt", "low_hp", "fire", "dead", "grin"].forEach((expr) => {
      faces[expr] = drawFace(expr);
    });
    return faces;
  }

  let cached = null;

  function init() {
    if (cached) return cached;
    cached = {
      walls: buildWallTextures(),
      floors: buildFloorCeilTextures(),
      sprites: buildSprites(),
      weapons: buildWeapons(),
      faces: buildDukeFaces()
    };
    return cached;
  }

  return {
    init,
    TEX_SIZE,
    SPRITE_SIZE
  };
})();
