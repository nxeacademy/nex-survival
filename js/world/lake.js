'use strict';
/* Lake detail: wooden dock, shoreline reeds, lily pads and shore rocks
   around GAME.LAKE (terrain.js). Composition/detail only — the lake
   itself is the terrain carve + GAME.Water sheet (COLLISION_QA §2.10:
   water is enterable, the sheet has no collision, the bed is terrain).

   Reference: assets/menu-background.webp — calm lake, reeds at the
   shore, faceted rocks on grassy/sandy banks.

   WIRING (done by integration, NOT here): load this file after
   js/world/village.js and before js/world/chunks.js, and call
   GAME.Lake.build(ctx) from GAME.World.init after GAME.Village.build(ctx)
   (the dock keys off the lake-shore campfire Village places).

   DOCK STEP-HEIGHT VERIFICATION (sampled from GAME.heightAt, the same
   function the terrain mesh and movers use):
   - The shore campfire sits at (LAKE.x - LAKE.r - 6, LAKE.z + 8)
     = (65, -62). The shore point nearest it, on the ray from the lake
     centre (105, -70) through the campfire, is where heightAt crosses
     GAME.WATER_LEVEL: r = 24.33 m from the centre (the carve's wet edge
     is well inside the nominal r = 34), point S = (81.14, -65.23),
     heightAt(S) = 1.150 = WATER_LEVEL.
   - Deck top DECK_TOP = WATER_LEVEL + 0.35 = 1.50 m.
   - Step up from the shore ground at S: 1.50 - 1.15 = 0.35 m
     <= STEP 0.62 m (collision.js) — walkable platform, no jump needed.
     It also passes supportHeight's gate: shore feet 1.15 >=
     DECK_TOP - 0.45 = 1.05.
   - The deck runs 1.6 m back over the bank from S: bank ground at the
     land end (79.57, -64.91) is 1.643 m, so the deck emerges from the
     bank and boarding from the land side is a 0.14 m step DOWN, never
     a step up. From S it extends exactly 4.0 m into the water, ending
     at (85.06, -66.01) over a bed at 0.254 m.
   - Deck meshes carry NO Babylon checkCollisions: like low rocks and
     low crates (COLLISION_QA §2.2/§2.7) a step-able platform is Layer-B
     only — one box collider with topY = DECK_TOP — or Layer A would
     block the step-up horizontally. Boarding from deep water is
     correctly refused by the resolver (bed feet ~0.25 m are more than
     STEP below the deck top, so the box blocks as a wall from there).

   Everything else here follows the house rules: reeds and lily pads are
   soft decoration (COLLISION_QA §2.11 — non-solid, no colliders, no
   checkCollisions; instanced sources hidden, §4), and every shore rock
   gets a Layer-B circle collider derived from its measured visual
   extents, exactly like js/world/rocks.js. All colliders use the
   permanent 'village' tag (placed once from World init, never part of
   a disposable chunk). */
window.GAME = window.GAME || {};

