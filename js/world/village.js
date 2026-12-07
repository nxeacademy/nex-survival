'use strict';
/* The designed village: houses along the road, fences, crates, campfires
   and the watchtower landmark — every structure solid via GAME.Collision.
   Also owns house floor zones (wooden footstep surface + step-up platform)
   and the campfire list used by cooking, audio and the mini-map.
   Composition only: the builders live in GAME.Houses (houses.js),
   GAME.Structures (structures.js) and GAME.Campfire (campfire.js), which
   must load before this file. */
window.GAME = window.GAME || {};

GAME.Village = (function () {
  /* ---- Local helpers + materials for the dressing props below (the
     shared builders in Houses/Structures/Campfire don't cover these). ---- */
  function solid(mesh) { mesh.checkCollisions = true; return mesh; }
  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
  function box(ctx, w, h, d, material, x, y, z, rotY, parent) {
    var m = shadowed(solid(BABYLON.MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, ctx.scene)));
    m.material = material; m.position.set(x, y, z); m.rotation.y = rotY || 0;
    if (parent) m.parent = parent;
    return m;
  }
  function cyl(ctx, dTop, dBot, h, material, x, y, z, parent, seg) {
    var m = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('c', { diameterTop: dTop, diameterBottom: dBot, height: h, radialSegments: seg || 10 }, ctx.scene)));
    m.material = material; m.position.set(x, y, z);
    if (parent) m.parent = parent;
    return m;
  }
  /* Prop-only materials (cached on ctx, like Houses.houseMats): warm
     emissive lamp glass, straw, pale path stone, notice paper, dark iron
     and the well's dark water. */
  function villageMats(ctx) {
    if (ctx.villageMats) return ctx.villageMats;
    var scene = ctx.scene;
    function flat(name, r, g, b, er, eg, eb) {
      var m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = new BABYLON.Color3(r, g, b);
      if (er !== undefined) m.emissiveColor = new BABYLON.Color3(er, eg, eb);
      m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
      return m;
    }
    ctx.villageMats = {
      lamp: flat('vLampMat', 0.35, 0.22, 0.06, 1.0, 0.6, 0.2),   // emissive only — reads as a lit village lamp at night
      hay: flat('vHayMat', 0.85, 0.66, 0.28),
      pathStone: flat('vPathMat', 0.78, 0.77, 0.72),
      paper: flat('vPaperMat', 0.88, 0.84, 0.74),
      iron: flat('vIronMat', 0.16, 0.15, 0.14),
      waterDark: flat('vWellWaterMat', 0.05, 0.09, 0.12)
    };
    return ctx.villageMats;
  }

  /* Well: stone ring + dark water + two posts + crossbar + tiny gable
     roof + hanging bucket. One solid circle collider (r 0.95, like the
     campfire) covers the ring AND both posts (posts at ±0.8 local). */
  function buildWell(ctx, x, z) {
    var mats = ctx.mats, vm = villageMats(ctx);
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('well', ctx.scene);
    root.position.set(x, gy, z); root.rotation.y = 0.4;
    cyl(ctx, 1.7, 1.8, 0.75, mats.stone, 0, 0.375, 0, root, 12);                    // stone ring
    var rim = shadowed(solid(BABYLON.MeshBuilder.CreateTorus('wellRim', { diameter: 1.62, thickness: 0.13, tessellation: 12 }, ctx.scene)));
    rim.material = mats.stone; rim.parent = root; rim.position.y = 0.78; rim.rotation.x = Math.PI / 2;
    cyl(ctx, 1.32, 1.32, 0.06, vm.waterDark, 0, 0.55, 0, root, 12).checkCollisions = false; // water surface inside the shaft
    [-0.8, 0.8].forEach(function (px) { box(ctx, 0.15, 1.95, 0.15, mats.trunk, px, 0.975, 0, 0, root); }); // posts
    box(ctx, 1.75, 0.12, 0.12, mats.trunk, 0, 1.72, 0, 0, root);                    // crossbar (bucket rope hangs from it)
    var half = 1.05, rise = 0.42, base = 1.92;                                     // tiny gable roof: slabs tilt about Z, gable ends face ±Z
    var slope = Math.sqrt(half * half + rise * rise), ang = Math.atan2(rise, half);
    var g1 = box(ctx, slope, 0.08, 1.5, mats.roof, -half / 2, base + rise / 2, 0, 0, root); g1.rotation.z = ang;
    var g2 = box(ctx, slope, 0.08, 1.5, mats.roof, half / 2, base + rise / 2, 0, 0, root); g2.rotation.z = -ang;
    box(ctx, 1.95, 0.09, 0.2, mats.trunk, 0, base + rise + 0.02, 0, 0, root);       // ridge beam
    box(ctx, 0.035, 0.62, 0.035, mats.trunk, 0, 1.4, 0, 0, root).checkCollisions = false; // rope
    cyl(ctx, 0.36, 0.28, 0.32, mats.wood, 0, 0.95, 0, root).checkCollisions = false;      // bucket, hanging over the shaft
    GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.95, topY: null, tag: 'village' });
    return root;
  }

  /* Signpost: post + two angled direction boards (plain geometry, no
     text). Boards are short (0.95 m, centred near the post) so the post's
     circle collider keeps movers clear of the board tips too. */
  function buildSignpost(ctx, x, z) {
    var mats = ctx.mats;
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('signpost', ctx.scene);
    root.position.set(x, gy, z);
    cyl(ctx, 0.13, 0.16, 2.2, mats.trunk, 0, 1.1, 0, root, 7);
    [[1.62, 0.55], [1.28, -0.4]].forEach(function (b) {
      var dirX = Math.cos(b[1]), dirZ = -Math.sin(b[1]);
      var board = box(ctx, 0.95, 0.22, 0.045, mats.wood, dirX * 0.3, b[0], dirZ * 0.3, b[1], root);
      board.checkCollisions = false; // covered by the post collider (see above)
    });
    box(ctx, 0.2, 0.12, 0.2, mats.trunk, 0, 2.24, 0, 0, root).checkCollisions = false; // cap knob
    GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.28, topY: null, tag: 'village' });
    return root;
  }

  /* Lantern post: post + crossarm + emissive lamp box + cap. Emissive
     only (no light) except the single plaza lantern, which gets the one
     extra PointLight allowed for the whole village dressing. */
  function buildLantern(ctx, x, z, withLight) {
    var mats = ctx.mats, vm = villageMats(ctx);
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('lantern', ctx.scene);
    root.position.set(x, gy, z);
    box(ctx, 0.14, 2.4, 0.14, mats.trunk, 0, 1.2, 0, 0, root);
    box(ctx, 0.5, 0.09, 0.09, mats.trunk, 0, 2.32, 0, 0, root).checkCollisions = false; // crossarm
    var lamp = box(ctx, 0.27, 0.34, 0.27, vm.lamp, 0, 2.08, 0, 0, root);
    lamp.checkCollisions = false; // overhead glass box — the post collider below is the solid part
    box(ctx, 0.4, 0.07, 0.4, mats.trunk, 0, 2.29, 0, 0, root).checkCollisions = false;  // lamp cap
    GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.18, topY: null, tag: 'village' });
    if (withLight) {
      var light = new BABYLON.PointLight('lanternLight', new BABYLON.Vector3(x, gy + 2.1, z), ctx.scene);
      light.diffuse = new BABYLON.Color3(1, 0.62, 0.25); light.intensity = 0.75; light.range = 13;
    }
    return root;
  }

  /* Notice board: two posts + board + paper notes + a little shed roof,
     facing the road (+X face). One box collider covers posts + board. */
  function buildNoticeBoard(ctx, x, z) {
    var mats = ctx.mats, vm = villageMats(ctx);
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('notice', ctx.scene);
    root.position.set(x, gy, z);
    [-0.75, 0.75].forEach(function (pz) { box(ctx, 0.13, 2.0, 0.13, mats.trunk, 0, 1.0, pz, 0, root); });
    box(ctx, 0.07, 1.05, 1.7, mats.wood, 0, 1.5, 0, 0, root);
    // paper notes pinned on the road-facing (+X) side: [z centre, y centre, width, height]
    [[-0.32, 1.68, 0.34, 0.42], [0.3, 1.58, 0.3, 0.3], [-0.05, 1.3, 0.24, 0.2]].forEach(function (p) {
      var note = box(ctx, 0.02, p[3], p[2], vm.paper, 0.05, p[1], p[0], 0, root);
      note.checkCollisions = false; // paper on the board face — the board collider covers it
    });
    var shed = box(ctx, 0.7, 0.07, 2.0, mats.roof, 0.06, 2.12, 0, 0, root); shed.rotation.z = 0.18; shed.checkCollisions = false;
    GAME.Collision.add({ shape: 'box', x: x, z: z, hw: 0.16, hd: 0.92, rot: 0, topY: null, tag: 'village' });
    return root;
  }

  /* Barrel (Structures exposes no barrel builder, so a simple one here —
     same recipe as the house-yard barrels): wood cylinder + iron bands,
     solid box collider, topY null (blocks, like Houses' barrels). */
  function buildBarrel(ctx, x, z) {
    var mats = ctx.mats, vm = villageMats(ctx);
    var gy = GAME.Collision.supportHeight(x, z, GAME.heightAt(x, z));
    cyl(ctx, 0.5, 0.5, 0.85, mats.wood, x, gy + 0.425, z, null, 10);
    cyl(ctx, 0.57, 0.57, 0.06, vm.iron, x, gy + 0.22, z, null, 10).checkCollisions = false;
    cyl(ctx, 0.57, 0.57, 0.06, vm.iron, x, gy + 0.64, z, null, 10).checkCollisions = false;
    GAME.Collision.add({ shape: 'box', x: x, z: z, hw: 0.31, hd: 0.31, rot: 0, topY: null, tag: 'village' });
  }

  /* Hay bale: straw cylinder lying on its side + two strap bands. Box
     collider with a walkable topY (top = ground + diameter): taller than
     the 0.62 m step threshold, so it blocks at ground level but can be
     landed on from a jump (supportHeight), per COLLISION_QA §2.7. */
  function buildHayBale(ctx, x, z, alongX) {
    var mats = ctx.mats, vm = villageMats(ctx);
    var gy = GAME.heightAt(x, z);
    var bale = cyl(ctx, 0.9, 0.9, 1.1, vm.hay, x, gy + 0.45, z, null, 12);
    if (alongX) bale.rotation.z = Math.PI / 2; else bale.rotation.x = Math.PI / 2;
    [-0.3, 0.3].forEach(function (o) {
      var band = shadowed(BABYLON.MeshBuilder.CreateTorus('hayBand', { diameter: 0.92, thickness: 0.035, tessellation: 12 }, ctx.scene));
      band.material = mats.trunk;
      if (alongX) { band.position.set(x + o, gy + 0.45, z); band.rotation.y = Math.PI / 2; }
      else band.position.set(x, gy + 0.45, z + o);
    });
    GAME.Collision.add({ shape: 'box', x: x, z: z, hw: alongX ? 0.55 : 0.45, hd: alongX ? 0.45 : 0.55, rot: 0, topY: gy + 0.9, tag: 'village' });
  }

  /* Path stones: flat pale discs from a road edge to a house door.
     NON-solid decoration (COLLISION_QA §2.11-style flat ground detail):
     no collider, no Babylon collision; each stone follows GAME.heightAt
     so it hugs the terrain. */
  function buildPath(ctx, x0, z0, x1, z1, seed) {
    var vm = villageMats(ctx);
    var dist = GAME.dist2d(x0, z0, x1, z1);
    var n = Math.max(2, Math.round(dist / 1.25));
    var rng = GAME.rng(seed);
    var px = -(z1 - z0) / dist, pz = (x1 - x0) / dist; // perpendicular, for jitter
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var j = (i === 0 || i === n) ? 0 : (rng() - 0.5) * 0.24;
      var x = x0 + (x1 - x0) * t + px * j, z = z0 + (z1 - z0) * t + pz * j;
      var s = BABYLON.MeshBuilder.CreateCylinder('pstone', { diameter: 0.55 + rng() * 0.2, height: 0.06, radialSegments: 8 }, ctx.scene);
      s.material = vm.pathStone; s.position.set(x, GAME.heightAt(x, z) + 0.03, z);
      s.rotation.y = rng() * Math.PI; s.receiveShadow = true; // flat + non-solid by design
    }
  }

  function build(ctx) {
    var plots = [
      [-13, -10, Math.PI / 2], [13.5, -18, -Math.PI / 2], [-14.5, 12, Math.PI / 2],
      [14, 6, -Math.PI / 2], [-13, 30, Math.PI / 2], [15, 28, -Math.PI / 2]
    ];
    plots.forEach(function (p) { GAME.Houses.build(ctx, p[0], p[1], p[2]); });
    GAME.Campfire.build(ctx, 4.5, 12, true);                    // village plaza — spawn clearing centre
    GAME.Campfire.build(ctx, GAME.LAKE.x - GAME.LAKE.r - 6, GAME.LAKE.z + 8, false);
    GAME.Campfire.build(ctx, -120, 64, false);
    GAME.Structures.buildWatchtower(ctx, 27, -32);
    GAME.Structures.buildCrate(ctx, -8.5, -3, 0.95, true); GAME.Structures.buildCrate(ctx, 9, 16, 0.95, false); GAME.Structures.buildCrate(ctx, 10.1, 16.4, 0.8, false);
    GAME.Structures.buildCrate(ctx, -9.6, -3.4, 0.8, false); GAME.Structures.buildCrate(ctx, 8.6, -12, 0.9, true);
    GAME.Structures.buildFenceRun(ctx, -4.6, -42, -4.2, -18); GAME.Structures.buildFenceRun(ctx, 4.8, -40, 4.4, -16);
    GAME.Structures.buildFenceRun(ctx, -4.4, 20, -4.8, 44); GAME.Structures.buildFenceRun(ctx, 4.6, 22, 5.0, 46);
    /* ---- Village dressing (menu-art composition): well, signpost,
       lantern posts, notice board, hay bales, plaza barrels, path
       stones. Every placement was checked against the house plots above,
       the fence runs, the crates, the campfire plaza (4.5, 12) and the
       player spawn (2, 22): nothing sits on the road (GAME.roadX ± 3.4),
       in the spawn clearing, or on a door path. ---- */
    buildWell(ctx, 7.5, 2);                       // SE of the plaza, between road and the (14, 6) house, off its door line (z 6)
    buildSignpost(ctx, -3.4, 9);                  // west road edge, just SW of the plaza
    buildNoticeBoard(ctx, -4.2, 14);              // west road edge facing the road, N of the signpost
    buildLantern(ctx, -4.4, -8, false);           // west road edge, south stretch (fence gap z -18..20)
    buildLantern(ctx, 5, 17, true);               // east road edge by the plaza — the ONE extra PointLight
    buildLantern(ctx, 6.8, 34, false);            // east side, north stretch, just outside the fence line
    buildHayBale(ctx, -6.4, -30, true);           // pair of bales beside the SW fence run, west of the road
    buildHayBale(ctx, -6.5, -31.3, false);
    buildBarrel(ctx, 8.2, 13.5);                  // plaza edge, E of the campfire, clear of the (9, 16) crates
    buildBarrel(ctx, 8.2, 14.6);
    buildPath(ctx, -3.4, 12, -10, 12, 4242);      // road west edge -> door of the (-14.5, 12) house
    buildPath(ctx, 4.6, 6, 9.9, 6, 5151);         // road east edge -> door of the (14, 6) house
    buildPath(ctx, -4.7, -10, -8.6, -10, 6060);   // road west edge -> door of the (-13, -10) house
    var rng = GAME.rng(777);
    [[-24, -24], [24, 18], [-22, 40], [30, -6], [-28, 2]].forEach(function (p) { GAME.Vegetation.tree(ctx, p[0], p[1], rng, 'village'); });
    // ground detail around the village outskirts (bushes + rocks with their
    // usual colliders/gatherable entries) so spawn doesn't sit in bare lawn
    [[-21, -33], [24, 33], [-31, -12], [31, 14], [-19, 44]].forEach(function (p) { GAME.Vegetation.bush(ctx, p[0], p[1], rng, 'village'); });
    [[-26, 20], [26, -24], [19, 42]].forEach(function (p) { GAME.Vegetation.rock(ctx, p[0], p[1], rng, 'village'); });
  }

  return {
    build: build,
    /* Flame flicker + fire-light animation, per frame. */
    update: function (t) {
      GAME.Campfire.update(t);
    },
    updateLights: function (ctx, t) {
      ctx.campfires.forEach(function (f) {
        if (f.light) f.light.intensity = 0.85 + Math.sin(t * 9.3) * 0.14 + Math.sin(t * 27) * 0.07;
      });
    },
    /* 'wood' when standing on a house floor, else the terrain surface. */
    surfaceAt: function (ctx, x, z) {
      for (var i = 0; i < ctx.floorZones.length; i++) {
        var f = ctx.floorZones[i];
        var dx = x - f.x, dz = z - f.z;
        var cos = Math.cos(-f.rot), sin = Math.sin(-f.rot);
        if (Math.abs(dx * cos - dz * sin) <= f.hw && Math.abs(dx * sin + dz * cos) <= f.hd) return 'wood';
      }
      return GAME.surfaceAt(x, z);
    },
    nearestCampfire: function (ctx, x, z, maxDist) {
      var best = null, bd = maxDist;
      ctx.campfires.forEach(function (f) { var d = GAME.dist2d(x, z, f.x, f.z); if (d < bd) { bd = d; best = f; } });
      return best;
    },
    fireProximity: function (ctx, x, z) { // 0..1 for campfire audio
      var f = this.nearestCampfire(ctx, x, z, 999);
      if (!f) return 0;
      return GAME.clamp(1 - GAME.dist2d(x, z, f.x, f.z) / 16, 0, 1);
    }
  };
})();
