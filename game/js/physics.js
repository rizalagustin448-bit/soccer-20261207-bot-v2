/* Super Cup Soccer v2 — physics.js
   Ball and player movement: friction (rain makes the ball skid further),
   wall/post bounces, player-ball control, tackles and keeper saves. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function makeBall() {
    var p = SCS.CONFIG.pitch;
    return {
      x: p.x + p.w / 2, y: p.y + p.h / 2,
      vx: 0, vy: 0, z: 0, vz: 0,   // z = height above ground (shots rise)
      owner: null,                  // player currently dribbling
      lastTouch: null,
      lastTouchTeam: null,
      spin: 0,
      curve: 0,                 // Magnus curve applied to the next flight
      inPlay: true,
      outKind: null,                // 'goal' | 'corner' | 'goalkick' | 'throw' | 'freekick'
    };
  }

  function resetBall(ball, cx, cy) {
    var p = SCS.CONFIG.pitch;
    ball.x = cx !== undefined ? cx : p.x + p.w / 2;
    ball.y = cy !== undefined ? cy : p.y + p.h / 2;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.owner = null; ball.inPlay = true; ball.outKind = null; ball.spin = 0; ball.curve = 0;
  }

  function stepBall(ball, weather, dt) {
    var P = SCS.PHYSICS;
    var friction = P.ballFriction * weather.friction;
    if (ball.owner) {
      // Dribbling: ball glued slightly ahead of its owner.
      var o = ball.owner;
      var face = (o.facing === undefined || isNaN(o.facing)) ? 0 : o.facing;
      ball.x = o.x + Math.cos(face) * 16;
      ball.y = o.y + Math.sin(face) * 16;
      ball.vx = 0; ball.vy = 0;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.pow(friction, dt);
    ball.vy *= Math.pow(friction, dt);
    // Magnus effect: a spinning shot curves in flight.
    if (ball.curve) {
      var perp = Math.atan2(ball.vy, ball.vx) + Math.PI / 2;
      var curveForce = ball.curve * 0.06 * dt;
      ball.vx += Math.cos(perp) * curveForce;
      ball.vy += Math.sin(perp) * curveForce;
      ball.curve *= Math.pow(0.985, dt);
      if (Math.abs(ball.curve) < 0.05) ball.curve = 0;
    }
    ball.spin += Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * dt * 0.12;
    if (Math.abs(ball.vx) < 0.08) ball.vx = 0;
    if (Math.abs(ball.vy) < 0.08) ball.vy = 0;
    // Height arc: shots rise, then fall back to the ground.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 0.55 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
    bounceWalls(ball);
  }

  function bounceWalls(ball) {
    var P = SCS.PHYSICS, pitch = SCS.CONFIG.pitch;
    var goalTop = pitch.y + pitch.h / 2 - SCS.CONFIG.goalWidth / 2;
    var goalBot = pitch.y + pitch.h / 2 + SCS.CONFIG.goalWidth / 2;
    var inMouth = ball.y > goalTop && ball.y < goalBot;
    // End lines: only the posts bounce the ball. A ball crossing the line
    // outside the mouth (or over the bar, z >= 26) goes out of play and the
    // match engine awards a corner, goal kick or goal — so never clamp x here.
    if (ball.x < pitch.x) {
      if (Math.abs(ball.y - goalTop) < 12 || Math.abs(ball.y - goalBot) < 12) {
        ball.x = pitch.x; ball.vx = Math.abs(ball.vx) * P.ballBounce; SCS.audio.post();
      }
    }
    if (ball.x > pitch.x + pitch.w) {
      if (Math.abs(ball.y - goalTop) < 12 || Math.abs(ball.y - goalBot) < 12) {
        ball.x = pitch.x + pitch.w; ball.vx = -Math.abs(ball.vx) * P.ballBounce; SCS.audio.post();
      }
    }
    // Top / bottom touchlines bounce softly (keeps play flowing in arcade mode).
    if (ball.y < pitch.y) { ball.y = pitch.y; ball.vy = Math.abs(ball.vy) * P.ballBounce; }
    if (ball.y > pitch.y + pitch.h) { ball.y = pitch.y + pitch.h; ball.vy = -Math.abs(ball.vy) * P.ballBounce; }
    // Safety net: a ball that somehow flies far out is pulled back in play.
    if (ball.x < pitch.x - 120 || ball.x > pitch.x + pitch.w + 120) {
      ball.x = U.clamp(ball.x, pitch.x - 120, pitch.x + pitch.w + 120);
      ball.vx *= -0.4;
    }
  }

  function stepPlayer(p, input, weather, dt) {
    var P = SCS.PHYSICS;
    var max = p.speed * (input.sprint && p.stamina > 0 ? P.sprintMultiplier : 1);
    var ax = input.x * P.playerAccel, ay = input.y * P.playerAccel;
    p.vx += ax * dt; p.vy += ay * dt;
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (sp > max) { p.vx = p.vx / sp * max; p.vy = p.vy / sp * max; }
    if (input.x === 0 && input.y === 0) { p.vx *= Math.pow(0.82, dt); p.vy *= Math.pow(0.82, dt); }
    if (input.x !== 0 || input.y !== 0) p.facing = Math.atan2(input.y, input.x);
    // Sliding tackle: burst of speed in the facing direction.
    if (p.slideT > 0) {
      p.slideT -= dt / 60;
      p.vx += Math.cos(p.facing || 0) * 0.9 * dt;
      p.vy += Math.sin(p.facing || 0) * 0.9 * dt;
    }
    if (p.slideCd > 0) p.slideCd -= dt / 60;
    if (p.diveT > 0) p.diveT -= dt / 60;
    p.x += p.vx * dt; p.y += p.vy * dt;
    // Stay inside the pitch (keepers may step a little into the goal).
    var pitch = SCS.CONFIG.pitch, m = 14;
    p.x = U.clamp(p.x, pitch.x - (p.isKeeper ? 26 : m), pitch.x + pitch.w + (p.isKeeper ? 26 : m));
    p.y = U.clamp(p.y, pitch.y - m, pitch.y + pitch.h + m);
    // Sprint drains stamina, resting restores it.
    var cfg = SCS.CONFIG;
    if (input.sprint && (input.x !== 0 || input.y !== 0) && p.stamina > 0) {
      p.stamina = Math.max(0, p.stamina - cfg.sprintDrain * dt / 60);
    } else {
      p.stamina = Math.min(cfg.maxStamina, p.stamina + cfg.sprintRegen * dt / 60);
    }
  }

  // Separate overlapping players so the pack does not collapse into one dot.
  function separatePlayers(all) {
    for (var i = 0; i < all.length; i++) {
      for (var j = i + 1; j < all.length; j++) {
        var a = all[i], b = all[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        var min = SCS.CONFIG.playerRadius * 1.5;
        if (d > 0.01 && d < min) {
          var push = (min - d) / 2;
          var nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  // A free ball within reach is trapped by the nearest player.
  function trapBall(ball, all) {
    if (ball.owner || !ball.inPlay) return null;
    var best = null, bd = 1e9;
    all.forEach(function (p) {
      if (p.slideT > 0) return;
      var d = U.dist(p.x, p.y, ball.x, ball.y);
      if (d < bd) { bd = d; best = p; }
    });
    var speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (best && bd < SCS.CONFIG.playerRadius + 13 && (speed < 6.5 || best.isKeeper)) {
      ball.owner = best; best.hasBall = true;
      ball.lastTouch = best; ball.lastTouchTeam = best.teamId;
      ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
      return best;
    }
    return null;
  }

  function kickBall(ball, from, angle, power, lift) {
    var P = SCS.PHYSICS;
    var sp = U.clamp(power, 2, P.maxBallSpeed);
    ball.owner = null;
    if (from) { from.hasBall = false; ball.lastTouch = from; ball.lastTouchTeam = from.teamId; }
    ball.vx = Math.cos(angle) * sp;
    ball.vy = Math.sin(angle) * sp;
    ball.z = 0;
    ball.vz = lift ? lift : 0;
    ball.inPlay = true;
  }

  function shootAt(ball, shooter, tx, ty, power) {
    var P = SCS.PHYSICS;
    var ang = U.angleTo(ball.x, ball.y, tx, ty);
    // Aim error shrinks with the shooter's shooting attribute.
    var err = (Math.random() - 0.5) * (0.34 - shooter.shoot * 0.045);
    kickBall(ball, shooter, ang + err, power !== undefined ? power : P.shotPower, 3.2 + Math.random() * 1.6);
    // A finesse shot bends: give the ball a little curve away from the keeper.
    ball.curve = (Math.random() - 0.5) * 2.4;
    shooter.shots++;
    SCS.audio.kick(0.9);
  }

  function passTo(ball, passer, mate, through) {
    var P = SCS.PHYSICS;
    var tx = mate.x + (through ? mate.vx * 14 : 0);
    var ty = mate.y + (through ? mate.vy * 14 : 0);
    var ang = U.angleTo(ball.x, ball.y, tx, ty);
    var d = U.dist(ball.x, ball.y, tx, ty);
    var power = U.clamp(d * 0.055 + (through ? P.throughPower * 0.4 : P.passPower * 0.35), 4, P.maxBallSpeed);
    kickBall(ball, passer, ang, power, through ? 1.2 : 0);
    passer.passes++;
    SCS.audio.pass();
  }

  SCS.physics = {
    makeBall: makeBall,
    resetBall: resetBall,
    stepBall: stepBall,
    stepPlayer: stepPlayer,
    separatePlayers: separatePlayers,
    trapBall: trapBall,
    kickBall: kickBall,
    shootAt: shootAt,
    passTo: passTo,
  };
})();
