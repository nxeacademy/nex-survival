'use strict';
/* Vegetation facade: GAME.Vegetation keeps the exact public API that
   chunks.js and village.js call — tree / rock / bush / tufts / zoneDensity —
   and delegates the actual builders to the focused modules split out of
   this file (all real meshes + colliders, all gatherable; grass tufts and
   pebbles instanced and intentionally non-solid per COLLISION_QA §2.11):
     pines.js   GAME.Pines.tree    — pine trees
     leafy.js   GAME.Leafy.tree    — leafy trees · GAME.Leafy.bush — berry bushes
     rocks.js   GAME.Rocks.rock    — rocks
     scatter.js GAME.Scatter.tufts — grass tufts + pebble scatter
   LOAD ORDER: pines.js, leafy.js, rocks.js and scatter.js must load BEFORE
   this file (their GAME.* objects are captured below at facade creation).
   Every builder registers its gatherable in GAME.World.ctx.gatherables. */
window.GAME = window.GAME || {};

GAME.Vegetation = (function () {
  /* Tree entry point, signature unchanged: (ctx, x, z, rng, tag[, forcePine]).
     The pine/leafy roll happens here, first, so the rng consumption order —
     and therefore every placement, scale and collider — is identical to the
     pre-split single-file builder. */
  function makeTree(ctx, x, z, rng, tag, forcePine) {
    var pine = forcePine != null ? forcePine : rng() < 0.55;
    return pine ? GAME.Pines.tree(ctx, x, z, rng, tag) : GAME.Leafy.tree(ctx, x, z, rng, tag);
  }

  /* Placement density by zone: clearings stay open, woods stay dense. */
  function zoneDensity(x, z) {
    var v = GAME.dist2d(x, z, GAME.VILLAGE.x, GAME.VILLAGE.z);
    if (v < GAME.VILLAGE.r + 14) return 0.12;                    // spawn clearing / village
    var riverD = Math.abs(x - GAME.riverX(z));
    if (riverD < 16) return 0.45;                                // river banks, sparser
    var h = GAME.heightAt(x, z);
    if (h > 17) return 0.25;                                     // high slopes / mountains
    return 1.0;                                                  // forest belt
  }

  return {
    tree: makeTree,
    rock: GAME.Rocks.rock,
    bush: GAME.Leafy.bush,
    tufts: GAME.Scatter.tufts,
    zoneDensity: zoneDensity
  };
})();
