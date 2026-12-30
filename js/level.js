// Level-Definitionen für MILUTIN 3D Browser Edition:
// - E1L1: TOXIC DEPOT (26x26, 12 Gegner, 3 Secrets)
// - E1L2: ALIEN REACTOR (34x32, 20 Gegner, 4 Secrets, Blaue & Rote Keycard)
window.MilutinLevel = (function () {
  const LEVEL_CATALOG = [
    { id: 1, code: "E1L1", size: "26×26", desc: "Industrijsko skladište & boss reaktora" },
    { id: 2, code: "E1L2", size: "34×32", desc: "Velika turbinska hala, dve kartice & vanzemaljski dom" }
  ];

  function getLocalizedLevelText(id, fallbackTitle, fallbackName) {
    if (window.MilutinI18n && typeof window.MilutinI18n.getLevelMeta === "function") {
      const meta = window.MilutinI18n.getLevelMeta(id);
      return { title: meta.title, name: meta.name };
    }
    return { title: fallbackTitle, name: fallbackName };
  }

  // Wandcodes:
  // 0 = frei, 1 = Beton+Neon, 2 = Alien/Tech, 3 = Hazard-Säule,
  // 4 = Security (Rot), 5 = EXIT-Wand, 6 = Neon-Ziegel, 7 = Geheimwand,
  // 8 = Normale Tür, 9 = Blaue Keycard-Tür, 10 = Geheimtür,
  // 11 = BIOHAZARD/TOXIC-Schild, 12 = SECURITY-Schild, 13 = BLUE-KEY-Schild,
  // 14 = Industrie-Rohr-/Lüftungswand, 15 = REACTOR CORE Wand,
  // 16 = Rote Keycard-Tür, 17 = ALIEN-HIVE-Wand, 18 = TURBINEN-HV-Wand, 19 = RED-KEY-Schild

  function buildGridArrays(mapW, mapH) {
    const grid = [];
    const floorMap = [];
    const ceilMap = [];
    const lightMap = [];
    for (let y = 0; y < mapH; y++) {
      grid[y] = new Array(mapW).fill(1);
      floorMap[y] = new Array(mapW).fill(0);
      ceilMap[y] = new Array(mapW).fill(0);
      lightMap[y] = new Array(mapW).fill(1.0);
    }
    function fillRect(x1, y1, x2, y2, wall, floor, ceil, light) {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          grid[y][x] = wall;
          if (floor !== undefined) floorMap[y][x] = floor;
          if (ceil !== undefined) ceilMap[y][x] = ceil;
          if (light !== undefined) lightMap[y][x] = light;
        }
      }
    }
    return { grid, floorMap, ceilMap, lightMap, fillRect };
  }

  // ==================== LEVEL 1: E1L1 — TOXIC DEPOT (26x26) ====================
  function createLevel1() {
    const MAP_W = 26;
    const MAP_H = 26;
    const { grid, floorMap, ceilMap, lightMap, fillRect } = buildGridArrays(MAP_W, MAP_H);

    fillRect(0, 0, MAP_W - 1, MAP_H - 1, 1, 0, 0, 1.0);

    // 1. BOSS- & REACTOR-RAUM (Norden, x=1..11, y=1..6)
    fillRect(0, 0, 12, 7, 2, 2, 1, 0.96);
    fillRect(1, 1, 11, 6, 0, 2, 1, 1.02);
    grid[0][5] = 5; grid[0][6] = 5; grid[0][7] = 5;
    grid[0][2] = 15; grid[0][10] = 15;
    grid[2][0] = 15; grid[4][0] = 15;
    grid[2][12] = 15; grid[4][12] = 15;
    grid[3][3] = 3; grid[3][9] = 3; grid[5][3] = 3; grid[5][9] = 3;

    // 2. AIRLOCK / VORHALLE VOR BLAUER TÜR (x=4..8, y=8..10)
    fillRect(3, 7, 9, 10, 3, 0, 0, 0.95);
    fillRect(4, 8, 8, 10, 0, 0, 0, 1.03);
    fillRect(5, 10, 7, 11, 0, 0, 0, 1.02);
    grid[7][6] = 9; grid[7][5] = 13; grid[7][7] = 13;
    grid[9][3] = 14; grid[9][9] = 14;

    // 3. HAUPTHALLE (Toxic Loading Bay, x=1..10, y=11..17)
    fillRect(0, 10, 11, 18, 1, 0, 0, 1.02);
    fillRect(1, 11, 10, 17, 0, 0, 0, 1.04);
    fillRect(4, 12, 8, 16, 0, 2, 0, 1.04);
    fillRect(5, 10, 7, 11, 0, 0, 0, 1.03);
    grid[13][0] = 11; grid[15][0] = 11;
    grid[12][3] = 14; grid[16][3] = 14;
    grid[14][11] = 8; grid[13][11] = 12; grid[15][11] = 12;
    grid[17][5] = 11; grid[17][7] = 11;
    grid[18][3] = 8; grid[18][2] = 14; grid[18][4] = 14;
    grid[13][4] = 3; grid[13][8] = 3; grid[15][6] = 3;

    // 4. STARTBEREICH (Neo Alley, x=1..6, y=19..23)
    fillRect(0, 18, 7, MAP_H - 1, 6, 1, 0, 0.96);
    fillRect(1, 19, 6, 23, 0, 1, 0, 1.02);
    grid[18][3] = 8; grid[18][2] = 14; grid[18][4] = 14;
    grid[21][7] = 10; grid[20][7] = 14; grid[22][7] = 14;
    grid[24][3] = 14; grid[24][5] = 11;

    // 5. GEHEIMRAUM #1 (Secret Armory, x=8..12, y=19..23)
    fillRect(7, 18, 13, MAP_H - 1, 7, 2, 1, 0.92);
    fillRect(8, 19, 12, 23, 0, 2, 1, 1.05);
    grid[21][7] = 10; grid[20][8] = 15; grid[20][12] = 15;

    // 6. SECURITY BEREICH (Osten, x=12..23, y=11..17)
    fillRect(11, 10, MAP_W - 1, 18, 4, 0, 0, 0.96);
    fillRect(12, 11, 16, 17, 0, 0, 0, 0.96);
    fillRect(18, 11, 23, 17, 0, 0, 0, 1.02);
    fillRect(20, 12, 23, 15, 0, 2, 0, 1.02);
    grid[11][17] = 12; grid[12][17] = 12;
    grid[13][17] = 0; grid[14][17] = 0; grid[15][17] = 0;
    grid[16][17] = 12; grid[17][17] = 12;
    grid[14][11] = 8; grid[11][11] = 12; grid[17][11] = 12;
    grid[12][14] = 11; grid[12][22] = 13; grid[14][24] = 12;
    grid[13][14] = 3; grid[16][15] = 3; grid[15][20] = 3;
    grid[10][14] = 10; grid[11][14] = 0;

    // 7. GEHEIMRAUM #2 (Security Depot, Südosten x=18..23, y=19..23)
    fillRect(17, 18, MAP_W - 1, MAP_H - 1, 7, 2, 1, 0.94);
    fillRect(18, 19, 23, 23, 0, 2, 1, 1.05);
    grid[18][20] = 10; grid[18][19] = 14; grid[18][21] = 14;
    grid[24][20] = 15; grid[24][22] = 15;

    // 8. GEHEIMRAUM #3 (Reactor Vault, Nordosten x=13..16, y=2..9)
    fillRect(12, 1, 17, 10, 15, 2, 1, 0.96);
    fillRect(13, 2, 16, 9, 0, 2, 1, 1.04);
    grid[10][14] = 10; grid[9][14] = 0;
    grid[1][14] = 15; grid[1][15] = 15; grid[5][12] = 2; grid[5][17] = 15;

    const doors = [
      { x: 3, y: 18, type: "normal", open: 0, state: "closed", timer: 0, autoClose: true },
      { x: 11, y: 14, type: "normal", open: 0, state: "closed", timer: 0, autoClose: true },
      { x: 6, y: 7, type: "blue", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 7, y: 21, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 20, y: 18, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 14, y: 10, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false }
    ];

    const playerStart = { x: 3.5, y: 21.6, dir: -Math.PI / 2 };

    const enemies = [
      { type: "trooper", x: 3.4, y: 19.5 },
      { type: "trooper", x: 5.4, y: 14.4 },
      { type: "trooper", x: 9.0, y: 12.2 },
      { type: "pigcop", x: 6.5, y: 12.4 },
      { type: "pigcop", x: 15.2, y: 14.4 },
      { type: "trooper", x: 13.6, y: 12.2 },
      { type: "pigcop", x: 21.4, y: 15.6 },
      { type: "trooper", x: 19.4, y: 12.2 },
      { type: "trooper", x: 14.8, y: 4.2 },
      { type: "trooper", x: 2.6, y: 2.6 },
      { type: "trooper", x: 9.6, y: 2.6 },
      { type: "boss", x: 6.0, y: 3.2 }
    ];

    const objects = [
      { type: "toilet", x: 1.8, y: 20.4, interactable: true, used: false },
      { type: "jukebox", x: 5.6, y: 20.8, interactable: true, used: false },
      { type: "barrel", x: 4.8, y: 19.4, hp: 25 },
      { type: "crate", x: 1.8, y: 19.4, hp: 20, drop: "shells" },
      { type: "toxic_barrel", x: 5.8, y: 22.8, hp: 25, toxic: true },
      { type: "generator", x: 1.6, y: 15.6, emitsSparks: true },
      { type: "barrel", x: 5.5, y: 13.2, hp: 25 },
      { type: "barrel", x: 7.4, y: 14.6, hp: 25 },
      { type: "barrel", x: 8.6, y: 12.0, hp: 25 },
      { type: "toxic_barrel", x: 1.8, y: 12.2, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 9.2, y: 16.4, hp: 25, toxic: true },
      { type: "crate", x: 1.8, y: 13.8, hp: 20, drop: "shells" },
      { type: "crate", x: 9.4, y: 14.2, hp: 20, drop: "medkit" },
      { type: "console", x: 12.8, y: 16.4, interactable: true, active: false, id: "security_console" },
      { type: "generator", x: 15.6, y: 17.3, emitsSparks: true },
      { type: "barrel", x: 15.2, y: 13.0, hp: 25 },
      { type: "toxic_barrel", x: 12.8, y: 12.4, hp: 25, toxic: true },
      { type: "barrel", x: 19.2, y: 13.4, hp: 25 },
      { type: "toxic_barrel", x: 22.6, y: 16.2, hp: 25, toxic: true },
      { type: "crate", x: 22.6, y: 14.6, hp: 20, drop: "shells" },
      { type: "crate", x: 22.4, y: 11.6, hp: 20, drop: "medkit" },
      { type: "console", x: 11.8, y: 20.0, interactable: true, active: false, id: "secret_console" },
      { type: "barrel", x: 11.8, y: 22.8, hp: 25 },
      { type: "generator", x: 22.6, y: 20.0, emitsSparks: true },
      { type: "console", x: 18.8, y: 22.6, interactable: true, active: false, id: "depot_console" },
      { type: "crate", x: 22.6, y: 22.6, hp: 20, drop: "rockets" },
      { type: "toxic_barrel", x: 15.8, y: 2.8, hp: 25, toxic: true },
      { type: "generator", x: 13.6, y: 2.8, emitsSparks: true },
      { type: "toxic_barrel", x: 1.8, y: 4.2, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 10.2, y: 4.2, hp: 25, toxic: true },
      { type: "barrel", x: 2.4, y: 2.4, hp: 25 },
      { type: "barrel", x: 9.6, y: 2.4, hp: 25 },
      { type: "exit_terminal", x: 6.0, y: 1.6, interactable: true }
    ];

    const pickups = [
      { type: "shotgun", x: 3.5, y: 15.6 },
      { type: "shells", x: 4.5, y: 15.6, amount: 12 },
      { type: "medkit", x: 1.8, y: 11.8, amount: 25 },
      { type: "armor", x: 9.4, y: 16.4, amount: 50 },
      { type: "shells", x: 5.2, y: 16.5, amount: 8 },
      { type: "medkit", x: 4.6, y: 8.6, amount: 25 },
      { type: "shells", x: 8.2, y: 8.6, amount: 12 },
      { type: "medkit", x: 12.8, y: 11.8, amount: 25 },
      { type: "shells", x: 15.8, y: 15.6, amount: 12 },
      { type: "blue_keycard", x: 22.2, y: 13.2 },
      { type: "shells", x: 20.2, y: 11.8, amount: 12 },
      { type: "medkit", x: 18.8, y: 16.4, amount: 25 },
      { type: "rpg", x: 10.0, y: 21.2 },
      { type: "rockets", x: 11.2, y: 21.2, amount: 5 },
      { type: "rockets", x: 11.2, y: 20.2, amount: 5 },
      { type: "armor", x: 9.0, y: 20.0, amount: 50 },
      { type: "medkit", x: 9.0, y: 22.6, amount: 25 },
      { type: "armor", x: 19.2, y: 20.0, amount: 50 },
      { type: "rockets", x: 20.6, y: 21.2, amount: 6 },
      { type: "shells", x: 20.6, y: 22.6, amount: 16 },
      { type: "medkit", x: 19.2, y: 22.6, amount: 25 },
      { type: "armor", x: 14.8, y: 7.4, amount: 50 },
      { type: "rockets", x: 14.2, y: 5.8, amount: 6 },
      { type: "rockets", x: 15.4, y: 5.8, amount: 4 },
      { type: "medkit", x: 13.8, y: 8.4, amount: 25 },
      { type: "shells", x: 5.0, y: 5.4, amount: 12 },
      { type: "medkit", x: 8.0, y: 5.4, amount: 25 },
      { type: "armor", x: 1.8, y: 1.8, amount: 50 }
    ];

    const staticLights = [
      { x: 2.2, y: 20.2, z: 0.5, radius: 3.8, r: 255, g: 65, b: 175, intensity: 0.74, pulseSpeed: 2.2 },
      { x: 5.2, y: 20.2, z: 0.5, radius: 3.6, r: 45, g: 215, b: 255, intensity: 0.68, pulseSpeed: 1.7 },
      { x: 5.8, y: 22.8, z: 0.45, radius: 3.2, r: 50, g: 255, b: 100, intensity: 0.72, pulseSpeed: 3.1 },
      { x: 5.5, y: 14.2, z: 0.85, radius: 5.2, r: 235, g: 245, b: 255, intensity: 0.74 },
      { x: 4.0, y: 12.4, z: 0.6, radius: 3.8, r: 255, g: 195, b: 120, intensity: 0.54 },
      { x: 8.2, y: 12.4, z: 0.6, radius: 3.8, r: 90, g: 220, b: 255, intensity: 0.58 },
      { x: 1.8, y: 12.2, z: 0.45, radius: 3.4, r: 50, g: 255, b: 95, intensity: 0.74, pulseSpeed: 3.4 },
      { x: 9.2, y: 16.4, z: 0.45, radius: 3.4, r: 50, g: 255, b: 95, intensity: 0.74, pulseSpeed: 2.9 },
      { x: 6.0, y: 8.0, z: 0.55, radius: 3.5, r: 30, g: 180, b: 255, intensity: 0.82, pulseSpeed: 3.0 },
      { x: 14.2, y: 14.0, z: 0.75, radius: 4.8, r: 255, g: 42, b: 42, intensity: 0.84, pulseSpeed: 5.2, alarmOnly: true },
      { x: 21.0, y: 13.8, z: 0.75, radius: 4.8, r: 255, g: 42, b: 42, intensity: 0.86, pulseSpeed: 5.2, alarmOnly: true },
      { x: 14.5, y: 14.0, z: 0.85, radius: 5.2, r: 210, g: 235, b: 255, intensity: 0.74, alarmOffOnly: true },
      { x: 21.0, y: 13.8, z: 0.85, radius: 5.2, r: 210, g: 235, b: 255, intensity: 0.76, alarmOffOnly: true },
      { x: 22.6, y: 16.2, z: 0.45, radius: 3.2, r: 50, g: 255, b: 95, intensity: 0.72, pulseSpeed: 3.2 },
      { x: 22.2, y: 13.2, z: 0.35, radius: 3.0, r: 0, g: 200, b: 255, intensity: 0.95, keycardGlow: true },
      { x: 10.2, y: 21.0, z: 0.65, radius: 4.0, r: 255, g: 195, b: 70, intensity: 0.84, pulseSpeed: 2.6 },
      { x: 20.8, y: 21.2, z: 0.65, radius: 4.0, r: 65, g: 220, b: 255, intensity: 0.82, pulseSpeed: 2.4 },
      { x: 14.8, y: 5.2, z: 0.7, radius: 4.8, r: 40, g: 255, b: 125, intensity: 0.9, pulseSpeed: 3.1 },
      { x: 3.0, y: 2.8, z: 0.7, radius: 4.4, r: 45, g: 255, b: 115, intensity: 0.78, pulseSpeed: 2.2, reactorLight: true },
      { x: 9.0, y: 2.8, z: 0.7, radius: 4.4, r: 45, g: 255, b: 115, intensity: 0.78, pulseSpeed: 2.2, reactorLight: true },
      { x: 6.0, y: 1.6, z: 0.6, radius: 3.8, r: 60, g: 255, b: 130, intensity: 0.9, pulseSpeed: 3.4 },
      { x: 1.8, y: 4.2, z: 0.45, radius: 3.2, r: 50, g: 255, b: 95, intensity: 0.72, pulseSpeed: 3.3 },
      { x: 10.2, y: 4.2, z: 0.45, radius: 3.2, r: 50, g: 255, b: 95, intensity: 0.72, pulseSpeed: 3.3 }
    ];

    const ambientVents = [
      { x: 14.8, y: 2.4, color: "#38ff88", z: 0.35, vz: 0.9, spread: 1.4 },
      { x: 6.0, y: 1.8, color: "#44ff99", z: 0.25, vz: 0.8, spread: 2.2 },
      { x: 3.0, y: 2.2, color: "#33ee88", z: 0.3, vz: 0.85, spread: 1.0 },
      { x: 9.0, y: 2.2, color: "#33ee88", z: 0.3, vz: 0.85, spread: 1.0 }
    ];

    const locMeta = getLocalizedLevelText(1, "TOKSIČNO SKLADIŠTE", "E1L1: TOKSIČNO SKLADIŠTE");
    return {
      id: 1,
      code: "E1L1",
      title: locMeta.title,
      name: locMeta.name,
      mapW: MAP_W,
      mapH: MAP_H,
      grid,
      floorMap,
      ceilMap,
      lightMap,
      doors,
      staticLights,
      ambientVents,
      alarmZone: { x1: 9.5, y1: 7.0, x2: 24.0, y2: 18.0, lights: [{ x: 14.2, y: 14.0 }, { x: 21.0, y: 13.8 }] },
      bossArena: { x1: 1.0, y1: 1.0, x2: 11.5, y2: 6.8 },
      previewCam: { x: 3.2, y: 13.8, dir: -Math.PI / 2 },
      playerStart,
      enemies,
      objects,
      pickups,
      secretsTotal: 3,
      stats: {
        kills: 0,
        totalKills: enemies.length,
        secrets: 0,
        totalSecrets: 3,
        items: 0,
        totalItems: pickups.length,
        timeElapsed: 0
      }
    };
  }

  // ==================== LEVEL 2: E1L2 — ALIEN REACTOR (34x32, GROSS & VERZWEIGT!) ====================
  function createLevel2() {
    const MAP_W = 34;
    const MAP_H = 32;
    const { grid, floorMap, ceilMap, lightMap, fillRect } = buildGridArrays(MAP_W, MAP_H);

    // Standard-Außenhülle: Industrie-Beton
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, 1, 0, 0, 1.0);

    // --- 1. START-LADEDOCK / NEON-HOF (Südwesten, x=1..9, y=25..29) ---
    fillRect(0, 24, 10, 30, 6, 1, 0, 0.96);
    fillRect(1, 25, 9, 29, 0, 1, 0, 1.03);
    grid[30][5] = 11; grid[30][7] = 14; grid[25][1] = 14; grid[29][0] = 14;

    // --- SECRET #1: NEO ARSENAL (x=11..14, y=25..29) ---
    fillRect(10, 24, 15, 30, 7, 2, 1, 0.92);
    fillRect(11, 25, 14, 29, 0, 2, 1, 1.06);
    grid[30][12] = 15; grid[30][13] = 15;

    // --- 2. RIESIGE TURBINENHALLE / MASCHINENRAUM (West-Mitte, x=2..13, y=13..23) ---
    fillRect(1, 11, 14, 24, 18, 0, 0, 0.98);
    fillRect(2, 13, 13, 23, 0, 0, 0, 1.04);
    fillRect(4, 15, 11, 21, 0, 2, 0, 1.04);
    grid[18][0] = 18; grid[21][0] = 18;
    grid[15][1] = 14; grid[20][1] = 11;
    grid[23][9] = 18; grid[23][12] = 11;
    grid[13][1] = 18; grid[13][12] = 18;
    // 4 Hazard-Säulen in der großen Turbinenhalle
    grid[16][5] = 3; grid[16][10] = 3;
    grid[21][5] = 3; grid[21][10] = 3;

    // --- 3. ZENTRALES SICHERHEITS-HAUPTQUARTIER (Zentrum, x=15..22, y=13..22) ---
    fillRect(14, 11, 23, 23, 4, 0, 0, 0.98);
    fillRect(15, 13, 22, 22, 0, 0, 0, 1.0);
    fillRect(17, 15, 20, 20, 0, 2, 0, 1.0);
    grid[12][16] = 12; grid[12][21] = 15;
    grid[16][18] = 3; grid[20][19] = 3;

    // --- 4. OST-COMMAND & BLAUER KEYCARD-TRESOR (Osten, x=24..31, y=13..22) ---
    fillRect(23, 11, MAP_W - 1, 23, 4, 0, 0, 0.98);
    fillRect(24, 13, 31, 22, 0, 0, 0, 1.02);
    fillRect(27, 15, 31, 20, 0, 2, 0, 1.03);
    grid[14][33] = 12; grid[18][33] = 12;
    grid[13][26] = 13; grid[13][29] = 13;
    grid[15][26] = 3; grid[15][29] = 3; grid[19][27] = 3;

    // --- 5. SÜDOST-KÜHLWERK / TOXIC-LABOR (x=16..23, y=25..29) ---
    fillRect(15, 24, 24, 30, 11, 2, 0, 0.96);
    fillRect(16, 25, 23, 29, 0, 2, 0, 1.03);
    grid[30][18] = 11; grid[30][22] = 14;

    // --- SECRET #2: SECURITY WAR DEPOT (Südost-Ecke, x=26..31, y=25..29) ---
    fillRect(25, 24, MAP_W - 1, MAP_H - 1, 7, 2, 1, 0.94);
    fillRect(26, 25, 31, 29, 0, 2, 1, 1.06);
    grid[30][28] = 15; grid[30][30] = 15;

    // --- 6. NW-FORSCHUNGSREAKTOR & ROTES KEYCARD-GEWÖLBE (x=2..13, y=2..10) ---
    fillRect(1, 1, 14, 11, 15, 2, 1, 0.98);
    fillRect(2, 2, 13, 10, 0, 2, 1, 1.04);
    fillRect(9, 2, 13, 5, 0, 3, 1, 1.04);
    grid[2][9] = 15; grid[2][12] = 17; grid[10][12] = 15;
    grid[7][8] = 3; grid[8][11] = 3;

    // --- SECRET #3: ALIEN BIO-VAULT (Nordwest-Ecke, x=2..5, y=2..5) ---
    fillRect(1, 1, 6, 6, 17, 3, 1, 0.92);
    fillRect(2, 2, 5, 5, 0, 3, 1, 1.06);
    grid[6][2] = 15; grid[6][4] = 15; grid[6][5] = 15;

    // --- 7. NORD-ZITADELLE / VORHALLE VOR DEM ALIEN REACTOR DOM (x=15..22, y=6..10) ---
    fillRect(14, 5, 23, 12, 15, 2, 1, 1.0);
    fillRect(15, 6, 22, 10, 0, 2, 1, 1.04);
    grid[8][17] = 3; grid[8][21] = 3;

    // --- SECRET #4: OVERSEER'S VAULT (Norden-Mitte, x=15..21, y=1..4) ---
    fillRect(14, 0, 22, 5, 7, 2, 1, 0.94);
    fillRect(15, 1, 21, 4, 0, 2, 1, 1.06);
    grid[0][16] = 15; grid[0][20] = 15;

    // --- 8. ALIEN REACTOR DOM — FINALE BOSS-ARENA (Nordosten, x=24..31, y=2..10) ---
    fillRect(23, 1, MAP_W - 1, 11, 17, 3, 1, 0.98);
    fillRect(24, 2, 31, 10, 0, 3, 1, 1.05);
    grid[5][33] = 5; grid[6][33] = 5; grid[7][33] = 5;
    grid[3][33] = 15; grid[9][33] = 15;
    grid[1][26] = 15; grid[1][29] = 15;
    grid[11][26] = 15; grid[11][29] = 17;
    grid[4][26] = 3; grid[4][29] = 3;
    grid[8][26] = 3; grid[8][29] = 3;

    // ==================== ALLE TÜREN & DURCHGÄNGE (ÜBERSCHREIBSICHER NACH ALLEN RÄUMEN!) ====================
    // Start-Ladedock -> Turbinenhalle (offener Durchgang im Süden)
    fillRect(3, 24, 5, 25, 0, 1, 0, 1.03);
    grid[24][2] = 14; grid[24][6] = 11;

    // Secret #1 (Neo Arsenal) Geheimtür von Start-Ladedock bei (10, 27)
    grid[27][10] = 10; grid[26][10] = 14; grid[28][10] = 14;

    // Turbinenhalle -> NW-Forschungsreaktor: Blaue Keycard-Tür bei (7, 12) + Durchgang (7, 11) frei!
    grid[12][7] = 9; grid[12][6] = 13; grid[12][8] = 13;
    grid[11][7] = 0; grid[11][6] = 13; grid[11][8] = 13;

    // Turbinenhalle -> Sicherheits-HQ: Normale Tür bei (14, 17)
    grid[17][14] = 8; grid[16][14] = 12; grid[18][14] = 12;

    // Sicherheits-HQ -> Nord-Zitadelle (offener Korridor x=17..20, y=11..12)
    fillRect(17, 11, 20, 12, 0, 2, 1, 1.02);
    grid[11][16] = 12; grid[11][21] = 15;

    // Sicherheits-HQ -> Ost-Tresor (offener Durchgang x=23, y=16..18)
    grid[16][23] = 0; grid[17][23] = 0; grid[18][23] = 0;
    grid[15][23] = 12; grid[19][23] = 12;

    // Sicherheits-HQ -> Südost-Kühlwerk: Normale Tür bei (20, 24) direkt ins Kühlwerk (y=25)!
    grid[23][20] = 0;
    grid[24][20] = 8; grid[24][19] = 11; grid[24][21] = 14;
    grid[23][19] = 11; grid[23][21] = 14;

    // Secret #2 (Security War Depot) Geheimtür vom Ost-Tresor bei (28, 23)
    grid[23][28] = 10; grid[23][27] = 14; grid[23][29] = 14;
    grid[24][28] = 0;

    // Secret #3 (Alien Bio-Vault) Geheimtür vom NW-Forschungsreaktor bei (6, 4)
    grid[4][6] = 10; grid[4][5] = 0; grid[4][7] = 0;

    // Secret #4 (Overseer's Vault) Geheimtür von der Nord-Zitadelle bei (18, 5)
    grid[5][18] = 10; grid[5][17] = 15; grid[5][19] = 15;

    // Nord-Zitadelle -> Alien Reactor Dom: Rote Keycard-Tür bei (23, 8)
    grid[8][23] = 16; grid[7][23] = 19; grid[9][23] = 19;

    // Alle Türen (8 Türen insgesamt: 2 normal, 1 blau, 1 rot, 4 Geheimtüren!)
    const doors = [
      { x: 14, y: 17, type: "normal", open: 0, state: "closed", timer: 0, autoClose: true },
      { x: 20, y: 24, type: "normal", open: 0, state: "closed", timer: 0, autoClose: true },
      { x: 7, y: 12, type: "blue", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 23, y: 8, type: "red", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 10, y: 27, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 28, y: 23, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 6, y: 4, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 18, y: 5, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false }
    ];

    // Spieler-Startposition im weiten Neon-Hof / Ladedock (Blick nach Norden in die große Turbinenhalle!)
    const playerStart = { x: 4.5, y: 28.4, dir: -Math.PI / 2 };

    // 22 Gegner (klug über alle 8 Sektoren + Boss-Arena verteilt!)
    const enemies = [
      // 1. Start-Ladedock (sofort Action im Blickfeld!)
      { type: "trooper", x: 4.5, y: 26.2 },
      { type: "pigcop", x: 8.2, y: 27.4 },

      // 2. Riesige Turbinenhalle (4 Gegner zwischen den 4 Säulen)
      { type: "trooper", x: 6.2, y: 19.2 },
      { type: "trooper", x: 11.2, y: 17.8 },
      { type: "pigcop", x: 8.4, y: 20.5 },
      { type: "pigcop", x: 4.0, y: 14.8 },

      // 3. Zentrales Sicherheits-Hauptquartier (3 Gegner)
      { type: "pigcop", x: 17.2, y: 18.2 },
      { type: "trooper", x: 21.0, y: 15.0 },
      { type: "trooper", x: 19.2, y: 14.2 },

      // 4. Ost-Command & Blauer Keycard-Tresor (3 Gegner bewachen die Blaue Keycard)
      { type: "pigcop", x: 29.6, y: 17.2 },
      { type: "pigcop", x: 25.4, y: 18.8 },
      { type: "trooper", x: 28.2, y: 14.2 },

      // 5. Südost-Kühlwerk / Toxic-Labor (3 Gegner)
      { type: "pigcop", x: 18.2, y: 27.2 },
      { type: "trooper", x: 21.8, y: 27.4 },
      { type: "trooper", x: 20.2, y: 25.8 },

      // 6. NW-Forschungsreaktor & Rotes Keycard-Gewölbe (2 Wachen an der Roten Keycard)
      { type: "pigcop", x: 10.2, y: 4.2 },
      { type: "trooper", x: 8.2, y: 3.2 },

      // 7. Nord-Zitadelle / Vorhalle vor dem Alien Reactor Dom (2 Torwächter)
      { type: "trooper", x: 16.2, y: 7.4 },
      { type: "pigcop", x: 20.4, y: 7.2 },

      // 8. Alien Reactor Dom — Finale Boss-Arena (2 Leibwächter + neuer 3-Phasen-Endboss ALIEN OVERLORD!)
      { type: "trooper", x: 25.4, y: 3.2 },
      { type: "trooper", x: 25.4, y: 9.2 },
      { type: "overlord", x: 28.2, y: 5.8, hp: 420, scale: 1.26 }
    ];

    // 49 Objekte & interaktive Dinge
    const objects = [
      // Start-Ladedock (inkl. Milutin-3D-Klo, Jukebox, Generator, Fässern)
      { type: "toilet", x: 1.8, y: 26.2, interactable: true, used: false },
      { type: "jukebox", x: 8.2, y: 28.4, interactable: true, used: false },
      { type: "crate", x: 2.0, y: 27.8, hp: 20, drop: "shells" },
      { type: "barrel", x: 6.4, y: 26.4, hp: 25 },
      { type: "toxic_barrel", x: 1.8, y: 28.8, hp: 25, toxic: true },
      { type: "generator", x: 9.2, y: 25.6, emitsSparks: true },

      // Secret #1 (Neo Arsenal)
      { type: "crate", x: 13.6, y: 28.6, hp: 20, drop: "rockets" },
      { type: "barrel", x: 13.6, y: 25.8, hp: 25 },

      // Riesige Turbinenhalle (Generatoren, Fässer, Toxic-Fässer, Kisten)
      { type: "generator", x: 2.6, y: 22.4, emitsSparks: true },
      { type: "generator", x: 12.2, y: 14.0, emitsSparks: true },
      { type: "barrel", x: 4.2, y: 16.2, hp: 25 },
      { type: "barrel", x: 11.4, y: 20.4, hp: 25 },
      { type: "toxic_barrel", x: 2.8, y: 14.4, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 12.2, y: 22.2, hp: 25, toxic: true },
      { type: "crate", x: 2.8, y: 18.2, hp: 20, drop: "shells" },
      { type: "crate", x: 12.4, y: 18.2, hp: 20, drop: "medkit" },
      { type: "crate", x: 7.4, y: 15.2, hp: 20, drop: "shells" },

      // Sicherheits-Hauptquartier (inkl. Alarm-Konsole!)
      { type: "console", x: 15.8, y: 21.4, interactable: true, active: false, id: "security_console" },
      { type: "generator", x: 21.4, y: 21.4, emitsSparks: true },
      { type: "barrel", x: 16.2, y: 14.2, hp: 25 },
      { type: "toxic_barrel", x: 21.6, y: 13.8, hp: 25, toxic: true },
      { type: "crate", x: 16.0, y: 19.4, hp: 20, drop: "medkit" },

      // Ost-Command & Blauer Keycard-Tresor
      { type: "generator", x: 31.0, y: 14.0, emitsSparks: true },
      { type: "toxic_barrel", x: 24.8, y: 14.2, hp: 25, toxic: true },
      { type: "barrel", x: 25.2, y: 21.2, hp: 25 },
      { type: "toxic_barrel", x: 30.8, y: 21.0, hp: 25, toxic: true },
      { type: "crate", x: 24.8, y: 19.6, hp: 20, drop: "shells" },
      { type: "crate", x: 31.0, y: 19.6, hp: 20, drop: "medkit" },

      // Südost-Kühlwerk / Toxic-Labor
      { type: "generator", x: 22.8, y: 28.2, emitsSparks: true },
      { type: "toxic_barrel", x: 17.2, y: 26.0, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 22.6, y: 26.0, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 19.6, y: 28.6, hp: 25, toxic: true },
      { type: "crate", x: 16.8, y: 28.4, hp: 20, drop: "medkit" },

      // Secret #2 (Security War Depot)
      { type: "console", x: 26.8, y: 28.4, interactable: true, active: false, id: "depot_console" },
      { type: "generator", x: 30.8, y: 28.2, emitsSparks: true },
      { type: "crate", x: 30.6, y: 26.0, hp: 20, drop: "rockets" },

      // NW-Forschungsreaktor & Rotes Keycard-Gewölbe
      { type: "generator", x: 12.2, y: 9.2, emitsSparks: true },
      { type: "generator", x: 8.2, y: 2.8, emitsSparks: true },
      { type: "toxic_barrel", x: 2.8, y: 9.2, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 12.2, y: 3.2, hp: 25, toxic: true },
      { type: "barrel", x: 5.4, y: 8.8, hp: 25 },

      // Secret #3 (Alien Bio-Vault)
      { type: "toxic_barrel", x: 2.6, y: 2.8, hp: 25, toxic: true },
      { type: "console", x: 4.6, y: 2.6, interactable: true, active: false, id: "secret_console" },

      // Nord-Zitadelle
      { type: "barrel", x: 15.8, y: 9.2, hp: 25 },
      { type: "toxic_barrel", x: 21.4, y: 6.8, hp: 25, toxic: true },

      // Secret #4 (Overseer's Vault)
      { type: "console", x: 16.0, y: 1.8, interactable: true, active: false, id: "secret_console" },

      // Alien Reactor Dom (Boss-Arena)
      { type: "toxic_barrel", x: 25.2, y: 2.6, hp: 25, toxic: true },
      { type: "toxic_barrel", x: 30.8, y: 9.4, hp: 25, toxic: true },
      { type: "barrel", x: 25.2, y: 9.4, hp: 25 },
      { type: "barrel", x: 30.6, y: 2.6, hp: 25 },
      { type: "exit_terminal", x: 31.0, y: 6.0, interactable: true }
    ];

    // 41 Pickups (großzügig & sinnvoll über das riesige Level verteilt!)
    const pickups = [
      // Start-Ladedock (sofort Shotgun im Blickfeld!)
      { type: "shotgun", x: 4.5, y: 26.8 },
      { type: "shells", x: 5.4, y: 26.8, amount: 16 },
      { type: "medkit", x: 2.2, y: 26.8, amount: 25 },

      // Secret #1 (Neo Arsenal)
      { type: "armor", x: 12.4, y: 26.2, amount: 50 },
      { type: "shells", x: 12.4, y: 27.6, amount: 20 },
      { type: "medkit", x: 12.0, y: 28.6, amount: 25 },
      { type: "rpg", x: 13.4, y: 27.6 },

      // Riesige Turbinenhalle
      { type: "shells", x: 6.5, y: 22.2, amount: 12 },
      { type: "medkit", x: 3.2, y: 20.2, amount: 25 },
      { type: "armor", x: 11.6, y: 15.2, amount: 50 },
      { type: "shells", x: 8.4, y: 18.2, amount: 12 },
      { type: "medkit", x: 6.5, y: 14.2, amount: 25 },

      // Sicherheits-Hauptquartier
      { type: "medkit", x: 15.8, y: 14.2, amount: 25 },
      { type: "shells", x: 21.2, y: 19.8, amount: 12 },
      { type: "armor", x: 21.4, y: 14.4, amount: 50 },

      // Ost-Command & Blauer Keycard-Tresor
      { type: "blue_keycard", x: 30.2, y: 17.6 },
      { type: "shells", x: 26.4, y: 16.2, amount: 12 },
      { type: "medkit", x: 29.8, y: 20.6, amount: 25 },
      { type: "armor", x: 25.4, y: 14.4, amount: 50 },

      // Südost-Kühlwerk / Toxic-Labor
      { type: "medkit", x: 18.2, y: 26.2, amount: 25 },
      { type: "shells", x: 21.2, y: 26.8, amount: 14 },
      { type: "armor", x: 19.6, y: 26.4, amount: 25 },

      // Secret #2 (Security War Depot)
      { type: "armor", x: 28.6, y: 26.2, amount: 50 },
      { type: "rockets", x: 29.8, y: 27.4, amount: 6 },
      { type: "shells", x: 29.8, y: 28.6, amount: 20 },
      { type: "medkit", x: 27.6, y: 26.2, amount: 25 },

      // NW-Forschungsreaktor (hinter Blauer Tür!) -> ROTE KEYCARD!
      { type: "red_keycard", x: 10.6, y: 3.4 },
      { type: "medkit", x: 7.4, y: 8.8, amount: 25 },
      { type: "armor", x: 12.2, y: 6.2, amount: 50 },
      { type: "rockets", x: 9.6, y: 7.4, amount: 5 },

      // Secret #3 (Alien Bio-Vault)
      { type: "armor", x: 3.4, y: 4.8, amount: 50 },
      { type: "rockets", x: 4.6, y: 4.2, amount: 6 },
      { type: "medkit", x: 3.4, y: 2.8, amount: 25 },

      // Nord-Zitadelle (Vorhalle vor Roter Tür)
      { type: "medkit", x: 16.2, y: 6.8, amount: 25 },
      { type: "armor", x: 21.4, y: 9.4, amount: 50 },
      { type: "rockets", x: 19.2, y: 8.4, amount: 4 },

      // Secret #4 (Overseer's Vault)
      { type: "rpg", x: 18.0, y: 2.6 },
      { type: "rockets", x: 19.4, y: 2.6, amount: 8 },
      { type: "armor", x: 20.4, y: 2.6, amount: 50 },
      { type: "medkit", x: 17.2, y: 2.6, amount: 25 },

      // Alien Reactor Dom Reserve (direkt hinter Roter Tür — großzügig für den Endboss!)
      { type: "shells", x: 25.0, y: 6.4, amount: 18 },
      { type: "shells", x: 27.5, y: 9.6, amount: 14 },
      { type: "medkit", x: 25.0, y: 4.8, amount: 25 },
      { type: "medkit", x: 30.6, y: 7.6, amount: 25 },
      { type: "armor", x: 25.0, y: 7.6, amount: 50 },
      { type: "rockets", x: 30.2, y: 5.2, amount: 6 }
    ];

    // Stationäre Raumlichter für das große 34x32-Level
    const staticLights = [
      // Start-Ladedock: Neon Magenta/Cyan + grünes Toxic-Fass
      { x: 3.0, y: 27.4, z: 0.5, radius: 4.2, r: 255, g: 65, b: 185, intensity: 0.78, pulseSpeed: 2.1 },
      { x: 7.2, y: 27.4, z: 0.5, radius: 4.0, r: 45, g: 220, b: 255, intensity: 0.72, pulseSpeed: 1.8 },
      { x: 1.8, y: 28.8, z: 0.45, radius: 3.4, r: 50, g: 255, b: 100, intensity: 0.72, pulseSpeed: 3.1 },
      // Secret #1 (Neo Arsenal): warmes Goldlicht
      { x: 12.6, y: 27.2, z: 0.65, radius: 4.0, r: 255, g: 195, b: 70, intensity: 0.86, pulseSpeed: 2.5 },
      // Riesige Turbinenhalle: helle Deckenlampen + gelbes HV-Warnlicht + grüne Toxic-Fässer
      { x: 7.5, y: 18.0, z: 0.85, radius: 6.2, r: 235, g: 245, b: 255, intensity: 0.78 },
      { x: 4.2, y: 15.2, z: 0.7, radius: 4.4, r: 255, g: 195, b: 75, intensity: 0.64, pulseSpeed: 1.6 },
      { x: 10.8, y: 20.2, z: 0.7, radius: 4.4, r: 70, g: 215, b: 255, intensity: 0.64, pulseSpeed: 1.9 },
      { x: 2.8, y: 14.4, z: 0.45, radius: 3.6, r: 50, g: 255, b: 95, intensity: 0.76, pulseSpeed: 3.3 },
      { x: 12.2, y: 22.2, z: 0.45, radius: 3.6, r: 50, g: 255, b: 95, intensity: 0.76, pulseSpeed: 2.8 },
      // Sicherheits-Hauptquartier: pulsierende rote Alarmlichter ODER ruhiges Weißlicht nach Abschalten!
      { x: 18.8, y: 17.5, z: 0.8, radius: 6.0, r: 255, g: 42, b: 42, intensity: 0.86, pulseSpeed: 5.0, alarmOnly: true },
      { x: 28.0, y: 17.5, z: 0.8, radius: 6.0, r: 255, g: 42, b: 42, intensity: 0.88, pulseSpeed: 5.0, alarmOnly: true },
      { x: 18.8, y: 17.5, z: 0.85, radius: 6.0, r: 215, g: 238, b: 255, intensity: 0.76, alarmOffOnly: true },
      { x: 28.0, y: 17.5, z: 0.85, radius: 6.0, r: 215, g: 238, b: 255, intensity: 0.78, alarmOffOnly: true },
      // Blaue Keycard strahlt kräftiges blaues Licht aus
      { x: 30.2, y: 17.6, z: 0.35, radius: 3.6, r: 0, g: 200, b: 255, intensity: 0.98, keycardGlow: true, keyType: "blue" },
      // Südost-Kühlwerk / Toxic-Labor: intensiv grünes Laborlicht
      { x: 19.8, y: 27.2, z: 0.65, radius: 5.0, r: 55, g: 255, b: 115, intensity: 0.84, pulseSpeed: 2.6 },
      // Secret #2 (Security War Depot): kühles Cyan-Licht
      { x: 28.6, y: 27.4, z: 0.65, radius: 4.2, r: 65, g: 220, b: 255, intensity: 0.84, pulseSpeed: 2.4 },
      // NW-Forschungsreaktor: grünes Kernkraft-Licht + roter Schein der Roten Keycard!
      { x: 8.6, y: 6.4, z: 0.75, radius: 6.0, r: 45, g: 255, b: 145, intensity: 0.82, pulseSpeed: 2.5 },
      { x: 10.6, y: 3.4, z: 0.35, radius: 3.8, r: 255, g: 45, b: 65, intensity: 1.0, keycardGlow: true, keyType: "red" },
      // Secret #3 (Alien Bio-Vault): violett-cyanes Alien-Licht
      { x: 3.6, y: 3.6, z: 0.65, radius: 4.0, r: 180, g: 70, b: 255, intensity: 0.88, pulseSpeed: 2.8 },
      // Nord-Zitadelle: kühles Reactor-Weißlicht + warmer Rot-Tür-Schein
      { x: 18.8, y: 8.2, z: 0.8, radius: 5.0, r: 200, g: 230, b: 255, intensity: 0.78 },
      { x: 22.4, y: 8.0, z: 0.55, radius: 3.2, r: 255, g: 55, b: 65, intensity: 0.85, pulseSpeed: 3.2 },
      // Secret #4 (Overseer's Vault): strahlendes Goldlicht
      { x: 18.2, y: 2.6, z: 0.65, radius: 4.6, r: 255, g: 200, b: 80, intensity: 0.88, pulseSpeed: 2.2 },
      // Alien Reactor Dom (Boss-Arena): violett-cyanes Alien-Reaktorlicht (wird rot-glühend in Boss-Wutphase!)
      { x: 28.2, y: 5.8, z: 0.85, radius: 5.4, r: 195, g: 70, b: 255, intensity: 0.92, pulseSpeed: 2.8, reactorLight: true },
      { x: 26.4, y: 4.2, z: 0.75, radius: 4.6, r: 165, g: 65, b: 255, intensity: 0.86, pulseSpeed: 2.6, reactorLight: true },
      { x: 29.6, y: 8.0, z: 0.75, radius: 4.6, r: 45, g: 220, b: 255, intensity: 0.86, pulseSpeed: 2.6, reactorLight: true },
      { x: 31.0, y: 6.0, z: 0.65, radius: 4.0, r: 60, g: 255, b: 145, intensity: 0.92, pulseSpeed: 3.2 },
      { x: 25.2, y: 2.6, z: 0.45, radius: 3.2, r: 50, g: 255, b: 95, intensity: 0.74, pulseSpeed: 3.3 },
      { x: 30.8, y: 9.4, z: 0.45, radius: 3.2, r: 50, g: 255, b: 95, intensity: 0.74, pulseSpeed: 3.3 }
    ];

    const ambientVents = [
      { x: 26.4, y: 2.4, color: "#bb55ff", z: 0.35, vz: 0.95, spread: 1.4 },
      { x: 29.6, y: 9.6, color: "#00e5ff", z: 0.35, vz: 0.95, spread: 1.4 },
      { x: 12.4, y: 3.2, color: "#ff4455", z: 0.3, vz: 0.8, spread: 1.2 },
      { x: 8.6, y: 2.4, color: "#38ff88", z: 0.35, vz: 0.9, spread: 2.0 },
      { x: 20.0, y: 28.0, color: "#38ff88", z: 0.25, vz: 0.8, spread: 2.2 }
    ];

    const locMeta = getLocalizedLevelText(2, "VANZEMALJSKI REAKTOR", "E1L2: VANZEMALJSKI REAKTOR");
    return {
      id: 2,
      code: "E1L2",
      title: locMeta.title,
      name: locMeta.name,
      mapW: MAP_W,
      mapH: MAP_H,
      grid,
      floorMap,
      ceilMap,
      lightMap,
      doors,
      staticLights,
      ambientVents,
      alarmZone: { x1: 13.5, y1: 11.5, x2: 32.5, y2: 23.5, lights: [{ x: 18.8, y: 17.5 }, { x: 28.0, y: 17.5 }] },
      bossArena: { x1: 23.6, y1: 1.8, x2: 32.2, y2: 10.6 },
      hasOverlordBoss: true,
      previewCam: { x: 7.5, y: 21.8, dir: -Math.PI / 2 },
      playerStart,
      enemies,
      objects,
      pickups,
      secretsTotal: 4,
      stats: {
        kills: 0,
        totalKills: enemies.length,
        secrets: 0,
        totalSecrets: 4,
        items: 0,
        totalItems: pickups.length,
        timeElapsed: 0
      }
    };
  }

  function createLevel(levelId) {
    return Number(levelId) === 2 ? createLevel2() : createLevel1();
  }

  return {
    createLevel,
    LEVEL_CATALOG
  };
})();
