'use strict';
/* GAME.World facade: owns the shared world context (scene handles,
   materials, gatherables, campfires, floor zones), generates the chunked
   world around the player, and orchestrates the per-frame world updates
   (village flames, water, berry-bush regrow).
   Module map: terrain.js (heightfield + ground meshes) · water.js (sheet)
   · sky.js (day-night/lighting) · vegetation.js (trees/rocks/bushes/tufts)
   · village.js (houses/fences/crates/watchtower/campfires)
   · collision.js (solid registry + resolver) · textures.js (canvas art). */
window.GAME = window.GAME || {};

GAME.World = (function () {
  var CHUNK = 64;
  var ctx = {
    scene: null, textures: null, mats: null,
    gatherables: [], campfires: [], floorZones: [],
    density: 0.8
  };
  var chunks = new Map();

  function mat(name, tex, color) {
    var m = new BABYLON.StandardMaterial(name, ctx.scene);
    if (tex) m.diffuseTexture = tex;
    if (color) m.diffuseColor = color;
    m.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
    return m;
  }
  function makeMaterials() {
    var T = ctx.textures, mats = {};
    mats.ground = mat('groundMat', T.grass, new BABYLON.Color3(1, 1, 1));
    mats.trunk = mat('trunkMat', T.wood, new BABYLON.Color3(0.72, 0.55, 0.38));
    mats.wood = mat('woodMat', T.wood, new BABYLON.Color3(1, 1, 1));
    mats.stone = mat('stoneMat', T.stone, new BABYLON.Color3(1, 1, 1));
    mats.roof = mat('roofMat', T.roof, new BABYLON.Color3(1, 1, 1));
    mats.pine = mat('pineMat', null, new BABYLON.Color3(0.16, 0.38, 0.2));
    mats.leaf = mat('leafMat', null, new BABYLON.Color3(0.32, 0.58, 0.26));
    mats.tuft = mat('tuftMat', null, new BABYLON.Color3(0.36, 0.62, 0.28));
    mats.berry = mat('berryMat', null, new BABYLON.Color3(0.75, 0.15, 0.3));
    mats.berry.emissiveColor = new BABYLON.Color3(0.25, 0.02, 0.05);
    return mats;
  }

  function buildChunk(cx, cz) {
    var key = cx + ',' + cz;
    if (chunks.has(key)) return;
    var tag = 'chunk' + key;
    var meshes = [GAME.Terrain.buildGround(ctx, cx, cz, CHUNK, tag)];
    var rng = GAME.rng(cx * 73856093 ^ cz * 19349663 ^ 987643210);
    var density = ctx.density;
    var placed = [];
    function farFromOthers(x, z, d) {
      for (var i = 0; i < placed.length; i++) if (GAME.dist2d(x, z, placed[i][0], placed[i][1]) < d) return false;
      return true;
    }
    function tryPlace(fn, count) {
      for (var i = 0; i < count; i++) {
        var x = cx * CHUNK + (rng() - 0.5) * CHUNK;
        var z = cz * CHUNK + (rng() - 0.5) * CHUNK;
        if (GAME.isWater(x, z)) continue;
        if (Math.abs(x - GAME.roadX(z)) < 4.2) continue;
        if (GAME.dist2d(x, z, 0, 0) < GAME.VILLAGE.r + 4) continue;
        if (rng() > GAME.Vegetation.zoneDensity(x, z)) continue;
        if (!farFromOthers(x, z, 4.0)) continue;
        placed.push([x, z]);
        var g = fn(x, z, rng, tag);
        if (g) meshes = meshes.concat(g.meshes, [g.node]);
      }
    }
    tryPlace(function (x, z, r, t) { return GAME.Vegetation.tree(ctx, x, z, r, t); }, Math.round(12 * density));
    tryPlace(function (x, z, r, t) { return GAME.Vegetation.rock(ctx, x, z, r, t); }, Math.round(5 * density));
    tryPlace(function (x, z, r, t) { return GAME.Vegetation.bush(ctx, x, z, r, t); }, Math.round(6 * density));
    GAME.Vegetation.tufts(ctx, cx, cz, CHUNK, rng, meshes);
    chunks.set(key, { meshes: meshes, tag: tag });
  }

  function disposeChunk(key) {
    var ch = chunks.get(key);
    if (!ch) return;
    ch.meshes.forEach(function (m) { if (m && m.dispose) m.dispose(); }); // shared materials/textures are NOT disposed (default args)
    GAME.Collision.removeByTag(ch.tag);
    for (var i = ctx.gatherables.length - 1; i >= 0; i--) if (ctx.gatherables[i].tag === ch.tag) ctx.gatherables.splice(i, 1);
    chunks.delete(key);
  }

  return {
    CHUNK: CHUNK,
    ctx: ctx,
    gatherables: ctx.gatherables,
    campfires: ctx.campfires,
    init: function (scene, textures, density) {
      ctx.scene = scene; ctx.textures = textures; ctx.density = density || 0.8;
      scene.collisionsEnabled = true;
      ctx.mats = makeMaterials();
      GAME.Water.init(ctx);
      GAME.Village.build(ctx);
      GAME.Roads.build(ctx);
      GAME.River.build(ctx);
      GAME.Lake.build(ctx);
    },
    setDensity: function (d) { ctx.density = d; },
    /* Ensure chunks around x,z; returns how many were built this call. */
    updateChunks: function (x, z, radius) {
      var pcx = Math.floor(x / CHUNK), pcz = Math.floor(z / CHUNK);
      var built = 0;
      for (var i = -radius; i <= radius; i++) for (var j = -radius; j <= radius; j++) {
        var key = (pcx + i) + ',' + (pcz + j);
        if (!chunks.has(key)) { buildChunk(pcx + i, pcz + j); built++; }
      }
      chunks.forEach(function (ch, key) {
        var parts = key.split(','), cx = +parts[0], cz = +parts[1];
        if (Math.abs(cx - pcx) > radius + 1 || Math.abs(cz - pcz) > radius + 1) disposeChunk(key);
      });
      return built;
    },
    update: function (dt, t, playerPos) {
      GAME.Village.update(t);
      GAME.Village.updateLights(ctx, t);
      GAME.Water.update(ctx, t, playerPos);
      var now = performance.now() / 1000;
      ctx.gatherables.forEach(function (g) {
        if (g.kind === 'bush' && !g.hasBerries && g.regrowAt && now > g.regrowAt) {
          g.hasBerries = true; g.alive = true;
          g.berries.forEach(function (b) { b.isVisible = true; });
        }
      });
    },
    surfaceAt: function (x, z) { return GAME.Village.surfaceAt(ctx, x, z); },
    nearestCampfire: function (x, z, maxDist) { return GAME.Village.nearestCampfire(ctx, x, z, maxDist); },
    fireProximity: function (x, z) { return GAME.Village.fireProximity(ctx, x, z); },
    applyShadows: function (generator) {
      chunks.forEach(function (ch) { ch.meshes.forEach(function (m) { if (m && m.getClassName && m.getClassName() === 'Mesh') generator.addShadowCaster(m); }); });
    }
  };
})();
