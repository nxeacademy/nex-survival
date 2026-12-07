'use strict';
/* Web Audio sound system.
   Recorded samples: almost every effect now plays a real, licence-checked
   recording bundled under assets/audio/ (see assets/audio/CREDITS.md for the
   per-file source and licence). Each SOUNDS entry with a `file` is fetched /
   XHR-loaded, decoded to a buffer and played through the same spatial chain
   as before; if a file is missing or fails to load/decode, the layered
   synthesized version below is used as a fallback. Only `cook` has no
   recording (no licence-safe sizzle recording was reachable without an
   account) and always uses the synthesized version.
   Spatialisation: play(name, {pos}) attenuates by distance from the listener
   and stereo-pans by direction relative to the listener's facing. */
window.GAME = window.GAME || {};

GAME.SOUNDS = {
  footstep_grass:  { recorded: true, file: 'assets/audio/footstep_grass.ogg', desc: 'Soft rustle/thud on grass' },
  footstep_dirt:   { recorded: true, file: 'assets/audio/footstep_dirt.ogg', desc: 'Crunch on dirt road' },
  footstep_wood:   { recorded: true, file: 'assets/audio/footstep_wood.ogg', desc: 'Hollow knock on wooden floor' },
  footstep_water:  { recorded: true, file: 'assets/audio/footstep_water.ogg', desc: 'Splash while wading' },
  pant:            { recorded: true, file: 'assets/audio/pant.ogg', desc: 'Out-of-breath panting when stamina is empty' },
  swing:           { recorded: true, file: 'assets/audio/swing.ogg', desc: 'Axe whoosh' },
  chop:            { recorded: true, file: 'assets/audio/chop.ogg', desc: 'Axe biting into wood' },
  treeFall:        { recorded: true, file: 'assets/audio/treeFall.ogg', desc: 'Tree creak and crash' },
  mine:            { recorded: true, file: 'assets/audio/mine.ogg', desc: 'Pick/clink on rock' },
  rockBreak:       { recorded: true, file: 'assets/audio/rockBreak.ogg', desc: 'Rock crumbling apart' },
  berryPick:       { recorded: true, file: 'assets/audio/berryPick.ogg', desc: 'Soft pop picking berries' },
  pickup:          { recorded: true, file: 'assets/audio/pickup.ogg', desc: 'Item pickup blip' },
  eat:             { recorded: true, file: 'assets/audio/eat.ogg', desc: 'Chewing' },
  drink:           { recorded: true, file: 'assets/audio/drink.ogg', desc: 'Gulping (berries/juice)' },
  cook:            { recorded: false, desc: 'Sizzling on campfire' },
  zombieGroan:     { recorded: true, file: 'assets/audio/zombieGroan.ogg', desc: 'Zombie groan (spatial)' },
  zombieChase:     { recorded: true, file: 'assets/audio/zombieChase.ogg', desc: 'Zombie snarl when it spots the player' },
  zombieAttack:    { recorded: true, file: 'assets/audio/zombieAttack.ogg', desc: 'Zombie swipe and grunt' },
  zombieDeath:     { recorded: true, file: 'assets/audio/zombieDeath.ogg', desc: 'Zombie death gurgle' },
  deerCall:        { recorded: true, file: 'assets/audio/deerCall.ogg', desc: 'Deer bleat (spatial)' },
  deerFlee:        { recorded: true, file: 'assets/audio/deerFlee.ogg', desc: 'Deer snort as it flees' },
  wolfGrowl:       { recorded: true, file: 'assets/audio/wolfGrowl.ogg', desc: 'Wolf growl (spatial)' },
  wolfHowl:        { recorded: true, file: 'assets/audio/wolfHowl.ogg', desc: 'Distant wolf howl at night' },
  wolfAttack:      { recorded: true, file: 'assets/audio/wolfAttack.ogg', desc: 'Wolf snap/bite' },
  birdChirp:       { recorded: true, file: 'assets/audio/birdChirp.ogg', desc: 'Ambient bird chirps (day)' },
  rabbitHop:       { recorded: true, file: 'assets/audio/rabbitHop.ogg', desc: 'Soft rabbit hop thump' },
  heartbeat:       { recorded: true, file: 'assets/audio/heartbeat.ogg', desc: 'Low-health heartbeat' },
  uiClick:         { recorded: true, file: 'assets/audio/uiClick.ogg', desc: 'Menu/UI click' },
  invOpen:         { recorded: true, file: 'assets/audio/invOpen.ogg', desc: 'Inventory open (bag rustle)' },
  invClose:        { recorded: true, file: 'assets/audio/invClose.ogg', desc: 'Inventory close' },
  gameOver:        { recorded: true, file: 'assets/audio/gameOver.ogg', desc: 'Game-over sting' },
  levelDay:        { recorded: true, file: 'assets/audio/levelDay.ogg', desc: 'New-day soft chime' },
  wind:            { recorded: true, file: 'assets/audio/wind.ogg', desc: 'Wind ambience loop' },
  water:           { recorded: true, file: 'assets/audio/water.ogg', desc: 'River/lake water ambience loop' },
  crickets:        { recorded: true, file: 'assets/audio/crickets.ogg', desc: 'Night crickets loop' },
  campfire:        { recorded: true, file: 'assets/audio/campfire.ogg', desc: 'Campfire crackle loop (spatial, proximity)' },
  music:           { recorded: true, file: 'assets/audio/music.ogg', desc: 'Soft menu/in-game pad music loop' }
};

