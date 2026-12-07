'use strict';
/* Screen flow: which full-screen panel is visible, and the run lifecycle
   (start / resume / inventory open-close / reset / game over). The flow
   state itself lives in GAME.S.flow (core/state.js). */
window.GAME = window.GAME || {};

GAME.Screens = (function () {
  var $ = GAME.$;
  var SCREEN_IDS = ['loadingScreen', 'startMenu', 'howMenu', 'settingsMenu', 'pauseMenu', 'invPanel', 'gameOverMenu'];

  function show(id) {
    SCREEN_IDS.forEach(function (s) { $(s).classList.toggle('hidden', s !== id); });
    var flow = GAME.S.flow;
    $('hud').classList.toggle('hidden', !(flow === 'playing' || flow === 'paused' || flow === 'inv'));
  }

  function startRun() {
    GAME.S.flow = 'playing';
    show(null);
    $('hud').classList.remove('hidden');
    GAME.Input.lockPointer();
    GAME.HUD.objective('🌅 Day ' + GAME.S.day + ' — Gather wood, stone and food before nightfall.', 6500);
    GAME.S.dayObjectiveShown = true;
    GAME.Audio.play('levelDay');
  }
  function resumeGame() {
    GAME.S.flow = 'playing';
    show(null);
    $('hud').classList.remove('hidden');
    GAME.Input.lockPointer();
  }
  function pauseGame() {
    GAME.S.flow = 'paused';
    show('pauseMenu');
  }
  function openInventory() {
    GAME.S.flow = 'inv';
    $('invDetails').innerHTML = GAME.Inventory.detailsHTML();
    show('invPanel');
    $('hud').classList.remove('hidden');
    GAME.Audio.play('invOpen');
    document.exitPointerLock();
  }
  function closeInventory() {
    if (GAME.S.flow !== 'inv') return;
    resumeGame();
  }
  function resetRun() {
    GAME.Entities.clear();
    GAME.Player.reset();
    GAME.S.day = 1; GAME.S.tod = 0.345; GAME.S.lastTod = GAME.S.tod;
    GAME.S.dayObjectiveShown = false; GAME.S.nightWarned = false;
    GAME.World.updateChunks(GAME.Player.data.x, GAME.Player.data.z, GAME.GFX[GAME.S.settings.graphics].chunkRadius);
    GAME.HUD.update();
  }
  function gameOver() {
    GAME.S.flow = 'over';
    document.exitPointerLock();
    GAME.Audio.play('gameOver');
    var save = GAME.S.save, player = GAME.Player.data;
    if (GAME.S.day > save.bestDays || player.kills > save.bestKills) {
      save.bestDays = Math.max(save.bestDays, GAME.S.day);
      save.bestKills = Math.max(save.bestKills, player.kills);
      GAME.storeSave(save);
    }
    $('scoreDetails').innerHTML =
      '🌅 Reached: <b>Day ' + GAME.S.day + '</b><br>' +
      '☠ Zombies killed: <b>' + player.kills + '</b><br>' +
      '🎒 Items gathered: <b>' + player.gathered + '</b><br>' +
      '🏆 Best so far: Day ' + save.bestDays + ' · ' + save.bestKills + ' kills';
    show('gameOverMenu');
  }

  return {
    show: show,
    startRun: startRun,
    resumeGame: resumeGame,
    pauseGame: pauseGame,
    openInventory: openInventory,
    closeInventory: closeInventory,
    resetRun: resetRun,
    gameOver: gameOver
  };
})();
