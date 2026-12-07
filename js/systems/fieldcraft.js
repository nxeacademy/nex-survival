'use strict';
/* Fieldcraft (FEATURES PASS) — the two extra real survival basics
   chosen for this pass, both built on systems the game already had:
     DRINK (C): at a river bank or lake shore, a short channelled
       drink (the 'drink' sound already existed for berries) that
       restores stamina and a little health. Water proximity uses the
       same river/lake maths as the ambient-audio feed in main.js.
     PLACE CAMPFIRE (B): build your OWN campfire anywhere valid for
       5 wood + 3 stone, using the world's real campfire builder
       (GAME.Campfire.build) — so a placed fire is a true campfire:
       it flickers, lights the night, registers for cooking with E
       and shows in fire-proximity audio, exactly like the village
       fires. Placed fires use the tag 'player', so chunk unloading
       never removes them.
   Why these two: both hook straight into existing, tested systems
   (campfire registry + water geometry) and close real survival loops
   — stamina management away from food, and cooking/safety anywhere —
   instead of half-finished novelties. */
window.GAME = window.GAME || {};

GAME.Fieldcraft = (function () {
  var FIRE_COST = { wood: 5, stone: 3 };
  var channel = null;   // drinking channel { t, dur }
  var drinkCd = 0;

  function nearWater() {
    var p = GAME.Player.data;
    var riverD = Math.abs(p.x - GAME.riverX(p.z));
    var lakeD = GAME.dist2d(p.x, p.z, GAME.LAKE.x, GAME.LAKE.z) - GAME.LAKE.r;
    return riverD < 4.2 || lakeD < 3.5;
  }

  function tryDrink() {
    if (channel || drinkCd > 0) return;
    if (GAME.Planting && GAME.Planting.channeling()) return;
    if (!nearWater()) { GAME.HUD.toast('No water here — drink at a river or the lake', 1800); return; }
    var p = GAME.Player.data;
    if (p.stamina >= 99 && p.hp >= 99) { GAME.HUD.toast('You are fine — no need to drink', 1400); return; }
    channel = { t: 0, dur: 0.9 };
    GAME.Audio.play('drink');
  }

  function finishDrink() {
    var p = GAME.Player.data;
    p.stamina = Math.min(100, p.stamina + 45);
    p.hp = Math.min(100, p.hp + 3);
    drinkCd = 4;
    GAME.Audio.play('pickup', { vol: 0.6 });
    GAME.HUD.toast('💧 Drank fresh water — stamina restored');
    GAME.HUD.update();
  }

  function placeCampfire() {
    var p = GAME.Player.data;
    var inv = p.inv;
    var fx = Math.sin(p.facing), fz = Math.cos(p.facing);
    var x = p.x + fx * 1.9, z = p.z + fz * 1.9;
    if (inv.wood < FIRE_COST.wood || inv.stone < FIRE_COST.stone) {
      GAME.HUD.toast('Campfire needs ' + FIRE_COST.wood + ' 🪵 + ' + FIRE_COST.stone + ' 🪨 (you have ' + inv.wood + ' 🪵, ' + inv.stone + ' 🪨)', 2200);
      return;
    }
    if (GAME.isWater(x, z) || GAME.World.surfaceAt(x, z) === 'water') { GAME.HUD.toast('Cannot build a fire in water', 1600); return; }
    if (Math.abs(GAME.heightAt(x, z) - p.feetY) > 1.4) { GAME.HUD.toast('Ground too steep for a campfire', 1600); return; }
    if (GAME.Collision.overlapsSolid(x, z, 1.0, GAME.heightAt(x, z))) { GAME.HUD.toast('Too close to something solid', 1600); return; }
    if (GAME.World.nearestCampfire(x, z, 3.4)) { GAME.HUD.toast('There is already a campfire nearby', 1600); return; }
    inv.wood -= FIRE_COST.wood; inv.stone -= FIRE_COST.stone;
    GAME.Campfire.build(GAME.World.ctx, x, z, true, 'player');
    GAME.Audio.play('rockBreak', { pos: { x: x, z: z }, vol: 0.7 });
    GAME.Audio.play('cook', { pos: { x: x, z: z }, vol: 0.8 });
    GAME.HUD.toast('🔥 Campfire built — cook with E, rest by its light');
    GAME.HUD.update();
  }

  function init() {
    document.addEventListener('keydown', function (ev) {
      if (GAME.S.flow !== 'playing') return;
      if (ev.code === 'KeyC') tryDrink();
      else if (ev.code === 'KeyB') placeCampfire();
    });
  }

  function update(dt) {
    drinkCd = Math.max(0, drinkCd - dt);
    if (!channel) return;
    var k = GAME.Input.keys;
    if (k['KeyW'] || k['KeyA'] || k['KeyS'] || k['KeyD']) {
      channel = null; GAME.HUD.channel(null);
      GAME.HUD.toast('Drinking cancelled', 1200);
      return;
    }
    channel.t += dt;
    GAME.HUD.channel('💧 Drinking…', channel.t / channel.dur);
    if (channel.t >= channel.dur) { channel = null; GAME.HUD.channel(null); finishDrink(); }
  }

  return {
    init: init, update: update,
    tryDrink: tryDrink, placeCampfire: placeCampfire,
    nearWater: nearWater,
    channeling: function () { return !!channel; },
    FIRE_COST: FIRE_COST
  };
})();
