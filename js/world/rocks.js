'use strict';
/* Rocks: one flat-shaded faceted rock per gatherable (real mesh + collider,
   gatherable by mining). Split out of vegetation.js — GAME.Vegetation.rock
   delegates here.
   Must load BEFORE js/world/vegetation.js (the facade delegates to this).
   Collision per COLLISION_QA §2.2/§2.3: the Layer-B circle collider matches
   the VISUAL rock — radius covers the horizontal scaling, topY is the true
   visual top — so small rocks stay step-able and large ones honestly block.

   DETAIL PASS (vs assets/menu-background.webp: faceted grey boulders in
   clusters, moss on shaded faces):
   - Geometry: flat-shaded icosahedron OR dodecahedron per rock, random
     Y-rotation and non-uniform scale, so no two rocks read identical.
   - Clusters: large rocks often get a smaller satellite rock nestled
     against them. A satellite is its OWN gatherable with its OWN collider
     (same formula), so mining either rock removes exactly its own
     collider, exactly like a standalone rock.
   - Colour: per-rock grey shade/tint variation plus a mossy green patch
     on the top / world-north faces of low-altitude rocks, baked as VERTEX
     COLOURS (multiplied into the shared mats.stone texture). Vertex
     colours add no geometry, so the moss can never stick out past the
     collider, and the shared-material pattern of the other world builders
     is kept (no per-rock materials to leak on chunk unload).

   COLLIDER == VISUAL, BY CONSTRUCTION: the collider is derived from the
   FINAL geometry's measured extents, not from the nominal size. For the
   icosahedron the measured extents equal the nominal radius s exactly, so
   the collider is literally the QA formula
     r    = s × max(sx, sz) × 0.95
     topY = gy + 0.35·s + s·sy        (centre sunk 0.35·s into the ground)
   For the dodecahedron the vertices reach 1.0705× the nominal size
   horizontally (measured against the bundled Babylon build), so the same
   formula is applied to the measured horizontal/vertical extents —
   otherwise dodecahedron corners would poke outside an s-based circle.
   Rotation is about Y only: a Y-rotation can never raise the visual top
   above topY, and the horizontal silhouette stays within radH×max(sx,sz).
   No visual part (rock or moss — moss is colour only) extends beyond the
   collider radius. */
window.GAME = window.GAME || {};

