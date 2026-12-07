'use strict';
/* Procedural textures drawn on off-screen canvases at startup — no external
   image files are needed. Terrain also uses per-vertex colours (height /
   slope / road) multiplied over the grass texture.
   Sky gradient keys live in world/sky.js.
   Detail pass: every painter layers several scales of variation (large soft
   tonal patches -> medium blotches -> fine speckle -> strokes) so surfaces
   do not read flat close up. All work is one-time at load; canvas sizes and
   repeat (uScale/vScale) values are unchanged from the originals, so every
   existing material keeps working exactly as before.
   NOTE on the dirt road: the road itself is NOT this dirt texture — terrain.js
   paints it with per-vertex colours over the GRASS texture. T.dirt currently
   has no material consumer, so it stays a generic dirt/earth texture (stones
   and grain, deliberately NO wheel ruts baked in). */
window.GAME = window.GAME || {};

GAME.makeCanvasTexture = function (scene, name, size, painter, repeat) {
  var canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  var ctx = canvas.getContext('2d');
  painter(ctx, size);
  var tex = new BABYLON.DynamicTexture(name, canvas, scene, true);
  tex.wrapU = tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
  if (repeat) { tex.uScale = repeat; tex.vScale = repeat; }
  tex.update();
  return tex;
};

function speckle(ctx, size, colours, count, rMin, rMax, rng) {
  for (var i = 0; i < count; i++) {
    ctx.fillStyle = colours[Math.floor(rng() * colours.length)];
    var r = rMin + rng() * (rMax - rMin);
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* Soft radial tonal patch. Drawn wrapped (extra copies offset by ±size when
   the patch crosses an edge) so tiled repeats show no hard seam. */
function softPatch(ctx, size, x, y, r, colour, alpha) {
  for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
    var cx = x + ox * size, cy = y + oy * size;
    if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, colour.replace('A', alpha));
    g.addColorStop(1, colour.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
}
function softPatches(ctx, size, rng, count, rMin, rMax, colours, aMin, aMax) {
  for (var i = 0; i < count; i++) {
    var c = colours[Math.floor(rng() * colours.length)];
    softPatch(ctx, size, rng() * size, rng() * size, rMin + rng() * (rMax - rMin),
      c, (aMin + rng() * (aMax - aMin)).toFixed(3));
  }
}

GAME.buildTextures = function (scene) {
  var T = {};

  T.grass = GAME.makeCanvasTexture(scene, 'grassTex', 256, function (ctx, s) {
    var rng = GAME.rng(101);
    ctx.fillStyle = '#69a84f'; ctx.fillRect(0, 0, s, s);
    /* Large soft patches (~whole-tile scale): lush dark vs sunlit yellow-green,
       so even a single repeat has broad variation before vertex colours. */
    softPatches(ctx, s, rng, 14, 42, 110,
      ['rgba(63,122,44,A)', 'rgba(140,180,84,A)', 'rgba(84,140,58,A)', 'rgba(122,166,66,A)'], 0.10, 0.22);
    /* Medium blotches: worn / mossy clumps. */
    softPatches(ctx, s, rng, 30, 14, 38,
      ['rgba(52,104,38,A)', 'rgba(126,172,76,A)', 'rgba(96,150,62,A)'], 0.10, 0.20);
    /* Fine noise speckle (denser than before). */
    speckle(ctx, s, ['#5c9a44', '#77b45e', '#4f8a3c', '#83bd6a'], 3400, 1, 3.4, rng);
    speckle(ctx, s, ['#3f7a2e', '#8fc474'], 500, 0.6, 1.4, rng); // pin-point dark/light tips
    /* Blade strokes: original light blades… */
    ctx.strokeStyle = 'rgba(46,110,36,0.5)'; ctx.lineWidth = 1;
    for (var i = 0; i < 500; i++) {
      var x = rng() * s, y = rng() * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 3, y - 3 - rng() * 4); ctx.stroke();
    }
    /* …plus fewer, darker, slightly thicker blade strokes for close-up depth… */
    ctx.strokeStyle = 'rgba(34,84,26,0.65)'; ctx.lineWidth = 1.6;
    for (var j = 0; j < 230; j++) {
      var bx = rng() * s, by = rng() * s;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (rng() - 0.5) * 4, by - 4 - rng() * 5); ctx.stroke();
    }
    /* …and a few pale sunlit blades. */
    ctx.strokeStyle = 'rgba(168,214,130,0.55)'; ctx.lineWidth = 1;
    for (var k = 0; k < 140; k++) {
      var lx = rng() * s, ly = rng() * s;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + (rng() - 0.5) * 3, ly - 3 - rng() * 4); ctx.stroke();
    }
  }, 18);

  T.dirt = GAME.makeCanvasTexture(scene, 'dirtTex', 256, function (ctx, s) {
    var rng = GAME.rng(202);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(0, 0, s, s);
    /* Large soft tonal variation: packed earth vs loose dusty soil. */
    softPatches(ctx, s, rng, 12, 36, 95,
      ['rgba(104,78,46,A)', 'rgba(172,140,96,A)', 'rgba(122,92,56,A)'], 0.10, 0.20);
    softPatches(ctx, s, rng, 22, 10, 30,
      ['rgba(94,68,38,A)', 'rgba(182,152,106,A)'], 0.10, 0.18);
    /* Fine grain. */
    speckle(ctx, s, ['#7a5c38', '#9a7a50', '#6b4f30', '#a5875e'], 2600, 1, 4, rng);
    speckle(ctx, s, ['#5e4630', '#b89a6c'], 600, 0.6, 1.5, rng);
    /* Pebbles: soft contact shadow, varied grey/brown body, top highlight —
       reads as the loose stones scattered over the reference dirt road. */
    for (var i = 0; i < 190; i++) {
      var px = rng() * s, py = rng() * s, pr = 1.4 + rng() * 2.6;
      ctx.fillStyle = 'rgba(52,38,22,0.35)';
      ctx.beginPath(); ctx.ellipse(px + pr * 0.35, py + pr * 0.45, pr * 1.05, pr * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ['#6a6a6a', '#7d7d7d', '#5d5d5d', '#8a7a62', '#767676'][Math.floor(rng() * 5)];
      ctx.beginPath(); ctx.ellipse(px, py, pr, pr * (0.7 + rng() * 0.3), rng() * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,220,0.35)';
      ctx.beginPath(); ctx.ellipse(px - pr * 0.3, py - pr * 0.3, pr * 0.45, pr * 0.25, -0.6, 0, Math.PI * 2); ctx.fill();
    }
    /* Broken, jittered edge darkening: short noisy smudges near the borders
       at low alpha (irregular, so tiling shows no clean grid line). */
    ctx.strokeStyle = 'rgba(56,40,22,0.20)'; ctx.lineWidth = 2;
    for (var e = 0; e < 90; e++) {
      var edge = Math.floor(rng() * 4), t = rng() * s, off = rng() * 9, len = 4 + rng() * 12;
      var ex = edge === 0 ? t : edge === 1 ? t : edge === 2 ? off : s - off;
      var ey = edge === 0 ? off : edge === 1 ? s - off : t;
      ctx.beginPath(); ctx.moveTo(ex, ey);
      ctx.lineTo(ex + (edge < 2 ? len : 0), ey + (edge < 2 ? 0 : len)); ctx.stroke();
    }
    /* A few scuffed dark strokes (trodden earth). */
    ctx.strokeStyle = 'rgba(70,52,30,0.28)'; ctx.lineWidth = 1.2;
    for (var sc = 0; sc < 40; sc++) {
      var sx = rng() * s, sy = rng() * s;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (rng() - 0.5) * 22, sy + (rng() - 0.5) * 6); ctx.stroke();
    }
  }, 10);

  T.wood = GAME.makeCanvasTexture(scene, 'woodTex', 256, function (ctx, s) {
    var rng = GAME.rng(303);
    ctx.fillStyle = '#8d6238'; ctx.fillRect(0, 0, s, s);
    var plankH = s / 4;
    for (var p = 0; p < 4; p++) {
      var top = p * plankH;
      /* Per-plank tone variation (each board a slightly different cut). */
      var tone = (rng() - 0.5) * 0.16;
      ctx.fillStyle = tone > 0 ? 'rgba(255,220,170,' + tone.toFixed(3) + ')' : 'rgba(30,16,4,' + (-tone).toFixed(3) + ')';
      ctx.fillRect(0, top, s, plankH);
      /* Plank-end seam: staggered vertical joint + a tone step past it, so
         boards read as finite lengths, not infinite strips. */
      var endX = 40 + rng() * (s - 80);
      ctx.fillStyle = 'rgba(255,224,180,0.07)'; ctx.fillRect(endX, top, s - endX, plankH);
      ctx.fillStyle = 'rgba(40,22,8,0.55)'; ctx.fillRect(endX, top + 1, 2, plankH - 2);
      /* Stronger grain: more lines, varied alpha/width, gentle wave. */
      for (var i = 0; i < 12; i++) {
        var dark = rng() > 0.3;
        ctx.strokeStyle = dark ? 'rgba(90,58,28,' + (0.3 + rng() * 0.4).toFixed(2) + ')' : 'rgba(196,150,96,' + (0.2 + rng() * 0.25).toFixed(2) + ')';
        ctx.lineWidth = rng() > 0.8 ? 2 : 1;
        ctx.beginPath();
        var y = top + 4 + rng() * (plankH - 8), ph = rng() * 6.28, am = 1 + rng() * 2;
        ctx.moveTo(0, y);
        for (var x = 0; x <= s; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.045 + ph) * am);
        ctx.stroke();
      }
      /* Knot (on ~3 of 4 planks): dark centre with concentric grain rings. */
      if (rng() > 0.22) {
        var kx = 30 + rng() * (s - 60), ky = top + plankH * (0.3 + rng() * 0.4);
        for (var kr = 7; kr > 0; kr -= 2) {
          ctx.strokeStyle = 'rgba(80,50,22,' + (0.25 + (7 - kr) * 0.09).toFixed(2) + ')'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(kx, ky, kr * 1.5, kr, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(48,28,10,0.9)';
        ctx.beginPath(); ctx.ellipse(kx, ky, 3.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      }
      /* Separator: deep shadow line + thin highlight under it. */
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, top - 2, s, 3);
      ctx.fillStyle = 'rgba(24,12,2,0.65)'; ctx.fillRect(0, top + plankH - 2, s, 2);
      ctx.fillStyle = 'rgba(255,226,180,0.13)'; ctx.fillRect(0, top + 1, s, 1);
      /* Nails: one near each plank end — dark head + tiny top-left highlight
         (kept distinct from knots: small, round, at the board ends). */
      ctx.fillStyle = 'rgba(38,32,28,0.9)';
      var nx1 = 10 + rng() * 6, nx2 = s - 10 - rng() * 6, ny = top + plankH / 2;
      ctx.beginPath(); ctx.arc(nx1, ny, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(nx2, ny, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(230,230,225,0.5)';
      ctx.beginPath(); ctx.arc(nx1 - 0.7, ny - 0.7, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(nx2 - 0.7, ny - 0.7, 0.7, 0, Math.PI * 2); ctx.fill();
    }
    speckle(ctx, s, ['#7a522c', '#9c7040'], 260, 0.6, 1.6, rng); // fine wood pores
  }, 1);

  T.stone = GAME.makeCanvasTexture(scene, 'stoneTex', 256, function (ctx, s) {
    var rng = GAME.rng(404);
    ctx.fillStyle = '#8d8d93'; ctx.fillRect(0, 0, s, s);
    /* Facet patches: irregular convex polygons in shifted greys (some warm,
       some cool) with a darker edge — flat-shaded planes like the low-poly
       rock facets in the reference art. Wrapped so repeats stay seamless. */
    var facetTones = ['rgba(168,168,174,0.5)', 'rgba(112,112,120,0.5)', 'rgba(146,142,132,0.45)',
      'rgba(124,130,142,0.45)', 'rgba(158,158,164,0.4)', 'rgba(104,104,110,0.45)'];
    for (var f = 0; f < 26; f++) {
      var fx = rng() * s, fy = rng() * s, fr = 16 + rng() * 42, n = 5 + Math.floor(rng() * 3);
      var a0 = rng() * Math.PI * 2, toneF = facetTones[Math.floor(rng() * facetTones.length)];
      var verts = []; // precomputed once so every wrapped copy is identical
      for (var vj = 0; vj < n; vj++) {
        var va0 = a0 + (vj / n) * Math.PI * 2, vr0 = fr * (0.65 + rng() * 0.5);
        verts.push([Math.cos(va0) * vr0, Math.sin(va0) * vr0]);
      }
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        var cx = fx + ox * s, cy = fy + oy * s;
        if (cx + fr < 0 || cx - fr > s || cy + fr < 0 || cy - fr > s) continue;
        ctx.beginPath();
        for (var vi = 0; vi < n; vi++) {
          var vx = cx + verts[vi][0], vy = cy + verts[vi][1];
          if (vi === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fillStyle = toneF; ctx.fill();
        ctx.strokeStyle = 'rgba(52,52,58,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
    speckle(ctx, s, ['#7c7c82', '#9c9ca2', '#6e6e74', '#a8a8ae'], 1700, 2, 7, rng);
    speckle(ctx, s, ['#5c5c62', '#bcbcc2'], 700, 0.6, 1.8, rng); // pits + bright grains
    ctx.strokeStyle = 'rgba(50,50,55,0.5)'; ctx.lineWidth = 1;
    for (var i = 0; i < 20; i++) { // cracks (fewer — facets now carry the detail)
      ctx.beginPath();
      var x = rng() * s, y = rng() * s;
      ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 44, y + (rng() - 0.5) * 44); ctx.stroke();
    }
  }, 2);

  T.roof = GAME.makeCanvasTexture(scene, 'roofTex', 256, function (ctx, s) {
    var rng = GAME.rng(505);
    ctx.fillStyle = '#9c4a34'; ctx.fillRect(0, 0, s, s);
    var rows = 6, rh = s / rows, tw = 64;
    for (var r = 0; r < rows; r++) {
      ctx.fillStyle = r % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, r * rh, s, rh);
      /* Individual shingles: staggered, each with its own tone, a top
         highlight and a bottom shadow so rows read as overlapping slabs. */
      for (var tx = (r % 2) * -32; tx < s; tx += tw) {
        var tone = (rng() - 0.5) * 0.22;
        if (rng() > 0.88) tone -= 0.18; // occasional weathered dark shingle
        ctx.fillStyle = tone > 0 ? 'rgba(255,190,150,' + tone.toFixed(3) + ')' : 'rgba(30,8,4,' + (-tone).toFixed(3) + ')';
        ctx.fillRect(tx + 2, r * rh + 1, tw - 4, rh - 2);
        if (rng() > 0.9) { ctx.fillStyle = 'rgba(96,116,58,0.20)'; ctx.fillRect(tx + 2, r * rh + rh - 8, tw - 4, 6); } // mossy foot
        ctx.fillStyle = 'rgba(255,205,170,0.20)'; ctx.fillRect(tx + 2, r * rh + 1, tw - 4, 2);   // lit top edge
        var grad = ctx.createLinearGradient(0, r * rh + rh - 9, 0, r * rh + rh);
        grad.addColorStop(0, 'rgba(40,14,8,0)'); grad.addColorStop(1, 'rgba(40,14,8,0.42)');
        ctx.fillStyle = grad; ctx.fillRect(tx + 2, r * rh + rh - 9, tw - 4, 9);                  // overlap shadow
        ctx.fillStyle = 'rgba(40,14,8,0.6)'; ctx.fillRect(tx, r * rh, 3, rh);                    // side joint
      }
      ctx.fillStyle = 'rgba(40,14,8,0.6)'; ctx.fillRect(0, r * rh - 2, s, 3);
    }
    speckle(ctx, s, ['#8a3f2c', '#ac5840', '#7c3626'], 650, 1, 3, rng);
    speckle(ctx, s, ['#c07a5c'], 160, 0.6, 1.4, rng); // sun-bleached flecks
  }, 2);

  T.water = GAME.makeCanvasTexture(scene, 'waterTex', 256, function (ctx, s) {
    var rng = GAME.rng(606);
    ctx.fillStyle = '#3f7fbf'; ctx.fillRect(0, 0, s, s);
    /* Soft depth patches so the animated offset drift isn't a flat field. */
    softPatches(ctx, s, rng, 10, 30, 85,
      ['rgba(38,92,148,A)', 'rgba(86,150,205,A)'], 0.10, 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    for (var i = 0; i < 60; i++) { // sparkle strokes, offset animated in world/water.js
      ctx.beginPath();
      var x = rng() * s, y = rng() * s, len = 6 + rng() * 16;
      ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rng() - 0.5) * 3); ctx.stroke();
    }
    speckle(ctx, s, ['#3572ad', '#4a8ccb'], 700, 1, 4, rng);
  }, 24);

  return T;
};
