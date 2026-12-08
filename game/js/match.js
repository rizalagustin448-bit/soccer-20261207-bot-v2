/* Super Cup Soccer v2 — match.js
   The match engine: clock and halves, kick-offs, goals, corners, free kicks,
   throw-ins (arcade bounce), slide tackles, stamina, fouls, and the full
   statistics table (shots, passes, tackles, possession, saves, ratings). */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function Match(opts) {
    this.mode = opts.mode;
    this.home = opts.home;
    this.away = opts.away;
    this.difficulty = opts.difficulty;
    this.weather = opts.weather;
    this.stadium = opts.stadium;
    this.ball = SCS.physics.makeBall();
    this.clock = 0;                 // seconds elapsed in the half
    this.half = 1;
    this.phase = 'kickoff';         // kickoff | play | goal | corner | freekick | halftime | fulltime | paused
    this.phaseT = 0;
    this.controlled = null;         // user-controlled player
    this.scorer = null;
    this.goalSide = 0;              // +1 home scored, -1 away scored
    this.slowMo = 0;
    this.shake = 0;
    this.celebrateT = 0;
    this.keeperDove = false;
    this.knockout = !!opts.knockout; // cup / tournament ties: no draws allowed
    this.extraTime = false;         // golden-goal extra time flag
    this.lastEvent = '';
    this.possessionHome = 0;
    this.stats = { shots: 0, passes: 0, tackles: 0, saves: 0, corners: 0, fouls: 0 };
    this.events = [];
    this.timeline = [];             // match events feed for the full-time screen
    this.mentality = SCS.MENTALITIES[1]; // balanced by default
    this.subsUsed = 0;
    this.maxSubs = 3;
    this.onEvent = opts.onEvent || function () {};
    this.kickoff(true);
  }

  // Record a timeline event: match minute (a 150-second half stands for
  // 45 minutes), icon, text.
  Match.prototype.logEvent = function (icon, text) {
    var minute = Math.floor(this.clock / SCS.CONFIG.halfLengthSeconds * 45) + (this.half === 2 ? 45 : 0);
    this.timeline.push({ minute: minute, icon: icon, text: text });
  };

  // Half-time substitution: the most tired outfield player leaves, the
  // freshest bench player of the same role comes on (max 3 per match).
  Match.prototype.substitute = function (team) {
    if (this.subsUsed >= this.maxSubs || !team.bench || team.bench.length === 0) return null;
    var tired = null;
    team.players.forEach(function (p) {
      if (p.isKeeper) return;
      if (!tired || p.stamina < tired.stamina) tired = p;
    });
    if (!tired || tired.stamina > 45) return null;
    var bench = team.bench.filter(function (b) { return b.role === tired.role; });
    var sub = bench[0] || team.bench[0];
    team.bench.splice(team.bench.indexOf(sub), 1);
    var idx = team.players.indexOf(tired);
    sub.x = tired.x; sub.y = tired.y; sub.homeX = tired.homeX; sub.homeY = tired.homeY;
    sub.facing = tired.facing; sub.teamId = team.id;
    sub.stamina = 100;
    team.players[idx] = sub;
    if (this.controlled === tired) this.setControlled(sub);
    this.subsUsed++;
    this.logEvent('🔄', sub.shortName + ' on for ' + tired.shortName + ' (' + team.short + ')');
    SCS.audio.whistleDouble();
    return sub;
  };

  // Auto-subs at half time: each side replaces its most tired player.
  Match.prototype.halftimeSubs = function () {
    var a = this.substitute(this.home);
    var b = this.substitute(this.away);
    if (a || b) this.say('Half-time changes: fresh legs on for the second half.');
  };

  Match.prototype.kickoff = function (first) {
    SCS.teams.kickoffPositions(this.home, this.home.attackingRight);
    SCS.teams.kickoffPositions(this.away, this.away.attackingRight);
    SCS.physics.resetBall(this.ball);
    this.phase = 'kickoff';
    this.phaseT = 0;
    // Give the ball to a home forward at kick-off.
    var fw = this.home.players.filter(function (p) { return p.role === 'FW'; })[0];
    if (fw) { this.ball.owner = fw; fw.hasBall = true; this.ball.lastTouchTeam = this.home.id; }
    this.setControlled(this.home.players[5]);
    if (first) this.say(U.pick(SCS.COMMENTARY.kickoff).replace('{stadium}', this.stadium.name));
  };

  Match.prototype.setControlled = function (p) {
    if (this.controlled) this.controlled.isUser = false;
    this.controlled = p;
    if (p) p.isUser = true;
  };

  Match.prototype.say = function (text) {
    this.lastEvent = text;
    this.events.push({ t: this.clock, text: text });
    this.onEvent(text);
  };

  Match.prototype.allPlayers = function () {
    return this.home.players.concat(this.away.players);
  };

  Match.prototype.teamOf = function (p) {
    return p.teamId === this.home.id ? this.home : this.away;
  };

  Match.prototype.otherTeam = function (p) {
    return p.teamId === this.home.id ? this.away : this.home;
  };

  Match.prototype.update = function (dt, userInput) {
    if (this.phase === 'paused' || this.phase === 'fulltime' || this.phase === 'halftime') return;
    var step = dt;
    if (this.slowMo > 0) { this.slowMo -= dt; step = dt * 0.35; }
    if (this.phase === 'goal') {
      if (!this._shotFreeze) this.phaseT += dt;
      this.celebrateT = this.phaseT;
      this.updateCelebration(step);
      if (this.phaseT > 170) {
        // Golden goal: the celebration ends the match at once.
        if (this.extraTime) { this.endMatch(); return; }
        // After the celebration, kick off again (or end the half).
        if (this.clock >= SCS.CONFIG.halfLengthSeconds && this.half === 1) { this.startHalftime(); return; }
        if (this.clock >= SCS.CONFIG.halfLengthSeconds && this.half === 2) { this.endMatch(); return; }
        this.kickoff(false);
        this.phase = 'play';
      }
      return;
    }
    if (this.phase === 'kickoff') {
      this.phaseT += dt;
      if (this.phaseT > 50) { this.phase = 'play'; this.say('Play resumes.'); }
    }
    if (this.phase !== 'play' && this.phase !== 'corner' && this.phase !== 'freekick') return;

    this.clock += dt / 60;
    if (this.clock >= SCS.CONFIG.halfLengthSeconds) {
      if (this.half === 1) { this.startHalftime(); return; }
      this.endMatch(); return;
    }

    // Possession tracking.
    if (this.ball.owner) {
      if (this.ball.owner.teamId === this.home.id) this.possessionHome += dt / 60;
      else this.possessionHome -= 0;
    }

    // User input drives the controlled player.
    var ctrl = this.controlled;
    if (ctrl && userInput) {
      SCS.physics.stepPlayer(ctrl, userInput, this.weather, step);
      if (userInput.shootPressed) this.tryShoot(ctrl);
      if (userInput.passPressed) this.tryPass(ctrl, false);
      if (userInput.throughPressed) this.tryPass(ctrl, true);
      if (userInput.tacklePressed) this.tryTackle(ctrl);
    }

    // AI drives everyone else (and the keeper always).
    var self = this;
    this.allPlayers().forEach(function (p) {
      if (p === ctrl) return;
      var ox = p.x, oy = p.y;
      var inp = SCS.ai.aiInput(p, self, step);
      SCS.physics.stepPlayer(p, inp, self.weather, step);
      p.distance += U.dist(ox, oy, p.x, p.y) * 0.09; // px -> rough metres
    });

    // Ball physics + trapping.
    SCS.physics.stepBall(this.ball, this.weather, step);
    if (!this.ball.owner) {
      var trapper = SCS.physics.trapBall(this.ball, this.allPlayers());
      if (trapper && trapper.teamId === this.home.id) this.autoSwitch(trapper);
    }
    SCS.physics.separatePlayers(this.allPlayers());
    this.checkGoal();
    this.checkOutOfPlay();
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 0.02);
    SCS.audio.setCrowdExcitement(this.excitement());
  };

  Match.prototype.excitement = function () {
    var ball = this.ball;
    var pitch = SCS.CONFIG.pitch;
    var nearGoal = Math.min(U.dist(ball.x, ball.y, pitch.x, pitch.y + pitch.h / 2),
      U.dist(ball.x, ball.y, pitch.x + pitch.w, pitch.y + pitch.h / 2));
    var base = 0.25 + U.clamp(1 - nearGoal / 500, 0, 1) * 0.5;
    if (this.phase === 'goal') return 1;
    return base;
  };

  Match.prototype.autoSwitch = function (trapper) {
    // Switch control to the teammate who just won the ball (if user team).
    if (trapper && !trapper.isKeeper && trapper.teamId === this.home.id) this.setControlled(trapper);
  };

  Match.prototype.tryShoot = function (p) {
    if (this.ball.owner !== p || this.phase !== 'play') return;
    var team = this.teamOf(p);
    var gx = team.attackingRight ? SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w : SCS.CONFIG.pitch.x;
    var gy = SCS.CONFIG.pitch.y + SCS.CONFIG.pitch.h / 2;
    var d = U.dist(p.x, p.y, gx, gy);
    var power = SCS.PHYSICS.shotPower * U.clamp(1.15 - d / 1400, 0.7, 1.15);
    SCS.physics.shootAt(this.ball, p, gx, gy + (Math.random() - 0.5) * 70, power);
    team.shots++;
    this.stats.shots++;
    this.say(U.pick(SCS.COMMENTARY.shot));
  };

  Match.prototype.tryPass = function (p, through) {
    if (this.ball.owner !== p || this.phase !== 'play') return;
    var team = this.teamOf(p);
    var gx = team.attackingRight ? SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w : SCS.CONFIG.pitch.x;
    var mate = SCS.ai.bestPassTarget(p, team, gx);
    if (!mate) return;
    SCS.physics.passTo(this.ball, p, mate, through);
    team.passes++;
    this.stats.passes++;
    if (Math.random() < 0.25) this.say(U.pick(SCS.COMMENTARY.pass));
  };

  Match.prototype.tryTackle = function (p) {
    if (p.slideCd > 0 || this.phase !== 'play') return;
    p.slideT = 0.45; p.slideCd = SCS.PHYSICS.tackleCooldown;
    p.facing = p.facing || 0;
    var ball = this.ball;
    var opp = this.otherTeam(p);
    var carrier = ball.owner;
    if (carrier && carrier.teamId !== p.teamId && U.dist(p.x, p.y, carrier.x, carrier.y) < SCS.PHYSICS.tackleRange + 14) {
      // Clean tackle: win the ball, small foul chance on hard challenges.
      if (Math.random() < 0.12) {
        this.stats.fouls++;
        this.teamOf(p).fouls++;
        this.say('Foul! The referee waves play on after a word.');
        this.awardFreekick(opp, carrier.x, carrier.y);
        return;
      }
      ball.owner = null; carrier.hasBall = false;
      var ang = U.angleTo(carrier.x, carrier.y, p.x, p.y);
      ball.vx = Math.cos(ang) * 5; ball.vy = Math.sin(ang) * 5;
      ball.owner = p; p.hasBall = true; ball.lastTouchTeam = p.teamId;
      p.tackles++; this.teamOf(p).tackles++; this.stats.tackles++;
      SCS.audio.tackle();
      this.say(U.pick(SCS.COMMENTARY.tackle));
      if (p.teamId === this.home.id) this.setControlled(p);
    } else {
      SCS.audio.tackle();
    }
  };

  Match.prototype.checkGoal = function () {
    var ball = this.ball, pitch = SCS.CONFIG.pitch;
    if (ball.owner || !ball.inPlay || ball.z > 26) return;
    var goalTop = pitch.y + pitch.h / 2 - SCS.CONFIG.goalWidth / 2;
    var goalBot = pitch.y + pitch.h / 2 + SCS.CONFIG.goalWidth / 2;
    if (ball.y < goalTop || ball.y > goalBot) return;
    if (ball.x <= pitch.x - 6) this.registerGoal(this.away, this.home);   // away attacked left goal
    else if (ball.x >= pitch.x + pitch.w + 6) this.registerGoal(this.home, this.away);
  };

  Match.prototype.registerGoal = function (scoringTeam, concedingTeam) {
    scoringTeam.goals++;
    this.goalSide = scoringTeam === this.home ? 1 : -1;
    this.scorer = this.ball.lastTouch;
    if (this.scorer) { this.scorer.goals++; this.scorer.rating += 0.6; }
    this.phase = 'goal'; this.phaseT = 0;
    this.slowMo = 55; this.shake = 10;
    this.ball.inPlay = false;
    this.checkGoldenGoal();
    SCS.audio.cheer(true);
    SCS.audio.goalJingle();
    SCS.audio.whistle(false);
    this.say(U.pick(SCS.COMMENTARY.goal) + ' ' + scoringTeam.name + ' lead ' + this.home.goals + '-' + this.away.goals + '.');
    var scorerName = this.scorer ? this.scorer.shortName : scoringTeam.name;
    this.logEvent('⚽', scorerName + ' scores — ' + this.home.short + ' ' + this.home.goals + '-' + this.away.goals + ' ' + this.away.short);
    // Scorers celebrate, conceding keeper is beaten.
    scoringTeam.players.forEach(function (p) { p.celebrateT = 1.4; });
  };

  Match.prototype.updateCelebration = function (dt) {
    var self = this;
    this.allPlayers().forEach(function (p) {
      if (p.celebrateT > 0) {
        p.celebrateT -= dt / 60;
        p.y += Math.sin(p.celebrateT * 14) * 0.8;
      }
    });
    SCS.physics.stepBall(this.ball, this.weather, dt * 0.2);
  };

  Match.prototype.checkOutOfPlay = function () {
    var ball = this.ball, pitch = SCS.CONFIG.pitch;
    if (ball.owner || !ball.inPlay || this.phase === 'goal') return;
    // Top / bottom touchline: arcade bounce keeps play flowing (no throw-ins
    // in v2 arcade mode — the ball stays live, noted in the README).
    // Behind the goal: corner or goal kick, decided by last touch.
    if (ball.x < pitch.x - 4 || ball.x > pitch.x + pitch.w + 4) {
      var goalTop = pitch.y + pitch.h / 2 - SCS.CONFIG.goalWidth / 2;
      var goalBot = pitch.y + pitch.h / 2 + SCS.CONFIG.goalWidth / 2;
      var attackingLeft = ball.x < pitch.x;
      var defTeam = attackingLeft ? this.home : this.away;
      var attTeam = attackingLeft ? this.away : this.home;
      if (ball.y >= goalTop && ball.y <= goalBot) {
        if (ball.z >= 26) {
          // Blazed over the bar: goal kick to the defending team.
          this.say('Over the bar! Goal kick.');
          this.awardGoalKick(defTeam, attackingLeft);
        }
        return; // goal mouth at ground level is handled by checkGoal
      }
      var lastTeam = ball.lastTouchTeam;
      if (lastTeam === attTeam.id) this.awardGoalKick(defTeam, attackingLeft);
      else this.awardCorner(attTeam, attackingLeft);
    }
  };

  Match.prototype.awardCorner = function (team, attackingLeft) {
    var pitch = SCS.CONFIG.pitch;
    var cx = attackingLeft ? pitch.x + 8 : pitch.x + pitch.w - 8;
    var cy = Math.random() < 0.5 ? pitch.y + 8 : pitch.y + pitch.h - 8;
    this.placeDeadBall(team, cx, cy, 'corner');
    team.corners++; this.stats.corners++;
    this.say(U.pick(SCS.COMMENTARY.corner));
  };

  Match.prototype.awardGoalKick = function (team, attackingLeft) {
    var pitch = SCS.CONFIG.pitch;
    var gx = attackingLeft ? pitch.x + 60 : pitch.x + pitch.w - 60;
    this.placeDeadBall(team, gx, pitch.y + pitch.h / 2, 'goalkick');
    this.say('Goal kick — the keeper takes his time.');
  };

  Match.prototype.awardFreekick = function (team, x, y) {
    this.placeDeadBall(team, U.clamp(x, SCS.CONFIG.pitch.x + 60, SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w - 60), y, 'freekick');
    this.say(U.pick(SCS.COMMENTARY.freekick));
  };

  Match.prototype.placeDeadBall = function (team, x, y, kind) {
    var taker = SCS.teams.bestShooter(team);
    SCS.physics.resetBall(this.ball, x, y);
    this.ball.owner = taker; taker.hasBall = true;
    taker.x = x; taker.y = y;
    this.phase = kind === 'corner' ? 'corner' : 'freekick';
    this.phaseT = 0;
    if (team === this.home) this.setControlled(taker);
    // Defenders retreat into the box.
    var self = this;
    this.otherTeam(taker).players.forEach(function (p) {
      if (!p.isKeeper) { p.x = U.clamp(p.x, SCS.CONFIG.pitch.x + 80, SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w - 80); }
    });
  };

  Match.prototype.startHalftime = function () {
    this.phase = 'halftime';
    // Swap ends for the second half.
    this.home.attackingRight = !this.home.attackingRight;
    this.away.attackingRight = !this.away.attackingRight;
    this.clock = 0;
    this.half = 2;
    this.logEvent('⏱️', 'Half time — ' + this.home.short + ' ' + this.home.goals + '-' + this.away.goals + ' ' + this.away.short);
    this.halftimeSubs();
    SCS.audio.whistle(true);
    this.say(U.pick(SCS.COMMENTARY.halftime));
  };

  Match.prototype.resumeSecondHalf = function () {
    this.kickoff(false);
    this.phase = 'play';
    this.say('Second half underway!');
  };

  Match.prototype.endMatch = function () {
    // Knock-out draws go to golden goal: first goal in extra time wins.
    if (this.knockout && this.home.goals === this.away.goals && !this.extraTime) {
      this.extraTime = true;
      this.clock = 0;
      this.say('Level after two halves — GOLDEN GOAL extra time! Next goal wins it.');
      SCS.audio.whistle(false);
      this.kickoff(false);
      this.phase = 'play';
      return;
    }
    this.phase = 'fulltime';
    SCS.audio.whistle(true);
    SCS.audio.horn();
    this.say(U.pick(SCS.COMMENTARY.fulltime));
    this.computeRatings();
  };

  // A goal in golden-goal extra time ends the match on the spot.
  Match.prototype.checkGoldenGoal = function () {
    if (this.extraTime && this.phase === 'goal') {
      this.phaseT = Math.max(this.phaseT, 150);
    }
  };

  Match.prototype.computeRatings = function () {
    this.allPlayers().forEach(function (p) {
      var r = 6.0 + p.goals * 0.9 + p.assists * 0.5 + p.tackles * 0.08 + p.saves * 0.25 - (p.role === 'GK' ? 0 : 0);
      p.rating = Math.round(U.clamp(r, 4.5, 10) * 10) / 10;
    });
  };

  Match.prototype.possessionPct = function () {
    var total = Math.max(1, this.clock);
    var home = U.clamp(this.possessionHome / total, 0, 1);
    return { home: Math.round(home * 100), away: 100 - Math.round(home * 100) };
  };

  Match.prototype.manOfTheMatch = function () {
    var best = this.allPlayers()[0];
    this.allPlayers().forEach(function (p) { if (p.rating > best.rating) best = p; });
    return best;
  };

  SCS.Match = Match;
})();
