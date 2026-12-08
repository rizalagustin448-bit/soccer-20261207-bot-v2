/* Super Cup Soccer v2 — ai.js
   The brains of the other 13 players: support runs, pressing, marking,
   shooting decisions, and a diving goalkeeper who reads the shot. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function aiInput(p, match, dt) {
    var ball = match.ball;
    var team = p.teamId === match.home.id ? match.home : match.away;
    var opp = p.teamId === match.home.id ? match.away : match.home;
    var diff = match.difficulty;
    var input = { x: 0, y: 0, sprint: false };
    var myGoalX = team.attackingRight ? SCS.CONFIG.pitch.x : SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w;
    var oppGoalX = team.attackingRight ? SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w : SCS.CONFIG.pitch.x;
    var oppGoalY = SCS.CONFIG.pitch.y + SCS.CONFIG.pitch.h / 2;
    var ballX = ball.x, ballY = ball.y;
    var myTeamHasBall = ball.owner && ball.owner.teamId === p.teamId;
    var iHaveBall = ball.owner === p;

    if (p.isKeeper) return keeperInput(p, match, ball, myGoalX, diff);

    if (iHaveBall) {
      // Dribble toward the opponent goal; shoot when close, pass when pressed.
      var dGoal = U.dist(p.x, p.y, oppGoalX, oppGoalY);
      var nearestOpp = nearestOpponent(p, opp);
      if (dGoal < 230 && Math.random() < 0.03 * diff.aiShot) {
        match.tryShoot(p, oppGoalX, oppGoalY + (Math.random() - 0.5) * 90);
        return input;
      }
      if (nearestOpp && U.dist(p.x, p.y, nearestOpp.x, nearestOpp.y) < 34 && Math.random() < 0.05) {
        var mate = bestPassTarget(p, team, oppGoalX);
        if (mate) { SCS.physics.passTo(ball, p, mate, Math.random() < 0.3); return input; }
      }
      var ang = U.angleTo(p.x, p.y, oppGoalX, oppGoalY);
      // Curve away from the nearest defender.
      if (nearestOpp) {
        var away = U.angleTo(nearestOpp.x, nearestOpp.y, p.x, p.y);
        ang = ang * 0.7 + away * 0.3;
      }
      input.x = Math.cos(ang); input.y = Math.sin(ang);
      input.sprint = dGoal > 320 && p.stamina > 30;
      return input;
    }

    if (myTeamHasBall) {
      // Support run: push upfield into space ahead of the ball. The push
      // distance follows the team mentality (keys 1/2/3 switch it live).
      var dir = team.attackingRight ? 1 : -1;
      var push = (match.mentality ? match.mentality.push : 130);
      var tx = U.clamp(p.homeX + dir * push, SCS.CONFIG.pitch.x + 30, SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w - 30);
      var ty = p.homeY + (ballY - p.homeY) * 0.25;
      return moveToward(p, tx, ty, 0.55);
    }

    // Defending: closest outfield player presses the ball, others mark / hold shape.
    var presser = closestOutfield(team, ballX, ballY);
    if (presser === p) {
      var pressChance = diff.aiPress;
      if (Math.random() < pressChance) {
        input = moveToward(p, ballX, ballY, 1.0);
        input.sprint = U.dist(p.x, p.y, ballX, ballY) > 120 && p.stamina > 25;
        // Slide tackle when in range and the ball carrier is close.
        if (ball.owner && U.dist(p.x, p.y, ball.owner.x, ball.owner.y) < SCS.PHYSICS.tackleRange && p.slideCd <= 0) {
          match.tryTackle(p);
        }
      } else {
        input = moveToward(p, (p.homeX + ballX) / 2, (p.homeY + ballY) / 2, 0.6);
      }
      return input;
    }
    // Everyone else: hold a goal-side position between ball and own goal.
    // Second presser: when the ball is deep in our third, the next-nearest
    // outfield player joins the press instead of holding shape.
    var myThird = team.attackingRight
      ? ballX < SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w * 0.33
      : ballX > SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w * 0.67;
    if (myThird && Math.random() < diff.aiPress * 0.7) {
      var second = secondClosestOutfield(team, presser, ballX, ballY);
      if (second === p) return moveToward(p, ballX, ballY, 0.95);
    }
    var gx = U.lerp(myGoalX, ballX, 0.45);
    var gy = U.lerp(SCS.CONFIG.pitch.y + SCS.CONFIG.pitch.h / 2, ballY, 0.45);
    var hx = U.lerp(p.homeX, gx, 0.6);
    var hy = U.lerp(p.homeY, gy, 0.6);
    return moveToward(p, hx, hy, 0.6);
  }

  function secondClosestOutfield(team, exclude, x, y) {
    var best = null, bd = 1e9;
    team.players.forEach(function (p) {
      if (p.isKeeper || p === exclude) return;
      var d = U.dist(p.x, p.y, x, y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  // Corner routine: the taker whips it to the far post, two attackers crash
  // the six-yard box and the keeper comes for it if it hangs in the air.
  function cornerRoutine(match, taker) {
    var team = match.teamOf(taker);
    var gx = team.attackingRight ? SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w : SCS.CONFIG.pitch.x;
    var gy = SCS.CONFIG.pitch.y + SCS.CONFIG.pitch.h / 2;
    var farPost = gy + (taker.y < gy ? 52 : -52);
    var crashers = team.players.filter(function (p) { return p.role === 'FW' || p.role === 'MF'; });
    crashers.forEach(function (p, i) {
      p.homeX = gx + (team.attackingRight ? -70 - i * 26 : 70 + i * 26);
      p.homeY = gy + (i % 2 ? -34 : 30);
    });
    return { targetX: gx, targetY: farPost };
  }

  function keeperInput(p, match, ball, myGoalX, diff) {
    var input = { x: 0, y: 0, sprint: false };
    var pitch = SCS.CONFIG.pitch;
    var cy = pitch.y + pitch.h / 2;
    var ballComing = (myGoalX < pitch.x + pitch.w / 2) ? ball.vx < -2 : ball.vx > 2;
    var danger = U.dist(ball.x, ball.y, myGoalX, cy) < 420;
    var targetX = myGoalX + (myGoalX < pitch.x + pitch.w / 2 ? 16 : -16);
    var targetY = cy + U.clamp((ball.y - cy) * 0.55, -60, 60);
    if (danger && ballComing) {
      // Rush out slightly and track the ball line.
      targetX = myGoalX + (myGoalX < pitch.x + pitch.w / 2 ? 34 : -34);
      targetY = U.clamp(ball.y, cy - 74, cy + 74);
    }
    input = moveToward(p, targetX, targetY, 0.9);
    // Dive when a shot is flying at the goal.
    if (ball.owner === null && danger && ballComing && p.diveT <= 0) {
      var eta = Math.abs((myGoalX - ball.x) / (ball.vx || 1));
      var predictedY = ball.y + ball.vy * eta;
      if (Math.abs(predictedY - cy) < SCS.CONFIG.goalWidth / 2 + 10 && eta < 0.6) {
        if (Math.random() < diff.keeper) {
          p.diveT = 0.55;
          p.diveDir = predictedY > p.y ? 1 : -1;
          p.vy = p.diveDir * SCS.PHYSICS.keeperDiveSpeed;
          p.vx = (myGoalX < pitch.x + pitch.w / 2 ? -1 : 1) * 1.5;
          match.keeperDove = true;
        }
      }
    }
    // Keeper with the ball: distribute upfield after a short hold.
    if (ball.owner === p) {
      p.holdT = (p.holdT || 0) + 1;
      if (p.holdT > 70) {
        var team = p.teamId === match.home.id ? match.home : match.away;
        var mate = bestPassTarget(p, team, team.attackingRight ? pitch.x + pitch.w : pitch.x);
        if (mate) SCS.physics.passTo(ball, p, mate, false);
        p.holdT = 0;
      }
    }
    return input;
  }

  function moveToward(p, tx, ty, speedMul) {
    var d = U.dist(p.x, p.y, tx, ty);
    if (d < 6) return { x: 0, y: 0, sprint: false };
    var a = U.angleTo(p.x, p.y, tx, ty);
    return { x: Math.cos(a) * speedMul, y: Math.sin(a) * speedMul, sprint: d > 160 && p.stamina > 30 };
  }

  function nearestOpponent(p, oppTeam) {
    var best = null, bd = 1e9;
    oppTeam.players.forEach(function (o) {
      var d = U.dist(p.x, p.y, o.x, o.y);
      if (d < bd) { bd = d; best = o; }
    });
    return best;
  }

  function closestOutfield(team, x, y) {
    var best = null, bd = 1e9;
    team.players.forEach(function (p) {
      if (p.isKeeper) return;
      var d = U.dist(p.x, p.y, x, y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  function bestPassTarget(passer, team, attackGoalX) {
    var best = null, bestScore = -1e9;
    team.players.forEach(function (m) {
      if (m === passer || m.isKeeper) return;
      var forward = (attackGoalX > passer.x) ? (m.x - passer.x) : (passer.x - m.x);
      var d = U.dist(passer.x, passer.y, m.x, m.y);
      if (d < 40 || d > 420) return;
      var score = forward * 1.4 - d * 0.4 + Math.random() * 60;
      if (score > bestScore) { bestScore = score; best = m; }
    });
    return best;
  }

  // Penalty shootout AI: pick a corner, sometimes the keeper reads it.
  function shootoutShot(taker, keeperSkill) {
    var corners = [-1, -0.55, 0, 0.55, 1];
    var pick = corners[Math.floor(Math.random() * corners.length)];
    var keeperReads = Math.random() < keeperSkill * 0.55;
    var keeperPick = keeperReads ? pick : corners[Math.floor(Math.random() * corners.length)];
    var scored = Math.abs(pick - keeperPick) > 0.4 || Math.random() < 0.18;
    return { target: pick, keeperPick: keeperPick, scored: scored };
  }

  SCS.ai = {
    aiInput: aiInput,
    keeperInput: keeperInput,
    moveToward: moveToward,
    nearestOpponent: nearestOpponent,
    closestOutfield: closestOutfield,
    secondClosestOutfield: secondClosestOutfield,
    bestPassTarget: bestPassTarget,
    cornerRoutine: cornerRoutine,
    shootoutShot: shootoutShot,
  };
})();
