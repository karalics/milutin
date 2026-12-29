// Level-Definition: E1L1 — TOXIC DEPOT (Duke Nukem 3D Stil)
window.DukeLevel = (function () {
  const MAP_W = 24;
  const MAP_H = 22;

  // Wandcodes:
  // 0 = frei, 1 = Beton+Neon, 2 = Alien/Tech, 3 = Hazard-Säule,
  // 4 = Security (Rot), 5 = EXIT-Wand, 6 = Neon-Ziegel, 7 = Geheimwand,
  // 8 = Normale Tür, 9 = Blaue Keycard-Tür, 10 = Geheimtür

  function createLevel() {
    // Alle Zellen standardmäßig als Wand 1
    const grid = [];
    const floorMap = [];
    const ceilMap = [];
    const lightMap = [];

    for (let y = 0; y < MAP_H; y++) {
      grid[y] = new Array(MAP_W).fill(1);
      floorMap[y] = new Array(MAP_W).fill(0);
      ceilMap[y] = new Array(MAP_W).fill(0);
      lightMap[y] = new Array(MAP_W).fill(1.0);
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

    // Außenmauer verstärken (Tech/Beton)
    fillRect(0, 0, MAP_W - 1, MAP_H - 1, 1, 0, 0, 1.0);

    // 1. BOSS- & EXIT-RAUM (Norden, Tech-Stil)
    // Innen: x=1..11, y=1..5; Außenrand drumherum Tech-Wände (2) & Exit-Wände (5)
    fillRect(0, 0, 12, 6, 2, 2, 1, 0.96);
    fillRect(1, 1, 11, 5, 0, 2, 1, 1.0);
    // Exit-Wände an der Nordwand hinter dem Terminal
    grid[0][5] = 5;
    grid[0][6] = 5;
    grid[0][7] = 5;
    // Hazard-Säulen im Boss-Raum für Deckung
    grid[3][4] = 3;
    grid[3][8] = 3;

    // 2. VORHALLE VOR BLAUER TÜR (Airlock, x=4..8, y=6..8)
    fillRect(3, 6, 9, 8, 3, 0, 0, 0.95);
    fillRect(4, 7, 8, 8, 0, 0, 0, 1.02);
    // Durchgang zur Haupthalle im Süden (y=9)
    fillRect(5, 8, 7, 9, 0, 0, 0, 1.0);
    // Blaue Keycard-Tür bei (6, 6)
    grid[6][6] = 9;

    // 3. HAUPTHALLE (Toxic Loading Bay, x=1..10, y=9..15)
    fillRect(0, 8, 10, 16, 1, 0, 0, 1.0);
    fillRect(1, 9, 10, 15, 0, 0, 0, 1.04);
    // Offener Durchgang zur Vorhalle oben
    fillRect(5, 8, 7, 9, 0, 0, 0, 1.04);
    // Tür nach Süden zum Startbereich bei (3, 16)
    grid[16][3] = 8;
    // Hazard-Säulen in der Haupthalle (Deckung & Duke3D-Architektur)
    grid[11][4] = 3;
    grid[11][8] = 3;

    // 4. STARTBEREICH (Neo Alley, x=1..6, y=17..20)
    fillRect(0, 16, 7, MAP_H - 1, 6, 1, 0, 0.95);
    fillRect(1, 17, 6, 20, 0, 1, 0, 1.0);
    // Tür nach Norden in die Haupthalle bei (3, 16)
    grid[16][3] = 8;
    // Geheimtür nach Osten in den Secret Armory bei (7, 19)
    grid[19][7] = 10;

    // 5. GEHEIMRAUM (Secret Armory, x=8..12, y=17..20)
    fillRect(7, 16, 13, MAP_H - 1, 7, 2, 1, 0.92);
    fillRect(8, 17, 12, 20, 0, 2, 1, 1.05);
    // Geheimtür von Westen bei (7, 19)
    grid[19][7] = 10;

    // 6. SECURITY BEREICH (Osten, x=12..22, y=9..15)
    // Security-Wände rundherum
    fillRect(11, 8, MAP_W - 1, 16, 4, 0, 0, 0.95);
    // West-Sektion (Alarm-Zentrale): x=12..16, y=9..15
    fillRect(12, 9, 16, 15, 0, 0, 0, 0.95);
    // Ost-Sektion (Keycard-Tresor): x=18..22, y=9..15
    fillRect(18, 9, 22, 15, 0, 0, 0, 1.0);
    // Trennwand bei x=17 mit breitem offenem Durchgang (y=11..13)
    grid[9][17] = 4;
    grid[10][17] = 4;
    grid[11][17] = 0;
    grid[12][17] = 0;
    grid[13][17] = 0;
    grid[14][17] = 4;
    grid[15][17] = 4;
    // Zwei Hazard-Säulen im Security-Bereich
    grid[10][14] = 3;
    grid[14][20] = 3;
    // Tür von Haupthalle in Security bei (11, 12)
    grid[12][11] = 8;
    // Auch eine kleine Nische in der Haupthalle zur Tür sicherstellen
    grid[12][10] = 0;

    // Türen-Liste (für animiertes seitliches Öffnen)
    const doors = [
      { x: 3, y: 16, type: "normal", open: 0, state: "closed", timer: 0, autoClose: true },
      { x: 11, y: 12, type: "normal", open: 0, state: "closed", timer: 0, autoClose: true },
      { x: 6, y: 6, type: "blue", open: 0, state: "closed", timer: 0, autoClose: false },
      { x: 7, y: 19, type: "secret", open: 0, state: "closed", timer: 0, autoClose: false }
    ];

    // Spieler-Startposition (in Neo Alley, Blick nach Norden — direkt auf den ersten Gegner!)
    const playerStart = {
      x: 3.5,
      y: 19.6,
      dir: -Math.PI / 2
    };

    // Gegner
    const enemies = [
      // Startbereich: Erster Assault Trooper direkt im Sichtfeld für sofortige Action!
      { type: "trooper", x: 3.4, y: 17.5 },
      // Haupthalle
      { type: "trooper", x: 5.5, y: 12.2 },
      { type: "trooper", x: 9.0, y: 10.2 },
      { type: "pigcop", x: 6.5, y: 10.5 },
      // Security West
      { type: "pigcop", x: 15.2, y: 12.5 },
      { type: "trooper", x: 14.0, y: 10.2 },
      // Security Ost (Keycard-Wachen)
      { type: "pigcop", x: 20.5, y: 12.8 },
      { type: "trooper", x: 19.2, y: 10.2 },
      // Boss-Raum (hinter Blauer Tür)
      { type: "trooper", x: 3.2, y: 2.6 },
      { type: "trooper", x: 9.8, y: 2.6 },
      { type: "boss", x: 6.5, y: 3.1 }
    ];

    // Objekte & interaktive Dinge
    const objects = [
      // Startbereich: Toilette (Duke3D Easter Egg!), Jukebox, Fass, Kiste
      { type: "toilet", x: 1.8, y: 18.4, interactable: true, used: false },
      { type: "jukebox", x: 5.6, y: 18.8, interactable: true, used: false },
      { type: "barrel", x: 4.8, y: 17.4, hp: 25 },
      { type: "crate", x: 1.8, y: 17.4, hp: 20, drop: "shells" },

      // Haupthalle: Explosiv-Fässer, Kisten, Sicherheitskonsole
      { type: "barrel", x: 5.5, y: 11.2, hp: 25 },
      { type: "barrel", x: 7.2, y: 12.4, hp: 25 },
      { type: "barrel", x: 8.6, y: 10.2, hp: 25 },
      { type: "crate", x: 1.8, y: 13.8, hp: 20, drop: "shells" },
      { type: "crate", x: 9.4, y: 12.2, hp: 20, drop: "medkit" },

      // Security Bereich: Schalter (Alarm ausschalten/grün), Fässer, Kisten
      { type: "console", x: 12.8, y: 14.4, interactable: true, active: false, id: "security_console" },
      { type: "barrel", x: 14.2, y: 12.0, hp: 25 },
      { type: "barrel", x: 19.2, y: 12.2, hp: 25 },
      { type: "crate", x: 21.4, y: 14.2, hp: 20, drop: "shells" },
      { type: "crate", x: 21.4, y: 9.6, hp: 20, drop: "medkit" },

      // Geheimraum (Secret Armory): Konsole + Deko
      { type: "console", x: 11.8, y: 18.0, interactable: true, active: false, id: "secret_console" },
      { type: "barrel", x: 11.8, y: 20.0, hp: 25 },

      // Boss-Raum: Fässer + Exit-Terminal
      { type: "barrel", x: 2.4, y: 3.2, hp: 25 },
      { type: "barrel", x: 10.2, y: 3.2, hp: 25 },
      { type: "exit_terminal", x: 6.5, y: 1.6, interactable: true }
    ];

    // Pickups
    const pickups = [
      // Haupthalle (sofort sichtbar & hilfreich)
      { type: "shotgun", x: 3.5, y: 14.3 },
      { type: "shells", x: 4.4, y: 14.3, amount: 12 },
      { type: "medkit", x: 1.8, y: 9.8, amount: 25 },
      { type: "armor", x: 9.4, y: 14.4, amount: 50 },
      { type: "shells", x: 6.2, y: 13.8, amount: 8 },

      // Vorhalle vor Blauer Tür
      { type: "medkit", x: 4.6, y: 7.4, amount: 25 },
      { type: "shells", x: 8.2, y: 7.4, amount: 12 },

      // Security Bereich (Weg zur Blauen Keycard)
      { type: "medkit", x: 12.8, y: 9.8, amount: 25 },
      { type: "shells", x: 15.6, y: 14.4, amount: 12 },
      { type: "blue_keycard", x: 21.2, y: 11.8 },
      { type: "shells", x: 20.2, y: 9.8, amount: 12 },
      { type: "medkit", x: 18.8, y: 14.2, amount: 25 },

      // Geheimraum (Secret Armory)
      { type: "rpg", x: 10.0, y: 19.0 },
      { type: "rockets", x: 11.3, y: 19.0, amount: 5 },
      { type: "rockets", x: 11.3, y: 18.0, amount: 5 },
      { type: "armor", x: 9.0, y: 18.0, amount: 50 },
      { type: "medkit", x: 9.0, y: 20.0, amount: 25 },

      // Boss-Raum Reserve (direkt hinter Blauer Tür)
      { type: "shells", x: 5.0, y: 4.8, amount: 12 },
      { type: "medkit", x: 8.0, y: 4.8, amount: 25 },
      { type: "armor", x: 1.8, y: 1.8, amount: 50 }
    ];

    const totalEnemies = enemies.length;

    // Stationäre Raumlichter (können pulsieren oder an den Security-Alarm gekoppelt sein)
    const staticLights = [
      // Startbereich (Neo Alley): Magenta- & Cyan-Neonlicht
      { x: 2.2, y: 18.2, z: 0.5, radius: 3.8, r: 255, g: 65, b: 175, intensity: 0.72, pulseSpeed: 2.2 },
      { x: 5.2, y: 18.2, z: 0.5, radius: 3.6, r: 45, g: 215, b: 255, intensity: 0.65, pulseSpeed: 1.7 },
      // Haupthalle: helle Deckenlampen über den Säulen & Mitte
      { x: 5.5, y: 12.2, z: 0.85, radius: 5.2, r: 235, g: 245, b: 255, intensity: 0.72 },
      { x: 4.0, y: 10.6, z: 0.6, radius: 3.8, r: 255, g: 195, b: 120, intensity: 0.52 },
      { x: 8.0, y: 10.6, z: 0.6, radius: 3.8, r: 90, g: 220, b: 255, intensity: 0.55 },
      // Vorhalle vor Blauer Tür: blaues Türlicht
      { x: 6.5, y: 6.9, z: 0.55, radius: 3.2, r: 30, g: 175, b: 255, intensity: 0.78, pulseSpeed: 3.0 },
      // Security-Bereich: pulsierende rote Alarmlichter (aktiv solange alarmActive!)
      { x: 14.2, y: 12.0, z: 0.75, radius: 4.6, r: 255, g: 45, b: 45, intensity: 0.82, pulseSpeed: 5.2, alarmOnly: true },
      { x: 20.2, y: 11.8, z: 0.75, radius: 4.8, r: 255, g: 45, b: 45, intensity: 0.85, pulseSpeed: 5.2, alarmOnly: true },
      // Security-Bereich: helle Neutral-Beleuchtung sobald Alarm deaktiviert wurde!
      { x: 14.5, y: 12.0, z: 0.85, radius: 5.0, r: 210, g: 235, b: 255, intensity: 0.72, alarmOffOnly: true },
      { x: 20.0, y: 11.8, z: 0.85, radius: 5.2, r: 210, g: 235, b: 255, intensity: 0.75, alarmOffOnly: true },
      // Blaue Keycard strahlt selbst ein verlockendes blaues Licht aus!
      { x: 21.2, y: 11.8, z: 0.35, radius: 2.8, r: 0, g: 200, b: 255, intensity: 0.9, keycardGlow: true },
      // Geheimraum (Secret Armory): warmes Goldlicht über der RPG
      { x: 10.2, y: 18.8, z: 0.65, radius: 3.8, r: 255, g: 195, b: 70, intensity: 0.82, pulseSpeed: 2.6 },
      // Boss- & Reactor-Raum: zwei grüne Reaktor-Lichter + grünes Exit-Licht
      { x: 3.0, y: 2.5, z: 0.7, radius: 4.2, r: 45, g: 255, b: 115, intensity: 0.72, pulseSpeed: 2.2 },
      { x: 10.0, y: 2.5, z: 0.7, radius: 4.2, r: 45, g: 255, b: 115, intensity: 0.72, pulseSpeed: 2.2 },
      { x: 6.5, y: 1.6, z: 0.6, radius: 3.5, r: 60, g: 255, b: 130, intensity: 0.88, pulseSpeed: 3.4 }
    ];

    return {
      name: "E1L1: TOXIC DEPOT",
      mapW: MAP_W,
      mapH: MAP_H,
      grid,
      floorMap,
      ceilMap,
      lightMap,
      doors,
      staticLights,
      playerStart,
      enemies,
      objects,
      pickups,
      secretsTotal: 1,
      stats: {
        kills: 0,
        totalKills: totalEnemies,
        secrets: 0,
        totalSecrets: 1,
        items: 0,
        totalItems: pickups.length,
        timeElapsed: 0
      }
    };
  }

  return { createLevel, MAP_W, MAP_H };
})();
