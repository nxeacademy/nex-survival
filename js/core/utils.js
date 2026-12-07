'use strict';
/* Small shared helpers: maths, deterministic noise / RNG, and a DOM shortcut.
   The terrain height function itself lives in world/terrain.js. */
window.GAME = window.GAME || {};

GAME.$ = function (id) { return document.getElementById(id); };

GAME.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
GAME.lerp = function (a, b, t) { return a + (b - a) * t; };
GAME.dist2d = function (ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); };

/* Hash-based value noise (deterministic, seedable by coordinates). */
GAME.hash2 = function (x, z) {
  var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
GAME.valueNoise = function (x, z) {
  var xi = Math.floor(x), zi = Math.floor(z);
  var xf = x - xi, zf = z - zi;
  var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  var a = GAME.hash2(xi, zi), b = GAME.hash2(xi + 1, zi);
  var c = GAME.hash2(xi, zi + 1), d = GAME.hash2(xi + 1, zi + 1);
  return GAME.lerp(GAME.lerp(a, b, u), GAME.lerp(c, d, u), v); // 0..1
};
GAME.fbm = function (x, z, octaves) {
  var sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (var i = 0; i < octaves; i++) {
    sum += amp * GAME.valueNoise(x * freq, z * freq);
    norm += amp; amp *= 0.5; freq *= 2.1;
  }
  return sum / norm; // 0..1
};

/* Mulberry32 seeded RNG for per-chunk prop placement. */
GAME.rng = function (seed) {
  var t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    var r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
};
