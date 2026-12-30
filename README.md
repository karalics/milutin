# MILUTIN 3D — TOXIC DEPOT / ALIEN REACTOR

Ein vollständig eigenständiger 2.5D-Retro-Ego-Shooter im klassischen Build-Engine-Stil — komplett in Vanilla HTML, CSS und JavaScript ohne externe Assets, Libraries oder Build-Tools. Sämtliche `256×256`-Texturen, Sprites, Waffen, HUD-Porträts, Soundeffekte und die 90s-Retro-Musik werden zur Laufzeit prozedural erzeugt.

## Spiel starten

Da keine Build-Schritte nötig sind, lässt sich das Spiel direkt im Browser starten:

1. **Direkt:** `index.html` im Browser öffnen (empfohlen für vollen Funktionsumfang inkl. Pointer Lock & Web Audio).
2. **Über einen lokalen HTTP-Server** (empfohlen):
   ```bash
   python3 -m http.server 8000
   ```
   Danach `http://127.0.0.1:8000` aufrufen.

## Steuerung

| Taste / Eingabe | Aktion |
| --- | --- |
| `W A S D` / Pfeiltasten | Bewegen & drehen |
| `Maus` | Umsehen & vertikal zielen (Pointer Lock per Klick) |
| `Linke Maustaste` / `STRG` | Schießen |
| `1` `2` `3` / `Mausrad` | Waffen wechseln (Pistole, Shotgun, RPG) |
| `F` | Mighty Boot Tritt / Kisten & Fässer zertreten |
| `E` | Benutzen (Türen, Keycard-Türen, Schalter, Toilette, Jukebox, Exit) |
| `SPACE` / `C` | Springen / Ducken |
| `SHIFT` | Sprinten |
| `Q` / `Z` / `Bild ↑` / `Bild ↓` | Vertikal umsehen |
| `M` / `TAB` | Automap (Karte) ein-/ausblenden |
| `ESC` / `P` | Pause |

## Kampagne & Level

Im Hauptmenü kann direkt zwischen beiden Levels gewählt oder die Kampagne nahtlos von `E1L1` nach `E1L2` gespielt werden (mit Ausrüstungsübernahme beim Übergang):

- **E1L1: TOXIC DEPOT (`26×26`)**
  - Industrie-Depot mit 12 Gegnern (Assault Trooper, Pig Cops & Octabrain-Boss), 3 Geheimräumen, Toxic-Fässern, Funken-Generatoren, Security-Alarmkonsole, Toilette, Jukebox und Exit-Terminal.
- **E1L2: ALIEN REACTOR (`34×32`)**
  - Mehr als doppelt so große Karte mit 22 Gegnern, 4 Geheimräumen und Dual-Keycard-Progression (Blaue und Rote Keycard öffnen den Weg durch Turbinenhalle, Sicherheits-Hauptquartier, Ost-Tresor und NW-Forschungsreaktor bis in den Alien Reactor Dom).
  - **Endboss — ALIEN OVERLORD (`420 HP`):** Eigener dreiphasiger Bosskampf mit Fächer-Projektilen, telegrafierten Reaktor-Nova-Bodeneinschlägen, periodischem Reaktorschild (Phase 2 + Beschwörung von 2 Assault Troopern) sowie Kern-Kollaps-Phase (Phase 3) und Kettenexplosions-Todessequenz.

## Technische Highlights

- **Software-Raycaster & Auto-Resolution (`js/engine.js`):** `640×360`-Ausgabe mit 4-stufiger dynamischer Auflösung (`320×144` bis `640×288`), statischem Licht-/Geometrie-Cache, dynamischen Raum-, Mündungs-, Projekt- und Boss-Lichtern, Z-Buffer-basiertem High-Res-Sprite-Rendering (`640×288`) und optionaler CRT-Optik.
- **Prozedurale `256×256`-Grafiken (`js/textures.js`):** Hochauflösende Wände, Böden, Decken, Gegner (Trooper, Pig Cop, Octabrain, Alien Overlord), interaktive Objekte, 8 First-Person-Waffen-Frames, organische 3-Stufen-Explosionen, Patronenhülsen und `80×64`-HUD-Porträts.
- **Gegner-KI (`js/game.js`):** BFS-Flow-Field-Pathfinding mit automatischem Türenöffnen, Klassen-Taktiken (Strafe/Burst/Raketen-Ausweichen beim Trooper, Telegraph-Schrotgarbe beim Pig Cop, 3-Phasen-Endboss), Gruppen-Alarm und dynamische Musik-Intensität.
- **Prozedurales Web Audio (`js/audio.js`):** Über 30 stereo-panisierte Soundeffekte mit Industriereverb und Kompressor, 3-Track-Step-Sequencer (Menü, adaptives Gameplay/Boss/Endboss `136 BPM`, Jukebox-Rock) sowie getrennte `SOUND`- und `MUSIK`-Schalter im Menü und Pausenmenü.

## Projektstruktur

```text
.
├── index.html        # Spieloberfläche, Overlays (Menü, Pause, Game Over, Sieg) & Canvas
├── style.css         # Layout, CRT-Filter, Menüs und HUD-Container
└── js/
    ├── textures.js   # Prozedurale 256×256-Texturen, Sprites, Waffen, Effekte & HUD-Gesichter
    ├── audio.js      # Web-Audio-Soundeffekte, Sprachausgabe & 3-Track-Retro-Sequencer
    ├── level.js      # Leveldefinitionen für E1L1 (26×26) und E1L2 (34×32)
    ├── engine.js     # 2.5D-Raycaster, Auto-Resolution, Dynamic Lights, HUD & Automap
    ├── game.js       # Spiellogik, Waffen, KI, Projektile, 3-Phasen-Endboss & Partikel
    └── main.js       # Game-Loop, Pointer Lock, Eingaben, Level-Auswahl & Kampagnen-Übergang
```