GAME.Rocks = (function () {
  function solid(mesh) { mesh.checkCollisions = true; return mesh; }
  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function sstep(a, b, v) { var t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }

  /* True half-extents of the generated geometry (before mesh scaling):
     radY = highest/lowest vertex, radH = farthest horizontal vertex.
     For CreateIcoSphere both equal the radius exactly; for the
     dodecahedron radH is ~1.0705× size while radY equals size. */
  function measureExtents(mesh) {
    var pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    var radY = 0, radH = 0;
    for (var i = 0; i < pos.length; i += 3) {
      var ay = Math.abs(pos[i + 1]); if (ay > radY) radY = ay;
      var hh = Math.sqrt(pos[i] * pos[i] + pos[i + 2] * pos[i + 2]); if (hh > radH) radH = hh;
    }
    return { radY: radY, radH: radH };
  }

  /* Bake per-vertex colour: per-rock grey shade with a subtle per-facet
     jitter, plus a mossy green tint where the FINAL (scaled + Y-rotated)
     vertex direction faces up or world-north (-Z). Colour is a pure
     function of vertex position, so duplicated flat-shading vertices at
     the same spot always agree. Moss amount 0 disables the tint. */
  function paintRock(mesh, rotY, sx, sy, sz, shade, warm, mossAmt, seed) {
    var pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (!pos) return;
    var colors = new Array((pos.length / 3) * 4);
    var cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    var tr = warm ? 1.03 : 0.96, tg = 1.0, tb = warm ? 0.94 : 1.04;
    for (var i = 0, j = 0; i < pos.length; i += 3, j += 4) {
      var px = pos[i] * sx, py = pos[i + 1] * sy, pz = pos[i + 2] * sz;
      var wx = px * cosR + pz * sinR;
      var wz = -px * sinR + pz * cosR;
      var len = Math.sqrt(wx * wx + py * py + wz * wz) || 1;
      var up = py / len;        // -1..1, +1 = straight up
      var north = -wz / len;    // +1 = facing world north (-Z)
      var h = Math.sin(pos[i] * 12.9898 + pos[i + 1] * 78.233 + pos[i + 2] * 37.719 + seed) * 43758.5453;
      h -= Math.floor(h);
      var grey = shade * (0.9 + h * 0.2) ;
      var m = 0;
      if (mossAmt > 0) {
        var topM = sstep(0.15, 0.8, up);
        var northM = sstep(0.35, 0.9, north) * sstep(-0.35, 0.3, up);
        m = Math.min(1, topM * 0.9 + northM * 0.65) * mossAmt * (0.45 + 0.55 * h);
      }
      colors[j]     = grey * tr * (1 - m) + 0.40 * shade * m;
      colors[j + 1] = grey * tg * (1 - m) + 0.68 * shade * m;
      colors[j + 2] = grey * tb * (1 - m) + 0.30 * shade * m;
      colors[j + 3] = 1;
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.ColorKind, colors, false);
    mesh.useVertexColors = true;
  }

  /* Moss only near the valley floor / river banks: full strength just
     above water level, fading out a few metres up; some low rocks stay
     bare. (GAME.WATER_LEVEL lives in terrain.js, loaded before this.) */
  function mossAmount(gy, rng) {
    if (rng() < 0.2) return 0;
    var wl = GAME.WATER_LEVEL != null ? GAME.WATER_LEVEL : 1.15;
    return sstep(wl + 4.2, wl + 1.0, gy) * (0.65 + rng() * 0.35);
  }

  function buildRock(ctx, x, z, rng, tag, s, allowSatellite) {
    var scene = ctx.scene, mats = ctx.mats;
    var gy = GAME.heightAt(x, z);
    // Faceted solid: icosahedron or dodecahedron, both flat-shaded.
    var rock = rng() < 0.38
      ? BABYLON.MeshBuilder.CreatePolyhedron('rock', { type: 2, size: s }, scene)
      : BABYLON.MeshBuilder.CreateIcoSphere('rock', { radius: s, subdivisions: 0, flat: true }, scene);
    shadowed(solid(rock));
    rock.material = mats.stone;
    var sx = 1 + rng() * 0.4, sy = 0.72 + rng() * 0.3, sz = 1 + rng() * 0.4;
    rock.scaling.set(sx, sy, sz);
    var rotY = rng() * Math.PI * 2;
    rock.rotation.y = rotY;
    // QA: collider from the FINAL visual extents — for the icosahedron
    // radY == radH == s, i.e. exactly r = s·max(sx,sz)·0.95 and
    // topY = gy + 0.35·s + s·sy; the dodecahedron's wider corners are
    // covered because its measured radH (1.0705·s) is used instead.
    var ext = measureExtents(rock);
    rock.position.set(x, gy + ext.radY * 0.35, z);
    var topY = gy + ext.radY * 0.35 + ext.radY * sy;
    var colR = ext.radH * Math.max(sx, sz) * 0.95;
    var col = GAME.Collision.add({ shape: 'circle', x: x, z: z, r: colR, topY: topY, tag: tag });
    paintRock(rock, rotY, sx, sy, sz, 0.78 + rng() * 0.3, rng() < 0.5, mossAmount(gy, rng), rng() * 40);
    var g = { kind: 'rock', x: x, z: z, hp: Math.max(2, Math.round(s * 2.6)), node: rock, meshes: [rock], collider: col, tag: tag, alive: true, yieldAmount: Math.max(2, Math.round(s * 2.2)) };
    g.maxHp = g.hp;
    ctx.gatherables.push(g);
    /* ASSET PASS 2: a real Kenney Nature Kit rock (CC0, assets/models/
       nature/) replaces the faceted polyhedron once loaded. It is
       scaled by WIDTH to sit just inside this rock's own collider
       (2·colR·0.95 — the collider formula above stays the promise)
       and counter-scaled against the rock mesh's non-uniform scale,
       so proportions stay true and nothing pokes past the collider.
       The small rock's height/width ratio lands its top within a few
       cm of the collider's topY, keeping step-up honest. */
    if (GAME.ModelLoader && GAME.ModelLoader.attachStatic) {
      var big = s >= 0.8;
      GAME.ModelLoader.attachStatic(scene, big ? 'rockTall' : 'rockSmall', rock, (0.35 + sy) * s * 1.05,
        { targetWidth: 2 * colR * 0.9, compensateParentScale: true, baseOffsetY: (big ? -0.5 : -0.45) * s },
        function () { rock.isVisible = false; });
    }

    /* Cluster look: a large rock often carries a smaller satellite rock
       nestled against its side. The satellite is a full gatherable of its
       own (own mesh, own collider from the same formula, own hp/yield),
       so harvesting either rock removes exactly its own collider. Its
       mesh is also listed in the parent's meshes so chunk unload and
       shadow-caster collection see it. Skipped if the spot would land
       in water or across the dirt road. */
    if (allowSatellite && s >= 0.95 && rng() < 0.55) {
      var s2 = s * (0.34 + rng() * 0.2);
      var ang = rng() * Math.PI * 2;
      var dist = colR * 0.82 + s2 * 1.35 * 0.5;
      var x2 = x + Math.cos(ang) * dist, z2 = z + Math.sin(ang) * dist;
      var bad = GAME.isWater(x2, z2) || (GAME.roadX && Math.abs(x2 - GAME.roadX(z2)) < 3.4 + s2);
      if (!bad) {
        var sat = buildRock(ctx, x2, z2, rng, tag, s2, false);
        if (sat) g.meshes.push(sat.node);
      }
    }
    return g;
  }

  function makeRock(ctx, x, z, rng, tag) {
    var s = 0.55 + rng() * 1.05;
    return buildRock(ctx, x, z, rng, tag, s, true);
  }

  return {
    rock: makeRock
  };
})();
