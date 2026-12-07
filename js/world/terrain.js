'use strict';
/* Terrain: world geography constants, the analytic height function, and
   the chunk ground-mesh builder.
   GAME.heightAt is the single source of truth for ground height — chunks,
   the player and every entity sample exactly the same function, so ground
   height agrees everywhere, including at chunk borders. */
window.GAME = window.GAME || {};

/* ---- World geography constants ---- */
GAME.WATER_LEVEL = 1.15;
GAME.VILLAGE = { x: 0, z: 0, r: 46 };          // flattened, houses live here
GAME.LAKE = { x: 105, z: -70, r: 34 };
GAME.riverX = function (z) { return -85 + 38 * Math.sin(z * 0.008) + 14 * Math.sin(z * 0.021); };
GAME.roadX = function (z) { return 6 * Math.sin(z * 0.01); }; // dirt road through the village, along Z

/* Terrain height (metres). Pure function of x,z. */
GAME.heightAt = function (x, z) {
  // Rolling hills
  var hills = GAME.fbm(x * 0.012 + 10, z * 0.012 + 10, 4); // 0..1
  var h = 2.2 + hills * 5.0;
  // Landmark peak (designed sightline from the village / watchtower)
  var lp = GAME.dist2d(x, z, -190, -230);
  h += 26 * Math.exp(-(lp * lp) / (2 * 70 * 70));
  // Mountains: ridged noise, grows away from the village
  var ridge = 1 - Math.abs(2 * GAME.fbm(x * 0.006 + 40, z * 0.006 + 40, 4) - 1); // 0..1 peaky
  var mDist = GAME.clamp((GAME.dist2d(x, z, 0, 0) - 90) / 160, 0, 1);
  h += Math.pow(ridge, 3) * 34 * mDist;
  // River carve
  var rd = Math.abs(x - GAME.riverX(z));
  if (rd < 13) {
    var rt = GAME.clamp(rd / 13, 0, 1);
    h = GAME.lerp(0.1, h, rt * rt * (3 - 2 * rt));
  }
  // Lake carve
  var ld = GAME.dist2d(x, z, GAME.LAKE.x, GAME.LAKE.z);
  if (ld < GAME.LAKE.r + 12) {
    var lt = GAME.clamp((ld - GAME.LAKE.r * 0.55) / (GAME.LAKE.r * 0.75), 0, 1);
    h = GAME.lerp(0.15, h, lt * lt * (3 - 2 * lt));
  }
  // Village plateau
  var vd = GAME.dist2d(x, z, GAME.VILLAGE.x, GAME.VILLAGE.z);
  if (vd < GAME.VILLAGE.r + 26) {
    var vt = GAME.clamp((vd - GAME.VILLAGE.r * 0.6) / (GAME.VILLAGE.r * 0.75), 0, 1);
    h = GAME.lerp(3.0, h, vt * vt * (3 - 2 * vt));
  }
  return h;
};

/* Surface type at a position, for footsteps / placement rules.
   (House wooden floors override this in world/village.js.) */
GAME.surfaceAt = function (x, z) {
  var h = GAME.heightAt(x, z);
  if (h < GAME.WATER_LEVEL + 0.25) return 'water';
  if (Math.abs(x - GAME.roadX(z)) < 3.4 && GAME.dist2d(x, z, 0, 0) < 400) return 'dirt';
  return 'grass';
};
GAME.isWater = function (x, z) { return GAME.heightAt(x, z) < GAME.WATER_LEVEL - 0.05; };

