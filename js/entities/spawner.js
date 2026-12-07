'use strict';
/* Entities facade + spawner: the shared entity registry, mesh-part
   builders, movement/separation (through GAME.Collision — the exact same
   resolver as the player, so NPCs cannot walk through trees, walls,
   fences, crates or rocks, and step onto low rocks/floors the same way),
   population control and damage/death.
   Each kind registers itself from its own file:
     zombie.js · deer.js · wolf.js · ambient.js (rabbits + birds). */
window.GAME = window.GAME || {};

GAME.Entities = (function () {
  var scene = null;
  var list = [];
  var mats = {};
  var idCounter = 1;
  var hooks = { onDamagePlayer: function () {}, onDeath: function () {} };
  var builders = {}, updaters = {}, animators = {}, matInits = {};

  function M(name, color, emissive) {
    var m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseColor = color;
    if (emissive) m.emissiveColor = emissive;
    m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
    return m;
  }
  function part(parent, geo, material, x, y, z) {
    var m;
    if (geo.t === 'box') m = BABYLON.MeshBuilder.CreateBox('p', { width: geo.w, height: geo.h, depth: geo.d }, scene);
    else if (geo.t === 'sph') m = BABYLON.MeshBuilder.CreateIcoSphere('p', { radius: geo.r, subdivisions: 1, flat: true }, scene);
    else m = BABYLON.MeshBuilder.CreateCylinder('p', { diameterTop: geo.dt, diameterBottom: geo.db, height: geo.h, radialSegments: geo.rs || 6 }, scene);
    m.material = material; m.parent = parent; m.position.set(x, y, z);
    m.castShadow = true; m.checkCollisions = true;
    return m;
  }
  function box(parent, material, w, h, d, x, y, z) { return part(parent, { t: 'box', w: w, h: h, d: d }, material, x, y, z); }

  function baseEntity(kind, x, z, radius, hp, mass) {
    var root = new BABYLON.TransformNode(kind, scene);
    var gy = GAME.Collision.supportHeight(x, z, GAME.heightAt(x, z));
    root.position.set(x, gy, z);
    var e = {
      id: idCounter++, kind: kind, root: root, x: x, z: z, feetY: gy,
      radius: radius, hp: hp, maxHp: hp, mass: mass || 1, alive: true, state: 'wander',
      dirX: Math.random() - 0.5, dirZ: Math.random() - 0.5,
      stateT: 0, walkPhase: Math.random() * 6, attackCd: 0, soundT: 3 + Math.random() * 8,
      speedNow: 0, headPivot: null, parts: {}
    };
    list.push(e);
    return e;
  }

  function findSpawnPos(playerPos, minD, maxD) {
    for (var tries = 0; tries < 12; tries++) {
      var a = Math.random() * Math.PI * 2;
      var d = minD + Math.random() * (maxD - minD);
      var x = playerPos.x + Math.cos(a) * d, z = playerPos.z + Math.sin(a) * d;
      if (GAME.isWater(x, z)) continue;
      var gy = GAME.heightAt(x, z);
      if (GAME.Collision.overlapsSolid(x, z, 0.55, gy)) continue;
      return { x: x, z: z };
    }
    return null;
  }

  function moveEntity(e, dx, dz, dt) {
    if (dx === 0 && dz === 0) { e.speedNow = 0; return; }
    var pos = { x: e.x, z: e.z };
    var support = GAME.Collision.move(pos, e.radius, e.feetY, dx, dz);
    // refuse deep water
    if (GAME.heightAt(pos.x, pos.z) < GAME.WATER_LEVEL - 0.35) return;
    e.x = pos.x; e.z = pos.z;
    e.speedNow = Math.sqrt(dx * dx + dz * dz) / Math.max(dt, 0.001);
    e.feetY = support;
    e.root.position.x = e.x; e.root.position.z = e.z;
    // smooth vertical follow (steps, slopes)
    var targetY = support;
    e.root.position.y += (targetY - e.root.position.y) * Math.min(1, dt * 10);
    e.feetY = e.root.position.y;
    e.root.rotation.y = Math.atan2(dx, dz);
  }

  function separate(dt) {
    for (var i = 0; i < list.length; i++) {
      var a = list[i]; if (!a.alive || a.kind === 'bird') continue;
      for (var j = i + 1; j < list.length; j++) {
        var b = list[j]; if (!b.alive || b.kind === 'bird') continue;
        var d = GAME.dist2d(a.x, a.z, b.x, b.z), min = a.radius + b.radius + 0.08;
        if (d > 0.001 && d < min) {
          // mass-weighted: heavier bodies (Brute, mass 4) barely move
          var overlap = min - d;
          var ima = 1 / a.mass, imb = 1 / b.mass, itot = ima + imb;
          var pushA = overlap * (ima / itot), pushB = overlap * (imb / itot);
          var nx = (b.x - a.x) / d, nz = (b.z - a.z) / d;
          var pa = { x: a.x, z: a.z }, pb = { x: b.x, z: b.z };
          GAME.Collision.move(pa, a.radius, a.feetY, -nx * pushA, -nz * pushA);
          GAME.Collision.move(pb, b.radius, b.feetY, nx * pushB, nz * pushB);
          a.x = pa.x; a.z = pa.z; b.x = pb.x; b.z = pb.z;
          a.root.position.x = a.x; a.root.position.z = a.z;
          b.root.position.x = b.x; b.root.position.z = b.z;
        }
      }
    }
  }

  function wanderDir(e, dt) {
    e.stateT -= dt;
    if (e.stateT <= 0) {
      e.stateT = 2 + Math.random() * 3.5;
      var a = Math.random() * Math.PI * 2;
      e.dirX = Math.cos(a); e.dirZ = Math.sin(a);
      if (Math.random() < 0.3) { e.dirX = 0; e.dirZ = 0; } // idle pause
    }
  }

  function animate(e, dt, t) {
    e.walkPhase += dt * (2 + e.speedNow * 1.6);
    if (animators[e.kind]) animators[e.kind](e, dt, t);
  }

  return {
    list: list,
    mats: mats,
    /* Kind files plug in here: { build, update, animate, initMats }. */
    register: function (kind, def) {
      builders[kind] = def.build;
      updaters[kind] = def.update;
      if (def.animate) animators[kind] = def.animate;
      if (def.initMats) matInits[kind] = def.initMats;
    },
    /* Shared helpers for kind files. */
    kit: {
      get scene() { return scene; },
      mats: mats,
      M: M, part: part, box: box,
      base: baseEntity,
      move: moveEntity,
      wander: wanderDir,
      damagePlayer: function (amount, source, opts) { hooks.onDamagePlayer(amount, source, opts); }
    },
    setHooks: function (h) { hooks = h; },
    init: function (sc) {
      scene = sc;
      Object.keys(matInits).forEach(function (k) { matInits[k](M, mats); });
    },
    spawn: function (kind, playerPos, spawnCtx) {
      var p = findSpawnPos(playerPos, kind === 'zombie' ? 38 : 18, kind === 'zombie' ? 70 : 55);
      if (!p) return null;
      return builders[kind](p.x, p.z, spawnCtx);
    },
    spawnAt: function (kind, x, z, spawnCtx) { return builders[kind](x, z, spawnCtx); },
    count: function (kind) { return list.filter(function (e) { return e.kind === kind && e.alive; }).length; },
    /* Difficulty curve: zombie numbers & night pressure grow with the day. */
    ensurePopulations: function (ctx) {
      var zTarget = ctx.isNight ? Math.min(4 + ctx.day * 2, 10) : Math.min(1 + ctx.day, 4);
      if (this.count('zombie') < zTarget) this.spawn('zombie', ctx.player, ctx);
      if (this.count('deer') < 4) this.spawn('deer', ctx.player);
      var wTarget = Math.min(2 + Math.floor(ctx.day / 2), 4);
      if (this.count('wolf') < wTarget) this.spawn('wolf', ctx.player);
      if (this.count('rabbit') < 4) this.spawn('rabbit', ctx.player);
      if (this.count('bird') < 5) {
        var b = this.spawn('bird', ctx.player);
        if (b) { b.centerX = ctx.player.x; b.centerZ = ctx.player.z; }
      }
    },
    damage: function (e, dmg, opts) {
      e.hp -= dmg;
      // axe knockback, resisted by mass (a Brute barely budges)
      if (opts && opts.fromX != null && e.alive) {
        var kdx = e.x - opts.fromX, kdz = e.z - opts.fromZ;
        var kd = Math.sqrt(kdx * kdx + kdz * kdz) || 1;
        var impulse = 0.55 / e.mass;
        var kp = { x: e.x, z: e.z };
        GAME.Collision.move(kp, e.radius, e.feetY, kdx / kd * impulse, kdz / kd * impulse);
        e.x = kp.x; e.z = kp.z;
        e.root.position.x = e.x; e.root.position.z = e.z;
      }
      // knockback flash
      e.root.getChildMeshes().forEach(function (m) { if (m.material && m.material.emissiveColor) m.material = m.material; });
      if (e.hp <= 0 && e.alive) {
        e.alive = false;
        if (e.kind === 'zombie') GAME.Audio.play('zombieDeath', { pos: e });
        hooks.onDeath(e);
        // ASSET PASS: an imported model plays its own Death clip —
        // skip the procedural fall-over rotation for it.
        if (e.model && e.model.playOnce('death')) {
          var mroot = e.root;
          setTimeout(function () { mroot.dispose(); }, 2400);
          var midx = list.indexOf(e); if (midx >= 0) list.splice(midx, 1);
          return true;
        }
        // fall over, then remove
        var root = e.root, t0 = performance.now();
        var iv = setInterval(function () {
          var f = Math.min(1, (performance.now() - t0) / 450);
          root.rotation.x = -f * Math.PI / 2;
          if (f >= 1) { clearInterval(iv); setTimeout(function () { root.dispose(); }, 2500); }
        }, 30);
        var idx = list.indexOf(e); if (idx >= 0) list.splice(idx, 1);
        return true;
      }
      return false;
    },
    update: function (dt, ctx, t) {
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e.alive) continue;
        if (e.kind !== 'bird' && GAME.dist2d(e.x, e.z, ctx.player.x, ctx.player.z) > 130) {
          e.root.dispose(); list.splice(i, 1); i--; continue; // despawn far away
        }
        if (updaters[e.kind]) updaters[e.kind](e, dt, ctx);
        if (e.despawn) { e.root.dispose(); list.splice(i, 1); i--; continue; }
        animate(e, dt, t);
      }
      separate(dt);
    },
    clear: function () {
      list.forEach(function (e) { e.root.dispose(); });
      list.length = 0;
    }
  };
})();
