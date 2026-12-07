'use strict';
/* Zombie variant: SHAMBLER — grey torn clothes · slow · arms forward ·
   3 axe hits. The baseline zombie (design: assets/character-design-sheet.webp).

   This file only REGISTERS the variant's config + detail meshes onto
   GAME.ZombieVariantDefs. The shared builder / state machine lives in
   js/entities/zombie.js, which reads the registry — so this file must
   load BEFORE zombie.js. Config values are copied exactly from the
   original GAME.ZombieVariants.shambler entry; do not tune them here
   without updating the design notes. */
window.GAME = window.GAME || {};
GAME.ZombieVariantDefs = GAME.ZombieVariantDefs || {};

GAME.ZombieVariantDefs.shambler = {
  label: 'Shambler', scale: 1.0, radius: 0.45, mass: 1.0, hp: 3,
  speedDay: 3.0, speedNight: 3.45, sightDay: 23, sightNight: 32,
  damage: function (day) { return 8 + day * 0.7; }, attackCd: 1.15, attackRange: 1.9,
  // colour refinement only (physics/behaviour untouched): the sheet's
  // shirt/trousers are a neutral, slightly warm grey — the old values
  // leaned blue. Skin stays the shared zombie skin from zombie.js.
  shirt: [0.46, 0.45, 0.43], pants: [0.33, 0.33, 0.32], armsForward: true,

  /* Extra meshes for this variant, called by the shared builder in
     zombie.js once the core body (legs/torso/arms/head) exists.
     kit = GAME.Entities.kit, e = the entity (e.root / e.parts are set),
     mats = shared zombie materials (skin/dark/glow + per-variant mats),
     helpers = { vm: this variant's materials, v: this variant's config }.

     Builder geometry this detail pass is laid out against (zombie.js):
     torso 0.72w × 0.85h × 0.40d, so in torso-local space the front face
     is z +0.20, the sides x ±0.36, the hem y −0.425; legs 0.26 × 0.78 ×
     0.30 (front z +0.15, bottom y −0.39 in leg-local space); head a
     0.44 cube (face z +0.22, bottom y −0.23 in head-local space) whose
     bottom sits exactly on the torso top — there is NO neck gap, so the
     jaw detail below stays inside the head's own silhouette. */
  buildDetails: function (kit, e, mats, helpers) {
    var vm = helpers.vm;
    var tFront = (helpers.v.overalls ? 0.52 : 0.4) / 2; // torso front face (local z)

    /* ---- torn shirt: original patch set (kept) ---- */
    kit.box(e.parts.torso, vm.patch, 0.2, 0.24, 0.03, -0.16, 0.12, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.15, 0.18, 0.03, 0.19, -0.16, tFront + 0.005);
    kit.box(e.parts.torso, vm.patch, 0.22, 0.2, 0.03, 0.04, 0.02, -tFront - 0.005);

    /* ---- torn shirt: extra ragged scraps at varied angles ----
       kit.box returns the mesh, so each scrap can be tilted in place;
       angled, overlapping scraps read as torn cloth instead of decals. */
    var scrap;
    scrap = kit.box(e.parts.torso, vm.patch, 0.16, 0.2, 0.03, 0.24, 0.22, tFront + 0.005);
    scrap.rotation.z = 0.35; // upper-right chest scrap, slipped sideways
    scrap = kit.box(e.parts.torso, vm.patch, 0.18, 0.15, 0.03, -0.22, -0.3, tFront + 0.005);
    scrap.rotation.z = -0.28; // lower-left belly scrap
    scrap = kit.box(e.parts.torso, vm.patch, 0.17, 0.19, 0.03, -0.12, -0.18, -tFront - 0.005);
    scrap.rotation.z = 0.22; // second back scrap (original back patch above it)
    // side scrap on the right flank, thin in x so it hugs the side face
    scrap = kit.box(e.parts.torso, vm.patch, 0.03, 0.22, 0.2, 0.365, -0.04, 0.02);
    scrap.rotation.x = 0.12;

    /* ---- holes in the shirt showing skin (the sheet's shirt is
       holed over the ribs/belly; placed clear of the patch boxes) ---- */
    kit.box(e.parts.torso, mats.skin, 0.13, 0.14, 0.02, 0.02, -0.31, tFront + 0.002);
    kit.box(e.parts.torso, mats.skin, 0.1, 0.12, 0.02, -0.26, -0.14, tFront + 0.002);

    /* ---- hanging shirt-tail + hem shreds ----
       The sheet's shirt ends in shreds below the waist. The tail flap
       is shirt-coloured, overlaps the torso hem and tilts outward; two
       thinner patch-shade shreds flank it, plus one at the back. */
    var tail = kit.box(e.parts.torso, vm.shirt, 0.27, 0.24, 0.03, -0.07, -0.52, 0.17);
    tail.rotation.x = 0.18; // bottom edge kicks away from the body
    tail.rotation.z = 0.06;
    var shred = kit.box(e.parts.torso, vm.patch, 0.09, 0.19, 0.025, 0.19, -0.5, 0.185);
    shred.rotation.z = 0.2;
    shred = kit.box(e.parts.torso, vm.patch, 0.08, 0.15, 0.025, -0.29, -0.49, 0.185);
    shred.rotation.z = -0.16;
    var tailBack = kit.box(e.parts.torso, vm.shirt, 0.22, 0.2, 0.03, 0.13, -0.5, -0.17);
    tailBack.rotation.x = -0.15;

    /* ---- one bare shoulder + torn sleeve remnant on the other ----
       Sheet: the left shoulder is bare skin where the shirt tore away;
       the right arm keeps a ragged sleeve cuff. The skin cap sits over
       the torso's top-left corner; the cuff rides the right arm near
       its shoulder pivot so it swings/reaches with the arm. */
    kit.box(e.parts.torso, mats.skin, 0.25, 0.13, 0.38, -0.24, 0.4, 0);
    kit.box(e.parts.armR, vm.shirt, 0.27, 0.22, 0.29, 0, 0.3, 0);

    /* ---- hands: slightly oversized skin hands at the arm ends
       (same trick as the Brute's fists, shambler-sized) so the
       forward-stretched arms end in hands, not flat stumps. ---- */
    kit.box(e.parts.armL, mats.skin, 0.24, 0.19, 0.25, 0, -0.47, 0);
    kit.box(e.parts.armR, mats.skin, 0.24, 0.19, 0.25, 0, -0.47, 0);

    /* ---- torn trousers ----
       Original left-leg patch kept; right leg gets its own angled
       patch, and both legs get skin holes — knee on the right, shin
       on the left — where the sheet's trousers are ripped open.
       (Leg-local: front face z +0.15, knee ≈ y −0.02, shin ≈ y −0.27;
       holes are offset from the patches so the faces never overlap.) */
    kit.box(e.parts.legL, vm.patch, 0.16, 0.22, 0.03, 0, -0.08, 0.155);
    var legPatch = kit.box(e.parts.legR, vm.patch, 0.15, 0.2, 0.03, 0.02, 0.14, 0.155);
    legPatch.rotation.z = 0.18;
    kit.box(e.parts.legR, mats.skin, 0.14, 0.16, 0.02, -0.02, -0.06, 0.152); // right knee hole
    kit.box(e.parts.legL, mats.skin, 0.12, 0.15, 0.02, 0.03, -0.29, 0.152);  // left shin hole

    /* ---- bare feet ----
       The shared builder gives the Shambler full-length trouser legs
       and no feet at all; the sheet is barefoot. Skin foot boxes are
       parented to each leg (so they swing with the walk cycle) at the
       leg's bottom end, toes overhanging the leg front. */
    kit.box(e.parts.legL, mats.skin, 0.24, 0.11, 0.44, 0, -0.35, 0.07);
    kit.box(e.parts.legR, mats.skin, 0.24, 0.11, 0.44, 0, -0.35, 0.07);

    /* ---- face (parented to the head so it follows the head tilt in
       animateZombie; head-local face plane is z +0.22) ----
       Sunken sockets: dark boxes LARGER than the old eye dots but set
       almost flush with the face (front face only +0.004 proud), so
       they read as shadowed hollows rather than stickers. */
    kit.box(e.parts.head, mats.dark, 0.15, 0.12, 0.02, -0.11, 0.05, 0.214);
    kit.box(e.parts.head, mats.dark, 0.15, 0.12, 0.02, 0.11, 0.05, 0.214);
    /* Slack jaw: a dark open-mouth box low on the face, dropped
       slightly to the zombie's left, over a skin chin block that juts
       forward at the head's bottom-front edge — the jaw hangs open
       without leaving the head silhouette (no neck gap to hang into). */
    kit.box(e.parts.head, mats.dark, 0.18, 0.09, 0.02, 0.03, -0.1, 0.214);
    kit.box(e.parts.head, mats.skin, 0.22, 0.09, 0.08, 0.03, -0.185, 0.23);
    /* Ears: small skin blocks on the head sides (bald head on the
       sheet shows them; also breaks up the plain cube silhouette). */
    kit.box(e.parts.head, mats.skin, 0.05, 0.12, 0.1, -0.235, 0.0, 0);
    kit.box(e.parts.head, mats.skin, 0.05, 0.12, 0.1, 0.235, 0.0, 0);

    /* ---- Horror pass 2: the Shambler stops looking tame ----
       Bone claw tips on both oversized hands (the hands above end at
       arm-local y ≈ −0.57; three tapered bone cones per hand reach
       past them, fanned and curled forward), exposed rib arcs where
       the shirt holes already show skin, a dark-red scalp wound, and
       a lopsided build: the right arm is scaled longer than the left
       so the reach is uneven, matching the dragging right leg the
       shared animator now gives this variant. All visual only. */
    [e.parts.armL, e.parts.armR].forEach(function (arm) {
      [-0.07, 0, 0.07].forEach(function (fx, i) {
        var claw = kit.part(arm, { t: 'cyl', dt: 0.008, db: 0.045, h: 0.17, rs: 5 }, mats.bone, fx, -0.64, 0.03);
        claw.rotation.z = (1 - i) * 0.18;
        claw.rotation.x = -0.25;
      });
    });
    e.parts.armR.scaling.y = 1.3; // uneven reach: right arm longer than the left (shared horror scale was 1.18)
    // exposed ribs: three pale arcs across the left chest, root space
    // (chest front ≈ z 0.19 at these heights), angled like rib bones
    [[1.42, 0.16], [1.33, 0.19], [1.24, 0.16]].forEach(function (rib) {
      var r = kit.box(e.root, mats.bone, 0.2, 0.028, 0.02, -0.13, rib[0], 0.195);
      r.rotation.z = rib[1];
    });
    // scalp wound: a dark-red gash across the top of the head
    var scalp = kit.box(e.parts.head, mats.wound, 0.2, 0.03, 0.1, 0.04, 0.21, -0.02);
    scalp.rotation.z = 0.3;
  }
};
