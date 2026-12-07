'use strict';
/* Pine trees: tapered trunk with root flares + four stacked, slightly
   irregular cone tiers (real meshes + a trunk collider, gatherable).
   High-altitude (mountain-zone) pines get snow dusting: the top tier(s)
   use a frosted material and a small white cap cone sits on the crown.
   Split out of vegetation.js — GAME.Vegetation.tree rolls the pine/leafy
   choice, then delegates here or to GAME.Leafy.
   Must load BEFORE js/world/vegetation.js (the facade delegates to this).
   Collision per COLLISION_QA §2.4: trunk solid (Layer-B circle r=0.45),
   canopy passable — colliders live in the registry, not on the canopy.

   RNG CONTRACT (vegetation facade placement relies on seeded order):
   this builder consumes a FIXED 17 rng() draws per tree, in the order
   below, regardless of altitude / snow / any branch decision:
     1  trunk/canopy horizontal scale        (was draw 1 pre-detail)
     2  vertical scale                        (was draw 2 pre-detail)
     3  bark colour variant pick
     4  root-flare rotation offset
     5–16  per tier × 4 tiers: radius jitter, X offset, Z offset
     17 snow-cap size jitter (drawn always; only USED on high trees)
   (Pre-detail count was 2 draws per tree; now 17 — constant per tree.) */
window.GAME = window.GAME || {};

