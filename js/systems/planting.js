'use strict';
/* Planting system (FEATURES PASS): the player plants trees with his
   own hands. Felling any tree drops a 🌱 sapling (systems/harvesting.js
   grants it); standing on grass and pressing G starts a short
   hands-in-the-dirt channel (shown on the HUD progress bar, cancelled
   by moving), and on completion a sprout appears at the spot in front
   of the hero. It then GROWS on game time through real stages —
   sprout → young pine → the full world pine (built by the world's own
   GAME.Vegetation.tree, so a mature planted tree is a normal
   gatherable: solid trunk collider, 3 axe hits, 3 wood, and it drops
   another sapling when felled). Planted trees use the tag 'planted',
   so chunk unloading never removes them, and the planted count lives
   in the inventory (inv.planted) and the HUD 🌳 chip. */
window.GAME = window.GAME || {};

GAME.Planting = (function () {
  var GROW = [22, 45]; // game-seconds: sprout -> young at 22, -> full tree at 45
  var entries = [];    // { x, z, root, stage, age }
  var channel = null;  // { t, dur, x, z }

  function ensureInv() {
    var inv = GAME.Player.data.inv;
    if (inv.saplings === undefined) inv.saplings = 0;
    if (inv.planted === undefined) inv.planted = 0;
    return inv;
  }

  function stageRoot(x, z, stage) {
    var ctx = GAME.World.ctx, scene = ctx.scene, mats = ctx.mats;
    var root = new BABYLON.TransformNode('plantedTree', scene);
    root.position.set(x, GAME.heightAt(x, z), z);
    function cyl(dt, db, h, mat, y) {
      var m = BABYLON.MeshBuilder.CreateCylinder('saplingPart', { diameterTop: dt, diameterBottom: db, height: h, radialSegments: 6 }, scene);
      m.material = mat; m.parent = root; m.position.y = y; m.castShadow = true; return m;
    }
    function sph(d, mat, x, y, z, sy) {
      var m = BABYLON.MeshBuilder.CreateSphere('saplingPart', { diameter: d, segments: 7 }, scene);
      m.material = mat; m.parent = root; m.position.set(x, y, z);
      if (sy) m.scaling.y = sy; m.castShadow = true; return m;
    }
    if (stage === 0) { // sprout: a bent stem and two first leaves
      cyl(0.03, 0.05, 0.3, mats.tuft, 0.15);
      sph(0.17, mats.leaf, -0.09, 0.34, 0, 0.55);
      sph(0.14, mats.leaf, 0.08, 0.42, 0.03, 0.55);
    } else { // young pine: real little trunk + two cone tiers
      cyl(0.09, 0.16, 1.05, mats.trunk, 0.52);
      cyl(0.02, 1.05, 1.15, mats.pine, 1.45);
      cyl(0.02, 0.7, 0.95, mats.pine, 2.1);
    }
    return root;
  }

  function spotInFront() {
    var p = GAME.Player.data;
    var fx = Math.sin(p.facing), fz = Math.cos(p.facing);
    return { x: p.x + fx * 1.35, z: p.z + fz * 1.35 };
  }

  function spotProblem(x, z) {
    if (GAME.isWater(x, z) || GAME.World.surfaceAt(x, z) !== 'grass') return 'Plant on grass — not in water, on a road or on a floor';
    if (GAME.Collision.overlapsSolid(x, z, 0.45, GAME.heightAt(x, z))) return 'Too close to something solid';
    if (GAME.World.nearestCampfire(x, z, 1.8)) return 'Too close to a campfire';
    for (var i = 0; i < entries.length; i++) if (GAME.dist2d(x, z, entries[i].x, entries[i].z) < 1.4) return 'Too close to another planted tree';
    return null;
  }

  function tryPlant() {
    if (channel) return;
    if (GAME.Fieldcraft && GAME.Fieldcraft.channeling()) return;
    var inv = ensureInv();
    if (inv.saplings <= 0) { GAME.HUD.toast('No 🌱 saplings — fell a tree to get one', 2000); return; }
    var s = spotInFront();
    var problem = spotProblem(s.x, s.z);
    if (problem) { GAME.HUD.toast(problem, 1800); return; }
    channel = { t: 0, dur: 1.1, x: s.x, z: s.z };
    GAME.Audio.play('berryPick', { vol: 0.7 });
  }

  function finishPlant(spot) {
    var inv = ensureInv();
    var problem = spotProblem(spot.x, spot.z); // re-check: the world may have changed mid-channel
    if (problem || inv.saplings <= 0) { GAME.HUD.toast(problem || 'No 🌱 saplings left', 1600); return; }
    inv.saplings--; inv.planted++;
    entries.push({ x: spot.x, z: spot.z, root: stageRoot(spot.x, spot.z, 0), stage: 0, age: 0 });
    GAME.Audio.play('pickup');
    GAME.HUD.toast('🌱 Planted! It will grow over time');
    GAME.HUD.update();
  }

  function growEntry(e) {
    e.root.dispose();
    if (e.stage === 0) {
      e.stage = 1;
      e.root = stageRoot(e.x, e.z, 1);
      return;
    }
    // mature: hand over to the world's own tree builder — a real,
    // choppable gatherable with the standard trunk collider
    var g = GAME.Vegetation.tree(GAME.World.ctx, e.x, e.z, GAME.rng((e.x * 131 + e.z * 197) | 0), 'planted');
    e.stage = 2; e.root = null; e.tree = g;
  }

  function advance(seconds) {
    entries.forEach(function (e) {
      if (e.stage >= 2) return;
      e.age += seconds;
      while (e.stage < 2 && e.age >= GROW[e.stage]) { e.age -= GROW[e.stage]; growEntry(e); }
    });
  }

  function init() {
    ensureInv();
    document.addEventListener('keydown', function (ev) {
      if (GAME.S.flow === 'playing' && ev.code === 'KeyG') tryPlant();
    });
  }

  function update(dt) {
    ensureInv();
    if (channel) {
      var k = GAME.Input.keys;
      if (k['KeyW'] || k['KeyA'] || k['KeyS'] || k['KeyD']) { // moving cancels the planting
        channel = null; GAME.HUD.channel(null);
        GAME.HUD.toast('Planting cancelled', 1200);
      } else {
        channel.t += dt;
        GAME.HUD.channel('🌱 Planting by hand…', channel.t / channel.dur);
        if (channel.t >= channel.dur) { var done = channel; channel = null; GAME.HUD.channel(null); finishPlant(done); }
      }
    }
    advance(dt);
  }

  return {
    init: init, update: update,
    tryPlant: tryPlant,
    channeling: function () { return !!channel; },
    entries: entries,
    advance: advance, // also the QA hook: fast-forward growth on demand
    GROW: GROW
  };
})();
