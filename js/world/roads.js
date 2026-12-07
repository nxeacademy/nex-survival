'use strict';
/* Road dressing: geometric detail for the dirt road defined by
   GAME.roadX(z) in terrain.js (the ground vertex colours already paint
   the dirt; this module adds the 3D read from the menu art — pale edge
   stones lining both shoulders and two dark wheel ruts worn into the
   centre, following the curve and the terrain height).

   Everything here is NON-solid decoration in the sense of
   COLLISION_QA §2.11 / village.js buildPath: edge stones are ≤0.18 m
   tall (visually step-over pebbles, like the scatter pebbles in
   scatter.js) and the ruts are flat ground-hugging strips. So: no
   GAME.Collision entries and checkCollisions = false everywhere —
   movers walk over the ruts and past the stones exactly as they walk
   over the painted road. The stone base mesh is hidden and only its
   instances are visible, per the §4 instancing pattern in scatter.js
   (non-solid, so no per-instance registry colliders are owed).

   Built ONCE from GAME.World.init (like GAME.Village.build) — the road
   corridor is permanent, not chunked, so nothing here is disposed.
   Load order: after terrain.js (GAME.roadX / GAME.heightAt) and before
   chunks.js runs World.init. */
window.GAME = window.GAME || {};

GAME.Roads = (function () {
  var Z_MIN = -160, Z_MAX = 160;   // playable corridor along the road
  var SEG = 4;                     // rut segment length (m of Z)
  var RUT_OFFSET = 0.8;            // wheel ruts at ±0.8 m from centreline
  var RUT_WIDTH = 0.55;
  var EDGE_OFFSET = 3.2;           // stone lines at ±~3.2 m (inside the
                                   // village fence runs at x≈±4.5)

  /* Road-only materials, cached on ctx like villageMats/houseMats. */
  function roadMats(ctx) {
    if (ctx.roadMats) return ctx.roadMats;
    var scene = ctx.scene;
    // Darker packed dirt than the painted road centre (terrain.js
    // groundColor road tint ≈ 0.66/0.52/0.34 in multiplier space).
    var rut = new BABYLON.StandardMaterial('rutMat', scene);
    rut.diffuseColor = new BABYLON.Color3(0.40, 0.31, 0.21);
    rut.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
    // Depth-bias the ruts toward the viewer so the +0.02 m lift never
    // z-fights the ground: this Babylon build exposes the polygon
    // offset as material.zOffset / zOffsetUnits (checked in vendor).
    if ('zOffset' in rut) rut.zOffset = -2;
    if ('zOffsetUnits' in rut) rut.zOffsetUnits = -2;
    // Pale edge stone, close to village.js's pathStone tone.
    var stone = new BABYLON.StandardMaterial('roadStoneMat', scene);
    stone.diffuseColor = new BABYLON.Color3(0.72, 0.71, 0.67);
    stone.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
    ctx.roadMats = { rut: rut, stone: stone };
    return ctx.roadMats;
  }

  /* Point on the road at height z, pushed `lat` metres sideways along
     the road's true perpendicular (from the roadX tangent), so ruts and
     stones stay parallel to the curve instead of drifting on bends. */
  function roadPoint(z, lat) {
    var dx = GAME.roadX(z + 0.5) - GAME.roadX(z - 0.5); // tangent Δx per 1 m of z
    var inv = 1 / Math.sqrt(dx * dx + 1);
    // direction (dx, 1)·inv; perpendicular = (1, -dx)·inv in (x, z)
    return { x: GAME.roadX(z) + inv * lat, z: z - dx * inv * lat };
  }

  /* Village props sitting close to a stone line: keep stones from
     visually swallowing their bases (positions from village.js). */
  var CLEAR_OF = [
    { x: -3.4, z: 9, r: 0.8 },    // signpost (west edge)
    { x: -4.4, z: -8, r: 0.7 },   // lantern post (west edge)
    { x: 5.0, z: 17, r: 0.7 }     // plaza lantern post (east edge)
  ];
  function nearProp(x, z) {
    for (var i = 0; i < CLEAR_OF.length; i++) {
      if (GAME.dist2d(x, z, CLEAR_OF[i].x, CLEAR_OF[i].z) < CLEAR_OF[i].r) return true;
    }
    return false;
  }

  function build(ctx) {
    var scene = ctx.scene, mats = roadMats(ctx);
    var stats = { rutSegments: 0, rutSkippedWater: 0, edgeStones: 0, stonesSkipped: 0 };

    /* ---- Wheel ruts: two dark strips, one thin box segment per ~4 m
       of Z per side. Each segment is centred between its endpoints,
       yawed onto the road curve, pitched onto the terrain slope and
       lifted 0.02 m (plus the material z-offset above) so it hugs the
       ground without z-fighting. Segments whose ground is at/below
       water level are skipped — verified none exist on this corridor
       (the road never crosses the river/lake), the check stays as the
       guard if the geography changes. ---- */
    for (var side = -1; side <= 1; side += 2) {
      for (var z0 = Z_MIN; z0 < Z_MAX; z0 += SEG) {
        var z1 = z0 + SEG;
        var p0 = roadPoint(z0, side * RUT_OFFSET), p1 = roadPoint(z1, side * RUT_OFFSET);
        var h0 = GAME.heightAt(p0.x, p0.z), h1 = GAME.heightAt(p1.x, p1.z);
        if (h0 <= GAME.WATER_LEVEL || h1 <= GAME.WATER_LEVEL) { stats.rutSkippedWater++; continue; }
        var dxs = p1.x - p0.x, dzs = p1.z - p0.z;
        var horiz = Math.sqrt(dxs * dxs + dzs * dzs);
        var len = Math.sqrt(horiz * horiz + (h1 - h0) * (h1 - h0)) + 0.18; // slight overlap, no gaps on bends
        var seg = BABYLON.MeshBuilder.CreateBox('rut', { width: RUT_WIDTH, height: 0.02, depth: len }, scene);
        seg.material = mats.rut;
        seg.position.set((p0.x + p1.x) / 2, (h0 + h1) / 2 + 0.02, (p0.z + p1.z) / 2);
        // Yaw onto the curve, pitch onto the slope (negative X rotation
        // lifts local +Z uphill — see Babylon RotationYawPitchRoll).
        seg.rotationQuaternion = BABYLON.Quaternion.RotationYawPitchRoll(
          Math.atan2(dxs, dzs), -Math.atan2(h1 - h0, horiz), 0);
        seg.checkCollisions = false; // flat ground detail, see header
        seg.receiveShadow = true;
        stats.rutSegments++;
      }
    }

    /* ---- Edge stones: instanced low pebbles scattered along both
       shoulders at ±~3.2 m with jittered spacing, following heightAt.
       Base icosphere radius 0.12 m × max Y scale 0.70 = max visual
       height 0.168 m ≤ 0.18 m, sunk ~55% into the ground — a step-over
       pebble line like the menu art, never a barrier. ---- */
    var base = BABYLON.MeshBuilder.CreateIcoSphere('roadStone', { radius: 0.12, subdivisions: 0, flat: true }, scene);
    base.material = mats.stone;
    base.isVisible = false; // hidden source — instances only (§4 pattern)
    base.checkCollisions = false;
    [-1, 1].forEach(function (sideSign, sideIdx) {
      var rng = GAME.rng(13579 + sideIdx * 7919);
      var z = Z_MIN + rng() * 1.5;
      while (z < Z_MAX) {
        z += 1.3 + rng() * 1.1;                    // ~1.85 m average spacing
        if (z >= Z_MAX) break;
        if (rng() < 0.08) continue;                // occasional natural gap
        var p = roadPoint(z, sideSign * (EDGE_OFFSET + (rng() - 0.5) * 0.5));
        var h = GAME.heightAt(p.x, p.z);
        if (h <= GAME.WATER_LEVEL + 0.05 || nearProp(p.x, p.z)) { stats.stonesSkipped++; continue; }
        var inst = base.createInstance('roadStoneI');
        var sy = 0.45 + rng() * 0.25;
        inst.scaling.set(0.75 + rng() * 0.6, sy, 0.75 + rng() * 0.6);
        inst.position.set(p.x, h + 0.12 * sy * 0.45, p.z); // sunk: top ≈ h + 0.12·sy·1.45 ≤ h + 0.13
        inst.rotation.set((rng() - 0.5) * 0.4, rng() * Math.PI, (rng() - 0.5) * 0.4);
        inst.checkCollisions = false;
        inst.receiveShadow = true;
        stats.edgeStones++;
      }
    });

    return stats;
  }

  return { build: build };
})();