GAME.Audio = (function () {
  var ctx = null, master, sfxBus, musicBus, noiseBuf;
  var settings = { volMaster: 0.8, volMusic: 0.5, volSfx: 0.9, muted: false };
  var listener = { x: 0, z: 0, angle: 0 };
  var loops = {};       // name -> {gain, src...}
  var buffers = {};     // name -> decoded AudioBuffer (recorded samples)
  var sampleState = {}; // name -> 'loading' | 'ready' | 'failed'
  var started = false;
  var cricketTimer = 0, crackleTimer = 0, chirpTimer = 3, heartbeatTimer = 0;
  var env = { isNight: false, waterLevel: 0, fireLevel: 0, lowHealth: false };

  function ensureCtx() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.connect(master);
    var len = ctx.sampleRate * 1.2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
    return true;
  }
  function applyVolumes() {
    if (!ctx) return;
    master.gain.value = settings.muted ? 0 : settings.volMaster;
    sfxBus.gain.value = settings.volSfx;
    musicBus.gain.value = settings.volMusic;
  }
  /* ---- Recorded sample loading -------------------------------------------
     fetch works over http(s); the XHR path covers the Electron file://
     shell (the same approach Babylon.js uses for local sound files). If a
     file cannot be loaded or decoded, that sound falls back to synthesis. */
  function decodeAudio(buf) {
    return new Promise(function (resolve, reject) {
      var p = ctx.decodeAudioData(buf, resolve, reject);
      if (p && p.catch) p.catch(reject);
    });
  }
  function fetchBuffer(url) {
    if (!window.fetch) return Promise.reject(new Error('no fetch'));
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.arrayBuffer();
    });
  }
  function xhrBuffer(url) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.responseType = 'arraybuffer';
      x.onload = function () {
        if (x.status === 200 || x.status === 0) resolve(x.response);
        else reject(new Error('xhr ' + x.status));
      };
      x.onerror = function () { reject(new Error('xhr error')); };
      x.send();
    });
  }
  function loadSample(name) {
    if (sampleState[name]) return;
    var entry = GAME.SOUNDS[name];
    if (!entry || !entry.file) { sampleState[name] = 'failed'; return; }
    sampleState[name] = 'loading';
    fetchBuffer(entry.file).catch(function () { return xhrBuffer(entry.file); })
      .then(decodeAudio)
      .then(function (audioBuf) {
        buffers[name] = audioBuf;
        sampleState[name] = 'ready';
        maybeStartLoops();
      })
      .catch(function () {
        sampleState[name] = 'failed';
        maybeStartLoops();
      });
  }
  function loadAllSamples() { Object.keys(GAME.SOUNDS).forEach(loadSample); }
  function playSample(name, sp, bus) {
    var buf = buffers[name];
    if (!buf) return false;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    if (name.indexOf('footstep') === 0) src.playbackRate.value = 0.92 + Math.random() * 0.16;
    src.connect(out(sp, bus));
    src.start();
    return true;
  }
  var LOOP_NAMES = ['wind', 'water', 'crickets', 'campfire', 'music'];
  function startBufferLoop(name) {
    startLoop(name, function (dest) {
      var src = ctx.createBufferSource();
      src.buffer = buffers[name];
      src.loop = true;
      src.connect(dest);
      src.start();
      return [src];
    });
    if (loops[name] && name === 'music') loops[name].gain.gain.value = 0.9;
  }
  function startSynthLoop(name) {
    if (name === 'wind') startLoop('wind', makeNoiseLoop('lowpass', 420, 0.32));
    else if (name === 'water') startLoop('water', makeNoiseLoop('bandpass', 760, 0.85));
    else if (name === 'crickets') startLoop('crickets', makeNoiseLoop('highpass', 4200, 1));
    else if (name === 'music') startMusic();
    /* campfire has no synth loop: update() synthesizes crackle pops instead */
  }
  function maybeStartLoops() {
    if (!ctx || !started) return;
    LOOP_NAMES.forEach(function (name) {
      if (loops[name]) return;
      if (buffers[name]) startBufferLoop(name);
      else if (sampleState[name] === 'failed') startSynthLoop(name);
    });
  }
  function spatial(opts) {
    var vol = (opts && opts.vol) || 1, pan = 0;
    if (opts && opts.pos && listener) {
      var dx = opts.pos.x - listener.x, dz = opts.pos.z - listener.z;
      var dist = Math.sqrt(dx * dx + dz * dz);
      vol *= GAME.clamp(1 - dist / 55, 0, 1);
      var ang = Math.atan2(dx, dz) - listener.angle; // relative bearing
      pan = GAME.clamp(Math.sin(ang) * -1, -0.9, 0.9);
      if (vol <= 0.01) return null;
    }
    return { vol: vol, pan: pan };
  }
  function out(sp, bus) {
    var g = ctx.createGain(); g.gain.value = sp ? sp.vol : 1;
    var dest = g;
    if (sp && sp.pan && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = sp.pan;
      g.connect(p); dest = p;
    }
    dest.connect(bus || sfxBus);
    return g;
  }
  function noise(dest, t0, dur, filterType, f0, f1, peak, q) {
    var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    var flt = ctx.createBiquadFilter(); flt.type = filterType; flt.Q.value = q || 0.8;
    flt.frequency.setValueAtTime(f0, t0);
    if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }
  function tone(dest, t0, dur, type, f0, f1, peak, vibRate, vibDepth) {
    var o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    var lfo = null, lfoG = null;
    if (vibRate) {
      lfo = ctx.createOscillator(); lfo.frequency.value = vibRate;
      lfoG = ctx.createGain(); lfoG.gain.value = vibDepth || 8;
      lfo.connect(lfoG); lfoG.connect(o.frequency); lfo.start(t0); lfo.stop(t0 + dur);
    }
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  var PLAYERS = {
    footstep_grass: function (d, sp) { noise(d, ctx.currentTime, 0.13, 'lowpass', 700, 300, 0.25 * sp.vol); },
    footstep_dirt:  function (d, sp) { noise(d, ctx.currentTime, 0.12, 'bandpass', 1400, 700, 0.3 * sp.vol); },
    footstep_wood:  function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.09, 'sine', 190, 90, 0.35 * sp.vol); noise(d, t, 0.06, 'bandpass', 900, 500, 0.15 * sp.vol); },
    footstep_water: function (d, sp) { noise(d, ctx.currentTime, 0.28, 'bandpass', 1100, 500, 0.4 * sp.vol); },
    pant: function (d, sp) { var t = ctx.currentTime; noise(d, t, 0.3, 'bandpass', 600, 400, 0.3); noise(d, t + 0.38, 0.3, 'bandpass', 550, 380, 0.3); },
    swing: function (d, sp) { noise(d, ctx.currentTime, 0.18, 'bandpass', 2400, 500, 0.35); },
    chop: function (d, sp) { var t = ctx.currentTime; noise(d, t, 0.09, 'lowpass', 900, 300, 0.7 * sp.vol); tone(d, t, 0.12, 'triangle', 220, 80, 0.5 * sp.vol); },
    treeFall: function (d, sp) { var t = ctx.currentTime; noise(d, t, 1.1, 'lowpass', 500, 90, 0.6 * sp.vol); tone(d, t + 0.7, 0.4, 'sine', 90, 40, 0.6 * sp.vol); },
    mine: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.08, 'square', 2100 + Math.random() * 600, 1400, 0.16 * sp.vol); noise(d, t, 0.06, 'highpass', 2500, null, 0.25 * sp.vol); },
    rockBreak: function (d, sp) { var t = ctx.currentTime; for (var i = 0; i < 4; i++) noise(d, t + i * 0.07, 0.12, 'bandpass', 900 - i * 120, 300, 0.4 * sp.vol); },
    berryPick: function (d, sp) { tone(d, ctx.currentTime, 0.09, 'sine', 620, 300, 0.3); },
    pickup: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.09, 'sine', 660, null, 0.25); tone(d, t + 0.08, 0.12, 'sine', 990, null, 0.25); },
    eat: function (d, sp) { var t = ctx.currentTime; for (var i = 0; i < 3; i++) noise(d, t + i * 0.22, 0.13, 'lowpass', 500, 250, 0.45); },
    drink: function (d, sp) { var t = ctx.currentTime; for (var i = 0; i < 3; i++) tone(d, t + i * 0.18, 0.14, 'sine', 300 + i * 60, 190, 0.22); },
    cook: function (d, sp) { var t = ctx.currentTime; for (var i = 0; i < 10; i++) noise(d, t + i * 0.16, 0.13, 'highpass', 3200, null, 0.12 + Math.random() * 0.1); },
    zombieGroan: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.9, 'sawtooth', 95 + Math.random() * 30, 60, 0.4 * sp.vol, 9, 14); tone(d, t, 0.9, 'square', 62, 45, 0.2 * sp.vol, 7, 8); },
    zombieChase: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.4, 'sawtooth', 160, 240, 0.4 * sp.vol, 14, 20); },
    zombieAttack: function (d, sp) { var t = ctx.currentTime; noise(d, t, 0.16, 'bandpass', 1800, 600, 0.4 * sp.vol); tone(d, t, 0.25, 'sawtooth', 130, 70, 0.35 * sp.vol); },
    zombieDeath: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.9, 'sawtooth', 140, 32, 0.45 * sp.vol, 6, 10); noise(d, t + 0.5, 0.4, 'lowpass', 400, 120, 0.3 * sp.vol); },
    deerCall: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.28, 'sine', 740, 690, 0.2 * sp.vol, 22, 18); tone(d, t + 0.34, 0.24, 'sine', 720, 660, 0.16 * sp.vol, 22, 18); },
    deerFlee: function (d, sp) { noise(d, ctx.currentTime, 0.18, 'bandpass', 900, 500, 0.35 * sp.vol); },
    wolfGrowl: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.8, 'sawtooth', 82, 65, 0.42 * sp.vol, 11, 9); },
    wolfHowl: function (d, sp) { var t = ctx.currentTime; tone(d, t, 1.6, 'sine', 420, 760, 0.16 * sp.vol, 5, 6); tone(d, t + 0.7, 1.1, 'sine', 760, 520, 0.13 * sp.vol, 5, 6); },
    wolfAttack: function (d, sp) { var t = ctx.currentTime; noise(d, t, 0.12, 'bandpass', 1300, 700, 0.45 * sp.vol); tone(d, t, 0.2, 'sawtooth', 200, 90, 0.3 * sp.vol); },
    birdChirp: function (d, sp) { var t = ctx.currentTime; for (var i = 0; i < 3; i++) tone(d, t + i * 0.14, 0.09, 'sine', 2600 + Math.random() * 900, 3200, 0.07 * sp.vol); },
    rabbitHop: function (d, sp) { noise(d, ctx.currentTime, 0.07, 'lowpass', 500, 250, 0.2 * sp.vol); },
    heartbeat: function (d, sp) { var t = ctx.currentTime; tone(d, t, 0.13, 'sine', 62, 40, 0.7); tone(d, t + 0.2, 0.11, 'sine', 55, 38, 0.5); },
    uiClick: function (d, sp) { tone(d, ctx.currentTime, 0.06, 'sine', 880, 660, 0.2); },
    invOpen: function (d, sp) { noise(d, ctx.currentTime, 0.2, 'bandpass', 1000, 1600, 0.22); },
    invClose: function (d, sp) { noise(d, ctx.currentTime, 0.16, 'bandpass', 1500, 800, 0.2); },
    gameOver: function (d, sp) { var t = ctx.currentTime; [220, 208, 196, 147].forEach(function (f, i) { tone(d, t + i * 0.32, 0.5, 'triangle', f, null, 0.35); }); },
    levelDay: function (d, sp) { var t = ctx.currentTime; [523, 659, 784].forEach(function (f, i) { tone(d, t + i * 0.11, 0.3, 'sine', f, null, 0.16); }); }
  };

  function startLoop(name, builder) {
    if (loops[name] || !ctx) return;
    var g = ctx.createGain(); g.gain.value = 0; g.connect(name === 'music' ? musicBus : sfxBus);
    loops[name] = { gain: g, nodes: null };       // register first: builders reference loops[name]
    loops[name].nodes = builder(g);
  }
  function makeNoiseLoop(filterType, freq, rate) {
    return function (dest) {
      var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = rate || 1;
      var flt = ctx.createBiquadFilter(); flt.type = filterType; flt.frequency.value = freq;
      src.connect(flt); flt.connect(dest); src.start();
      return [src];
    };
  }
  function startMusic() {
    startLoop('music', function (dest) {
      var nodes = [];
      var chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
      var idx = 0;
      function playChord() {
        if (!loops.music) return;
        var t = ctx.currentTime;
        chords[idx % chords.length].forEach(function (f) {
          var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
          var g = ctx.createGain();
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 1.2);
          g.gain.linearRampToValueAtTime(0.0001, t + 4.4);
          o.connect(g); g.connect(dest); o.start(t); o.stop(t + 4.5);
        });
        idx++;
        loops.music.timer = setTimeout(playChord, 4000);
      }
      playChord();
      return nodes;
    });
    if (loops.music) loops.music.gain.gain.value = 1; // nothing else drives the music loop gain
  }

  return {
    init: function (s) {
      if (s) { settings = Object.assign(settings, s); }
      if (!ensureCtx()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (!started) {
        started = true;
        loadAllSamples();          // recorded loops start from maybeStartLoops() as they decode
        maybeStartLoops();
        setTimeout(function () {   // safety net: synth loops if a recording never resolves
          LOOP_NAMES.forEach(function (n) {
            if (!loops[n] && !buffers[n]) sampleState[n] = 'failed';
          });
          maybeStartLoops();
        }, 6000);
      }
      applyVolumes();
    },
    setSettings: function (s) { settings = Object.assign(settings, s); applyVolumes(); },
    setMuted: function (m) { settings.muted = m; applyVolumes(); },
    isMuted: function () { return settings.muted; },
    setListener: function (x, z, angle) { listener = { x: x, z: z, angle: angle }; },
    play: function (name, opts) {
      if (!ctx || settings.muted) return;
      if (LOOP_NAMES.indexOf(name) >= 0) return; // ambience/music are loops, driven by update()
      var sp = spatial(opts || {});
      if (!sp) return;
      if (buffers[name] && playSample(name, sp)) return; // recorded sample first
      var fn = PLAYERS[name];                            // synthesized fallback
      if (!fn) return;
      fn(out(sp), sp);
    },
    /* Called every frame by the game: drives ambience levels + timed ambient events. */
    update: function (dt, state) {
      if (!ctx || !started) return;
      env = state;
      if (loops.wind) loops.wind.gain.gain.setTargetAtTime(buffers.wind ? 0.10 + (state.windLevel || 0) * 0.12 : 0.035 + (state.windLevel || 0) * 0.05, ctx.currentTime, 0.6);
      if (loops.water) loops.water.gain.gain.setTargetAtTime((state.waterLevel || 0) * (buffers.water ? 0.5 : 0.24), ctx.currentTime, 0.4);
      if (loops.crickets) loops.crickets.gain.gain.setTargetAtTime(state.isNight ? (buffers.crickets ? 0.13 : 0.028) : 0, ctx.currentTime, 0.8);
      if (loops.campfire) loops.campfire.gain.gain.setTargetAtTime((state.fireLevel || 0) * 0.55, ctx.currentTime, 0.3);
      cricketTimer -= dt;
      crackleTimer -= dt;
      chirpTimer -= dt;
      heartbeatTimer -= dt;
      if (!loops.campfire && state.fireLevel > 0.03 && crackleTimer <= 0) { // synth campfire pops (fallback only), louder when close
        crackleTimer = 0.1 + Math.random() * 0.3;
        var g = out({ vol: state.fireLevel * 0.5, pan: 0 });
        noise(g, ctx.currentTime, 0.05 + Math.random() * 0.05, 'bandpass', 1800 + Math.random() * 1500, 700, 0.6);
      }
      if (!state.isNight && chirpTimer <= 0) {
        chirpTimer = 2.5 + Math.random() * 5;
        this.play('birdChirp', { vol: 0.8 });
      }
      if (state.lowHealth && heartbeatTimer <= 0) {
        heartbeatTimer = 0.95;
        this.play('heartbeat');
      }
    }
  };
})();
