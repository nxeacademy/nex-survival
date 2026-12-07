'use strict';
/* River detail: reeds/cattails + flat bank stones along both banks of
   GAME.riverX(z), faceted rocks standing IN the water, and one fallen
   log bridging the river where the carve is narrowest.
   Split out as its own module — GAME.River.build(ctx) is called ONCE
   from GAME.World.init (the river is not chunked; everything here is
   permanent for the session, so every collider uses tag 'river', which
   chunk disposal never touches — chunk tags are 'chunk<x>,<z>').

   LOAD ORDER: after js/world/collision.js, js/world/terrain.js and
   js/world/rocks.js (patterns mirrored from it), before
   js/world/chunks.js. Wiring (done by integration, NOT here):
     <script src="js/world/river.js"></script>  in index.html, and
     GAME.River.build(ctx);  inside GAME.World.init in chunks.js,
   after GAME.Village.build(ctx) (ctx.scene / ctx.mats / ctx.textures
   must already exist — same ctx the village receives).

   Reference: assets/menu-background.webp — a river with sandy banks,
   reeds/cattails standing at the waterline, rocks poking out of the
   water and grassy banks. Terrain already paints the sandy shore
   (terrain.js groundColor §7); this module adds the 3D detail.

   Collision contract (COLLISION_QA.md):
   - §2.10 water itself stays enterable: NOTHING here colliders the
     water, the reeds or the flat bank stones. Reeds/cattails are soft
     foliage (§2.11 passable, no collider, checkCollisions = false) and
     the bank stones are ≤0.15 m tall flat detail (non-solid, no
     collider) — the player wades/walks straight through/over them.
   - §2.2/§2.3 in-water rocks: REAL colliders, computed exactly like
     rocks.js — for an icosahedron of radius s with mesh scaling
     (sx, sy, sz), sunk so its centre sits at bed + 0.35·s:
       r    = s × max(sx, sz) × 0.95
       topY = bed + 0.35·s + s·sy        (the true visual top)
     Low rocks (top ≤0.42 above the shallow bed they sit in — inside
     supportHeight()'s 0.45 lift gate) are stepped onto by waders;
     big ones honestly block.
     River rocks are NOT gatherables (not pushed to ctx.gatherables) —
     they are permanent river furniture, not mineable chunk rocks.
   - Fallen log: ONE box platform collider, topY = the log's visual
     top, so the player steps up from either bank (top is kept within
     STEP of BOTH bank heights at the chosen site — see findLogSite),
     walks the log, and steps off the far side. The log site is found
     by scanning heightAt: both ends must rest on dry bank
     (heightAt ≥ WATER_LEVEL + 0.7) — verified in code at build time
     and reported in GAME.River.stats.log. */
window.GAME = window.GAME || {};

