// Mehrsprachigkeit (i18n) für MILUTIN 3D: Serbisch (Lateinschrift, Standard) & Englisch
window.MilutinI18n = (function () {
  const DEFAULT_LANG = "sr";
  const STORAGE_KEY = "milutin_lang";

  const STRINGS = {
    sr: {
      // Dokument & Hauptmenü
      page_title: "MILUTIN 3D — TOKSIČNO SKLADIŠTE (Browser izdanje)",
      menu_badge: "BUILD-ENGINE OMAŽ • {code} • {size}",
      menu_quote: "Vreme je da razbijamo guzice i žvaćemo žvaku... a žvake više nemam.",
      level_selector_aria: "Izbor nivoa",
      level_1_title: "TOKSIČNO SKLADIŠTE",
      level_1_name: "E1L1: TOKSIČNO SKLADIŠTE",
      level_1_btn: "E1L1: TOKSIČNO SKLADIŠTE",
      level_1_desc: "Industrijsko skladište & boss reaktora",
      level_2_title: "VANZEMALJSKI REAKTOR",
      level_2_name: "E1L2: VANZEMALJSKI REAKTOR",
      level_2_btn: "E1L2: VANZEMALJSKI REAKTOR",
      level_2_desc: "Velika turbinska hala, dve kartice & vanzemaljski dom",

      btn_start: "POKRENI {code}",
      btn_sound_on: "ZVUK: UKLJUČEN",
      btn_sound_off: "ZVUK: ISKLJUČEN",
      btn_music_on: "MUZIKA: UKLJUČENA",
      btn_music_off: "MUZIKA: ISKLJUČENA",
      btn_crt_on: "CRT: UKLJUČEN",
      btn_crt_off: "CRT: ISKLJUČEN",
      btn_graphics: "GRAFIKA: {mode}",
      lang_label: "JEZIK:",
      perf_info: "Rezolucija: {mode} ({label} {rw}×{rh}) • {fps} FPS",

      // Auflösungs-Presets
      res_auto: "AUTO",
      res_legacy: "RETRO",
      res_low: "NISKA",
      res_medium: "SREDNJA",
      res_high: "VISOKA",
      auto_res_msg: "Auto-rezolucija: {label} ({rw}×{rh})",

      // Steuerung
      ctrl_key_mouse: "MIŠ",
      ctrl_key_shoot: "LMT / CTRL",
      ctrl_key_weapons: "1 2 3 / TOČKIĆ",
      ctrl_move: "Kretanje",
      ctrl_mouse: "Razgledanje i nišanjenje (Gore/Dole)",
      ctrl_shoot: "Pucanje",
      ctrl_use: "Koristi / Vrata / Prekidač / WC",
      ctrl_weapons: "Oružje (Pištolj, Sačmarica, RPG)",
      ctrl_boot: "Snažan udarac čizmom",
      ctrl_jump_crouch: "Skok / Čučanj",
      ctrl_sprint: "Trčanje",
      ctrl_automap: "Automapa (Karta)",
      ctrl_pause: "Pauza",

      // Pausenmenü
      pause_heading: "PAUZA",
      pause_level_info: "{level} • Pritisni ESC za nastavak.",
      btn_resume: "NASTAVI IGRU",
      btn_restart: "PONOVO POKRENI NIVO",
      btn_main_menu: "GLAVNI MENI",

      // Game Over
      gameover_heading: "MILUTIN JE PAO",
      btn_retry: "POKUŠAJ PONOVO",

      // Sieg / Level geschafft
      win_badge_lvl1: "E1L1 ZAVRŠEN",
      win_badge_lvl2: "E1L2 ZAVRŠEN",
      win_heading_lvl1: "SLAVA KRALJU, DUŠO!",
      win_heading_lvl2: "KRAJNJI BOSS POBEĐEN! EPIZODA 1 ZAVRŠENA!",
      win_sub_lvl1: "Toksično skladište očišćeno. Spreman za veliki E1L2 — VANZEMALJSKI REAKTOR!",
      win_sub_lvl2: "Vanzemaljski Gospodar pobeđen! Reaktor neutralisan. Slava kralju, dušo!",
      stat_kills: "Eliminisani neprijatelji",
      stat_secrets: "Otkrivene tajne",
      stat_items: "Sakupljeni predmeti",
      stat_time: "Vreme",
      btn_next_level: "SLEDEĆI NIVO (E1L2)",
      btn_play_again: "IGRAJ NIVOU PONOVO",

      // Pointer-Lock Hinweis
      click_hint: "Klikni da aktiviraš upravljanje mišem",

      // Boss-HUD & Gegner-Bezeichnungen
      boss_overlord_title: "★ GOSPODAR ALIENA ★",
      boss_phase1: "FAZA 1",
      boss_phase2_rage: "FAZA 2 [BES]",
      boss_shield_active: "ŠTIT AKTIVAN",
      boss_core_collapse: "KOLAPS JEZGRA",
      boss_core_collapse_bang: "KOLAPS JEZGRA!",
      enemy_octabrain: "OCTABRAIN",
      enemy_octabrain_rage: "OCTABRAIN [BESNI]",
      enemy_overlord: "GOSPODAR ALIENA",
      enemy_overlord_shield: "GOSPODAR [ŠTIT]",
      enemy_overlord_collapse: "GOSPODAR [KOLAPS]",
      enemy_pigcop: "SVINJA POLIC.",
      enemy_trooper: "TRUPER",

      // Canvas-HUD & Automap
      hud_health: "ZDRAVLJE",
      hud_armor: "OKLOP",
      hud_milutin: "MILUTIN",
      hud_weapon_pistol: "PIŠTOLJ",
      hud_weapon_shotgun: "SAČMARICA",
      hud_weapon_rpg: "RPG",
      hud_inf: "∞",
      hud_blue_key_empty: "PLV",
      hud_red_key_empty: "CRV",
      hud_kills: "{code} • UBISTVA {kills}/{total}",
      automap_label: "MAPA [M] {code}",

      // Spielmeldungen & Interaktions-Prompts
      msg_lvl1_start: "{level} — NEPRIJATELJI SU ISPRED TEBE! [LMT / CTRL] Pucaj",
      msg_lvl2_start: "{level} — PRONAĐI PLAVU I CRVENU KARTICU!",
      msg_locked_blue: "ZAKLJUČANO — POTREBNA JE PLAVA KARTICA!",
      msg_locked_red: "ZAKLJUČANO — POTREBNA JE CRVENA KARTICA!",
      msg_blue_door_opened: "PLAVA VRATA OTVORENA!",
      msg_red_door_opened: "CRVENA VRATA OTVORENA — PRISTUP REAKTORSKOM DOMU!",
      msg_secret_found: "TAJNA OTKRIVENA! ({count}/{total})",
      prompt_door_normal: "[E] Otvori vrata",
      prompt_door_blue_open: "[E] Otvori plava vrata",
      prompt_door_blue_locked: "Potrebna je plava kartica!",
      prompt_door_red_open: "[E] Otvori crvena vrata",
      prompt_door_red_locked: "Potrebna je crvena kartica!",
      prompt_door_secret: "[E] Pregledaj zid",
      prompt_use: "[E] Koristi",
      prompt_toilet: "[E] Koristi WC",
      prompt_jukebox: "[E] Pokreni džuboks",
      prompt_console_active: "[E] Proveri konzolu",
      prompt_console_inactive: "[E] Aktiviraj prekidač",
      prompt_exit_locked: "[E] IZLAZ — ZAKLJUČANO (BOSS JE ŽIV)",
      prompt_exit_ready: "[E] IZLAZ — ZAVRŠI NIVO",
      msg_toilet_healed: "WC korišćen! +{healed} ZDRAVLJA",
      msg_toilet_great: "WC korišćen! Osećaš se odlično.",
      msg_jukebox: "Milutin-rok svira! (+5 HP raspoloženje)",
      msg_alarm_off: "ALARM DEAKTIVIRAN! +15 OKLOPA",
      msg_depot_terminal: "DEPOTSKI TERMINAL AKTIVIRAN! +25 HP, +20 OKLOPA, +4 RAKETE",
      msg_secret_terminal: "TAJNI TERMINAL AKTIVIRAN! +15 HP, +8 PATRONA",
      msg_terminal_already_active: "Terminal je već aktivan.",
      msg_exit_denied_overlord: "PRISTUP ODBIJEN — POBEDI VANZEMALJSKOG GOSPODARA!",
      msg_exit_denied_octabrain: "PRISTUP ODBIJEN — PRVO POBEDI OCTABRAINA!",
      msg_no_shotgun_yet: "Sačmarica još nije pronađena!",
      msg_no_rpg_yet: "RPG još nije pronađen!",
      msg_no_shells: "NEMA MUNICIJE ZA SAČMARICU!",
      msg_no_rockets: "NEMA RAKETA!",
      msg_mighty_boot: "MOĆNA ČIZMA!",
      msg_overlord_phase2: "GOSPODAR ALIENA [FAZA 2]: ŠTIT AKTIVAN I POJAČANJE!",
      msg_overlord_phase3: "GOSPODAR ALIENA [KOLAPS JEZGRA]!",
      msg_octabrain_rage: "OCTABRAIN BESNI! OPREZ!",
      msg_overlord_dying: "GOSPODAR ALIENA: JEZGRO REAKTORA SE RUŠI!",
      msg_octabrain_defeated: "OCTABRAIN POBEĐEN! IDI DO IZLAZNOG TERMINALA!",
      msg_toxic_acid: "OPREZ — TOKSIČNA KISELINA!",
      msg_overlord_awake: "KRAJNJI BOSS: GOSPODAR ALIENA SE PROBUDIO!",
      msg_nova_hit: "POGODILA TE REAKTORSKA NOVA!",
      msg_medkit: "PRVA POMOĆ: +{amount} ZDRAVLJA",
      msg_armor: "TAKTIČKI OKLOP: +{amount} OKLOPA",
      msg_shells: "PATRONE ZA SAČMARICU: +{amount}",
      msg_rockets: "RPG RAKETE: +{amount}",
      msg_shotgun_found: "SAČMARICA PRONAĐENA! [Taster 2]",
      msg_shells_bonus: "+{amount} PATRONA ZA SAČMARICU",
      msg_rpg_found: "RPG BACAČ RAKETA PRONAĐEN! [Taster 3]",
      msg_rockets_bonus: "+{amount} RPG RAKETA",
      msg_blue_keycard: "PLAVA KARTICA PREUZETA! Otvara plava vrata.",
      msg_red_keycard: "CRVENA KARTICA PREUZETA! Otvara crvena vrata do Reaktorskog doma.",
      msg_overlord_defeated: "KRAJNJI BOSS POBEĐEN! IZLAZNI TERMINAL OTKLJUČAN!"
    },

    en: {
      // Document & Main Menu
      page_title: "MILUTIN 3D — TOXIC DEPOT (Browser Edition)",
      menu_badge: "BUILD-ENGINE TRIBUTE • {code} • {size}",
      menu_quote: "It's time to kick ass and chew bubble gum... and I'm all outta gum.",
      level_selector_aria: "Select level",
      level_1_title: "TOXIC DEPOT",
      level_1_name: "E1L1: TOXIC DEPOT",
      level_1_btn: "E1L1: TOXIC DEPOT",
      level_1_desc: "Industrial depot & reactor boss",
      level_2_title: "ALIEN REACTOR",
      level_2_name: "E1L2: ALIEN REACTOR",
      level_2_btn: "E1L2: ALIEN REACTOR",
      level_2_desc: "Large turbine hall, dual keycards & alien dome",

      btn_start: "START {code}",
      btn_sound_on: "SOUND: ON",
      btn_sound_off: "SOUND: OFF",
      btn_music_on: "MUSIC: ON",
      btn_music_off: "MUSIC: OFF",
      btn_crt_on: "CRT: ON",
      btn_crt_off: "CRT: OFF",
      btn_graphics: "GRAPHICS: {mode}",
      lang_label: "LANGUAGE:",
      perf_info: "Resolution: {mode} ({label} {rw}×{rh}) • {fps} FPS",

      // Resolution Presets
      res_auto: "AUTO",
      res_legacy: "RETRO",
      res_low: "LOW",
      res_medium: "MEDIUM",
      res_high: "HIGH",
      auto_res_msg: "Auto-resolution: {label} ({rw}×{rh})",

      // Controls
      ctrl_key_mouse: "MOUSE",
      ctrl_key_shoot: "LMB / CTRL",
      ctrl_key_weapons: "1 2 3 / WHEEL",
      ctrl_move: "Move",
      ctrl_mouse: "Look & Aim (Up/Down)",
      ctrl_shoot: "Shoot",
      ctrl_use: "Use / Door / Switch / Toilet",
      ctrl_weapons: "Weapons (Pistol, Shotgun, RPG)",
      ctrl_boot: "Mighty Boot Kick",
      ctrl_jump_crouch: "Jump / Crouch",
      ctrl_sprint: "Sprint",
      ctrl_automap: "Automap (Map)",
      ctrl_pause: "Pause",

      // Pause Menu
      pause_heading: "PAUSED",
      pause_level_info: "{level} • Press ESC to resume.",
      btn_resume: "RESUME",
      btn_restart: "RESTART LEVEL",
      btn_main_menu: "MAIN MENU",

      // Game Over
      gameover_heading: "MILUTIN HAS FALLEN",
      btn_retry: "TRY AGAIN",

      // Victory / Level Clear
      win_badge_lvl1: "E1L1 COMPLETED",
      win_badge_lvl2: "E1L2 COMPLETED",
      win_heading_lvl1: "HAIL TO THE KING, BABY!",
      win_heading_lvl2: "FINAL BOSS DEFEATED! EPISODE 1 COMPLETE!",
      win_sub_lvl1: "Toxic Depot cleared. Ready for the big E1L2 — ALIEN REACTOR!",
      win_sub_lvl2: "Alien Overlord defeated! Reactor neutralized. Hail to the King, Baby!",
      stat_kills: "Enemies eliminated",
      stat_secrets: "Secrets found",
      stat_items: "Items collected",
      stat_time: "Time",
      btn_next_level: "NEXT LEVEL (E1L2)",
      btn_play_again: "PLAY LEVEL AGAIN",

      // Pointer Lock Hint
      click_hint: "Click to enable mouse control",

      // Boss HUD & Enemy Labels
      boss_overlord_title: "★ ALIEN OVERLORD ★",
      boss_phase1: "PHASE 1",
      boss_phase2_rage: "PHASE 2 [RAGE]",
      boss_shield_active: "SHIELD ACTIVE",
      boss_core_collapse: "CORE COLLAPSE",
      boss_core_collapse_bang: "CORE COLLAPSE!",
      enemy_octabrain: "OCTABRAIN",
      enemy_octabrain_rage: "OCTABRAIN [ENRAGED]",
      enemy_overlord: "ALIEN OVERLORD",
      enemy_overlord_shield: "OVERLORD [SHIELD]",
      enemy_overlord_collapse: "OVERLORD [COLLAPSE]",
      enemy_pigcop: "PIG COP",
      enemy_trooper: "TROOPER",

      // Canvas HUD & Automap
      hud_health: "HEALTH",
      hud_armor: "ARMOR",
      hud_milutin: "MILUTIN",
      hud_weapon_pistol: "PISTOL",
      hud_weapon_shotgun: "SHOTGUN",
      hud_weapon_rpg: "RPG",
      hud_inf: "INF",
      hud_blue_key_empty: "BLU",
      hud_red_key_empty: "RED",
      hud_kills: "{code} • KILLS {kills}/{total}",
      automap_label: "MAP [M] {code}",

      // In-Game Messages & Prompts
      msg_lvl1_start: "{level} — ENEMIES AHEAD! [LMB / CTRL] Shoot",
      msg_lvl2_start: "{level} — FIND BLUE & RED KEYCARDS!",
      msg_locked_blue: "LOCKED — BLUE KEYCARD REQUIRED!",
      msg_locked_red: "LOCKED — RED KEYCARD REQUIRED!",
      msg_blue_door_opened: "BLUE DOOR OPENED!",
      msg_red_door_opened: "RED DOOR OPENED — ACCESS TO REACTOR DOME!",
      msg_secret_found: "SECRET DISCOVERED! ({count}/{total})",
      prompt_door_normal: "[E] Open door",
      prompt_door_blue_open: "[E] Open blue door",
      prompt_door_blue_locked: "Blue keycard required!",
      prompt_door_red_open: "[E] Open red door",
      prompt_door_red_locked: "Red keycard required!",
      prompt_door_secret: "[E] Inspect wall",
      prompt_use: "[E] Use",
      prompt_toilet: "[E] Use toilet",
      prompt_jukebox: "[E] Play jukebox",
      prompt_console_active: "[E] Check console",
      prompt_console_inactive: "[E] Activate switch",
      prompt_exit_locked: "[E] EXIT — LOCKED (BOSS ALIVE)",
      prompt_exit_ready: "[E] EXIT — FINISH LEVEL",
      msg_toilet_healed: "Toilet used! +{healed} HEALTH",
      msg_toilet_great: "Toilet used! Feeling great.",
      msg_jukebox: "Milutin Rock playing! (+5 HP mood)",
      msg_alarm_off: "ALARM DEACTIVATED! +15 ARMOR",
      msg_depot_terminal: "DEPOT TERMINAL ACTIVATED! +25 HP, +20 ARMOR, +4 ROCKETS",
      msg_secret_terminal: "SECRET TERMINAL ACTIVATED! +15 HP, +8 SHELLS",
      msg_terminal_already_active: "Terminal is already active.",
      msg_exit_denied_overlord: "ACCESS DENIED — DEFEAT THE ALIEN OVERLORD!",
      msg_exit_denied_octabrain: "ACCESS DENIED — DEFEAT THE OCTABRAIN FIRST!",
      msg_no_shotgun_yet: "Shotgun not found yet!",
      msg_no_rpg_yet: "RPG not found yet!",
      msg_no_shells: "NO SHOTGUN AMMO!",
      msg_no_rockets: "NO ROCKETS!",
      msg_mighty_boot: "MIGHTY BOOT!",
      msg_overlord_phase2: "ALIEN OVERLORD [PHASE 2]: SHIELD ACTIVE & REINFORCEMENTS!",
      msg_overlord_phase3: "ALIEN OVERLORD [CORE COLLAPSE]!",
      msg_octabrain_rage: "OCTABRAIN IS ENRAGED! WATCH OUT!",
      msg_overlord_dying: "ALIEN OVERLORD: REACTOR CORE COLLAPSING!",
      msg_octabrain_defeated: "OCTABRAIN DEFEATED! GO TO THE EXIT TERMINAL!",
      msg_toxic_acid: "CAUTION — TOXIC ACID!",
      msg_overlord_awake: "FINAL BOSS: THE ALIEN OVERLORD HAS AWAKENED!",
      msg_nova_hit: "HIT BY REACTOR NOVA!",
      msg_medkit: "MEDKIT: +{amount} HEALTH",
      msg_armor: "TACTICAL ARMOR: +{amount} ARMOR",
      msg_shells: "SHOTGUN SHELLS: +{amount}",
      msg_rockets: "RPG ROCKETS: +{amount}",
      msg_shotgun_found: "SHOTGUN FOUND! [Key 2]",
      msg_shells_bonus: "+{amount} SHOTGUN SHELLS",
      msg_rpg_found: "RPG LAUNCHER FOUND! [Key 3]",
      msg_rockets_bonus: "+{amount} RPG ROCKETS",
      msg_blue_keycard: "BLUE KEYCARD ACQUIRED! Opens the Blue Door.",
      msg_red_keycard: "RED KEYCARD ACQUIRED! Opens the Red Door to the Reactor Dome.",
      msg_overlord_defeated: "FINAL BOSS DEFEATED! EXIT TERMINAL UNLOCKED!"
    }
  };

  // Milutin-Sprüche (sowohl angezeigt als auch gesprochen via SpeechSynthesis)
  const QUOTES = {
    sr: {
      menu_intro: "Došo sam da lomim kosti i pušim cigare... a cigara nema.",
      lvl1_start: "Ajde da vidimo ko je jači, pičko!",
      lvl2_start: "Sad ide još luđe i krvavije!",
      come_get_some: "Dođi, jebem te u usta!",
      take_out_trash: "Vreme je da počistimo ova govna.",
      looking_good: "Ala sam lep, jebote!",
      much_better: "Uff... al' mi je laknulo, keve mi.",
      shake_it: "Mrdni to dupe, kurvo!",
      piece_of_cake: "Ma ovo je pičkin dim!",
      groovy: "E, to je već pos'o!",
      blow_it_out: "Nabij to sebi u šupak, majmune!",
      got_the_key: "Evo ga jebeni ključ!",
      hail_to_king: "Ko je ovde gazda, pičko?!",
      win_lvl2: "Pičkin dim! Ko je ovde gazda?!",
      death_boot: "Jebem ti mater...",
      death_damn: "U pičku materinu... ne ovako!",
      death_all_got: "To ti je sve, sisice?"
    },
    en: {
      menu_intro: "It's time to kick ass and chew bubble gum... and I'm all outta gum.",
      lvl1_start: "It's time to kick ass and chew bubble gum!",
      lvl2_start: "Bigger... and nastier!",
      come_get_some: "Come get some!",
      take_out_trash: "Time to take out the trash!",
      looking_good: "Damn, I'm looking good!",
      much_better: "Ahhh... much better!",
      shake_it: "Shake it, baby!",
      piece_of_cake: "Piece of cake!",
      groovy: "Groovy!",
      blow_it_out: "Blow it out your ass!",
      got_the_key: "I've got the key, baby!",
      hail_to_king: "Hail to the king, baby!",
      win_lvl2: "Piece of cake! Hail to the king, baby!",
      death_boot: "My boot...!",
      death_damn: "Damn... not like this!",
      death_all_got: "That all you got?"
    }
  };

  // Beschriftungen auf prozeduralen Texturen & Sprites (Pixel-Art)
  const TEXTURE_LABELS = {
    sr: {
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
    },
    en: {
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
    }
  };

  const GAMEOVER_QUOTE_IDS = ["death_boot", "death_damn", "death_all_got"];

  const LEVEL_META_BASE = {
    1: { id: 1, code: "E1L1", size: "26×26", nextLevelId: 2 },
    2: { id: 2, code: "E1L2", size: "34×32", nextLevelId: null }
  };

  function normalizeLang(lang) {
    return lang === "en" ? "en" : "sr";
  }

  let currentLang = DEFAULT_LANG;
  try {
    const saved = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (saved === "en" || saved === "sr") {
      currentLang = saved;
    }
  } catch (_) {}

  const listeners = [];

  function applyHtmlLang() {
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = currentLang === "sr" ? "sr-Latn" : "en";
    }
  }

  applyHtmlLang();

  function interpolate(str, params) {
    if (!params) return str;
    return str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
  }

  function getLanguage() {
    return currentLang;
  }

  function setLanguage(lang) {
    const next = normalizeLang(lang);
    if (next === currentLang) return currentLang;
    currentLang = next;
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, currentLang);
    } catch (_) {}
    applyHtmlLang();
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](currentLang); } catch (_) {}
    }
    return currentLang;
  }

  function t(key, params) {
    const dict = STRINGS[currentLang] || STRINGS.sr;
    const val = dict[key] !== undefined ? dict[key] : (STRINGS.sr[key] !== undefined ? STRINGS.sr[key] : key);
    return interpolate(val, params);
  }

  function quote(quoteId) {
    const dict = QUOTES[currentLang] || QUOTES.sr;
    return dict[quoteId] || QUOTES.sr[quoteId] || "";
  }

  function getRandomGameOverQuoteId() {
    return GAMEOVER_QUOTE_IDS[Math.floor(Math.random() * GAMEOVER_QUOTE_IDS.length)];
  }

  function texLabel(key) {
    const dict = TEXTURE_LABELS[currentLang] || TEXTURE_LABELS.sr;
    return dict[key] !== undefined ? dict[key] : (TEXTURE_LABELS.sr[key] || key);
  }

  function getLevelMeta(levelId) {
    const id = Number(levelId) === 2 ? 2 : 1;
    const base = LEVEL_META_BASE[id];
    return {
      id: base.id,
      code: base.code,
      size: base.size,
      nextLevelId: base.nextLevelId,
      title: t(`level_${id}_title`),
      name: t(`level_${id}_name`),
      btnLabel: t(`level_${id}_btn`),
      desc: t(`level_${id}_desc`)
    };
  }

  function getResLabel(resId) {
    const keyMap = {
      auto: "res_auto",
      legacy: "res_legacy",
      low: "res_low",
      medium: "res_medium",
      high: "res_high"
    };
    return t(keyMap[resId] || "res_auto");
  }

  function getWeaponNames() {
    return [t("hud_weapon_pistol"), t("hud_weapon_shotgun"), t("hud_weapon_rpg")];
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  return {
    DEFAULT_LANG,
    getLanguage,
    setLanguage,
    t,
    quote,
    getRandomGameOverQuoteId,
    texLabel,
    getLevelMeta,
    getResLabel,
    getWeaponNames,
    onChange
  };
})();
