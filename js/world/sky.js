'use strict';
/* Sky, lights and the day-night cycle: gradient sky dome, sun + hemisphere
   lights, fog colour, and time-of-day helpers shared by the HUD and the
   main loop. */
window.GAME = window.GAME || {};

/* Gradient sky colours for the day-night cycle (update() lerps between these). */
GAME.SKY_KEYS = [
  { t: 0.00, top: '#050914', bot: '#0d1626' },  // midnight
  { t: 0.22, top: '#0a142e', bot: '#263650' },  // pre-dawn
  { t: 0.29, top: '#3f74b8', bot: '#ffb877' },  // sunrise: deep blue over a rich peach horizon
  { t: 0.38, top: '#2f83d6', bot: '#aed6ee' },  // morning: saturated blue, no pale wash
  { t: 0.55, top: '#2478d4', bot: '#a9d6f2' },  // noon: richest blue zenith of the day
  { t: 0.71, top: '#2f7ccb', bot: '#f6cf92' },  // afternoon: horizon warms up again (reference grading)
  { t: 0.79, top: '#35507e', bot: '#ff8440' },  // sunset: deep orange glow
  { t: 0.86, top: '#0a142e', bot: '#33465f' },  // dusk
  { t: 1.00, top: '#050914', bot: '#0d1626' }   // midnight
];
GAME.hexRgb = function (hex) {
  return [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
};
GAME.skyAt = function (t) {
  var K = GAME.SKY_KEYS;
  for (var i = 0; i < K.length - 1; i++) {
    if (t >= K[i].t && t <= K[i + 1].t) {
      var f = (t - K[i].t) / Math.max(0.0001, K[i + 1].t - K[i].t);
      var a = GAME.hexRgb(K[i].top), b = GAME.hexRgb(K[i + 1].top);
      var c = GAME.hexRgb(K[i].bot), d = GAME.hexRgb(K[i + 1].bot);
      return {
        top: [GAME.lerp(a[0], b[0], f), GAME.lerp(a[1], b[1], f), GAME.lerp(a[2], b[2], f)],
        bot: [GAME.lerp(c[0], d[0], f), GAME.lerp(c[1], d[1], f), GAME.lerp(c[2], d[2], f)]
      };
    }
  }
  var last = GAME.hexRgb(K[K.length - 1].top);
  return { top: last, bot: last };
};

GAME.Sky = (function () {
  var scene = null, sun = null, hemi = null;
  var skyDome = null, skyTex = null, skyCtx = null;
  var lastSkyPaint = -1;

  function hours(tod) { return tod * 24; }
  function isNight(tod) { var h = tod * 24; return h >= 19.5 || h < 5.4; }
  function fmtTime(tod) {
    var h = Math.floor(hours(tod)), m = Math.floor((hours(tod) - h) * 60);
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function rgbStr(c) {
    return 'rgb(' + c.map(function (v) { return Math.round(Math.max(0, Math.min(1, v)) * 255); }).join(',') + ')';
  }
  function mix3(a, b, f) {
    return [GAME.lerp(a[0], b[0], f), GAME.lerp(a[1], b[1], f), GAME.lerp(a[2], b[2], f)];
  }

  function paintSky(tod, force) {
    if (Math.abs(tod - lastSkyPaint) < 0.004 && !force) return;
    lastSkyPaint = tod;
    var sky = GAME.skyAt(tod);
    // Four-stop gradient: deep zenith, a mid band that keeps the blue rich
    // instead of fading to white, the horizon colour, then a warm glow right
    // at the horizon line (scaled by horizon brightness, so nights get none).
    var botLum = 0.299 * sky.bot[0] + 0.587 * sky.bot[1] + 0.114 * sky.bot[2];
    var glow = Math.max(0, Math.min(1, botLum * 1.2 - 0.1)) * 0.35;
    var g = skyCtx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, rgbStr(sky.top));
    g.addColorStop(0.45, rgbStr(mix3(sky.top, sky.bot, 0.35)));
    g.addColorStop(0.78, rgbStr(sky.bot));
    g.addColorStop(1, rgbStr(mix3(sky.bot, [1.0, 0.78, 0.52], glow)));
    skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, 64, 512);
    skyTex.update();
    // Distance haze: fog is NOT the raw horizon colour (that painted the
    // whole scene pale cyan). Blend the horizon toward the zenith and deepen
    // it slightly, giving a warm blue-grey that layers distant mountains
    // like the menu reference; at night both keys are dark, so fog stays dark.
    var fog = [
      sky.bot[0] * 0.72 + sky.top[0] * 0.18 + 0.03,
      sky.bot[1] * 0.74 + sky.top[1] * 0.18 + 0.015,
      sky.bot[2] * 0.78 + sky.top[2] * 0.22
    ];
    scene.fogColor = new BABYLON.Color3(fog[0], fog[1], fog[2]);
    scene.clearColor = new BABYLON.Color4(fog[0], fog[1], fog[2], 1);
  }

  return {
    hours: hours,
    isNight: isNight,
    fmtTime: fmtTime,
    getSun: function () { return sun; },
    getHemi: function () { return hemi; },
    init: function (sc, tod) {
      scene = sc;
      // sky dome
      skyDome = BABYLON.MeshBuilder.CreateSphere('sky', { diameter: 850, segments: 16, sideOrientation: BABYLON.Mesh.BACKSIDE }, scene);
      var canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 512;
      skyCtx = canvas.getContext('2d');
      skyTex = new BABYLON.DynamicTexture('skyTex', canvas, scene, true);
      var m = new BABYLON.StandardMaterial('skyMat', scene);
      m.diffuseTexture = skyTex; m.emissiveTexture = skyTex;
      m.disableLighting = true; m.backFaceCulling = false;
      skyDome.material = m;
      skyDome.isPickable = false;
      paintSky(tod, 0);
      // lights
      hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0), scene);
      hemi.intensity = 0.75;
      // Sky fill slightly cool blue, ground bounce a warm earthy tone: shaded
      // sides pick up warm green-brown instead of flat grey, so foliage and
      // grass stay rich rather than washed out. update() retunes per frame.
      hemi.diffuse = new BABYLON.Color3(0.78, 0.88, 1.0);
      hemi.groundColor = new BABYLON.Color3(0.38, 0.34, 0.24);
      hemi.specular = new BABYLON.Color3(0.25, 0.28, 0.3);
      sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.5, -1, -0.3), scene);
      sun.position = new BABYLON.Vector3(60, 90, 30);
      sun.intensity = 1.15;
      sun.autoCalcShadowZBounds = true;
      sun.shadowOrthoScale = 0.55;
    },
    /* Per-frame: repaint the sky gradient when it changed, move the sun /
       moon, and set fog density for the current graphics preset. */
    update: function (tod, opts) {
      var ang = (tod - 0.25) * Math.PI * 2; // sunrise at 06:00
      var elev = Math.sin(ang);
      var sx = Math.cos(ang), sz = 0.35;
      var night = elev < 0.05;
      if (!night) {
        sun.direction = new BABYLON.Vector3(-sx, -Math.max(elev, 0.12), -sz);
        sun.intensity = 0.3 + Math.max(0, elev) * 1.15;
        // Warmth ramps hard as the sun drops: near-white warm at noon
        // (1, 0.93, 0.84) deepening to a golden orange (1, 0.65, 0.36) at
        // the horizon, matching the reference's late-afternoon grading.
        var low = Math.max(0, Math.min(1, (0.5 - elev) / 0.5));
        sun.diffuse = new BABYLON.Color3(1, 0.93 - 0.28 * low, 0.84 - 0.48 * low);
        sun.specular = new BABYLON.Color3(0.5, 0.45 - 0.14 * low, 0.4 - 0.22 * low);
        // Slightly lower fill than before (the stronger, warmer sun carries
        // the scene) so colours keep their saturation.
        hemi.intensity = 0.28 + Math.max(0, elev) * 0.5;
        hemi.diffuse = new BABYLON.Color3(0.78 - 0.1 * low, 0.88 - 0.08 * low, 1.0 - 0.12 * low);
        hemi.groundColor = new BABYLON.Color3(0.38 + 0.08 * low, 0.34, 0.24 - 0.05 * low);
      } else { // moonlight
        sun.direction = new BABYLON.Vector3(sx * 0.6, -0.55, -sz);
        sun.intensity = 0.16;
        sun.diffuse = new BABYLON.Color3(0.55, 0.65, 0.95);
        sun.specular = new BABYLON.Color3(0.28, 0.33, 0.48);
        hemi.intensity = 0.13;
        hemi.diffuse = new BABYLON.Color3(0.35, 0.45, 0.7);
        hemi.groundColor = new BABYLON.Color3(0.08, 0.1, 0.14);
      }
      sun.position = new BABYLON.Vector3(opts.x + sx * 90, 110, opts.z + 40);
      scene.fogDensity = opts.fogDensity * (opts.isNight ? 1.45 : 1);
      paintSky(tod, 0);
    }
  };
})();
