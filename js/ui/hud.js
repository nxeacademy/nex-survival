'use strict';
/* HUD: stat bars, inventory chips, day/time label, toast + objective
   banners and the contextual interact hint. Pure rendering — all state
   lives on GAME.Player.data / GAME.S.
   FEATURES PASS: the bars were set straight from raw state every call
   (width could go negative / over 100 when damage or starvation pushed
   a stat out of range mid-frame, and there were no numeric readouts).
   Now every value is clamped 0..100, the DISPLAYED value eases toward
   the real one (time-based smoothing, so drains and hits read as a
   smooth slide instead of a jump), each bar shows its number, and a
   stat under 25% puts its row into a pulsing low-warning state. */
window.GAME = window.GAME || {};

GAME.HUD = (function () {
  var $ = GAME.$;

  /* Smoothed display values + the clock for the easing step. */
  var disp = { hp: null, st: null, hu: null };
  var lastT = 0;
  var SMOOTH_RATE = 110; // stat-points per second the bar can travel

  function clampStat(v) { return Math.max(0, Math.min(100, v || 0)); }

  function stepDisplay(key, target) {
    if (disp[key] === null) { disp[key] = target; return target; }
    var now = performance.now();
    var dt = lastT ? Math.min(0.25, (now - lastT) / 1000) : 0.016;
    var maxStep = SMOOTH_RATE * dt;
    var diff = target - disp[key];
    if (Math.abs(diff) <= Math.max(maxStep, 0.4)) disp[key] = target;
    else disp[key] += Math.sign(diff) * maxStep;
    return disp[key];
  }

  function paintBar(fillId, valId, rowId, shown, real) {
    var fill = $(fillId);
    fill.style.width = shown.toFixed(1) + '%';
    $(valId).textContent = Math.round(real);
    $(rowId).classList.toggle('low', real < 25);
  }

  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.style.opacity = 1;
    clearTimeout(toast._h);
    toast._h = setTimeout(function () { t.style.opacity = 0; }, ms || 2200);
  }
  function objective(msg, ms) {
    var o = $('objective'); o.textContent = msg; o.classList.remove('hidden'); o.style.opacity = 1;
    clearTimeout(objective._h);
    objective._h = setTimeout(function () { o.style.opacity = 0; setTimeout(function () { o.classList.add('hidden'); }, 500); }, ms || 6000);
  }
  function setHint(hint) {
    var hintEl = $('interactHint');
    hintEl.textContent = hint;
    hintEl.classList.toggle('hidden', !hint);
  }
  /* Channelled-action progress (planting, drinking): label + 0..1
     fraction, or null to hide. Owned by systems/planting.js and
     systems/fieldcraft.js; rendered here so both share one widget. */
  function channel(label, frac) {
    var w = $('channelWrap');
    if (!w) return;
    if (frac === null || frac === undefined) { w.classList.add('hidden'); return; }
    w.classList.remove('hidden');
    $('channelLabel').textContent = label;
    $('channelBar').style.width = Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%';
  }
  function update() {
    var player = GAME.Player.data;
    var tod = GAME.S.tod;
    var hp = clampStat(player.hp), st = clampStat(player.stamina), hu = clampStat(player.hunger);
    paintBar('hpBar', 'hpVal', 'rowHp', stepDisplay('hp', hp), hp);
    paintBar('stBar', 'stVal', 'rowSt', stepDisplay('st', st), st);
    paintBar('huBar', 'huVal', 'rowHu', stepDisplay('hu', hu), hu);
    lastT = performance.now();
    var inv = player.inv;
    $('invWood').textContent = inv.wood;
    $('invStone').textContent = inv.stone;
    $('invFood').textContent = inv.rawMeat + inv.cookedMeat;
    $('invBerries').textContent = inv.berries;
    if ($('invSaplings')) $('invSaplings').textContent = inv.saplings || 0;
    if ($('invPlanted')) $('invPlanted').textContent = inv.planted || 0;
    if ($('invSwordState') && GAME.Equipment) $('invSwordState').textContent = GAME.Equipment.stateLabel();
    $('dayLabel').textContent = 'Day ' + GAME.S.day;
    var h = GAME.Sky.hours(tod);
    var phase = GAME.Sky.isNight(tod) ? '☾ Night' : (h < 11 ? '☀ Morning' : h < 17 ? '☀ Day' : '🌇 Evening');
    $('timeLabel').textContent = GAME.Sky.fmtTime(tod) + ' · ' + phase + ' · Clear';
  }

  return { toast: toast, objective: objective, setHint: setHint, channel: channel, update: update };
})();
