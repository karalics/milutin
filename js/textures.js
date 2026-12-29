// Hochwertige prozedurale 90er-Jahre-VGA-Pixel-Art-Texturen (128x128),
// detaillierte Sprites (96x96), Waffen (280x165) & Duke-HUD-Porträt (64x64)
window.DukeTextures = (function () {
  const TEX_SIZE = 128;
  const SPRITE_SIZE = 96;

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

  function seededRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function toPixelBuffer(canvas) {
    const ctx = makeCtx(canvas);
    const w = canvas.width;
    const h = canvas.height;
    return {
      canvas,
      width: w,
      height: h,
      data: ctx.getImageData(0, 0, w, h).data,
      emissive: new Uint8Array(w * h)
    };
  }

  function markEmissive(buf, x, y, w, h) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(buf.width, Math.floor(x + w));
    const y1 = Math.min(buf.height, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      const row = py * buf.width;
      for (let px = x0; px < x1; px++) {
        buf.emissive[row + px] = 255;
      }
    }
  }

  // Hilfsfunktion: Neon-Röhre mit weichem Glow-Halo zeichnen
  function drawNeonTube(ctx, x, y, w, h, coreColor, midColor, glowColor) {
    // Äußerer Glow
    ctx.fillStyle = glowColor;
    ctx.fillRect(x - 4, y - 5, w + 8, h + 10);
    ctx.fillRect(x - 2, y - 3, w + 4, h + 6);
    // Mittelröhre
    ctx.fillStyle = midColor;
    ctx.fillRect(x, y, w, h);
    // Heller Kern
    ctx.fillStyle = coreColor;
    ctx.fillRect(x + 2, y + 1, w - 4, Math.max(2, Math.floor(h * 0.4)));
  }

  // Hilfsfunktion: Gebürsteter Beton / Metal-Grund mit realistischer Körnung
  function paintNoise(ctx, w, h, baseR, baseG, baseB, amp, rnd, count) {
    for (let i = 0; i < count; i++) {
      const n = Math.floor((rnd() - 0.5) * amp);
      const x = Math.floor(rnd() * w);
      const y = Math.floor(rnd() * h);
      const sz = rnd() > 0.7 ? 3 : 2;
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, baseR + n))},${Math.max(0, Math.min(255, baseG + n))},${Math.max(0, Math.min(255, baseB + n))})`;
      ctx.fillRect(x, y, sz, sz);
    }
  }

  // ==================== WANDTEXTUREN (128x128) ====================
  function buildWallTextures() {
    const walls = {};

    // 1: Neo-Industrie-Betonplatten + Cyan & Magenta Neon-Leisten + Rohre
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(101);
      ctx.fillStyle = "#4a4852";
      ctx.fillRect(0, 0, 128, 128);
      paintNoise(ctx, 128, 128, 74, 72, 82, 34, rnd, 1800);

      // Betonplatten mit 3D-Kanten-Highlights und Schattenfugen
      for (let py = 0; py < 128; py += 64) {
        for (let px = 0; px < 128; px += 64) {
          // Schattenfuge unten/rechts, Highlight oben/links
          ctx.fillStyle = "#232128";
          ctx.fillRect(px, py + 61, 64, 3);
          ctx.fillRect(px + 61, py, 3, 64);
          ctx.fillStyle = "#6e6b7a";
          ctx.fillRect(px + 2, py + 2, 58, 2);
          ctx.fillRect(px + 2, py + 2, 2, 58);
          // Rost-/Wasserlaufspuren
          for (let s = 0; s < 4; s++) {
            const sx = px + 8 + Math.floor(rnd() * 48);
            const len = 10 + Math.floor(rnd() * 24);
            ctx.fillStyle = "rgba(28, 22, 26, 0.28)";
            ctx.fillRect(sx, py + 4, 3, len);
          }
        }
      }
      // Stahl-Eckbeschläge & Nieten
      [[8, 8], [116, 8], [8, 116], [116, 116], [8, 54], [116, 54], [8, 74], [116, 74]].forEach(([x, y]) => {
        ctx.fillStyle = "#1a181f";
        ctx.fillRect(x - 3, y - 3, 7, 7);
        ctx.fillStyle = "#8b8899";
        ctx.fillRect(x - 2, y - 2, 3, 3);
      });
      // Horizontale Metall-Schiene in der Mitte
      ctx.fillStyle = "#191822";
      ctx.fillRect(0, 66, 128, 24);
      ctx.fillStyle = "#323142";
      ctx.fillRect(0, 67, 128, 3);
      ctx.fillStyle = "#0e0d14";
      ctx.fillRect(0, 87, 128, 3);
      // Neon-Leuchtröhren (Cyan oben, Magenta unten)
      drawNeonTube(ctx, 6, 70, 116, 6, "#d8ffff", "#00e5ff", "rgba(0, 200, 255, 0.28)");
      drawNeonTube(ctx, 6, 80, 116, 6, "#ffd6ee", "#ff2e93", "rgba(255, 46, 147, 0.28)");
      // Halteklammern für Neon-Röhren
      ctx.fillStyle = "#18181f";
      [16, 62, 108].forEach(kx => {
        ctx.fillRect(kx, 68, 6, 9);
        ctx.fillRect(kx, 78, 6, 9);
      });

      const buf = toPixelBuffer(c);
      markEmissive(buf, 8, 70, 112, 6);
      markEmissive(buf, 8, 80, 112, 6);
      walls[1] = buf;
    }

    // 2: Alien- / Bio-Tech-Wand (Panzerplatten + grüne Energiekern-Röhren)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(202);
      ctx.fillStyle = "#1e2724";
      ctx.fillRect(0, 0, 128, 128);

      // Strukturierte Metallpaneele mit abgeschrägten Kanten
      for (let y = 0; y < 128; y += 16) {
        for (let x = 0; x < 128; x += 32) {
          const v = 26 + Math.floor(rnd() * 16);
          ctx.fillStyle = `rgb(${v},${v + 12},${v + 7})`;
          ctx.fillRect(x + 2, y + 2, 28, 13);
          ctx.fillStyle = "#3b5248";
          ctx.fillRect(x + 2, y + 2, 28, 2);
          ctx.fillStyle = "#0c110f";
          ctx.fillRect(x + 2, y + 13, 28, 2);
        }
      }
      // Lüftungsgitter links und rechts
      ctx.fillStyle = "#0b110e";
      for (let y = 14; y < 114; y += 10) {
        ctx.fillRect(8, y, 24, 5);
        ctx.fillRect(96, y, 24, 5);
        ctx.fillStyle = "#354a40";
        ctx.fillRect(8, y + 5, 24, 2);
        ctx.fillRect(96, y + 5, 24, 2);
        ctx.fillStyle = "#0b110e";
      }
      // Zentraler Energiekern-Schacht
      ctx.fillStyle = "#0d1411";
      ctx.fillRect(46, 0, 36, 128);
      ctx.fillStyle = "#2d4239";
      ctx.fillRect(48, 4, 32, 120);
      ctx.fillStyle = "#101a15";
      ctx.fillRect(54, 8, 20, 112);
      // Leuchtende Plasma-Adern mit Glow
      ctx.fillStyle = "rgba(40, 255, 110, 0.28)";
      ctx.fillRect(48, 10, 32, 108);
      ctx.fillStyle = "#28e864";
      ctx.fillRect(58, 8, 12, 112);
      ctx.fillStyle = "#b8ffd0";
      ctx.fillRect(61, 14, 6, 28);
      ctx.fillRect(61, 58, 6, 28);
      ctx.fillRect(61, 98, 6, 16);
      // Metallische Querstreben
      ctx.fillStyle = "#3e5249";
      [36, 84].forEach(by => {
        ctx.fillRect(46, by, 36, 6);
        ctx.fillStyle = "#6b8779";
        ctx.fillRect(46, by, 36, 2);
        ctx.fillStyle = "#3e5249";
      });

      const buf = toPixelBuffer(c);
      markEmissive(buf, 57, 10, 14, 108);
      walls[2] = buf;
    }

    // 3: Hazard-Säule / Warnbeton (Detaillierte gelb-schwarze Warnstreifen)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(303);
      ctx.fillStyle = "#5a554c";
      ctx.fillRect(0, 0, 128, 128);
      paintNoise(ctx, 128, 128, 88, 84, 76, 36, rnd, 1100);

      // Massiver Stahlrahmen
      ctx.fillStyle = "#24211e";
      ctx.fillRect(0, 0, 128, 10);
      ctx.fillRect(0, 118, 128, 10);
      ctx.fillRect(0, 0, 10, 128);
      ctx.fillRect(118, 0, 10, 128);
      ctx.fillStyle = "#787166";
      ctx.fillRect(10, 10, 108, 3);
      ctx.fillRect(10, 10, 3, 108);

      // Diagonal-Warnstreifen oben & unten mit Kratzern
      [16, 92].forEach(band => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(10, band, 108, 22);
        ctx.clip();
        ctx.fillStyle = "#e8a800";
        ctx.fillRect(0, band, 128, 22);
        ctx.fillStyle = "#181512";
        for (let x = -30; x < 160; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, band);
          ctx.lineTo(x + 10, band);
          ctx.lineTo(x - 6, band + 22);
          ctx.lineTo(x - 16, band + 22);
          ctx.fill();
        }
        // Gebrauchsspuren / Schrammen
        for (let s = 0; s < 40; s++) {
          ctx.fillStyle = "rgba(40, 35, 30, 0.25)";
          ctx.fillRect(Math.floor(rnd() * 128), band + Math.floor(rnd() * 22), 4, 2);
        }
        ctx.restore();
      });

      // Mittlere Industrie-Warnplatte mit roter Statusleuchte
      ctx.fillStyle = "#2b2824";
      ctx.fillRect(18, 46, 92, 34);
      ctx.fillStyle = "#6e685e";
      ctx.fillRect(20, 48, 88, 30);
      ctx.fillStyle = "#3d3933";
      ctx.fillRect(23, 51, 82, 24);
      // Rote Warnleuchte mit Glow
      ctx.fillStyle = "rgba(255, 60, 20, 0.35)";
      ctx.fillRect(48, 53, 32, 20);
      ctx.fillStyle = "#cc1f10";
      ctx.fillRect(54, 57, 20, 12);
      ctx.fillStyle = "#ff6644";
      ctx.fillRect(56, 59, 10, 5);
      ctx.fillStyle = "#ffd0c0";
      ctx.fillRect(57, 59, 4, 2);

      const buf = toPixelBuffer(c);
      markEmissive(buf, 54, 57, 20, 12);
      walls[3] = buf;
    }

    // 4: Security-Alarm-Wand (gebürsteter Stahl, roter Lichtkegel & Alarmleuchte)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(404);
      ctx.fillStyle = "#292530";
      ctx.fillRect(0, 0, 128, 128);

      for (let y = 0; y < 128; y += 32) {
        ctx.fillStyle = "#15121a";
        ctx.fillRect(0, y, 128, 3);
        ctx.fillStyle = "#453e52";
        ctx.fillRect(0, y + 3, 128, 3);
      }
      paintNoise(ctx, 128, 128, 44, 40, 52, 26, rnd, 1200);

      // Warnband & Warnsymbol in der Mitte
      ctx.fillStyle = "#5e0d15";
      ctx.fillRect(0, 48, 128, 22);
      ctx.fillStyle = "#ff2038";
      ctx.fillRect(0, 52, 128, 6);
      ctx.fillStyle = "#ff99a6";
      ctx.fillRect(8, 53, 30, 2);
      ctx.fillRect(90, 53, 30, 2);
      ctx.fillStyle = "#140508";
      for (let x = 12; x < 120; x += 16) {
        ctx.fillRect(x, 61, 6, 6);
      }

      // Große rote Alarmleuchte oben mit Lichtschein nach unten
      ctx.fillStyle = "#110d14";
      ctx.fillRect(42, 82, 44, 28);
      ctx.fillStyle = "#382f42";
      ctx.fillRect(44, 84, 40, 24);
      ctx.fillStyle = "rgba(255, 30, 50, 0.32)";
      ctx.fillRect(30, 60, 68, 54);
      ctx.fillStyle = "#ff1e38";
      ctx.fillRect(50, 89, 28, 14);
      ctx.fillStyle = "#ff99a8";
      ctx.fillRect(54, 91, 10, 5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(55, 91, 4, 2);

      const buf = toPixelBuffer(c);
      markEmissive(buf, 0, 52, 128, 6);
      markEmissive(buf, 50, 89, 28, 14);
      walls[4] = buf;
    }

    // 5: EXIT-Wand (hochwertiges leuchtendes grünes EXIT-Schild)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(505);
      ctx.fillStyle = "#343b3f";
      ctx.fillRect(0, 0, 128, 128);
      paintNoise(ctx, 128, 128, 54, 60, 64, 24, rnd, 900);
      // Türrahmen
      ctx.fillStyle = "#181c1f";
      ctx.fillRect(0, 0, 128, 8);
      ctx.fillRect(0, 120, 128, 8);
      ctx.fillRect(0, 0, 8, 128);
      ctx.fillRect(120, 0, 8, 128);
      // Grüner Neon-Glow um das EXIT-Schild
      ctx.fillStyle = "rgba(40, 255, 120, 0.22)";
      ctx.fillRect(10, 26, 108, 56);
      // Schild
      ctx.fillStyle = "#082e18";
      ctx.fillRect(14, 30, 100, 48);
      ctx.strokeStyle = "#38ff80";
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 30, 100, 48);
      ctx.fillStyle = "#c8ffe0";
      ctx.font = "bold 34px monospace";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", 64, 66);
      // Grüner Richtungspfeil unten
      ctx.fillStyle = "#33ff77";
      ctx.fillRect(50, 88, 28, 16);
      ctx.fillStyle = "#aaffcc";
      ctx.fillRect(54, 90, 20, 4);

      const buf = toPixelBuffer(c);
      markEmissive(buf, 14, 30, 100, 48);
      markEmissive(buf, 50, 88, 28, 16);
      walls[5] = buf;
    }

    // 6: Neo-Ziegelmauer (Duke3D L.A. Rumble Stil mit leuchtender Magenta-Neonröhre!)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(606);
      ctx.fillStyle = "#1b141f";
      ctx.fillRect(0, 0, 128, 128);

      // Detailreiche Ziegelsteine mit individueller Schattierung
      for (let y = 0; y < 128; y += 16) {
        const offset = (y / 16) % 2 === 0 ? 0 : 16;
        for (let x = -32; x < 128; x += 32) {
          const bx = x + offset;
          const r = 58 + Math.floor(rnd() * 28);
          const g = Math.floor(r * 0.56);
          const b = Math.floor(r * 0.74);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(bx + 2, y + 2, 28, 13);
          // Ziegel-Highlight oben & Schatten unten
          ctx.fillStyle = `rgb(${r + 18},${g + 12},${b + 16})`;
          ctx.fillRect(bx + 2, y + 2, 28, 2);
          ctx.fillStyle = `rgb(${Math.max(0, r - 22)},${Math.max(0, g - 14)},${Math.max(0, b - 18)})`;
          ctx.fillRect(bx + 2, y + 13, 28, 2);
        }
      }

      // Gebogene Metall-Wasserleitung oben
      ctx.fillStyle = "#1e1c26";
      ctx.fillRect(0, 10, 128, 12);
      ctx.fillStyle = "#4c4a5c";
      ctx.fillRect(0, 12, 128, 4);
      ctx.fillStyle = "#262433";
      ctx.fillRect(28, 8, 10, 16);
      ctx.fillRect(92, 8, 10, 16);

      // Neon-Röhre in Halterung + kräftiger Magenta-Glow auf den Ziegeln!
      ctx.fillStyle = "#140814";
      ctx.fillRect(0, 54, 128, 20);
      drawNeonTube(ctx, 4, 59, 120, 10, "#ffe6f4", "#ff1e8e", "rgba(255, 30, 142, 0.36)");
      ctx.fillStyle = "#1a1822";
      [14, 62, 112].forEach(kx => ctx.fillRect(kx, 56, 6, 16));

      const buf = toPixelBuffer(c);
      markEmissive(buf, 6, 59, 116, 10);
      walls[6] = buf;
    }

    // 7: Geheimwand (Wartungspaneel mit verräterischem Rahmen & grüner Diode)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(707);
      ctx.fillStyle = "#3e3c45";
      ctx.fillRect(0, 0, 128, 128);
      paintNoise(ctx, 128, 128, 66, 64, 74, 24, rnd, 800);

      ctx.fillStyle = "#1b1921";
      ctx.fillRect(6, 6, 116, 116);
      ctx.fillStyle = "#4f4c59";
      ctx.fillRect(10, 10, 108, 108);
      ctx.fillStyle = "#3b3844";
      ctx.fillRect(14, 14, 100, 100);
      ctx.fillStyle = "#615e6e";
      ctx.fillRect(14, 14, 100, 4);
      ctx.fillRect(14, 14, 4, 100);
      // Kleine Lüftungsschlitze & Schrauben
      ctx.fillStyle = "#1f1d26";
      [[20, 20], [104, 20], [20, 104], [104, 104]].forEach(([x, y]) => {
        ctx.fillRect(x, y, 6, 6);
        ctx.fillStyle = "#8a869c";
        ctx.fillRect(x + 1, y + 1, 2, 2);
        ctx.fillStyle = "#1f1d26";
      });
      for (let y = 54; y < 78; y += 6) {
        ctx.fillRect(34, y, 60, 3);
      }
      // Dezentes grünes Lämpchen oben
      ctx.fillStyle = "rgba(40, 255, 100, 0.35)";
      ctx.fillRect(54, 22, 20, 12);
      ctx.fillStyle = "#33ee66";
      ctx.fillRect(58, 25, 12, 6);
      ctx.fillStyle = "#ccffdd";
      ctx.fillRect(60, 26, 4, 2);

      const buf = toPixelBuffer(c);
      markEmissive(buf, 58, 25, 12, 6);
      walls[7] = buf;
    }

    // Tür normal (detaillierte Stahlschiebetür mit Warnstreifen & Hydraulikschienen)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#363c47";
      ctx.fillRect(0, 0, 128, 128);
      // Robuster Rahmen oben & unten
      ctx.fillStyle = "#171a21";
      ctx.fillRect(0, 0, 128, 14);
      ctx.fillRect(0, 114, 128, 14);
      ctx.fillStyle = "#586070";
      ctx.fillRect(4, 14, 120, 3);
      ctx.fillRect(4, 111, 120, 3);
      // Linke & rechte Türflügel mit 3D-Prägung
      [[8, 18, 52, 34], [68, 18, 52, 34], [8, 76, 52, 34], [68, 76, 52, 34]].forEach(([x, y, w, h]) => {
        ctx.fillStyle = "#4f5766";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#6d7688";
        ctx.fillRect(x + 2, y + 2, w - 4, 3);
        ctx.fillStyle = "#272c36";
        ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
      });
      // Mittelspalt
      ctx.fillStyle = "#0f1116";
      ctx.fillRect(61, 14, 6, 100);
      // Warnbalken in der Mitte
      ctx.save();
      ctx.beginPath();
      ctx.rect(4, 54, 120, 20);
      ctx.clip();
      ctx.fillStyle = "#eb9500";
      ctx.fillRect(0, 54, 128, 20);
      ctx.fillStyle = "#141414";
      for (let x = 4; x < 128; x += 18) {
        ctx.fillRect(x, 54, 8, 20);
      }
      ctx.restore();

      const buf = toPixelBuffer(c);
      markEmissive(buf, 8, 56, 112, 16);
      walls.door_normal = buf;
    }

    // Tür blau (Blue Keycard Access Door — leuchtendes Cyan-Schloss & Kartenleser)
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#182f4c";
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = "#0a1524";
      ctx.fillRect(0, 0, 128, 12);
      ctx.fillRect(0, 116, 128, 12);
      ctx.fillRect(61, 12, 6, 104);
      // Paneele
      ctx.fillStyle = "#254978";
      ctx.fillRect(8, 18, 48, 92);
      ctx.fillRect(72, 18, 48, 92);
      ctx.fillStyle = "#3a6ba8";
      ctx.fillRect(10, 20, 44, 4);
      ctx.fillRect(74, 20, 44, 4);
      // Leuchtendes Cyan-Band mit Glow
      drawNeonTube(ctx, 4, 44, 120, 24, "#d4f6ff", "#00a8ff", "rgba(0, 168, 255, 0.38)");
      // Schloss-Symbol in der Mitte
      ctx.fillStyle = "#071829";
      ctx.fillRect(46, 46, 36, 20);
      ctx.strokeStyle = "#99eeff";
      ctx.lineWidth = 2;
      ctx.strokeRect(46, 46, 36, 20);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(58, 51, 12, 10);
      // Kartenleser-Symbol links
      ctx.fillStyle = "#0b1f33";
      ctx.fillRect(16, 80, 32, 22);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(20, 84, 24, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(22, 94, 12, 4);

      const buf = toPixelBuffer(c);
      markEmissive(buf, 4, 44, 120, 24);
      markEmissive(buf, 20, 84, 24, 6);
      walls.door_blue = buf;
    }

    walls.door_secret = walls[7];
    return walls;
  }

  // ==================== BODEN & DECKE (128x128) ====================
  function buildFloorCeilTextures() {
    const floors = {};

    // Boden 0: Detaillierte Industrie-Fliesen mit Fugen, Highlights & Gebrauchsspuren
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(901);
      ctx.fillStyle = "#232228";
      ctx.fillRect(0, 0, 128, 128);

      for (let y = 0; y < 128; y += 64) {
        for (let x = 0; x < 128; x += 64) {
          const v = 54 + Math.floor(rnd() * 14);
          ctx.fillStyle = `rgb(${v},${v - 2},${v + 4})`;
          ctx.fillRect(x + 2, y + 2, 60, 60);
          // Fliesen-Kanten-Highlight oben/links
          ctx.fillStyle = `rgb(${v + 18},${v + 16},${v + 22})`;
          ctx.fillRect(x + 2, y + 2, 60, 2);
          ctx.fillRect(x + 2, y + 2, 2, 60);
          // Innere Rahmenlinie
          ctx.strokeStyle = `rgb(${v - 14},${v - 15},${v - 10})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 6, y + 6, 52, 52);
        }
      }
      paintNoise(ctx, 128, 128, 52, 50, 56, 22, rnd, 900);
      // Abflussrohr-Raster dezent in der Mitte einer Fliese
      ctx.fillStyle = "#1a191f";
      ctx.fillRect(84, 84, 24, 24);
      ctx.fillStyle = "#44424d";
      for (let gx = 86; gx < 106; gx += 5) ctx.fillRect(gx, 86, 2, 20);
      floors[0] = toPixelBuffer(c);
    }

    // Boden 1: Neo-Asphalt mit Straßenmarkierung, Rissen & Gullideckel
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(902);
      ctx.fillStyle = "#26252c";
      ctx.fillRect(0, 0, 128, 128);
      paintNoise(ctx, 128, 128, 42, 41, 48, 28, rnd, 2200);
      // Feine Asphaltrisse
      ctx.strokeStyle = "#141318";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 40); ctx.lineTo(34, 52); ctx.lineTo(48, 46); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(88, 96); ctx.lineTo(104, 82); ctx.lineTo(122, 88); ctx.stroke();
      // Gelbe Straßenmarkierung mit Abrieb
      ctx.fillStyle = "#7d6b22";
      ctx.fillRect(56, 12, 16, 40);
      ctx.fillRect(56, 76, 16, 40);
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = "#26252c";
        ctx.fillRect(56 + Math.floor(rnd() * 16), Math.floor(rnd() * 128), 3, 3);
      }
      floors[1] = toPixelBuffer(c);
    }

    // Boden 2: Geriffelter Tech-Metallboden
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#1c2622";
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 16) {
        ctx.fillStyle = "#0f1512";
        ctx.fillRect(0, y, 128, 3);
        ctx.fillStyle = "#364d43";
        ctx.fillRect(0, y + 3, 128, 2);
        // Riffel-Streifen
        for (let x = 0; x < 128; x += 12) {
          ctx.fillStyle = "#273831";
          ctx.fillRect(x, y + 6, 6, 7);
        }
      }
      ctx.fillStyle = "#2ea65a";
      ctx.fillRect(6, 14, 12, 3);
      ctx.fillRect(110, 110, 12, 3);
      floors[2] = toPixelBuffer(c);
    }

    // Decke 0: Industrie-Betondecke mit detaillierter Neon-Deckenleuchte
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      const rnd = seededRand(911);
      ctx.fillStyle = "#222129";
      ctx.fillRect(0, 0, 128, 128);
      paintNoise(ctx, 128, 128, 38, 36, 44, 20, rnd, 1000);
      ctx.fillStyle = "#121117";
      ctx.fillRect(0, 0, 128, 8);
      ctx.fillRect(0, 120, 128, 8);
      ctx.fillRect(0, 0, 8, 128);
      ctx.fillRect(120, 0, 8, 128);
      // Lampenfassung
      ctx.fillStyle = "#181b24";
      ctx.fillRect(22, 44, 84, 40);
      ctx.fillStyle = "#383f52";
      ctx.fillRect(26, 48, 76, 32);
      // Neon-Leuchtröhren-Paar mit Glow
      drawNeonTube(ctx, 30, 52, 68, 10, "#ffffff", "#7ceeff", "rgba(120, 238, 255, 0.25)");
      drawNeonTube(ctx, 30, 68, 68, 10, "#ffffff", "#7ceeff", "rgba(120, 238, 255, 0.25)");
      const buf = toPixelBuffer(c);
      markEmissive(buf, 30, 50, 68, 30);
      floors.ceil0 = buf;
    }

    // Decke 1: Tech-Decke mit grünlichem Lichtschacht
    {
      const c = makeCanvas(TEX_SIZE, TEX_SIZE);
      const ctx = makeCtx(c);
      ctx.fillStyle = "#131c18";
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = "#090e0c";
      ctx.fillRect(0, 0, 128, 12);
      ctx.fillRect(0, 116, 128, 12);
      ctx.fillRect(0, 0, 12, 128);
      ctx.fillRect(116, 0, 12, 128);
      ctx.fillStyle = "#22332c";
      ctx.fillRect(18, 50, 92, 28);
      drawNeonTube(ctx, 24, 55, 80, 18, "#ccffdd", "#2eff77", "rgba(46, 255, 119, 0.28)");
      const buf = toPixelBuffer(c);
      markEmissive(buf, 24, 55, 80, 18);
      floors.ceil1 = buf;
    }

    return floors;
  }

  // ==================== SPRITES (96x96, schärfer & detaillierter!) ====================
  function buildSpriteCanvas(drawFn) {
    const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = makeCtx(c);
    drawFn(ctx);
    return c;
  }

  function buildSprites() {
    const sp = {};

    // --- ASSAULT TROOPER (detailierte rote Alien-Rüstung mit Metallschattierung & Blastergun) ---
    function drawTrooper(ctx, pose) {
      if (pose === "dead") {
        ctx.fillStyle = "#4d0d12";
        ctx.fillRect(14, 74, 68, 18);
        ctx.fillStyle = "#b31a26";
        ctx.fillRect(22, 70, 26, 16);
        ctx.fillRect(54, 72, 22, 14);
        ctx.fillStyle = "#4cd65c";
        ctx.fillRect(40, 70, 20, 14);
        ctx.fillStyle = "#ff3333";
        ctx.fillRect(45, 73, 4, 3);
        ctx.fillRect(52, 73, 4, 3);
        ctx.fillStyle = "#1a1c24";
        ctx.fillRect(54, 76, 28, 8);
        return;
      }
      const legOff = pose === "walk0" ? -3 : pose === "walk1" ? 3 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const armorMain = isPain ? "#ffffff" : "#cc222e";
      const armorHi = isPain ? "#ffffff" : "#f5525e";
      const armorDark = isPain ? "#ffcccc" : "#731019";
      const alienSkin = isPain ? "#ffffff" : "#52db62";
      const alienDark = isPain ? "#d8ffd8" : "#2f8c3b";

      // Beine & Stiefel
      ctx.fillStyle = "#1c1e26";
      ctx.fillRect(32, 66 + legOff, 14, 24);
      ctx.fillRect(50, 66 - legOff, 14, 24);
      ctx.fillStyle = armorDark;
      ctx.fillRect(29, 58 + legOff, 18, 12);
      ctx.fillRect(49, 58 - legOff, 18, 12);
      ctx.fillStyle = "#383d4d";
      ctx.fillRect(31, 60 + legOff, 14, 3);
      ctx.fillRect(51, 60 - legOff, 14, 3);
      ctx.fillStyle = "#0f1014";
      ctx.fillRect(29, 87, 18, 5);
      ctx.fillRect(49, 87, 18, 5);

      // Torso & Brustpanzer
      ctx.fillStyle = armorMain;
      ctx.fillRect(26, 30, 44, 32);
      ctx.fillStyle = armorHi;
      ctx.fillRect(29, 32, 10, 26);
      ctx.fillStyle = armorDark;
      ctx.fillRect(26, 30, 8, 32);
      ctx.fillRect(62, 30, 8, 32);
      ctx.fillRect(26, 56, 44, 6);

      // Brustkern & Kontrollleuchten
      ctx.fillStyle = "#1f090d";
      ctx.fillRect(36, 38, 24, 18);
      ctx.fillStyle = "#ffaa00";
      ctx.fillRect(40, 41, 16, 6);
      ctx.fillStyle = "#fff3b0";
      ctx.fillRect(42, 42, 6, 2);
      ctx.fillStyle = "#444858";
      ctx.fillRect(40, 50, 16, 3);

      // Schulterpanzer
      ctx.fillStyle = armorMain;
      ctx.fillRect(17, 27, 12, 16);
      ctx.fillRect(67, 27, 12, 16);
      ctx.fillStyle = armorHi;
      ctx.fillRect(18, 28, 10, 4);
      ctx.fillRect(68, 28, 10, 4);

      // Alien-Kopf mit Kieferschattierung & Helm
      ctx.fillStyle = alienSkin;
      ctx.fillRect(33, 9, 30, 21);
      ctx.fillRect(28, 15, 6, 12);
      ctx.fillRect(62, 15, 6, 12);
      ctx.fillStyle = alienDark;
      ctx.fillRect(34, 24, 28, 6);
      // Helm
      ctx.fillStyle = armorDark;
      ctx.fillRect(31, 5, 34, 7);
      ctx.fillStyle = armorHi;
      ctx.fillRect(33, 5, 30, 3);
      // Glühende Augen
      ctx.fillStyle = "#260305";
      ctx.fillRect(35, 15, 11, 7);
      ctx.fillRect(50, 15, 11, 7);
      ctx.fillStyle = isAttack ? "#ffee44" : "#ff2424";
      ctx.fillRect(37, 16, 7, 5);
      ctx.fillRect(52, 16, 7, 5);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(38, 17, 2, 2);
      ctx.fillRect(53, 17, 2, 2);

      // Blastergun
      if (isAttack) {
        ctx.fillStyle = "#222530";
        ctx.fillRect(32, 43, 32, 16);
        ctx.fillStyle = "#525a70";
        ctx.fillRect(34, 44, 28, 4);
        // Mündungsblitz
        ctx.fillStyle = "#ff4400";
        ctx.fillRect(30, 37, 36, 28);
        ctx.fillStyle = "#ffbb22";
        ctx.fillRect(35, 41, 26, 20);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(41, 45, 14, 12);
      } else {
        ctx.fillStyle = "#222530";
        ctx.fillRect(56, 48, 28, 11);
        ctx.fillStyle = "#4f586e";
        ctx.fillRect(58, 49, 22, 3);
        ctx.fillStyle = "#00e5ff";
        ctx.fillRect(77, 50, 6, 7);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(78, 51, 2, 2);
      }
    }

    sp.trooper = {
      walk0: buildSpriteCanvas((ctx) => drawTrooper(ctx, "walk0")),
      walk1: buildSpriteCanvas((ctx) => drawTrooper(ctx, "walk1")),
      attack: buildSpriteCanvas((ctx) => drawTrooper(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawTrooper(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawTrooper(ctx, "dead"))
    };

    // --- PIG COP (Duke3D-Klassiker: schattierte Polizeiuniform, Mütze, Schnauze & Shotgun) ---
    function drawPigCop(ctx, pose) {
      if (pose === "dead") {
        ctx.fillStyle = "#143059";
        ctx.fillRect(12, 74, 72, 18);
        ctx.fillStyle = "#d4808d";
        ctx.fillRect(34, 70, 30, 16);
        ctx.fillStyle = "#11131a";
        ctx.fillRect(52, 76, 28, 8);
        return;
      }
      const legOff = pose === "walk0" ? -3 : pose === "walk1" ? 3 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const uniMain = isPain ? "#ffffff" : "#1e5299";
      const uniHi = isPain ? "#ffffff" : "#3e7cd6";
      const uniDark = isPain ? "#cce5ff" : "#0e2a52";
      const skin = isPain ? "#ffffff" : "#e38e9a";
      const skinDark = isPain ? "#ffd6dc" : "#ad5a67";

      // Beine
      ctx.fillStyle = uniDark;
      ctx.fillRect(26, 66 + legOff, 17, 24);
      ctx.fillRect(53, 66 - legOff, 17, 24);
      ctx.fillStyle = uniMain;
      ctx.fillRect(28, 68 + legOff, 10, 18);
      ctx.fillRect(55, 68 - legOff, 10, 18);
      ctx.fillStyle = "#0c0d12";
      ctx.fillRect(25, 87, 19, 5);
      ctx.fillRect(52, 87, 19, 5);

      // Massiger Polizeitorso
      ctx.fillStyle = uniMain;
      ctx.fillRect(20, 30, 56, 36);
      ctx.fillStyle = uniHi;
      ctx.fillRect(23, 32, 14, 28);
      ctx.fillStyle = uniDark;
      ctx.fillRect(20, 30, 8, 36);
      ctx.fillRect(68, 30, 8, 36);
      // Koppel & goldene Polizeischnalle
      ctx.fillStyle = "#0e1c30";
      ctx.fillRect(22, 52, 52, 10);
      ctx.fillStyle = "#ffd147";
      ctx.fillRect(42, 53, 12, 8);
      // Polizeistern & Schulterklappen
      ctx.fillStyle = "#ffd700";
      ctx.fillRect(28, 37, 9, 9);
      ctx.fillRect(21, 29, 12, 4);
      ctx.fillRect(63, 29, 12, 4);

      // Schweinekopf mit Ohren, Rüssel, Hauern & Polizeimütze
      ctx.fillStyle = skin;
      ctx.fillRect(27, 6, 42, 24);
      ctx.fillStyle = skinDark;
      ctx.fillRect(23, 3, 9, 11);
      ctx.fillRect(64, 3, 9, 11);
      // Mütze
      ctx.fillStyle = uniDark;
      ctx.fillRect(25, 4, 46, 9);
      ctx.fillStyle = uniMain;
      ctx.fillRect(27, 5, 42, 4);
      ctx.fillStyle = "#ffd700";
      ctx.fillRect(42, 6, 12, 5);
      // Rüssel
      ctx.fillStyle = "#f7abb6";
      ctx.fillRect(35, 15, 26, 13);
      ctx.fillStyle = "#541b24";
      ctx.fillRect(40, 18, 5, 6);
      ctx.fillRect(51, 18, 5, 6);
      // Weiße Hauer unten
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(33, 23, 4, 5);
      ctx.fillRect(59, 23, 4, 5);
      // Böse rot glühende Augen
      ctx.fillStyle = "#111";
      ctx.fillRect(29, 12, 10, 4);
      ctx.fillRect(57, 12, 10, 4);
      ctx.fillStyle = "#ff2a2a";
      ctx.fillRect(32, 12, 4, 3);
      ctx.fillRect(60, 12, 4, 3);

      // Shotgun vor der Brust
      ctx.fillStyle = "#5c3419";
      ctx.fillRect(36, 41, 24, 11);
      ctx.fillStyle = "#252833";
      ctx.fillRect(43, 33, 10, 21);
      ctx.fillStyle = "#7c859c";
      ctx.fillRect(45, 34, 3, 16);
      if (isAttack) {
        ctx.fillStyle = "#ff5500";
        ctx.fillRect(32, 18, 32, 18);
        ctx.fillStyle = "#ffee88";
        ctx.fillRect(38, 21, 20, 12);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(42, 24, 12, 6);
      }
    }

    sp.pigcop = {
      walk0: buildSpriteCanvas((ctx) => drawPigCop(ctx, "walk0")),
      walk1: buildSpriteCanvas((ctx) => drawPigCop(ctx, "walk1")),
      attack: buildSpriteCanvas((ctx) => drawPigCop(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawPigCop(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawPigCop(ctx, "dead"))
    };

    // --- OCTABRAIN BOSS (organischer Alien-Schädel mit Adern, Glutauge & Tentakeln) ---
    function drawBoss(ctx, pose) {
      if (pose === "dead") {
        ctx.fillStyle = "#591022";
        ctx.fillRect(12, 72, 72, 20);
        ctx.fillStyle = "#b82248";
        ctx.fillRect(22, 68, 52, 18);
        ctx.fillStyle = "#24060e";
        ctx.fillRect(36, 72, 24, 10);
        return;
      }
      const floatOff = pose === "float0" ? -4 : pose === "float1" ? 4 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const brain = isPain ? "#ffffff" : "#d92a59";
      const brainHi = isPain ? "#ffffff" : "#ff6b91";
      const brainDark = isPain ? "#ffb8c8" : "#7a112f";

      ctx.save();
      ctx.translate(0, floatOff);

      // 4 geschwungene Tentakel
      ctx.fillStyle = brainDark;
      for (let i = 0; i < 4; i++) {
        const tx = 20 + i * 16;
        const len = 22 + ((i + (pose === "float1" ? 1 : 0)) % 2) * 6;
        ctx.fillRect(tx, 62, 9, len);
        ctx.fillStyle = brain;
        ctx.fillRect(tx + 2, 62, 4, len - 4);
        ctx.fillStyle = brainDark;
      }

      // Schädel-Körper
      ctx.fillStyle = brain;
      ctx.fillRect(16, 12, 64, 52);
      ctx.fillRect(22, 4, 52, 64);
      ctx.fillStyle = brainHi;
      ctx.fillRect(25, 8, 16, 46);
      // Hirnwindungen / Adern
      ctx.fillStyle = brainDark;
      ctx.fillRect(24, 10, 48, 4);
      ctx.fillRect(18, 22, 10, 26);
      ctx.fillRect(68, 22, 10, 26);
      [30, 45, 60].forEach(vx => ctx.fillRect(vx, 6, 4, 14));
      ctx.fillRect(22, 56, 52, 6);

      // Großes mehrstufiges Glutauge
      ctx.fillStyle = "#1c030a";
      ctx.fillRect(30, 24, 36, 26);
      ctx.fillStyle = isAttack ? "#ffffff" : "#ffaa00";
      ctx.fillRect(34, 27, 28, 20);
      ctx.fillStyle = "#ff4400";
      ctx.fillRect(39, 30, 18, 14);
      ctx.fillStyle = "#120000";
      ctx.fillRect(44, 33, 8, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(45, 31, 4, 3);

      // Gefletschte Zähne
      ctx.fillStyle = "#fff7db";
      [32, 44, 56].forEach(tx => {
        ctx.fillRect(tx, 50, 6, 7);
      });

      if (isAttack) {
        // Energie-Ladung vor dem Maul
        ctx.fillStyle = "#00e5ff";
        ctx.beginPath();
        ctx.arc(48, 68, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(48, 68, 9, 0, Math.PI * 2);
        ctx.fill();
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

    // --- EXPLOSIVES FASS (detailliert mit Metallrillen, Glanz & Warn-Dreieck) ---
    sp.barrel = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#141418";
      ctx.fillRect(22, 16, 52, 74);
      // Zylinder-Körper mit Lichtverlauf
      ctx.fillStyle = "#991e1e";
      ctx.fillRect(24, 14, 48, 74);
      ctx.fillStyle = "#cf2626";
      ctx.fillRect(27, 18, 18, 66);
      ctx.fillStyle = "#f04c4c";
      ctx.fillRect(29, 20, 8, 62);
      ctx.fillStyle = "#611010";
      ctx.fillRect(64, 16, 8, 70);
      // Deckel
      ctx.fillStyle = "#3d3d45";
      ctx.fillRect(24, 12, 48, 7);
      ctx.fillStyle = "#787885";
      ctx.fillRect(27, 13, 42, 3);
      // Stahlreifen
      ctx.fillStyle = "#222228";
      ctx.fillRect(22, 14, 52, 7);
      ctx.fillRect(22, 44, 52, 6);
      ctx.fillRect(22, 78, 52, 7);
      ctx.fillStyle = "#8a8a96";
      ctx.fillRect(25, 15, 46, 2);
      ctx.fillRect(25, 79, 46, 2);
      // Gelbes Warnschild & schwarzes Blitzsymbol
      ctx.fillStyle = "#ffd43b";
      ctx.fillRect(25, 52, 46, 22);
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 2;
      ctx.strokeRect(25, 52, 46, 22);
      ctx.fillStyle = "#141414";
      ctx.fillRect(45, 54, 6, 8);
      ctx.fillRect(39, 60, 14, 4);
      ctx.fillRect(43, 63, 6, 10);
    });

    // --- HOLZKISTE (mit Maserung, Rahmen & Eisennägeln) ---
    sp.crate = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#3d2411";
      ctx.fillRect(14, 18, 68, 70);
      ctx.fillStyle = "#855024";
      ctx.fillRect(16, 20, 64, 66);
      // Holzbretter horizontal
      for (let y = 26; y < 82; y += 14) {
        ctx.fillStyle = "#5c3517";
        ctx.fillRect(18, y, 60, 2);
        ctx.fillStyle = "#a66836";
        ctx.fillRect(18, y + 2, 60, 2);
      }
      // Diagonaler Verstrebungsbalken
      ctx.fillStyle = "#5e3819";
      for (let i = 0; i < 54; i++) {
        ctx.fillRect(20 + i, 24 + i, 8, 8);
      }
      ctx.fillStyle = "#9e6232";
      for (let i = 0; i < 50; i++) {
        ctx.fillRect(22 + i, 26 + i, 4, 4);
      }
      // Äußerer Rahmen
      ctx.fillStyle = "#4a2b12";
      ctx.fillRect(14, 18, 68, 8);
      ctx.fillRect(14, 80, 68, 8);
      ctx.fillRect(14, 18, 8, 70);
      ctx.fillRect(74, 18, 8, 70);
      // Eisennägel an den Ecken
      ctx.fillStyle = "#222";
      [[18, 22], [74, 22], [18, 80], [74, 80]].forEach(([nx, ny]) => ctx.fillRect(nx, ny, 4, 4));
    });

    sp.crate_broken = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#4f2e14";
      ctx.fillRect(10, 74, 28, 14);
      ctx.fillRect(38, 80, 24, 8);
      ctx.fillRect(62, 72, 24, 16);
      ctx.fillStyle = "#9e6232";
      ctx.fillRect(18, 68, 18, 10);
      ctx.fillRect(52, 72, 22, 10);
    });

    // --- TOILETTE (glänzendes Keramik-Becken mit Wasserspiegel & Spülkasten) ---
    sp.toilet = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#aeb8cc";
      ctx.fillRect(22, 22, 28, 30);
      ctx.fillStyle = "#e6ecf5";
      ctx.fillRect(25, 24, 22, 22);
      ctx.fillStyle = "#fff";
      ctx.fillRect(26, 24, 20, 4);
      ctx.fillStyle = "#7c889e";
      ctx.fillRect(38, 30, 6, 4);
      // Schüssel
      ctx.fillStyle = "#dce3f0";
      ctx.fillRect(32, 44, 42, 26);
      ctx.fillRect(38, 66, 28, 22);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(34, 45, 38, 7);
      ctx.fillStyle = "#8a96ab";
      ctx.fillRect(36, 52, 34, 14);
      ctx.fillStyle = "#339af0";
      ctx.fillRect(41, 54, 24, 9);
      ctx.fillStyle = "#a5d8ff";
      ctx.fillRect(43, 55, 12, 3);
      ctx.fillStyle = "#6c788e";
      ctx.fillRect(35, 85, 34, 4);
    });

    // --- SCHALTER / SICHERHEITSKONSOLE ---
    function drawConsole(ctx, active) {
      ctx.fillStyle = "#20242c";
      ctx.fillRect(22, 24, 52, 68);
      ctx.fillStyle = "#474f60";
      ctx.fillRect(25, 27, 46, 62);
      ctx.fillStyle = "#6d778c";
      ctx.fillRect(27, 29, 42, 4);
      // Monitor
      ctx.fillStyle = "#0b0f17";
      ctx.fillRect(31, 34, 34, 22);
      if (active) {
        ctx.fillStyle = "rgba(40, 255, 110, 0.35)";
        ctx.fillRect(28, 31, 40, 28);
        ctx.fillStyle = "#22ff66";
        ctx.fillRect(34, 37, 28, 16);
        ctx.fillStyle = "#ccffdd";
        ctx.fillRect(37, 40, 14, 4);
      } else {
        ctx.fillStyle = "rgba(255, 45, 45, 0.35)";
        ctx.fillRect(28, 31, 40, 28);
        ctx.fillStyle = "#ff2e2e";
        ctx.fillRect(34, 37, 28, 16);
        ctx.fillStyle = "#ffb3b3";
        ctx.fillRect(37, 40, 14, 4);
      }
      // Tastenfeld & Kippschalter
      ctx.fillStyle = "#12151c";
      ctx.fillRect(31, 62, 34, 20);
      ctx.fillStyle = active ? "#00e5ff" : "#ffb000";
      ctx.fillRect(36, 67, 10, 10);
      ctx.fillStyle = "#8892a6";
      ctx.fillRect(52, 67, 8, 4);
      ctx.fillRect(52, 74, 8, 4);
    }
    sp.console_off = buildSpriteCanvas((ctx) => drawConsole(ctx, false));
    sp.console_on = buildSpriteCanvas((ctx) => drawConsole(ctx, true));

    // --- NEON JUKEBOX ---
    sp.jukebox = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#2e120a";
      ctx.fillRect(16, 20, 64, 72);
      ctx.fillStyle = "#a61e18";
      ctx.fillRect(19, 24, 58, 64);
      ctx.fillStyle = "#e03128";
      ctx.fillRect(22, 26, 16, 60);
      // Leuchtender LED-Bogen
      ctx.fillStyle = "#ff9900";
      ctx.fillRect(22, 26, 52, 12);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(25, 29, 46, 5);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(24, 43, 48, 13);
      ctx.fillStyle = "#ccfaff";
      ctx.fillRect(28, 46, 40, 4);
      ctx.fillStyle = "#ff2e93";
      ctx.fillRect(24, 62, 48, 6);
      // Lautsprechergitter
      ctx.fillStyle = "#111";
      ctx.fillRect(28, 73, 40, 13);
      ctx.fillStyle = "#3d4454";
      for (let x = 30; x < 66; x += 6) ctx.fillRect(x, 74, 2, 11);
    });

    // --- EXIT TERMINAL ---
    sp.exit_terminal = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#131f1a";
      ctx.fillRect(18, 10, 60, 82);
      ctx.strokeStyle = "#33ff77";
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 12, 56, 78);
      // Bildschirm
      ctx.fillStyle = "#08331a";
      ctx.fillRect(26, 18, 44, 32);
      ctx.strokeStyle = "#99ffbb";
      ctx.lineWidth = 1;
      ctx.strokeRect(26, 18, 44, 32);
      ctx.fillStyle = "#66ffaa";
      ctx.font = "bold 16px monospace";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", 48, 39);
      // Großer leuchtender Aktivierungsknopf
      ctx.fillStyle = "#145c2e";
      ctx.fillRect(30, 58, 36, 22);
      ctx.fillStyle = "#33ff77";
      ctx.fillRect(35, 62, 26, 14);
      ctx.fillStyle = "#e6ffed";
      ctx.fillRect(39, 64, 18, 5);
    });

    // --- PICKUPS (klarer, kontrastreicher, mit dezentem Glanz) ---
    sp.medkit = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#c8d0dc";
      ctx.fillRect(22, 34, 52, 40);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(26, 37, 44, 34);
      ctx.fillStyle = "#e03131";
      ctx.fillRect(43, 41, 10, 26);
      ctx.fillRect(35, 49, 26, 10);
      ctx.fillStyle = "#495057";
      ctx.fillRect(37, 27, 22, 8);
      ctx.fillStyle = "#868e96";
      ctx.fillRect(40, 28, 16, 3);
    });

    sp.armor = buildSpriteCanvas((ctx) => {
      // Duke3D Tactical Armor mit Metallschattierung
      ctx.fillStyle = "#143326";
      ctx.fillRect(16, 26, 20, 22);
      ctx.fillRect(60, 26, 20, 22);
      ctx.fillRect(25, 30, 46, 50);
      ctx.fillStyle = "#2d936c";
      ctx.fillRect(19, 29, 14, 16);
      ctx.fillRect(63, 29, 14, 16);
      ctx.fillRect(28, 33, 40, 44);
      ctx.fillStyle = "#74c69d";
      ctx.fillRect(33, 38, 30, 16);
      ctx.fillStyle = "#d8f3dc";
      ctx.fillRect(43, 41, 10, 10);
      ctx.fillStyle = "#0f241b";
      ctx.fillRect(28, 71, 40, 6);
    });

    sp.ammo_shells = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#7a1820";
      ctx.fillRect(20, 46, 56, 34);
      ctx.fillStyle = "#c92a2a";
      ctx.fillRect(23, 49, 50, 28);
      ctx.fillStyle = "#ff8787";
      ctx.fillRect(24, 50, 48, 4);
      // 5 Patronen mit Messinghülsen
      for (let i = 0; i < 5; i++) {
        const x = 25 + i * 10;
        ctx.fillStyle = "#e03131";
        ctx.fillRect(x, 30, 7, 18);
        ctx.fillStyle = "#ff6b6b";
        ctx.fillRect(x + 1, 31, 2, 14);
        ctx.fillStyle = "#fcc419";
        ctx.fillRect(x, 42, 7, 6);
      }
    });

    sp.ammo_rockets = buildSpriteCanvas((ctx) => {
      for (let i = 0; i < 3; i++) {
        const x = 24 + i * 17;
        ctx.fillStyle = "#495057";
        ctx.fillRect(x, 34, 11, 44);
        ctx.fillStyle = "#ff5722";
        ctx.fillRect(x + 2, 24, 7, 11);
        ctx.fillStyle = "#ff922b";
        ctx.fillRect(x + 3, 26, 3, 6);
        ctx.fillStyle = "#ced4da";
        ctx.fillRect(x + 2, 46, 7, 18);
        ctx.fillStyle = "#212529";
        ctx.fillRect(x, 72, 11, 6);
      }
    });

    sp.shotgun_pickup = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#5c3317";
      ctx.fillRect(10, 54, 30, 18);
      ctx.fillStyle = "#8f4e23";
      ctx.fillRect(13, 56, 24, 10);
      ctx.fillStyle = "#242730";
      ctx.fillRect(36, 38, 48, 12);
      ctx.fillRect(36, 50, 42, 8);
      ctx.fillStyle = "#868e96";
      ctx.fillRect(40, 39, 40, 4);
      ctx.fillStyle = "#d97706";
      ctx.fillRect(38, 50, 16, 10);
    });

    sp.rpg_pickup = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#1b3526";
      ctx.fillRect(12, 36, 64, 26);
      ctx.fillStyle = "#346b4c";
      ctx.fillRect(16, 39, 56, 18);
      ctx.fillStyle = "#5ca67e";
      ctx.fillRect(18, 40, 50, 6);
      ctx.fillStyle = "#14261c";
      ctx.fillRect(20, 60, 16, 18);
      ctx.fillStyle = "#ff3b1f";
      ctx.fillRect(74, 39, 12, 20);
      ctx.fillStyle = "#adb5bd";
      ctx.fillRect(26, 30, 12, 6);
    });

    sp.blue_keycard = buildSpriteCanvas((ctx) => {
      // Leuchtende blaue Keycard mit Halo
      ctx.fillStyle = "rgba(0, 200, 255, 0.32)";
      ctx.beginPath();
      ctx.arc(48, 48, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0066bb";
      ctx.fillRect(18, 28, 60, 40);
      ctx.strokeStyle = "#99eeff";
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 28, 60, 40);
      ctx.fillStyle = "#00d8ff";
      ctx.fillRect(22, 32, 52, 11);
      ctx.fillStyle = "#e6faff";
      ctx.fillRect(25, 48, 22, 14);
      ctx.fillStyle = "#004080";
      ctx.fillRect(52, 48, 18, 14);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(56, 52, 10, 6);
    });

    // --- PROJEKTILE & EFFEKTE ---
    sp.plasma_ball = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(255, 60, 20, 0.32)";
      ctx.beginPath();
      ctx.arc(48, 48, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff3b1f";
      ctx.beginPath();
      ctx.arc(48, 48, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffbb33";
      ctx.beginPath();
      ctx.arc(48, 48, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(48, 48, 10, 0, Math.PI * 2);
      ctx.fill();
    });

    sp.octaball = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(0, 240, 255, 0.35)";
      ctx.beginPath();
      ctx.arc(48, 48, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#00d8ff";
      ctx.beginPath();
      ctx.arc(48, 48, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b8ffff";
      ctx.beginPath();
      ctx.arc(48, 48, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(48, 48, 10, 0, Math.PI * 2);
      ctx.fill();
    });

    sp.rocket_proj = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#ff4400";
      ctx.fillRect(34, 62, 28, 18);
      ctx.fillStyle = "#ffee55";
      ctx.fillRect(40, 62, 16, 16);
      ctx.fillStyle = "#ced4da";
      ctx.fillRect(36, 26, 24, 38);
      ctx.fillStyle = "#ff3b1f";
      ctx.beginPath();
      ctx.moveTo(48, 10);
      ctx.lineTo(60, 28);
      ctx.lineTo(36, 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#495057";
      ctx.fillRect(28, 54, 10, 16);
      ctx.fillRect(58, 54, 10, 16);
    });

    sp.bullet_hole = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(18, 14, 16, 0.85)";
      ctx.fillRect(32, 32, 32, 32);
      ctx.fillStyle = "rgba(110, 102, 108, 0.55)";
      ctx.fillRect(22, 42, 52, 12);
      ctx.fillRect(42, 22, 12, 52);
      ctx.fillStyle = "#050505";
      ctx.fillRect(40, 40, 16, 16);
    });

    // 3-stufige Explosion (96x96)
    sp.explosion0 = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#ff4400";
      ctx.beginPath(); ctx.arc(48, 48, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffaa00";
      ctx.beginPath(); ctx.arc(48, 48, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffcc";
      ctx.beginPath(); ctx.arc(48, 48, 18, 0, Math.PI * 2); ctx.fill();
    });
    sp.explosion1 = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#d9480f";
      ctx.beginPath(); ctx.arc(48, 48, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff922b";
      ctx.beginPath(); ctx.arc(48, 48, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff3bf";
      ctx.beginPath(); ctx.arc(48, 48, 20, 0, Math.PI * 2); ctx.fill();
    });
    sp.explosion2 = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "#3d424a";
      ctx.beginPath(); ctx.arc(48, 48, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#6e7782";
      ctx.beginPath(); ctx.arc(48, 48, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff6b6b";
      ctx.beginPath(); ctx.arc(48, 48, 14, 0, Math.PI * 2); ctx.fill();
    });

    sp.blood_splat = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(135, 10, 20, 0.9)";
      ctx.fillRect(20, 62, 56, 24);
      ctx.fillRect(10, 68, 76, 14);
      ctx.fillStyle = "rgba(205, 22, 36, 0.88)";
      ctx.fillRect(28, 66, 40, 16);
      ctx.fillRect(16, 71, 12, 6);
      ctx.fillRect(68, 68, 12, 8);
    });

    sp.scorch = buildSpriteCanvas((ctx) => {
      ctx.fillStyle = "rgba(16, 14, 18, 0.88)";
      ctx.fillRect(18, 62, 60, 24);
      ctx.fillStyle = "rgba(48, 45, 52, 0.85)";
      ctx.fillRect(26, 66, 44, 16);
    });

    return sp;
  }

  // ==================== WAFFEN (280x165, deutlich schärfer & detaillierter!) ====================
  function buildWeapons() {
    const W = 280, H = 165;

    // 1. M1911 PISTOLE + schattierter Duke-Arm mit rotem Armband & Schnalle
    function drawPistol(ctx, firing) {
      // Muskulöser rechter Arm mit Licht/Schatten-Verlauf
      ctx.fillStyle = "#c98b66";
      ctx.fillRect(154, 86, 56, 79);
      ctx.fillRect(140, 106, 74, 59);
      ctx.fillStyle = "#e6ac87";
      ctx.fillRect(164, 90, 26, 75);
      ctx.fillStyle = "#965d3e";
      ctx.fillRect(146, 106, 14, 59);
      ctx.fillRect(140, 152, 74, 13);
      // Rotes Duke-Lederarmband mit Schnalle
      ctx.fillStyle = "#b81d1d";
      ctx.fillRect(144, 122, 70, 20);
      ctx.fillStyle = "#e63333";
      ctx.fillRect(148, 125, 62, 8);
      ctx.fillStyle = "#ffd147";
      ctx.fillRect(198, 124, 12, 16);
      ctx.fillStyle = "#664400";
      ctx.fillRect(201, 127, 6, 10);

      if (firing) {
        ctx.fillStyle = "#15171f";
        ctx.fillRect(128, 66, 38, 58);
        ctx.fillStyle = "#474e60";
        ctx.fillRect(132, 64, 30, 52);
        ctx.fillStyle = "#8f99ad";
        ctx.fillRect(135, 66, 8, 44);
        // Großes gezacktes Mündungsfeuer
        ctx.fillStyle = "#ff4400";
        ctx.fillRect(108, 12, 80, 54);
        ctx.fillRect(122, 2, 52, 68);
        ctx.fillStyle = "#ffaa00";
        ctx.fillRect(118, 16, 60, 42);
        ctx.fillRect(128, 8, 40, 54);
        ctx.fillStyle = "#fff3b0";
        ctx.fillRect(128, 22, 40, 28);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(136, 26, 24, 18);
      } else {
        // Pistolenlauf mit metallischem Glanzverlauf
        ctx.fillStyle = "#14161d";
        ctx.fillRect(128, 46, 38, 78);
        ctx.fillStyle = "#4a5264";
        ctx.fillRect(132, 48, 30, 68);
        ctx.fillStyle = "#8a95ab";
        ctx.fillRect(135, 50, 8, 58);
        ctx.fillStyle = "#262a36";
        ctx.fillRect(152, 48, 10, 68);
        // Kimme & Korn
        ctx.fillStyle = "#0a0c10";
        ctx.fillRect(141, 48, 12, 7);
        ctx.fillStyle = "#e0e6f0";
        ctx.fillRect(145, 49, 4, 3);
        // Griff & Schlitten-Details
        ctx.fillStyle = "#262936";
        ctx.fillRect(133, 98, 28, 32);
        ctx.fillStyle = "#181a22";
        for (let y = 70; y < 94; y += 6) ctx.fillRect(154, y, 7, 3);
      }
    }

    // 2. SHOTGUN (stahlschimmernder Lauf, Holzmaserung, doppelte Rohre)
    function drawShotgun(ctx, mode) {
      ctx.fillStyle = "#c98b66";
      ctx.fillRect(48, 108, 52, 57);
      ctx.fillRect(180, 108, 52, 57);
      ctx.fillStyle = "#e6ac87";
      ctx.fillRect(54, 110, 20, 55);
      ctx.fillRect(190, 110, 20, 55);
      ctx.fillStyle = "#b81d1d";
      ctx.fillRect(54, 128, 46, 18);
      ctx.fillRect(180, 128, 46, 18);

      const kickY = mode === "fire" ? -22 : mode === "pump" ? 10 : 0;
      const pumpOff = mode === "pump" ? 24 : 0;

      // Holzschaft mit Maserung
      ctx.fillStyle = "#5c3014";
      ctx.fillRect(102, 104 + kickY, 76, 61);
      ctx.fillStyle = "#854721";
      ctx.fillRect(108, 108 + kickY, 64, 55);
      ctx.fillStyle = "#a65e2e";
      ctx.fillRect(112, 112 + kickY, 18, 48);

      // Geriffelter Vorderschaft (Pump-Griff)
      ctx.fillStyle = "#945224";
      ctx.fillRect(106, 88 + kickY + pumpOff, 68, 32);
      ctx.fillStyle = "#593012";
      for (let y = 92 + kickY + pumpOff; y < 116 + kickY + pumpOff; y += 6) {
        ctx.fillRect(108, y, 64, 3);
      }

      // Doppelter Stahllauf mit metallischen Highlights
      ctx.fillStyle = "#1a1d24";
      ctx.fillRect(106, 26 + kickY, 68, 72);
      ctx.fillStyle = "#4b5366";
      ctx.fillRect(110, 28 + kickY, 24, 68);
      ctx.fillRect(146, 28 + kickY, 24, 68);
      ctx.fillStyle = "#9aa5bd";
      ctx.fillRect(113, 30 + kickY, 6, 60);
      ctx.fillRect(149, 30 + kickY, 6, 60);
      ctx.fillStyle = "#0c0d12";
      ctx.fillRect(110, 26 + kickY, 24, 11);
      ctx.fillRect(146, 26 + kickY, 24, 11);
      // Visierperne
      ctx.fillStyle = "#ffd147";
      ctx.fillRect(138, 24 + kickY, 4, 6);

      if (mode === "fire") {
        ctx.fillStyle = "#ff4400";
        ctx.fillRect(66, 0, 148, 58);
        ctx.fillRect(84, 0, 112, 72);
        ctx.fillStyle = "#ffaa00";
        ctx.fillRect(80, 4, 120, 48);
        ctx.fillStyle = "#fff3b0";
        ctx.fillRect(98, 10, 84, 34);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(114, 16, 52, 22);
      }
    }

    // 3. RPG RAKETENWERFER (massiv, olivgrün, Zielfernrohr & Warnstreifen)
    function drawRPG(ctx, firing) {
      const kickY = firing ? -24 : 0;
      ctx.fillStyle = "#c98b66";
      ctx.fillRect(40, 112, 48, 53);
      ctx.fillRect(192, 112, 48, 53);

      ctx.fillStyle = "#15261c";
      ctx.fillRect(88, 24 + kickY, 104, 141);
      ctx.fillStyle = "#2b543d";
      ctx.fillRect(94, 28 + kickY, 92, 137);
      ctx.fillStyle = "#498266";
      ctx.fillRect(100, 30 + kickY, 24, 130);
      ctx.fillStyle = "#172c20";
      ctx.fillRect(164, 28 + kickY, 18, 137);

      // Warnband
      ctx.fillStyle = "#ffb000";
      ctx.fillRect(94, 74 + kickY, 92, 16);
      ctx.fillStyle = "#111";
      for (let x = 98; x < 182; x += 16) ctx.fillRect(x, 74 + kickY, 8, 16);

      // Zielfernrohr mit blauer Linse
      ctx.fillStyle = "#11141c";
      ctx.fillRect(124, 4 + kickY, 32, 26);
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(130, 9 + kickY, 20, 14);
      ctx.fillStyle = "#ccfaff";
      ctx.fillRect(132, 11 + kickY, 6, 4);

      ctx.fillStyle = "#080c0a";
      ctx.fillRect(100, 24 + kickY, 80, 16);
      if (firing) {
        ctx.fillStyle = "#ff4400";
        ctx.fillRect(68, 0, 144, 40);
        ctx.fillStyle = "#ffdd55";
        ctx.fillRect(86, 2, 108, 30);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(106, 6, 68, 22);
      }
    }

    // 4. MIGHTY BOOT TRITT
    function drawBoot(ctx) {
      ctx.fillStyle = "#c98b66";
      ctx.fillRect(82, 108, 116, 57);
      ctx.fillStyle = "#d42020";
      ctx.fillRect(86, 112, 108, 34);
      ctx.fillStyle = "#f1f3f5";
      ctx.fillRect(80, 92, 120, 24);
      ctx.fillStyle = "#1a1c22";
      ctx.fillRect(92, 42, 96, 54);
      ctx.fillStyle = "#d92626";
      ctx.fillRect(100, 46, 80, 42);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(110, 56, 60, 12);
      ctx.fillStyle = "#0e1014";
      ctx.fillRect(86, 86, 108, 10);
    }

    return {
      pistol: {
        idle: (() => { const c = makeCanvas(W, H); drawPistol(makeCtx(c), false); return c; })(),
        fire: (() => { const c = makeCanvas(W, H); drawPistol(makeCtx(c), true); return c; })()
      },
      shotgun: {
        idle: (() => { const c = makeCanvas(W, H); drawShotgun(makeCtx(c), "idle"); return c; })(),
        fire: (() => { const c = makeCanvas(W, H); drawShotgun(makeCtx(c), "fire"); return c; })(),
        pump: (() => { const c = makeCanvas(W, H); drawShotgun(makeCtx(c), "pump"); return c; })()
      },
      rpg: {
        idle: (() => { const c = makeCanvas(W, H); drawRPG(makeCtx(c), false); return c; })(),
        fire: (() => { const c = makeCanvas(W, H); drawRPG(makeCtx(c), true); return c; })()
      },
      boot: (() => { const c = makeCanvas(W, H); drawBoot(makeCtx(c)); return c; })()
    };
  }

  // ==================== DUKE-GESICHT IM HUD (64x64 — deutlich detaillierter!) ====================
  function buildDukeFaces() {
    const S = 64;
    const faces = {};

    function drawFace(expr) {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);

      ctx.fillStyle = "#171312";
      ctx.fillRect(0, 0, S, S);
      // Dezenter Porträt-Verlauf im Hintergrund
      ctx.fillStyle = "#261e1c";
      ctx.fillRect(4, 4, 56, 56);

      const isDead = expr === "dead";
      const isHurt = expr === "hurt" || expr === "low_hp";
      const isFire = expr === "fire";
      const isGrin = expr === "grin";

      // Hals & Nackenmuskeln
      ctx.fillStyle = isDead ? "#9e7058" : "#c98760";
      ctx.fillRect(20, 44, 24, 20);
      ctx.fillStyle = "#8f5a3e";
      ctx.fillRect(26, 47, 12, 17);
      ctx.fillStyle = isDead ? "#b07e66" : "#e3a27d";
      ctx.fillRect(22, 45, 6, 19);

      // Markantes Duke-Gesicht (Wangenknochen, Kieferpartie, Kinn)
      ctx.fillStyle = isDead ? "#a6775e" : "#e6a680";
      ctx.fillRect(14, 14, 36, 32);
      ctx.fillRect(18, 44, 28, 8);
      // Schattierung links/rechts für 3D-Plastizität
      ctx.fillStyle = isDead ? "#855c48" : "#bf7d58";
      ctx.fillRect(14, 16, 6, 28);
      ctx.fillRect(44, 16, 6, 28);
      ctx.fillRect(18, 46, 28, 4);
      // Wangen-Highlights
      ctx.fillStyle = isDead ? "#b88a72" : "#f7be9b";
      ctx.fillRect(21, 26, 8, 7);
      ctx.fillRect(35, 26, 8, 7);
      // Markantes gespaltenes Duke-Kinn
      ctx.fillStyle = "#9e6244";
      ctx.fillRect(29, 47, 6, 5);
      ctx.fillStyle = "#f7be9b";
      ctx.fillRect(22, 45, 6, 4);
      ctx.fillRect(36, 45, 6, 4);

      // Ikonischer blondierter Duke Flat-Top mit Strähnen
      ctx.fillStyle = isDead ? "#8f7b38" : "#e3b83e";
      ctx.fillRect(12, 5, 40, 12);
      ctx.fillRect(15, 2, 34, 6);
      ctx.fillStyle = isDead ? "#b59f54" : "#ffe275";
      ctx.fillRect(17, 3, 30, 6);
      ctx.fillRect(15, 6, 10, 6);
      ctx.fillRect(39, 6, 10, 6);
      ctx.fillStyle = "#9c7820";
      ctx.fillRect(12, 15, 5, 8);
      ctx.fillRect(47, 15, 5, 8);
      // Haar-Strähnenlinien
      ctx.fillStyle = "#fff4b8";
      [20, 28, 36, 43].forEach(hx => ctx.fillRect(hx, 3, 3, 5));

      let eyeShift = 0;
      if (expr === "left") eyeShift = -4;
      if (expr === "right") eyeShift = 4;

      if (isDead) {
        // Coole schwarze Duke-Sonnenbrille bei K.O.!
        ctx.fillStyle = "#111";
        ctx.fillRect(15, 21, 14, 10);
        ctx.fillRect(35, 21, 14, 10);
        ctx.fillRect(27, 23, 10, 4);
        ctx.fillStyle = "#445060";
        ctx.fillRect(17, 23, 8, 3);
        ctx.fillRect(37, 23, 8, 3);
      } else {
        // Schatten unter Stirn
        ctx.fillStyle = "rgba(80, 35, 15, 0.35)";
        ctx.fillRect(16 + eyeShift, 17, 32, 5);
        // Brauen
        ctx.fillStyle = "#946e1e";
        ctx.fillRect(17 + eyeShift, 17, 12, 3);
        ctx.fillRect(35 + eyeShift, 17, 12, 3);
        // Augenweiß
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(18 + eyeShift, 22, 10, 6);
        ctx.fillRect(36 + eyeShift, 22, 10, 6);
        // Blaue Iris & Pupille + Glanzpunkt
        ctx.fillStyle = "#1b8fe8";
        ctx.fillRect(21 + eyeShift, 22, 5, 6);
        ctx.fillRect(39 + eyeShift, 22, 5, 6);
        ctx.fillStyle = "#051326";
        ctx.fillRect(22 + eyeShift, 23, 3, 4);
        ctx.fillRect(40 + eyeShift, 23, 3, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(22 + eyeShift, 22, 2, 2);
        ctx.fillRect(40 + eyeShift, 22, 2, 2);
      }

      // Nase mit Licht & Schatten
      ctx.fillStyle = "#f7be9b";
      ctx.fillRect(29, 25, 6, 9);
      ctx.fillStyle = "#ad6c4b";
      ctx.fillRect(26, 33, 12, 3);

      // Mund
      if (isGrin) {
        ctx.fillStyle = "#6e1c1c";
        ctx.fillRect(19, 39, 26, 8);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(21, 39, 22, 5);
      } else if (isFire) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(20, 40, 24, 5);
        ctx.fillStyle = "#2b0d0d";
        ctx.fillRect(20, 42, 24, 2);
      } else if (isHurt) {
        ctx.fillStyle = "#3b0d12";
        ctx.fillRect(23, 39, 18, 7);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(25, 39, 14, 3);
      } else if (isDead) {
        ctx.fillStyle = "#3b0d12";
        ctx.fillRect(23, 41, 18, 4);
      } else {
        // Selbstbewusstes Duke-Lächeln
        ctx.fillStyle = "#7a3626";
        ctx.fillRect(21, 40, 22, 5);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(23, 40, 18, 3);
      }

      // Blutdetails bei Schaden / wenig HP
      if (expr === "hurt") {
        ctx.fillStyle = "#cc111f";
        ctx.fillRect(14, 24, 6, 12);
        ctx.fillRect(44, 15, 6, 11);
        ctx.fillStyle = "#ff4d4d";
        ctx.fillRect(15, 26, 3, 6);
        ctx.fillRect(45, 17, 3, 5);
      } else if (expr === "low_hp" || isDead) {
        ctx.fillStyle = "#a80c1a";
        ctx.fillRect(13, 14, 7, 22);
        ctx.fillRect(44, 14, 7, 24);
        ctx.fillRect(23, 43, 8, 9);
        ctx.fillStyle = "#ff2638";
        ctx.fillRect(15, 16, 4, 9);
        ctx.fillRect(46, 18, 4, 10);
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
