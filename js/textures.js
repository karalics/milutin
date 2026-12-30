// Hochwertige prozedurale 90er-Jahre-VGA-Pixel-Art-Texturen (256x256),
// hochaufgelöste, detaillierte Sprites (256x256 mit Kontur, Verläufen & Kurven),
// First-Person-Waffen (420x245) & Milutin-HUD-Porträt (80x64)
window.MilutinTextures = (function () {
  const TEX_SIZE = 256;
  const SPRITE_SIZE = 256;
  const WEAPON_W = 256;
  const WEAPON_H = 256;
  const FACE_W = 80;
  const FACE_H = 64;

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function makeCtx(c) {
    const ctx = c.getContext("2d", { willReadFrequently: true });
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
    const isPow2 = (w & (w - 1)) === 0;
    return {
      canvas,
      width: w,
      height: h,
      data: ctx.getImageData(0, 0, w, h).data,
      emissive: new Uint8Array(w * h),
      size: w,
      mask: w - 1,
      shift: isPow2 ? Math.round(Math.log2(w)) : 0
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

  // ==================== ZEICHEN-HELFER (PIXEL-ART & SCHNELL NOISE) ====================
  function r(ctx, x, y, w, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  }

  function clamp255(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v | 0;
  }

  function shadeHex(hex, delta) {
    const n = parseInt(hex.slice(1), 16);
    const rr = clamp255(((n >> 16) & 255) + delta);
    const gg = clamp255(((n >> 8) & 255) + delta);
    const bb = clamp255((n & 255) + delta);
    return `rgb(${rr},${gg},${bb})`;
  }

  // Extrem schnelles Oberflächen- & Beton-/Asphalt-Korn direkt auf ImageData
  function paintNoiseFast(ctx, w, h, baseR, baseG, baseB, amp, seed, coarseAmp) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    let s = seed >>> 0;
    const cAmp = coarseAmp || 0;
    const cellSz = 8;
    const cw = Math.ceil(w / cellSz);
    const ch = Math.ceil(h / cellSz);
    const coarse = cAmp ? new Int16Array(cw * ch) : null;
    if (coarse) {
      for (let i = 0; i < coarse.length; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        coarse[i] = Math.floor((s / 4294967296 - 0.5) * cAmp);
      }
    }
    for (let y = 0; y < h; y++) {
      const cyOff = coarse ? ((y / cellSz) | 0) * cw : 0;
      let idx = y * w * 4;
      for (let x = 0; x < w; x++, idx += 4) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const fine = (s / 4294967296 - 0.5) * amp;
        const cVal = coarse ? coarse[cyOff + ((x / cellSz) | 0)] : 0;
        const delta = fine + cVal;
        d[idx] = clamp255(d[idx] + (baseR ? (baseR - d[idx]) * 0.15 + delta : delta));
        d[idx + 1] = clamp255(d[idx + 1] + (baseG ? (baseG - d[idx + 1]) * 0.15 + delta : delta));
        d[idx + 2] = clamp255(d[idx + 2] + (baseB ? (baseB - d[idx + 2]) * 0.15 + delta : delta));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // 3D-Bevel-Panel / Rüstungsplatte mit Lichtkante oben/links & Schatten unten/rechts
  function bevel(ctx, x, y, w, h, baseHex, bSz) {
    const b = bSz || 3;
    r(ctx, x, y, w, h, baseHex);
    r(ctx, x, y, w, b, shadeHex(baseHex, 28));
    r(ctx, x, y, b, h, shadeHex(baseHex, 22));
    r(ctx, x, y + h - b, w, b, shadeHex(baseHex, -30));
    r(ctx, x + w - b, y, b, h, shadeHex(baseHex, -24));
  }

  // Horizontale Metall-Zylinder-Schattierung (glänzender Lauf, Rohre, Fass)
  function metalBandsH(ctx, x, y, w, h, cols) {
    const n = cols.length;
    for (let i = 0; i < n; i++) {
      const x0 = x + Math.floor((i * w) / n);
      const x1 = x + Math.floor(((i + 1) * w) / n);
      r(ctx, x0, y, x1 - x0, h, cols[i]);
    }
  }

  function drawNeonTube(ctx, x, y, w, h, coreColor, midColor, glowColor) {
    r(ctx, x - 10, y - 12, w + 20, h + 24, glowColor);
    r(ctx, x - 6, y - 7, w + 12, h + 14, glowColor);
    r(ctx, x - 2, y - 3, w + 4, h + 6, midColor);
    r(ctx, x, y, w, h, midColor);
    r(ctx, x + 4, y + 2, w - 8, Math.max(3, Math.floor(h * 0.34)), coreColor);
    r(ctx, x + 4, y + Math.floor(h * 0.46), w - 8, Math.max(2, Math.floor(h * 0.16)), "#ffffff");
  }

  // Scharfe 5x7/5x8 Bitmap-Pixel-Schrift (A-Z, 0-9, serbische Diakritika Č, Ć, Ž, Š, Đ) ohne Font-Unschärfe
  const PIXEL_FONT = {
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    Č: ["01010", "00100", "01110", "10001", "10000", "10000", "10001", "01110"],
    Ć: ["00010", "00100", "01110", "10001", "10000", "10000", "10001", "01110"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    Đ: ["01110", "01001", "01001", "11111", "01001", "01001", "01110"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    Š: ["01010", "00100", "01111", "10000", "01110", "00001", "00001", "11110"],
    T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    Ž: ["01010", "00100", "11111", "00001", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
  };

  function drawPixelText(ctx, text, cx, cy, scale, col) {
    const upper = String(text || "").toUpperCase();
    const chars = upper.split("");
    const charW = 5 * scale;
    const gap = scale;
    const totalW = chars.length * charW + Math.max(0, chars.length - 1) * gap;
    let maxRows = 7;
    for (let i = 0; i < chars.length; i++) {
      const g = PIXEL_FONT[chars[i]];
      if (g && g.length > maxRows) maxRows = g.length;
    }
    const startX = Math.floor(cx - totalW / 2);
    const startY = Math.floor(cy - (maxRows * scale) / 2);
    ctx.fillStyle = col;
    for (let i = 0; i < chars.length; i++) {
      const glyph = PIXEL_FONT[chars[i]] || PIXEL_FONT[" "];
      const gx0 = startX + i * (charW + gap);
      const yOffset = (maxRows - glyph.length) * scale;
      for (let row = 0; row < glyph.length; row++) {
        const line = glyph[row];
        for (let colIdx = 0; colIdx < 5; colIdx++) {
          if (line[colIdx] === "1") {
            ctx.fillRect(gx0 + colIdx * scale, startY + yOffset + row * scale, scale, scale);
          }
        }
      }
    }
  }

  function getTexLabel(lang, key, fallback) {
    if (window.MilutinI18n && typeof window.MilutinI18n.texLabel === "function") {
      const prevLang = window.MilutinI18n.getLanguage();
      if (prevLang === lang) return window.MilutinI18n.texLabel(key);
    }
    // Fallback-Tabelle für direkten Aufruf mit expliziter Sprache
    const fallbackSr = {
      wall_sec_small: "OBEZ",
      wall_exit: "IZLAZ",
      door_key: "KLJUČ",
      wall_toxic: "OTROV",
      wall_sec_banner: "SIGURNOST",
      wall_alarm_box: "UZBUNA",
      wall_blue_key: "PLAVA KARTA",
      wall_red_key: "CRVENA KARTA",
      wall_pwr: "STRUJA",
      console_ok: "OK",
      console_alarm: "UZBUNA",
      exit_terminal: "IZLAZ",
      toxic_barrel: "OTROV",
      generator_pwr: "STRUJA",
      ammo_shells: "SAČM",
      blue_keycard: "KLJUČ",
      red_keycard: "CRV",
      strike_warn: "NOVA"
    };
    const fallbackEn = {
      wall_sec_small: "SEC",
      wall_exit: "EXIT",
      door_key: "KEY",
      wall_toxic: "TOXIC",
      wall_sec_banner: "SEC",
      wall_alarm_box: "ALARM",
      wall_blue_key: "BLUE KEY",
      wall_red_key: "RED KEY",
      wall_pwr: "PWR",
      console_ok: "OK",
      console_alarm: "ALARM",
      exit_terminal: "EXIT",
      toxic_barrel: "TOXIC",
      generator_pwr: "PWR",
      ammo_shells: "12G",
      blue_keycard: "KEY",
      red_keycard: "RED",
      strike_warn: "NOVA"
    };
    const dict = lang === "sr" ? fallbackSr : fallbackEn;
    return dict[key] !== undefined ? dict[key] : fallback;
  }

  // Scharfe, schnelle separable 2-Pass-Kontur um 256x256-Sprites
  function addSpriteOutline(canvas, thickness) {
    const t = thickness || 2;
    const ctx = makeCtx(canvas);
    const w = canvas.width;
    const h = canvas.height;
    const src = ctx.getImageData(0, 0, w, h);
    const sd = src.data;
    const tmp = new Uint8Array(w * h);
    const out = ctx.createImageData(w, h);
    const od = out.data;

    // Pass 1: Horizontale Alpha-Dilatation
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let run = 0;
      for (let x = 0; x < w; x++) {
        if (sd[((row + x) << 2) + 3] >= 56) run = t + 1;
        if (run > 0) { tmp[row + x] = 1; run--; }
      }
      run = 0;
      for (let x = w - 1; x >= 0; x--) {
        if (sd[((row + x) << 2) + 3] >= 56) run = t + 1;
        if (run > 0) { tmp[row + x] = 1; run--; }
      }
    }
    // Pass 2: Vertikale Alpha-Dilatation + Zusammenführen
    for (let x = 0; x < w; x++) {
      let run = 0;
      for (let y = 0; y < h; y++) {
        const p = y * w + x;
        if (tmp[p] === 1) run = t + 1;
        if (run > 0) { tmp[p] = 2; run--; }
      }
      run = 0;
      for (let y = h - 1; y >= 0; y--) {
        const p = y * w + x;
        if (tmp[p] === 1) run = t + 1;
        if (run > 0) { tmp[p] = 2; run--; }
      }
    }
    for (let p = 0; p < w * h; p++) {
      const idx = p << 2;
      if (sd[idx + 3] >= 40) {
        od[idx] = sd[idx];
        od[idx + 1] = sd[idx + 1];
        od[idx + 2] = sd[idx + 2];
        od[idx + 3] = sd[idx + 3];
      } else if (tmp[p] === 2) {
        od[idx] = 10;
        od[idx + 1] = 8;
        od[idx + 2] = 14;
        od[idx + 3] = 238;
      }
    }
    ctx.putImageData(out, 0, 0);
    return canvas;
  }

  // ==================== HIGH-RES ZEICHENHELFER FÜR 256x256 SPRITES ====================
  function makeLinGrad(ctx, x1, y1, x2, y2, cols) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (Array.isArray(c)) g.addColorStop(c[0], c[1]);
      else g.addColorStop(i / Math.max(1, cols.length - 1), c);
    }
    return g;
  }

  function hGradFill(ctx, x, y, w, h, cols) {
    ctx.fillStyle = makeLinGrad(ctx, x, y, x + w, y, cols);
    ctx.fillRect(x, y, w, h);
  }

  function vGradFill(ctx, x, y, w, h, cols) {
    ctx.fillStyle = makeLinGrad(ctx, x, y, x, y + h, cols);
    ctx.fillRect(x, y, w, h);
  }

  function makeRadGrad(ctx, cx, cy, r0, r1, cols) {
    const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (Array.isArray(c)) g.addColorStop(c[0], c[1]);
      else g.addColorStop(i / Math.max(1, cols.length - 1), c);
    }
    return g;
  }

  function fillPoly(ctx, pts, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  function strokePoly(ctx, pts, stroke, lw) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.stroke();
  }

  function ellipseFill(ctx, cx, cy, rx, ry, rot, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRectPath(ctx, x, y, w, h, rad) {
    const r0 = Math.min(rad, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r0, y);
    ctx.lineTo(x + w - r0, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r0);
    ctx.lineTo(x + w, y + h - r0);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r0, y + h);
    ctx.lineTo(x + r0, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r0);
    ctx.lineTo(x, y + r0);
    ctx.quadraticCurveTo(x, y, x + r0, y);
    ctx.closePath();
  }

  function roundRectFill(ctx, x, y, w, h, rad, fill) {
    roundRectPath(ctx, x, y, w, h, rad);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawWoodGrain(ctx, x, y, w, h, baseHex, darkHex, lightHex, seed) {
    const rnd = seededRand(seed || 42);
    r(ctx, x, y, w, h, baseHex);
    const plankH = Math.max(12, Math.floor(h / 5));
    for (let py = y; py < y + h; py += plankH) {
      const ph = Math.min(plankH, y + h - py);
      // Leichte Helligkeitsvariation pro Diele
      const shade = Math.floor((rnd() - 0.5) * 14);
      r(ctx, x, py, w, ph, shadeHex(baseHex, shade));
      r(ctx, x, py, w, 2, darkHex);
      r(ctx, x, py + 2, w, 2, lightHex);
      // Feine Maserungs-Fasern
      for (let g = 0; g < 4; g++) {
        const gy = py + 4 + Math.floor(rnd() * Math.max(1, ph - 6));
        const gx = x + Math.floor(rnd() * (w * 0.25));
        const gw = Math.floor(w * (0.35 + rnd() * 0.5));
        r(ctx, gx, gy, Math.min(gw, x + w - gx), 1 + (g % 2), g % 2 === 0 ? darkHex : lightHex);
      }
    }
  }

  function drawScanlines(ctx, x, y, w, h, step) {
    const s = step || 4;
    ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
    for (let py = y; py < y + h; py += s) {
      ctx.fillRect(x, py, w, 1.5);
    }
  }

  // ==================== WANDTEXTUREN (256x256 — RAZOR SHARP & LOKALISIERT!) ====================
  function buildWallTextures(lang) {
    const S = TEX_SIZE; // 256
    const H = S >> 1;   // 128
    const walls = {};
    const lbl = (key, fb) => getTexLabel(lang, key, fb);
    const isSr = lang === "sr";

    // 1: Neo-Industrie-Betonplatten + Cyan & Magenta Neon-Leisten + Rohre
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      const rnd = seededRand(101);
      r(ctx, 0, 0, S, S, "#4a4854");
      paintNoiseFast(ctx, S, S, 72, 70, 84, 26, 101, 18);

      for (let py = 0; py < S; py += H) {
        for (let px = 0; px < S; px += H) {
          // Schattenfugen unten/rechts
          r(ctx, px, py + H - 7, H, 7, "#1e1c24");
          r(ctx, px + H - 7, py, 7, H, "#1e1c24");
          // 3D-Kanten-Highlights oben/links
          r(ctx, px + 4, py + 4, H - 12, 5, "#767386");
          r(ctx, px + 4, py + 4, 5, H - 12, "#6b687c");
          // Innere Betonprägung
          r(ctx, px + 12, py + 12, H - 24, 2, "rgba(130,126,146,0.22)");
          // Rost- & Wasserlaufspuren
          for (let s = 0; s < 6; s++) {
            const sx = px + 12 + Math.floor(rnd() * (H - 24));
            const len = 18 + Math.floor(rnd() * 46);
            r(ctx, sx, py + 8, 4 + Math.floor(rnd() * 3), len, "rgba(26, 20, 24, 0.26)");
            r(ctx, sx + 1, py + 8, 2, len, "rgba(110, 78, 54, 0.16)");
          }
          // Dezente feine Haarrisse
          for (let cr = 0; cr < 2; cr++) {
            let cx = px + 18 + Math.floor(rnd() * 90);
            let cy = py + 18 + Math.floor(rnd() * 90);
            for (let k = 0; k < 10; k++) {
              r(ctx, cx, cy, 3, 2, "rgba(22, 20, 26, 0.32)");
              cx += rnd() > 0.4 ? 3 : -2;
              cy += 2;
            }
          }
        }
      }
      // Stahl-Eckbeschläge & Nieten mit Schraubenschlitz
      [[16, 16], [232, 16], [16, 232], [232, 232], [16, 108], [232, 108], [16, 148], [232, 148]].forEach(([x, y]) => {
        bevel(ctx, x - 7, y - 7, 14, 14, "#262430", 2);
        r(ctx, x - 3, y - 3, 6, 6, "#9a96ad");
        r(ctx, x - 2, y, 4, 2, "#1b1922");
      });
      // Horizontale Industrie-Metallschiene in der Mitte
      bevel(ctx, 0, 132, S, 64, "#1a1924", 3);
      r(ctx, 0, 134, S, 5, "#3b3a50");
      r(ctx, 0, 190, S, 5, "#0c0b12");
      r(ctx, 0, 159, S, 6, "#111018");
      // Neon-Leuchtröhren (Cyan oben, Magenta unten)
      drawNeonTube(ctx, 12, 140, 232, 11, "#e0ffff", "#00e5ff", "rgba(0, 200, 255, 0.28)");
      drawNeonTube(ctx, 12, 174, 232, 11, "#ffe0f2", "#ff2e93", "rgba(255, 46, 147, 0.28)");
      // Halteklammern & Schrauben
      [28, 124, 218].forEach((kx) => {
        bevel(ctx, kx - 3, 134, 12, 19, "#22212e", 2);
        bevel(ctx, kx - 3, 171, 12, 19, "#22212e", 2);
      });

      const buf = toPixelBuffer(c);
      markEmissive(buf, 16, 140, 224, 12);
      markEmissive(buf, 16, 174, 224, 12);
      walls[1] = buf;
    }

    // 2: Alien- / Bio-Tech-Wand (Panzerplatten + grüne Energiekern-Röhren)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      const rnd = seededRand(202);
      r(ctx, 0, 0, S, S, "#1a2420");

      for (let y = 0; y < S; y += 32) {
        for (let x = 0; x < S; x += 64) {
          const v = 24 + Math.floor(rnd() * 18);
          const base = `rgb(${v},${v + 14},${v + 9})`;
          bevel(ctx, x + 4, y + 4, 56, 26, base, 3);
          r(ctx, x + 10, y + 10, 14, 3, "rgba(85,130,106,0.22)");
        }
      }
      // Lüftungsgitter links und rechts
      [12, 200].forEach((vx) => {
        r(ctx, vx - 4, 20, 52, 216, "#0a100d");
        for (let y = 26; y < 230; y += 18) {
          r(ctx, vx, y, 44, 9, "#121b16");
          r(ctx, vx, y + 9, 44, 4, "#3d5c4f");
          r(ctx, vx + 4, y + 1, 36, 2, "#263c33");
        }
      });
      // Zentraler Energiekern-Schacht
      bevel(ctx, 84, 0, 88, S, "#263b32", 4);
      r(ctx, 98, 12, 60, 232, "#0d1712");
      r(ctx, 108, 18, 40, 220, "#12241b");
      // Leuchtende Plasma-Adern mit Glow
      r(ctx, 100, 20, 56, 216, "rgba(36, 255, 108, 0.22)");
      r(ctx, 114, 22, 28, 212, "#24d65c");
      r(ctx, 120, 26, 16, 204, "#6eff9e");
      for (let py = 34; py < 220; py += 52) {
        r(ctx, 122, py, 12, 34, "#ccffdd");
        r(ctx, 124, py + 4, 6, 24, "#ffffff");
      }
      // Metallische Querstreben mit Warnmarkierungen
      [64, 168].forEach((by) => {
        bevel(ctx, 84, by, 88, 16, "#364f44", 3);
        r(ctx, 90, by + 4, 76, 3, "#74998a");
        r(ctx, 118, by + 3, 20, 10, "#1d2823");
        r(ctx, 122, by + 5, 12, 6, "#38ff78");
      });

      const buf = toPixelBuffer(c);
      markEmissive(buf, 112, 22, 32, 212);
      walls[2] = buf;
    }

    // 3: Hazard-Säule / Warnbeton (Detaillierte gelb-schwarze Warnstreifen)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      const rnd = seededRand(303);
      r(ctx, 0, 0, S, S, "#5c564d");
      paintNoiseFast(ctx, S, S, 88, 83, 74, 30, 303, 18);

      // Massiver Stahlrahmen mit Ecknieten
      bevel(ctx, 0, 0, S, 22, "#26231f", 4);
      bevel(ctx, 0, S - 22, S, 22, "#26231f", 4);
      bevel(ctx, 0, 0, 22, S, "#26231f", 4);
      bevel(ctx, S - 22, 0, 22, S, "#26231f", 4);
      r(ctx, 22, 22, S - 44, 6, "#847c70");
      r(ctx, 22, 22, 6, S - 44, "#7c7569");

      // Diagonal-Warnstreifen oben & unten mit Kratzern
      [32, 180].forEach((band) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(22, band, S - 44, 44);
        ctx.clip();
        r(ctx, 0, band, S, 44, "#eab000");
        ctx.fillStyle = "#171410";
        for (let x = -60; x < S + 60; x += 38) {
          ctx.beginPath();
          ctx.moveTo(x, band);
          ctx.lineTo(x + 18, band);
          ctx.lineTo(x - 12, band + 44);
          ctx.lineTo(x - 30, band + 44);
          ctx.fill();
        }
        r(ctx, 22, band, S - 44, 4, "rgba(255,232,130,0.4)");
        r(ctx, 22, band + 40, S - 44, 4, "rgba(0,0,0,0.45)");
        for (let s = 0; s < 55; s++) {
          r(ctx, Math.floor(rnd() * S), band + Math.floor(rnd() * 42), 6, 3, "rgba(36, 32, 26, 0.32)");
        }
        ctx.restore();
      });

      // Mittlere Industrie-Warnplatte mit leuchtender roter Statusleuchte
      bevel(ctx, 34, 92, 188, 72, "#35322c", 4);
      bevel(ctx, 44, 102, 168, 52, "#5e5850", 3);
      bevel(ctx, 54, 110, 148, 36, "#262320", 3);
      // Rotes Warnlicht mit Glow & Glanzkuppel
      r(ctx, 94, 106, 68, 44, "rgba(255, 55, 20, 0.36)");
      r(ctx, 104, 114, 48, 28, "#cc1d0e");
      r(ctx, 108, 116, 40, 22, "#ff3b1f");
      r(ctx, 112, 118, 18, 9, "#ffaa90");
      r(ctx, 115, 119, 8, 4, "#ffffff");

      const buf = toPixelBuffer(c);
      markEmissive(buf, 104, 114, 48, 28);
      walls[3] = buf;
    }

    // 4: Security-Alarm-Wand (gebürsteter Stahl, roter Lichtkegel & Alarmleuchte)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#272331");
      for (let y = 0; y < S; y += 64) {
        r(ctx, 0, y, S, 6, "#13101a");
        r(ctx, 0, y + 6, S, 5, "#4a435a");
        [16, 128, 240].forEach((rx) => {
          r(ctx, rx - 3, y + 16, 6, 6, "#706884");
          r(ctx, rx - 2, y + 17, 4, 4, "#2b2636");
        });
      }
      paintNoiseFast(ctx, S, S, 42, 38, 54, 20, 404, 10);

      // Warnband & Leuchtlaser
      r(ctx, 0, 94, S, 48, "#560b14");
      r(ctx, 0, 104, S, 16, "#ff1f38");
      r(ctx, 0, 106, S, 6, "#ff9aa8");
      [16, 190].forEach((lx) => r(ctx, lx, 108, 50, 3, "#ffe8ec"));
      for (let x = 20; x < S - 16; x += 32) {
        r(ctx, x, 126, 12, 12, "#140408");
        r(ctx, x + 2, 128, 8, 3, "#4a0b16");
      }

      // Große rote Alarmleuchte oben mit Lichtschein nach unten
      r(ctx, 54, 110, 148, 114, "rgba(255, 28, 48, 0.28)");
      bevel(ctx, 78, 152, 100, 62, "#1b1624", 4);
      bevel(ctx, 86, 160, 84, 46, "#3a3148", 3);
      r(ctx, 98, 168, 60, 28, "#ff1b35");
      r(ctx, 104, 170, 22, 10, "#ffb0bc");
      r(ctx, 108, 172, 10, 4, "#ffffff");
      drawPixelText(ctx, lbl("wall_sec_small", "SEC"), 128, 130, isSr ? 1.9 : 2.2, "#ffccd4");

      const buf = toPixelBuffer(c);
      markEmissive(buf, 0, 104, S, 16);
      markEmissive(buf, 96, 166, 64, 32);
      walls[4] = buf;
    }

    // 5: EXIT-Wand (scharfe leuchtende grüne EXIT/IZLAZ-Tür-Wand)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#343c42");
      paintNoiseFast(ctx, S, S, 52, 60, 66, 22, 505, 12);
      // Türrahmen mit Nieten
      bevel(ctx, 0, 0, S, 16, "#161b1f", 3);
      bevel(ctx, 0, S - 16, S, 16, "#161b1f", 3);
      bevel(ctx, 0, 0, 16, S, "#161b1f", 3);
      bevel(ctx, S - 16, 0, 16, S, "#161b1f", 3);
      // Grüner Neon-Glow um das EXIT/IZLAZ-Schild
      r(ctx, 18, 42, 220, 116, "rgba(40, 255, 120, 0.22)");
      r(ctx, 24, 48, 208, 104, "rgba(40, 255, 120, 0.22)");
      // Schild
      bevel(ctx, 30, 54, 196, 92, "#08311b", 4);
      ctx.strokeStyle = "#38ff80";
      ctx.lineWidth = 6;
      ctx.strokeRect(34, 58, 188, 84);
      r(ctx, 42, 66, 172, 68, "#0b4223");
      drawPixelText(ctx, lbl("wall_exit", "EXIT"), 128, 99, isSr ? 4.8 : 6, "#dcffea");
      // Grüner Richtungspfeil unten
      r(ctx, 94, 182, 68, 32, "#26e666");
      r(ctx, 98, 184, 60, 8, "#b8ffd0");
      r(ctx, 110, 190, 36, 20, "#55ff94");

      const buf = toPixelBuffer(c);
      markEmissive(buf, 30, 54, 196, 92);
      markEmissive(buf, 94, 182, 68, 32);
      walls[5] = buf;
    }

    // 6: Neo-Ziegelmauer (Milutin-3D-Stil mit leuchtender Magenta-Neonröhre!)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      const rnd = seededRand(606);
      r(ctx, 0, 0, S, S, "#18111c");

      for (let y = 0; y < S; y += 32) {
        const offset = ((y / 32) % 2 === 0) ? 0 : 32;
        for (let x = -64; x < S; x += 64) {
          const bx = x + offset;
          const br = 62 + Math.floor(rnd() * 30);
          const bg = Math.floor(br * 0.54);
          const bb = Math.floor(br * 0.74);
          r(ctx, bx + 3, y + 3, 58, 26, `rgb(${br},${bg},${bb})`);
          r(ctx, bx + 3, y + 3, 58, 4, `rgb(${br + 24},${bg + 14},${bb + 20})`);
          r(ctx, bx + 3, y + 25, 58, 4, `rgb(${Math.max(0, br - 24)},${Math.max(0, bg - 15)},${Math.max(0, bb - 18)})`);
          for (let k = 0; k < 4; k++) {
            r(ctx, bx + 6 + Math.floor(rnd() * 50), y + 6 + Math.floor(rnd() * 18), 5, 2, "rgba(0,0,0,0.2)");
          }
        }
      }
      // Metall-Wasserleitung oben
      r(ctx, 0, 16, S, 26, "#1c1a24");
      metalBandsH(ctx, 0, 22, S, 14, ["#252330", "#444259", "#6b6882", "#444259", "#252330"]);
      [52, 184].forEach((px) => bevel(ctx, px, 14, 20, 30, "#363347", 3));

      // Neon-Röhre in Halterung + kräftiger Magenta-Glow auf den Ziegeln
      r(ctx, 0, 104, S, 48, "#140814");
      drawNeonTube(ctx, 8, 117, 240, 18, "#ffe6f4", "#ff1e8e", "rgba(255, 30, 142, 0.36)");
      [28, 124, 218].forEach((kx) => bevel(ctx, kx - 2, 108, 12, 40, "#1d1b26", 2));

      const buf = toPixelBuffer(c);
      markEmissive(buf, 10, 116, 236, 20);
      walls[6] = buf;
    }

    // 7: Geheimwand (Wartungspaneel mit verräterischem Rahmen & grüner Diode)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#3f3d48");
      paintNoiseFast(ctx, S, S, 66, 64, 76, 22, 707, 12);
      bevel(ctx, 12, 12, 232, 232, "#25232d", 4);
      bevel(ctx, 22, 22, 212, 212, "#4f4c5c", 4);
      bevel(ctx, 34, 34, 188, 188, "#3b3846", 4);
      // Schrauben in allen 4 Ecken
      [[42, 42], [210, 42], [42, 210], [210, 210]].forEach(([x, y]) => {
        bevel(ctx, x, y, 12, 12, "#7c7890", 2);
        r(ctx, x + 3, y + 5, 6, 2, "#1c1a24");
      });
      // Lüftungsschlitze
      for (let y = 114; y < 166; y += 12) {
        r(ctx, 66, y, 124, 6, "#181620");
        r(ctx, 66, y + 6, 124, 2, "#68647a");
      }
      // Dezentes verräterisches grünes Lämpchen oben
      r(ctx, 102, 40, 52, 30, "rgba(40, 255, 100, 0.32)");
      r(ctx, 112, 46, 32, 16, "#26e058");
      r(ctx, 118, 49, 12, 6, "#ccffdd");

      const buf = toPixelBuffer(c);
      markEmissive(buf, 112, 46, 32, 16);
      walls[7] = buf;
    }

    // Tür normal (Stahlschiebetür mit Warnstreifen & Hydraulikschienen)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#363d4a");
      // Robuster Rahmen oben & unten
      bevel(ctx, 0, 0, S, 28, "#191c24", 4);
      bevel(ctx, 0, S - 28, S, 28, "#191c24", 4);
      // Seitliche Hydraulikschienen
      bevel(ctx, 0, 28, 16, S - 56, "#252a34", 3);
      bevel(ctx, S - 16, 28, 16, S - 56, "#252a34", 3);
      // 4 tief geprägte Türflügel-Paneele
      [[24, 36, 90, 62], [142, 36, 90, 62], [24, 158, 90, 62], [142, 158, 90, 62]].forEach(([x, y, w, h]) => {
        bevel(ctx, x, y, w, h, "#4f586a", 4);
        bevel(ctx, x + 10, y + 10, w - 20, h - 20, "#3b4352", 3);
      });
      // Mittelspalt & Verriegelung
      r(ctx, 122, 28, 12, S - 56, "#0d1016");
      // Warnbalken in der Mitte
      ctx.save();
      ctx.beginPath();
      ctx.rect(18, 106, S - 36, 44);
      ctx.clip();
      r(ctx, 0, 106, S, 44, "#eb9500");
      r(ctx, 0, 106, S, 4, "#ffd066");
      r(ctx, 0, 146, S, 4, "#8a5200");
      r(ctx, 18, 112, S - 36, 32, "rgba(255,170,20,0.22)");
      r(ctx, 124, 106, 8, 44, "#0c0e12");
      ctx.restore();

      const buf = toPixelBuffer(c);
      markEmissive(buf, 24, 110, 104, 36);
      markEmissive(buf, 132, 110, 100, 36);
      walls.door_normal = buf;
    }

    // Tür blau (Blue Keycard Access Door — leuchtendes Cyan-Schloss & Kartenleser)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#162e4f");
      bevel(ctx, 0, 0, S, 24, "#091424", 4);
      bevel(ctx, 0, S - 24, S, 24, "#091424", 4);
      r(ctx, 122, 24, 12, S - 48, "#07111e");
      // Paneele + leuchtende vertikale Seitenleisten
      bevel(ctx, 18, 32, 94, 192, "#224574", 4);
      bevel(ctx, 144, 32, 94, 192, "#224574", 4);
      r(ctx, 8, 32, 8, 192, "#00b8ff");
      r(ctx, 240, 32, 8, 192, "#00b8ff");
      // Leuchtendes Cyan-Band mit Glow
      drawNeonTube(ctx, 12, 88, 232, 76, "#d4f6ff", "#00a8ff", "rgba(0, 168, 255, 0.38)");
      // Schloss-Symbol in der Mitte
      bevel(ctx, 86, 102, 84, 48, "#071a2e", 3);
      ctx.strokeStyle = "#99eeff";
      ctx.lineWidth = 3;
      ctx.strokeRect(88, 104, 80, 44);
      r(ctx, 114, 120, 28, 22, "#ffffff");
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(128, 116, 10, Math.PI, 0);
      ctx.stroke();
      r(ctx, 126, 126, 4, 10, "#0077cc");
      // Kartenleser-Symbol links unten
      bevel(ctx, 30, 180, 72, 42, "#0a1d33", 3);
      r(ctx, 40, 188, 52, 12, "#00e5ff");
      r(ctx, 46, 206, 26, 8, "#ffffff");
      drawPixelText(ctx, lbl("door_key", "KEY"), 186, 200, isSr ? 1.5 : 2, "#7ee8ff");

      const buf = toPixelBuffer(c);
      markEmissive(buf, 12, 88, 232, 76);
      markEmissive(buf, 40, 188, 52, 12);
      walls.door_blue = buf;
    }

      // Tür rot (Red Keycard Access Door — feuerrotes Schloss, Warnband & Kartenleser für E1L2!)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#3b1218");
        bevel(ctx, 0, 0, S, 24, "#1c070b", 4);
        bevel(ctx, 0, S - 24, S, 24, "#1c070b", 4);
        r(ctx, 122, 24, 12, S - 48, "#140508");
        bevel(ctx, 18, 32, 94, 192, "#6e1c24", 4);
        bevel(ctx, 144, 32, 94, 192, "#6e1c24", 4);
        r(ctx, 8, 32, 8, 192, "#ff2a44");
        r(ctx, 240, 32, 8, 192, "#ff2a44");
        drawNeonTube(ctx, 12, 88, 232, 76, "#ffe0e6", "#ff1e3c", "rgba(255, 30, 60, 0.4)");
        bevel(ctx, 86, 102, 84, 48, "#24070c", 3);
        ctx.strokeStyle = "#ffa8b4";
        ctx.lineWidth = 3;
        ctx.strokeRect(88, 104, 80, 44);
        r(ctx, 114, 120, 28, 22, "#ffffff");
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(128, 116, 10, Math.PI, 0);
        ctx.stroke();
        r(ctx, 126, 126, 4, 10, "#cc0022");
        bevel(ctx, 30, 180, 72, 42, "#24070c", 3);
        r(ctx, 40, 188, 52, 12, "#ff3344");
        r(ctx, 46, 206, 26, 8, "#ffffff");
        drawPixelText(ctx, lbl("door_key", "KEY"), 186, 200, isSr ? 1.5 : 2, "#ff99a8");
        const buf = toPixelBuffer(c);
        markEmissive(buf, 12, 88, 232, 76);
        markEmissive(buf, 40, 188, 52, 12);
        walls.door_red = buf;
      }

      walls.door_secret = walls[7];

      // 11: BIOHAZARD / TOXIC DEPOT Warnwand (Stahlrahmen + gelb-schwarze Warnstreifen + leuchtendes Biohazard-Schild)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#252a2c");
        paintNoiseFast(ctx, S, S, 44, 48, 52, 22, 1101, 14);
        bevel(ctx, 0, 0, S, 18, "#14181a", 3);
        bevel(ctx, 0, S - 18, S, 18, "#14181a", 3);
        bevel(ctx, 0, 0, 18, S, "#14181a", 3);
        bevel(ctx, S - 18, 0, 18, S, "#14181a", 3);
        // Warnstreifen oben & unten
        [22, 196].forEach((band) => {
          ctx.save();
          ctx.beginPath(); ctx.rect(18, band, S - 36, 34); ctx.clip();
          r(ctx, 0, band, S, 34, "#e6b000");
          ctx.fillStyle = "#161616";
          for (let x = -40; x < S + 40; x += 34) {
            ctx.beginPath();
            ctx.moveTo(x, band); ctx.lineTo(x + 16, band);
            ctx.lineTo(x - 10, band + 34); ctx.lineTo(x - 26, band + 34);
            ctx.fill();
          }
          ctx.restore();
        });
        // Zentrales Toxic-Warnschild mit leuchtend grünem Biohazard-Kranz
        bevel(ctx, 28, 66, 200, 120, "#121a15", 4);
        ctx.strokeStyle = "#38ff78";
        ctx.lineWidth = 4;
        ctx.strokeRect(32, 70, 192, 112);
        r(ctx, 42, 80, 172, 92, "#091c10");
        // Biohazard-Ringe
        ellipseFill(ctx, 128, 110, 34, 34, 0, "rgba(56,255,120,0.28)");
        ctx.strokeStyle = "#44ff88";
        ctx.lineWidth = 6;
        [0, 1, 2].forEach((k) => {
          const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(128 + Math.cos(a) * 16, 110 + Math.sin(a) * 16, 14, 0, Math.PI * 2);
          ctx.stroke();
        });
        ellipseFill(ctx, 128, 110, 8, 8, 0, "#ccffdd");
        drawPixelText(ctx, lbl("wall_toxic", "TOXIC"), 128, 158, 3, "#6effa6");
        const buf = toPixelBuffer(c);
        markEmissive(buf, 32, 70, 192, 112);
        walls[11] = buf;
      }

      // 12: SECURITY / RESTRICTED Bereichswand (dunkles Stahlblau + rotes SEC-Banner & Alarm-LED)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#1b2230");
        paintNoiseFast(ctx, S, S, 32, 42, 62, 18, 1201, 12);
        for (let y = 0; y < S; y += 64) {
          r(ctx, 0, y, S, 5, "#0b0e14");
          r(ctx, 0, y + 5, S, 4, "#3b4c6e");
        }
        // Großes Sicherheitsschild
        bevel(ctx, 22, 34, 212, 186, "#101724", 4);
        ctx.strokeStyle = "#ff3344";
        ctx.lineWidth = 4;
        ctx.strokeRect(26, 38, 204, 178);
        // Leuchtendes rotes SEC/SIGURNOST-Banner
        drawNeonTube(ctx, 34, 52, 188, 36, "#ffe0e4", "#b81222", "rgba(255,35,55,0.32)");
        r(ctx, 38, 55, 180, 30, "#9e0d1b");
        ctx.strokeStyle = "#ff6b78";
        ctx.lineWidth = 2;
        ctx.strokeRect(39, 56, 178, 28);
        drawPixelText(ctx, lbl("wall_sec_banner", "SEC"), 128, 70, isSr ? 2.2 : 3.4, "#ffffff");
        // Verriegelungs-Warnsymbol & Statusbalken
        r(ctx, 46, 108, 164, 62, "#1c121a");
        ctx.strokeStyle = "#ff5566";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(46, 108, 164, 62);
        drawPixelText(ctx, lbl("wall_alarm_box", "ALARM"), 128, 139, isSr ? 2.4 : 2.8, "#ff99a6");
        // Rote & gelbe Warn-LEDs
        [70, 106, 142, 178].forEach((lx, idx) => {
          ellipseFill(ctx, lx, 186, 8, 8, 0, idx % 2 === 0 ? "#ff2a3c" : "#ffb000");
          ellipseFill(ctx, lx - 2, 184, 3, 3, 0, "#ffffff");
        });
        const buf = toPixelBuffer(c);
        markEmissive(buf, 32, 48, 192, 44);
        markEmissive(buf, 48, 110, 160, 58);
        walls[12] = buf;
      }

      // 13: BLUE KEYCARD Zugangsschild-Wand
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#12243a");
        paintNoiseFast(ctx, S, S, 24, 44, 68, 18, 1301, 12);
        bevel(ctx, 16, 16, 224, 224, "#0a1626", 4);
        bevel(ctx, 26, 26, 204, 204, "#183354", 4);
        // Leuchtender blauer Rahmen
        ctx.strokeStyle = "#00d8ff";
        ctx.lineWidth = 6;
        ctx.strokeRect(34, 34, 188, 188);
        // Große leuchtende Keycard-Grafik
        r(ctx, 66, 58, 124, 74, "rgba(0,216,255,0.25)");
        roundRectFill(ctx, 74, 66, 108, 60, 6, makeLinGrad(ctx, 74, 66, 182, 126, ["#00d8ff", "#0062b8", "#002b5c"]));
        r(ctx, 82, 74, 92, 14, "#ccfaff");
        roundRectFill(ctx, 86, 96, 40, 22, 3, "#ffe680");
        r(ctx, 136, 96, 36, 22, "#003570");
        // Scharfe Pixel-Schrift BLUE KEY / PLAVA KARTA
        drawPixelText(ctx, lbl("wall_blue_key", "BLUE KEY"), 128, 168, isSr ? 1.9 : 2.6, "#99f5ff");
        drawNeonTube(ctx, 48, 198, 160, 12, "#e0ffff", "#00c8ff", "rgba(0,200,255,0.3)");
        const buf = toPixelBuffer(c);
        markEmissive(buf, 34, 34, 188, 188);
        walls[13] = buf;
      }

      // 14: INDUSTRIE-ROHR- & LÜFTUNGSWAND (Dampfrohre, Flansche & Ventilatorgitter)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#2e323a");
        paintNoiseFast(ctx, S, S, 50, 54, 62, 22, 1401, 14);
        // Lüftergitter unten
        bevel(ctx, 28, 146, 200, 86, "#141820", 4);
        for (let y = 154; y < 226; y += 12) {
          r(ctx, 36, y, 184, 6, "#090b10");
          r(ctx, 36, y + 6, 184, 2, "#4f586b");
        }
        // Zwei dicke horizontale Metallrohre mit zylindrischem Glanzverlauf
        [38, 94].forEach((py, idx) => {
          const cols = idx === 0
            ? ["#3d2b1c", "#9e6e44", "#e6b88a", "#8c5e38", "#2e1f14"]
            : ["#1f2c38", "#526b82", "#a8c2db", "#485e73", "#141e26"];
          hGradFill(ctx, 0, py, S, 32, cols);
          r(ctx, 0, py + 2, S, 3, "rgba(255,255,255,0.35)");
          r(ctx, 0, py + 29, S, 3, "#0b0d12");
          // Rohr-Flansche mit Schrauben
          [54, 202].forEach((fx) => bevel(ctx, fx, py - 5, 18, 42, "#3b4250", 3));
        });
        // Vertikaler Druckmesser / Anzeigefeld dazwischen
        bevel(ctx, 104, 62, 48, 30, "#121822", 3);
        r(ctx, 112, 70, 32, 14, "#00e5a8");
        r(ctx, 116, 73, 14, 5, "#ccfff0");
        const buf = toPixelBuffer(c);
        markEmissive(buf, 112, 70, 32, 14);
        walls[14] = buf;
      }

      // 15: REACTOR CORE Wand (massives Tech-Panel mit leuchtendem vertikalem Energiekern)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#141d1b");
        paintNoiseFast(ctx, S, S, 24, 36, 34, 16, 1501, 10);
        // Schwere seitliche Panzerstreben
        bevel(ctx, 0, 0, 44, S, "#263632", 4);
        bevel(ctx, S - 44, 0, 44, S, "#263632", 4);
        // Warnstreifen am Sockel & Kopf
        r(ctx, 44, 0, 168, 26, "#e6b000");
        r(ctx, 44, S - 26, 168, 26, "#e6b000");
        for (let x = 44; x < 212; x += 26) {
          r(ctx, x, 0, 12, 26, "#141414");
          r(ctx, x, S - 26, 12, 26, "#141414");
        }
        // Zentraler Reaktor-Schacht mit leuchtendem Plasma-Kern
        bevel(ctx, 54, 34, 148, 188, "#091210", 4);
        r(ctx, 70, 44, 116, 168, "rgba(30,255,130,0.24)");
        hGradFill(ctx, 86, 44, 84, 168, ["#0d4028", "#22c966", "#b8ffdc", "#ffffff", "#38ff88", "#0d4028"]);
        // Magnetische Halteklammern
        [76, 128, 180].forEach((cy) => {
          bevel(ctx, 52, cy, 152, 18, "#2b3d38", 3);
          r(ctx, 62, cy + 4, 132, 3, "#749e90");
        });
        const buf = toPixelBuffer(c);
        markEmissive(buf, 84, 44, 88, 168);
        walls[15] = buf;
      }

      // 17: ALIEN-HIVE / BIO-ORGANISCHE WAND (violett-schwarze Panzerplatten mit pulsierend leuchtenden Cyan-Violett-Adern!)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        const rnd = seededRand(1701);
        r(ctx, 0, 0, S, S, "#1a1126");
        // Organisch gewölbte Bio-Wabenplatten
        for (let y = 0; y < S; y += 64) {
          for (let x = 0; x < S; x += 64) {
            const v = 26 + Math.floor(rnd() * 16);
            roundRectFill(ctx, x + 4, y + 4, 56, 56, 14, makeLinGrad(ctx, x + 4, y + 4, x + 60, y + 60, [
              `rgb(${v + 20},${v - 6},${v + 34})`,
              `rgb(${v - 8},${v - 12},${v + 8})`
            ]));
            ctx.strokeStyle = "#0d0714";
            ctx.lineWidth = 3;
            ctx.stroke();
            // Leuchtende Sporen-Poren in der Plattenmitte
            ellipseFill(ctx, x + 32, y + 32, 10, 10, 0, makeRadGrad(ctx, x + 32, y + 32, 2, 10, ["#e0a8ff", "#9922ff", "rgba(120,0,220,0)"]));
          }
        }
        // Pulsierende diagonale Bio-Energie-Adern über die Wand
        ctx.strokeStyle = "rgba(160, 60, 255, 0.55)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, 64); ctx.lineTo(128, 48); ctx.lineTo(256, 76);
        ctx.moveTo(0, 184); ctx.lineTo(140, 206); ctx.lineTo(256, 172);
        ctx.stroke();
        ctx.strokeStyle = "#00e5ff";
        ctx.lineWidth = 4;
        ctx.stroke();
        const buf = toPixelBuffer(c);
        markEmissive(buf, 0, 40, S, 44);
        markEmissive(buf, 0, 164, S, 48);
        walls[17] = buf;
      }

      // 18: TURBINEN- & HOCHSPANNUNGSWAND (HV Power Core für E1L2 Turbinenhalle)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#1d2430");
        paintNoiseFast(ctx, S, S, 34, 42, 58, 18, 1801, 12);
        // Schwere Stahlrahmen & Panzerrippen
        bevel(ctx, 0, 0, S, 22, "#10151f", 3);
        bevel(ctx, 0, S - 22, S, 22, "#10151f", 3);
        bevel(ctx, 0, 0, 22, S, "#10151f", 3);
        bevel(ctx, S - 22, 0, 22, S, "#10151f", 3);
        // Gelb-schwarze Hochspannungs-Leitungen links & rechts
        [28, 198].forEach((px) => {
          hGradFill(ctx, px, 22, 30, 212, ["#453300", "#ffb000", "#ffe680", "#cc8800", "#362600"]);
          for (let y = 22; y < 234; y += 28) {
            r(ctx, px, y, 30, 10, "#141414");
          }
        });
        // Zentrales Hochspannungs-Warnschild mit Blitzsymbol & HV-Schrift
        bevel(ctx, 70, 48, 116, 160, "#121822", 4);
        ctx.strokeStyle = "#ffb000";
        ctx.lineWidth = 4;
        ctx.strokeRect(76, 54, 104, 148);
        r(ctx, 84, 64, 88, 86, "#261f0a");
        // Blitzsymbol
        fillPoly(ctx, [[132, 72], [106, 110], [124, 110], [116, 142], [150, 100], [132, 100], [140, 72]], "#ffdd33");
        drawPixelText(ctx, lbl("wall_pwr", "PWR"), 128, 174, isSr ? 2.1 : 3, "#ffdd33");
        const buf = toPixelBuffer(c);
        markEmissive(buf, 82, 62, 92, 92);
        walls[18] = buf;
      }

      // 19: RED KEYCARD Zugangsschild-Wand (neben der Roten Tür in E1L2!)
      {
        const c = makeCanvas(S, S);
        const ctx = makeCtx(c);
        r(ctx, 0, 0, S, S, "#2b1218");
        paintNoiseFast(ctx, S, S, 52, 22, 30, 16, 1901, 12);
        bevel(ctx, 16, 16, 224, 224, "#19090e", 4);
        bevel(ctx, 26, 26, 204, 204, "#471620", 4);
        ctx.strokeStyle = "#ff2a44";
        ctx.lineWidth = 6;
        ctx.strokeRect(34, 34, 188, 188);
        r(ctx, 66, 58, 124, 74, "rgba(255,42,68,0.28)");
        roundRectFill(ctx, 74, 66, 108, 60, 6, makeLinGrad(ctx, 74, 66, 182, 126, ["#ff4d5e", "#b81428", "#4d050d"]));
        r(ctx, 82, 74, 92, 14, "#ffd0d6");
        roundRectFill(ctx, 86, 96, 40, 22, 3, "#ffe680");
        r(ctx, 136, 96, 36, 22, "#4d050d");
        drawPixelText(ctx, lbl("wall_red_key", "RED KEY"), 128, 168, isSr ? 1.75 : 2.4, "#ff99a6");
        drawNeonTube(ctx, 48, 198, 160, 12, "#ffe0e6", "#ff2240", "rgba(255,34,64,0.35)");
        const buf = toPixelBuffer(c);
        markEmissive(buf, 34, 34, 188, 188);
        walls[19] = buf;
      }

      return walls;
  }

  // ==================== BODEN & DECKE (256x256 — RAZOR SHARP!) ====================
  function buildFloorCeilTextures() {
    const S = TEX_SIZE; // 256
    const floors = {};

    // Boden 0: Detaillierte Industrie-Fliesen mit Fugen, Highlights & Abflussrost
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      const rnd = seededRand(901);
      r(ctx, 0, 0, S, S, "#1f1e25");

      for (let y = 0; y < S; y += 128) {
        for (let x = 0; x < S; x += 128) {
          const v = 52 + Math.floor(rnd() * 14);
          r(ctx, x + 4, y + 4, 120, 120, `rgb(${v},${v - 2},${v + 4})`);
          r(ctx, x + 4, y + 4, 120, 5, `rgb(${v + 24},${v + 20},${v + 28})`);
          r(ctx, x + 4, y + 4, 5, 120, `rgb(${v + 20},${v + 16},${v + 24})`);
          r(ctx, x + 4, y + 119, 120, 5, `rgb(${v - 22},${v - 22},${v - 18})`);
          ctx.strokeStyle = `rgb(${v - 14},${v - 15},${v - 10})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 14, y + 14, 100, 100);
        }
      }
      paintNoiseFast(ctx, S, S, 0, 0, 0, 18, 901, 14);
      // Detailliertes Abflussrost unten rechts
      bevel(ctx, 158, 158, 56, 56, "#252430", 3);
      r(ctx, 166, 166, 40, 40, "#101016");
      for (let gx = 168; gx < 204; gx += 8) {
        r(ctx, gx, 166, 4, 40, "#4c4a59");
        r(ctx, gx, 166, 2, 40, "#737085");
      }
      floors[0] = toPixelBuffer(c);
    }

    // Boden 1: Neo-Asphalt mit Rissen, Straßenmarkierung, Abrieb & Kanaldeckel
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      const rnd = seededRand(902);
      r(ctx, 0, 0, S, S, "#25242c");
      paintNoiseFast(ctx, S, S, 42, 41, 50, 30, 902, 22);

      // Feine Asphaltrisse mit leichter Kante
      ctx.strokeStyle = "#14131a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, 82); ctx.lineTo(64, 108); ctx.lineTo(96, 94); ctx.lineTo(130, 126); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(174, 194); ctx.lineTo(212, 168); ctx.lineTo(244, 180); ctx.stroke();

      // Abgegriffene gelbe Straßenmarkierung
      r(ctx, 108, 18, 40, 84, "#857124");
      r(ctx, 108, 154, 40, 84, "#857124");
      r(ctx, 110, 20, 8, 80, "#9c862c");
      r(ctx, 110, 156, 8, 80, "#9c862c");
      for (let i = 0; i < 160; i++) {
        r(ctx, 106 + Math.floor(rnd() * 44), Math.floor(rnd() * S), 5, 4, "#26252d");
      }
      // Dezenter runder Kanaldeckel links unten
      ctx.fillStyle = "#1d1c24";
      ctx.beginPath(); ctx.arc(52, 198, 30, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#484657";
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let y = 178; y <= 218; y += 8) {
        r(ctx, 32, y, 40, 3, "#343342");
      }
      floors[1] = toPixelBuffer(c);
    }

    // Boden 2: Geriffelter Tech-Metallboden (Diamond Plate)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#1a2420");
      for (let y = 0; y < S; y += 32) {
        r(ctx, 0, y, S, 5, "#0d1411");
        r(ctx, 0, y + 5, S, 3, "#3b574b");
        const stagger = ((y / 32) % 2) * 12;
        for (let x = -24; x < S; x += 24) {
          const lx = x + stagger;
          r(ctx, lx, y + 12, 14, 11, "#101915");
          r(ctx, lx + 2, y + 12, 11, 5, "#3a564a");
          r(ctx, lx + 2, y + 17, 10, 3, "#24372f");
        }
      }
      r(ctx, 12, 26, 26, 6, "#2fb862");
      r(ctx, 218, 220, 26, 6, "#2fb862");
      floors[2] = toPixelBuffer(c);
    }

    // Boden 3: Alien-Bio-Boden (dunkler organischer Wabenboden mit violett/cyan leuchtenden Adern für E1L2!)
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#150e22");
      for (let y = 0; y < S; y += 64) {
        for (let x = 0; x < S; x += 64) {
          roundRectFill(ctx, x + 3, y + 3, 58, 58, 14, makeLinGrad(ctx, x + 3, y + 3, x + 61, y + 61, ["#2d1b45", "#140c21"]));
          ctx.strokeStyle = "#09050f";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ellipseFill(ctx, x + 32, y + 32, 8, 8, 0, "rgba(160,50,255,0.35)");
          ellipseFill(ctx, x + 32, y + 32, 3, 3, 0, "#00e5ff");
        }
      }
      ctx.strokeStyle = "rgba(0, 210, 255, 0.32)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 64); ctx.lineTo(128, 64); ctx.lineTo(256, 64);
      ctx.moveTo(0, 192); ctx.lineTo(128, 192); ctx.lineTo(256, 192);
      ctx.moveTo(64, 0); ctx.lineTo(64, 256);
      ctx.moveTo(192, 0); ctx.lineTo(192, 256);
      ctx.stroke();
      floors[3] = toPixelBuffer(c);
    }

    // Decke 0: Industrie-Betondecke mit detaillierter Neon-Deckenleuchte
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#23212b");
      paintNoiseFast(ctx, S, S, 38, 36, 48, 18, 911, 14);
      bevel(ctx, 0, 0, S, 16, "#13111a", 3);
      bevel(ctx, 0, S - 16, S, 16, "#13111a", 3);
      bevel(ctx, 0, 0, 16, S, "#13111a", 3);
      bevel(ctx, S - 16, 0, 16, S, "#13111a", 3);
      // Große Lampenfassung in der Mitte
      bevel(ctx, 36, 84, 184, 88, "#161923", 4);
      bevel(ctx, 48, 94, 160, 68, "#373f54", 3);
      drawNeonTube(ctx, 56, 102, 144, 18, "#ffffff", "#7ceeff", "rgba(120, 238, 255, 0.25)");
      drawNeonTube(ctx, 56, 134, 144, 18, "#ffffff", "#7ceeff", "rgba(120, 238, 255, 0.25)");
      const buf = toPixelBuffer(c);
      markEmissive(buf, 54, 100, 148, 54);
      floors.ceil0 = buf;
    }

    // Decke 1: Tech-Decke mit grünlichem Lichtschacht
    {
      const c = makeCanvas(S, S);
      const ctx = makeCtx(c);
      r(ctx, 0, 0, S, S, "#131c18");
      bevel(ctx, 0, 0, S, 24, "#090f0c", 3);
      bevel(ctx, 0, S - 24, S, 24, "#090f0c", 3);
      bevel(ctx, 0, 0, 24, S, "#090f0c", 3);
      bevel(ctx, S - 24, 0, 24, S, "#090f0c", 3);
      bevel(ctx, 32, 78, 192, 100, "#1f3029", 4);
      r(ctx, 44, 90, 168, 76, "#0b1710");
      drawNeonTube(ctx, 52, 100, 152, 56, "#ccffdd", "#2eff77", "rgba(46, 255, 119, 0.28)");
      const buf = toPixelBuffer(c);
      markEmissive(buf, 52, 100, 152, 56);
      floors.ceil1 = buf;
    }

    return floors;
  }

  // ==================== SPRITES (160x160, SCHÄRFER, KONTURIERT & DETAILLIERT!) ====================
  function buildSpriteCanvas(drawFn, outline) {
    const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = makeCtx(c);
    drawFn(ctx);
    if (outline !== false) {
      addSpriteOutline(c, 2);
    }
    return c;
  }

  function buildSprites(lang) {
    const sp = {};
    const lbl = (key, fb) => getTexLabel(lang, key, fb);
    const isSr = lang === "sr";

    // ==================== GEGNER (256x256, HOCHAUFGELÖST & PLASTISCH) ====================

    // --- ASSAULT TROOPER (detaillierte rote Alien-Rüstung, Visier, Energiekern & Blaster) ---
    function drawTrooper(ctx, pose) {
      if (pose === "dead") {
        ellipseFill(ctx, 128, 222, 96, 18, 0, "rgba(0,0,0,0.42)");
        // Blutlache
        ellipseFill(ctx, 126, 224, 74, 14, 0, "rgba(135,14,22,0.8)");
        // Zerfetzte rote Rüstungsteile
        roundRectFill(ctx, 44, 200, 76, 28, 6, makeLinGrad(ctx, 44, 200, 120, 228, ["#e03542", "#9c1824", "#4b0a10"]));
        r(ctx, 50, 204, 60, 4, "#ff7a82");
        roundRectFill(ctx, 132, 204, 68, 24, 5, makeLinGrad(ctx, 132, 204, 200, 228, ["#c92836", "#731018"]));
        // Alien-Kopf seitlich
        ellipseFill(ctx, 110, 204, 28, 18, 0, makeRadGrad(ctx, 104, 198, 2, 28, ["#8eff9c", "#38b84d", "#164720"]));
        ellipseFill(ctx, 100, 200, 6, 5, 0, "#ff2424");
        ellipseFill(ctx, 120, 200, 6, 5, 0, "#ff2424");
        // Gefallener Blaster
        roundRectFill(ctx, 150, 214, 62, 16, 4, makeLinGrad(ctx, 150, 214, 212, 230, ["#4d566b", "#1b1f2b"]));
        r(ctx, 200, 217, 10, 8, "#00d8ff");
        return;
      }

      const legOff = pose === "walk0" ? -11 : pose === "walk1" ? 11 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";

      // Bodenschatten
      ellipseFill(ctx, 128, 236, 62, 12, 0, "rgba(0,0,0,0.38)");

      const armorCols = isPain
        ? ["#ffffff", "#ffffff", "#ffd8dc"]
        : ["#ff6b75", "#cc222e", "#7a111a", "#45080e"];
      const skinCols = isPain
        ? ["#ffffff", "#ffffff", "#d8ffd8"]
        : ["#9effa8", "#46cc5c", "#247d33", "#123d1b"];

      // Gepanzerte Beine & Kampfstiefel
      [-1, 1].forEach((side) => {
        const lx = side < 0 ? 76 : 136;
        const lo = side < 0 ? legOff : -legOff;
        // Oberschenkel & Unterschenkel
        hGradFill(ctx, lx + 6, 166 + lo, 32, 54, ["#10121a", "#32384a", "#181b26"]);
        // Knieschoner & Schienenpanzer
        roundRectFill(ctx, lx - 2, 152 + lo, 44, 34, 5, makeLinGrad(ctx, lx, 152 + lo, lx + 44, 186 + lo, armorCols));
        roundRectFill(ctx, lx + 4, 182 + lo, 32, 42, 4, makeLinGrad(ctx, lx + 4, 182 + lo, lx + 36, 224 + lo, ["#2a2f3f", "#141720"]));
        r(ctx, lx + 8, 186 + lo, 24, 5, "#59627a");
        // Schwerer Kampfstiefel mit Zehenkappe & Sohle
        roundRectFill(ctx, lx - 6, 220, 48, 16, 4, makeLinGrad(ctx, lx - 6, 220, lx + 42, 236, ["#282d3d", "#0b0d12"]));
        r(ctx, lx - 2, 221, 38, 4, "#525b73");
        r(ctx, lx - 6, 232, 48, 4, "#050608");
      });

      // Unterleib & segmentierter Hüftgurt
      roundRectFill(ctx, 70, 148, 116, 26, 5, makeLinGrad(ctx, 70, 148, 186, 174, ["#282d3c", "#12151e"]));
      roundRectFill(ctx, 66, 154, 124, 16, 4, makeLinGrad(ctx, 66, 154, 190, 170, ["#181b24", "#383f54", "#141720"]));
      // Gürteltaschen & Schnalle
      roundRectFill(ctx, 78, 152, 22, 18, 3, "#4a536b");
      roundRectFill(ctx, 156, 152, 22, 18, 3, "#4a536b");
      roundRectFill(ctx, 116, 153, 24, 14, 3, makeLinGrad(ctx, 116, 153, 140, 167, ["#c2ccde", "#616b82"]));

      // Konturierter roter Brustpanzer
      const chestPts = [[62, 74], [194, 74], [184, 154], [72, 154]];
      fillPoly(ctx, chestPts, makeLinGrad(ctx, 66, 74, 190, 156, armorCols));
      strokePoly(ctx, chestPts, "#2a0509", 3);
      // Innere Rüstungslamellen & Wabenstruktur
      fillPoly(ctx, [[74, 82], [114, 82], [112, 132], [74, 138]], makeLinGrad(ctx, 74, 82, 114, 138, isPain ? ["#fff", "#eee"] : ["#ff7a82", "#b31a26"]));
      fillPoly(ctx, [[142, 82], [182, 82], [182, 138], [144, 132]], makeLinGrad(ctx, 142, 82, 182, 138, isPain ? ["#fff", "#eee"] : ["#cc2532", "#82121c"]));
      // Bauchpanzer-Segmente
      [134, 142, 149].forEach((by) => {
        r(ctx, 82, by, 92, 4, isPain ? "#ffcccc" : "#4f0910");
        r(ctx, 84, by, 88, 1.5, isPain ? "#ffffff" : "#f25460");
      });
      // Rüstungsnieten & Kanten-Highlights
      [[74, 82], [182, 82], [80, 144], [176, 144]].forEach(([rx, ry]) => {
        ellipseFill(ctx, rx, ry, 3.5, 3.5, 0, "#c8d2e6");
        ellipseFill(ctx, rx, ry, 1.5, 1.5, 0, "#ffffff");
      });

      // Schulterpanzer (Pauldrons) mit 3D-Wölbung & Lamellen
      [-1, 1].forEach((side) => {
        const sx = side < 0 ? 32 : 182;
        roundRectFill(ctx, sx, 66, 42, 48, 10, makeLinGrad(ctx, sx, 66, sx + 42, 114, armorCols));
        ctx.strokeStyle = "#3d070d";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Schulter-Riffel & Glanzstreifen
        r(ctx, sx + 5, 73, 30, 5, isPain ? "#ffffff" : "#ff8c94");
        r(ctx, sx + 4, 96, 34, 4, isPain ? "#ffd0d4" : "#5c0b12");
        r(ctx, sx + 6, 104, 30, 4, isPain ? "#ffffff" : "#b31a26");
      });

      // Leuchtender Brust-Energiekern mit Metallrahmen & Glow
      roundRectFill(ctx, 104, 88, 48, 40, 6, makeLinGrad(ctx, 104, 88, 152, 128, ["#1f0a10", "#3d0d16", "#14050a"]));
      r(ctx, 109, 92, 38, 3, "#8c2030");
      ellipseFill(ctx, 128, 108, 16, 14, 0, isPain ? "#ffffff" : makeRadGrad(ctx, 124, 104, 2, 18, ["#ffffff", "#ffdd55", "#ff6600", "#661800"]));
      // Kontroll-LEDs unter dem Kern
      r(ctx, 112, 121, 7, 4, "#00e5ff");
      r(ctx, 124, 121, 7, 4, "#ffbb00");
      r(ctx, 136, 121, 7, 4, "#38ff78");

      // Alien-Kopf (grüner Echsen-/Insekten-Schädel mit Schuppen, Zähnen & Helm)
      // Hals
      r(ctx, 106, 62, 44, 18, makeLinGrad(ctx, 106, 62, 150, 80, skinCols));
      // Schädel & Kiefer
      const headPts = [[82, 26], [174, 26], [182, 50], [168, 74], [140, 82], [116, 82], [88, 74], [74, 50]];
      fillPoly(ctx, headPts, makeLinGrad(ctx, 78, 26, 178, 80, skinCols));
      strokePoly(ctx, headPts, "#0f3316", 2.5);
      // Schuppen- & Wangenschattierung
      r(ctx, 88, 46, 16, 16, isPain ? "#fff" : "#31a646");
      r(ctx, 152, 46, 16, 16, isPain ? "#fff" : "#1f6e2c");
      // Kiefer & scharfe Zähne
      roundRectFill(ctx, 106, 62, 44, 13, 3, "#12331a");
      for (let tx = 110; tx <= 142; tx += 8) {
        fillPoly(ctx, [[tx, 62], [tx + 5, 62], [tx + 2.5, 68]], "#f0fff2");
      }
      // Kampfhhelm mit Visierband, Helmkamm & Atemfilter
      roundRectFill(ctx, 76, 10, 104, 26, 6, makeLinGrad(ctx, 76, 10, 180, 36, armorCols));
      ctx.strokeStyle = "#2a0509";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      r(ctx, 82, 15, 92, 5, isPain ? "#fff" : "#ff949c");
      r(ctx, 118, 4, 20, 8, "#58627a");
      r(ctx, 120, 5, 16, 3, "#aebad1");
      // Seiten-Helmschützer
      roundRectFill(ctx, 72, 28, 14, 36, 3, "#5c0d16");
      roundRectFill(ctx, 170, 28, 14, 36, 3, "#5c0d16");

      // Glühende Alien-Augen mit dunkler Augenhöhle, Iris & Glanzpunkt
      [[94, 44], [136, 44]].forEach(([ex, ey]) => {
        roundRectFill(ctx, ex - 4, ey - 4, 32, 18, 4, "#1a0206");
        const eyeGrad = isAttack
          ? makeRadGrad(ctx, ex + 12, ey + 5, 2, 14, ["#ffffff", "#ffee44", "#ff5500"])
          : makeRadGrad(ctx, ex + 12, ey + 5, 2, 14, ["#ffffff", "#ff4444", "#99000d"]);
        roundRectFill(ctx, ex, ey, 24, 11, 3, eyeGrad);
        ellipseFill(ctx, ex + 12, ey + 5.5, 4, 5, 0, isAttack ? "#ffffff" : "#2b0205");
        r(ctx, ex + 5, ey + 2, 4, 3, "#ffffff");
      });

      // Hände & Sci-Fi Blastergun
      if (isAttack) {
        // Mündungsfeuer-Glow mehrstufig
        ellipseFill(ctx, 128, 118, 68, 56, 0, makeRadGrad(ctx, 128, 118, 4, 68, ["#ffffff", "#ffdd44", "rgba(255,90,0,0.65)", "rgba(255,60,0,0)"]));
        // Gezackte Feuerfront
        const burst = [[128, 66], [146, 96], [184, 86], [166, 118], [196, 144], [158, 150], [152, 180], [128, 162], [104, 180], [98, 150], [60, 144], [90, 118], [72, 86], [110, 96]];
        fillPoly(ctx, burst, "#ff5500");
        fillPoly(ctx, [[128, 82], [144, 104], [166, 106], [152, 122], [168, 140], [146, 142], [140, 158], [128, 146], [116, 158], [110, 142], [88, 140], [104, 122], [90, 106], [112, 104]], "#ffcc33");
        ellipseFill(ctx, 128, 120, 20, 18, 0, "#ffffff");
      } else {
        // Rechte Hand am Blaster
        roundRectFill(ctx, 174, 122, 22, 22, 5, makeLinGrad(ctx, 174, 122, 196, 144, skinCols));
        roundRectFill(ctx, 66, 126, 22, 22, 5, makeLinGrad(ctx, 66, 126, 88, 148, skinCols));
        // Sci-Fi Blaster mit Kühlschlitzen, Lauf & leuchtender Cyan-Energiezelle
        roundRectFill(ctx, 124, 114, 82, 28, 5, makeLinGrad(ctx, 124, 114, 206, 142, ["#5c6680", "#2c3242", "#141720"]));
        ctx.strokeStyle = "#0b0d12";
        ctx.lineWidth = 2;
        ctx.stroke();
        r(ctx, 132, 117, 62, 5, "#99a6bf");
        // Kühlschlitze
        for (let kx = 140; kx < 184; kx += 10) r(ctx, kx, 125, 5, 8, "#0c0e14");
        // Leuchtende Cyan-Energiezelle & Mündung
        ellipseFill(ctx, 198, 128, 10, 12, 0, makeRadGrad(ctx, 198, 128, 2, 12, ["#ffffff", "#00f0ff", "#006699"]));
        r(ctx, 124, 138, 22, 16, "#1d212e");
      }
    }

    sp.trooper = {
      walk0: buildSpriteCanvas((ctx) => drawTrooper(ctx, "walk0")),
      walk1: buildSpriteCanvas((ctx) => drawTrooper(ctx, "walk1")),
      attack: buildSpriteCanvas((ctx) => drawTrooper(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawTrooper(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawTrooper(ctx, "dead"))
    };

    // --- PIG COP (Milutin-3D-Klassiker: gerundeter Schweinekopf, Schnauze, Uniformfalten & Shotgun) ---
    function drawPigCop(ctx, pose) {
      if (pose === "dead") {
        ellipseFill(ctx, 128, 224, 102, 18, 0, "rgba(0,0,0,0.42)");
        ellipseFill(ctx, 124, 224, 78, 14, 0, "rgba(135,14,22,0.8)");
        // Zusammengesunkene blaue Uniform
        roundRectFill(ctx, 40, 198, 118, 30, 8, makeLinGrad(ctx, 40, 198, 158, 228, ["#336cc2", "#133266", "#081630"]));
        r(ctx, 48, 203, 98, 5, "#6ea3eb");
        // Schweinekopf seitlich
        ellipseFill(ctx, 134, 204, 34, 22, 0, makeRadGrad(ctx, 124, 196, 4, 34, ["#ffc4ce", "#d47d8a", "#7d3440"]));
        ellipseFill(ctx, 148, 208, 16, 10, 0, "#f2a4b2");
        // Shotgun daneben
        roundRectFill(ctx, 156, 214, 68, 14, 4, "#222734");
        return;
      }

      const legOff = pose === "walk0" ? -9 : pose === "walk1" ? 9 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";

      ellipseFill(ctx, 128, 236, 68, 13, 0, "rgba(0,0,0,0.4)");

      const uniCols = isPain
        ? ["#ffffff", "#ffffff", "#d8ecff"]
        : ["#5494eb", "#1e5299", "#103166", "#071933"];
      const skinCols = isPain
        ? ["#ffffff", "#ffffff", "#ffdce4"]
        : ["#ffb8c4", "#e08391", "#b35463", "#6e2833"];

      // Beine & schwere Polizeistiefel
      [-1, 1].forEach((side) => {
        const lx = side < 0 ? 64 : 140;
        const lo = side < 0 ? legOff : -legOff;
        hGradFill(ctx, lx + 4, 174 + lo, 40, 52, uniCols);
        // Bügelfalte auf der Uniformhose
        r(ctx, lx + 18, 178 + lo, 4, 42, isPain ? "#fff" : "#77aff7");
        // Schwere schwarze Polizeistiefel
        roundRectFill(ctx, lx - 4, 220, 48, 16, 4, makeLinGrad(ctx, lx - 4, 220, lx + 44, 236, ["#262a36", "#0a0b10"]));
        r(ctx, lx, 222, 36, 4, "#545c73");
      });

      // Massiver Polizeitorso (leicht gerundeter Bauch & Uniformschatten)
      roundRectFill(ctx, 46, 72, 164, 114, 16, makeLinGrad(ctx, 46, 74, 206, 184, uniCols));
      // Brustfalten & dunkle Seitenkonturen
      ellipseFill(ctx, 128, 152, 58, 26, 0, isPain ? "#f0f8ff" : "rgba(255,255,255,0.08)");
      fillPoly(ctx, [[50, 82], [78, 82], [72, 174], [52, 174]], isPain ? "#dceeff" : "rgba(5,16,34,0.45)");
      fillPoly(ctx, [[178, 82], [206, 82], [204, 174], [184, 174]], isPain ? "#dceeff" : "rgba(5,16,34,0.55)");
      // Hemdkragen & schwarze Krawatte
      fillPoly(ctx, [[94, 74], [128, 88], [114, 108], [88, 86]], isPain ? "#ffffff" : "#102c5c");
      fillPoly(ctx, [[162, 74], [128, 88], [142, 108], [168, 86]], isPain ? "#ffffff" : "#0a1f42");
      fillPoly(ctx, [[122, 86], [134, 86], [138, 134], [128, 144], [118, 134]], "#0b0d14");
      // Schulterklappen & goldene Litzen
      roundRectFill(ctx, 46, 72, 34, 12, 3, "#ffd147");
      roundRectFill(ctx, 176, 72, 34, 12, 3, "#ffd147");
      r(ctx, 50, 74, 26, 3, "#fff2a8");
      r(ctx, 180, 74, 26, 3, "#fff2a8");
      // Glänzender goldener Polizeistern (6 Zacken + Mitte)
      const starPts = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 - Math.PI / 2;
        const rad = i % 2 === 0 ? 16 : 7;
        starPts.push([90 + Math.cos(a) * rad, 104 + Math.sin(a) * rad]);
      }
      fillPoly(ctx, starPts, makeLinGrad(ctx, 76, 90, 104, 118, ["#fff3a0", "#ffbb00", "#996600"]));
      ellipseFill(ctx, 90, 104, 4, 4, 0, "#fff8cf");
      // Diensteinkoppel, Gürtelschnalle & Holster
      roundRectFill(ctx, 54, 166, 148, 20, 4, makeLinGrad(ctx, 54, 166, 202, 186, ["#1e1a1a", "#0a090b"]));
      roundRectFill(ctx, 114, 167, 28, 18, 4, makeLinGrad(ctx, 114, 167, 142, 185, ["#ffe27a", "#d99400", "#7a5200"]));
      roundRectFill(ctx, 68, 172, 18, 22, 3, "#2e1f14");

      // Arme in Uniform
      roundRectFill(ctx, 32, 84, 28, 84, 10, makeLinGrad(ctx, 32, 84, 60, 168, uniCols));
      roundRectFill(ctx, 196, 84, 28, 84, 10, makeLinGrad(ctx, 196, 84, 224, 168, uniCols));

      // Detaillierter Schweinekopf (Ohren, Wangen, Polizeimütze, plastischer Rüssel & Hauer)
      // Ohren
      ellipseFill(ctx, 72, 20, 18, 22, -0.35, makeLinGrad(ctx, 56, 6, 88, 36, skinCols));
      ellipseFill(ctx, 184, 20, 18, 22, 0.35, makeLinGrad(ctx, 168, 6, 200, 36, skinCols));
      ellipseFill(ctx, 72, 22, 10, 13, -0.35, isPain ? "#fff" : "#9e4b5a");
      ellipseFill(ctx, 184, 22, 10, 13, 0.35, isPain ? "#fff" : "#9e4b5a");

      // Kopfform & Wangen
      ellipseFill(ctx, 128, 56, 58, 44, 0, makeRadGrad(ctx, 110, 44, 8, 62, skinCols));
      // Kinn & Hauer
      ellipseFill(ctx, 128, 88, 38, 20, 0, makeLinGrad(ctx, 92, 74, 164, 104, skinCols));

      // Polizeimütze mit gewölbtem Schirm & Goldenem Abzeichen
      roundRectFill(ctx, 68, 6, 120, 28, 8, makeLinGrad(ctx, 68, 6, 188, 34, uniCols));
      r(ctx, 76, 10, 104, 6, isPain ? "#fff" : "#7db3ff");
      // Mützenband & Schirm
      r(ctx, 72, 28, 112, 10, "#0a1528");
      ellipseFill(ctx, 128, 40, 56, 10, 0, makeLinGrad(ctx, 72, 34, 184, 46, ["#2d3c57", "#090d17"]));
      // Goldenes Mützenabzeichen
      roundRectFill(ctx, 116, 10, 24, 18, 4, makeLinGrad(ctx, 116, 10, 140, 28, ["#fff0a0", "#e6a300", "#7a5200"]));

      // Böse Augen mit buschigen Brauen & Glühen
      [[86, 44], [144, 44]].forEach(([ex, ey]) => {
        r(ctx, ex - 4, ey - 5, 34, 8, isPain ? "#fff" : "#5c2029");
        ellipseFill(ctx, ex + 13, ey + 5, 13, 8, 0, "#18080a");
        ellipseFill(ctx, ex + 13, ey + 5, 8, 5, 0, makeRadGrad(ctx, ex + 12, ey + 4, 1, 9, ["#ffdd88", "#ff2222", "#880000"]));
        ellipseFill(ctx, ex + 13, ey + 5, 2.5, 3.5, 0, "#111");
      });

      // Plastisch gerundeter Schweinerüssel (oval + Glanzlicht + tiefe Nüstern)
      ellipseFill(ctx, 128, 74, 32, 22, 0, makeRadGrad(ctx, 120, 66, 3, 34, ["#ffd4dc", "#f093a3", "#b85868", "#732836"]));
      ellipseFill(ctx, 117, 75, 6.5, 9, -0.15, "#3d1018");
      ellipseFill(ctx, 139, 75, 6.5, 9, 0.15, "#3d1018");
      ellipseFill(ctx, 118, 65, 12, 4, 0, "rgba(255,255,255,0.42)");
      // Gebogene weiße Hauer unten
      fillPoly(ctx, [[90, 84], [99, 74], [102, 94], [92, 96]], makeLinGrad(ctx, 90, 74, 102, 96, ["#ffffff", "#b8c2d1"]));
      fillPoly(ctx, [[166, 84], [157, 74], [154, 94], [164, 96]], makeLinGrad(ctx, 154, 74, 166, 96, ["#ffffff", "#b8c2d1"]));

      // Pranken & detaillierte Pump-Shotgun vor der Brust
      ellipseFill(ctx, 96, 136, 16, 14, 0, makeLinGrad(ctx, 82, 124, 110, 148, skinCols));
      ellipseFill(ctx, 160, 136, 16, 14, 0, makeLinGrad(ctx, 146, 124, 174, 148, skinCols));
      // Holzschaft & Systemgehäuse
      roundRectFill(ctx, 92, 122, 64, 26, 4, "#5c3317");
      drawWoodGrain(ctx, 94, 124, 60, 22, "#78421e", "#45220d", "#a86838", 71);
      // Stahllauf & Vorderschaft
      roundRectFill(ctx, 116, 98, 24, 54, 4, makeLinGrad(ctx, 116, 98, 140, 152, ["#202430", "#737f96", "#202430"]));
      r(ctx, 121, 100, 5, 48, "#ccd6e8");
      roundRectFill(ctx, 114, 122, 28, 18, 3, "#995624");
      for (let py = 125; py < 139; py += 4) r(ctx, 116, py, 24, 2, "#4f280e");

      if (isAttack) {
        ellipseFill(ctx, 128, 88, 62, 46, 0, makeRadGrad(ctx, 128, 88, 4, 62, ["#ffffff", "#ffee66", "rgba(255,110,0,0.8)", "rgba(255,60,0,0)"]));
        fillPoly(ctx, [[128, 42], [148, 70], [176, 76], [158, 96], [166, 114], [128, 104], [90, 114], [98, 96], [80, 76], [108, 70]], "#ff5500");
        ellipseFill(ctx, 128, 84, 20, 16, 0, "#ffffff");
      }
    }

    sp.pigcop = {
      walk0: buildSpriteCanvas((ctx) => drawPigCop(ctx, "walk0")),
      walk1: buildSpriteCanvas((ctx) => drawPigCop(ctx, "walk1")),
      attack: buildSpriteCanvas((ctx) => drawPigCop(ctx, "attack")),
      pain: buildSpriteCanvas((ctx) => drawPigCop(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawPigCop(ctx, "dead"))
    };

    // --- OCTABRAIN BOSS (organischer Alien-Hirnschädel mit Windungen, Glutauge & Saugnapf-Tentakeln) ---
    function drawBoss(ctx, pose) {
      if (pose === "dead") {
        ellipseFill(ctx, 128, 224, 102, 18, 0, "rgba(0,0,0,0.42)");
        // Blut-/Schleimpfütze
        ellipseFill(ctx, 128, 226, 86, 15, 0, "rgba(150,22,62,0.8)");
        // Zerplatzter Hirnschädel
        ellipseFill(ctx, 128, 206, 82, 28, 0, makeRadGrad(ctx, 104, 194, 4, 82, ["#ff85a8", "#c92454", "#590c24"]));
        ellipseFill(ctx, 128, 212, 24, 12, 0, "#1c030a");
        return;
      }

      const floatOff = pose === "float0" ? -12 : pose === "float1" ? 12 : 0;
      const isPain = pose === "pain";
      const isAttack = pose === "attack";

      ellipseFill(ctx, 128, 236, 72, 14, 0, "rgba(0,0,0,0.32)");
      ctx.save();
      ctx.translate(0, floatOff);

      // 6 geschwungene, sich verjüngende Tentakel mit hellen Saugnäpfen!
      for (let i = 0; i < 6; i++) {
        const baseX = 50 + i * 31;
        const wave = ((i + (pose === "float1" ? 1 : 0)) % 2 === 0 ? -10 : 10);
        const len = 54 + ((i % 2) * 18);
        const pts = [
          [baseX - 9, 156],
          [baseX + 9, 156],
          [baseX + 10 + wave, 156 + len * 0.55],
          [baseX + wave * 1.4, 156 + len],
          [baseX - 6 + wave, 156 + len * 0.55]
        ];
        fillPoly(ctx, pts, makeLinGrad(ctx, baseX - 10, 156, baseX + 12, 156 + len, isPain ? ["#fff", "#ffb8c8"] : ["#e83566", "#99123a", "#4d061c"]));
        // Saugnäpfe entlang des Tentakels
        for (let s = 12; s < len - 6; s += 12) {
          const sx = baseX + (wave * s) / len;
          ellipseFill(ctx, sx, 156 + s, 4.5, 3, 0, isPain ? "#ffffff" : "#ff8fad");
          ellipseFill(ctx, sx, 156 + s, 2, 1.5, 0, isPain ? "#ffd0da" : "#6b0d29");
        }
      }

      // Organisch gewölbter Hirnschädel
      ellipseFill(ctx, 128, 94, 86, 78, 0, makeRadGrad(ctx, 98, 66, 10, 94, isPain ? ["#ffffff", "#ffdce6"] : ["#ff85a6", "#d92256", "#8a0f34", "#420519"]));
      // Unterer Kieferschlund
      ellipseFill(ctx, 128, 138, 66, 34, 0, makeRadGrad(ctx, 118, 134, 4, 66, isPain ? ["#ffffff", "#ffb8c8"] : ["#bd1948", "#6e0b2a", "#24030e"]));

      // Detaillierte geschwungene Gehirnwindungen (Gyri & Sulci)
      ctx.strokeStyle = isPain ? "#ffccd8" : "#660c27";
      ctx.lineWidth = 5;
      const wrinkles = [
        [64, 44, 108, 28, 150, 32],
        [154, 32, 190, 44, 202, 68],
        [54, 68, 68, 56, 84, 62],
        [172, 58, 190, 72, 198, 96],
        [54, 108, 66, 124, 74, 140],
        [184, 108, 174, 124, 170, 140]
      ];
      wrinkles.forEach((w, idx) => {
        ctx.beginPath();
        ctx.moveTo(w[0], w[1]);
        ctx.quadraticCurveTo(w[2], w[3], w[4], w[5]);
        ctx.stroke();
        ctx.strokeStyle = isPain ? "#ffffff" : "rgba(255,160,186,0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w[0], w[1] - 3);
        ctx.quadraticCurveTo(w[2], w[3] - 3, w[4], w[5] - 3);
        ctx.stroke();
        ctx.strokeStyle = isPain ? "#ffccd8" : "#660c27";
        ctx.lineWidth = 5;
      });
      // Pulsierende Adern
      [[88, 34, 98, 52], [166, 36, 154, 54], [62, 96, 78, 102], [194, 96, 178, 102]].forEach(([x1, y1, x2, y2]) => {
        ctx.strokeStyle = isPain ? "#ffffff" : "#3d0414";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });

      // Großes mehrstufiges Horror-Auge mit strahlenförmiger Iris & Schlitzpupille
      ellipseFill(ctx, 128, 94, 46, 40, 0, "#1c030a");
      ellipseFill(ctx, 128, 94, 40, 34, 0, isAttack ? "#ffffff" : makeRadGrad(ctx, 126, 92, 4, 42, ["#fff6cc", "#ffaa00", "#ff4400", "#800c00"]));
      // Iris-Strahlen
      for (let a = 0; a < 12; a++) {
        const ang = (a * Math.PI) / 6;
        ctx.strokeStyle = "rgba(255,200,50,0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(ang) * 12, 94 + Math.sin(ang) * 12);
        ctx.lineTo(128 + Math.cos(ang) * 28, 94 + Math.sin(ang) * 24);
        ctx.stroke();
      }
      // Scharfe Schlitzpupille & feuchter Glanzpunkt
      ellipseFill(ctx, 128, 94, 8, 22, 0, "#0a0104");
      ellipseFill(ctx, 118, 82, 10, 6, -0.3, "#ffffff");

      // Gefletschte Reißzähne im dunklen Schlund
      const fangXs = [86, 108, 130, 152];
      fangXs.forEach((fx) => {
        fillPoly(ctx, [[fx, 132], [fx + 14, 132], [fx + 7, 154]], makeLinGrad(ctx, fx, 132, fx + 7, 154, ["#ffffff", "#e8d8a8", "#998255"]));
      });

      if (isAttack) {
        ellipseFill(ctx, 128, 176, 48, 42, 0, makeRadGrad(ctx, 128, 176, 4, 48, ["#ffffff", "#99f8ff", "rgba(0,220,255,0.75)", "rgba(0,180,255,0)"]));
        ellipseFill(ctx, 128, 176, 20, 18, 0, "#ffffff");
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

    // --- ALIEN OVERLORD ENDBOSS (256x256 — gepanzerter Alien-Reaktor-König mit Stachelnkrone, 3 Augen, Pranken & Kern!) ---
    function drawOverlord(ctx, pose) {
      const isEnraged = pose === "enraged0" || pose === "enraged1";
      const floatOff = (pose === "float0" || pose === "enraged0") ? -8 : (pose === "float1" || pose === "enraged1") ? 8 : 0;

      if (pose === "dead") {
        ellipseFill(ctx, 128, 224, 110, 20, 0, "rgba(0,0,0,0.52)");
        // Glühende Plasma-/Schleimpfütze
        ellipseFill(ctx, 128, 226, 98, 16, 0, "rgba(110,20,145,0.82)");
        ellipseFill(ctx, 128, 226, 66, 11, 0, makeRadGrad(ctx, 128, 226, 4, 66, ["rgba(255,110,40,0.75)", "rgba(180,35,140,0.6)", "rgba(40,8,60,0)"]));
        // Zerbrochene Panzerplatten & Kronensplitter
        const rnd = seededRand(777);
        for (let i = 0; i < 12; i++) {
          const rx = 44 + rnd() * 168;
          const ry = 198 + rnd() * 26;
          const rw = 16 + rnd() * 32;
          const rh = 10 + rnd() * 16;
          fillPoly(ctx, [
            [rx - rw * 0.5, ry + rh * 0.4],
            [rx - rw * 0.2, ry - rh * 0.6],
            [rx + rw * 0.5, ry - rh * 0.2],
            [rx + rw * 0.35, ry + rh * 0.5]
          ], makeLinGrad(ctx, rx, ry - rh, rx, ry + rh, ["#5c2d78", "#241030", "#0e0516"]));
          strokePoly(ctx, [
            [rx - rw * 0.5, ry + rh * 0.4],
            [rx - rw * 0.2, ry - rh * 0.6],
            [rx + rw * 0.5, ry - rh * 0.2],
            [rx + rw * 0.35, ry + rh * 0.5]
          ], "#08020e", 2);
        }
        // Geborstener, verglimmender Reaktorkern
        ellipseFill(ctx, 128, 212, 34, 14, 0, makeRadGrad(ctx, 128, 212, 2, 34, ["#ffbb66", "#e63535", "#6b127a", "rgba(30,4,45,0)"]));
        fillPoly(ctx, [[98, 214], [118, 204], [136, 218], [154, 206], [162, 222], [104, 224]], "#14061f");
        return;
      }

      const isPain = pose === "pain";
      const isAttack = pose === "attack";
      const pulseShift = (pose === "float1" || pose === "enraged1") ? 1 : 0;

      const shellGrad = isPain
        ? ["#ffffff", "#ffffff", "#e8e0ff", "#ffffff"]
        : isEnraged
          ? ["#ff8855", "#b5224a", "#4a0d2b", "#1c0512"]
          : ["#7e4ea6", "#3f1d63", "#1d0b33", "#0c0418"];
      const ridgeCol = isPain ? "#ffffff" : isEnraged ? "#ffaa44" : "#c58cff";
      const conduitCol = isPain ? "#ffffff" : isEnraged ? "#ff5500" : "#00f0ff";
      const coreHot = isPain ? "#ffffff" : isAttack ? "#ffffff" : isEnraged ? "#fff0aa" : "#aaffff";
      const coreMid = isPain ? "#ffffff" : isAttack ? "#ff99ff" : isEnraged ? "#ff4422" : "#00d4ff";
      const coreOuter = isPain ? "#ffffff" : isEnraged ? "rgba(255,60,10,0.85)" : "rgba(165,55,255,0.85)";

      // Bodenschatten
      ellipseFill(ctx, 128, 238, 88, 14, 0, "rgba(0,0,0,0.45)");

      // Äußerer Schwebeglut-Halo in Wut- oder Angriffsphase
      if (isEnraged || isAttack) {
        const haloCol = isEnraged ? "rgba(255, 65, 20, 0.34)" : "rgba(185, 65, 255, 0.34)";
        ellipseFill(ctx, 128, 134, 116, 112, 0, makeRadGrad(ctx, 128, 134, 22, 116, [haloCol, "rgba(140,30,200,0.12)", "rgba(0,0,0,0)"]));
      }

      ctx.save();
      ctx.translate(0, floatOff);

      // 1. Wirbelnde Plasma-Tentakel / Schwebe-Flammen unter dem Panzer
      for (let i = 0; i < 5; i++) {
        const bx = 64 + i * 32;
        const wave = ((i + pulseShift) % 2 === 0 ? -12 : 12);
        const len = 58 + (i === 2 ? 18 : (i % 2) * 12);
        const tPts = [
          [bx - 11, 162],
          [bx + 11, 162],
          [bx + 8 + wave * 0.6, 194],
          [bx + wave * 1.3, 162 + len],
          [bx - 5 + wave * 0.5, 196]
        ];
        fillPoly(ctx, tPts, makeLinGrad(ctx, bx, 160, bx + wave, 162 + len, isPain
          ? ["#ffffff", "#ffffff"]
          : isEnraged
            ? ["#ff6622", "#991144", "#260518"]
            : ["#aa44ff", "#4e1888", "#130426"]
        ));
        strokePoly(ctx, tPts, isPain ? "#ffffff" : "#090212", 2);
        // Leuchtende Energie-Adern in den Tentakeln
        ctx.strokeStyle = conduitCol;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx, 168);
        ctx.quadraticCurveTo(bx + wave * 0.6, 196, bx + wave * 1.15, 152 + len);
        ctx.stroke();
      }

      // 2. Mächtige Rückenstacheln / Flügelchitin (hinten links & rechts)
      const wingSpikes = [
        [[64, 92], [16, 66], [36, 128]],
        [[192, 92], [240, 66], [220, 128]],
        [[74, 130], [22, 146], [48, 168]],
        [[182, 130], [234, 146], [208, 168]]
      ];
      wingSpikes.forEach((pts) => {
        fillPoly(ctx, pts, makeLinGrad(ctx, pts[0][0], pts[0][1], pts[1][0], pts[1][1], shellGrad));
        strokePoly(ctx, pts, "#070110", 2.5);
      });

      // 3. Gewaltige gepanzerte Klauen-Arme (links & rechts — bei Angriff weit vorgestreckt!)
      [-1, 1].forEach((side) => {
        const sx = side < 0 ? 54 : 202;
        const armPush = isAttack ? 12 : (pulseShift ? 4 : 0);
        const ax = sx + side * armPush;
        const clawY = isAttack ? 146 : 160;

        // Oberarm- & Schulterpanzer
        ellipseFill(ctx, ax, 104, 32, 28, 0, makeRadGrad(ctx, ax - side * 8, 96, 4, 34, shellGrad));
        // Schulterdornen (2 pro Seite)
        const hornTip1 = [ax + side * 26, 66];
        const hornTip2 = [ax + side * 40, 92];
        fillPoly(ctx, [[ax - side * 4, 94], hornTip1, [ax + side * 16, 114]], makeLinGrad(ctx, ax, 94, hornTip1[0], hornTip1[1], [ridgeCol, "#1a082c"]));
        strokePoly(ctx, [[ax - side * 4, 94], hornTip1, [ax + side * 16, 114]], "#070110", 2);
        fillPoly(ctx, [[ax + side * 8, 104], hornTip2, [ax + side * 22, 124]], makeLinGrad(ctx, ax + side * 8, 104, hornTip2[0], hornTip2[1], [ridgeCol, "#1a082c"]));
        strokePoly(ctx, [[ax + side * 8, 104], hornTip2, [ax + side * 22, 124]], "#070110", 2);

        // Unterarm & gepanzerte Pranke mit 3 gebogenen Klauen
        const fistX = ax + side * 4;
        fillPoly(ctx, [
          [ax - side * 12, 112],
          [ax + side * 20, 118],
          [fistX + side * 22, clawY - 8],
          [fistX - side * 14, clawY - 4]
        ], makeLinGrad(ctx, ax, 114, fistX, clawY, shellGrad));
        strokePoly(ctx, [
          [ax - side * 12, 112],
          [ax + side * 20, 118],
          [fistX + side * 22, clawY - 8],
          [fistX - side * 14, clawY - 4]
        ], "#070110", 2.2);

        // 3 scharfe Bio-Klauen
        for (let c = 0; c < 3; c++) {
          const cx = fistX - side * 8 + (c - 1) * 13;
          const cy = clawY - 6;
          fillPoly(ctx, [
            [cx - 5, cy],
            [cx + 6, cy],
            [cx + side * 10, cy + 28 + (c === 1 ? 8 : 0)],
            [cx + side * 2, cy + 22]
          ], makeLinGrad(ctx, cx, cy, cx + side * 8, cy + 32, isPain ? ["#ffffff", "#ffffff"] : ["#f0d4ff", "#8a4cc4", "#24083b"]));
          strokePoly(ctx, [
            [cx - 5, cy],
            [cx + 6, cy],
            [cx + side * 10, cy + 28 + (c === 1 ? 8 : 0)],
            [cx + side * 2, cy + 22]
          ], "#070110", 1.5);
        }

        // Glühender Handflächen-Blaster (bei Angriff oder Wutphase intensiv!)
        if (isAttack || isEnraged) {
          ellipseFill(ctx, fistX, clawY - 10, 18, 16, 0, makeRadGrad(ctx, fistX, clawY - 10, 2, 18, ["#ffffff", coreMid, coreOuter, "rgba(0,0,0,0)"]));
        }
      });

      // 4. Massiver Thorax & Brustpanzer
      const torsoPts = [[68, 86], [188, 86], [174, 176], [128, 192], [82, 176]];
      fillPoly(ctx, torsoPts, makeRadGrad(ctx, 112, 114, 10, 96, shellGrad));
      strokePoly(ctx, torsoPts, "#070110", 2.8);

      // Segmentierte Brustpanzer-Rippen mit leuchtenden Kondukt-Leitungen
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const ry = 126 + rIdx * 18;
        const rw = 48 - rIdx * 8;
        ctx.strokeStyle = "#0a0216";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(128 - rw, ry);
        ctx.quadraticCurveTo(128, ry + 14, 128 + rw, ry);
        ctx.stroke();
        ctx.strokeStyle = conduitCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(128 - rw + 4, ry + 2);
        ctx.quadraticCurveTo(128, ry + 12, 128 + rw - 4, ry + 2);
        ctx.stroke();
      }

      // 5. Pulsierender Reaktorkern mitten in der Brust (Rautenförmig + Lichtschein!)
      ellipseFill(ctx, 128, 146, 42, 38, 0, makeRadGrad(ctx, 128, 146, 4, 42, [coreHot, coreMid, coreOuter, "rgba(0,0,0,0)"]));
      const corePts = [[128, 120], [150, 146], [128, 174], [106, 146]];
      fillPoly(ctx, corePts, makeRadGrad(ctx, 124, 140, 3, 28, [coreHot, coreMid, "#28083d"]));
      strokePoly(ctx, corePts, "#ffffff", 1.6);

      // Bei Kern-Kollaps (Wutphase): glühende Risse im Panzer!
      if (isEnraged) {
        ctx.strokeStyle = "#ffdd66";
        ctx.lineWidth = 2.6;
        [
          [[86, 96], [98, 114], [92, 134]],
          [[170, 96], [158, 114], [164, 134]],
          [[108, 182], [122, 166], [136, 184]],
          [[64, 74], [78, 94], [70, 108]],
          [[192, 74], [178, 94], [186, 108]]
        ].forEach((seg) => {
          ctx.beginPath();
          ctx.moveTo(seg[0][0], seg[0][1]);
          ctx.lineTo(seg[1][0], seg[1][1]);
          ctx.lineTo(seg[2][0], seg[2][1]);
          ctx.stroke();
        });
      }

      // 6. Königlicher Alien-Schädel & Stachelnkrone
      // Dunkler gepanzerter Kopfschild
      const headPts = [[78, 46], [178, 46], [164, 110], [128, 126], [92, 110]];
      fillPoly(ctx, headPts, makeRadGrad(ctx, 114, 68, 6, 72, shellGrad));
      strokePoly(ctx, headPts, "#070110", 2.8);

      // Majestätische 5-zackige Stachelnkrone mit Energiestrahlen
      const crownSpikes = [
        [[78, 54], [50, 16], [94, 44]],
        [[102, 44], [96, 4], [118, 38]],
        [[128, 38], [128, -2], [128, 38]],
        [[138, 38], [160, 4], [154, 44]],
        [[162, 44], [206, 16], [178, 54]]
      ];
      crownSpikes.forEach((pts, idx) => {
        if (idx === 2) return;
        fillPoly(ctx, pts, makeLinGrad(ctx, pts[0][0], pts[0][1], pts[1][0], pts[1][1], isPain ? ["#ffffff", "#ffffff"] : [isEnraged ? "#ffaa33" : "#e0aaff", "#521d82", "#18052b"]));
        strokePoly(ctx, pts, "#070110", 2);
      });
      // Zentraler höchster Kronen-Dorn + Juwel
      fillPoly(ctx, [[114, 42], [128, 0], [142, 42]], makeLinGrad(ctx, 114, 40, 142, 40, isPain ? ["#ffffff", "#ffffff"] : [ridgeCol, "#3f1466", "#140324"]));
      strokePoly(ctx, [[114, 42], [128, 0], [142, 42]], "#070110", 2);
      // Kronen-Energiebogen
      ctx.strokeStyle = conduitCol;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(62, 34);
      ctx.quadraticCurveTo(128, 18, 194, 34);
      ctx.stroke();

      // DREI GLÜHENDE AUGEN (2 äußere Schlitzaugen + 1 großes vertikales Zentralauge!)
      const eyeOuter = isPain ? "#ffffff" : isEnraged ? "#ff6600" : "#aa33ff";
      const eyeMid = isPain ? "#ffffff" : isAttack ? "#ffffff" : isEnraged ? "#ffdd44" : "#00f6ff";
      const eyePupil = "#08010f";

      // Linkes & rechtes Glutauge
      [98, 158].forEach((ex) => {
        ellipseFill(ctx, ex, 78, 17, 11, ex < 128 ? -0.22 : 0.22, "#0c0317");
        ellipseFill(ctx, ex, 78, 14, 8.5, ex < 128 ? -0.22 : 0.22, makeRadGrad(ctx, ex, 78, 2, 15, ["#ffffff", eyeMid, eyeOuter]));
        ellipseFill(ctx, ex, 78, 3.5, 7.5, 0, eyePupil);
      });

      // Großes vertikales Zentralauge (Drittes Auge!)
      ellipseFill(ctx, 128, 66, 16, 24, 0, "#080112");
      ellipseFill(ctx, 128, 66, 13, 21, 0, isAttack
        ? "#ffffff"
        : makeRadGrad(ctx, 128, 66, 3, 22, ["#ffffff", eyeMid, eyeOuter, "#2a0547"])
      );
      ellipseFill(ctx, 128, 66, 4.5, 16, 0, eyePupil);
      ellipseFill(ctx, 123, 58, 4.5, 6, -0.25, "#ffffff");

      // Gefletschter Kiefer / Energie-Schlund
      const jawPts = [[102, 102], [154, 102], [142, 126], [114, 126]];
      fillPoly(ctx, jawPts, makeLinGrad(ctx, 102, 102, 154, 126, isPain ? ["#ffffff", "#ffd8ff"] : ["#261040", "#0c0318"]));
      strokePoly(ctx, jawPts, "#070110", 2);
      // Ober- & Unterzähne / Reißzähne
      [110, 122, 134, 142].forEach((tx) => {
        fillPoly(ctx, [[tx, 102], [tx + 7, 102], [tx + 3.5, 113]], isPain ? "#ffffff" : "#e8d8ff");
      });
      if (isAttack) {
        ellipseFill(ctx, 128, 114, 22, 16, 0, makeRadGrad(ctx, 128, 114, 2, 22, ["#ffffff", "#ff88ff", "rgba(190,40,255,0)"]));
      }

      // Elektrische Blitze bei Wutphase (Kern-Kollaps)
      if (isEnraged) {
        ctx.strokeStyle = "#ffee88";
        ctx.lineWidth = 2.2;
        const bolts = pulseShift === 0
          ? [[[52, 62], [36, 42], [20, 54]], [[204, 62], [222, 40], [238, 54]], [[128, 8], [118, 0]]]
          : [[[54, 74], [28, 62], [16, 82]], [[202, 74], [228, 62], [242, 82]], [[112, 18], [100, 2]], [[144, 18], [156, 2]]];
        bolts.forEach((b) => {
          ctx.beginPath();
          ctx.moveTo(b[0][0], b[0][1]);
          for (let k = 1; k < b.length; k++) ctx.lineTo(b[k][0], b[k][1]);
          ctx.stroke();
        });
      }

      ctx.restore();
    }

    sp.overlord = {
      float0: buildSpriteCanvas((ctx) => drawOverlord(ctx, "float0")),
      float1: buildSpriteCanvas((ctx) => drawOverlord(ctx, "float1")),
      attack: buildSpriteCanvas((ctx) => drawOverlord(ctx, "attack")),
      enraged0: buildSpriteCanvas((ctx) => drawOverlord(ctx, "enraged0")),
      enraged1: buildSpriteCanvas((ctx) => drawOverlord(ctx, "enraged1")),
      pain: buildSpriteCanvas((ctx) => drawOverlord(ctx, "pain")),
      dead: buildSpriteCanvas((ctx) => drawOverlord(ctx, "dead"))
    };

    // ==================== INTERAKTIVE OBJEKTE & DEKO (256x256, EXTREM DETAILLIERT!) ====================

    // --- TOILETTE (256x256, plastische 3D-Keramikschüssel, Sitzring, Wasser & Spülkasten!) ---
    sp.toilet = buildSpriteCanvas((ctx) => {
      // 1. Weicher Bodenschatten unter dem Sockel
      ellipseFill(ctx, 136, 232, 82, 16, 0, "rgba(0, 0, 0, 0.42)");

      // 2. Spülkasten hinten links (3D-Keramik mit abgerundeten Kanten & Glanzlichtern)
      roundRectFill(ctx, 54, 34, 96, 86, 10, makeLinGrad(ctx, 54, 34, 150, 120, ["#9aa6ba", "#eef4fc", "#ffffff", "#d5dfed", "#8a96ad"]));
      ctx.strokeStyle = "#5c667a";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Spülkasten-Deckel mit gewölbter Oberseite & Fugen-Schatten
      roundRectFill(ctx, 48, 22, 108, 22, 8, makeLinGrad(ctx, 48, 22, 156, 44, ["#ffffff", "#eef4fc", "#b8c4d8"]));
      r(ctx, 54, 42, 96, 4, "rgba(40,52,72,0.45)");
      r(ctx, 56, 26, 92, 4, "#ffffff");
      // Verchromte Spül-Drucktaste auf dem Deckel (rechts)
      roundRectFill(ctx, 114, 26, 24, 12, 4, makeLinGrad(ctx, 114, 26, 138, 38, ["#ffffff", "#c8d2e0", "#5c677d", "#dbe4f0"]));
      r(ctx, 125, 27, 2, 10, "#3b4457");
      // Zulaufrohr seitlich am Spülkasten
      roundRectFill(ctx, 40, 82, 14, 32, 4, makeLinGrad(ctx, 40, 82, 54, 114, ["#6c778c", "#d8e0ed", "#4c5669"]));
      // Zarte Keramik-Glanzreflexe auf der Vorderseite des Spülkastens
      r(ctx, 64, 50, 10, 58, "rgba(255,255,255,0.65)");
      r(ctx, 80, 50, 4, 58, "rgba(255,255,255,0.32)");

      // 3. Geschwungener Keramik-Sockel (Pedestal)
      const pedPts = [[96, 152], [178, 152], [188, 218], [200, 228], [196, 236], [76, 236], [74, 228], [86, 216]];
      fillPoly(ctx, pedPts, makeLinGrad(ctx, 76, 152, 200, 236, ["#7a879e", "#dce4f2", "#ffffff", "#c5d0e2", "#6c788e"]));
      strokePoly(ctx, pedPts, "#4d586e", 2.5);
      // Sockel-Standfuß & Keramik-Schwung
      ellipseFill(ctx, 138, 230, 62, 10, 0, makeLinGrad(ctx, 76, 224, 200, 236, ["#9aa6ba", "#eef4fc", "#7a869c"]));
      r(ctx, 108, 174, 14, 46, "rgba(255,255,255,0.55)");
      r(ctx, 146, 174, 22, 48, "rgba(54,68,92,0.22)");

      // 4. Hinterer Schüssel-Rücken & angelehnter Toilettendeckel / Scharniere
      roundRectFill(ctx, 66, 102, 54, 50, 8, makeLinGrad(ctx, 66, 102, 120, 152, ["#c8d3e6", "#ffffff", "#96a3ba"]));
      // Scharnier-Kappen aus Chrom
      roundRectFill(ctx, 82, 106, 16, 10, 3, makeLinGrad(ctx, 82, 106, 98, 116, ["#eef4ff", "#5c6880"]));
      roundRectFill(ctx, 110, 108, 16, 10, 3, makeLinGrad(ctx, 110, 108, 126, 118, ["#eef4ff", "#5c6880"]));

      // 5. Bauchige ovale Keramik-Außenschüssel (plastisch gerundet!)
      ellipseFill(ctx, 134, 144, 76, 44, 0.06, makeLinGrad(ctx, 58, 110, 210, 178, ["#8f9cb3", "#e4ecf8", "#ffffff", "#d5dfed", "#79859c"]));
      ctx.strokeStyle = "#525d73";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Keramik-Glanzkante vorne unten
      ellipseFill(ctx, 116, 160, 34, 10, 0.04, "rgba(255,255,255,0.65)");

      // 6. Oberer Schüsselrand & Toilettensitz (ovale 3D-Ringe)
      ellipseFill(ctx, 134, 128, 76, 34, 0.04, makeLinGrad(ctx, 58, 94, 210, 162, ["#ffffff", "#eef4fc", "#b8c4d8", "#dce4f2"]));
      ctx.strokeStyle = "#616e85";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Innerer Schüssel-Schattenrand
      ellipseFill(ctx, 134, 129, 58, 23, 0.04, makeLinGrad(ctx, 76, 106, 192, 152, ["#4d596e", "#7b8aa3", "#a8b6cc"]));
      // Glänzender blauer Wasserspiegel tief in der Schüssel!
      ellipseFill(ctx, 134, 134, 46, 15, 0.04, makeRadGrad(ctx, 124, 131, 3, 50, ["#c8ecff", "#38a6f7", "#0b5eb8"]));
      // Wasser-Lichtreflexe
      ellipseFill(ctx, 122, 131, 20, 4, -0.04, "rgba(255,255,255,0.75)");
      ellipseFill(ctx, 148, 136, 10, 2.5, 0.05, "rgba(200,240,255,0.65)");
      // Weißer ovaler Toilettensitz-Ring obenauf (mit klarem Highlight)
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(134, 126, 66, 27, 0.04, Math.PI * 0.9, Math.PI * 2.15);
      ctx.stroke();
      ctx.strokeStyle = "rgba(120,134,158,0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(134, 128, 66, 27, 0.04, 0.05, Math.PI * 0.85);
      ctx.stroke();
    });

    // --- SICHERHEITSKONSOLE (256x256, detaillierter CRT-Monitor, beleuchtete Tasten & Schalter) ---
    function drawConsole(ctx, active) {
      ellipseFill(ctx, 128, 234, 74, 12, 0, "rgba(0,0,0,0.4)");
      // Hauptschrank mit seitlicher Tiefe
      roundRectFill(ctx, 54, 42, 148, 190, 10, makeLinGrad(ctx, 54, 42, 202, 232, ["#454f63", "#242a36", "#141822"]));
      ctx.strokeStyle = "#0d1017";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Seitenwangen & Warnstreifen unten
      roundRectFill(ctx, 42, 52, 22, 178, 5, makeLinGrad(ctx, 42, 52, 64, 230, ["#5c6880", "#202530"]));
      roundRectFill(ctx, 192, 52, 22, 178, 5, makeLinGrad(ctx, 192, 52, 214, 230, ["#3b4354", "#141822"]));
      // Warnband am Sockel
      r(ctx, 66, 206, 124, 16, "#ffb000");
      for (let wx = 70; wx < 184; wx += 16) {
        fillPoly(ctx, [[wx, 206], [wx + 8, 206], [wx - 2, 222], [wx - 10, 222]], "#141414");
      }

      // CRT-Monitor-Gehäuse mit gewölbter Glas-Scheibe
      roundRectFill(ctx, 66, 52, 124, 92, 12, makeLinGrad(ctx, 66, 52, 190, 144, ["#181d28", "#2f3747", "#10131c"]));
      roundRectFill(ctx, 76, 62, 104, 72, 10, "#070a10");
      if (active) {
        // Grüner aktiver Monitor mit Glow & Scanlines
        ellipseFill(ctx, 128, 98, 68, 52, 0, makeRadGrad(ctx, 128, 98, 6, 68, ["rgba(46,255,120,0.45)", "rgba(46,255,120,0)"]));
        roundRectFill(ctx, 82, 68, 92, 60, 8, makeRadGrad(ctx, 120, 90, 4, 58, ["#5eff96", "#16b84e", "#085924"]));
        drawScanlines(ctx, 82, 68, 92, 60, 4);
        r(ctx, 88, 73, 54, 5, "rgba(220,255,232,0.65)");
        drawPixelText(ctx, lbl("console_ok", "OK"), 128, 99, 4, "#e6ffed");
      } else {
        // Roter Alarm-Monitor mit Warndreieck & Scanlines
        ellipseFill(ctx, 128, 98, 68, 52, 0, makeRadGrad(ctx, 128, 98, 6, 68, ["rgba(255,42,42,0.48)", "rgba(255,42,42,0)"]));
        roundRectFill(ctx, 82, 68, 92, 60, 8, makeRadGrad(ctx, 120, 90, 4, 58, ["#ff7373", "#e01822", "#6e050a"]));
        drawScanlines(ctx, 82, 68, 92, 60, 4);
        r(ctx, 88, 73, 54, 5, "rgba(255,210,210,0.65)");
        drawPixelText(ctx, lbl("console_alarm", "ALARM"), 128, 100, isSr ? 1.8 : 2.2, "#ffffff");
      }

      // Schräge Bedienpult-Leiste mit Tasten, LEDs & Kippschaltern
      roundRectFill(ctx, 68, 152, 120, 46, 6, makeLinGrad(ctx, 68, 152, 188, 198, ["#2c3342", "#12161f"]));
      // Große leuchtende Aktivierungstaste
      roundRectFill(ctx, 80, 160, 34, 28, 4, active ? "#00c8ff" : "#ffb000");
      r(ctx, 84, 162, 26, 8, "#ffffff");
      // Chrom-Kippschalter & Status-LEDs
      [128, 148, 168].forEach((sx, i) => {
        ellipseFill(ctx, sx, 165, 4, 4, 0, i === 0 ? (active ? "#33ff77" : "#ff3333") : i === 1 ? "#ffbb00" : "#00d8ff");
        roundRectFill(ctx, sx - 5, 176, 10, 14, 3, makeLinGrad(ctx, sx - 5, 176, sx + 5, 190, ["#d8e0ed", "#5c667a"]));
      });
      // Unteres Lüftungsgitter
      for (let vy = 182; vy < 200; vy += 5) r(ctx, 108, vy, 64, 2, "#0b0e14");
    }
    sp.console_off = buildSpriteCanvas((ctx) => drawConsole(ctx, false));
    sp.console_on = buildSpriteCanvas((ctx) => drawConsole(ctx, true));

    // --- NEON JUKEBOX (256x256, klassischer geschwungener 50er-Jahre-Wurlitzer-Bogen!) ---
    sp.jukebox = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 236, 82, 13, 0, "rgba(0,0,0,0.42)");

      // 1. Geschwungenes Edelholz-Gehäuse mit rundem Bogen oben
      ctx.fillStyle = "#2b0f08";
      ctx.beginPath();
      ctx.moveTo(46, 232);
      ctx.lineTo(46, 96);
      ctx.arc(128, 96, 82, Math.PI, 0, false);
      ctx.lineTo(210, 232);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = makeLinGrad(ctx, 48, 40, 208, 232, ["#7a1a12", "#b8221a", "#e03528", "#8f1610", "#4d0b07"]);
      ctx.beginPath();
      ctx.moveTo(52, 228);
      ctx.lineTo(52, 98);
      ctx.arc(128, 98, 76, Math.PI, 0, false);
      ctx.lineTo(204, 228);
      ctx.closePath();
      ctx.fill();

      // Seitliche Chrom-Zierleisten
      roundRectFill(ctx, 44, 92, 12, 138, 4, makeLinGrad(ctx, 44, 92, 56, 230, ["#eef4fc", "#6c788e", "#d8e0ed"]));
      roundRectFill(ctx, 200, 92, 12, 138, 4, makeLinGrad(ctx, 200, 92, 212, 230, ["#eef4fc", "#6c788e", "#d8e0ed"]));

      // 2. Drei konzentrische, leuchtende Neon-Lichtbögen (Gold, Cyan, Magenta) mit Glow!
      const drawArchNeon = (rad, y0, col, glowCol, lw) => {
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = lw + 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(128, y0, rad, Math.PI, 0, false);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(2, lw * 0.35);
        ctx.stroke();
      };
      drawArchNeon(65, 98, "#ff9900", "rgba(255,150,0,0.34)", 9);
      drawArchNeon(51, 98, "#00e5ff", "rgba(0,220,255,0.32)", 8);
      drawArchNeon(37, 98, "#ff2e93", "rgba(255,46,147,0.32)", 7);

      // 3. Mittleres Vinyl-Schallplatten-Sichtfenster mit Chromrahmen
      roundRectFill(ctx, 66, 108, 124, 54, 8, makeLinGrad(ctx, 66, 108, 190, 162, ["#eef4fc", "#5c6880", "#dce4f2"]));
      roundRectFill(ctx, 74, 114, 108, 42, 5, "#120f16");
      // Schwarze Vinyl-Schallplatte mit Rillen & farbigem Label
      ellipseFill(ctx, 114, 135, 20, 20, 0, makeRadGrad(ctx, 108, 128, 2, 22, ["#3a3a48", "#111116"]));
      ellipseFill(ctx, 114, 135, 11, 11, 0, "#ff3366");
      ellipseFill(ctx, 114, 135, 3, 3, 0, "#ffffff");
      // Tonarm rechts
      ctx.strokeStyle = "#d8e0ed";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(168, 124); ctx.lineTo(146, 132); ctx.lineTo(134, 138); ctx.stroke();
      // Glänzender Glas-Reflex
      fillPoly(ctx, [[78, 116], [112, 116], [96, 154], [78, 154]], "rgba(255,255,255,0.14)");

      // 4. Musikwahlschild-Reihe & Chrom-Münzschlitz
      roundRectFill(ctx, 66, 170, 124, 22, 4, "#241a1a");
      for (let i = 0; i < 4; i++) {
        roundRectFill(ctx, 72 + i * 26, 174, 22, 14, 2, i === 0 ? "#ffe88a" : "#e8d8b8");
        r(ctx, 75 + i * 26, 178, 16, 2, "#594a3a");
        r(ctx, 75 + i * 26, 182, 12, 2, "#7a6855");
      }
      // Münzeinwurf rechts
      roundRectFill(ctx, 178, 172, 14, 18, 3, makeLinGrad(ctx, 178, 172, 192, 190, ["#eef4fc", "#5c6880"]));
      r(ctx, 183, 176, 4, 10, "#0a0a0e");

      // 5. Unterer gewölbter Lautsprecher mit Chromrahmen & Gitter
      roundRectFill(ctx, 64, 198, 128, 30, 8, makeLinGrad(ctx, 64, 198, 192, 228, ["#eef4fc", "#525d73", "#b8c4d8"]));
      roundRectFill(ctx, 72, 202, 112, 22, 5, "#12141c");
      for (let gx = 76; gx < 182; gx += 8) {
        r(ctx, gx, 203, 3, 20, "#4a536b");
      }
      // Chrom-Sockelleiste
      roundRectFill(ctx, 48, 226, 160, 10, 3, makeLinGrad(ctx, 48, 226, 208, 236, ["#eef4fc", "#6c788e"]));
    });

    // --- EXIT TERMINAL (256x256, leuchtender grüner Monitor, Chromtaster & Standfuß) ---
    sp.exit_terminal = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 236, 82, 12, 0, "rgba(0,0,0,0.42)");
      // Standfuß
      roundRectFill(ctx, 52, 220, 152, 16, 4, makeLinGrad(ctx, 52, 220, 204, 236, ["#2c3b34", "#0d1712"]));
      // Hauptsäule mit grünen Seitenleisten
      roundRectFill(ctx, 56, 24, 144, 200, 10, makeLinGrad(ctx, 56, 24, 200, 224, ["#20362b", "#101d17", "#09120e"]));
      ctx.strokeStyle = "#33ff77";
      ctx.lineWidth = 4;
      ctx.stroke();
      r(ctx, 62, 32, 8, 182, "#26cc62");
      r(ctx, 186, 32, 8, 182, "#26cc62");
      // Großer Monitor mit grünem Phosphor-Glow & Scanlines
      roundRectFill(ctx, 74, 38, 128, 92, 8, "#051a0e");
      ellipseFill(ctx, 128, 84, 76, 56, 0, makeRadGrad(ctx, 128, 84, 6, 76, ["rgba(51,255,119,0.38)", "rgba(51,255,119,0)"]));
      roundRectFill(ctx, 82, 46, 112, 76, 6, makeRadGrad(ctx, 128, 80, 4, 66, ["#166b37", "#09381c", "#041a0c"]));
      ctx.strokeStyle = "#99ffbb";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawScanlines(ctx, 82, 46, 112, 76, 4);
      drawPixelText(ctx, lbl("exit_terminal", "EXIT"), 128, 84, isSr ? 3.0 : 4.5, "#99ffbb");
      // Großer leuchtender Aktivierungsknopf in Metallrahmen
      roundRectFill(ctx, 82, 146, 92, 56, 10, makeLinGrad(ctx, 82, 146, 174, 202, ["#3b5248", "#111f1a"]));
      ellipseFill(ctx, 128, 174, 34, 22, 0, makeRadGrad(ctx, 120, 168, 3, 36, ["#e6ffed", "#44ff88", "#0f8c40"]));
      ellipseFill(ctx, 120, 166, 14, 5, -0.1, "#ffffff");
    });

    // --- EXPLOSIVES FASS (256x256, plastischer Stahl-Drum mit Zylinder-Glanzverlauf) ---
    sp.barrel = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 234, 76, 13, 0, "rgba(0,0,0,0.42)");
      // Zylindrischer Fasskörper (abgerundet oben & unten)
      roundRectFill(ctx, 56, 32, 144, 198, 16, makeLinGrad(ctx, 56, 32, 200, 32, [
        [0, "#380808"],
        [0.16, "#7a1414"],
        [0.36, "#d92626"],
        [0.48, "#ff6363"],
        [0.62, "#cc2020"],
        [0.84, "#6e0f0f"],
        [1, "#2b0505"]
      ]));
      ctx.strokeStyle = "#1f0404";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Gewölbter Deckel + Einfüllstutzen
      ellipseFill(ctx, 128, 32, 72, 16, 0, makeLinGrad(ctx, 56, 18, 200, 46, ["#6e7280", "#363842", "#1f2028"]));
      ctx.strokeStyle = "#111218";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ellipseFill(ctx, 136, 30, 16, 6, 0, makeLinGrad(ctx, 120, 24, 152, 36, ["#a8b0c0", "#3a3d48"]));
      ellipseFill(ctx, 98, 32, 9, 4, 0, "#1f2129");

      // 3 plastische Stahlreifen mit Nieten & Glanzkante
      [40, 108, 212].forEach((ry) => {
        roundRectFill(ctx, 50, ry, 156, 16, 6, makeLinGrad(ctx, 50, ry, 206, ry + 16, ["#1a1b22", "#5c606e", "#9aa0b2", "#3d404d", "#14151b"]));
        r(ctx, 62, ry + 3, 128, 3, "#c8cede");
        [66, 190].forEach((rx) => {
          ellipseFill(ctx, rx, ry + 8, 4, 4, 0, "#d8dce8");
        });
      });

      // Detailliertes gelbes Warnschild mit Blitzsymbol mittig unten
      roundRectFill(ctx, 72, 140, 112, 58, 4, makeLinGrad(ctx, 72, 140, 184, 198, ["#ffe680", "#ffbb00", "#cc8800"]));
      ctx.strokeStyle = "#141414";
      ctx.lineWidth = 3;
      ctx.stroke();
      r(ctx, 78, 145, 100, 4, "#fff2a8");
      // Scharfes Blitzsymbol
      fillPoly(ctx, [[128, 147], [108, 171], [124, 171], [118, 190], [148, 164], [130, 164], [138, 147]], "#141414");
    });

    // --- TOXIC-WASTE FASS (256x256, leuchtend giftgrünes Säuren-Fass!) ---
    sp.toxic_barrel = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 234, 76, 13, 0, "rgba(0,0,0,0.42)");
      // Zylindrischer grüner Gefahrstoff-Körper
      roundRectFill(ctx, 56, 32, 144, 198, 16, makeLinGrad(ctx, 56, 32, 200, 32, [
        [0, "#052410"],
        [0.16, "#0d5926"],
        [0.36, "#26bd52"],
        [0.48, "#8affad"],
        [0.62, "#22a647"],
        [0.84, "#0c4d21"],
        [1, "#041d0c"]
      ]));
      ctx.strokeStyle = "#031207";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Gewölbter Deckel + Säure-Einfüllstutzen
      ellipseFill(ctx, 128, 32, 72, 16, 0, makeLinGrad(ctx, 56, 18, 200, 46, ["#4a6354", "#22382b", "#101c15"]));
      ctx.strokeStyle = "#08120c";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ellipseFill(ctx, 136, 30, 16, 6, 0, "#2eff77");
      ellipseFill(ctx, 98, 32, 9, 4, 0, "#0a140e");
      // 3 schwere Stahlreifen mit Nieten
      [40, 108, 212].forEach((ry) => {
        roundRectFill(ctx, 50, ry, 156, 16, 6, makeLinGrad(ctx, 50, ry, 206, ry + 16, ["#141b17", "#45594d", "#8aa896", "#2d3d34", "#0e1410"]));
        r(ctx, 62, ry + 3, 128, 3, "#b8e6c8");
        [66, 190].forEach((rx) => ellipseFill(ctx, rx, ry + 8, 4, 4, 0, "#d8f5e2"));
      });
      // Leuchtendes gelb-grünes Biohazard-Schild mittig unten
      roundRectFill(ctx, 72, 140, 112, 58, 4, makeLinGrad(ctx, 72, 140, 184, 198, ["#c8ff88", "#38ff66", "#148530"]));
      ctx.strokeStyle = "#091c0e";
      ctx.lineWidth = 3;
      ctx.stroke();
      ellipseFill(ctx, 128, 169, 18, 18, 0, "#0a2412");
      drawPixelText(ctx, lbl("toxic_barrel", "TOXIC"), 128, 169, 1.4, "#99ffbb");
    });

    // --- INDUSTRIE-GENERATOR / STROMKASTEN (256x256, Kühlerrippen, Warnband & Volt-Display) ---
    sp.generator = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 234, 92, 13, 0, "rgba(0,0,0,0.42)");
      // Standfüße
      roundRectFill(ctx, 44, 214, 38, 22, 4, "#1e242e");
      roundRectFill(ctx, 174, 214, 38, 22, 4, "#1e242e");
      // Schwerer Metallkorpus
      roundRectFill(ctx, 48, 44, 160, 178, 10, makeLinGrad(ctx, 48, 44, 208, 222, ["#525d73", "#2c3342", "#161a24"]));
      ctx.strokeStyle = "#0b0e14";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Kühlerrippen oben
      for (let rx = 68; rx <= 180; rx += 14) {
        roundRectFill(ctx, rx, 24, 8, 26, 2, makeLinGrad(ctx, rx, 24, rx + 8, 50, ["#9aa6bd", "#333b4d"]));
      }
      // Gelb-schwarzer Warnsockel
      r(ctx, 54, 188, 148, 26, "#ffb000");
      for (let wx = 58; wx < 198; wx += 18) {
        fillPoly(ctx, [[wx, 188], [wx + 9, 188], [wx - 1, 214], [wx - 10, 214]], "#141414");
      }
      // Leuchtendes Spannungs-Display & Kontrolllampen
      roundRectFill(ctx, 66, 62, 124, 76, 6, "#0b1118");
      ellipseFill(ctx, 128, 100, 62, 42, 0, makeRadGrad(ctx, 128, 100, 4, 62, ["rgba(0,240,255,0.38)", "rgba(0,200,255,0)"]));
      drawScanlines(ctx, 74, 70, 108, 60, 4);
      drawPixelText(ctx, lbl("generator_pwr", "PWR"), 128, 100, isSr ? 2.1 : 2.8, "#66f2ff");
      // Lüftungsschlitze unten Mitte
      for (let vy = 148; vy < 182; vy += 8) r(ctx, 74, vy, 108, 4, "#0c0f16");
      // Status-LEDs
      ellipseFill(ctx, 74, 166, 5, 5, 0, "#33ff77");
      ellipseFill(ctx, 182, 166, 5, 5, 0, "#ff4422");
    });

    // --- HOLZKISTE (256x256, echte Holzmaserung, Verstrebungen & Eisenwinkel) ---
    sp.crate = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 234, 92, 13, 0, "rgba(0,0,0,0.4)");
      // Holzkorpus mit Maserung
      roundRectFill(ctx, 34, 30, 188, 202, 6, "#5c3316");
      drawWoodGrain(ctx, 42, 38, 172, 186, "#854e26", "#4f2b12", "#b87844", 107);
      // Diagonale Verstrebungsbalken (X-Form / einfacher Diagonalbalken mit Maserung & Kante)
      ctx.save();
      ctx.beginPath();
      ctx.rect(42, 38, 172, 186);
      ctx.clip();
      const diagPts = [[42, 56], [64, 38], [214, 204], [192, 224]];
      fillPoly(ctx, diagPts, makeLinGrad(ctx, 48, 42, 208, 220, ["#a66b3a", "#6b3b1c", "#4d2810"]));
      strokePoly(ctx, diagPts, "#331a0a", 3);
      // Innere helle Lichtkante am Balken
      ctx.strokeStyle = "#c78852";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(52, 52); ctx.lineTo(202, 210); ctx.stroke();
      ctx.restore();

      // Massiver Außenrahmen mit 3D-Bevel
      bevel(ctx, 34, 30, 188, 26, "#5e3619", 4);
      bevel(ctx, 34, 206, 188, 26, "#5e3619", 4);
      bevel(ctx, 34, 30, 26, 202, "#5e3619", 4);
      bevel(ctx, 196, 30, 26, 202, "#5e3619", 4);
      // Stahlblaue Eckbeschläge mit Nieten
      [[38, 34], [194, 34], [38, 204], [194, 204]].forEach(([ex, ey]) => {
        bevel(ctx, ex, ey, 24, 24, "#3b4252", 3);
        ellipseFill(ctx, ex + 12, ey + 12, 4, 4, 0, "#c2ccde");
      });
    });

    sp.crate_broken = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 224, 96, 14, 0, "rgba(0,0,0,0.36)");
      drawWoodGrain(ctx, 24, 198, 74, 32, "#6e3f1e", "#40220d", "#a6693a", 201);
      drawWoodGrain(ctx, 100, 210, 66, 22, "#5c3317", "#331a0a", "#94592e", 202);
      drawWoodGrain(ctx, 158, 192, 72, 36, "#784522", "#45240e", "#b37242", 203);
      fillPoly(ctx, [[40, 202], [64, 178], [86, 200]], "#8c552e");
      fillPoly(ctx, [[148, 198], [174, 174], [202, 196]], "#9c6034");
    });

    // --- PICKUPS (256x256, HOCHAUFGELÖST & PLASTISCH) ---
    sp.medkit = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 218, 86, 14, 0, "rgba(0,0,0,0.36)");
      // Tragegriff mit Chrombügel
      roundRectFill(ctx, 92, 60, 72, 26, 8, makeLinGrad(ctx, 92, 60, 164, 86, ["#606a7a", "#2a2f3a"]));
      roundRectFill(ctx, 104, 68, 48, 12, 4, "#11151c");
      // Weißer Hartschalen-Verbandskasten mit 3D-Bevel
      roundRectFill(ctx, 48, 82, 160, 132, 14, makeLinGrad(ctx, 48, 82, 208, 214, ["#ffffff", "#eef3fa", "#c8d2e0", "#8f9cb0"]));
      ctx.strokeStyle = "#4d5769";
      ctx.lineWidth = 3;
      ctx.stroke();
      r(ctx, 54, 108, 148, 4, "rgba(80,94,118,0.3)");
      // Rotes Kreuz mit 3D-Glanz
      roundRectFill(ctx, 114, 114, 28, 78, 3, makeLinGrad(ctx, 114, 114, 142, 192, ["#ff4d4d", "#d41c24", "#8c0d14"]));
      roundRectFill(ctx, 88, 141, 80, 26, 3, makeLinGrad(ctx, 88, 141, 168, 167, ["#ff5c5c", "#d41c24", "#8c0d14"]));
      r(ctx, 118, 118, 6, 70, "rgba(255,160,160,0.5)");
      r(ctx, 92, 144, 72, 5, "rgba(255,160,160,0.45)");
      // Chrom-Schnappverschlüsse
      [[60, 102], [176, 102]].forEach(([lx, ly]) => {
        roundRectFill(ctx, lx, ly, 20, 18, 3, makeLinGrad(ctx, lx, ly, lx + 20, ly + 18, ["#eef4ff", "#6c788e"]));
      });
    });

    sp.armor = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 224, 84, 14, 0, "rgba(0,0,0,0.38)");
      // Milutin-3D Tactical Body Armor mit Metallschattierung & Kontur
      const armorG = makeLinGrad(ctx, 42, 70, 214, 216, ["#54d69c", "#1f8058", "#0f4d34"]);
      // Schulterpanzer
      roundRectFill(ctx, 36, 76, 54, 68, 12, armorG);
      roundRectFill(ctx, 166, 76, 54, 68, 12, armorG);
      r(ctx, 42, 82, 40, 8, "#9effcf");
      r(ctx, 174, 82, 40, 8, "#9effcf");
      // Brustpanzer-Platte
      const bodyPts = [[82, 76], [174, 76], [194, 112], [182, 204], [74, 204], [62, 112]];
      fillPoly(ctx, bodyPts, armorG);
      strokePoly(ctx, bodyPts, "#092419", 3);
      // Konturierte obere Brustplatte & leuchtendes Kern-Emblem
      roundRectFill(ctx, 88, 98, 80, 56, 8, makeLinGrad(ctx, 88, 98, 168, 154, ["#7ef2b8", "#29996b", "#145438"]));
      ellipseFill(ctx, 128, 126, 20, 18, 0, makeRadGrad(ctx, 124, 122, 2, 22, ["#ffffff", "#66ffb2", "#0e6e48"]));
      // Segmentierte Bauchplatten
      [162, 178].forEach((by) => {
        roundRectFill(ctx, 84, by, 88, 12, 3, makeLinGrad(ctx, 84, by, 172, by + 12, ["#29996b", "#0f422f"]));
      });
      // Hüftgurt mit Schnalle
      roundRectFill(ctx, 74, 200, 108, 20, 4, "#0a1f16");
      roundRectFill(ctx, 114, 201, 28, 18, 3, makeLinGrad(ctx, 114, 201, 142, 219, ["#a8ffd0", "#29996b"]));
    });

    sp.ammo_shells = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 214, 96, 14, 0, "rgba(0,0,0,0.38)");
      // Rrote Munitionsbox mit 3D-Kante
      roundRectFill(ctx, 38, 126, 180, 88, 8, makeLinGrad(ctx, 38, 126, 218, 214, ["#d93038", "#9e141c", "#52080d"]));
      ctx.strokeStyle = "#3a0508";
      ctx.lineWidth = 3;
      ctx.stroke();
      r(ctx, 46, 134, 164, 10, "#ff7a82");
      // Warn-/Munitionsstreifen auf der Box
      r(ctx, 48, 152, 160, 52, "#7a0f15");
      r(ctx, 56, 160, 144, 12, "#ffd866");
      drawPixelText(ctx, lbl("ammo_shells", "12G"), 128, 186, isSr ? 1.5 : 2, "#ffe8cc");
      // 5 detaillierte Schrotpatronen mit rotem Hülsenkörper, Messingfuß & Glanz
      for (let i = 0; i < 5; i++) {
        const x = 58 + i * 30;
        hGradFill(ctx, x, 64, 22, 74, ["#6e0e14", "#e62c34", "#ff7878", "#b81b22", "#5c0a0f"]);
        hGradFill(ctx, x, 120, 22, 22, ["#8c6614", "#ffe066", "#fff5b8", "#a87a14"]);
        r(ctx, x + 2, 66, 18, 4, "#ffadb3");
      }
    });

    sp.ammo_rockets = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 224, 86, 14, 0, "rgba(0,0,0,0.38)");
      for (let i = 0; i < 3; i++) {
        const x = 54 + i * 50;
        // Raketenkörper (Metallzylinder)
        hGradFill(ctx, x, 86, 28, 132, ["#2c333b", "#8f9aa6", "#eef2f6", "#8f9aa6", "#2c333b"]);
        r(ctx, x, 118, 28, 22, "#ced6e0");
        r(ctx, x + 4, 118, 20, 4, "#ffffff");
        // Geflügelter Sprengkopf mit Glühen
        ctx.fillStyle = makeLinGrad(ctx, x, 44, x + 28, 86, ["#ff8855", "#ff3b1f", "#991208"]);
        ctx.beginPath();
        ctx.moveTo(x + 14, 40);
        ctx.lineTo(x + 30, 86);
        ctx.lineTo(x - 2, 86);
        ctx.closePath();
        ctx.fill();
        r(ctx, x + 9, 52, 5, 26, "#ffc0a6");
        // Stabilisierungs-Flossen
        fillPoly(ctx, [[x - 8, 198], [x + 2, 198], [x + 2, 224], [x - 8, 224]], "#1c2026");
        fillPoly(ctx, [[x + 26, 198], [x + 36, 198], [x + 36, 224], [x + 26, 224]], "#1c2026");
      }
    });

    sp.shotgun_pickup = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 206, 108, 14, 0, "rgba(0,0,0,0.38)");
      // Holzschaft mit Maserung
      fillPoly(ctx, [[28, 162], [94, 140], [102, 188], [36, 204]], "#4f280e");
      drawWoodGrain(ctx, 32, 152, 66, 42, "#7a4220", "#45220d", "#b0703d", 301);
      // Systemgehäuse & Abzugsbügel
      roundRectFill(ctx, 88, 134, 44, 54, 6, makeLinGrad(ctx, 88, 134, 132, 188, ["#4d566b", "#1b1f29"]));
      // Doppelstahl-Lauf (glänzend!)
      roundRectFill(ctx, 124, 118, 110, 30, 5, makeLinGrad(ctx, 124, 118, 234, 118, ["#1b202c", "#7d89a3", "#dce4f2", "#4a536b"]));
      roundRectFill(ctx, 124, 148, 98, 22, 4, makeLinGrad(ctx, 124, 148, 222, 148, ["#141822", "#636e87", "#c8d2e6", "#394052"]));
      r(ctx, 132, 121, 94, 4, "#ffffff");
      // Geriffelter Holz-Vorderschaft
      drawWoodGrain(ctx, 130, 148, 42, 28, "#a86228", "#5c2f0e", "#de944e", 302);
    });

    sp.rpg_pickup = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 204, 108, 14, 0, "rgba(0,0,0,0.38)");
      // Olivgrüner Raketenwerfer-Zylinder
      roundRectFill(ctx, 26, 104, 198, 58, 10, makeLinGrad(ctx, 26, 104, 26, 162, ["#4d8c6b", "#1c422e", "#0d2118"]));
      r(ctx, 34, 110, 182, 8, "#7ec9a3");
      // Zielfernrohr mit blauer Linse
      roundRectFill(ctx, 64, 74, 48, 30, 5, makeLinGrad(ctx, 64, 74, 112, 104, ["#5c6880", "#181c26"]));
      roundRectFill(ctx, 70, 78, 22, 22, 4, makeRadGrad(ctx, 78, 86, 2, 14, ["#ccfaff", "#00b8ff"]));
      // Pistolengriff & Abzugsbügel
      roundRectFill(ctx, 66, 158, 38, 44, 5, makeLinGrad(ctx, 66, 158, 104, 202, ["#264d38", "#0a1710"]));
      // Rotes Warnband & Mündungskrone
      roundRectFill(ctx, 206, 98, 28, 70, 6, makeLinGrad(ctx, 206, 98, 234, 168, ["#ff7052", "#d41c14", "#6e0a05"]));
      r(ctx, 212, 104, 8, 18, "#ffb8a3");
    });

    sp.blue_keycard = buildSpriteCanvas((ctx) => {
      // Mehrschichtiger weicher blauer Energieschein (ohne harte Kontur)
      ellipseFill(ctx, 128, 128, 114, 114, 0, makeRadGrad(ctx, 128, 128, 20, 114, ["rgba(0,220,255,0.45)", "rgba(0,160,255,0.22)", "rgba(0,120,255,0)"]));
      // Hochglänzende Sicherheits-Keycard
      roundRectFill(ctx, 38, 74, 180, 108, 12, makeLinGrad(ctx, 38, 74, 218, 182, ["#00b8ff", "#0054a8", "#002b5c"]));
      ctx.strokeStyle = "#b8f7ff";
      ctx.lineWidth = 5;
      ctx.stroke();
      // Leuchtender Magnetstreifen oben
      r(ctx, 48, 88, 160, 24, makeLinGrad(ctx, 48, 88, 208, 112, ["#ccfaff", "#00d8ff", "#0088cc"]));
      // Goldener Smartchip links unten
      roundRectFill(ctx, 54, 128, 66, 38, 5, makeLinGrad(ctx, 54, 128, 120, 166, ["#fff2a8", "#ffb800", "#996600"]));
      r(ctx, 66, 136, 42, 6, "#ffe680");
      r(ctx, 66, 150, 42, 6, "#ffe680");
      // Weißer ID-Streifen & Schloss-Symbol rechts
      roundRectFill(ctx, 134, 128, 68, 38, 5, "#003570");
      drawPixelText(ctx, lbl("blue_keycard", "KEY"), 168, 147, isSr ? 1.5 : 2.2, "#ccfaff");
    }, false);

    sp.red_keycard = buildSpriteCanvas((ctx) => {
      ellipseFill(ctx, 128, 128, 114, 114, 0, makeRadGrad(ctx, 128, 128, 20, 114, ["rgba(255,70,90,0.5)", "rgba(255,30,60,0.24)", "rgba(200,10,30,0)"]));
      roundRectFill(ctx, 38, 74, 180, 108, 12, makeLinGrad(ctx, 38, 74, 218, 182, ["#ff3b52", "#a60e22", "#4d050d"]));
      ctx.strokeStyle = "#ffc0c8";
      ctx.lineWidth = 5;
      ctx.stroke();
      r(ctx, 48, 88, 160, 24, makeLinGrad(ctx, 48, 88, 208, 112, ["#ffe0e4", "#ff3850", "#990018"]));
      roundRectFill(ctx, 54, 128, 66, 38, 5, makeLinGrad(ctx, 54, 128, 120, 166, ["#fff2a8", "#ffb800", "#996600"]));
      r(ctx, 66, 136, 42, 6, "#ffe680");
      r(ctx, 66, 150, 42, 6, "#ffe680");
      roundRectFill(ctx, 134, 128, 68, 38, 5, "#520712");
      drawPixelText(ctx, lbl("red_keycard", "RED"), 168, 147, 2.2, "#ffd0d6");
    }, false);

    // --- PROJEKTILE & EFFEKTE (256x256 — HOCHAUFGELÖST, ORGANISCH & DETAILLIERT!) ---

    // 1. Alien-Plasma-Geschoss (Trooper)
    sp.plasma_ball = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(501);
      // Äußerer Glut-Halo
      ellipseFill(ctx, 128, 128, 120, 120, 0, makeRadGrad(ctx, 128, 128, 18, 120, [
        "rgba(255,220,110,0.95)", "rgba(255,85,18,0.72)", "rgba(220,28,6,0.3)", "rgba(180,10,0,0)"
      ]));
      // Wirbelnde unregelmäßige Plasma-Flammenzungen
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + (rnd() - 0.5) * 0.25;
        const dist = 32 + rnd() * 34;
        const px = 128 + Math.cos(ang) * dist;
        const py = 128 + Math.sin(ang) * dist;
        ellipseFill(ctx, px, py, 24 + rnd() * 16, 14 + rnd() * 10, ang, makeRadGrad(ctx, px, py, 2, 26, ["#ffee88", "#ff5500", "rgba(255,40,0,0)"]));
      }
      // Heißer Plasmakern + Glanz
      ellipseFill(ctx, 128, 128, 44, 44, 0, makeRadGrad(ctx, 122, 122, 4, 46, ["#ffffff", "#fff5b8", "#ff8822", "#d92200"]));
      ellipseFill(ctx, 120, 120, 16, 14, 0, "#ffffff");
      // Absprühende Glut-Funken
      for (let s = 0; s < 8; s++) {
        const a = rnd() * Math.PI * 2;
        const d = 54 + rnd() * 46;
        ellipseFill(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + rnd() * 2, 3 + rnd() * 2, 0, s % 2 === 0 ? "#ffee88" : "#ff5511");
      }
    }, false);

    // 2. Octabrain-Energiegeschoss (elektrischer Cyan-Orb mit Blitzen!)
    sp.octaball = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(502);
      // Äußerer elektrischer Halo
      ellipseFill(ctx, 128, 128, 120, 120, 0, makeRadGrad(ctx, 128, 128, 16, 120, [
        "rgba(210,255,255,0.95)", "rgba(0,220,255,0.78)", "rgba(0,120,255,0.32)", "rgba(0,80,255,0)"
      ]));
      // Gezackte elektrische Blitz-Entladungen um den Kern
      for (let b = 0; b < 6; b++) {
        const ang = (b * Math.PI) / 3 + (rnd() - 0.5) * 0.3;
        ctx.strokeStyle = b % 2 === 0 ? "#e0ffff" : "#66f2ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        let bx = 128 + Math.cos(ang) * 28;
        let by = 128 + Math.sin(ang) * 28;
        ctx.moveTo(bx, by);
        for (let seg = 1; seg <= 3; seg++) {
          const a2 = ang + (rnd() - 0.5) * 0.35;
          bx = 128 + Math.cos(a2) * (28 + seg * 20);
          by = 128 + Math.sin(a2) * (28 + seg * 20);
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      // Wirbelnder Kern & heller Glanzpunkt
      ellipseFill(ctx, 128, 128, 46, 46, 0, makeRadGrad(ctx, 120, 120, 4, 48, ["#ffffff", "#ccfaff", "#00d8ff", "#0055cc"]));
      ellipseFill(ctx, 118, 118, 16, 14, 0, "#ffffff");
    }, false);

    // 2b. Alien-Overlord Energiegeschoss (bedrohlicher violett-magenta-goldener Plasma-Orb!)
    sp.overlord_orb = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(509);
      // Äußerer violett-magenta Glut-Halo
      ellipseFill(ctx, 128, 128, 122, 122, 0, makeRadGrad(ctx, 128, 128, 18, 122, [
        "rgba(255,235,255,0.95)", "rgba(210,55,255,0.82)", "rgba(130,15,220,0.4)", "rgba(85,0,155,0)"
      ]));
      // Rotierende Energie-Ringe & gezackte Blitze
      for (let ring = 0; ring < 2; ring++) {
        ctx.strokeStyle = ring === 0 ? "#ff99ff" : "#ffdd66";
        ctx.lineWidth = ring === 0 ? 5 : 3;
        ctx.beginPath();
        ctx.arc(128, 128, ring === 0 ? 58 : 84, ring * 1.1, ring * 1.1 + Math.PI * 1.45);
        ctx.stroke();
      }
      for (let b = 0; b < 6; b++) {
        const ang = (b * Math.PI) / 3 + (rnd() - 0.5) * 0.25;
        ctx.strokeStyle = b % 2 === 0 ? "#ffffff" : "#ff66ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        let bx = 128 + Math.cos(ang) * 26;
        let by = 128 + Math.sin(ang) * 26;
        ctx.moveTo(bx, by);
        for (let seg = 1; seg <= 3; seg++) {
          const a2 = ang + (rnd() - 0.5) * 0.4;
          bx = 128 + Math.cos(a2) * (26 + seg * 22);
          by = 128 + Math.sin(a2) * (26 + seg * 22);
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      // Heißer gold-weißer Reaktorkern
      ellipseFill(ctx, 128, 128, 46, 46, 0, makeRadGrad(ctx, 120, 120, 4, 48, ["#ffffff", "#fff4aa", "#ff44dd", "#5e00a8"]));
      ellipseFill(ctx, 118, 118, 16, 14, 0, "#ffffff");
    }, false);

    // 2c. Alien-Overlord Reaktorschild-Aura (pulsierendes Energiefeld um den Endboss!)
    sp.overlord_shield = buildSpriteCanvas((ctx) => {
      const cx = 128, cy = 128;
      // Weicher cyan-violetter Schimmer
      ellipseFill(ctx, cx, cy, 118, 118, 0, makeRadGrad(ctx, cx, cy, 46, 118, [
        "rgba(0, 225, 255, 0.04)", "rgba(0, 200, 255, 0.22)", "rgba(180, 75, 255, 0.58)", "rgba(255, 130, 255, 0.85)", "rgba(0, 120, 255, 0)"
      ]));
      // Sechseckige Energiefeld-Struktur
      ctx.strokeStyle = "rgba(140, 250, 255, 0.82)";
      ctx.lineWidth = 4;
      for (let r = 56; r <= 108; r += 26) {
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i * Math.PI) / 3 + (r === 82 ? Math.PI / 6 : 0);
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // Äußerer greller Ring
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 104, 0, Math.PI * 2);
      ctx.stroke();
    }, false);

    // 2d. Overlord Nova-Einschlag-Warnrune am Boden (rot-violett, damit Spieler rechtzeitig ausweichen kann!)
    sp.strike_warn = buildSpriteCanvas((ctx) => {
      const cx = 128, cy = 128;
      // Glühender Warn-Kreis
      ellipseFill(ctx, cx, cy, 118, 118, 0, makeRadGrad(ctx, cx, cy, 8, 118, [
        "rgba(255, 255, 255, 0.85)", "rgba(255, 40, 150, 0.72)", "rgba(255, 20, 60, 0.58)", "rgba(160, 0, 140, 0)"
      ]));
      // Ring & Warn-Dreiecke
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#ff2266";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, Math.PI * 2);
      ctx.stroke();
      // 8 Warn-Zacken außen
      ctx.strokeStyle = "#ffee66";
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 74, cy + Math.sin(a) * 74);
        ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
        ctx.stroke();
      }
      // Zentrales Warn-Ausrufezeichen / Blitzsymbol
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 58);
      ctx.lineTo(cx + 42, cy + 42);
      ctx.lineTo(cx - 42, cy + 42);
      ctx.closePath();
      ctx.strokeStyle = "#ffee66";
      ctx.lineWidth = 6;
      ctx.stroke();
      drawPixelText(ctx, lbl("strike_warn", "NOVA"), cx, cy + 12, 4, "#ffffff");
    }, false);

    // 3. Fliegende RPG-Rakete (detaillierter Gefechtskopf, Metallzylinder, Flossen & Feuerstrahl!)
    sp.rocket_proj = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(503);
      // Lodernder, gezackter Heck-Feuerstrahl nach unten!
      const flamePts = [
        [92, 162], [104, 198], [118, 232], [128, 204], [142, 234], [156, 196], [164, 162]
      ];
      fillPoly(ctx, flamePts, "#ff4400");
      fillPoly(ctx, [[104, 164], [114, 202], [128, 188], [142, 204], [152, 164]], "#ffcc22");
      fillPoly(ctx, [[114, 164], [128, 188], [142, 164]], "#ffffff");
      ellipseFill(ctx, 128, 182, 54, 46, 0, makeRadGrad(ctx, 128, 182, 6, 54, ["rgba(255,255,200,0.9)", "rgba(255,120,0,0.55)", "rgba(255,40,0,0)"]));
      // Funken am Heck
      for (let i = 0; i < 6; i++) {
        ellipseFill(ctx, 92 + rnd() * 72, 186 + rnd() * 46, 3, 5, 0, "#ffee66");
      }
      // Stabilisierungs-Flossen (links & rechts)
      fillPoly(ctx, [[62, 152], [96, 152], [96, 202], [72, 212], [62, 198]], makeLinGrad(ctx, 62, 152, 96, 206, ["#5c6678", "#222630"]));
      strokePoly(ctx, [[62, 152], [96, 152], [96, 202], [72, 212], [62, 198]], "#0c0e14", 2.5);
      fillPoly(ctx, [[194, 152], [160, 152], [160, 202], [184, 212], [194, 198]], makeLinGrad(ctx, 160, 152, 194, 206, ["#3a404f", "#161922"]));
      strokePoly(ctx, [[194, 152], [160, 152], [160, 202], [184, 212], [194, 198]], "#0c0e14", 2.5);
      // Metallischer Raketenkörper
      roundRectFill(ctx, 94, 64, 68, 116, 4, makeLinGrad(ctx, 94, 64, 162, 64, [
        [0, "#262c36"], [0.22, "#788494"], [0.45, "#eef4fc"], [0.65, "#a8b3c4"], [0.85, "#4d5666"], [1, "#1f242e"]
      ]));
      ctx.strokeStyle = "#12151c";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Gelb-schwarzer Warnring auf dem Raketenkörper
      r(ctx, 94, 126, 68, 18, "#ffb000");
      for (let sx = 98; sx < 160; sx += 14) r(ctx, sx, 126, 7, 18, "#111111");
      // Glühender Sprengkopf mit Metallkante
      const nosePts = [[128, 14], [166, 70], [90, 70]];
      fillPoly(ctx, nosePts, makeLinGrad(ctx, 92, 18, 164, 70, ["#ff9966", "#e02412", "#7a0c05"]));
      strokePoly(ctx, nosePts, "#2b0503", 2.5);
      r(ctx, 120, 28, 8, 32, "#ffccb8");
    }, false);

    // 4. Realistisches Einschussloch an Wänden (unregelmäßiger Krater, Risse & Beton-Splitter)
    sp.bullet_hole = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(504);
      // Unregelmäßige Beton-Abplatzungs-Krone
      const craterOuter = [];
      for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI) / 8;
        const rad = 54 + rnd() * 34;
        craterOuter.push([128 + Math.cos(ang) * rad, 128 + Math.sin(ang) * rad]);
      }
      fillPoly(ctx, craterOuter, "rgba(92,86,96,0.62)");
      // Unregelmäßige radiale Risse im Mauerwerk
      for (let c = 0; c < 9; c++) {
        let ang = (c * Math.PI * 2) / 9 + (rnd() - 0.5) * 0.35;
        ctx.strokeStyle = "rgba(14,12,16,0.82)";
        ctx.lineWidth = 2.5 + rnd() * 2.5;
        ctx.beginPath();
        let cx = 128 + Math.cos(ang) * 24;
        let cy = 128 + Math.sin(ang) * 24;
        ctx.moveTo(cx, cy);
        const len = 3 + Math.floor(rnd() * 3);
        for (let k = 0; k < len; k++) {
          ang += (rnd() - 0.5) * 0.45;
          cx += Math.cos(ang) * (14 + rnd() * 16);
          cy += Math.sin(ang) * (14 + rnd() * 16);
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      // Dunkler Einschlagkrater mit innerer Rußschicht
      ellipseFill(ctx, 128, 128, 48, 44, 0.2, "rgba(24,20,26,0.86)");
      ellipseFill(ctx, 126, 128, 30, 28, -0.1, "#050406");
      ellipseFill(ctx, 124, 126, 14, 12, 0, "#000000");
      // Helle Splitterkanten am linken oberen Kraterrand
      for (let s = 0; s < 8; s++) {
        const a = Math.PI * 0.85 + rnd() * Math.PI * 0.7;
        const d = 34 + rnd() * 22;
        r(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5 + rnd() * 5, 4 + rnd() * 4, "rgba(165,158,168,0.55)");
      }
    }, false);

    // 5. Dreistufige Film-Explosion (256x256: gezackte Detonation -> Feuerwalze -> Rauch & Glut)
    sp.explosion0 = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(601);
      // Äußerer Glow
      ellipseFill(ctx, 128, 128, 124, 124, 0, makeRadGrad(ctx, 128, 128, 18, 124, [
        "rgba(255,255,220,1)", "rgba(255,220,90,0.92)", "rgba(255,110,10,0.7)", "rgba(220,30,0,0)"
      ]));
      // Unregelmäßiger gezackter Feuerball mit 10 überlagerten Glut-Lappen
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10 + (rnd() - 0.5) * 0.3;
        const dist = 28 + rnd() * 44;
        const px = 128 + Math.cos(a) * dist;
        const py = 128 + Math.sin(a) * dist;
        const rad = 30 + rnd() * 26;
        ellipseFill(ctx, px, py, rad, rad * (0.8 + rnd() * 0.4), a, makeRadGrad(ctx, px, py, 2, rad, [
          "#ffffff", "#ffe066", "#ff7711", "rgba(255,40,0,0.15)"
        ]));
      }
      // Radiale Flammenzungen
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r1 = 74 + rnd() * 44;
        const w0 = 12 + rnd() * 10;
        const p1 = [128 + Math.cos(a - 0.18) * 28, 128 + Math.sin(a - 0.18) * 28];
        const p2 = [128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1];
        const p3 = [128 + Math.cos(a + 0.18) * 28, 128 + Math.sin(a + 0.18) * 28];
        fillPoly(ctx, [p1, p2, p3], i % 2 === 0 ? "#ffaa22" : "#ffdd55");
      }
      // Gleißend weißer Kern
      ellipseFill(ctx, 128, 128, 46, 44, 0, makeRadGrad(ctx, 122, 122, 4, 48, ["#ffffff", "#fffbe0", "#ffdd55"]));
    }, false);

    sp.explosion1 = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(602);
      // Zerklüftete expandierende Feuerwalze (organische Flammenwolken!)
      ellipseFill(ctx, 128, 128, 124, 120, 0, makeRadGrad(ctx, 128, 128, 16, 124, [
        "rgba(255,190,70,0.9)", "rgba(255,95,12,0.78)", "rgba(180,30,0,0.42)", "rgba(90,10,0,0)"
      ]));
      // 14 organische Feuer- und Rauchwirbel
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14 + (rnd() - 0.5) * 0.35;
        const dist = 22 + rnd() * 58;
        const px = 128 + Math.cos(a) * dist;
        const py = 128 + Math.sin(a) * dist;
        const rad = 24 + rnd() * 24;
        const hot = dist < 52;
        ellipseFill(ctx, px, py, rad, rad * (0.85 + rnd() * 0.3), a, makeRadGrad(ctx, px, py, 3, rad, hot
          ? ["#fff5b8", "#ffaa22", "#e63c0c", "rgba(120,20,0,0.2)"]
          : ["#ff8822", "#b8290a", "#3d1e1a", "rgba(30,20,20,0)"]
        ));
      }
      // Aufsteigende Flammenzungen & Funkenflug
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 62 + rnd() * 54;
        ellipseFill(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + rnd() * 3, 4 + rnd() * 4, a, i % 3 === 0 ? "#fff3b0" : "#ff7711");
      }
      // Heißer Innenkern
      ellipseFill(ctx, 128, 128, 34, 32, 0, makeRadGrad(ctx, 124, 124, 2, 36, ["#ffffff", "#ffdd66", "#ff5500"]));
    }, false);

    sp.explosion2 = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(603);
      // Aufquellende dunkle Rauchwolken mit inneren roten Glutnestern!
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12 + (rnd() - 0.5) * 0.35;
        const dist = 18 + rnd() * 56;
        const px = 128 + Math.cos(a) * dist;
        const py = 128 + Math.sin(a) * dist - 8;
        const rad = 28 + rnd() * 24;
        const shade = 42 + Math.floor(rnd() * 34);
        ellipseFill(ctx, px, py, rad, rad * (0.85 + rnd() * 0.25), a, makeRadGrad(ctx, px - 4, py - 4, 4, rad, [
          `rgba(${shade + 28},${shade + 26},${shade + 30},0.86)`,
          `rgba(${shade},${shade - 2},${shade + 4},0.78)`,
          "rgba(22,22,26,0)"
        ]));
      }
      // Innere glühende Glutnester & abkühlende Funken
      for (let g = 0; g < 6; g++) {
        const a = rnd() * Math.PI * 2;
        const d = 12 + rnd() * 38;
        ellipseFill(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 18 + rnd() * 12, 16 + rnd() * 10, a, makeRadGrad(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2, 22, ["#ff9966", "#cc2200", "rgba(120,10,0,0)"]));
      }
      for (let s = 0; s < 10; s++) {
        const a = rnd() * Math.PI * 2;
        const d = 38 + rnd() * 66;
        ellipseFill(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2.5, 2.5, 0, "#ff6622");
      }
    }, false);

    // 5b. Dreistufige giftgrüne Säure-Explosion (256x256)
    sp.toxic_explosion0 = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(611);
      ellipseFill(ctx, 128, 128, 124, 124, 0, makeRadGrad(ctx, 128, 128, 18, 124, [
        "rgba(235,255,240,1)", "rgba(140,255,150,0.92)", "rgba(30,230,85,0.72)", "rgba(0,140,40,0)"
      ]));
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10 + (rnd() - 0.5) * 0.3;
        const dist = 26 + rnd() * 46;
        const px = 128 + Math.cos(a) * dist;
        const py = 128 + Math.sin(a) * dist;
        const rad = 28 + rnd() * 26;
        ellipseFill(ctx, px, py, rad, rad * (0.8 + rnd() * 0.4), a, makeRadGrad(ctx, px, py, 2, rad, [
          "#ffffff", "#a8ffb8", "#22dd55", "rgba(0,160,45,0.15)"
        ]));
      }
      ellipseFill(ctx, 128, 128, 44, 42, 0, makeRadGrad(ctx, 122, 122, 4, 46, ["#ffffff", "#d8ffe0", "#44ff77"]));
    }, false);

    sp.toxic_explosion1 = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(612);
      ellipseFill(ctx, 128, 128, 124, 120, 0, makeRadGrad(ctx, 128, 128, 16, 124, [
        "rgba(120,255,140,0.9)", "rgba(24,195,68,0.78)", "rgba(8,95,32,0.45)", "rgba(0,50,15,0)"
      ]));
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14 + (rnd() - 0.5) * 0.35;
        const dist = 22 + rnd() * 58;
        const px = 128 + Math.cos(a) * dist;
        const py = 128 + Math.sin(a) * dist;
        const rad = 24 + rnd() * 24;
        const hot = dist < 52;
        ellipseFill(ctx, px, py, rad, rad * (0.85 + rnd() * 0.3), a, makeRadGrad(ctx, px, py, 3, rad, hot
          ? ["#ccffd4", "#44ff77", "#0e9938", "rgba(4,80,22,0.2)"]
          : ["#22aa44", "#0c5922", "#162c1d", "rgba(10,25,14,0)"]
        ));
      }
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 62 + rnd() * 54;
        ellipseFill(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + rnd() * 3, 4 + rnd() * 4, a, "#a8ffb8");
      }
    }, false);

    sp.toxic_explosion2 = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(613);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12 + (rnd() - 0.5) * 0.35;
        const dist = 18 + rnd() * 56;
        const px = 128 + Math.cos(a) * dist;
        const py = 128 + Math.sin(a) * dist - 8;
        const rad = 28 + rnd() * 24;
        ellipseFill(ctx, px, py, rad, rad * (0.85 + rnd() * 0.25), a, makeRadGrad(ctx, px - 4, py - 4, 4, rad, [
          "rgba(54,88,62,0.82)", "rgba(24,44,30,0.76)", "rgba(10,18,12,0)"
        ]));
      }
      for (let g = 0; g < 6; g++) {
        const a = rnd() * Math.PI * 2;
        const d = 12 + rnd() * 38;
        ellipseFill(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 18 + rnd() * 12, 16 + rnd() * 10, a, makeRadGrad(ctx, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2, 22, ["#99ffaa", "#16b845", "rgba(0,80,22,0)"]));
      }
    }, false);

    // 6. Organische Blutlache mit Spritzern, Rinnsalen & feuchtem Glanz
    sp.blood_splat = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(701);
      // Unregelmäßige Hauptlache aus überlagerten Pfützen
      ellipseFill(ctx, 128, 168, 98, 44, 0, "rgba(110,6,14,0.88)");
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const px = 128 + Math.cos(a) * (22 + rnd() * 52);
        const py = 168 + Math.sin(a) * (10 + rnd() * 24);
        ellipseFill(ctx, px, py, 26 + rnd() * 28, 14 + rnd() * 14, (rnd() - 0.5) * 0.4, "rgba(135,10,20,0.86)");
      }
      // Tiefroter Kern & feuchte Glanzlichter
      ellipseFill(ctx, 124, 166, 64, 26, 0, "rgba(188,18,30,0.84)");
      ellipseFill(ctx, 108, 158, 22, 7, -0.1, "rgba(255,140,145,0.35)");
      ellipseFill(ctx, 154, 172, 14, 4, 0.1, "rgba(255,120,130,0.28)");
      // Abgetrennte Blutspritzer rundherum
      for (let d = 0; d < 7; d++) {
        const a = rnd() * Math.PI * 2;
        const dist = 74 + rnd() * 40;
        ellipseFill(ctx, 128 + Math.cos(a) * dist, 168 + Math.sin(a) * dist * 0.55, 6 + rnd() * 8, 4 + rnd() * 5, a, "rgba(155,14,24,0.82)");
      }
    }, false);

    // 7. Organische verkohlte Brandspur (Scorch Decal)
    sp.scorch = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(702);
      // Unregelmäßiger Rußrand
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12 + (rnd() - 0.5) * 0.3;
        const px = 128 + Math.cos(a) * (20 + rnd() * 54);
        const py = 164 + Math.sin(a) * (10 + rnd() * 26);
        ellipseFill(ctx, px, py, 24 + rnd() * 26, 14 + rnd() * 12, a, "rgba(18,16,22,0.76)");
      }
      // Tiefschwarzer verbrannter Kern & Asche-Ring
      ellipseFill(ctx, 128, 164, 76, 36, 0, "rgba(8,7,10,0.9)");
      ellipseFill(ctx, 128, 164, 46, 22, 0, "rgba(52,48,56,0.72)");
      // Letzte kleine Glutpunkte in der Mitte
      for (let g = 0; g < 5; g++) {
        ellipseFill(ctx, 104 + rnd() * 48, 152 + rnd() * 24, 3, 2, 0, "rgba(255,110,30,0.68)");
      }
    }, false);

    // 7b. Giftgrüne Säurelache nach Toxic-Fass-Explosion
    sp.toxic_splat = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(709);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10 + (rnd() - 0.5) * 0.3;
        const px = 128 + Math.cos(a) * (16 + rnd() * 64);
        const py = 166 + Math.sin(a) * (8 + rnd() * 28);
        ellipseFill(ctx, px, py, 24 + rnd() * 28, 12 + rnd() * 12, a, "rgba(36, 200, 72, 0.76)");
      }
      ellipseFill(ctx, 128, 166, 78, 34, 0, "rgba(22, 138, 48, 0.84)");
      ellipseFill(ctx, 124, 162, 44, 18, 0, "rgba(92, 255, 126, 0.72)");
      ellipseFill(ctx, 112, 158, 18, 5, -0.08, "rgba(220, 255, 228, 0.65)");
    }, false);

    // 8. NEU: Treffer-Funkenblitz (Mauerwerk / Rüstung)
    sp.spark_hit = buildSpriteCanvas((ctx) => {
      const rnd = seededRand(703);
      ellipseFill(ctx, 128, 128, 96, 96, 0, makeRadGrad(ctx, 128, 128, 4, 96, ["rgba(255,255,220,0.95)", "rgba(255,200,60,0.85)", "rgba(255,95,10,0.35)", "rgba(255,60,0,0)"]));
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI * 2) / 10 + (rnd() - 0.5) * 0.25;
        const r0 = 12, r1 = 64 + rnd() * 48;
        ctx.strokeStyle = i % 2 === 0 ? "#fffbe0" : "#ffaa22";
        ctx.lineWidth = 4 + rnd() * 3;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(ang) * r0, 128 + Math.sin(ang) * r0);
        ctx.lineTo(128 + Math.cos(ang) * r1, 128 + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ellipseFill(ctx, 128, 128, 22, 22, 0, "#ffffff");
    }, false);

    // 9. NEU: Ausgeworfene Messing-Patronenhülse (Milutin-3D-Detail!)
    sp.shell_casing = buildSpriteCanvas((ctx) => {
      // Leichter Bodenschatten
      ellipseFill(ctx, 128, 206, 74, 18, 0, "rgba(0,0,0,0.4)");
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(-0.52);
      // Messing-Zylinder
      roundRectFill(ctx, -26, -74, 52, 152, 6, makeLinGrad(ctx, -26, -74, 26, -74, [
        [0, "#6e4c00"], [0.22, "#d4a017"], [0.42, "#fff2a8"], [0.58, "#e6b828"], [0.82, "#946800"], [1, "#593c00"]
      ]));
      ctx.strokeStyle = "#332200";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Dunkle offene Hülsenmündung oben
      ellipseFill(ctx, 0, -72, 22, 8, 0, "#3d2800");
      ellipseFill(ctx, 0, -71, 16, 5, 0, "#0a0804");
      // Bodenrand (Rand) & Zündhütchen unten
      roundRectFill(ctx, -30, 64, 60, 16, 3, makeLinGrad(ctx, -30, 64, 30, 80, ["#ffe680", "#cc9200", "#664400"]));
      r(ctx, -22, 62, 44, 3, "#4d3300");
      r(ctx, -16, -56, 8, 108, "rgba(255,248,200,0.45)");
      ctx.restore();
    });

    return sp;
  }

  // ==================== FIRST-PERSON WAFFEN (256x256 — 1:1 PIXEL-SCHARF & DETAILLIERT!) ====================
  function buildWeapons() {
    const W = WEAPON_W; // 256
    const H = WEAPON_H; // 256

    // Organisch geformter, muskulöser Milutin-Unterarm mit mehrstufiger Hautschattierung
    function drawMuscularArm(ctx, x, y, w, h, mirror) {
      const skinG = makeLinGrad(ctx, x, y, x + w, y, mirror
        ? [[0, "#8c5134"], [0.28, "#bd7b56"], [0.58, "#e8ad86"], [0.85, "#c98862"], [1, "#6e3c24"]]
        : [[0, "#6e3c24"], [0.15, "#c98862"], [0.42, "#e8ad86"], [0.72, "#bd7b56"], [1, "#8c5134"]]
      );
      roundRectFill(ctx, x - 2, y, w + 4, h, 12, "#3a1e10");
      roundRectFill(ctx, x, y, w, h, 10, skinG);
      // Bizeps-/Unterarm-Muskelkontur & Sehnen-Glanzlicht
      const hiX = mirror ? x + w * 0.45 : x + w * 0.22;
      ellipseFill(ctx, hiX + w * 0.16, y + h * 0.42, w * 0.22, h * 0.34, mirror ? 0.08 : -0.08, "rgba(255,215,185,0.28)");
      const shX = mirror ? x + 6 : x + w - 12;
      roundRectFill(ctx, shX, y + 12, 6, h - 18, 3, "rgba(92,48,26,0.45)");
    }

    // Milutins ikonische Faust mit Fingern, die den Waffengriff umschließt
    function drawMilutinHand(ctx, cx, cy, w, h, mirror) {
      const skinG = makeLinGrad(ctx, cx - w * 0.5, cy, cx + w * 0.5, cy, mirror
        ? ["#8a4f32", "#c4825c", "#ebb18b", "#b5724e"]
        : ["#b5724e", "#ebb18b", "#c4825c", "#8a4f32"]
      );
      roundRectFill(ctx, cx - w * 0.5 - 2, cy - 2, w + 4, h + 4, 10, "#3a1e10");
      roundRectFill(ctx, cx - w * 0.5, cy, w, h, 9, skinG);
      // Fingerknöchel & Fingerglieder
      const knuckleCount = 3;
      for (let i = 0; i < knuckleCount; i++) {
        const ky = cy + 6 + i * ((h - 10) / knuckleCount);
        roundRectFill(ctx, cx - w * 0.42, ky, w * 0.84, Math.max(5, (h - 12) / knuckleCount - 2), 3, mirror ? "#e0a37d" : "#d99872");
        r(ctx, cx - w * 0.4, ky + 2, w * 0.8, 2, "rgba(255,220,195,0.45)");
        r(ctx, cx - w * 0.4, ky + (h - 12) / knuckleCount - 3, w * 0.8, 2, "rgba(110,58,34,0.55)");
      }
      // Daumen oben an der Seite
      const tx = mirror ? cx - w * 0.52 : cx + w * 0.22;
      roundRectFill(ctx, tx, cy - 8, w * 0.34, 18, 5, "#e8ad86");
    }

    // Milutins rotes Lederarmband mit Steppnaht, Lichtkante & Goldschnalle
    function drawMilutinWristband(ctx, x, y, w, h) {
      roundRectFill(ctx, x - 1, y - 1, w + 2, h + 2, 4, "#450808");
      roundRectFill(ctx, x, y, w, h, 3, makeLinGrad(ctx, x, y, x, y + h, ["#eb3030", "#b51818", "#750c0c"]));
      r(ctx, x + 3, y + 3, w - 6, 3, "#ff6b6b");
      r(ctx, x + 3, y + h - 4, w - 6, 2, "#4d0505");
      // Steppnaht
      for (let sx = x + 5; sx < x + w - 18; sx += 7) {
        r(ctx, sx, y + h - 4, 4, 2, "#ff9999");
      }
      // Glänzende Goldschnalle
      const bx = x + w - 20;
      roundRectFill(ctx, bx, y + 2, 15, h - 4, 2, makeLinGrad(ctx, bx, y + 2, bx + 15, y + h - 2, ["#fff2a0", "#ffb800", "#8f6000"]));
      r(ctx, bx + 4, y + 5, 7, h - 10, "#5e3f00");
      r(ctx, bx + 6, y + 5, 3, h - 10, "#ffd147");
    }

    // Spektakuläres mehrschichtiges gezacktes Mündungsfeuer auf 256x256
    function drawMuzzleFlash(ctx, cx, cy, radius, seed) {
      const rnd = seededRand(seed || 77);
      // 1. Weicher äußerer Glut-Schein
      ellipseFill(ctx, cx, cy, radius * 1.45, radius * 1.35, 0, makeRadGrad(ctx, cx, cy, radius * 0.15, radius * 1.45, [
        "rgba(255,245,170,0.95)",
        "rgba(255,155,20,0.85)",
        "rgba(255,65,0,0.42)",
        "rgba(200,20,0,0)"
      ]));

      // 2. Äußerer gezackter Flammenkranz (12 Zacken)
      const ptsOuter = [];
      const spikes = 12;
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i * Math.PI) / spikes - Math.PI * 0.5;
        const isTip = i % 2 === 0;
        const stretchY = Math.sin(ang) < 0 ? 1.28 : 0.92; // nach oben länger!
        const rad = isTip ? radius * (0.85 + rnd() * 0.48) : radius * (0.36 + rnd() * 0.14);
        ptsOuter.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * stretchY]);
      }
      fillPoly(ctx, ptsOuter, "#ff4400");

      // 3. Mittlerer gezackter Feuerkranz (helles Orange-Gelb)
      const ptsMid = [];
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i * Math.PI) / spikes - Math.PI * 0.5 + 0.14;
        const isTip = i % 2 === 0;
        const stretchY = Math.sin(ang) < 0 ? 1.22 : 0.9;
        const rad = isTip ? radius * (0.58 + rnd() * 0.28) : radius * (0.26 + rnd() * 0.1);
        ptsMid.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * stretchY]);
      }
      fillPoly(ctx, ptsMid, "#ffbb1c");

      // 4. Innerer weißglühender Kern
      const ptsCore = [];
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6;
        const rad = (i % 2 === 0 ? radius * 0.38 : radius * 0.22);
        ptsCore.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 1.12]);
      }
      fillPoly(ctx, ptsCore, "#fff5c2");
      ellipseFill(ctx, cx, cy, radius * 0.22, radius * 0.28, 0, "#ffffff");

      // 5. Abspringende Funken
      for (let s = 0; s < 6; s++) {
        const ang = -Math.PI * (0.15 + (s / 5) * 0.7);
        const dist = radius * (0.95 + rnd() * 0.42);
        ellipseFill(ctx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 1.1, 2.5, 4, ang + 1.57, s % 2 === 0 ? "#fff3a0" : "#ff7711");
      }
    }

    // 1. M1911 PISTOLE (256x256 — perspektivischer Gunmetal-Schlitten, Holzgriff, Visier & Blitz)
    function drawPistol(ctx, firing) {
      // Rechter muskulöser Arm + rotes Milutin-Armband
      drawMuscularArm(ctx, 148, 172, 72, 84, false);
      drawMilutinWristband(ctx, 142, 196, 82, 24);

      if (firing) {
        // Schlitten nach hinten gestoßen (Rückstoß!)
        const slY = 114;
        const bodyPts = [[106, slY + 4], [150, slY + 4], [158, 184], [98, 184]];
        fillPoly(ctx, bodyPts, makeLinGrad(ctx, 98, slY, 158, slY, [
          [0, "#161923"], [0.22, "#3f465a"], [0.46, "#8d9ab5"], [0.62, "#cfd9ec"], [0.82, "#4c556b"], [1, "#1a1d28"]
        ]));
        strokePoly(ctx, bodyPts, "#090b10", 3);
        r(ctx, 114, slY + 8, 28, 5, "#d8e2f5");
        // Geöffnete Auswurföffnung mit Messing-Patrone
        roundRectFill(ctx, 132, slY + 22, 20, 22, 2, "#090b10");
        r(ctx, 136, slY + 26, 12, 14, makeLinGrad(ctx, 136, slY + 26, 148, slY + 40, ["#ffe680", "#cc8800"]));
        // Fliegende Patronenhülse rechts!
        ctx.save();
        ctx.translate(198, 112);
        ctx.rotate(0.55);
        hGradFill(ctx, -4, -11, 8, 22, ["#8f6600", "#ffe066", "#fff5b8", "#8f6600"]);
        r(ctx, -4, 7, 8, 4, "#cc9900");
        ctx.restore();

        // Holzgriff & Hand
        roundRectFill(ctx, 104, 176, 48, 56, 6, makeLinGrad(ctx, 104, 176, 152, 232, ["#242733", "#12141c"]));
        drawWoodGrain(ctx, 110, 186, 34, 42, "#5c2e14", "#33180a", "#8f4e26", 401);
        drawMilutinHand(ctx, 134, 184, 52, 54, false);

        // Gewaltiges gezacktes Mündungsfeuer direkt über dem Lauf!
        drawMuzzleFlash(ctx, 128, 86, 54, 105);
      } else {
        // Perspektivischer Pistolen-Schlitten (unten breiter, oben schmaler!)
        const slidePts = [[108, 98], [148, 98], [158, 186], [98, 186]];
        fillPoly(ctx, slidePts, makeLinGrad(ctx, 98, 98, 158, 98, [
          [0, "#141720"], [0.16, "#363d4f"], [0.38, "#7d8aa6"], [0.54, "#d4dff2"], [0.68, "#a3b0cc"], [0.86, "#434b61"], [1, "#141720"]
        ]));
        strokePoly(ctx, slidePts, "#090b10", 3);

        // Metall-Highlights & Längsfase oben am Schlitten
        fillPoly(ctx, [[116, 102], [140, 102], [145, 166], [111, 166]], "rgba(255,255,255,0.16)");
        r(ctx, 112, 103, 32, 4, "#e6eeff");

        // Dunkle Mündungsbohrung vorne
        ellipseFill(ctx, 128, 102, 10, 4, 0, "#050608");

        // Kimme (hinten) & Korn (vorne) mit weißem Zielpunkt
        fillPoly(ctx, [[109, 114], [119, 114], [119, 104], [109, 104]], "#0a0c12");
        fillPoly(ctx, [[137, 114], [147, 114], [147, 104], [137, 104]], "#0a0c12");
        r(ctx, 110, 106, 6, 4, "#eef4ff");
        r(ctx, 140, 106, 6, 4, "#eef4ff");
        // Korn vorne
        r(ctx, 124, 99, 8, 9, "#1c202c");
        r(ctx, 126, 100, 4, 4, "#ffffff");

        // Auswurföffnung & Griffrillen
        roundRectFill(ctx, 132, 126, 17, 22, 2, "#0f121a");
        r(ctx, 135, 128, 11, 4, "#626e87");
        for (let gy = 146; gy <= 174; gy += 5) {
          r(ctx, 140, gy, 12, 2.5, "#0e1017");
          r(ctx, 104, gy, 10, 2.5, "#0e1017");
        }

        // Hahn & gemaserter Holzgriff + Milutins Hand
        roundRectFill(ctx, 116, 180, 24, 12, 3, makeLinGrad(ctx, 116, 180, 140, 192, ["#707d96", "#1b1f2b"]));
        roundRectFill(ctx, 102, 188, 52, 62, 6, makeLinGrad(ctx, 102, 188, 154, 250, ["#202430", "#101218"]));
        drawWoodGrain(ctx, 108, 196, 38, 50, "#663417", "#361a0a", "#99582e", 402);
        drawMilutinHand(ctx, 136, 194, 52, 56, false);
      }
    }

    // 2. DOPPELROHR-SHOTGUN (256x256 — perspektivische Doppelläufe, Walnussholz, Pump-Anim & Blitz)
    function drawShotgun(ctx, mode) {
      // Beide muskulösen Arme + rote Milutin-Armbänder
      drawMuscularArm(ctx, 24, 178, 56, 78, false);
      drawMuscularArm(ctx, 176, 178, 56, 78, true);
      drawMilutinWristband(ctx, 26, 198, 52, 22);
      drawMilutinWristband(ctx, 178, 198, 52, 22);

      const kickY = mode === "fire" ? -20 : mode === "pump" ? 4 : 0;
      const pumpOff = mode === "pump" ? 15 : 0;

      // Systemgehäuse & gemaserter Walnussholz-Schaft
      roundRectFill(ctx, 74, 158 + kickY, 108, 102, 10, "#2b1407");
      drawWoodGrain(ctx, 78, 162 + kickY, 100, 96, "#7d4320", "#45210c", "#b87442", 403);
      // Stahl-Systemkasten oben auf dem Schaft (mit seitlicher Auswurföffnung rechts)
      roundRectFill(ctx, 82, 142 + kickY, 92, 44, 6, makeLinGrad(ctx, 82, 142 + kickY, 174, 186 + kickY, ["#262b38", "#6b7690", "#1f232e"]));
      r(ctx, 88, 146 + kickY, 80, 4, "#b0bcd4");
      if (mode === "pump") {
        // Offenes Auswurffenster mit sichtbarer roter Patrone im Verschluss!
        roundRectFill(ctx, 138, 150 + kickY, 32, 22, 3, "#090b10");
        hGradFill(ctx, 144, 153 + kickY, 12, 16, ["#751018", "#e62c34", "#ff7878"]);
        hGradFill(ctx, 144, 165 + kickY, 12, 5, ["#b88a1e", "#ffe680"]);
      }

      // Milutins linke Hand am Vorderschaft, rechte Hand am Pistolengriff
      drawMilutinHand(ctx, 62, 166 + kickY + pumpOff, 46, 42, false);
      drawMilutinHand(ctx, 194, 196 + kickY, 46, 52, true);

      // Geriffelter Walnussholz-Vorderschaft (verschiebt sich beim Pumpen!)
      roundRectFill(ctx, 82, 132 + kickY + pumpOff, 92, 32, 6, "#3b1e0b");
      drawWoodGrain(ctx, 86, 135 + kickY + pumpOff, 84, 26, "#a65e2a", "#5c2e0e", "#db8c4e", 404);
      for (let py = 139 + kickY + pumpOff; py < 158 + kickY + pumpOff; py += 5.5) {
        r(ctx, 88, py, 80, 2.5, "#45220b");
        r(ctx, 88, py + 2.5, 80, 1.5, "#d48a4e");
      }

      // Doppelte glänzende Stahlläufe in Perspektive
      const bL = [[86, 114 + kickY], [122, 114 + kickY], [118, 158 + kickY], [82, 158 + kickY]];
      const bR = [[134, 114 + kickY], [170, 114 + kickY], [174, 158 + kickY], [138, 158 + kickY]];
      fillPoly(ctx, bL, makeLinGrad(ctx, 82, 114 + kickY, 122, 114 + kickY, ["#181c26", "#4d566b", "#bcc8de", "#68738c", "#181c26"]));
      strokePoly(ctx, bL, "#090b10", 2.5);
      fillPoly(ctx, bR, makeLinGrad(ctx, 134, 114 + kickY, 174, 114 + kickY, ["#181c26", "#4d566b", "#bcc8de", "#68738c", "#181c26"]));
      strokePoly(ctx, bR, "#090b10", 2.5);
      // Glanzstreifen auf beiden Läufen
      r(ctx, 94, 118 + kickY, 5, 36, "#eef4ff");
      r(ctx, 146, 118 + kickY, 5, 36, "#eef4ff");

      // Mündungsöffnungen (tiefes Schwarz mit Metallrand)
      ellipseFill(ctx, 104, 114 + kickY, 17, 6, 0, "#11141c");
      ellipseFill(ctx, 104, 114 + kickY, 13, 4, 0, "#040508");
      ellipseFill(ctx, 152, 114 + kickY, 17, 6, 0, "#11141c");
      ellipseFill(ctx, 152, 114 + kickY, 13, 4, 0, "#040508");

      // Laufschiene & goldene Visierperne mittig
      r(ctx, 122, 112 + kickY, 12, 44, "#1b1f2b");
      roundRectFill(ctx, 124, 105 + kickY, 8, 9, 3, makeLinGrad(ctx, 124, 105 + kickY, 132, 114 + kickY, ["#fff2a0", "#ffb800"]));

      // Bei Pump-Animation: ausgeworfene rote Schrotpatronen-Hülse rechts!
      if (mode === "pump") {
        ctx.save();
        ctx.translate(176, 126 + kickY);
        ctx.rotate(-0.45);
        hGradFill(ctx, -5, -13, 10, 22, ["#751018", "#e62c34", "#ff7878", "#751018"]);
        hGradFill(ctx, -5, 7, 10, 6, ["#996e14", "#ffe066", "#996e14"]);
        ctx.restore();
      }

      if (mode === "fire") {
        // Fliegende Hülse + doppelter gewaltiger Mündungsblitz
        drawMuzzleFlash(ctx, 128, 92, 64, 209);
      }
    }

    // 3. RPG RAKETENWERFER (256x256 — olivgrüner Panzerabwehr-Lauf, Zielfernrohr, Warnband & Blitz)
    function drawRPG(ctx, firing) {
      const kickY = firing ? -22 : 0;
      // Beide Arme & Milutin-Armbänder halten den schweren Lauf
      drawMuscularArm(ctx, 22, 178, 56, 78, false);
      drawMuscularArm(ctx, 178, 178, 56, 78, true);
      drawMilutinWristband(ctx, 38, 198, 52, 22);
      drawMilutinWristband(ctx, 166, 198, 52, 22);

      // Perspektivisch zulaufender olivgrüner Lauf
      const tubePts = [[92, 108 + kickY], [164, 108 + kickY], [182, 256], [74, 256]];
      fillPoly(ctx, tubePts, makeLinGrad(ctx, 74, 120 + kickY, 182, 120 + kickY, [
        [0, "#0e1c15"], [0.16, "#1e3d2d"], [0.34, "#498266"], [0.46, "#7ec2a0"], [0.58, "#396b50"], [0.82, "#1a3326"], [1, "#0a140f"]
      ]));
      strokePoly(ctx, tubePts, "#060c09", 3);

      // Mantelringe & Nieten
      [126, 160, 204].forEach((ry, idx) => {
        const inset = idx * 4;
        roundRectFill(ctx, 86 - inset, ry + kickY, 84 + inset * 2, 11, 3, makeLinGrad(ctx, 86 - inset, ry + kickY, 170 + inset, ry + 11 + kickY, ["#182e22", "#3a6b52", "#14261c"]));
        r(ctx, 92 - inset, ry + 2 + kickY, 72 + inset * 2, 2, "#7ec2a0");
        ellipseFill(ctx, 96 - inset, ry + 5.5 + kickY, 2.5, 2.5, 0, "#c8d2de");
        ellipseFill(ctx, 160 + inset, ry + 5.5 + kickY, 2.5, 2.5, 0, "#c8d2de");
      });

      // Gelb-schwarzes Warnband
      r(ctx, 86, 172 + kickY, 84, 22, "#ffb000");
      r(ctx, 86, 172 + kickY, 84, 3, "#ffe680");
      r(ctx, 86, 191 + kickY, 84, 3, "#8a5200");
      for (let wx = 92; wx < 168; wx += 16) {
        fillPoly(ctx, [[wx, 172 + kickY], [wx + 8, 172 + kickY], [wx + 3, 194 + kickY], [wx - 5, 194 + kickY]], "#111111");
      }

      // Massive Mündungskrone mit tiefer dunkler Mündung
      roundRectFill(ctx, 86, 98 + kickY, 84, 22, 5, makeLinGrad(ctx, 86, 98 + kickY, 170, 120 + kickY, ["#2e5441", "#14261c", "#0a120e"]));
      ellipseFill(ctx, 128, 105 + kickY, 30, 6, 0, "#040806");
      r(ctx, 98, 100 + kickY, 60, 2.5, "#5ea885");

      // Optisches Zielfernrohr mit verstellbaren Türmchen & mehrschichtiger blauer Glaslinse
      roundRectFill(ctx, 116, 114 + kickY, 24, 14, 3, "#2b3240");
      roundRectFill(ctx, 108, 78 + kickY, 40, 32, 6, makeLinGrad(ctx, 108, 78 + kickY, 148, 110 + kickY, ["#3d4657", "#141822"]));
      // Seiten-Verstelltürmchen
      roundRectFill(ctx, 100, 86 + kickY, 8, 14, 2, "#5c667a");
      roundRectFill(ctx, 148, 86 + kickY, 8, 14, 2, "#5c667a");
      // Mehrschichtige blau-grüne Zielfernrohr-Linse mit Reflex
      ellipseFill(ctx, 128, 94 + kickY, 14, 10, 0, "#002433");
      ellipseFill(ctx, 128, 94 + kickY, 11, 8, 0, makeRadGrad(ctx, 124, 91 + kickY, 2, 13, ["#ffffff", "#66e8ff", "#0088cc", "#003355"]));
      ellipseFill(ctx, 124, 91 + kickY, 5, 2.5, -0.25, "#ffffff");

      // Hände an den Seiten des Laufs
      drawMilutinHand(ctx, 76, 182 + kickY, 40, 46, false);
      drawMilutinHand(ctx, 180, 182 + kickY, 40, 46, true);

      if (firing) {
        // Gewaltiger Raketen-Abschussblitz + Druckwelle
        ellipseFill(ctx, 128, 86, 84, 64, 0, makeRadGrad(ctx, 128, 86, 8, 84, ["rgba(255,255,220,0.95)", "rgba(255,180,40,0.7)", "rgba(255,60,0,0)"]));
        drawMuzzleFlash(ctx, 128, 82, 66, 312);
      }
    }

    // 4. MIGHTY BOOT TRITT (256x256 — Milutin-3D-Kampfstiefel mit Stollensohle, Schnürsenkeln & Socken!)
    function drawBoot(ctx) {
      // Muskel-Unterschenkel dynamisch von unten
      drawMuscularArm(ctx, 68, 186, 120, 70, false);
      // Tennissocke mit zwei roten Streifen
      roundRectFill(ctx, 66, 166, 124, 42, 6, makeLinGrad(ctx, 66, 166, 190, 208, ["#ffffff", "#dce3ef", "#aeb8cc"]));
      r(ctx, 68, 174, 120, 5, "#cc2020");
      r(ctx, 68, 183, 120, 4, "#cc2020");

      // High-Top Kampfstiefel (perspektivische Sohle nach vorne!)
      // Roter Lederschaft
      const bootPts = [[68, 72], [188, 72], [198, 152], [180, 176], [76, 176], [58, 152]];
      fillPoly(ctx, bootPts, makeLinGrad(ctx, 58, 72, 198, 168, ["#ff5c5c", "#d42020", "#9c1212", "#5c0808"]));
      strokePoly(ctx, bootPts, "#1c0505", 3);

      // Glanzstreifen auf dem roten Leder
      roundRectFill(ctx, 78, 78, 26, 74, 6, "rgba(255,140,140,0.42)");

      // Weißes Zehenkappen-Leder (Toe Cap) mit Schattenkante & Naht
      roundRectFill(ctx, 74, 112, 108, 48, 12, makeLinGrad(ctx, 74, 112, 182, 160, ["#ffffff", "#e6ecf5", "#b8c2d4"]));
      ctx.strokeStyle = "#8c96ab";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Gekreuzte weiße Schnürsenkel & Metall-Ösen
      [82, 96].forEach((ly) => {
        ellipseFill(ctx, 94, ly + 4, 4, 4, 0, "#d8e0ed");
        ellipseFill(ctx, 162, ly + 4, 4, 4, 0, "#d8e0ed");
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(94, ly + 3); ctx.lineTo(162, ly + 9);
        ctx.moveTo(162, ly + 3); ctx.lineTo(94, ly + 9);
        ctx.stroke();
      });

      // Wuchtige weiße Zwischensohle & dunkles Stollenprofil unten
      roundRectFill(ctx, 56, 154, 144, 22, 6, makeLinGrad(ctx, 56, 154, 200, 176, ["#ffffff", "#d8e0ed", "#9aa5ba"]));
      r(ctx, 58, 165, 140, 4, "#d92626");
      roundRectFill(ctx, 52, 172, 152, 22, 5, makeLinGrad(ctx, 52, 172, 204, 194, ["#222630", "#0d0f15"]));
      // Stollen-Rillen unten an der Sohle
      for (let tx = 60; tx < 196; tx += 16) {
        r(ctx, tx, 175, 8, 16, "#383e4f");
      }
    }

    function mk(fn) {
      const c = makeCanvas(W, H);
      fn(makeCtx(c));
      return c;
    }

    return {
      pistol: {
        idle: mk((ctx) => drawPistol(ctx, false)),
        fire: mk((ctx) => drawPistol(ctx, true))
      },
      shotgun: {
        idle: mk((ctx) => drawShotgun(ctx, "idle")),
        fire: mk((ctx) => drawShotgun(ctx, "fire")),
        pump: mk((ctx) => drawShotgun(ctx, "pump"))
      },
      rpg: {
        idle: mk((ctx) => drawRPG(ctx, false)),
        fire: mk((ctx) => drawRPG(ctx, true))
      },
      boot: mk((ctx) => drawBoot(ctx))
    };
  }

  // ==================== MILUTIN-GESICHT IM HUD (80x64 — SCHÄRFER & NATÜRLICHE PROPORTIONEN!) ====================
  function buildMilutinFaces() {
    const W = FACE_W; // 80
    const H = FACE_H; // 64
    const faces = {};

    function drawFace(expr) {
      const c = makeCanvas(W, H);
      const ctx = makeCtx(c);

      // Hintergrund-Rahmen mit dezentem Verlauf
      r(ctx, 0, 0, W, H, "#171312");
      r(ctx, 3, 3, W - 6, H - 6, "#2a211e");
      r(ctx, 8, 6, W - 16, H - 12, "#332722");

      const isDead = expr === "dead";
      const isHurt = expr === "hurt" || expr === "low_hp";
      const isFire = expr === "fire";
      const isGrin = expr === "grin";

      // Hals & Nackenmuskeln
      r(ctx, 25, 48, 30, 16, isDead ? "#9e7058" : "#c98760");
      r(ctx, 31, 51, 18, 13, "#8a5237");
      r(ctx, 27, 49, 8, 15, isDead ? "#b07e66" : "#e8ab86");

      // Markantes Milutin-Gesicht (Wangenknochen, Kiefer, gespaltenes Kinn)
      r(ctx, 18, 14, 44, 36, isDead ? "#a6775e" : "#e6a680");
      r(ctx, 23, 48, 34, 10, isDead ? "#a6775e" : "#e6a680");
      r(ctx, 18, 17, 8, 32, isDead ? "#855c48" : "#bf7d58");
      r(ctx, 54, 17, 8, 32, isDead ? "#855c48" : "#bf7d58");
      r(ctx, 23, 50, 34, 4, "#9e6244");
      // Wangen-Highlights
      r(ctx, 26, 29, 11, 8, isDead ? "#b88a72" : "#f7be9b");
      r(ctx, 43, 29, 11, 8, isDead ? "#b88a72" : "#f7be9b");
      // Klassisches gespaltenes Milutin-Kinn
      r(ctx, 36, 51, 8, 5, "#8f5438");
      r(ctx, 28, 49, 7, 4, "#f7be9b");
      r(ctx, 45, 49, 7, 4, "#f7be9b");

      // Ikonischer blondierter Milutin Flat-Top mit Strähnen
      r(ctx, 15, 5, 50, 13, isDead ? "#8f7b38" : "#e3b83e");
      r(ctx, 19, 2, 42, 7, isDead ? "#b59f54" : "#ffe275");
      r(ctx, 22, 3, 36, 6, isDead ? "#c7b266" : "#fff099");
      r(ctx, 16, 7, 13, 7, isDead ? "#a6914a" : "#f5cb55");
      r(ctx, 51, 7, 13, 7, isDead ? "#a6914a" : "#f5cb55");
      r(ctx, 15, 16, 6, 8, "#8f6d1a");
      r(ctx, 59, 16, 6, 8, "#8f6d1a");
      // Einzelne Haar-Strähnen-Glanzlichter
      [23, 32, 40, 48, 55].forEach((hx) => r(ctx, hx, 3, 3, 6, "#fff7c8"));

      let eyeShift = 0;
      if (expr === "left") eyeShift = -5;
      if (expr === "right") eyeShift = 5;

      if (isDead) {
        // Coole schwarze Milutin-Sonnenbrille bei K.O.!
        r(ctx, 20, 22, 18, 12, "#0f0f12");
        r(ctx, 42, 22, 18, 12, "#0f0f12");
        r(ctx, 36, 24, 8, 4, "#0f0f12");
        r(ctx, 23, 24, 8, 4, "#58687d");
        r(ctx, 45, 24, 8, 4, "#58687d");
      } else {
        // Schatten unter Stirn & ausdrucksstarke Brauen
        r(ctx, 20 + eyeShift, 18, 40, 5, "rgba(85, 36, 16, 0.35)");
        if (isFire || isHurt) {
          r(ctx, 21 + eyeShift, 17, 14, 4, "#7c5a14");
          r(ctx, 45 + eyeShift, 17, 14, 4, "#7c5a14");
          r(ctx, 20 + eyeShift, 19, 6, 3, "#7c5a14");
          r(ctx, 54 + eyeShift, 19, 6, 3, "#7c5a14");
        } else {
          r(ctx, 21 + eyeShift, 17, 14, 3, "#946e1e");
          r(ctx, 45 + eyeShift, 17, 14, 3, "#946e1e");
        }
        // Augenweiß, blaue Iris, Pupille & Glanzpunkt
        r(ctx, 22 + eyeShift, 23, 12, 7, "#ffffff");
        r(ctx, 46 + eyeShift, 23, 12, 7, "#ffffff");
        r(ctx, 25 + eyeShift, 23, 6, 7, "#1b8fe8");
        r(ctx, 49 + eyeShift, 23, 6, 7, "#1b8fe8");
        r(ctx, 27 + eyeShift, 24, 3, 5, "#051326");
        r(ctx, 51 + eyeShift, 24, 3, 5, "#051326");
        r(ctx, 26 + eyeShift, 23, 2, 2, "#ffffff");
        r(ctx, 50 + eyeShift, 23, 2, 2, "#ffffff");
      }

      // Nase mit Licht & Schatten
      r(ctx, 37, 27, 7, 10, "#f7be9b");
      r(ctx, 33, 36, 14, 4, "#a86847");

      // Mund
      if (isGrin) {
        r(ctx, 25, 42, 30, 8, "#6e1c1c");
        r(ctx, 27, 42, 26, 6, "#ffffff");
      } else if (isFire) {
        r(ctx, 26, 43, 28, 6, "#ffffff");
        r(ctx, 26, 46, 28, 2, "#2b0d0d");
      } else if (isHurt) {
        r(ctx, 28, 42, 24, 8, "#3b0d12");
        r(ctx, 30, 42, 20, 4, "#ffffff");
      } else if (isDead) {
        r(ctx, 29, 45, 22, 4, "#3b0d12");
      } else {
        // Selbstbewusstes Milutin-Lächeln
        r(ctx, 26, 43, 28, 5, "#7a3626");
        r(ctx, 28, 43, 24, 3, "#ffffff");
      }

      // Blutdetails bei Schaden / wenig HP
      if (expr === "hurt") {
        r(ctx, 18, 25, 8, 13, "#cc111f");
        r(ctx, 54, 16, 8, 12, "#cc111f");
        r(ctx, 20, 27, 3, 8, "#ff5252");
        r(ctx, 56, 18, 3, 6, "#ff5252");
      } else if (expr === "low_hp" || isDead) {
        r(ctx, 16, 15, 10, 26, "#a80c1a");
        r(ctx, 54, 15, 10, 28, "#a80c1a");
        r(ctx, 29, 47, 12, 10, "#a80c1a");
        r(ctx, 18, 17, 4, 11, "#ff2638");
        r(ctx, 56, 19, 4, 12, "#ff2638");
      }

      return c;
    }

    ["center", "left", "right", "hurt", "low_hp", "fire", "dead", "grin"].forEach((expr) => {
      faces[expr] = drawFace(expr);
    });
    return faces;
  }

  let cached = null;
  let sharedFloors = null;
  let sharedWeapons = null;
  let sharedFaces = null;
  const wallCacheByLang = {};
  const spriteCacheByLang = {};
  let cachedLang = null;

  function resolveLang(lang) {
    if (lang === "sr" || lang === "en") return lang;
    if (window.MilutinI18n && typeof window.MilutinI18n.getLanguage === "function") {
      return window.MilutinI18n.getLanguage();
    }
    return "sr";
  }

  function init(lang) {
    const activeLang = resolveLang(lang);
    if (!sharedFloors) sharedFloors = buildFloorCeilTextures();
    if (!sharedWeapons) sharedWeapons = buildWeapons();
    if (!sharedFaces) sharedFaces = buildMilutinFaces();

    if (!wallCacheByLang[activeLang]) wallCacheByLang[activeLang] = buildWallTextures(activeLang);
    if (!spriteCacheByLang[activeLang]) spriteCacheByLang[activeLang] = buildSprites(activeLang);

    if (!cached) {
      cached = {
        walls: wallCacheByLang[activeLang],
        floors: sharedFloors,
        sprites: spriteCacheByLang[activeLang],
        weapons: sharedWeapons,
        faces: sharedFaces,
        lang: activeLang
      };
      cachedLang = activeLang;
    } else if (cachedLang !== activeLang) {
      cached.walls = wallCacheByLang[activeLang];
      cached.sprites = spriteCacheByLang[activeLang];
      cached.lang = activeLang;
      cachedLang = activeLang;
    }
    return cached;
  }

  function setLanguage(lang) {
    return init(lang);
  }

  return {
    init,
    setLanguage,
    TEX_SIZE,
    SPRITE_SIZE,
    WEAPON_W,
    WEAPON_H,
    FACE_W,
    FACE_H
  };
})();
