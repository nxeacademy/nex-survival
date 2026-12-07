'use strict';
/* Campfires: stone ring, teepee logs with charred ends, layered flame,
   rising embers, ground scorch/glow and optional point light, plus the
   flame flicker animation. Split out of village.js; GAME.Village
   delegates here. Each fire is registered in ctx.campfires (used by
   cooking, audio and the mini-map) and gets its solid circle collider.
   The main plaza fire (the lit one) also gets log-bench seating: low
   step-up box colliders (topY set), so seats never block a path —
   movers step onto them per COLLISION_QA §2.2/§2.7. */
window.GAME = window.GAME || {};

GAME.Campfire = (function () {
  var flames = [];      // outer flame cones (f.flame points at these)
  var flameLayers = []; // { inner, core } nested cones per fire
  var embers = [];      // { mesh, phase, speed, drift } rising sparks

  /* Deterministic 0..1 variation per index (no Math.random: the ring
     looks the same on every load / chunk rebuild). */
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  function flameMat(scene, name, emissive, diffuse, lit) {
    var m = new BABYLON.StandardMaterial(name, scene);
    m.emissiveColor = emissive; m.diffuseColor = diffuse; m.disableLighting = !lit;
    return m;
  }

  function buildCampfire(ctx, x, z, withLight, tag) {
    var scene = ctx.scene, mats = ctx.mats;
    var gy = GAME.heightAt(x, z);
    var root = new BABYLON.TransformNode('fire', scene);
    root.position.set(x, gy, z);
    var seed = Math.round(x * 3 + z * 7); // per-fire variation offset

    // ---- Ground scorch + warm glow (flat decoration, non-solid) ----
    var scorch = BABYLON.MeshBuilder.CreateCylinder('scorch', { diameter: 2.6, height: 0.02, radialSegments: 18 }, scene);
    var sm = new BABYLON.StandardMaterial('scorchMat', scene);
    sm.diffuseColor = new BABYLON.Color3(0.07, 0.05, 0.04); sm.specularColor = new BABYLON.Color3(0, 0, 0);
    scorch.material = sm; scorch.parent = root; scorch.position.y = 0.015;
    var glow = BABYLON.MeshBuilder.CreateCylinder('fireGlow', { diameter: 4.4, height: 0.012, radialSegments: 18 }, scene);
    var gm = new BABYLON.StandardMaterial('fireGlowMat', scene);
    gm.emissiveColor = new BABYLON.Color3(1, 0.45, 0.12); gm.diffuseColor = new BABYLON.Color3(0, 0, 0);
    gm.disableLighting = true; gm.alpha = 0.10;
    glow.material = gm; glow.parent = root; glow.position.y = 0.008;

    // ---- Stone ring: 11 stones, varied size / rotation / grey tone ----
    var stoneMats = [0.72, 0.9, 1.05].map(function (g, i) {
      var m = new BABYLON.StandardMaterial('fireStoneMat' + i, scene);
      if (mats.stone.diffuseTexture) m.diffuseTexture = mats.stone.diffuseTexture;
      m.diffuseColor = new BABYLON.Color3(g, g, g * 1.02);
      if (mats.stone.specularColor) m.specularColor = mats.stone.specularColor;
      return m;
    });
    for (var i = 0; i < 11; i++) {
      var a = i / 11 * Math.PI * 2 + (hash(seed + i) - 0.5) * 0.14;
      var r = 0.17 + hash(seed + i * 3 + 1) * 0.12;              // 0.17–0.29
      var ring = 0.82 + hash(seed + i * 5 + 2) * 0.1;            // snug inside the r 0.95 collider
      var st = BABYLON.MeshBuilder.CreateIcoSphere('fst', { radius: r, subdivisions: 0, flat: true }, scene);
      st.material = stoneMats[i % 3]; st.parent = root;
      st.position.set(Math.cos(a) * ring, r * 0.55, Math.sin(a) * ring);
      st.rotation.set(hash(seed + i * 7) * 3, hash(seed + i * 11) * 3, hash(seed + i * 13) * 3);
      st.scaling.y = 0.75 + hash(seed + i * 17) * 0.3;          // squashed boulders, not balls
    }

    // ---- Fire structure: 5 teepee logs leaning into the centre ----
    var charMat = new BABYLON.StandardMaterial('charMat', scene);
    charMat.diffuseColor = new BABYLON.Color3(0.05, 0.04, 0.035); charMat.specularColor = new BABYLON.Color3(0, 0, 0);
    var tilt = 0.5, logH = 1.1, logR = 0.38;                     // lean angle / length / foot radius
    var axisX = -Math.sin(tilt), axisY = Math.cos(tilt);         // log axis after rotation.z = tilt
    for (var j = 0; j < 5; j++) {
      var pivot = new BABYLON.TransformNode('teepee', scene);
      pivot.parent = root; pivot.rotation.y = j / 5 * Math.PI * 2 + 0.3;
      var cx = logR + axisX * logH / 2, cy = 0.04 + axisY * logH / 2;
      var log = BABYLON.MeshBuilder.CreateCylinder('log', { diameter: 0.15, height: logH, radialSegments: 5 }, scene);
      log.material = mats.trunk; log.parent = pivot; log.position.set(cx, cy, 0); log.rotation.z = tilt;
      // charred tip: short dark sleeve over the top (flame) end of the log
      var tip = BABYLON.MeshBuilder.CreateCylinder('charTip', { diameter: 0.165, height: 0.32, radialSegments: 5 }, scene);
      tip.material = charMat; tip.parent = pivot; tip.rotation.z = tilt;
      tip.position.set(cx + axisX * (logH / 2 - 0.16), cy + axisY * (logH / 2 - 0.16), 0);
    }
    // two crossed base logs under the teepee (the bed the fire sits on)
    for (var b = 0; b < 2; b++) {
      var base = BABYLON.MeshBuilder.CreateCylinder('baseLog', { diameter: 0.14, height: 0.85, radialSegments: 5 }, scene);
      base.material = mats.trunk; base.parent = root; base.position.y = 0.09;
      base.rotation.set(Math.PI / 2, 0, b * Math.PI / 2 + 0.4);
    }

    // ---- Flame: 3 nested cones (outer orange / inner yellow / white core) ----
    var flame = BABYLON.MeshBuilder.CreateCylinder('flame', { diameterTop: 0, diameterBottom: 0.55, height: 1.0, radialSegments: 7 }, scene);
    flame.material = flameMat(scene, 'flameMat', new BABYLON.Color3(1, 0.45, 0.08), new BABYLON.Color3(0.4, 0.1, 0), true);
    flame.parent = root; flame.position.y = 0.75;
    flames.push(flame);
    var inner = BABYLON.MeshBuilder.CreateCylinder('flameIn', { diameterTop: 0, diameterBottom: 0.34, height: 0.72, radialSegments: 7 }, scene);
    inner.material = flameMat(scene, 'flameInMat', new BABYLON.Color3(1, 0.78, 0.18), new BABYLON.Color3(0.5, 0.3, 0), false);
    inner.parent = root; inner.position.y = 0.66;
    var core = BABYLON.MeshBuilder.CreateCylinder('flameCore', { diameterTop: 0, diameterBottom: 0.17, height: 0.42, radialSegments: 6 }, scene);
    core.material = flameMat(scene, 'flameCoreMat', new BABYLON.Color3(1, 0.96, 0.78), new BABYLON.Color3(0.6, 0.55, 0.4), false);
    core.parent = root; core.position.y = 0.55;
    flameLayers.push({ inner: inner, core: core });

    // ---- Embers: 5 tiny emissive sparks per fire, rising + fading ----
    var emberMat = new BABYLON.StandardMaterial('emberMat', scene);
    emberMat.emissiveColor = new BABYLON.Color3(1, 0.55, 0.1); emberMat.diffuseColor = new BABYLON.Color3(0.2, 0.05, 0); emberMat.disableLighting = true;
    for (var e = 0; e < 5; e++) {
      var em = BABYLON.MeshBuilder.CreateBox('ember', { size: 0.045 }, scene);
      em.material = emberMat; em.parent = root;
      embers.push({ mesh: em, phase: hash(seed + e * 19 + 5), speed: 0.25 + hash(seed + e * 23) * 0.3, drift: (hash(seed + e * 29) - 0.5) * 0.5 });
    }

    // ---- Seating: log benches around the main plaza fire only ----
    // village.js calls build() with withLight=true ONLY for the plaza fire
    // at (4.5, 12). Benches sit on the east / north-east / south-east side,
    // away from the road corridor to the west and the spawn approach from
    // the south-west; each is a low step-up platform anyway (topY ≈
    // ground + 0.36 ≤ STEP 0.62), so it can never block a path.
    if (withLight) {
      [-1.05, -0.1, 0.9].forEach(function (sa, k) {
        var sx = x + Math.cos(sa) * 2.05, sz = z + Math.sin(sa) * 2.05;
        var sgy = GAME.heightAt(sx, sz);
        var seatRoot = new BABYLON.TransformNode('fireSeat', scene);
        seatRoot.position.set(sx, sgy, sz); seatRoot.rotation.y = -sa; // local +Z = tangent
        var seat = BABYLON.MeshBuilder.CreateCylinder('seatLog', { diameter: 0.36, height: 1.7, radialSegments: 7 }, scene);
        seat.material = mats.trunk; seat.parent = seatRoot; seat.position.y = 0.18; seat.rotation.x = Math.PI / 2;
        [-0.86, 0.86].forEach(function (zo) { // pale cut ends
          var cap = BABYLON.MeshBuilder.CreateCylinder('seatCap', { diameter: 0.33, height: 0.03, radialSegments: 7 }, scene);
          cap.material = mats.wood; cap.parent = seatRoot; cap.position.set(0, 0.18, zo); cap.rotation.x = Math.PI / 2;
        });
        // collider rot uses Collision's frame (mirror of the node's
        // Babylon rotation.y): rot = sa aligns its hd axis with the log.
        GAME.Collision.add({ shape: 'box', x: sx, z: sz, hw: 0.19, hd: 0.87, rot: sa, topY: sgy + 0.36, tag: tag || 'village' });
      });
    }

    var light = null;
    if (withLight) {
      light = new BABYLON.PointLight('fireLight', new BABYLON.Vector3(x, gy + 1.6, z), scene);
      light.diffuse = new BABYLON.Color3(1, 0.55, 0.22); light.intensity = 0.9; light.range = 17;
    }
    GAME.Collision.add({ shape: 'circle', x: x, z: z, r: 0.95, topY: null, tag: tag || 'village' });
    var f = { x: x, z: z, r: 3.4, light: light, flame: flame, baseY: gy };
    ctx.campfires.push(f);
    return f;
  }

  return {
    build: buildCampfire,
    /* Flame flicker + ember rise, per frame. */
    update: function (t) {
      flames.forEach(function (f, i) {
        var s = 0.9 + Math.sin(t * 11 + i * 2.1) * 0.13 + Math.sin(t * 23 + i) * 0.06;
        f.scaling.set(s, 0.9 + Math.sin(t * 13 + i * 1.7) * 0.18, s);
        var L = flameLayers[i];
        if (L) {
          var si = 0.92 + Math.sin(t * 15 + i * 3.4 + 1.3) * 0.11 + Math.sin(t * 29 + i) * 0.05;
          L.inner.scaling.set(si, 0.92 + Math.sin(t * 17 + i * 2.3 + 0.6) * 0.16, si);
          var sc = 0.94 + Math.sin(t * 19 + i * 4.1 + 2.2) * 0.08;
          L.core.scaling.set(sc, 0.94 + Math.sin(t * 21 + i * 1.9 + 1.1) * 0.12, sc);
        }
      });
      embers.forEach(function (em) {
        var cyc = (t * em.speed + em.phase) % 1;               // 0 at the logs, 1 at the top of the rise
        var m = em.mesh;
        m.position.set(Math.sin(cyc * 5 + em.phase * 9) * 0.12 + em.drift * cyc, 0.65 + cyc * 1.25, Math.cos(cyc * 4 + em.phase * 7) * 0.12);
        var k = 1 - cyc * 0.7;                                  // shrink as it rises/cools
        m.scaling.set(k, k, k);
        m.rotation.y = t * 2 + em.phase * 6;
      });
    }
  };
})();
