'use strict';
/* Harvesting & interaction: axe targeting (gatherables + entities in the
   facing arc), chopping/mining, berry picking, campfire cooking (E), and
   loot granted when an entity dies. */
window.GAME = window.GAME || {};

GAME.Harvest = (function () {
  function nearestTarget(range, arcCos) {
    var player = GAME.Player.data;
    var f = GAME.Input.forwardVec();
    var best = null, bestScore = 1e9;
    function consider(obj, x, z, kind) {
      var dx = x - player.x, dz = z - player.z;
      var d = Math.sqrt(dx * dx + dz * dz);
      if (d > range) return;
      var dot = d < 1.3 ? 1 : (dx * f.x + dz * f.z) / (d || 1);
      if (dot < arcCos) return;
      var score = d - dot;
      if (score < bestScore) { bestScore = score; best = { obj: obj, kind: kind, dist: d }; }
    }
    GAME.World.gatherables.forEach(function (g) {
      if (!g.alive) return;
      if (g.kind === 'bush' && !g.hasBerries) return;
      consider(g, g.x, g.z, 'gather');
    });
    GAME.Entities.list.forEach(function (e) { if (e.alive && e.kind !== 'bird') consider(e, e.x, e.z, 'entity'); });
    return best;
  }

  function harvest(g) {
    var player = GAME.Player.data;
    g.alive = false;
    GAME.Collision.remove(g.collider);
    var idx = GAME.World.gatherables.indexOf(g); if (idx >= 0) GAME.World.gatherables.splice(idx, 1);
    if (g.kind === 'tree') {
      GAME.Audio.play('treeFall', { pos: g });
      player.inv.wood += g.yieldAmount; player.gathered += g.yieldAmount;
      // FEATURES PASS: every felled tree also drops a plantable sapling
      if (player.inv.saplings === undefined) player.inv.saplings = 0;
      player.inv.saplings++; player.gathered++;
      GAME.HUD.toast('🪵 +' + g.yieldAmount + ' Wood · 🌱 +1 Sapling');
      var root = g.node, t0 = performance.now();
      var iv = setInterval(function () {
        var f = Math.min(1, (performance.now() - t0) / 700);
        root.rotation.x = f * 1.35;
        if (f >= 1) { clearInterval(iv); setTimeout(function () { root.dispose(); }, 1600); }
      }, 30);
    } else {
      GAME.Audio.play('rockBreak', { pos: g });
      player.inv.stone += g.yieldAmount; player.gathered += g.yieldAmount;
      GAME.HUD.toast('🪨 +' + g.yieldAmount + ' Stone');
      if (g.node) g.node.dispose();
    }
    GAME.HUD.update();
  }

  function pickBerries(g) {
    var player = GAME.Player.data;
    g.hasBerries = false;
    g.regrowAt = performance.now() / 1000 + 90;
    g.berries.forEach(function (b) { b.isVisible = false; });
    player.inv.berries += g.yieldAmount; player.gathered += g.yieldAmount;
    GAME.Audio.play('berryPick', { pos: g });
    GAME.Audio.play('pickup');
    GAME.HUD.toast('🫐 +' + g.yieldAmount + ' Berries');
    GAME.HUD.update();
  }

  function doAttack() {
    var player = GAME.Player.data;
    if (player.swingT > 0) return;
    player.swingT = 0.38;
    GAME.Audio.play('swing');
    // FEATURES PASS: a drawn sword (systems/equipment.js) is the
    // combat weapon — longer reach and double damage vs entities.
    // The axe stays the harvesting tool: gatherables are unaffected.
    var swordDrawn = !!(GAME.Equipment && GAME.Equipment.isDrawn());
    var range = swordDrawn ? GAME.Equipment.RANGE : 3.2;
    var entDamage = swordDrawn ? GAME.Equipment.DAMAGE : 1;
    setTimeout(function () {
      if (GAME.S.flow !== 'playing') return;
      var hit = nearestTarget(range, 0.35);
      if (!hit) return;
      if (hit.kind === 'entity') {
        var died = GAME.Entities.damage(hit.obj, entDamage, { fromX: GAME.Player.data.x, fromZ: GAME.Player.data.z });
        GAME.Audio.play(hit.obj.kind === 'zombie' ? 'chop' : 'mine', { pos: hit.obj });
        if (!died) GAME.HUD.toast((hit.obj.label || hit.obj.kind) + ' ' + Math.max(0, hit.obj.hp) + ' HP', 700);
      } else {
        var g = hit.obj;
        if (g.kind === 'bush') { pickBerries(g); return; }
        GAME.Audio.play(g.kind === 'tree' ? 'chop' : 'mine', { pos: g });
        g.hp--;
        if (g.node) { g.node.rotation.z = 0.05; setTimeout(function () { if (g.node) g.node.rotation.z = 0; }, 90); }
        if (g.hp <= 0) harvest(g);
        else GAME.HUD.toast((g.kind === 'tree' ? '🌲' : '🪨') + ' ' + g.hp + ' hits left', 700);
      }
    }, 130);
  }

  function doInteract() {
    var player = GAME.Player.data;
    // cook at campfire first
    var fire = GAME.World.nearestCampfire(player.x, player.z, 3.6);
    if (fire && player.inv.rawMeat > 0) {
      GAME.Audio.play('cook', { pos: fire });
      GAME.HUD.toast('🍳 Cooking…', 1200);
      setTimeout(function () {
        if (player.inv.rawMeat > 0) {
          player.inv.rawMeat--; player.inv.cookedMeat++;
          GAME.Audio.play('pickup');
          GAME.HUD.toast('🍗 +1 Cooked Meat');
          GAME.HUD.update();
        }
      }, 1100);
      return;
    }
    var hit = nearestTarget(2.8, 0.1);
    if (hit && hit.kind === 'gather' && hit.obj.kind === 'bush') pickBerries(hit.obj);
  }

  /* Loot hook, wired to GAME.Entities.setHooks in js/main.js. */
  function onEntityDeath(e) {
    var player = GAME.Player.data;
    if (e.kind === 'zombie') {
      player.kills++;
      if (Math.random() < 0.35) { player.inv.rawMeat++; player.gathered++; GAME.HUD.toast('🥩 +1 Raw Meat (zombie loot?)', 1400); }
      else GAME.HUD.toast('☠ Zombie down', 1200);
    } else if (e.kind === 'deer') {
      player.inv.rawMeat += 2; player.gathered += 2;
      GAME.Audio.play('pickup');
      GAME.HUD.toast('🥩 +2 Raw Meat — cook it at a campfire', 2400);
    } else if (e.kind === 'wolf') {
      player.inv.rawMeat++; player.gathered++;
      GAME.HUD.toast('🐺 Wolf down · +1 Raw Meat', 1800);
    }
    GAME.HUD.update();
  }

  return {
    nearestTarget: nearestTarget,
    attack: doAttack,
    interact: doInteract,
    onEntityDeath: onEntityDeath
  };
})();