/* ---- Chunk ground mesh ---- */
GAME.Terrain = (function () {
  /* Smoothstep + colour-blend helpers (build-time only, per-vertex). */
  function sstep(a, b, v) {
    var t = GAME.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function mixTo(out, r, g, b, t) {
    out[0] += (r - out[0]) * t; out[1] += (g - out[1]) * t; out[2] += (b - out[2]) * t;
  }

  /* Vertex colour (multiplied over the grass texture). Everything is
     blended with soft noise-modulated masks instead of hard if/else cuts,
     so the ground reads as patchy meadow / dirt / forest floor / faceted
     rock / jagged snow like the menu art, not flat bands. Runs only at
     chunk build; GAME.heightAt is untouched, so collision truth is
     unchanged. Palette is in texture-multiplier space (~0.3..1.1). */
  function groundColor(x, z, h, out) {
    var slope = Math.abs(GAME.heightAt(x + 1.5, z) - h) + Math.abs(GAME.heightAt(x, z + 1.5) - h);

    /* Shared noise fields (all cheap FBM, sampled once per vertex). */
    var broad = GAME.fbm(x * 0.016 + 7, z * 0.016 + 3, 3);   // ~60 m meadow bands
    var patch = GAME.fbm(x * 0.03 + 19, z * 0.03 + 11, 3);   // ~30 m patches / dirt
    var mottle = GAME.fbm(x * 0.13 + 31, z * 0.13 + 17, 2);  // ~8 m mottling
    var dryN = GAME.fbm(x * 0.022 + 53, z * 0.022 + 41, 3);  // dry-grass patches
    var groveN = GAME.fbm(x * 0.02 + 91, z * 0.02 + 77, 3);  // forest-floor groves
    var facetN = GAME.fbm(x * 0.08 + 13, z * 0.08 + 59, 2);  // rock facet variation
    var jitter = (GAME.hash2(Math.floor(x * 2), Math.floor(z * 2)) - 0.5) * 0.06;

    var villageD = GAME.dist2d(x, z, GAME.VILLAGE.x, GAME.VILLAGE.z);
    var riverD = Math.abs(x - GAME.riverX(z));
    var roadD = Math.abs(x - GAME.roadX(z));

    /* 1. Meadow base: broad bands swing deep green <-> lush <-> sunlit,
       with the ~8 m mottling and fine hash grain kept from the last pass. */
    var v = GAME.clamp(0.78 + broad * 0.42 + (patch - 0.5) * 0.3 + (mottle - 0.5) * 0.24 + jitter, 0.5, 1.28);
    out[0] = 0.55 * v + (broad - 0.5) * 0.12;
    out[1] = 0.84 * v;
    out[2] = 0.4 * v - (broad - 0.5) * 0.05;
    // Deep-green band in the low broad-noise range (valley floors).
    mixTo(out, 0.36, 0.68, 0.27, sstep(0.42, 0.2, broad) * 0.45);

    /* 2. Warm dry-grass tint patches (sun-baked meadow, below the heights). */
    var dryMask = sstep(0.55, 0.73, dryN) * (1 - sstep(13, 18, h));
    mixTo(out, 0.88, 0.8, 0.4, dryMask * 0.62);

    /* 3. Darker forest floor under grove patches in the forest belt.
       Belt gates mirror Vegetation.zoneDensity (outside the village
       clearing, off the river banks, below the high slopes) — the grove
       FBM picks which parts of the belt read as dense-wood floor. */
    var belt = sstep(GAME.VILLAGE.r + 10, GAME.VILLAGE.r + 30, villageD)
      * sstep(15, 24, riverD)
      * (1 - sstep(13, 17, h))
      * sstep(5, 9, roadD);
    var forestMask = belt * sstep(0.52, 0.74, groveN);
    mixTo(out, 0.4, 0.5, 0.25, forestMask * 0.6);            // dark mossy green-brown
    mixTo(out, 0.46, 0.38, 0.24, forestMask * sstep(0.6, 0.85, patch) * 0.5); // leaf-litter brown

    /* 4. Dirt patches around the village / road area: worn bare earth
       where the patch noise peaks inside and just outside the plateau. */
    var dirtMask = sstep(0.6, 0.78, patch) * (1 - sstep(GAME.VILLAGE.r + 6, GAME.VILLAGE.r + 30, villageD));
    mixTo(out, 0.66, 0.53, 0.37, dirtMask * 0.65);

    /* 5. Dirt road (GAME.roadX): wider, clearer read than the old 3.6 m
       hard cut — packed darker centre with wheel-rut mottling, dusty
       light edges, soft shoulder fading into grass by ~5.4 m. Same
       400 m village-corridor extent as GAME.surfaceAt. */
    if (villageD < 400) {
      var roadMask = 1 - sstep(2.3, 5.4, roadD);
      if (roadMask > 0) {
        var rut = 0.92 + mottle * 0.18 + jitter;
        mixTo(out, 0.6 * rut + 0.06, 0.48 * rut + 0.04, 0.34 * rut, roadMask * 0.92);
        // Dusty pale edge where the shoulder meets the grass.
        var edge = sstep(1.8, 3.1, roadD) * (1 - sstep(3.4, 5.4, roadD));
        mixTo(out, 0.74, 0.62, 0.44, edge * 0.45);
      }
    }

    /* 6. High meadow -> scree as height climbs, then rock. Rock takes
       over by slope OR height with soft masks, and gets facet-like
       variation: ~3 m facets (quantised hash, near vertex spacing) + fine noise, with a
       warm/cool shift per facet so faces read as separate planes. */
    var scree = sstep(17.5, 23, h) * (1 - sstep(1.8, 2.8, slope));
    mixTo(out, 0.71, 0.68, 0.56, scree * 0.7);
    var rockMask = Math.max(sstep(1.7, 2.7, slope), sstep(22, 27, h) * sstep(0.9, 1.6, slope + 0.9));
    if (rockMask > 0) {
      var facet = GAME.hash2(Math.floor(x / 3.1), Math.floor(z / 3.1));
      var shade = 0.86 + facet * 0.3 + (facetN - 0.5) * 0.22;
      var warm = (facet - 0.5) * 0.07;
      mixTo(out,
        GAME.clamp(0.56 * shade + warm, 0.3, 0.95),
        GAME.clamp(0.56 * shade, 0.3, 0.92),
        GAME.clamp(0.59 * shade - warm, 0.32, 0.98),
        rockMask);
    }

    /* 7. Sandy shore along water edges (river + lake carve both lower
       the bed, so height alone finds the shoreline): a darker wet band
       right at the waterline, pale dry sand above it, soft blend into
       grass over ~0.7 m of height. Steep banks keep some rock. */
    var sandMask = (1 - sstep(GAME.WATER_LEVEL + 0.18, GAME.WATER_LEVEL + 0.9, h)) * (1 - rockMask * 0.55);
    if (sandMask > 0) {
      var sandV = 0.94 + mottle * 0.14 + jitter;
      mixTo(out, 0.82 * sandV, 0.72 * sandV, 0.5 * sandV, sandMask);
      var wet = 1 - sstep(GAME.WATER_LEVEL - 0.1, GAME.WATER_LEVEL + 0.22, h);
      mixTo(out, 0.58, 0.5, 0.38, wet * sandMask * 0.7);      // wet dark sand at the waterline
    }

    /* 8. Snow: defined line with a broken, jagged edge — the threshold
       itself wanders ±3.5 m with noise (plus fine hash teeth) instead of
       the old flat h>30 cut, and the blend band is soft. Steep facets
       shed snow, so rock pokes through on the steepest faces. */
    var snowLine = 28.5
      + (GAME.fbm(x * 0.045 + 3, z * 0.045 + 23, 3) - 0.5) * 7
      + (GAME.hash2(Math.floor(x / 2.3), Math.floor(z / 2.3)) - 0.5) * 1.6;
    var snowMask = sstep(snowLine, snowLine + 2.6, h) * (1 - sstep(3.4, 4.6, slope) * 0.75);
    if (snowMask > 0) {
      var snowV = 0.96 + (facetN - 0.5) * 0.07;
      mixTo(out, snowV, snowV + 0.01, 1.02, snowMask);
    }
  }

  function buildGround(ctx, cx, cz, chunkSize, tag) {
    var scene = ctx.scene;
    var size = chunkSize, sub = 20;
    var ground = BABYLON.MeshBuilder.CreateGround('g' + tag, { width: size, height: size, subdivisions: sub, updatable: true }, scene);
    ground.position.set(cx * chunkSize, 0, cz * chunkSize);
    var pos = ground.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    var idx = ground.getIndices();
    var colors = new Array((pos.length / 3) * 4);
    var c = [0, 0, 0];
    for (var i = 0; i < pos.length; i += 3) {
      var wx = pos[i] + ground.position.x, wz = pos[i + 2] + ground.position.z;
      var h = GAME.heightAt(wx, wz);
      pos[i + 1] = h;
      groundColor(wx, wz, h, c);
      var ci = (i / 3) * 4;
      colors[ci] = c[0]; colors[ci + 1] = c[1]; colors[ci + 2] = c[2]; colors[ci + 3] = 1;
    }
    var normals = [];
    BABYLON.VertexData.ComputeNormals(pos, idx, normals);
    ground.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos, false, false);
    ground.setVerticesData(BABYLON.VertexBuffer.NormalKind, normals);
    ground.setVerticesData(BABYLON.VertexBuffer.ColorKind, colors);
    ground.material = ctx.mats.ground;
    ground.receiveShadow = true;
    ground.checkCollisions = true;
    return ground;
  }

  return { buildGround: buildGround };
})();