GAME.Pines = (function () {
  function solid(mesh) { mesh.checkCollisions = true; return mesh; }
  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }

  /* Snow dusting starts in the mountain zone (vegetation.js zoneDensity
     treats h > 17 as high slopes; terrain.js puts scree from ~17.5 and
     full snow from 28.5, so dusting from 16 reads as the leading edge). */
  var SNOW_DUST_Y = 16;   // top tier frosted + white cap above this height
  var SNOW_DEEP_Y = 22;   // second tier frosted too above this height

  /* Cached variant materials, built lazily once per base-material set
     (chunks.js creates mats once in World.init). These pines are real
     meshes, not instanced, and the variants are SHARED materials — no
     per-tree material is ever created, so draw calls stay flat. */
  var cacheBase = null, barkMats = null, snowPineMat = null, snowCapMat = null;
  function ensureMats(scene, mats) {
    if (cacheBase === mats.trunk && barkMats) return;
    cacheBase = mats.trunk;
    /* Bark colour variation: three clones of the shared trunk material
       (clone keeps the wood texture), tinted dark / base / warm-light. */
    var tints = [[0.60, 0.44, 0.30], [0.72, 0.55, 0.38], [0.84, 0.66, 0.46]];
    barkMats = tints.map(function (t, i) {
      var m = mats.trunk.clone('trunkMatVar' + i);
      m.diffuseColor = new BABYLON.Color3(t[0], t[1], t[2]);
      return m;
    });
    /* Frosted pine: clone of the canopy material, lifted toward white
       with the green desaturated — reads as snow settled in the needles. */
    snowPineMat = mats.pine.clone('pineMatSnow');
    snowPineMat.diffuseColor = new BABYLON.Color3(0.48, 0.60, 0.50);
    /* Crown cap: near-pure snow, matte. */
    snowCapMat = new BABYLON.StandardMaterial('pineSnowCapMat', scene);
    snowCapMat.diffuseColor = new BABYLON.Color3(0.92, 0.95, 0.98);
    snowCapMat.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
  }

  function makePineTree(ctx, x, z, rng, tag) {
    var scene = ctx.scene, mats = ctx.mats;
    ensureMats(scene, mats);
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('tree', scene);
    root.position.set(x, gy - 0.15, z);
    var ts = 0.85 + rng() * 0.7; // draw 1: size variety 0.85–1.55× (trunk stays inside the 0.45 collider)
    root.scaling.set(ts, ts * (0.9 + rng() * 0.35), ts); // draw 2: vertical variety
    var barkMat = barkMats[Math.min(2, Math.floor(rng() * 3))]; // draw 3: bark colour variant
    var flareRot = rng() * Math.PI * 0.5; // draw 4: root-flare rotation offset

    /* Trunk: tapered cylinder — thick flared base (r 0.23) narrowing to
       r 0.09 where it disappears into the lowest tier. Height 1.9 so the
       top is hidden inside tier 1 (no visible pole poking through). */
    var trunk = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('trunk', { diameterTop: 0.18, diameterBottom: 0.46, height: 1.9, radialSegments: 6 }, scene)));
    trunk.material = barkMat; trunk.parent = root; trunk.position.y = 0.95;
    var meshes = [trunk];

    /* Branches (realism pass): five tapered branch cylinders radiating
       from the trunk at staggered heights/angles, tips reaching into the
       lower canopy tiers — a pine is no longer a bare pole under cones.
       Angles/heights are derived from draw 4 (flareRot) and the tier
       index, so they consume NO new rng draws (contract above holds). */
    for (var b = 0; b < 5; b++) {
      var ba = flareRot + b * 1.37 + 0.5;
      var branch = shadowed(BABYLON.MeshBuilder.CreateCylinder('pineBranch', { diameterTop: 0.035, diameterBottom: 0.09, height: 0.95, radialSegments: 5 }, scene));
      branch.material = barkMat; branch.parent = root;
      branch.position.set(Math.sin(ba) * 0.3, 1.55 + b * 0.3, Math.cos(ba) * 0.3);
      branch.rotation.set(Math.cos(ba) * 1.05, 0, -Math.sin(ba) * 1.05);
      meshes.push(branch);
    }

    /* Root flares: four low boxes radiating from the base, tilted so the
       outer end digs into the ground — the trunk reads as rooted, not
       planted. Decorative only (no solid flag, no registry entry): they
       sit inside the r=0.45 trunk collider footprint, which already
       blocks the player at the base. */
    for (var f = 0; f < 4; f++) {
      var flare = shadowed(BABYLON.MeshBuilder.CreateBox('rootFlare', { width: 0.15, height: 0.2, depth: 0.36 }, scene));
      flare.material = barkMat; flare.parent = root;
      var fa = flareRot + f * Math.PI * 0.5;
      flare.position.set(Math.sin(fa) * 0.17, 0.1, Math.cos(fa) * 0.17);
      flare.rotation.set(Math.cos(fa) * 0.38, fa, -Math.sin(fa) * 0.38);
      meshes.push(flare);
    }

    /* Canopy: FOUR layered tiers (was three), each with rng-jittered
       radius (±8%) and a small XZ offset (≤0.09 m) plus a matching Y-rotation
       so the 7-sided cones never stack into a perfect symmetric cone —
       the irregular silhouette of the menu art's dense dark pines.
       Tier table: [baseDiameter, height, centreY], bottom → top. */
    var snowy = gy >= SNOW_DUST_Y, deepSnow = gy >= SNOW_DEEP_Y;
    var tiers = [[2.0, 1.6, 2.1], [1.65, 1.4, 3.05], [1.25, 1.25, 3.95], [0.8, 1.1, 4.8]];
    var topDia = 0, topY = 0;
    tiers.forEach(function (t, i) {
      var rJit = 0.92 + rng() * 0.16;        // draws 5,8,11,14: radius jitter
      var jx = (rng() - 0.5) * 0.18;         // draws 6,9,12,15: X offset
      var jz = (rng() - 0.5) * 0.18;         // draws 7,10,13,16: Z offset
      var cone = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('cone', { diameterTop: 0, diameterBottom: t[0] * rJit, height: t[1], radialSegments: 7 }, scene)));
      /* Snow dusting: crown tier frosted on any mountain tree; the tier
         below it too on the highest trees. Shared cached material only. */
      cone.material = (i === 3 && snowy) || (i === 2 && deepSnow) ? snowPineMat : mats.pine;
      cone.parent = root; cone.position.set(jx, t[2], jz); cone.rotation.y = jx * 3.0;
      meshes.push(cone);
      if (i === 3) { topDia = t[0] * rJit; topY = t[2]; }
    });

    /* Snow cap: a separate small white cone over the crown tip, ONLY on
       high trees — this is how per-altitude tinting is done without a
       per-tree material. Canopy-passable like the tiers (no solid flag,
       no registry collider). Draw 17 is consumed whether or not the cap
       is built, keeping the per-tree draw count constant. */
    var snowJit = rng(); // draw 17: snow-cap size jitter (always drawn)
    if (snowy) {
      var cap = shadowed(BABYLON.MeshBuilder.CreateCylinder('snowCap', { diameterTop: 0, diameterBottom: topDia * (0.62 + snowJit * 0.2), height: 0.55, radialSegments: 7 }, scene));
      cap.material = snowCapMat; cap.parent = root; cap.position.y = topY + 0.32;
      meshes.push(cap);
    }

    var col = GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.45, topY: null, tag: tag });
    var g = { kind: 'tree', x: x, z: z, hp: 3, maxHp: 3, node: root, meshes: meshes, collider: col, tag: tag, alive: true, yieldAmount: 3 };
    ctx.gatherables.push(g);
    /* ASSET PASS 2: a real Kenney Nature Kit pine (CC0, assets/models/
       nature/) replaces the cone tiers once loaded — the cone stack
       was the single most "primitive" silhouette in the game. Snowy
       high-altitude pines keep the frosted procedural build (the kit
       has no snow variant). No rng draws are consumed: the variant
       pick is a position hash, so placement is unchanged. The model
       parents under the same root, so felling/chunk disposal work
       exactly as before. */
    if (!snowy && GAME.ModelLoader && GAME.ModelLoader.attachStatic) {
      var pineKey = (Math.abs(Math.floor(x * 31 + z * 17)) % 3 === 0) ? 'pineTall'
        : (Math.abs(Math.floor(x * 13 + z * 7)) % 2 === 0) ? 'pineA' : 'pineB';
      GAME.ModelLoader.attachStatic(scene, pineKey, root, 5.3, { baseOffsetY: -0.02 }, function () {
        meshes.forEach(function (m) { m.isVisible = false; });
      });
    }
    return g;
  }

  return {
    tree: makePineTree
  };
})();
