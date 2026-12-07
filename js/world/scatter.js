'use strict';
/* Ground scatter: grass tufts, pebbles and wildflowers, all instanced
   from hidden base meshes. Split out of vegetation.js —
   GAME.Vegetation.tufts delegates here.
   Must load BEFORE js/world/vegetation.js (the facade delegates to this).
   Collision per COLLISION_QA §2.11/§4: soft decoration is intentionally
   NON-solid — no registry colliders, no checkCollisions; the hidden source
   meshes never sit visibly in the world.

   Per-chunk instance budget (attempts; water/road/meadow rejects place
   fewer, so placed counts are always <= these):
     short/dry/tall grass tufts   34  (original rng loop, unchanged draws)
     bonus meadow tufts           16  (hash-placed, meadow-gated only)
     pebbles                      14  (original rng loop, unchanged draws)
     wildflowers                  22 attempts x 2 (stem + head) = 44
     TOTAL attempted instances   108  (< ~120 perf cap)
   Hidden base meshes per chunk: 8 (3 tuft variants, pebble, flower stem,
   3 flower heads) — tiny shared-geometry cylinders/icospheres.

   RNG DISCIPLINE: the rng() draw count/sequence per chunk is EXACTLY the
   pre-change one. The original tuft loop (34 attempts: 2 draws for x/z,
   +2 for rotation/scale when placed) and pebble loop (14 attempts, same
   pattern) are untouched in their rng consumption. Every new element —
   bonus tufts and wildflowers, their positions, scales, rotations, tuft
   variant and flower colour — is derived from GAME.hash2 / GAME.fbm
   (deterministic functions of world position), which consume no rng.
   Per-instance colour: Babylon createInstance instances share their base
   mesh's material (instances vary only in position/rotation/scaling), so
   colour variation is done with separate base meshes + materials, the
   fallback the instancing pattern requires — the extra materials are
   created once and cached on ctx.mats, never per chunk. */
window.GAME = window.GAME || {};

