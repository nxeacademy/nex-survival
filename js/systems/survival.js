'use strict';
/* Survival system: hunger drain (rate grows with the day), starvation and
   regeneration, and all incoming player damage. Cooking itself is an
   interaction — see systems/harvesting.js (doInteract at a campfire). */
window.GAME = window.GAME || {};

GAME.Survival = (function () {
  function damagePlayer(amount, source, opts) {
    if (GAME.S.flow !== 'playing') return;
    var player = GAME.Player.data;
    player.hp -= amount;
    player.hurtT = 0.35;
    if (opts && opts.kb) { player.kbX += opts.kb.x; player.kbZ += opts.kb.z; } // e.g. Brute slam
    if (player.hp <= 0) { player.hp = 0; GAME.HUD.update(); GAME.Screens.gameOver(); }
  }

  function update(dt) {
    var player = GAME.Player.data;
    var hungerRate = 0.30 + GAME.S.day * 0.012; // difficulty curve
    player.hunger = Math.max(0, player.hunger - hungerRate * dt);
    if (player.hunger <= 0) player.hp -= 2.0 * dt;
    else if (player.hunger > 70 && player.hp > 0) player.hp = Math.min(100, player.hp + 0.9 * dt);
    if (player.hp <= 0) { player.hp = 0; GAME.HUD.update(); GAME.Screens.gameOver(); return; }
    GAME.HUD.update();
  }

  return { damagePlayer: damagePlayer, update: update };
})();
