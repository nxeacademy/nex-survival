'use strict';
/* Persistent save (localStorage) + the shared session state object.
   GAME.S is the one place cross-system mutable state lives: screen flow,
   engine/scene handles, clock and timers. Systems read/write it at call
   time, which keeps the module load order simple. */
window.GAME = window.GAME || {};

GAME.loadSave = function () {
  try {
    var raw = localStorage.getItem(GAME.SAVE_KEY);
    if (raw) {
      var data = JSON.parse(raw);
      return {
        bestDays: data.bestDays || 0,
        bestKills: data.bestKills || 0,
        settings: Object.assign({}, GAME.DEFAULT_SETTINGS, data.settings || {})
      };
    }
  } catch (e) { /* corrupted save -> defaults */ }
  return { bestDays: 0, bestKills: 0, settings: Object.assign({}, GAME.DEFAULT_SETTINGS) };
};

GAME.storeSave = function (save) {
  try { localStorage.setItem(GAME.SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage unavailable */ }
};

/* Session state (initialised by js/main.js at boot). */
GAME.S = {
  flow: 'loading',        // loading | menu | howto | settings | playing | paused | inv | over
  prevFlow: 'menu',
  save: null,             // { bestDays, bestKills, settings }
  settings: null,         // alias of save.settings
  engine: null, scene: null, camera: null, shadowGen: null, textures: null,
  day: 1,
  tod: 0.345,             // time of day 0..1 (0.345 ≈ 08:17)
  lastTod: 0.345,
  elapsed: 0,
  spawnTimer: 0, chunkTimer: 0, minimapTimer: 0, shadowTimer: 0,
  dayObjectiveShown: false, nightWarned: false
};
GAME.DAY_LEN = 300;       // seconds per full day
