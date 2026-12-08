/* Super Cup Soccer v2 — render.js
   Every pixel on the canvas: the striped pitch with marked areas, goals and
   nets, two readable kits, a ball that reads at speed, the animated crowd,
   rain, floodlights at night, confetti, screen shake and the goal banner. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowdSeed = [];
    for (var i = 0; i < 420; i++) this.crowdSeed.push({ x: Math.random(), y: Math.random(), c: Math.random(), ph: Math.random() * 6.28 });
    this.raindrops = [];
    for (var j = 0; j < 300; j++) this.raindrops.push({ x: Math.random() * 1280, y: Math.random() * 720, s: 6 + Math.random() * 8 });
    this.confetti = [];
    this.time = 0;
  }

  Renderer.prototype.burstConfetti = function (x, y, n) {
    var colors = ['#ffd94d', '#ff5a5a', '#5ad1ff', '#7dff8a', '#ff9ff3', '#ffffff'];
    for (var i = 0; i < (n || 120); i++) {
      this.confetti.push({
        x: x, y: y, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 2,
        c: colors[i % colors.length], s: 4 + Math.random() * 5, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
      });
    }
  };

  Renderer.prototype.updateConfetti = function (dt) {
    for (var i = this.confetti.length - 1; i >= 0; i--) {
      var c = this.confetti[i];
      c.vy += 0.22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y > 740) this.confetti.splice(i, 1);
    }
  };

  Renderer.prototype.draw = function (game) {
    var ctx = this.ctx;
    this.time += 1 / 60;
    ctx.save();
    if (game.match && game.match.shake > 0) {
      var s = game.match.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    this.drawSky(game);
    this.drawCrowd(game);
    this.drawPitch(game);
    if (game.match) {
      this.drawGoals(game);
      this.drawPlayers(game);
      this.drawBall(game);
      if (game.weather && game.weather.rain > 0) this.drawRain(game);
      this.updateConfetti(1);
      this.drawConfetti();
      if (game.stadium && game.stadium.night) this.drawFloodlights(game);
    }
    ctx.restore();
  };

  Renderer.prototype.drawSky = function (game) {
    var ctx = this.ctx;
    var sky = game.weather ? game.weather.sky : '#79c4ef';
    var g = ctx.createLinearGradient(0, 0, 0, 110);
    g.addColorStop(0, sky);
    g.addColorStop(1, '#0d7a2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 110);
    // Stadium roofline.
    ctx.fillStyle = 'rgba(10, 40, 20, 0.85)';
    ctx.fillRect(0, 78, 1280, 18);
    ctx.fillStyle = 'rgba(255, 217, 77, 0.9)';
    for (var x = 20; x < 1280; x += 90) ctx.fillRect(x, 82, 46, 5);
    if (game.stadium && game.stadium.night) {
      ctx.fillStyle = '#fff8d0';
      for (var i = 0; i < 26; i++) {
        var sx = (i * 137) % 1280, sy = (i * 53) % 60 + 6;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 2 + i);
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    }
  };

  Renderer.prototype.drawCrowd = function (game) {
    var ctx = this.ctx;
    var excitement = game.match ? game.match.excitement() : 0.3;
    var bounce = excitement > 0.7 ? Math.sin(this.time * 9) * 2.2 : Math.sin(this.time * 2) * 0.6;
    // The Mexican wave: a travelling hump of standing fans sweeps the stand.
    var waveX = ((this.time * 260) % 1500) - 110;
    // Top stand.
    ctx.fillStyle = '#12351f';
    ctx.fillRect(0, 0, 1280, 78);
    // Bottom stand strip.
    ctx.fillStyle = '#0e2c19';
    ctx.fillRect(0, 700, 1280, 20);
    for (var i = 0; i < this.crowdSeed.length; i++) {
      var s = this.crowdSeed[i];
      var palette = ['#ff5a5a', '#5ad1ff', '#ffd94d', '#ffffff', '#ff9ff3', '#7dff8a', '#ffa94d'];
      ctx.fillStyle = palette[Math.floor(s.c * palette.length)];
      var cx = 8 + s.x * 1264;
      var waveLift = Math.max(0, 26 - Math.abs(cx - waveX) * 0.22);
      var cy = 12 + s.y * 58 + (s.c > 0.92 ? bounce : 0) - waveLift;
      ctx.fillRect(cx, cy, 5, 6);
      // Waving arms when the crowd is excited.
      if (excitement > 0.7 && s.c > 0.85) {
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(cx - 2, cy - 4 + Math.sin(this.time * 10 + s.ph) * 2, 2, 4);
        ctx.fillRect(cx + 5, cy - 4 + Math.cos(this.time * 10 + s.ph) * 2, 2, 4);
      }
    }
    // Advertising boards between stand and pitch.
    var ads = ['SUPER CUP', 'GOAL COLA', 'PIXEL BOOTS', 'TURBO ENERGY', 'STAR SPORTS', 'MEGA KICKS'];
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    for (var b = 0; b < 6; b++) {
      ctx.fillStyle = b % 2 ? '#f2f2f2' : '#ffd94d';
      ctx.fillRect(40 + b * 210, 84, 190, 12);
      ctx.fillStyle = b % 2 ? '#12351f' : '#7a4d00';
      ctx.fillText(ads[b], 135 + b * 210, 93);
    }
  };

  Renderer.prototype.drawPitch = function (game) {
    var ctx = this.ctx, p = SCS.CONFIG.pitch;
    // Mowing stripes.
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#0f8a35' : '#0b7a2c';
      ctx.fillRect(p.x + (i * p.w) / 10, p.y, p.w / 10, p.h);
    }
    // Wet sheen when it rains.
    if (game.weather && game.weather.rain > 0) {
      ctx.fillStyle = 'rgba(160, 200, 255, 0.08)';
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Halfway line + centre circle + spot.
    ctx.beginPath(); ctx.moveTo(p.x + p.w / 2, p.y); ctx.lineTo(p.x + p.w / 2, p.y + p.h); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 78, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, 6.2832); ctx.fill();
    // Penalty boxes, six-yard boxes, arcs, spots — both ends.
    var self = this;
    [0, 1].forEach(function (side) {
      var x0 = side === 0 ? p.x : p.x + p.w;
      var dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 168), p.y + 96, 168, p.h - 192);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), p.y + 178, 62, p.h - 356);
      ctx.beginPath(); ctx.arc(x0 + dir * 118, p.y + p.h / 2, 4, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(x0 + dir * 168, p.y + p.h / 2, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93); ctx.stroke();
      // Corner arcs.
      var cy = side === 0 ? p.y : p.y;
      ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x + p.w, p.y, 16, Math.PI / 2, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y + p.h, 16, -Math.PI / 2, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x + p.w, p.y + p.h, 16, Math.PI, Math.PI * 1.5); ctx.stroke();
    });
  };

  Renderer.prototype.drawGoals = function (game) {
    var ctx = this.ctx, p = SCS.CONFIG.pitch;
    var d = SCS.CONFIG.goalDepth, w = SCS.CONFIG.goalWidth;
    var cy = p.y + p.h / 2;
    [[p.x, -1], [p.x + p.w, 1]].forEach(function (g) {
      var gx = g[0], dir = g[1];
      // Net (behind the line).
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + dir * d), cy - w / 2, d, w);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (var i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(gx + dir * (i * d / 4), cy - w / 2); ctx.lineTo(gx + dir * (i * d / 4), cy + w / 2); ctx.stroke();
      }
      for (var j = 0; j <= 6; j++) {
        ctx.beginPath(); ctx.moveTo(gx, cy - w / 2 + (j * w) / 6); ctx.lineTo(gx + dir * d, cy - w / 2 + (j * w) / 6); ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(gx, cy - w / 2); ctx.lineTo(gx, cy + w / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx, cy - w / 2); ctx.lineTo(gx + dir * d, cy - w / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx, cy + w / 2); ctx.lineTo(gx + dir * d, cy + w / 2); ctx.stroke();
    });
  };

  Renderer.prototype.drawPlayers = function (game) {
    var match = game.match;
    var all = match.allPlayers().slice();
    // Draw sorted by y so nearer players overlap correctly.
    all.sort(function (a, b) { return a.y - b.y; });
    var self = this;
    all.forEach(function (p) { self.drawPlayer(game, p); });
  };

  Renderer.prototype.drawPlayer = function (game, p) {
    var ctx = this.ctx;
    var team = p.teamId === game.match.home.id ? game.match.home : game.match.away;
    var r = SCS.CONFIG.playerRadius;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.85, r * 0.9, r * 0.35, 0, 0, 6.2832); ctx.fill();
    // Sliding tackle pose: stretched body.
    var stretch = p.slideT > 0 ? 1.35 : 1;
    // Kit body.
    ctx.fillStyle = team.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill(); ctx.stroke();
    // Shorts stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(p.x - r * 0.55, p.y + r * 0.28, r * 1.1, 3);
    // Head.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.55, r * 0.42, 0, 6.2832); ctx.fill();
    // Hair.
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.72, r * 0.4, Math.PI, 0); ctx.fill();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.number), p.x, p.y + 5);
    // Keeper gloves.
    if (p.isKeeper) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(p.x - r * 0.8, p.y + r * 0.3, 4, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + r * 0.8, p.y + r * 0.3, 4, 0, 6.2832); ctx.fill();
      if (p.diveT > 0) {
        ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + p.diveDir * 26); ctx.stroke();
      }
    }
    // Controlled player: ring + arrow.
    if (p.isUser && game.mode !== 'menu') {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 6 + Math.sin(this.time * 6) * 2, 0, 6.2832); ctx.stroke();
      // Stamina arc around the controlled player: green to red as legs tire.
      var frac = p.stamina / 100;
      ctx.strokeStyle = frac > 0.5 ? '#37d67a' : (frac > 0.25 ? '#ffd94d' : '#ff5a5a');
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 11, -Math.PI / 2, -Math.PI / 2 + frac * 6.2832); ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 22);
      ctx.lineTo(p.x - 7, p.y - r - 12);
      ctx.lineTo(p.x + 7, p.y - r - 12);
      ctx.closePath(); ctx.fill();
      // Name tag.
      ctx.font = 'bold 11px Trebuchet MS, sans-serif';
      ctx.fillStyle = 'rgba(4,18,10,0.85)';
      var w = ctx.measureText(p.shortName).width + 10;
      ctx.fillRect(p.x - w / 2, p.y + r + 8, w, 15);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(p.shortName, p.x, p.y + r + 19);
    }
    // Celebration: star burst above scorer.
    if (p.celebrateT > 0) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 20px Trebuchet MS, sans-serif';
      ctx.fillText('★', p.x, p.y - r - 26);
    }
  };

  Renderer.prototype.drawBall = function (game) {
    var ctx = this.ctx, ball = game.match.ball;
    var r = SCS.CONFIG.ballRadius;
    var shadowScale = 1 - U.clamp(ball.z / 90, 0, 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(ball.x, ball.y + r * 0.8, r * shadowScale, r * 0.4 * shadowScale, 0, 0, 6.2832); ctx.fill();
    var by = ball.y - ball.z;
    // Motion trail when the ball is flying.
    var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > 7) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ball.x - ball.vx * 1.6, by - ball.vy * 1.6); ctx.lineTo(ball.x, by); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ball.x, by, r, 0, 6.2832); ctx.fill(); ctx.stroke();
    // Pentagon patches rotate with the spin.
    ctx.fillStyle = '#1c2733';
    for (var i = 0; i < 3; i++) {
      var a = ball.spin + (i * 2.094);
      ctx.beginPath(); ctx.arc(ball.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, 2.6, 0, 6.2832); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(ball.x, by, 2.6, 0, 6.2832); ctx.fill();
  };

  Renderer.prototype.drawRain = function (game) {
    var ctx = this.ctx;
    ctx.strokeStyle = 'rgba(190, 215, 255, 0.5)';
    ctx.lineWidth = 1.4;
    var n = game.weather.rain;
    for (var i = 0; i < n; i++) {
      var d = this.raindrops[i % this.raindrops.length];
      d.y += d.s; d.x += 1.5;
      if (d.y > 720) { d.y = -10; d.x = Math.random() * 1280; }
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + d.s * 1.6); ctx.stroke();
    }
  };

  Renderer.prototype.drawConfetti = function () {
    var ctx = this.ctx;
    this.confetti.forEach(function (c) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.c;
      ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
      ctx.restore();
    });
  };

  Renderer.prototype.drawFloodlights = function (game) {
    var ctx = this.ctx;
    // Visible light cones from the two floodlight masts.
    [[90, 60], [1190, 60]].forEach(function (pos) {
      var g = ctx.createLinearGradient(pos[0], pos[1], pos[0] + (pos[0] < 640 ? 260 : -260), 420);
      g.addColorStop(0, 'rgba(255, 244, 190, 0.13)');
      g.addColorStop(1, 'rgba(255, 244, 190, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(pos[0], pos[1]);
      ctx.lineTo(pos[0] + (pos[0] < 640 ? 420 : -420), 470);
      ctx.lineTo(pos[0] + (pos[0] < 640 ? 120 : -120), 470);
      ctx.closePath(); ctx.fill();
    });
    // Night vignette with bright pools under the floodlights.
    var g = ctx.createRadialGradient(640, 360, 120, 640, 360, 780);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(2,8,20,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(255, 244, 190, 0.9)';
    [[90, 60], [1190, 60]].forEach(function (pos) {
      ctx.beginPath(); ctx.arc(pos[0], pos[1], 7, 0, 6.2832); ctx.fill();
    });
  };

  SCS.Renderer = Renderer;
})();