GAME.Lake = (function () {
  var DECK_TOP = GAME.WATER_LEVEL + 0.35; // 1.50 — see verification above

  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function sstep(a, b, v) { var t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }
  function angDiff(a, b) {
    var d = Math.abs(a - b) % (Math.PI * 2);
    return d > Math.PI ? Math.PI * 2 - d : d;
  }

  /* Lake-only materials, cached on ctx like villageMats/houseMats:
     reed green, cattail brown, lily-pad greens and a pad flower pink. */
  function lakeMats(ctx) {
    if (ctx.lakeMats) return ctx.lakeMats;
    var scene = ctx.scene;
    function flat(name, r, g, b) {
      var m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = new BABYLON.Color3(r, g, b);
      m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
      return m;
    }
    ctx.lakeMats = {
      reed: flat('lakeReedMat', 0.3, 0.5, 0.2),
      cattail: flat('lakeCattailMat', 0.36, 0.24, 0.12),
      lily: flat('lakeLilyMat', 0.2, 0.48, 0.22),
      lilyDark: flat('lakeLilyDarkMat', 0.14, 0.38, 0.18),
      flower: flat('lakeFlowerMat', 0.85, 0.45, 0.6)
    };
    return ctx.lakeMats;
  }

  /* First radius on the ray at angle `a` from the lake centre where the
     ground rises to just above the water (scanning out from the lake
     bed), or -1 if the ray never enters the reed band in range. This is
     the real shoreline: the carve puts it at r ≈ 23.5–25 m, inside the
     nominal LAKE.r = 34. */
  function shoreRadius(a) {
    var L = GAME.LAKE, wl = GAME.WATER_LEVEL;
    for (var r = L.r - 13; r <= L.r + 8; r += 0.25) {
      var h = GAME.heightAt(L.x + Math.cos(a) * r, L.z + Math.sin(a) * r);
      if (h >= wl + 0.03) return h <= wl + 0.55 ? r : -1;
    }
    return -1;
  }

  /* ---- Dock ---- */
  function buildDock(ctx) {
    var scene = ctx.scene, mats = ctx.mats, L = GAME.LAKE;
    // Shore campfire (village.js) and the ray from the lake centre to it.
    var cfX = L.x - L.r - 6, cfZ = L.z + 8;
    var dx = cfX - L.x, dz = cfZ - L.z, dl = Math.sqrt(dx * dx + dz * dz);
    dx /= dl; dz /= dl;                       // centre -> campfire (landward)
    var ux = -dx, uz = -dz;                   // into the water
    // Shore point S: bisect heightAt = WATER_LEVEL along the ray
    // (r = 24.33, S = (81.14, -65.23) — see header verification).
    var lo = 20, hi = 30;
    for (var i = 0; i < 32; i++) {
      var mid = (lo + hi) / 2;
      if (GAME.heightAt(L.x + dx * mid, L.z + dz * mid) < GAME.WATER_LEVEL) lo = mid; else hi = mid;
    }
    var sr = (lo + hi) / 2;
    var sx = L.x + dx * sr, sz = L.z + dz * sr;
    // Deck: 5.6 m long (1.6 m over the bank + 4.0 m into the water),
    // 1.9 m wide, centred 1.2 m waterward of S.
    var cx = sx + ux * 1.2, cz = sz + uz * 1.2;
    // Local +X must map to the into-water direction under the same
    // convention Houses/Collision use: world = (lx·cos + lz·sin,
    // -lx·sin + lz·cos) for rotation.y = rot.
    var rot = Math.atan2(-uz, ux);            // ≈ +0.197 rad
    var cos = Math.cos(rot), sin = Math.sin(rot);
    function toWorld(lx, lz) {
      return { x: cx + lx * cos + lz * sin, z: cz - lx * sin + lz * cos };
    }

    var root = new BABYLON.TransformNode('lakeDock', scene);
    root.position.set(cx, 0, cz); root.rotation.y = rot;

    function plank(w, h, d, material, lx, y, lz) {
      var m = shadowed(BABYLON.MeshBuilder.CreateBox('dockPart', { width: w, height: h, depth: d }, scene));
      m.material = material; m.position.set(lx, y, lz); m.parent = root;
      m.checkCollisions = false; // step-able platform: Layer-B only (header)
      return m;
    }
    // Plank deck: 9 planks across the width, small gaps between them.
    for (var p = 0; p < 9; p++) plank(0.56, 0.07, 1.9, mats.wood, -2.48 + p * 0.62, DECK_TOP - 0.035, 0);
    // Two stringer beams under the planks, along the length.
    [-0.65, 0.65].forEach(function (lz) { plank(5.6, 0.14, 0.12, mats.trunk, 0, DECK_TOP - 0.14, lz); });
    // Post pairs: driven 0.25 m into the bed/bank, tops at the stringers.
    [-2.4, -0.8, 0.8, 2.4].forEach(function (lx) {
      [-0.72, 0.72].forEach(function (lz) {
        var w = toWorld(lx, lz);
        var gy = GAME.heightAt(w.x, w.z);
        var top = DECK_TOP - 0.14, bottom = gy - 0.25;
        var post = shadowed(BABYLON.MeshBuilder.CreateCylinder('dockPost', { diameterTop: 0.16, diameterBottom: 0.18, height: top - bottom, radialSegments: 7 }, scene));
        post.material = mats.trunk;
        post.position.set(lx, (top + bottom) / 2, lz); post.parent = root;
        post.checkCollisions = false; // inside the deck footprint; the deck collider covers it
      });
    });
    // The one walkable-platform collider (top = deck surface).
    GAME.Collision.add({ shape: 'box', x: cx, z: cz, hw: 2.8, hd: 0.95, rot: rot, topY: DECK_TOP, tag: 'village' });
    return { x: cx, z: cz, angle: Math.atan2(sz - L.z, sx - L.x) };
  }

  /* ---- Reeds (instanced, non-solid) ---- */
  function buildReeds(ctx, dockAngle, rng) {
    var scene = ctx.scene, lm = lakeMats(ctx), L = GAME.LAKE;
    // One tapered stalk as the hidden instanced source (§4: source never
    // sits visibly in the world; reeds are soft cover, no colliders).
    var stalk = BABYLON.MeshBuilder.CreateCylinder('reed', { diameterTop: 0.012, diameterBottom: 0.04, height: 1.15, radialSegments: 5 }, scene);
    stalk.material = lm.reed; stalk.isVisible = false;
    var head = BABYLON.MeshBuilder.CreateCylinder('cattail', { diameterTop: 0.07, diameterBottom: 0.07, height: 0.24, radialSegments: 6 }, scene);
    head.material = lm.cattail; head.isVisible = false;
    for (var a = 0; a < Math.PI * 2 - 0.001; a += 0.15) {
      if (angDiff(a, dockAngle) < 0.24) continue; // keep the dock sector clear
      var r = shoreRadius(a);
      if (r < 0) continue;
      var bx = L.x + Math.cos(a) * r, bz = L.z + Math.sin(a) * r;
      var base = GAME.heightAt(bx, bz);           // just above water (shoreRadius band)
      var stalks = 5 + Math.floor(rng() * 3);     // 5–7 stalks per cluster
      for (var s = 0; s < stalks; s++) {
        var x = bx + (rng() - 0.5) * 0.7, z = bz + (rng() - 0.5) * 0.7;
        var gy = GAME.heightAt(x, z) - 0.08;      // roots in the wet soil
        var sy = 0.8 + rng() * 0.5;
        var inst = stalk.createInstance('reedI');
        inst.position.set(x, gy + 1.15 * sy / 2, z);
        inst.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI, (rng() - 0.5) * 0.14);
        inst.scaling.set(1, sy, 1);               // non-solid decoration: no collider, no checkCollisions
        if (rng() < 0.4) {                        // cattail head on some tall stalks
          var hd = head.createInstance('cattailI');
          hd.position.set(x, gy + 1.15 * sy * 0.86, z);
          hd.rotation.copyFrom(inst.rotation);
        }
      }
    }
  }

  /* ---- Lily pads (flat decoration on the water surface) ---- */
  function buildLilyPads(ctx, dockAngle, rng) {
    var scene = ctx.scene, lm = lakeMats(ctx), L = GAME.LAKE;
    var placed = 0, guard = 0;
    while (placed < 11 && guard++ < 60) {
      var a = rng() * Math.PI * 2;
      if (angDiff(a, dockAngle) < 0.3) continue;  // not in front of the dock
      var r = shoreRadius(a);
      if (r < 0) continue;
      var pr = r - 1.2 - rng() * 2.4;             // 1.2–3.6 m off the shore, over open water
      var x = L.x + Math.cos(a) * pr, z = L.z + Math.sin(a) * pr;
      if (!GAME.isWater(x, z)) continue;          // must float, not sit on the bed above water
      var d = 0.5 + rng() * 0.45;
      var pad = BABYLON.MeshBuilder.CreateCylinder('lilyPad', { diameter: d, height: 0.03, radialSegments: 10 }, scene);
      pad.material = rng() < 0.5 ? lm.lily : lm.lilyDark;
      pad.position.set(x, GAME.WATER_LEVEL + 0.02, z);
      pad.rotation.y = rng() * Math.PI; pad.receiveShadow = true; // flat + non-solid by design
      if (placed % 4 === 1) {                     // a small flower on every fourth pad
        var fl = BABYLON.MeshBuilder.CreateIcoSphere('lilyFlower', { radius: 0.07, subdivisions: 0, flat: true }, scene);
        fl.material = lm.flower; fl.position.set(x + d * 0.18, GAME.WATER_LEVEL + 0.07, z);
        fl.scaling.y = 0.6;
      }
      placed++;
    }
  }

  /* ---- Shore rocks (faceted, collider == visual, like rocks.js) ---- */
  function paintRock(mesh, rotY, sx, sy, sz, shade, seed) {
    var pos = mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if (!pos) return;
    var colors = new Array((pos.length / 3) * 4);
    var cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    for (var i = 0, j = 0; i < pos.length; i += 3, j += 4) {
      var px = pos[i] * sx, py = pos[i + 1] * sy, pz = pos[i + 2] * sz;
      var wx = px * cosR + pz * sinR, wz = -px * sinR + pz * cosR;
      var len = Math.sqrt(wx * wx + py * py + wz * wz) || 1;
      var up = py / len;
      var h = Math.sin(pos[i] * 12.9898 + pos[i + 1] * 78.233 + pos[i + 2] * 37.719 + seed) * 43758.5453;
      h -= Math.floor(h);
      var grey = shade * (0.9 + h * 0.2);
      var m = sstep(0.15, 0.8, up) * 0.55 * (0.45 + 0.55 * h); // mossy top, as in rocks.js
      colors[j] = grey * (1 - m) + 0.40 * shade * m;
      colors[j + 1] = grey * (1 - m) + 0.68 * shade * m;
      colors[j + 2] = grey * (1 - m) + 0.30 * shade * m;
      colors[j + 3] = 1;
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.ColorKind, colors, false);
    mesh.useVertexColors = true;
  }

  function buildShoreRocks(ctx, rng) {
    var scene = ctx.scene, mats = ctx.mats, L = GAME.LAKE;
    // Fixed shore angles, all well clear of the dock sector (≈2.94 rad).
    [0.6, 1.35, 2.1, 3.75, 4.65, 5.4].forEach(function (a) {
      var r = shoreRadius(a);
      if (r < 0) return;
      r += 0.3; // sit on the bank edge, base in the wet band
      var x = L.x + Math.cos(a) * r, z = L.z + Math.sin(a) * r;
      var gy = GAME.heightAt(x, z);
      var s = 0.5 + rng() * 0.35;
      var rock = rng() < 0.38
        ? BABYLON.MeshBuilder.CreatePolyhedron('shoreRock', { type: 2, size: s }, scene)
        : BABYLON.MeshBuilder.CreateIcoSphere('shoreRock', { radius: s, subdivisions: 0, flat: true }, scene);
      shadowed(rock); rock.checkCollisions = true; rock.material = mats.stone;
      var sx = 1 + rng() * 0.4, sy = 0.72 + rng() * 0.3, sz = 1 + rng() * 0.4;
      rock.scaling.set(sx, sy, sz);
      var rotY = rng() * Math.PI * 2; rock.rotation.y = rotY;
      // Collider from the FINAL measured extents — the rocks.js formula
      // (icosahedron: r = s·max(sx,sz)·0.95, topY = gy + 0.35·s + s·sy;
      // dodecahedron corners are covered via the measured radH/radY).
      var pos = rock.getVerticesData(BABYLON.VertexBuffer.PositionKind);
      var radY = 0, radH = 0;
      for (var i = 0; i < pos.length; i += 3) {
        var ay = Math.abs(pos[i + 1]); if (ay > radY) radY = ay;
        var hh = Math.sqrt(pos[i] * pos[i] + pos[i + 2] * pos[i + 2]); if (hh > radH) radH = hh;
      }
      rock.position.set(x, gy + radY * 0.35, z);
      GAME.Collision.add({ shape: 'circle', x: x, z: z, r: radH * Math.max(sx, sz) * 0.95, topY: gy + radY * 0.35 + radY * sy, tag: 'village' });
      paintRock(rock, rotY, sx, sy, sz, 0.78 + rng() * 0.3, rng() * 40);
    });
  }

  function build(ctx) {
    var rng = GAME.rng(20261207); // deterministic lake dressing
    var dock = buildDock(ctx);
    buildReeds(ctx, dock.angle, rng);
    buildLilyPads(ctx, dock.angle, rng);
    buildShoreRocks(ctx, rng);
  }

  return { build: build };
})();
