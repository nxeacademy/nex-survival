'use strict';
/* Zombie variant: BRUTE — huge, brown overalls · 1.6× scale · very slow ·
   high health/damage · its hits knock the player back, and its mass
   shrugs off axe knockback (design: assets/character-design-sheet.webp).

   This file only REGISTERS the variant's config + detail meshes onto
   GAME.ZombieVariantDefs. The shared builder / state machine lives in
   js/entities/zombie.js, which reads the registry — so this file must
   load BEFORE zombie.js. Config values are copied exactly from the
   original GAME.ZombieVariants.brute entry.

   Detail notes (all local units are pre-scale; the root applies 1.6×):
   the shared builder gives the Brute a 0.95×0.85×0.52 shirt torso
   (centre y 1.205, front z +0.26, top y 1.63), skin arms 0.20 wide at
   x ±0.48 (pivot near the shoulder, rotation.x −0.9), legs 0.26×0.78×0.30
   and a 0.44 head cube centred y 1.86 (front z +0.22). Every detail
   below is placed against those numbers. Meshes parented to a part use
   offsets from that part's centre, so fists/sleeves ride the arm swing,
   boots/cuffs ride the leg swing, and the brow/mouth ride the head sway. */
window.GAME = window.GAME || {};
GAME.ZombieVariantDefs = GAME.ZombieVariantDefs || {};

