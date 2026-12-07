'use strict';
/* Mini-map: top-down canvas render — river, lake, village, campfires,
   entity dots (zombies red) and the player heading arrow. */
window.GAME = window.GAME || {};

GAME.Minimap = (function () {
  function draw() {
    var player = GAME.Player.data;
    var yaw = GAME.Input.yaw;
    var cv = GAME.$('minimap'), ctx = cv.getContext('2d');
    var W = cv.width, C = W / 2, range = 135, sc = C / range;
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(38,74,44,0.9)'; ctx.fillRect(0, 0, W, W);
    function px(x) { return C + (x - player.x) * sc; }
    function pz(z) { return C + (z - player.z) * sc; }
    // river
    ctx.strokeStyle = 'rgba(90,160,230,0.9)'; ctx.lineWidth = 7; ctx.beginPath();
    for (var z = player.z - range; z <= player.z + range; z += 8) {
      var rx = GAME.riverX(z);
      if (z === player.z - range) ctx.moveTo(px(rx), pz(z)); else ctx.lineTo(px(rx), pz(z));
    }
    ctx.stroke();
    // lake
    ctx.fillStyle = 'rgba(90,160,230,0.9)';
    ctx.beginPath(); ctx.arc(px(GAME.LAKE.x), pz(GAME.LAKE.z), GAME.LAKE.r * sc, 0, Math.PI * 2); ctx.fill();
    // village + campfires
    ctx.fillStyle = '#d9b380'; ctx.fillRect(px(-4) - 3, pz(-4) - 3, 6, 6);
    ctx.fillStyle = '#ff9a3c';
    GAME.World.campfires.forEach(function (f) { ctx.fillRect(px(f.x) - 2, pz(f.z) - 2, 4, 4); });
    // entities
    GAME.Entities.list.forEach(function (e) {
      if (!e.alive) return;
      ctx.fillStyle = e.kind === 'zombie' ? '#ff5147' : e.kind === 'wolf' ? '#c9c9c9' : e.kind === 'deer' ? '#e0b070' : '#ffffff';
      ctx.beginPath(); ctx.arc(px(e.x), pz(e.z), e.kind === 'zombie' ? 3 : 2, 0, Math.PI * 2); ctx.fill();
    });
    // player arrow
    ctx.save();
    ctx.translate(C, C); ctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)) + Math.PI);
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  return { draw: draw };
})();
