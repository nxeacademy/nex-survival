'use strict';
/* Village houses: floor (step-up platform + wooden footstep zone), LOG
   walls (canvas log texture — see houseMats), walls with a 1.6 m door gap,
   lintel, cross-framed windows with sills + shutters, an ajar door with
   strap hinges, a porch (mini-gable roof on two posts, stone steps),
   interior props (table/lantern/crate + a bed or bench), per-house yard
   dressing (wood pile / barrels / crate — all collided), and a true gable
   roof with thick slabs, fascia, ridge cap and a tapered stone chimney —
   every wall/floor solid via GAME.Collision. Split out of village.js;
   GAME.Village delegates here. House plots/rotations live in village.js;
   the per-house variation below keys off a build counter (plot order). */
window.GAME = window.GAME || {};

GAME.Houses = (function () {
  var houseCount = 0; // build order = village.js plot order (variation only)

  function solid(mesh) { mesh.checkCollisions = true; return mesh; }
  function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }
  function box(ctx, w, h, d, material, x, y, z, rotY, parent) {
    var m = shadowed(solid(BABYLON.MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, ctx.scene)));
    m.material = material; m.position.set(x, y, z); m.rotation.y = rotY || 0;
    if (parent) m.parent = parent;
    return m;
  }
  function cyl(ctx, dTop, dBot, h, material, x, y, z, parent) {
    var m = shadowed(solid(BABYLON.MeshBuilder.CreateCylinder('c', { diameterTop: dTop, diameterBottom: dBot, height: h, radialSegments: 10 }, ctx.scene)));
    m.material = material; m.position.set(x, y, z);
    if (parent) m.parent = parent;
    return m;
  }

  /* House-only materials (cached on ctx): a horizontal-LOG wall texture
     (canvas, like textures.js — the shared mats.wood is a 4-plank texture
     that reads as boards, not logs), warm window panes, a darker door
     leaf, the emissive interior lantern, dark iron, bed cloth/pillow. */
  function houseMats(ctx) {
    if (ctx.houseMats) return ctx.houseMats;
    var scene = ctx.scene;
    var logTex = GAME.makeCanvasTexture(scene, 'logTex', 256, function (c, s) {
      var rng = GAME.rng(909);
      c.fillStyle = '#86603a'; c.fillRect(0, 0, s, s);
      var rows = 8, rh = s / rows;
      for (var r = 0; r < rows; r++) {
        var y0 = r * rh, tone = 0.92 + rng() * 0.16;
        var grad = c.createLinearGradient(0, y0, 0, y0 + rh);
        grad.addColorStop(0, 'rgb(' + Math.round(154 * tone) + ',' + Math.round(110 * tone) + ',' + Math.round(66 * tone) + ')');
        grad.addColorStop(0.55, 'rgb(' + Math.round(128 * tone) + ',' + Math.round(90 * tone) + ',' + Math.round(52 * tone) + ')');
        grad.addColorStop(1, 'rgb(' + Math.round(96 * tone) + ',' + Math.round(66 * tone) + ',' + Math.round(38 * tone) + ')');
        c.fillStyle = grad; c.fillRect(0, y0, s, rh);
        c.strokeStyle = 'rgba(74,50,26,0.5)'; // grain
        for (var i = 0; i < 5; i++) {
          c.beginPath();
          var gy2 = y0 + 4 + rng() * (rh - 8);
          c.moveTo(0, gy2);
          for (var x = 0; x <= s; x += 32) c.lineTo(x, gy2 + Math.sin(x * 0.04 + r * 2 + i) * 1.6);
          c.stroke();
        }
        if (rng() > 0.45) { // knot
          c.fillStyle = 'rgba(58,38,18,0.85)';
          c.beginPath(); c.arc(rng() * s, y0 + rh / 2, 2.6, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = 'rgba(40,26,12,0.35)'; c.fillRect(rng() * s, y0 + 2, 2, rh - 4); // log-end joint
        c.fillStyle = 'rgba(28,18,8,0.9)'; c.fillRect(0, y0 + rh - 3, s, 3);   // dark seam between logs
        c.fillStyle = 'rgba(255,230,190,0.20)'; c.fillRect(0, y0, s, 2);      // top highlight of the round log
      }
    }, 1);
    var log = new BABYLON.StandardMaterial('logMat', scene);
    log.diffuseTexture = logTex;
    log.specularColor = new BABYLON.Color3(0.06, 0.06, 0.06);
    var pane = new BABYLON.StandardMaterial('winPane', scene);
    pane.diffuseColor = new BABYLON.Color3(0.45, 0.34, 0.16);
    pane.emissiveColor = new BABYLON.Color3(0.55, 0.33, 0.1); // warm interior glow
    pane.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);
    var door = new BABYLON.StandardMaterial('doorMat', scene);
    door.diffuseTexture = ctx.textures.wood;
    door.diffuseColor = new BABYLON.Color3(0.62, 0.48, 0.36);
    door.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
    var lantern = new BABYLON.StandardMaterial('lanternMat', scene);
    lantern.diffuseColor = new BABYLON.Color3(0.3, 0.18, 0.05);
    lantern.emissiveColor = new BABYLON.Color3(1.0, 0.58, 0.18);
    var iron = new BABYLON.StandardMaterial('ironMat', scene);
    iron.diffuseColor = new BABYLON.Color3(0.16, 0.15, 0.14);
    iron.specularColor = new BABYLON.Color3(0.25, 0.25, 0.25);
    var cloth = new BABYLON.StandardMaterial('clothMat', scene);
    cloth.diffuseColor = new BABYLON.Color3(0.48, 0.24, 0.19); // rust-red blanket/mattress
    cloth.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);
    var pillow = new BABYLON.StandardMaterial('pillowMat', scene);
    pillow.diffuseColor = new BABYLON.Color3(0.86, 0.81, 0.71);
    pillow.specularColor = new BABYLON.Color3(0.03, 0.03, 0.03);
    ctx.houseMats = { log: log, pane: pane, door: door, lantern: lantern, iron: iron, cloth: cloth, pillow: pillow };
    return ctx.houseMats;
  }

  function buildHouse(ctx, px, pz, rot) {
    var scene = ctx.scene, mats = ctx.mats;
    var idx = houseCount++;
    var gy = GAME.heightAt(px, pz);
    var root = new BABYLON.TransformNode('house', scene);
    root.position.set(px, gy, pz); root.rotation.y = rot;
    var W = 6.4, D = 5.2, H = 2.7, T = 0.28;
    // stone foundation (realism pass): a rough stone base wider than the
    // walls, half-buried, so the cabin sits ON a foundation instead of
    // floating on a wooden slab — plus four larger corner stones.
    localBox(W + 0.44, 0.55, D + 0.44, mats.stone, 0, 0.03, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      localBox(0.62, 0.62, 0.62, mats.stone, c[0] * (W / 2 + 0.08), 0.0, c[1] * (D / 2 + 0.08));
    });
    GAME.Collision.add({ shape: 'box', x: px, z: pz, hw: (W + 0.44) / 2, hd: (D + 0.44) / 2, rot: rot, topY: gy + 0.3, tag: 'village' });
    // floor — a step-up platform + wooden footstep zone
    var floor = box(ctx, W, 0.3, D, mats.wood, 0, 0.15, 0, 0, root);
    floor.receiveShadow = true;
    var cos = Math.cos(rot), sin = Math.sin(rot);
    GAME.Collision.add({ shape: 'box', x: px, z: pz, hw: W / 2, hd: D / 2, rot: rot, topY: gy + 0.3, tag: 'village' });
    ctx.floorZones.push({ x: px, z: pz, hw: W / 2, hd: D / 2, rot: rot });
    function localBox(w, h, d, material, lx, y, lz) { return box(ctx, w, h, d, material, lx, y, lz, 0, root); }
    function localCyl(dTop, dBot, h, material, lx, y, lz) { return cyl(ctx, dTop, dBot, h, material, lx, y, lz, root); }
    function localCollider(lx, lz, w, d) {
      GAME.Collision.add({ shape: 'box', x: px + lx * cos + lz * sin, z: pz - lx * sin + lz * cos, hw: w / 2, hd: d / 2, rot: rot, topY: null, tag: 'village' });
    }
    function localPlatform(lx, lz, w, d, topY) { // step-up support (porch step, interior crate, low props)
      GAME.Collision.add({ shape: 'box', x: px + lx * cos + lz * sin, z: pz - lx * sin + lz * cos, hw: w / 2, hd: d / 2, rot: rot, topY: topY, tag: 'village' });
    }
    var hm = houseMats(ctx);
    // walls: back, sides full; front split for a door gap (1.6 m) — LOG texture
    localBox(W, H, T, hm.log, 0, 0.3 + H / 2, -D / 2 + T / 2); localCollider(0, -D / 2 + T / 2, W, T);
    localBox(T, H, D, hm.log, -W / 2 + T / 2, 0.3 + H / 2, 0); localCollider(-W / 2 + T / 2, 0, T, D);
    localBox(T, H, D, hm.log, W / 2 - T / 2, 0.3 + H / 2, 0); localCollider(W / 2 - T / 2, 0, T, D);
    var segW = (W - 1.6) / 2;
    localBox(segW, H, T, hm.log, -(1.6 / 2 + segW / 2), 0.3 + H / 2, D / 2 - T / 2); localCollider(-(1.6 / 2 + segW / 2), D / 2 - T / 2, segW, T);
    localBox(segW, H, T, hm.log, (1.6 / 2 + segW / 2), 0.3 + H / 2, D / 2 - T / 2); localCollider((1.6 / 2 + segW / 2), D / 2 - T / 2, segW, T);
    localBox(1.6, 0.7, T, mats.wood, 0, 0.3 + H - 0.35, D / 2 - T / 2); // lintel above door (overhead, no collider)
    // corner posts — log-cabin corner joinery, proud of the wall faces, so
    // each gets its own small collider over the protrusion (walls unchanged)
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      localBox(0.3, H, 0.3, mats.trunk, c[0] * (W / 2 - 0.04), 0.3 + H / 2, c[1] * (D / 2 - 0.04));
      localCollider(c[0] * (W / 2 - 0.04), c[1] * (D / 2 - 0.04), 0.34, 0.34);
    });

    /* ---- Windows: dark-wood frame + warm pane + cross muntins + a sill
       box, proud of the wall face (visual only — the wall colliders
       already cover the wall). Some windows get a shutter pair. ---- */
    function shuttersZ(lx, lz, s) {
      localBox(0.4, 0.92, 0.05, mats.trunk, lx - 0.66, 1.75, lz + s * 0.09);
      var ajar = localBox(0.4, 0.92, 0.05, mats.trunk, lx + 0.66, 1.75, lz + s * 0.09);
      ajar.rotation.y = s * 0.22; // one shutter slightly ajar
    }
    function windowZ(lx, lz, front, shutters) { // window on a ±Z wall
      var s = front ? 1 : -1;
      localBox(1.06, 1.06, 0.1, mats.trunk, lx, 1.75, lz + s * 0.03);
      localBox(0.84, 0.84, 0.06, hm.pane, lx, 1.75, lz + s * 0.08);
      localBox(0.09, 0.84, 0.05, mats.trunk, lx, 1.75, lz + s * 0.11); // cross muntins
      localBox(0.84, 0.09, 0.05, mats.trunk, lx, 1.75, lz + s * 0.11);
      localBox(1.22, 0.09, 0.2, mats.trunk, lx, 1.17, lz + s * 0.07);  // sill
      if (shutters) shuttersZ(lx, lz, s);
    }
    function windowX(lx, lz, front) { // window on a ±X wall
      var s = front ? 1 : -1;
      localBox(0.1, 1.06, 1.06, mats.trunk, lx + s * 0.03, 1.75, lz);
      localBox(0.06, 0.84, 0.84, hm.pane, lx + s * 0.08, 1.75, lz);
      localBox(0.05, 0.84, 0.09, mats.trunk, lx + s * 0.11, 1.75, lz); // cross muntins
      localBox(0.05, 0.09, 0.84, mats.trunk, lx + s * 0.11, 1.75, lz);
      localBox(0.2, 0.09, 1.22, mats.trunk, lx + s * 0.07, 1.17, lz);  // sill
    }
    windowZ(-1.7, -D / 2, false, idx % 2 === 0); windowZ(1.7, -D / 2, false, false); // back wall ×2
    windowZ(2.0, D / 2, true, true);                                                // front wall, beside the door — shutters
    windowX(-W / 2, 0, false); windowX(W / 2, 0, true);                             // both side walls

    /* ---- Door: frame trim at the gap edges (gap stays the full 1.6 m),
       and a door leaf hinged at the left jamb, swung inward flat against
       the interior front wall. The leaf is visual only — NO collider —
       so the doorway stays fully walkable (COLLISION_QA §2.5). ---- */
    localBox(0.14, 2.1, 0.4, mats.trunk, -0.87, 0.3 + 1.05, D / 2 - T / 2);
    localBox(0.14, 2.1, 0.4, mats.trunk, 0.87, 0.3 + 1.05, D / 2 - T / 2);
    var hinge = new BABYLON.TransformNode('doorHinge', scene);
    hinge.parent = root; hinge.position.set(-0.78, 0.3, D / 2 - T - 0.06);
    hinge.rotation.y = 2.9; // ≈166° open, leaf resting inside against the wall
    box(ctx, 1.5, 2.0, 0.07, hm.door, 0.75, 1.0, 0, 0, hinge);
    box(ctx, 0.52, 0.07, 0.03, hm.iron, 0.3, 0.42, 0.055, 0, hinge);  // strap hinges
    box(ctx, 0.52, 0.07, 0.03, hm.iron, 0.3, 1.58, 0.055, 0, hinge);
    box(ctx, 0.16, 0.05, 0.05, hm.iron, 1.3, 1.0, 0.06, 0, hinge);    // handle plate
    box(ctx, 0.08, 0.08, 0.08, hm.iron, 1.38, 1.0, 0.09, 0, hinge);   // handle knob dot
    // porch step in front of the door (0.15 m — step-up platform)
    localBox(2.4, 0.15, 1.0, mats.stone, 0, 0.075, D / 2 + 0.5);
    localPlatform(0, D / 2 + 0.5, 2.4, 1.0, gy + 0.15);
    // doorstep stone — a second, lower flat stone below the porch step
    localBox(2.0, 0.08, 0.55, mats.stone, 0, 0.04, D / 2 + 1.28);
    localPlatform(0, D / 2 + 1.28, 2.0, 0.55, gy + 0.08);

    /* ---- Porch: mini-gable roof over the door on two posts. Posts sit at
       x=±1.15 — outside the 1.6 m door walk path — and get colliders so
       walking around the porch sides can't clip them. The porch roof is
       overhead (ridge 2.78, eaves 2.32 — clear headroom) and tucks under
       the main roof eave without poking through it: no collider. ---- */
    var postZ = D / 2 + 0.95;
    [-1.15, 1.15].forEach(function (px2) {
      localBox(0.18, 2.42, 0.18, mats.trunk, px2, 1.11, postZ);
      localCollider(px2, postZ, 0.22, 0.22);
    });
    localBox(2.62, 0.14, 0.16, mats.trunk, 0, 2.3, postZ); // beam across the post tops
    var pBase = 2.32, pRise = 0.46, pHalf = 1.45, pZc = D / 2 + 0.5, pDepth = 1.6;
    var pSlope = Math.sqrt(pHalf * pHalf + pRise * pRise), pAng = Math.atan2(pRise, pHalf);
    var pl = box(ctx, pSlope, 0.1, pDepth, mats.roof, -pHalf / 2, pBase + pRise / 2, pZc, 0, root); pl.rotation.z = pAng;
    var pr = box(ctx, pSlope, 0.1, pDepth, mats.roof, pHalf / 2, pBase + pRise / 2, pZc, 0, root); pr.rotation.z = -pAng;
    box(ctx, 0.16, 0.13, pDepth + 0.1, mats.trunk, 0, pBase + pRise + 0.02, pZc, 0, root); // porch ridge beam
    buildPorchGable(ctx, root, pBase, pBase + pRise, pZc + pDepth / 2 - 0.09, mats.wood);

    /* ---- Interior props (visible through the doorway): a table with a
       glowing lantern, a small crate in the corner, and — alternating by
       house — a bed (even plots) or a bench (odd plots). ---- */
    localBox(1.5, 0.08, 0.95, mats.wood, 1.7, 1.06, -1.1);            // table top
    localBox(0.09, 0.72, 0.8, mats.trunk, 1.05, 0.66, -1.1);         // table legs (slabs)
    localBox(0.09, 0.72, 0.8, mats.trunk, 2.35, 0.66, -1.1);
    localCollider(1.7, -1.1, 1.5, 0.95);                             // table is solid
    localBox(0.16, 0.24, 0.16, hm.lantern, 1.5, 1.22, -1.1);         // lantern (emissive glow)
    localBox(0.55, 0.55, 0.55, mats.wood, -1.9, 0.3 + 0.275, -1.4);  // interior crate
    localPlatform(-1.9, -1.4, 0.55, 0.55, gy + 0.85);                // step-up top (0.55 above floor)
    if (idx % 2 === 0) { // bed along the right wall, headboard to the back
      localBox(1.0, 0.22, 2.0, mats.trunk, 2.5, 0.41, 1.05);                 // frame
      localBox(1.0, 0.62, 0.09, mats.trunk, 2.5, 0.61, 0.1);                 // headboard
      localBox(0.92, 0.16, 1.92, hm.cloth, 2.5, 0.6, 1.05);                  // mattress
      localBox(0.94, 0.07, 1.05, hm.cloth, 2.5, 0.66, 1.5);                  // blanket (foot half)
      localBox(0.58, 0.12, 0.38, hm.pillow, 2.5, 0.72, 0.42);                // pillow
      localCollider(2.5, 1.05, 1.0, 2.0);                                    // bed is solid
    } else { // bench along the back wall
      localBox(0.12, 0.42, 0.4, mats.trunk, -1.55, 0.51, -2.02);
      localBox(0.12, 0.42, 0.4, mats.trunk, -0.25, 0.51, -2.02);
      localBox(1.7, 0.1, 0.45, mats.wood, -0.9, 0.77, -2.02);                // seat
      localCollider(-0.9, -2.02, 1.7, 0.45);                                 // bench is solid
    }

    /* ---- Yard dressing beside the house (varies by plot; every solid
       prop collided — tall props block, the low crate is a step-up top).
       Kept clear of the door path, porch posts and porch steps. ---- */
    function woodPile(side) { // stacked log cylinders against a side wall, ends facing ±Z
      var bx = side * (W / 2 + 0.52);
      var rows = [[-0.3, 0.15], [0, 0.15], [0.3, 0.15], [-0.15, 0.41], [0.15, 0.41], [0, 0.67]];
      rows.forEach(function (r) {
        var log = localCyl(0.3, 0.3, 1.7, mats.trunk, bx + side * r[0], r[1], -0.9);
        log.rotation.x = Math.PI / 2; // axis along Z
      });
      localPlatform(bx, -0.9, 1.05, 1.7, gy + 0.82); // top > step height from ground: blocks; landable from a jump
    }
    function barrel(lx, lz) {
      localCyl(0.5, 0.5, 0.85, mats.wood, lx, 0.425, lz);
      localCyl(0.57, 0.57, 0.06, hm.iron, lx, 0.22, lz); // iron bands
      localCyl(0.57, 0.57, 0.06, hm.iron, lx, 0.64, lz);
      localCollider(lx, lz, 0.58, 0.58);                 // barrel is solid
    }
    function yardCrate(lx, lz) {
      localBox(0.55, 0.55, 0.55, mats.wood, lx, 0.275, lz);
      localPlatform(lx, lz, 0.55, 0.55, gy + 0.55);      // low crate: step-up top
    }
    if (idx % 3 === 0) { woodPile(-1); barrel(2.45, D / 2 + 0.5); }
    else if (idx % 3 === 1) { woodPile(1); yardCrate(-2.45, D / 2 + 0.5); }
    else { barrel(-2.45, D / 2 + 0.5); barrel(-2.45, D / 2 + 1.25); woodPile(1); }
    if (idx % 2 === 1) yardCrate(W / 2 + 0.45, 1.3); // extra crate by the right wall on odd plots

    /* ---- Roof: a proper gable. Ridge runs along X at ridgeY; each slab's
       inner edge sits ON the ridge and its outer edge lands at eaveY with
       a 0.55 m overhang past the wall. Overhead — no ground collider. ---- */
    var wallTop = 0.3 + H;                    // 3.0
    var ridgeY = wallTop + 1.5;               // 4.5
    var run = D / 2 + 0.55;                   // 3.15 horizontal reach per slab
    var eaveY = wallTop - 0.25;               // 2.75 at the outer edge
    var drop = ridgeY - eaveY;                // 1.75
    var slopeLen = Math.sqrt(run * run + drop * drop);
    var ang = Math.atan2(drop, run);
    var slabY = (ridgeY + eaveY) / 2, slabZ = run / 2;
    var r1 = box(ctx, W + 1.0, 0.26, slopeLen, mats.roof, 0, slabY, -slabZ, 0, root); r1.rotation.x = -ang; // thicker slabs
    var r2 = box(ctx, W + 1.0, 0.26, slopeLen, mats.roof, 0, slabY, slabZ, 0, root); r2.rotation.x = ang;
    // fascia boards along both eaves (dark edge under the slab lip)
    var f1 = box(ctx, W + 1.04, 0.34, 0.08, mats.trunk, 0, eaveY - 0.04, -run, 0, root); f1.rotation.x = -ang;
    var f2 = box(ctx, W + 1.04, 0.34, 0.08, mats.trunk, 0, eaveY - 0.04, run, 0, root); f2.rotation.x = ang;
    // exposed rafter tails (realism pass): a row of beam ends poking out
    // under each eave along the full width — the roof reads as built on
    // timber beams, not a floating slab. Overhead/visual only.
    for (var rx = -W / 2 + 0.3; rx <= W / 2 - 0.2; rx += 0.82) {
      var rt1 = box(ctx, 0.13, 0.15, 0.62, mats.trunk, rx, eaveY + 0.1, -run + 0.12, 0, root); rt1.rotation.x = -ang;
      var rt2 = box(ctx, 0.13, 0.15, 0.62, mats.trunk, rx, eaveY + 0.1, run - 0.12, 0, root); rt2.rotation.x = ang;
    }
    // barge trim on the gable ends, following both slopes
    [-1, 1].forEach(function (sx) {
      var b1 = box(ctx, 0.09, 0.24, slopeLen, mats.trunk, sx * (W / 2 + 0.48), slabY, -slabZ, 0, root); b1.rotation.x = -ang;
      var b2 = box(ctx, 0.09, 0.24, slopeLen, mats.trunk, sx * (W / 2 + 0.48), slabY, slabZ, 0, root); b2.rotation.x = ang;
    });
    box(ctx, W + 1.3, 0.18, 0.26, mats.trunk, 0, ridgeY + 0.02, 0, 0, root);       // ridge beam (ends protrude)
    box(ctx, W + 1.34, 0.09, 0.46, mats.roof, 0, ridgeY + 0.15, 0, 0, root);       // ridge cap slab
    // gable-end prisms closing the triangle between wall top and ridge (±X ends)
    [-W / 2, W / 2].forEach(function (xEnd) { buildGable(ctx, root, xEnd, wallTop, ridgeY, D); });
    // chimney: tapered stone stack (0.58 → 0.50 → 0.44) + cap stone + dark flue
    box(ctx, 0.58, 0.55, 0.58, mats.stone, W / 4, 4.02, -0.8, 0, root);
    box(ctx, 0.5, 0.5, 0.5, mats.stone, W / 4, 4.52, -0.8, 0, root);
    box(ctx, 0.44, 0.34, 0.44, mats.stone, W / 4, 4.9, -0.8, 0, root);
    box(ctx, 0.68, 0.12, 0.68, mats.stone, W / 4, 5.1, -0.8, 0, root);  // cap stone
    box(ctx, 0.26, 0.09, 0.26, hm.iron, W / 4, 5.18, -0.8, 0, root);   // flue opening
    return root;
  }

  /* Triangular prism (custom VertexData) filling a gable end: base spans
     the house depth at wallTop, apex at ridgeY, 0.24 m thick along X. */
  function buildGable(ctx, root, xEnd, wallTop, ridgeY, D) {
    var t = 0.24, x0 = xEnd - t / 2, x1 = xEnd + t / 2, zb = -D / 2, zf = D / 2;
    var pos = [
      x0, wallTop, zb,  x0, wallTop, zf,  x0, ridgeY, 0,
      x1, wallTop, zb,  x1, wallTop, zf,  x1, ridgeY, 0
    ];
    var idx = [0, 1, 2, 3, 5, 4, 0, 5, 3, 0, 2, 5, 1, 4, 5, 1, 5, 2];
    var uvs = [0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1];
    var vd = new BABYLON.VertexData();
    vd.positions = pos; vd.indices = idx; vd.uvs = uvs;
    var normals = [];
    BABYLON.VertexData.ComputeNormals(pos, idx, normals);
    vd.normals = normals;
    var m = new BABYLON.Mesh('gable', ctx.scene);
    vd.applyToMesh(m);
    m.parent = root; // vertices are in house-local space
    m.material = houseMats(ctx).log;
    m.castShadow = true; m.receiveShadow = true; m.checkCollisions = true;
    return m;
  }

  /* Small triangular prism closing the porch mini-gable at its front
     plane: base spans the porch width at baseY, apex at apexY, 0.18 m
     thick along Z, centred on zc. House-local vertices, like buildGable. */
  function buildPorchGable(ctx, root, baseY, apexY, zc, material) {
    var t = 0.18, z0 = zc - t / 2, z1 = zc + t / 2, xl = -1.45, xr = 1.45;
    var pos = [
      xl, baseY, z0,  xr, baseY, z0,  0, apexY, z0,
      xl, baseY, z1,  xr, baseY, z1,  0, apexY, z1
    ];
    var idx = [0, 2, 1, 3, 4, 5, 0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5];
    var uvs = [0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1];
    var vd = new BABYLON.VertexData();
    vd.positions = pos; vd.indices = idx; vd.uvs = uvs;
    var normals = [];
    BABYLON.VertexData.ComputeNormals(pos, idx, normals);
    vd.normals = normals;
    var m = new BABYLON.Mesh('porchGable', ctx.scene);
    vd.applyToMesh(m);
    m.parent = root;
    m.material = material;
    m.castShadow = true; m.receiveShadow = true; m.checkCollisions = true;
    return m;
  }

  return {
    build: buildHouse
  };
})();
