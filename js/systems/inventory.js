'use strict';
/* Inventory system: eating (cooked > raw > berries priority) and the
   inventory panel's detail markup. Counts live on GAME.Player.data.inv;
   the HUD chips are rendered by ui/hud.js. */
window.GAME = window.GAME || {};

GAME.Inventory = (function () {
  function eat() {
    var player = GAME.Player.data;
    if (player.eatCd > 0) return;
    var inv = player.inv;
    if (inv.cookedMeat > 0) { inv.cookedMeat--; player.hunger = Math.min(100, player.hunger + 45); player.hp = Math.min(100, player.hp + 8); }
    else if (inv.rawMeat > 0) { inv.rawMeat--; player.hunger = Math.min(100, player.hunger + 22); }
    else if (inv.berries > 0) { inv.berries--; player.hunger = Math.min(100, player.hunger + 12); GAME.Audio.play('drink'); }
    else { GAME.HUD.toast('No food — gather berries or hunt deer', 1800); return; }
    player.eatCd = 0.9;
    GAME.Audio.play('eat');
    GAME.HUD.toast('🍽 Ate food');
    GAME.HUD.update();
  }

  function detailsHTML() {
    var player = GAME.Player.data;
    var inv = player.inv;
    return '🪵 Wood: <b>' + inv.wood + '</b> &nbsp; 🪨 Stone: <b>' + inv.stone + '</b><br>' +
      '🥩 Raw Meat: <b>' + inv.rawMeat + '</b> &nbsp; 🍗 Cooked Meat: <b>' + inv.cookedMeat + '</b><br>' +
      '🫐 Berries: <b>' + inv.berries + '</b><br>' +
      '⚔️ Sword: <b>' + (GAME.Equipment ? GAME.Equipment.stateLabel() : 'Kept') + '</b> (R equip · X sheathe)<br>' +
      '🌱 Saplings: <b>' + (inv.saplings || 0) + '</b> &nbsp; 🌳 Planted by hand: <b>' + (inv.planted || 0) + '</b> (G to plant)<br>' +
      '☠ Zombies killed: <b>' + player.kills + '</b> · Items gathered: <b>' + player.gathered + '</b>';
  }

  return { eat: eat, detailsHTML: detailsHTML };
})();