GAME.ZombieVariantDefs.brute = {
  label: 'Brute', scale: 1.6, radius: 0.72, mass: 4.0, hp: 10,
  speedDay: 1.9, speedNight: 2.2, sightDay: 20, sightNight: 28,
  damage: function (day) { return 18 + day * 1.0; }, attackCd: 1.6, attackRange: 2.4,
  shirt: [0.45, 0.34, 0.26], pants: [0.4, 0.3, 0.22], overalls: true, playerKnockback: 8.5,

  /* Extra meshes for this variant, called by the shared builder in
     zombie.js once the core body (legs/torso/arms/head) exists.
     kit = GAME.Entities.kit, e = the entity (e.root / e.parts are set),
     mats = shared zombie materials (skin/dark/glow + per-variant mats),
     helpers = { vm: this variant's materials, v: this variant's config }. */
  buildDetails: function (kit, e, mats, helpers) {
    var vm = helpers.vm;
    // Light metal for the overall buckles. The shared zombie materials
    // have no pale/metal tone, so cache one on this variant's material
    // set (built once in zombie.js initMats) — created a single time,
    // not per spawn.
    var buckle = vm.buckle || (vm.buckle = kit.M('zBuckle_brute', new BABYLON.Color3(0.74, 0.76, 0.8)));

    /* ---- overalls: big bib, straps to the shoulders, buckles, pocket */
    // bare skin chest above the bib (fills the torso-to-head gap; the
    // straps below leave a skin V between them, as in the design sheet)
    kit.box(e.root, mats.skin, 0.8, 0.3, 0.44, 0, 1.78, 0);
    // bib panel — much bigger than before: spans y 0.95–1.59 and x ±0.31
    // on the torso front (front face z 0.30, torso front is 0.26)
    kit.box(e.root, vm.pants, 0.62, 0.64, 0.05, 0, 1.27, 0.275);
    kit.box(e.root, vm.pants, 0.62, 0.52, 0.05, 0, 1.24, -0.275);       // matching back panel
    kit.box(e.root, vm.patch, 0.62, 0.06, 0.055, 0, 1.57, 0.275);      // bib top hem
    // waistband where the overalls meet the legs
    kit.box(e.root, vm.pants, 0.99, 0.14, 0.56, 0, 0.84, 0);
    // front straps: from the bib's top corners (x ±0.23) up the chest to
    // the shoulder line (chest top y 1.93), over the shoulder, and a
    // short run down the back — so the straps read from every angle
    kit.box(e.root, vm.pants, 0.14, 0.36, 0.05, -0.23, 1.76, 0.25);
    kit.box(e.root, vm.pants, 0.14, 0.36, 0.05, 0.23, 1.76, 0.25);
    kit.box(e.root, vm.pants, 0.14, 0.05, 0.5, -0.23, 1.95, -0.02);    // over the shoulder
    kit.box(e.root, vm.pants, 0.14, 0.05, 0.5, 0.23, 1.95, -0.02);
    kit.box(e.root, vm.pants, 0.14, 0.36, 0.05, -0.23, 1.76, -0.245);  // back straps
    kit.box(e.root, vm.pants, 0.14, 0.36, 0.05, 0.23, 1.76, -0.245);
    // light buckles where the front straps meet the bib, each with a
    // dark slot inset on its front face
    kit.box(e.root, buckle, 0.16, 0.12, 0.03, -0.23, 1.6, 0.315);
    kit.box(e.root, buckle, 0.16, 0.12, 0.03, 0.23, 1.6, 0.315);
    kit.box(e.root, mats.dark, 0.07, 0.05, 0.02, -0.23, 1.6, 0.325);
    kit.box(e.root, mats.dark, 0.07, 0.05, 0.02, 0.23, 1.6, 0.325);
    // front pocket on the bib, with a flap strip along its top edge
    kit.box(e.root, vm.patch, 0.3, 0.26, 0.03, 0, 1.24, 0.31);
    kit.box(e.root, vm.pants, 0.32, 0.07, 0.035, 0, 1.4, 0.31);

    /* ---- mass: trapezius shoulder pads, torn sleeves, huge arms --- */
    // trapezius pads sloping down from the neck to the shoulders
    // (shirt brown, like the design's shoulder caps); the inner ends
    // sink into the chest/head base, the outer ends reach x ±0.54
    var trapL = kit.box(e.root, vm.shirt, 0.52, 0.2, 0.48, -0.3, 1.7, 0);
    trapL.rotation.z = 0.4;
    var trapR = kit.box(e.root, vm.shirt, 0.52, 0.2, 0.48, 0.3, 1.7, 0);
    trapR.rotation.z = -0.4;
    // torn short sleeves (shirt) on the upper arms + a hem band where
    // the sleeve is ripped, then a fat skin forearm below — all parented
    // to the arms so they follow the swing pivots
    kit.box(e.parts.armL, vm.shirt, 0.27, 0.3, 0.29, 0, 0.22, 0);
    kit.box(e.parts.armR, vm.shirt, 0.27, 0.3, 0.29, 0, 0.22, 0);
    kit.box(e.parts.armL, vm.shirt, 0.28, 0.06, 0.3, 0, 0.05, 0);
    kit.box(e.parts.armR, vm.shirt, 0.28, 0.06, 0.3, 0, 0.05, 0);
    kit.box(e.parts.armL, mats.skin, 0.26, 0.34, 0.28, 0, -0.22, 0);   // forearms
    kit.box(e.parts.armR, mats.skin, 0.26, 0.34, 0.28, 0, -0.22, 0);
    // enormous fists at the arm ends (arm bottom is local y −0.39):
    // a main fist block, a knuckle block at its far end, and a thumb
    // block on the inner side of each hand
    kit.box(e.parts.armL, mats.skin, 0.36, 0.34, 0.38, 0, -0.52, 0.01);
    kit.box(e.parts.armR, mats.skin, 0.36, 0.34, 0.38, 0, -0.52, 0.01);
    kit.box(e.parts.armL, mats.skin, 0.34, 0.14, 0.36, 0, -0.7, 0.02);
    kit.box(e.parts.armR, mats.skin, 0.34, 0.14, 0.36, 0, -0.7, 0.02);
    kit.box(e.parts.armL, mats.skin, 0.1, 0.2, 0.12, 0.2, -0.5, 0.06);
    kit.box(e.parts.armR, mats.skin, 0.1, 0.2, 0.12, -0.2, -0.5, 0.06);

    /* ---- legs: torn cuffs, skin at the ankle/knee, heavy boots ---- */
    // (leg-local offsets are from the leg centre, root y 0.39 at rest)
    [-1, 1].forEach(function (s) {
      var leg = s < 0 ? e.parts.legL : e.parts.legR;
      kit.box(leg, vm.pants, 0.34, 0.16, 0.38, 0, 0.03, 0);            // torn cuff (root y 0.34–0.50)
      kit.box(leg, mats.skin, 0.28, 0.08, 0.32, 0, -0.09, 0);          // bare ankle below the tear
      kit.box(leg, vm.patch, 0.35, 0.2, 0.4, 0, -0.26, 0.05);          // heavy boot body
      kit.box(leg, vm.pants, 0.36, 0.07, 0.41, 0, -0.15, 0.05);        // boot top rim
      kit.box(leg, mats.dark, 0.36, 0.05, 0.5, 0, -0.365, 0.08);       // sole, toe forward
    });
    // torn knee hole showing skin on the right leg (design sheet)
    kit.box(e.parts.legR, mats.skin, 0.16, 0.16, 0.03, 0, 0.05, 0.155);
    // one jagged scrap hanging off the left cuff
    var scrap = kit.box(e.parts.legL, vm.pants, 0.11, 0.13, 0.03, 0.07, -0.06, 0.17);
    scrap.rotation.x = 0.3;

    /* ---- torn-clothes patches (repositioned: the bib now covers the
       torso front, so patches live on the bib, the back panel, the
       torso's right side and the left thigh) ------------------------- */
    kit.box(e.root, vm.patch, 0.16, 0.14, 0.02, -0.18, 1.05, 0.305);   // tear on the bib
    kit.box(e.parts.torso, vm.patch, 0.22, 0.2, 0.03, 0.04, 0.05, -0.31); // on the back panel
    kit.box(e.parts.torso, vm.patch, 0.03, 0.2, 0.22, 0.485, -0.05, 0);   // right side of torso
    kit.box(e.parts.legL, vm.patch, 0.16, 0.22, 0.03, 0, 0.2, 0.155);     // left thigh

    /* ---- face: heavy brow, eyes, grim mouth — parented to the head
       so they follow its sway (head centre is root y 1.86, front
       z +0.22; local offsets below are from the head centre) --------- */
    kit.box(e.parts.head, mats.skin, 0.36, 0.09, 0.07, 0, 0.1, 0.235); // brow ridge, protruding
    kit.box(e.parts.head, mats.dark, 0.09, 0.07, 0.03, -0.11, 0.04, 0.235); // eyes (root y 1.90)
    kit.box(e.parts.head, mats.dark, 0.09, 0.07, 0.03, 0.11, 0.04, 0.235);
    kit.box(e.parts.head, mats.dark, 0.2, 0.035, 0.03, 0, -0.1, 0.235); // grim mouth line
    var moL = kit.box(e.parts.head, mats.dark, 0.07, 0.03, 0.03, -0.12, -0.115, 0.235);
    moL.rotation.z = 0.5;                                              // downturned corners
    var moR = kit.box(e.parts.head, mats.dark, 0.07, 0.03, 0.03, 0.12, -0.115, 0.235);
    moR.rotation.z = -0.5;

    /* ---- Horror pass 2: cracked hide + knuckle claws ----
       The Brute's skin reads as cracked plates: dark, slightly
       offset plate scraps scattered over the forearms, shoulders
       and scalp, with pale bone claw cones jutting from the front
       of each enormous fist, and a row of bone back-spikes down the
       spine — a silhouette nothing else in the cast has. The shared
       horror layer already added its chest gash and red eyes. */
    // cracked plates on the fat forearms (arm-local, ride the swing)
    [e.parts.armL, e.parts.armR].forEach(function (arm, ai) {
      var p1 = kit.box(arm, vm.patch, 0.2, 0.16, 0.03, 0.05, -0.18, 0.14);
      p1.rotation.z = 0.3 + ai * 0.2;
      var p2 = kit.box(arm, vm.patch, 0.16, 0.13, 0.03, -0.06, -0.3, 0.135);
      p2.rotation.z = -0.25;
      // bone claws from the fist front (fists sit at arm-local y −0.52,
      // knuckles at −0.7; cones point forward past the knuckle block)
      [-0.09, 0, 0.09].forEach(function (fx, i) {
        var claw = kit.part(arm, { t: 'cyl', dt: 0.01, db: 0.055, h: 0.18, rs: 5 }, mats.bone, fx, -0.68, 0.22);
        claw.rotation.x = Math.PI / 2 - 0.25; // lying forward, tips ahead of the fist
        claw.rotation.z = (1 - i) * 0.12;
      });
    });
    // cracked scalp plate + a torn plate on the left trapezius
    var scalpP = kit.box(e.parts.head, vm.patch, 0.24, 0.04, 0.2, -0.05, 0.22, -0.03);
    scalpP.rotation.z = 0.18;
    kit.box(e.root, vm.patch, 0.3, 0.22, 0.03, -0.34, 1.62, 0.2);
    // bone back-spikes down the spine (root space, behind the torso)
    [[1.62, 0.16], [1.42, 0.2], [1.2, 0.16]].forEach(function (sp) {
      var spike = kit.part(e.root, { t: 'cyl', dt: 0.01, db: 0.09, h: sp[1], rs: 4 }, mats.bone, 0, sp[0], -0.3);
      spike.rotation.x = -0.5; // raked backward
    });
  }
};
