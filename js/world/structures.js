'use strict';
/* Village structures: the watchtower landmark, fence runs and crates —
   every structure solid via GAME.Collision. Split out of village.js;
   GAME.Village delegates here.
   Detail pass (2026-12-07): tower cross-bracing, ladder rungs, platform
   railing, roof posts and a hanging lantern; hand-made fence variation
   with end caps and a centre gate section; crate edge battens, lid seam
   and rope bands. ALL GAME.Collision.add values are unchanged from the
   QA-verified originals (COLLISION_QA.md) — every new detail mesh is a
   thin non-solid visual inside an existing collider footprint. */
window.GAME = window.GAME || {};

GAME.Structures = (function () {
  function solid(mesh) { mesh.checkCollisions = true; return mesh; }
  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
  function box(ctx, w, h, d, material, x, y, z, rotY, parent) {
    var m = shadowed(solid(BABYLON.MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, ctx.scene)));
    m.material = material; m.position.set(x, y, z); m.rotation.y = rotY || 0;
    if (parent) m.parent = parent;
    return m;
  }
  /* Detail-only box: shadowed but NOT solid — used for braces, rails,
     battens and trim that live inside an existing collider footprint. */
  function thin(ctx, w, h, d, material, x, y, z, rotY, parent) {
    var m = shadowed(BABYLON.MeshBuilder.CreateBox('d', { width: w, height: h, depth: d }, ctx.scene));
    m.material = material; m.position.set(x, y, z); m.rotation.y = rotY || 0;
    if (parent) m.parent = parent;
    return m;
  }
  /* Extra detail materials, cached on ctx like houses.js' houseMats. */
  function detailMats(ctx) {
    if (ctx.structMats) return ctx.structMats;
    var scene = ctx.scene, T = ctx.textures;
    function m(name, tex, color, emissive) {
      var mm = new BABYLON.StandardMaterial(name, scene);
      if (tex) mm.diffuseTexture = tex;
      mm.diffuseColor = color;
      if (emissive) mm.emissiveColor = emissive;
      mm.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
      return mm;
    }
    ctx.structMats = {
      dark: m('structDark', T.wood, new BABYLON.Color3(0.45, 0.33, 0.2)),       // battens, lid seam, caps
      gate: m('structGate', T.wood, new BABYLON.Color3(1.0, 0.92, 0.76)),       // lighter gate panel
      rope: m('structRope', null, new BABYLON.Color3(0.62, 0.5, 0.33)),         // rope bands/handles
      lantern: m('structLantern', null, new BABYLON.Color3(0.3, 0.18, 0.05), new BABYLON.Color3(1.0, 0.58, 0.18)),
      iron: m('structIron', null, new BABYLON.Color3(0.16, 0.15, 0.14))
    };
    return ctx.structMats;
  }

  function buildFenceRun(ctx, x0, z0, x1, z1) {
    var scene = ctx.scene, mats = ctx.mats, dm = detailMats(ctx);
    var len = GAME.dist2d(x0, z0, x1, z1);
    var ang = Math.atan2(x1 - x0, z1 - z0);
    var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    var gy = GAME.heightAt(cx, cz);
    var root = new BABYLON.TransformNode('fence', scene);
    root.position.set(cx, gy, cz); root.rotation.y = ang;
    // deterministic per-run variation so the fence reads hand-made
    var rng = GAME.rng(Math.abs(Math.floor(x0 * 131 + z0 * 57 + x1 * 17 + z1 * 271)) + 11);
    function post(z, chunkier) {
      var h = 1.15 * (0.93 + rng() * 0.16);                       // slightly varied heights
      var w = chunkier ? 0.2 : 0.16;
      var p = box(ctx, w, h, w, mats.trunk, 0, h / 2, z, rng() * 0.6, root);
      p.rotation.x = (rng() - 0.5) * 0.05;                       // slight hand-set tilt
      p.rotation.z = (rng() - 0.5) * 0.05;
      return { mesh: p, h: h };
    }
    var n = Math.floor(len / 2.2);
    var first = post(-len / 2, false), last = first, lastZ = -len / 2;
    for (var i = 1; i <= n; i++) { last = post(-len / 2 + i * 2.2, false); lastZ = -len / 2 + i * 2.2; }
    if (len / 2 - lastZ > 0.3) { last = post(len / 2, false); lastZ = len / 2; }  // true end post at the run's end
    // end caps on the two end posts
    thin(ctx, 0.24, 0.05, 0.24, dm.dark, 0, first.h + 0.02, -len / 2, 0, root);
    thin(ctx, 0.24, 0.05, 0.24, dm.dark, 0, last.h + 0.02, lastZ, 0, root);
    [0.55, 0.95].forEach(function (y) { box(ctx, 0.08, 0.12, len, mats.trunk, 0, y, 0, 0, root); });
    /* Gate section at the centre of long runs: two chunkier capped posts
       and a lighter braced panel. Purely visual — it sits inside the
       run's existing collider (hw 0.17), so it changes no passability:
       the run was already solid end to end, and every gap the village
       layout leaves open (run ends, the plaza crossing) stays open. */
    if (len >= 12) {
      var g1 = post(-1.15, true), g2 = post(1.15, true);
      thin(ctx, 0.28, 0.05, 0.28, dm.dark, 0, g1.h + 0.02, -1.15, 0, root);
      thin(ctx, 0.28, 0.05, 0.28, dm.dark, 0, g2.h + 0.02, 1.15, 0, root);
      thin(ctx, 0.05, 0.85, 2.14, dm.gate, 0, 0.62, 0, 0, root);                    // lighter panel
      var brace = thin(ctx, 0.03, 0.14, 2.3, dm.dark, 0.045, 0.62, 0, 0, root);    // diagonal brace
      brace.rotation.x = 0.38;
      thin(ctx, 0.03, 0.1, 2.14, dm.dark, -0.045, 1.0, 0, 0, root);                 // panel top strip (outer face)
    }
    GAME.Collision.add({ shape: 'box', x: cx, z: cz, hw: 0.17, hd: len / 2, rot: ang, topY: null, tag: 'village' }); // 0.34 m thick: anti-tunnelling (QA)
  }

  /* Crate dressing, parented to the crate mesh so it follows its
     rotation: dark edge battens framing every face, a darker lid seam
     near the top, and — on some crates — a rope band + handle hints.
     All thin non-solid visuals inside the crate's box collider. */
  function crateDetail(ctx, c, s, rng) {
    var dm = detailMats(ctx), e = s / 2;
    thin(ctx, s * 0.99, 0.055, s * 0.99, dm.dark, 0, e - 0.045, 0, 0, c);           // lid seam line
    for (var f = 0; f < 4; f++) {
      var a = f * Math.PI / 2, dx = Math.sin(a), dz = Math.cos(a), px = Math.cos(a), pz = -Math.sin(a);
      [-1, 1].forEach(function (sgn) {
        thin(ctx, 0.13, s * 0.96, 0.035, dm.dark, dx * (e + 0.012) + px * sgn * (e - 0.1), 0, dz * (e + 0.012) + pz * sgn * (e - 0.1), a, c); // vertical edge batten
        thin(ctx, s * 0.96, 0.13, 0.035, dm.dark, dx * (e + 0.012), sgn * (e - 0.1), dz * (e + 0.012), a, c);                                  // horizontal batten
      });
    }
    if (rng() < 0.55) {                                                            // rope hint on some crates
      thin(ctx, s + 0.035, 0.06, s + 0.035, dm.rope, 0, 0, 0, 0, c);               // rope band (rim shows)
      thin(ctx, 0.3, 0.05, 0.04, dm.rope, 0, 0.14, e + 0.02, 0, c);                // handle, front
      thin(ctx, 0.3, 0.05, 0.04, dm.rope, 0, 0.14, -(e + 0.02), 0, c);             // handle, back
    }
  }

  function buildCrate(ctx, x, z, s, stacked) {
    var gy = GAME.Collision.supportHeight(x, z, GAME.heightAt(x, z));
    var c = box(ctx, s, s, s, ctx.mats.wood, x, gy + s / 2, z, Math.random() * 0.4, null);
    crateDetail(ctx, c, s, GAME.rng(Math.abs(Math.floor(x * 127 + z * 311)) + 5000));
    GAME.Collision.add({ shape: 'box', x: x, z: z, hw: s / 2, hd: s / 2, rot: c.rotation.y, topY: gy + s, tag: 'village' });
    if (stacked) buildCrateTop(ctx, x, z, s * 0.8, gy + s);
    return c;
  }
  function buildCrateTop(ctx, x, z, s, baseY) {
    var c = box(ctx, s, s, s, ctx.mats.wood, x, baseY + s / 2, z, 0.3, null);
    crateDetail(ctx, c, s, GAME.rng(Math.abs(Math.floor(x * 223 + z * 179)) + 9000));
    GAME.Collision.add({ shape: 'box', x: x, z: z, hw: s / 2, hd: s / 2, rot: 0.3, topY: baseY + s, tag: 'village' });
    return c;
  }

  function buildWatchtower(ctx, x, z) {
    var scene = ctx.scene, mats = ctx.mats, dm = detailMats(ctx);
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('tower', scene);
    root.position.set(x, gy, z);
    [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(function (o) {
      var leg = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('leg', { diameter: 0.3, height: 3.6, radialSegments: 6 }, scene)));
      leg.material = mats.trunk; leg.parent = root; leg.position.set(o[0], 1.8, o[1]);
      GAME.Collision.add({ shape: 'circle', x: x + o[0], z: z + o[1], r: 0.3, topY: null, tag: 'village' });
    });
    /* Cross-bracing between the legs — upper band only (y 1.85–3.4), so
       the walk-under space between the leg colliders stays visually
       open too. Thin non-solid planks; ends embed into the legs. */
    var braceLen = Math.sqrt(2.6 * 2.6 + 1.55 * 1.55), braceAng = Math.atan2(2.6, 1.55);
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(function (sideAng) {
      var side = new BABYLON.TransformNode('brace', scene);
      side.parent = root; side.rotation.y = sideAng;
      [braceAng, -braceAng].forEach(function (ba) {
        var b = thin(ctx, 0.13, braceLen, 0.06, mats.trunk, 0, 2.62, 1.3, 0, side);
        b.rotation.z = ba;
      });
    });
    var plat = box(ctx, 3.6, 0.25, 3.6, mats.wood, 0, 3.6, 0, 0, root); plat.parent = root;
    GAME.Collision.add({ shape: 'box', x: x, z: z, hw: 1.8, hd: 1.8, rot: 0, topY: gy + 3.72, tag: 'village', overhead: true }); // overhead: supports only movers already near its level (supportHeight gate); ground movers walk freely underneath between the leg colliders (QA fix).
    /* Ladder up the village-facing (+Z) side: two rails + rungs, all
       thin non-solid visuals between the south legs — the legs' circle
       colliders remain the only ground collision here, per task. Rails
       continue above the platform edge as grab handles. */
    [-0.28, 0.28].forEach(function (lx) { thin(ctx, 0.06, 4.15, 0.06, dm.dark, lx, 2.22, 1.48, 0, root); });
    for (var ry = 0.5; ry <= 3.5; ry += 0.375) thin(ctx, 0.56, 0.05, 0.05, mats.trunk, 0, ry, 1.48, 0, root);
    /* Railing around the platform (posts + top/mid rails), with a gap
       on the +Z side where the ladder arrives. Thin visuals at platform
       level — no collider added (platform collider unchanged above). */
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(function (sideAng) {
      var side = new BABYLON.TransformNode('rail', scene);
      side.parent = root; side.rotation.y = sideAng;
      var gap = (sideAng === 0);
      [-1.72, 0, 1.72].forEach(function (px) {
        if (gap && px === 0) return;
        thin(ctx, 0.07, 0.85, 0.07, mats.trunk, px, 4.14, 1.72, 0, side);
      });
      [4.55, 4.14].forEach(function (railY) {
        if (gap) {
          thin(ctx, 1.22, 0.06, 0.05, mats.trunk, -1.11, railY, 1.72, 0, side);
          thin(ctx, 1.22, 0.06, 0.05, mats.trunk, 1.11, railY, 1.72, 0, side);
        } else {
          thin(ctx, 3.51, 0.06, 0.05, mats.trunk, 0, railY, 1.72, 0, side);
        }
      });
    });
    /* Roof support posts at the platform corners, up to the roof base. */
    [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(function (o) {
      thin(ctx, 0.09, 1.0, 0.09, mats.trunk, o[0], 4.21, o[1], 0, root);
    });
    var roof = BABYLON.MeshBuilder.CreateCylinder('troof', { diameterTop: 0, diameterBottom: 3.4, height: 1.5, radialSegments: 4 }, scene);
    roof.material = mats.roof; roof.parent = root; roof.position.y = 5.4; roof.rotation.y = Math.PI / 4;
    shadowed(roof);
    /* Hanging lantern under the roof: short iron chain + emissive body
       (emissive only, no extra PointLight — same treatment as the house
       interior lanterns in houses.js). */
    thin(ctx, 0.03, 0.26, 0.03, dm.iron, 0, 4.52, 0, 0, root);
    thin(ctx, 0.2, 0.04, 0.2, dm.dark, 0, 4.37, 0, 0, root);
    thin(ctx, 0.17, 0.22, 0.17, dm.lantern, 0, 4.24, 0, 0, root);
    thin(ctx, 0.2, 0.03, 0.2, dm.dark, 0, 4.12, 0, 0, root);
    return root;
  }

  return {
    buildWatchtower: buildWatchtower,
    buildFenceRun: buildFenceRun,
    buildCrate: buildCrate
  };
})();
