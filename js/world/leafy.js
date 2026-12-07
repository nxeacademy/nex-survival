'use strict';
/* Leafy trees (trunk + branch stub + a clustered canopy of four overlapping
   ico-sphere blobs in three green shades) and berry bushes (three blob
   spheres in varied greens + 6 clustered, brighter berry spheres,
   gatherable, regrows — see World.update).
   Split out of vegetation.js — GAME.Vegetation.tree delegates leafy trees
   here, and GAME.Vegetation.bush delegates bushes here.
   Must load BEFORE js/world/vegetation.js (the facade delegates to this).
   Collision per COLLISION_QA §2.4/§2.11: tree trunks solid (Layer-B circle
   r=0.45), canopy passable; bushes keep their r=0.48 registry collider and
   harvest behaviour exactly as before the split (bushes are solid in code —
   that is the accepted behaviour, see COLLISION_QA §10).
   RNG discipline: the facade's seeded placement depends on the draw order,
   so each builder consumes EXACTLY as many rng() draws as before this
   detail pass — tree: 6, bush: 12, in the same order. Every extra blob
   below is placed with fixed offsets derived from draws already taken,
   never from new rng() calls. */
window.GAME = window.GAME || {};

GAME.Leafy = (function () {
  function solid(mesh) { mesh.checkCollisions = true; return mesh; }
  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }

  /* Canopy shades, created once and cached on the shared mats object (so
     they are shared materials like mats.leaf — never disposed per chunk):
     mats.leaf is the mid green; these add the darker under-blob green and
     the lighter sunlit green seen in the menu art's clustered canopies. */
  function canopyMats(ctx) {
    var mats = ctx.mats;
    if (!mats.leafDark) {
      var dark = new BABYLON.StandardMaterial('leafDarkMat', ctx.scene);
      dark.diffuseColor = new BABYLON.Color3(0.2, 0.42, 0.17);
      dark.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
      mats.leafDark = dark;
    }
    if (!mats.leafLight) {
      var light = new BABYLON.StandardMaterial('leafLightMat', ctx.scene);
      light.diffuseColor = new BABYLON.Color3(0.47, 0.69, 0.31);
      light.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
      mats.leafLight = light;
    }
    return [mats.leaf, mats.leafLight, mats.leafDark, mats.leafLight];
  }

  /* Brighter berry material, also created once and cached on mats: a more
     saturated red with a stronger emissive touch than the shared
     mats.berry, so the clusters read at a distance. */
  function berryMat(ctx) {
    var mats = ctx.mats;
    if (!mats.berryBright) {
      var b = new BABYLON.StandardMaterial('berryBrightMat', ctx.scene);
      b.diffuseColor = new BABYLON.Color3(0.88, 0.14, 0.24);
      b.emissiveColor = new BABYLON.Color3(0.5, 0.04, 0.07);
      b.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
      mats.berryBright = b;
    }
    return mats.berryBright;
  }

  function canopyBlob(ctx, root, meshes, mat, radius, x, y, z, squashY) {
    var blob = shadowed(solid(BABYLON.MeshBuilder.CreateIcoSphere('leaf', { radius: radius, subdivisions: 1, flat: true }, ctx.scene)));
    blob.material = mat; blob.parent = root;
    blob.position.set(x, y, z);
    blob.scaling.y = squashY; meshes.push(blob);
    return blob;
  }

  function makeLeafyTree(ctx, x, z, rng, tag) {
    var scene = ctx.scene, mats = ctx.mats;
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('tree', scene);
    root.position.set(x, gy - 0.15, z);
    var ts = 0.85 + rng() * 0.7; // size variety 0.85–1.55× (trunk stays inside the 0.45 collider)
    root.scaling.set(ts, ts * (0.9 + rng() * 0.35), ts);
    var trunk = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('trunk', { diameterTop: 0.24, diameterBottom: 0.4, height: 1.7, radialSegments: 6 }, scene)));
    trunk.material = mats.trunk; trunk.parent = root; trunk.position.y = 0.85;
    var meshes = [trunk];
    /* One branch stub angling out of the upper trunk into the canopy, so
       the trunk reads as a tree trunk instead of a plain pole. Fixed
       placement — no rng draw. */
    var branch = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('branch', { diameterTop: 0.06, diameterBottom: 0.13, height: 0.75, radialSegments: 5 }, scene)));
    branch.material = mats.trunk; branch.parent = root;
    branch.position.set(0.3, 1.52, 0.06); branch.rotation.z = -0.85; branch.rotation.x = 0.15;
    meshes.push(branch);
    /* Two more branches (realism pass, fixed placement — no rng draws):
       one opposite the first, one higher and forward, so the canopy is
       visibly held up by a branching trunk, not a single stub. */
    var branch2 = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('branch', { diameterTop: 0.05, diameterBottom: 0.11, height: 0.7, radialSegments: 5 }, scene)));
    branch2.material = mats.trunk; branch2.parent = root;
    branch2.position.set(-0.27, 1.44, -0.04); branch2.rotation.z = 0.8; branch2.rotation.x = -0.12;
    meshes.push(branch2);
    var branch3 = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('branch', { diameterTop: 0.04, diameterBottom: 0.09, height: 0.62, radialSegments: 5 }, scene)));
    branch3.material = mats.trunk; branch3.parent = root;
    branch3.position.set(0.05, 1.66, 0.26); branch3.rotation.x = 0.85; branch3.rotation.z = 0.1;
    meshes.push(branch3);
    /* Canopy: the two original blobs keep their exact rng-drawn offsets
       and heights (draws 3–6, same order as before); two extra side blobs
       are derived from those same offsets (mirrored/swapped), so the
       canopy becomes a 4-blob cluster in 3 greens with no new rng draws. */
    var shades = canopyMats(ctx);
    var ox0 = (rng() - 0.5) * 0.8, oz0 = (rng() - 0.5) * 0.8;
    var ox1 = (rng() - 0.5) * 0.8, oz1 = (rng() - 0.5) * 0.8;
    canopyBlob(ctx, root, meshes, shades[0], 1.25, ox0, 2.6, oz0, 0.85);        // main blob (was blob 0)
    canopyBlob(ctx, root, meshes, shades[1], 0.95, ox1, 3.4, oz1, 0.85);        // upper blob (was blob 1)
    canopyBlob(ctx, root, meshes, shades[2], 0.88, -0.72 + oz0 * 0.6, 2.95, -0.18 + ox0 * 0.6, 0.8); // dark side blob
    canopyBlob(ctx, root, meshes, shades[3], 0.8, 0.7 + oz1 * 0.6, 3.05, 0.22 - ox1 * 0.6, 0.9);      // light side blob
    var col = GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.45, topY: null, tag: tag });
    var g = { kind: 'tree', x: x, z: z, hp: 3, maxHp: 3, node: root, meshes: meshes, collider: col, tag: tag, alive: true, yieldAmount: 3 };
    ctx.gatherables.push(g);
    /* ASSET PASS 2: a real Kenney Nature Kit leafy tree (CC0, assets/
       models/nature/) replaces the blob canopy once loaded. Variant
       pick is a position hash — no rng draws, placement unchanged;
       the model parents under the same root, so felling and chunk
       disposal behave exactly as before. (Berry bushes keep their
       procedural build: their berry meshes are gameplay state —
       picking/regrow toggles them — and no CC0 bush carries that.) */
    if (GAME.ModelLoader && GAME.ModelLoader.attachStatic) {
      var leafyKeys = ['leafyA', 'leafyB', 'leafyC'];
      var leafyKey = leafyKeys[Math.abs(Math.floor(x * 19 + z * 23)) % 3];
      GAME.ModelLoader.attachStatic(scene, leafyKey, root, 4.3, { baseOffsetY: -0.02 }, function () {
        meshes.forEach(function (m) { m.isVisible = false; });
      });
    }
    return g;
  }

  function makeBush(ctx, x, z, rng, tag) {
    var scene = ctx.scene, mats = ctx.mats;
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('bush', scene);
    root.position.set(x, gy, z);
    /* Body: the original central blob (exact size/position/material) plus
       two fixed-offset side blobs in the dark and light greens, so a bush
       reads as a small clustered shrub, not a single ball. No rng draws.
       Note: the builder has no non-berry variant — every bush spawns with
       berries (hasBerries: true) — so the tint variation lives in these
       foliage blobs; berry behaviour below is unchanged. */
    var shades = canopyMats(ctx);
    var body = shadowed(solid(BABYLON.MeshBuilder.CreateIcoSphere('bush', { radius: 0.62, subdivisions: 1, flat: true }, scene)));
    body.material = mats.leaf; body.parent = root; body.position.y = 0.45; body.scaling.y = 0.75;
    var sideA = shadowed(solid(BABYLON.MeshBuilder.CreateIcoSphere('bush', { radius: 0.46, subdivisions: 1, flat: true }, scene)));
    sideA.material = shades[2]; sideA.parent = root; sideA.position.set(-0.4, 0.36, 0.14); sideA.scaling.y = 0.8;
    var sideB = shadowed(solid(BABYLON.MeshBuilder.CreateIcoSphere('bush', { radius: 0.42, subdivisions: 1, flat: true }, scene)));
    sideB.material = shades[1]; sideB.parent = root; sideB.position.set(0.38, 0.52, -0.12); sideB.scaling.y = 0.85;
    /* Berries: still 6 spheres and the same 2 rng draws per berry in the
       same order (angle, then height), but the draws now place each pair
       of berries into one of three fixed clusters on the bush surface,
       with a tighter height spread — and the berries are bigger
       (diameter 0.13 → 0.17) with the brighter emissive material, so the
       clusters actually read as berries. */
    var clusters = [[0.46, 0.62, 0.18], [-0.42, 0.55, 0.3], [0.05, 0.78, -0.42]];
    var bMat = berryMat(ctx);
    var berries = [];
    for (var i = 0; i < 6; i++) {
      var b = BABYLON.MeshBuilder.CreateSphere('berry', { diameter: 0.17, segments: 8 }, scene);
      b.material = bMat; b.parent = root;
      var a = rng() * Math.PI * 2;
      var c = clusters[i >> 1];
      b.position.set(c[0] + Math.cos(a) * 0.09, c[1] + (rng() - 0.5) * 0.16, c[2] + Math.sin(a) * 0.09);
      berries.push(b);
    }
    var col = GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.48, topY: null, tag: tag });
    var g = { kind: 'bush', x: x, z: z, hp: 1, maxHp: 1, node: root, meshes: [body, sideA, sideB], berries: berries, collider: col, tag: tag, alive: true, hasBerries: true, regrowAt: 0, yieldAmount: 3 };
    ctx.gatherables.push(g);
    return g;
  }

  return {
    tree: makeLeafyTree,
    bush: makeBush
  };
})();
