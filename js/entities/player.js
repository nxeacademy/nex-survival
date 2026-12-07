'use strict';
/* The player — THIRD-PERSON (design: assets/character-design-sheet.webp).
   A visible low-poly hero (green hooded jacket, brown backpack, blue
   jeans, boots, axe in the right hand) built from boxes on pivots, with
   limb-swing walk/run animation, a jump pose and an axe-swing animation.
   The camera orbits behind/above the hero (mouse yaw/pitch) and pulls in
   when terrain or a solid collider would block it, so it never clips
   through hills, walls or trees.
   Movement physics are unchanged: the hero moves through GAME.Collision
   — the same resolver as every NPC — with gravity and step-up. */
window.GAME = window.GAME || {};

GAME.Player = (function () {
  var EYE = 1.62;          // legacy eye height (boot camera seed)
  var CAM_DIST = 5.4;      // camera follow distance
  var CAM_TARGET_H = 1.75; // camera aim height above the feet
  var hero = null, parts = {};
  var heroModel = null, heroModelSwinging = false; // ASSET PASS: imported GLB handle

  var player = {
    x: 2, z: 22, feetY: 0, vy: 0, grounded: true, radius: 0.42,
    hp: 100, stamina: 100, hunger: 100,
    inv: { wood: 0, stone: 0, berries: 0, rawMeat: 0, cookedMeat: 0 },
    kills: 0, gathered: 0, swingT: 0, eatCd: 0, stepAcc: 0, bobT: 0, hurtT: 0,
    kbX: 0, kbZ: 0,             // knockback velocity (Brute hits)
    facing: Math.PI             // hero model facing (radians, atan2 style)
  };
  player.feetY = GAME.heightAt(player.x, player.z);

  function buildHero(scene, textures) {
    function M(name, color) {
      var m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = color;
      m.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
      return m;
    }
    var jacket = M('heroJacket', new BABYLON.Color3(0.35, 0.46, 0.27));
    var hoodM = M('heroHood', new BABYLON.Color3(0.3, 0.4, 0.23));
    var jeans = M('heroJeans', new BABYLON.Color3(0.24, 0.37, 0.55));
    var bootM = M('heroBoots', new BABYLON.Color3(0.42, 0.29, 0.18));
    var packM = M('heroPack', new BABYLON.Color3(0.5, 0.36, 0.23));
    var packDark = M('heroPackD', new BABYLON.Color3(0.4, 0.28, 0.17));
    var skin = M('heroSkin', new BABYLON.Color3(0.85, 0.62, 0.45));
    var dark = M('heroDark', new BABYLON.Color3(0.12, 0.09, 0.07));
    var jacketDark = M('heroJacketD', new BABYLON.Color3(0.27, 0.36, 0.21));
    var hairM = M('heroHair', new BABYLON.Color3(0.25, 0.18, 0.12));
    var soleM = M('heroSole', new BABYLON.Color3(0.16, 0.11, 0.07));
    var buckleM = M('heroBuckle', new BABYLON.Color3(0.75, 0.62, 0.38));

    hero = new BABYLON.TransformNode('hero', scene);
    function bx(w, h, d, material, x, y, z, parent) {
      var m = BABYLON.MeshBuilder.CreateBox('heroPart', { width: w, height: h, depth: d }, scene);
      m.material = material; m.position.set(x, y, z); m.parent = parent || hero;
      m.castShadow = true; m.checkCollisions = true;
      return m;
    }
    function sph(r, material, x, y, z, parent) { // rounded part (head/hands/shoulders…)
      var m = BABYLON.MeshBuilder.CreateSphere('heroPart', { diameter: r * 2, segments: 12 }, scene);
      m.material = material; m.position.set(x, y, z); m.parent = parent || hero;
      m.castShadow = true;
      return m;
    }
    function limb(material, x, y, segH) { // pivot node at the shoulder joint:
      // TWO tapered cylinder segments (upper arm + forearm) with a sphere
      // elbow between them — no longer a single box slab (realism pass).
      var pivot = new BABYLON.TransformNode('limb', scene);
      pivot.parent = hero; pivot.position.set(x, y, 0);
      cx(0.19, 0.23, 0.34, 8, material, 0, -0.17, 0, pivot);   // upper arm
      sph(0.105, material, 0, -0.35, 0, pivot);                // elbow joint
      cx(0.15, 0.18, 0.30, 8, material, 0, -0.5, 0, pivot);    // forearm
      return pivot;
    }
    function cx(dt, db, h, rs, material, x, y, z, parent) { // cylinder part (rounded shapes)
      var m = BABYLON.MeshBuilder.CreateCylinder('heroPart', { diameterTop: dt, diameterBottom: db, height: h, radialSegments: rs }, scene);
      m.material = material; m.position.set(x, y, z); m.parent = parent || hero;
      m.castShadow = true;
      return m;
    }
    // legs: tapered jeans — wider thigh, narrower shin, a cuff band
    // above each boot (design sheet: slightly tapered jeans with cuffs)
    function buildLeg(x) {
      var pivot = new BABYLON.TransformNode('limb', scene);
      pivot.parent = hero; pivot.position.set(x, 0.88, 0);
      cx(0.26, 0.31, 0.4, 8, jeans, 0, -0.2, 0, pivot);    // thigh (tapered cylinder)
      sph(0.13, jeans, 0, -0.41, 0, pivot);                // knee joint
      cx(0.19, 0.24, 0.32, 8, jeans, 0, -0.57, 0, pivot);  // shin (tapered cylinder)
      bx(0.25, 0.08, 0.26, jeans, 0, -0.71, 0, pivot);     // cuff band
      // boot: shin shaft + foot + darker sole + lace lines (pass 2:
      // three laces, a raised heel block and a toe cap on the sole)
      bx(0.25, 0.2, 0.27, bootM, 0, -0.76, -0.01, pivot);
      bx(0.25, 0.09, 0.42, bootM, 0, -0.835, 0.06, pivot);
      bx(0.27, 0.045, 0.45, soleM, 0, -0.855, 0.06, pivot);
      bx(0.2, 0.05, 0.16, soleM, 0, -0.87, -0.12, pivot);   // heel block
      bx(0.26, 0.05, 0.1, soleM, 0, -0.845, 0.24, pivot);   // toe cap
      bx(0.13, 0.025, 0.02, dark, 0, -0.68, 0.135, pivot);
      bx(0.13, 0.025, 0.02, dark, 0, -0.74, 0.135, pivot);
      bx(0.13, 0.025, 0.02, dark, 0, -0.8, 0.135, pivot);
      return pivot;
    }
    var legL = buildLeg(-0.16);
    var legR = buildLeg(0.16);
    // pass 2 leg gear (parented to the leg pivots so it swings with
    // the stride): dark knee pads over the knee spheres and cargo
    // pockets with flap strips on the outer thighs
    [legL, legR].forEach(function (leg, i) {
      var out = i === 0 ? -1 : 1;
      bx(0.21, 0.17, 0.07, dark, 0, -0.41, 0.11, leg);            // knee pad
      bx(0.06, 0.2, 0.22, jeans, out * 0.15, -0.2, 0, leg);       // cargo pocket
      bx(0.065, 0.06, 0.23, jacketDark, out * 0.15, -0.12, 0, leg); // pocket flap
    });
    // torso (green jacket): ONE tapered cylinder (broad shoulders →
    // narrow waist), squashed in Z to an elliptical cross-section, plus
    // a rounded shoulder cap — no stacked box slabs (realism pass)
    var torso = cx(0.62, 0.5, 0.86, 10, jacket, 0, 1.3, 0); torso.scaling.z = 0.7;
    var shoulders = sph(0.33, jacket, 0, 1.7, 0); shoulders.scaling.set(1.25, 0.52, 0.78);
    var hem = cx(0.52, 0.56, 0.1, 10, jacketDark, 0, 0.91, 0); hem.scaling.z = 0.7; // jacket hem band
    bx(0.1, 0.4, 0.03, packDark, 0, 1.46, 0.21);         // jacket placket / zip line
    // pass 2 layering: a cream shirt panel shows above the half-open
    // zip (the jacket is worn OVER a shirt now, not a bare shell),
    // and a leather belt with a brass buckle closes the waist over
    // the jacket hem
    var shirtM = M('heroShirt', new BABYLON.Color3(0.8, 0.76, 0.66));
    bx(0.15, 0.2, 0.02, shirtM, 0, 1.56, 0.225);         // shirt V above the zip
    var belt = cx(0.53, 0.57, 0.09, 10, soleM, 0, 0.99, 0); belt.scaling.z = 0.7; // belt
    bx(0.11, 0.07, 0.03, buckleM, 0, 0.99, 0.2);         // belt buckle
    // backpack: rounded body (cylinder, squashed in Z), rounded flap on
    // top, two pockets, shoulder straps over the chest
    var pack = cx(0.44, 0.52, 0.62, 8, packM, 0, 1.28, -0.33); pack.scaling.z = 0.55;
    var flap = BABYLON.MeshBuilder.CreateSphere('heroPart', { diameter: 0.5, segments: 8 }, scene);
    flap.material = packDark; flap.position.set(0, 1.58, -0.33); flap.parent = hero;
    flap.scaling.set(1.05, 0.42, 0.58); flap.castShadow = true;
    bx(0.17, 0.05, 0.06, packDark, 0, 1.68, -0.33);      // top grab handle
    bx(0.36, 0.27, 0.07, packM, 0, 1.09, -0.5);          // front pocket
    bx(0.38, 0.07, 0.08, packDark, 0, 1.24, -0.5);       // front pocket flap strip
    bx(0.07, 0.22, 0.24, packDark, -0.28, 1.14, -0.33); // side pocket L
    bx(0.07, 0.22, 0.24, packDark, 0.28, 1.14, -0.33);  // side pocket R
    bx(0.07, 0.52, 0.02, packDark, -0.13, 1.27, -0.53); // back buckle straps
    bx(0.07, 0.52, 0.02, packDark, 0.13, 1.27, -0.53);
    bx(0.1, 0.08, 0.03, buckleM, -0.13, 1.3, -0.54);     // light buckles
    bx(0.1, 0.08, 0.03, buckleM, 0.13, 1.3, -0.54);
    bx(0.09, 0.5, 0.03, packDark, -0.2, 1.42, 0.21);      // straps (front)
    bx(0.09, 0.5, 0.03, packDark, 0.2, 1.42, 0.21);
    var strapL = bx(0.09, 0.03, 0.34, packDark, -0.2, 1.68, 0.04); // straps over the shoulders
    strapL.rotation.x = 0.18;
    var strapR = bx(0.09, 0.03, 0.34, packDark, 0.2, 1.68, 0.04);
    strapR.rotation.x = 0.18;
    // pass 2 pack gear: a rolled bedroll strapped across the top of
    // the pack (muted red blanket roll with two dark strap bands), a
    // metal canteen hanging on the pack's right side, and a small
    // lantern with a warm emissive core hanging off the left side —
    // it reads as a carried light source at dusk/night
    var rollM = M('heroBedroll', new BABYLON.Color3(0.55, 0.3, 0.26));
    var roll = cx(0.17, 0.17, 0.52, 8, rollM, 0, 1.76, -0.33);
    roll.rotation.z = Math.PI / 2; // cylinder lying across the pack top
    bx(0.05, 0.2, 0.2, packDark, -0.14, 1.76, -0.33);     // bedroll straps
    bx(0.05, 0.2, 0.2, packDark, 0.14, 1.76, -0.33);
    var canteenM = M('heroCanteen', new BABYLON.Color3(0.45, 0.5, 0.48));
    var canteen = cx(0.13, 0.15, 0.24, 8, canteenM, 0.33, 1.02, -0.33);
    bx(0.06, 0.05, 0.06, dark, 0.33, 1.17, -0.33);       // canteen cap
    bx(0.03, 0.14, 0.03, packDark, 0.31, 1.24, -0.33);    // canteen hang strap
    var lanternFrame = M('heroLantern', new BABYLON.Color3(0.2, 0.18, 0.16));
    var lanternCore = new BABYLON.StandardMaterial('heroLanternCore', scene);
    lanternCore.diffuseColor = new BABYLON.Color3(0.9, 0.7, 0.35);
    lanternCore.emissiveColor = new BABYLON.Color3(1.0, 0.62, 0.2);
    bx(0.03, 0.12, 0.03, packDark, -0.31, 1.22, -0.3);   // lantern hang strap
    bx(0.11, 0.03, 0.11, lanternFrame, -0.31, 1.17, -0.3); // lantern top cap
    bx(0.08, 0.11, 0.08, lanternCore, -0.31, 1.1, -0.3);   // glowing lantern body
    bx(0.11, 0.03, 0.11, lanternFrame, -0.31, 1.03, -0.3); // lantern base
    // arms (jacket sleeves, skin hands)
    var armL = limb(jacket, -0.44, 1.62, 0.62);
    var armR = limb(jacket, 0.44, 1.62, 0.62);
    var cuffL = cx(0.2, 0.22, 0.09, 8, jacketDark, 0, -0.62, 0, armL); // sleeve cuffs
    var cuffR = cx(0.2, 0.22, 0.09, 8, jacketDark, 0, -0.62, 0, armR);
    sph(0.095, skin, 0, -0.72, 0, armL);                 // rounded hands
    sph(0.095, skin, 0, -0.72, 0, armR);
    // pass 2 sleeves: ROLLED sleeves — a fat jacket-dark roll band at
    // each elbow with a bare skin forearm band below it (the forearm
    // cylinder underneath is jacket-coloured, so the skin band is
    // what sells the roll), plus a worn elbow patch on the roll
    [armL, armR].forEach(function (arm) {
      cx(0.21, 0.24, 0.11, 8, jacketDark, 0, -0.37, 0, arm); // rolled sleeve band
      cx(0.16, 0.18, 0.13, 8, skin, 0, -0.47, 0, arm);       // bare forearm below the roll
      bx(0.05, 0.1, 0.14, jacketDark, 0, -0.35, -0.09, arm); // elbow patch (back of the elbow)
    });
    // head: skin face VISIBLE from the front (the design sheet shows a
    // face; the old single hood box swallowed the whole head)
    var head = sph(0.235, skin, 0, 1.92, 0);              // head / face — a rounded
    head.scaling.set(0.92, 1.06, 0.98);                   // sphere now, not a cube
    sph(0.03, dark, -0.085, 1.96, 0.2);                   // eyes (small spheres)
    sph(0.03, dark, 0.085, 1.96, 0.2);
    bx(0.11, 0.03, 0.02, dark, -0.09, 2.03, 0.2);         // brows
    bx(0.11, 0.03, 0.02, dark, 0.09, 2.03, 0.2);
    sph(0.038, skin, 0, 1.9, 0.225);                      // nose
    bx(0.09, 0.018, 0.015, dark, 0, 1.81, 0.21);          // mouth line
    sph(0.045, skin, -0.215, 1.92, 0);                    // ears
    sph(0.045, skin, 0.215, 1.92, 0);
    bx(0.34, 0.07, 0.03, hairM, 0, 2.09, 0.19);          // hair fringe under the hood edge
    // pass 2 face detail: a swept hair fringe with two side tufts
    // dropping in front of the ears, and a soft jaw shadow under the
    // mouth so the face has structure instead of a flat front
    var sweep = bx(0.3, 0.06, 0.03, hairM, -0.03, 2.13, 0.18); // hair sweep across the forehead
    sweep.rotation.z = 0.12;
    bx(0.06, 0.14, 0.03, hairM, -0.19, 2.0, 0.16);       // side tufts
    bx(0.06, 0.14, 0.03, hairM, 0.19, 2.0, 0.16);
    var jawShade = M('heroJawShade', new BABYLON.Color3(0.72, 0.52, 0.38));
    bx(0.14, 0.05, 0.015, jawShade, 0, 1.76, 0.2);       // jaw shadow under the mouth
    var hoodDome = sph(0.3, hoodM, 0, 1.99, -0.1);        // rounded hood dome behind
    hoodDome.scaling.set(1.02, 1.02, 1.0);                // the face (face protrudes)
    // hood as an OPEN-FRONT shell: top + back + two side panels, so the
    // face stays visible from the front in third person. Panels are
    // angled to drape like the design sheet: sides flare out toward the
    // shoulders, the back panel leans out, and a wide cape panel spreads
    // the hood over the shoulders.
    bx(0.5, 0.08, 0.12, hoodM, 0, 2.13, 0.2);           // hood front brim edge (dome above)
    var hoodBack = bx(0.58, 0.52, 0.15, hoodM, 0, 1.9, -0.26); // hood back
    hoodBack.rotation.x = -0.1;
    var hoodL = bx(0.14, 0.48, 0.52, hoodM, -0.27, 1.92, -0.03); // hood side L
    hoodL.rotation.z = 0.13; hoodL.rotation.x = 0.05;
    var hoodR = bx(0.14, 0.48, 0.52, hoodM, 0.27, 1.92, -0.03);  // hood side R
    hoodR.rotation.z = -0.13; hoodR.rotation.x = 0.05;
    bx(0.54, 0.14, 0.3, hoodM, 0, 1.72, -0.22);          // hood drape at the neck
    var cape = bx(0.7, 0.1, 0.62, hoodM, 0, 1.66, -0.08); // shoulder cape drape
    cape.rotation.x = 0.12;
    // axe in the right hand (wood handle + steel head, hangs at rest)
    var axe = new BABYLON.TransformNode('heroAxe', scene);
    axe.parent = armR; axe.position.set(0, -0.72, 0.06); axe.rotation.x = 0.25;
    var handle = BABYLON.MeshBuilder.CreateCylinder('handle', { diameter: 0.05, height: 0.62, radialSegments: 6 }, scene);
    var hm = new BABYLON.StandardMaterial('axeWood', scene); hm.diffuseTexture = textures.wood;
    handle.material = hm; handle.parent = axe; handle.position.y = -0.18; handle.castShadow = true;
    var knob = BABYLON.MeshBuilder.CreateCylinder('axeKnob', { diameter: 0.08, height: 0.07, radialSegments: 6 }, scene);
    knob.material = hm; knob.parent = axe; knob.position.y = 0.16; knob.castShadow = true;
    // wedge-profile head: poll block at the handle, blade flaring out
    // to a thin, lighter cutting edge
    var sm = new BABYLON.StandardMaterial('axeSteel', scene); sm.diffuseColor = new BABYLON.Color3(0.62, 0.64, 0.68); sm.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);
    var poll = BABYLON.MeshBuilder.CreateBox('axeHead', { width: 0.055, height: 0.15, depth: 0.13 }, scene);
    poll.material = sm; poll.parent = axe; poll.position.set(0, -0.42, 0.03); poll.castShadow = true;
    var blade = BABYLON.MeshBuilder.CreateBox('axeBlade', { width: 0.05, height: 0.19, depth: 0.15 }, scene);
    blade.material = sm; blade.parent = axe; blade.position.set(0, -0.42, 0.16); blade.castShadow = true;
    var edge = BABYLON.MeshBuilder.CreateBox('axeEdge', { width: 0.052, height: 0.21, depth: 0.035 }, scene);
    var em = new BABYLON.StandardMaterial('axeEdgeM', scene); em.diffuseColor = new BABYLON.Color3(0.82, 0.84, 0.88); em.specularColor = new BABYLON.Color3(0.7, 0.7, 0.7);
    edge.material = em; edge.parent = axe; edge.position.set(0, -0.42, 0.25); edge.castShadow = true;
    parts = { legL: legL, legR: legR, armL: armL, armR: armR, torso: torso, shoulders: shoulders, axe: axe };
    hero.position.set(player.x, player.feetY, player.z);
    hero.rotation.y = player.facing;
    /* ASSET PASS: swap in the real CC0 hero model (KayKit
       Rogue_Hooded, assets/models/hero.glb) as soon as it loads; the
       procedural body above stays visible only if the load fails. */
    var procMeshes = hero.getChildMeshes(false);
    if (GAME.ModelLoader && GAME.ModelLoader.attachHero) {
      GAME.ModelLoader.attachHero(scene, hero, function (handle) {
        procMeshes.forEach(function (m) { m.isVisible = false; });
        heroModel = handle;
      });
    }
  }

  function tryJump() {
    if (player.grounded) { player.vy = 7.6; player.grounded = false; }
  }

  function angleLerp(a, b, t) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * Math.min(1, t);
  }

  /* Third-person camera: orbit behind the hero; pull in along the view
     ray until the spot is clear of terrain and solid colliders. */
  function updateCamera(bob) {
    var camera = GAME.S.camera;
    var f = GAME.Input.forwardVec();
    var tx = player.x, ty = player.feetY + CAM_TARGET_H + bob, tz = player.z;
    var dist = CAM_DIST;
    for (var s = 0.8; s <= CAM_DIST; s += 0.4) {
      var px = tx - f.x * s, py = ty - f.y * s, pz = tz - f.z * s;
      var blocked = py < GAME.heightAt(px, pz) + 0.4 ||
        GAME.Collision.overlapsSolid(px, pz, 0.35, py - 0.9);
      if (blocked) break;
      dist = s;
    }
    var cx = tx - f.x * dist, cy = ty - f.y * dist, cz = tz - f.z * dist;
    var floorY = GAME.heightAt(cx, cz) + 0.35;
    if (cy < floorY) cy = floorY;
    camera.position.set(cx, cy, cz);
    camera.setTarget(new BABYLON.Vector3(tx, ty, tz));
  }

  function animateHero(dt, moving, speedFrac) {
    if (!hero) return;
    var t = GAME.S.elapsed;
    player.swingT = Math.max(0, player.swingT - dt);
    /* ASSET PASS: drive the imported model's own animation clips
       from the same state the procedural limbs used. */
    if (heroModel) {
      if (player.swingT > 0) {
        if (!heroModelSwinging) { heroModelSwinging = true; heroModel.playOnce('attack'); }
      } else heroModelSwinging = false;
      if (!player.grounded) heroModel.setState('jump', 1);
      else if (player.swingT <= 0) {
        heroModel.setState(moving ? (speedFrac > 0.75 ? 'run' : 'walk') : 'idle',
          moving ? 0.8 + speedFrac * 0.5 : 1);
      }
    }
    var s = Math.sin(player.bobT);
    var amp = moving && player.grounded ? (0.35 + speedFrac * 0.45) : 0;
    if (!player.grounded) { // jump pose: legs tucked, arms slightly out
      parts.legL.rotation.x = -0.55; parts.legR.rotation.x = 0.35;
      parts.armL.rotation.z = 0.35; parts.armR.rotation.z = -0.35;
      parts.armL.rotation.x = -0.3; if (player.swingT <= 0) parts.armR.rotation.x = -0.3;
    } else {
      parts.legL.rotation.x = s * amp;
      parts.legR.rotation.x = -s * amp;
      parts.armL.rotation.x = -s * amp * 0.8;
      parts.armL.rotation.z = 0.06 + Math.sin(t * 1.8) * 0.02; // idle sway
      parts.armR.rotation.z = -0.06;
      if (player.swingT <= 0) parts.armR.rotation.x = s * amp * 0.8;
    }
    if (player.swingT > 0) { // axe chop: raise and slam the right arm
      var sw = Math.sin((0.38 - player.swingT) / 0.38 * Math.PI);
      parts.armR.rotation.x = -0.4 - sw * 1.9;
      parts.armR.rotation.z = -0.15 * sw;
    }
    // pass 2 idle life (only while standing, never overriding the
    // walk cycle or a chop): slow breathing in the shoulders, a
    // gentle sway on the axe arm, and the axe's rest angle drifting
    // a touch — the hero no longer stands like a statue
    if (moving && parts.torso) { parts.torso.scaling.y = 1; if (parts.shoulders) parts.shoulders.position.y = 1.7; }
    if (!moving && player.grounded && parts.shoulders) {
      parts.shoulders.position.y = 1.7 + Math.sin(t * 1.6) * 0.01;
      parts.torso.scaling.y = 1 + Math.sin(t * 1.6) * 0.012;
      if (player.swingT <= 0) {
        parts.armR.rotation.z = -0.06 + Math.sin(t * 1.1 + 0.7) * 0.025;
        if (parts.axe) parts.axe.rotation.x = 0.25 + Math.sin(t * 1.1) * 0.04;
      }
    }
    hero.position.set(player.x, player.feetY + (moving && player.grounded ? Math.abs(Math.cos(player.bobT)) * 0.05 : 0), player.z);
    hero.rotation.y = player.facing;
  }

  function update(dt) {
    var keys = GAME.Input.keys;
    var yaw = GAME.Input.yaw;
    // knockback slide (e.g. Brute slam), decaying fast
    if (player.kbX !== 0 || player.kbZ !== 0) {
      var kbPos = { x: player.x, z: player.z };
      GAME.Collision.move(kbPos, player.radius, player.feetY, player.kbX * dt, player.kbZ * dt);
      player.x = kbPos.x; player.z = kbPos.z;
      var decay = Math.exp(-7 * dt);
      player.kbX *= decay; player.kbZ *= decay;
      if (Math.abs(player.kbX) < 0.05) player.kbX = 0;
      if (Math.abs(player.kbZ) < 0.05) player.kbZ = 0;
    }
    var running = (keys['ShiftLeft'] || keys['ShiftRight']) && player.stamina > 1;
    var speed = running ? 7.0 : 4.3;
    if (running && (keys['KeyW'] || keys['KeyA'] || keys['KeyS'] || keys['KeyD'])) {
      player.stamina = Math.max(0, player.stamina - 17 * dt);
      if (player.stamina === 0 && Math.random() < dt * 0.8) GAME.Audio.play('pant');
    } else {
      player.stamina = Math.min(100, player.stamina + 13 * dt);
    }
    var f = GAME.Input.forwardVec();
    var rx = Math.cos(yaw), rz = -Math.sin(yaw); // right vector on the ground plane
    var mx = 0, mz = 0;
    if (keys['KeyW']) { mx += f.x; mz += f.z; }
    if (keys['KeyS']) { mx -= f.x; mz -= f.z; }
    if (keys['KeyD']) { mx += rx; mz += rz; }
    if (keys['KeyA']) { mx -= rx; mz -= rz; }
    var len = Math.sqrt(mx * mx + mz * mz);
    var moving = len > 0.01;
    var dirX = 0, dirZ = 0;
    if (moving) { dirX = mx / len; dirZ = mz / len; mx = dirX * speed * dt; mz = dirZ * speed * dt; }
    var pos = { x: player.x, z: player.z };
    var support = GAME.Collision.move(pos, player.radius, player.feetY, mx, mz);
    player.x = pos.x; player.z = pos.z;
    // vertical: gravity, landing, step-up
    player.vy -= 22 * dt;
    player.feetY += player.vy * dt;
    support = GAME.Collision.supportHeight(player.x, player.z, player.feetY);
    if (player.feetY <= support) {
      if (!player.grounded && player.vy < -6) GAME.Audio.play('footstep_' + GAME.World.surfaceAt(player.x, player.z), { vol: 0.8 });
      player.feetY = support; player.vy = 0; player.grounded = true;
    } else player.grounded = false;
    // facing: movement direction, or the camera aim while attacking
    if (player.swingT > 0.3) player.facing = angleLerp(player.facing, Math.atan2(f.x, f.z), dt * 18);
    else if (moving) player.facing = angleLerp(player.facing, Math.atan2(dirX, dirZ), dt * 12);
    // head bob (hero) + footsteps
    if (moving && player.grounded) {
      player.bobT += dt * (running ? 11 : 8);
      player.stepAcc += speed * dt;
      var stride = running ? 3.4 : 2.6;
      if (player.stepAcc > stride) {
        player.stepAcc = 0;
        var surf = GAME.World.surfaceAt(player.x, player.z);
        GAME.Audio.play('footstep_' + surf, { vol: running ? 1 : 0.75 });
      }
    }
    var bob = moving && player.grounded ? Math.sin(player.bobT) * 0.03 : 0;
    animateHero(dt, moving, running ? 1 : 0.45);
    updateCamera(bob);
    player.eatCd = Math.max(0, player.eatCd - dt);
    player.hurtT = Math.max(0, player.hurtT - dt);
    // interact hint
    var hint = '';
    var fire = GAME.World.nearestCampfire(player.x, player.z, 3.6);
    if (fire && player.inv.rawMeat > 0) hint = '[E] Cook Raw Meat 🍳';
    else {
      var near = GAME.Harvest.nearestTarget(2.8, 0.1);
      if (near && near.kind === 'gather' && near.obj.kind === 'bush') hint = '[E] Pick Berries 🫐';
      else if (fire) hint = 'Campfire — hunt deer for meat to cook';
    }
    GAME.HUD.setHint(hint);
  }

  return {
    data: player,
    EYE: EYE,
    buildHero: buildHero,
    tryJump: tryJump,
    update: update,
    /* Fresh run: stats, inventory and spawn point back to defaults. */
    reset: function () {
      player.hp = 100; player.stamina = 100; player.hunger = 100;
      player.inv = { wood: 0, stone: 0, berries: 0, rawMeat: 0, cookedMeat: 0 };
      player.kills = 0; player.gathered = 0;
      player.x = 2; player.z = 22; player.vy = 0;
      player.kbX = 0; player.kbZ = 0; player.facing = Math.PI;
      player.feetY = GAME.heightAt(player.x, player.z);
      if (hero) { hero.position.set(player.x, player.feetY, player.z); hero.rotation.y = player.facing; }
    }
  };
})();
