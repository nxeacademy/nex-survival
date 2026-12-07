'use strict';
/* Water: two large translucent sheets at GAME.WATER_LEVEL that follow the
   player (position snapped to a 32 m grid, so their textures appear stable),
   with slowly scrolling sparkle textures. Rivers and the lake are terrain
   carves below this level (see world/terrain.js); the sandy riverbed shows
   through in the shallows, matching the bright blue river in the menu art.

   Layer 1 (base): the fine sparkle texture (repeat 24 over 700 m, ~29 m
   tiles) — surface glints, drifting a touch faster.
   Layer 2 (detail): the same canvas texture on a second sheet just above
   the base, but at a much larger scale (repeat 5 over 640 m = 128 m tiles)
   and low alpha — big soft mottling that reads as depth under the sparkle.
   It scrolls slower than the base (parallax) and in the same direction.
   Because 128 m tiles are not a multiple of the 32 m snap step, its texture
   offset is compensated by the snapped mesh position (u increases with +x
   and v with +z on a Babylon ground), which keeps the detail world-locked
   instead of jumping at snap boundaries. Total overdraw stays at two
   transparent sheets.

   NO collider on either sheet (COLLISION_QA.md §2.10): water is enterable,
   the player wades on the riverbed terrain. */
window.GAME = window.GAME || {};

GAME.Water = (function () {
  var mesh = null;       // base sparkle sheet
  var detailMesh = null; // large-scale depth sheet
  var detailTex = null;  // detail layer's own copy of the water texture
  var DETAIL_TILE = 128; // world metres per detail-texture tile (640 m / 5)

  return {
    init: function (ctx) {
      // --- Layer 1: base sparkle sheet (as before, retuned) ---
      mesh = BABYLON.MeshBuilder.CreateGround('water', { width: 700, height: 700, subdivisions: 1 }, ctx.scene);
      var wm = new BABYLON.StandardMaterial('waterMat', ctx.scene);
      wm.diffuseTexture = ctx.textures.water;
      wm.diffuseColor = new BABYLON.Color3(0.62, 0.79, 1.0); // bright river blue, cf. menu art
      wm.alpha = 0.76; // detail layer adds ~0.04 effective opacity on top
      // Sparkle: stronger, tighter sun glints off the sparkle strokes.
      wm.specularColor = new BABYLON.Color3(0.95, 1.0, 1.05);
      wm.specularPower = 96;
      // Fresnel-ish tint (no emissive): water seen at a grazing angle
      // (distance) shifts pale sky-blue, water seen from above stays a
      // deeper blue so the bed reads through. Harmless if unsupported.
      if (BABYLON.FresnelParameters) {
        var fr = new BABYLON.FresnelParameters();
        fr.bias = 0.05; fr.power = 1.2;
        fr.leftColor = new BABYLON.Color3(0.82, 0.9, 1.0);   // viewed from above
        fr.rightColor = new BABYLON.Color3(1.05, 1.08, 1.1); // grazing / distant
        wm.diffuseFresnelParameters = fr;
      }
      mesh.material = wm;
      mesh.position.y = GAME.WATER_LEVEL;
      mesh.checkCollisions = false; // §2.10: water surface is visual only
      // NO renderingGroupId on the water sheets: in this Babylon build a
      // transparent mesh in group 1/2 draws OVER the group-0 opaque scene
      // without proper depth rejection (verified in-browser 2026-12-07 —
      // the whole village looked flooded). Both sheets stay in group 0;
      // Babylon sorts transparent objects back-to-front, and the detail
      // sheet sits 0.02 m above the base, so layering still reads.

      // --- Layer 2: large-scale detail sheet (depth / parallax) ---
      // Second texture instance over the SAME canvas (same pattern as
      // GAME.makeCanvasTexture in textures.js) so it can scroll and scale
      // independently of the base layer's texture.
      var srcCanvas = null;
      if (ctx.textures.water && ctx.textures.water.getContext) {
        srcCanvas = ctx.textures.water.getContext().canvas;
      }
      if (srcCanvas) {
        detailTex = new BABYLON.DynamicTexture('waterDetailTex', srcCanvas, ctx.scene, true);
        detailTex.wrapU = detailTex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
        detailTex.uScale = detailTex.vScale = 5; // 128 m tiles: large soft detail
        detailTex.update();

        detailMesh = BABYLON.MeshBuilder.CreateGround('waterDetail', { width: 640, height: 640, subdivisions: 1 }, ctx.scene);
        var dm = new BABYLON.StandardMaterial('waterDetailMat', ctx.scene);
        dm.diffuseTexture = detailTex;
        dm.diffuseColor = new BABYLON.Color3(0.85, 0.92, 1.0); // paler sheen, not a second blue coat
        dm.alpha = 0.2;
        dm.specularColor = new BABYLON.Color3(0.5, 0.58, 0.68); // softer than the base glints
        dm.specularPower = 48;
        detailMesh.material = dm;
        detailMesh.position.y = GAME.WATER_LEVEL + 0.02; // above base: no z-fighting
        detailMesh.checkCollisions = false; // §2.10: no water collider, ever
        detailMesh.isPickable = false;      // interact rays pass through to the bed
      }
    },
    update: function (ctx, t, playerPos) {
      if (mesh && playerPos) {
        var sx = Math.round(playerPos.x / 32) * 32;
        var sz = Math.round(playerPos.z / 32) * 32;
        mesh.position.x = sx;
        mesh.position.z = sz;
        // Gentle downstream drift, biased along +u so the sparkle strokes
        // stream more than they slide sideways: ~0.18 m/s in u, ~0.07 m/s
        // in v at the base layer's ~29 m tile size. Calm, not frantic.
        if (ctx.textures.water) { ctx.textures.water.uOffset = t * 0.006; ctx.textures.water.vOffset = t * 0.0025; }
        if (detailMesh) {
          detailMesh.position.x = sx;
          detailMesh.position.z = sz;
          if (detailTex) {
            // Slower scroll than the base (parallax depth), plus the snap
            // compensation (+mesh/tile) that world-locks the 128 m tiles.
            detailTex.uOffset = t * 0.0009 + sx / DETAIL_TILE;
            detailTex.vOffset = t * 0.0006 + sz / DETAIL_TILE;
          }
        }
      }
    }
  };
})();