GAME.Scatter = (function () {
  /* Extra scatter materials, built lazily once and cached on ctx.mats
     (chunk disposal never disposes shared materials). */
  function scatterMats(ctx) {
    var mats = ctx.mats;
    if (mats.tuftTall) return mats;
    function mat(name, r, g, b, er, eg, eb) {
      var m = new BABYLON.StandardMaterial(name, ctx.scene);
      m.diffuseColor = new BABYLON.Color3(r, g, b);
      m.specularColor = new BABYLON.Color3(0.08, 0.08, 0.08);
      if (er !== undefined) m.emissiveColor = new BABYLON.Color3(er, eg, eb);
      return m;
    }
    mats.tuftTall = mat('tuftTallMat', 0.27, 0.53, 0.2);        // deep green, taller tufts
    mats.tuftDry = mat('tuftDryMat', 0.55, 0.66, 0.3);          // sunlit yellow-green tufts
    mats.flowerWhite = mat('flowerWhiteMat', 0.95, 0.93, 0.85, 0.16, 0.15, 0.12);
    mats.flowerYellow = mat('flowerYellowMat', 0.98, 0.8, 0.18, 0.2, 0.15, 0.02);
    mats.flowerViolet = mat('flowerVioletMat', 0.62, 0.45, 0.86, 0.1, 0.06, 0.17);
    return mats;
  }

  /* Meadow score 0..~1.2 for a spot: 0 = not meadow (in/near water, on
     the road, too high, or too steep). Otherwise the terrain's own ~30 m
     patch noise (same field terrain.js paints with) decides where the
     lush patches are, with a bonus near the village (grass reads thicker
     around the settlement, as in the menu art) and a small bonus along
     the path shoulders — never on the road itself (roadD >= 3.6 gate). */
  function meadowScore(x, z) {
    var h = GAME.heightAt(x, z);
    if (h < GAME.WATER_LEVEL + 0.35 || h > 13) return 0;      // shore/water, high slopes
    var roadD = Math.abs(x - GAME.roadX(z));
    if (roadD < 3.6) return 0;                                 // path itself stays clear
    var slope = Math.abs(GAME.heightAt(x + 1.5, z) - h) + Math.abs(GAME.heightAt(x, z + 1.5) - h);
    if (slope > 1.7) return 0;                                // meadows are gentle ground
    var score = GAME.fbm(x * 0.03 + 19, z * 0.03 + 11, 3);    // ~30 m meadow patches
    var villageD = GAME.VILLAGE ? GAME.dist2d(x, z, GAME.VILLAGE.x, GAME.VILLAGE.z) : 999;
    if (villageD < 80) score += (80 - villageD) / 80 * 0.22;  // thicker near the village
    if (roadD < 10) score += 0.07;                            // path-shoulder fringe
    return score;
  }

  function makeTufts(ctx, cx, cz, chunkSize, rng, parentMeshes) {
    var scene = ctx.scene, mats = scatterMats(ctx);
    // Soft ground cover — instanced, intentionally non-solid (it is grass).

    /* Tuft bases: original short tuft + a taller variant + a dry-colour
       variant of the short geometry (separate bases = separate materials,
       see header note on per-instance colour).
       REALISM PASS: a tuft is no longer ONE cone (the lone green cone
       Imon screenshotted). Each base is a merged cluster of 7 thin
       tapered blades fanning outward at varied heights/tilts, so a tuft
       reads as grass. Geometry only — placement/rng unchanged. */
    function tuftBaseMesh(name, height) {
      var blades = [];
      var defs = [
        [0, 0, 0, 0, 1.0], [0.1, 0.05, 0.5, 0.35, 0.85], [-0.1, 0.04, -0.45, 0.3, 0.9],
        [0.03, -0.1, 0.15, -0.5, 0.8], [-0.05, -0.09, -0.2, -0.42, 1.1],
        [0.13, -0.03, 0.65, -0.1, 0.7], [-0.13, -0.02, -0.6, 0.12, 0.75]
      ];
      defs.forEach(function (d) {
        var blade = BABYLON.MeshBuilder.CreateCylinder(name + 'Blade', { diameterTop: 0, diameterBottom: 0.075, height: height * d[4], radialSegments: 4 }, scene);
        blade.position.set(d[0], height * d[4] / 2, d[1]);
        blade.rotation.set(d[3], 0, d[2]);
        blade.bakeCurrentTransformIntoVertices();
        blades.push(blade);
      });
      var merged = BABYLON.Mesh.MergeMeshes(blades, true, true);
      merged.name = name;
      return merged;
    }
    var base = tuftBaseMesh('tuft', 0.55);
    base.material = mats.tuft;
    base.isVisible = false;
    parentMeshes.push(base);
    var baseTall = tuftBaseMesh('tuftTall', 0.9);
    baseTall.material = mats.tuftTall;
    baseTall.isVisible = false;
    parentMeshes.push(baseTall);
    var baseDry = tuftBaseMesh('tuftDry', 0.55);
    baseDry.material = mats.tuftDry;
    baseDry.isVisible = false;
    parentMeshes.push(baseDry);

    /* Pick a tuft variant deterministically from position (no rng draw):
       ~30% tall deep-green, ~18% dry sunlit, rest the original tuft. */
    function tuftBase(x, z) {
      var hv = GAME.hash2(Math.floor(x * 13.7), Math.floor(z * 13.7));
      if (hv < 0.3) return baseTall;
      if (hv < 0.48) return baseDry;
      return base;
    }
    function placeTuft(x, z, rot, sc) {
      var b = tuftBase(x, z);
      var inst = b.createInstance('tuftI');
      // Blade-cluster geometry is rooted at its origin (blades grow up
      // from y=0), so instances sit essentially on the ground.
      var yOff = 0.02;
      inst.position.set(x, GAME.heightAt(x, z) + yOff, z);
      inst.rotation.y = rot;
      inst.scaling.set(sc, sc, sc);
      parentMeshes.push(inst);
    }

    for (var i = 0; i < 34; i++) {
      var x = cx * chunkSize + (rng() - 0.5) * chunkSize, z = cz * chunkSize + (rng() - 0.5) * chunkSize;
      if (GAME.isWater(x, z) || Math.abs(x - GAME.roadX(z)) < 3.4) continue;
      placeTuft(x, z, rng() * Math.PI, 0.7 + rng() * 0.9);
    }

    /* Bonus meadow tufts: 16 hash-placed attempts, placed ONLY where the
       meadow score is high — this is what makes grass read thicker in the
       meadows / near the village and paths and stays sparse elsewhere.
       Positions/scales/rotations come from hash2, so no rng is consumed. */
    for (var bI = 0; bI < 16; bI++) {
      var bx = cx * chunkSize + (GAME.hash2(cx * 57.1 + bI * 19.7, cz * 43.3 + bI * 7.9) - 0.5) * chunkSize;
      var bz = cz * chunkSize + (GAME.hash2(cx * 31.7 + bI * 11.3, cz * 67.9 + bI * 23.1) - 0.5) * chunkSize;
      if (meadowScore(bx, bz) < 0.54) continue;
      var bRot = GAME.hash2(Math.floor(bx * 9.1), Math.floor(bz * 9.1)) * Math.PI;
      var bSc = 0.75 + GAME.hash2(Math.floor(bx * 5.3), Math.floor(bz * 5.3)) * 0.85;
      placeTuft(bx, bz, bRot, bSc);
    }

    // pebble scatter — instanced, non-solid ground detail (decoration only)
    var peb = BABYLON.MeshBuilder.CreateIcoSphere('pebble', { radius: 0.16, subdivisions: 0, flat: true }, scene);
    peb.material = mats.stone;
    peb.isVisible = false;
    parentMeshes.push(peb);
    for (var j = 0; j < 14; j++) {
      var px = cx * chunkSize + (rng() - 0.5) * chunkSize, pz = cz * chunkSize + (rng() - 0.5) * chunkSize;
      if (GAME.isWater(px, pz) || Math.abs(px - GAME.roadX(pz)) < 3.4) continue;
      var pi = peb.createInstance('pebI');
      pi.position.set(px, GAME.heightAt(px, pz) + 0.03, pz);
      pi.rotation.y = rng() * Math.PI;
      var ps = 0.6 + rng() * 1.3; pi.scaling.set(ps, ps * 0.55, ps);
      parentMeshes.push(pi);
    }

    /* Wildflowers: thin instanced stems (tuft-green) topped with tiny
       icosphere heads in white / yellow / violet, mixed into meadow areas
       only (stricter gate than bonus tufts, so they cluster in lush
       patches, near the village and along path shoulders — the small
       white/yellow specks in the menu art). 22 hash-placed attempts,
       each flower = 1 stem instance + 1 head instance; no rng consumed.
       Non-solid soft foliage per COLLISION_QA §2.11, like the tufts. */
    var stem = BABYLON.MeshBuilder.CreateCylinder('flowerStem', { diameterTop: 0.02, diameterBottom: 0.03, height: 0.34, radialSegments: 4 }, scene);
    stem.material = mats.tuft;
    stem.isVisible = false;
    parentMeshes.push(stem);
    var headMats = [mats.flowerWhite, mats.flowerYellow, mats.flowerViolet];
    var headBases = [];
    for (var c = 0; c < headMats.length; c++) {
      var hb = BABYLON.MeshBuilder.CreateIcoSphere('flowerHead' + c, { radius: 0.075, subdivisions: 1, flat: true }, scene);
      hb.material = headMats[c];
      hb.isVisible = false;
      parentMeshes.push(hb);
      headBases.push(hb);
    }
    for (var f = 0; f < 22; f++) {
      var fx = cx * chunkSize + (GAME.hash2(cx * 71.3 + f * 27.9, cz * 37.7 + f * 13.3) - 0.5) * chunkSize;
      var fz = cz * chunkSize + (GAME.hash2(cx * 23.9 + f * 31.7, cz * 83.1 + f * 17.5) - 0.5) * chunkSize;
      if (meadowScore(fx, fz) < 0.58) continue;
      var gy = GAME.heightAt(fx, fz);
      var fs = 0.8 + GAME.hash2(Math.floor(fx * 11.9), Math.floor(fz * 11.9)) * 0.5;
      var si = stem.createInstance('flowerStemI');
      si.position.set(fx, gy + 0.17 * fs, fz);
      si.scaling.set(fs, fs, fs);
      parentMeshes.push(si);
      var hc = GAME.hash2(Math.floor(fx * 17.3), Math.floor(fz * 17.3));
      var hi = headBases[hc < 0.4 ? 0 : (hc < 0.75 ? 1 : 2)].createInstance('flowerHeadI');
      hi.position.set(fx, gy + 0.36 * fs, fz);
      hi.rotation.y = hc * Math.PI;
      hi.scaling.set(fs, fs, fs);
      parentMeshes.push(hi);
    }
  }

  return {
    tufts: makeTufts
  };
})();