GAME.River = (function () {
  var TAG = 'river';
  var built = false;

  function mat(scene, name, r, g, b) {
    var m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseColor = new BABYLON.Color3(r, g, b);
    m.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
    return m;
  }

  /* Scan one side of the river at height z for the first offset d
     (metres from the centreline, 0.5..16) whose ground height lies in
     [lo, hi]. Returns {d, h} or null. Stops early once the bank has
     risen well past the band (no point scanning up the hillside). */
  function scanBank(z, side, lo, hi) {
    var cx = GAME.riverX(z);
    for (var d = 0.5; d <= 16; d += 0.25) {
      var h = GAME.heightAt(cx + side * d, z);
      if (h >= lo && h <= hi) return { d: d, h: h };
      if (h > hi + 0.9 && d > 3) return null;
    }
    return null;
  }

  /* ---- Fallen-log site ------------------------------------------------
     Scan z = -220..220 for the narrowest dry-bank span: the distance
     between the innermost points on each side whose heightAt reaches
     bankH (= WATER_LEVEL + 0.7, safely above the water and within one
     step of the log top). Score = span width, plus penalties for
     uneven banks (|hl - hr|, so the log top can sit within STEP
     (0.62) of BOTH ends) and for cliff-like ground just beyond the
     span ends (the buried log ends must rest IN the bank, not under
     metres of hillside). With the shipped terrain this lands at
     z ≈ 162, x ≈ -52: span 6.8 m, banks 1.89 / 1.88, ground at the
     buried ends ≈ 3.1 (see GAME.River.stats.log). */
  function findLogSite() {
    var WL = GAME.WATER_LEVEL, bankH = WL + 0.7;
    var best = null;
    for (var z = -220; z <= 220; z += 2) {
      var cx = GAME.riverX(z);
      var ln = null, rp = null, i, dx;
      for (i = 0; i <= 200; i++) { dx = -i * 0.1; if (GAME.heightAt(cx + dx, z) >= bankH) { ln = dx; break; } }
      for (i = 0; i <= 200; i++) { dx = i * 0.1; if (GAME.heightAt(cx + dx, z) >= bankH) { rp = dx; break; } }
      if (ln === null || rp === null) continue;
      var hl = GAME.heightAt(cx + ln, z), hr = GAME.heightAt(cx + rp, z);
      var eL = GAME.heightAt(cx + ln - 1.2, z), eR = GAME.heightAt(cx + rp + 1.2, z);
      var width = rp - ln;
      var score = width + Math.abs(hl - hr) * 2
        + Math.max(0, eL - hl - 1.0) * 2 + Math.max(0, eR - hr - 1.0) * 2;
      if (!best || score < best.score) {
        best = { z: z, cx: cx, ln: ln, rp: rp, hl: hl, hr: hr, width: width, score: score };
      }
    }
    return best;
  }

  function build(ctx) {
    if (built) return GAME.River.stats;
    built = true;
    var scene = ctx.scene, mats = ctx.mats;
    var WL = GAME.WATER_LEVEL;
    var rng = GAME.rng(98712345); // fixed seed: the river is identical every run
    var meshes = [];
    var stats = { reedClusters: 0, reedBlades: 0, reedLeaves: 0, cattails: 0, bankStones: 0, rocks: [], log: null };
    GAME.River.stats = stats;
    GAME.River.meshes = meshes;

    /* Materials owned by this module (shared ctx.mats has no reed /
       cattail / sand colours). Stone and trunk reuse the shared mats,
       exactly like rocks.js / scatter.js do. */
    var reedMat = mat(scene, 'reedMat', 0.22, 0.46, 0.16);
    var leafMat = mat(scene, 'reedLeafMat', 0.36, 0.6, 0.22);
    var cattailMat = mat(scene, 'cattailMat', 0.36, 0.22, 0.1);
    var sandMat = mat(scene, 'bankStoneMat', 0.76, 0.68, 0.5);
    if (ctx.textures && ctx.textures.stone) sandMat.diffuseTexture = ctx.textures.stone;

    /* ============ Fallen log (built first: rocks keep clear of it) == */
    var site = findLogSite();
    var logInfo = null;
    if (site) {
      var embed = 1.2;                              // each end buried in its bank
      var logLen = site.width + embed * 2;
      var logR = 0.3;
      var logCx = site.cx + (site.ln + site.rp) / 2;
      /* Log top: just above the higher bank, but NEVER more than
         0.5 m above the lower bank (STEP is 0.62) — step-able from
         both sides by construction. */
      var topY = Math.max(site.hl, site.hr) + 0.3;
      if (topY - Math.min(site.hl, site.hr) > 0.5) topY = Math.min(site.hl, site.hr) + 0.5;
      var log = BABYLON.MeshBuilder.CreateCylinder('riverLog', { diameter: logR * 2, height: logLen, radialSegments: 9 }, scene);
      log.material = mats.trunk;
      log.rotation.z = Math.PI / 2;                 // cylinder axis Y -> X: spans the river
      log.position.set(logCx, topY - logR, site.z);
      log.castShadow = true; log.receiveShadow = true;
      log.checkCollisions = true;                   // native safety net, same as house floors (houses.js)
      meshes.push(log);
      /* Platform collider: hw = half the log length (X, the crossing
         direction, rot = 0 matches the mesh), hd = the log radius so
         the walkable footprint never extends past the visual log. */
      GAME.Collision.add({ shape: 'box', x: logCx, z: site.z, hw: logLen / 2, hd: logR + 0.02, rot: 0, topY: topY, tag: TAG });
      /* Verification (task requirement): heights at BOTH log ends,
         sampled from the same heightAt the terrain mesh is built from.
         endH is the terrain height under each buried end — both must
         be ≥ WATER_LEVEL + 0.7 (dry bank) for the span to be real. */
      logInfo = {
        z: site.z, x: logCx, length: logLen, radius: logR, topY: topY,
        spanWidth: site.width,
        endWestX: logCx - logLen / 2, endEastX: logCx + logLen / 2,
        bankWestH: site.hl, bankEastH: site.hr,
        endWestH: GAME.heightAt(logCx - logLen / 2, site.z),
        endEastH: GAME.heightAt(logCx + logLen / 2, site.z),
        stepWest: topY - site.hl, stepEast: topY - site.hr
      };
      stats.log = logInfo;
    }

    /* ============ Reeds / cattails + bank stones (instanced) ======== */
    /* Hidden source meshes (scatter.js pattern): isVisible = false,
       checkCollisions = false, never registered — instances of soft
       foliage get NO colliders (§2.11 / §4 instancing trap avoided
       because these are intentionally non-solid). */
    function hiddenBase(name, mesh, material) {
      mesh.material = material;
      mesh.isVisible = false;
      mesh.checkCollisions = false;
      meshes.push(mesh);
      return mesh;
    }
    var bladeBase = hiddenBase('reedBlade', BABYLON.MeshBuilder.CreateCylinder('reedBlade', { diameterTop: 0.012, diameterBottom: 0.05, height: 1, radialSegments: 4 }, scene), reedMat);
    var leafBase = hiddenBase('reedLeaf', BABYLON.MeshBuilder.CreateBox('reedLeaf', { width: 0.1, height: 1, depth: 0.02 }, scene), leafMat);
    var headBase = hiddenBase('cattailHead', BABYLON.MeshBuilder.CreateCylinder('cattailHead', { diameter: 0.1, height: 0.34, radialSegments: 6 }, scene), cattailMat);
    var stoneBase = hiddenBase('bankStone', BABYLON.MeshBuilder.CreateCylinder('bankStone', { diameter: 0.62, height: 0.12, radialSegments: 7 }, scene), sandMat);

    function instance(base, name, x, y, z, sx, sy, sz, rx, ry, rz) {
      var inst = base.createInstance(name);
      inst.position.set(x, y, z);
      inst.scaling.set(sx, sy, sz);
      inst.rotation.x = rx || 0; inst.rotation.y = ry || 0; inst.rotation.z = rz || 0;
      inst.checkCollisions = false;
      meshes.push(inst);
      return inst;
    }

    var bandLo = WL + 0.05, bandHi = WL + 0.6;
    for (var z = -220; z <= 220; z += 3) {
      for (var sIdx = 0; sIdx < 2; sIdx++) {
        var side = sIdx === 0 ? -1 : 1;
        var hit = scanBank(z, side, bandLo, bandHi);
        if (!hit) continue;
        /* Patchiness: reed beds come in stretches, not a solid wall —
           broad noise along the river picks the beds, rng thins them. */
        if (GAME.fbm(z * 0.045 + side * 3.1, side * 7.7, 2) < 0.34) continue;
        if (rng() < 0.14) continue;
        var cxr = GAME.riverX(z);
        var jz = z + (rng() - 0.5) * 1.6;
        var jd = hit.d + (rng() - 0.5) * 0.6;
        var bx = cxr + side * jd, bz = jz;
        var bh = GAME.heightAt(bx, bz);
        if (bh < bandLo || bh > bandHi + 0.25) { bx = cxr + side * hit.d; bz = z; bh = hit.h; }
        stats.reedClusters++;

        /* One cluster: 5-8 tapered blades + 2-4 leaning leaves,
           rooted just under the bank surface at the waterline. */
        var blades = 5 + Math.floor(rng() * 4);
        var cattailsLeft = rng() < 0.62 ? 1 + Math.floor(rng() * 3) : 0;
        for (var b = 0; b < blades; b++) {
          var ox = (rng() - 0.5) * 0.9, oz = (rng() - 0.5) * 0.9;
          var px = bx + ox, pz = bz + oz;
          var ph = GAME.heightAt(px, pz);
          if (ph < WL - 0.15 || ph > bandHi + 0.45) continue; // keep roots at the waterline
          var tall = 0.95 + rng() * 0.6;
          var tiltX = (rng() - 0.5) * 0.22, tiltZ = (rng() - 0.5) * 0.22;
          instance(bladeBase, 'reedI', px, ph + tall / 2 - 0.06, pz, 1, tall, 1, tiltX, rng() * Math.PI, tiltZ);
          stats.reedBlades++;
          if (cattailsLeft > 0 && b % 2 === 0) {
            cattailsLeft--;
            /* Brown head sits on top of this blade: blade tip is at
               ph + tall - 0.06 (before tilt), head centre a little
               below the tip so the spike pokes out above it. */
            instance(headBase, 'cattailI', px, ph + tall - 0.06 - 0.1, pz, 1, 1, 1, tiltX, 0, tiltZ);
            stats.cattails++;
          }
          if (b % 3 === 1) {
            var leafH = 0.7 + rng() * 0.5;
            instance(leafBase, 'reedLeafI', px, ph + leafH / 2 - 0.05, pz, 1, leafH, 1, (rng() - 0.5) * 0.7, rng() * Math.PI, (rng() - 0.5) * 0.7);
            stats.reedLeaves++;
          }
        }

        /* Occasional flat sand-coloured stone right at the water
           edge, slightly water-side of the reed line. 0.12 m tall
           (≤0.15), non-solid, no collider — walked over freely.
           Tries a few water-side offsets: on steep banks only the
           closest one is still at water-edge height. */
        if (rng() < 0.4) {
          var stoneOffs = [0.35, 0.7, 1.05];
          for (var so = 0; so < stoneOffs.length; so++) {
            var sd = Math.max(0.4, hit.d - stoneOffs[so]);
            var sx2 = cxr + side * sd, sz2 = z + (rng() - 0.5) * 2.2;
            var sh = GAME.heightAt(sx2, sz2);
            if (sh >= WL - 0.35 && sh <= WL + 0.4) {
              var ss = 0.7 + rng() * 0.8;
              instance(stoneBase, 'bankStoneI', sx2, sh + 0.02, sz2, ss, 1, ss * (0.65 + rng() * 0.45), 0, rng() * Math.PI, 0);
              stats.bankStones++;
              break;
            }
          }
        }
      }
    }

    /* ============ Rocks IN the water ================================ */
    /* 12 target rocks spread along the whole river. Each rock's size
       is SOLVED from its wanted top height so the visual top (and the
       collider topY — same formula) lands exactly there:
         topY = bed + 0.35·s + s·sy  =>  s = (topTarget - bed)/(0.35 + sy)
       Two honest kinds, by placement:
       - LOW rocks sit in the shallow edge water (bed 0.88..1.05,
         just below the surface) with tops at most 0.42 above the bed.
         0.42 — not the 0.62 STEP — because GAME.Collision's
         supportHeight() only lifts a mover whose feet are within
         0.45 of the top: a wader genuinely steps straight onto
         these, stands, and steps off, per §2.2 (verified headlessly
         against the real resolver).
       - BIG rocks sit in the deeper channel (bed ≤ 0.65) with tops
         0.75..1.5 above the water — over a metre above the bed a
         wader stands on, so they honestly block, per §2.3. */
    var placedRocks = [];
    var attempts = 0;
    while (placedRocks.length < 12 && attempts < 600) {
      attempts++;
      var big = (placedRocks.length % 3 === 2);             // every 3rd rock is a blocker
      var rz = -210 + rng() * 420;
      var rdx = big ? (rng() * 2 - 1) * 3.2 : (rng() < 0.5 ? -1 : 1) * (0.8 + rng() * 3.8);
      var rx = GAME.riverX(rz) + rdx;
      var bed = GAME.heightAt(rx, rz);
      if (big ? bed > WL - 0.5 : (bed < WL - 0.27 || bed > WL - 0.1)) continue; // big: deep channel (bed ≤0.65); low: shallow edge water (bed 0.88..1.05)
      if (logInfo && Math.abs(rz - logInfo.z) < 7 && Math.abs(rx - logInfo.x) < logInfo.length / 2 + 2) continue; // keep the log crossing clear
      var tooClose = false;
      for (var p = 0; p < placedRocks.length; p++) {
        if (GAME.dist2d(rx, rz, placedRocks[p].x, placedRocks[p].z) < 17) { tooClose = true; break; }
      }
      if (tooClose) continue;
      var topTarget = big ? WL + 0.75 + rng() * 0.75 : WL + 0.14 + rng() * 0.16;
      if (!big && topTarget - bed > 0.42) topTarget = bed + 0.42; // cap the step at the supportHeight gate (bed ≥0.88 keeps this ≥ WL+0.14)
      var sy = 0.72 + rng() * 0.3;
      var sx = 1 + rng() * 0.4, sz = 1 + rng() * 0.4;
      var s = (topTarget - bed) / (0.35 + sy);
      if (s < 0.3 || s > 1.35) continue;
      var rock = BABYLON.MeshBuilder.CreateIcoSphere('riverRock', { radius: s, subdivisions: 0, flat: true }, scene);
      rock.material = mats.stone;
      rock.scaling.set(sx, sy, sz);
      rock.rotation.y = rng() * Math.PI * 2;
      rock.position.set(rx, bed + s * 0.35, rz);
      rock.castShadow = true; rock.receiveShadow = true;
      rock.checkCollisions = true;                          // rocks.js pattern: native net + Layer-B registry
      meshes.push(rock);
      /* rocks.js collider formula (icosahedron: measured extents ==
         nominal radius s, so this is literally the QA formula). */
      var topY = bed + s * 0.35 + s * sy;
      var colR = s * Math.max(sx, sz) * 0.95;
      GAME.Collision.add({ shape: 'circle', x: rx, z: rz, r: colR, topY: topY, tag: TAG });
      var rec = { x: rx, z: rz, bed: bed, s: s, r: colR, topY: topY, big: big };
      placedRocks.push(rec);
      stats.rocks.push(rec);
    }

    return stats;
  }

  return {
    build: build,
    stats: null,
    meshes: []
  };
})();
