/* Super Cup Soccer v2 — modes.js
   The six game modes and the screens around them: menu, team select,
   difficulty, weather and stadium picks, Cup Run knock-outs, the 8-team
   Tournament bracket, Penalty Shootout, Practice Ground and Street 3v3. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function Modes(game) {
    this.game = game;
    this.screen = 'menu';          // menu | select | match | halftime | fulltime | shootout | bracket | trophy
    this.modeId = 'quick';
    this.homeDef = SCS.TEAM_DEFS[0];
    this.awayDef = SCS.TEAM_DEFS[1];
    this.difficulty = SCS.DIFFICULTIES[1];
    this.weather = SCS.WEATHER[0];
    this.stadium = SCS.STADIUMS[0];
    this.cupRounds = null;
    this.cupIndex = 0;
    this.bracket = null;
    this.shootout = null;
    this.tournamentStage = '';
  }

  Modes.prototype.setScreen = function (s) {
    this.screen = s;
    this.game.ui.renderScreen();
  };

  Modes.prototype.startMatch = function (homeDef, awayDef, opts) {
    opts = opts || {};
    var size = opts.size || SCS.CONFIG.teamSize;
    var home = SCS.teams.buildTeam(homeDef, true, size, true);
    var away = SCS.teams.buildTeam(awayDef, false, size, false);
    var match = new SCS.Match({
      mode: this.modeId,
      home: home, away: away,
      difficulty: this.difficulty,
      weather: this.weather,
      stadium: this.stadium,
      knockout: this.modeId === 'cup' || this.modeId === 'tournament',
      onEvent: this.game.ui.onCommentary.bind(this.game.ui),
    });
    this.game.setMatch(match);
    this.screen = 'match';
    SCS.audio.ensure();
    SCS.audio.startCrowdBed();
    SCS.audio.whistle(false);
    this.game.ui.showHud(true);
    this.game.ui.setMatchInfo(this.modeLabel() + '  •  ' + this.difficulty.name + '  •  ' + this.weather.name + '  •  ' + this.stadium.name);
    if (this.weather.id === 'rain' || this.weather.id === 'storm') {
      this.game.ui.toast('Rain! The ball skids — shots stay low and fast.');
    }
  };

  Modes.prototype.modeLabel = function () {
    var m = SCS.MODES.filter(function (x) { return x.id === this.modeId; }, this)[0];
    return m ? m.name : 'Match';
  };

  Modes.prototype.startQuick = function () {
    this.startMatch(this.homeDef, this.awayDef, {});
  };

  Modes.prototype.startCup = function () {
    this.cupRounds = SCS.teams.cupDraw(SCS.TEAM_DEFS, this.homeDef.id);
    this.cupIndex = 0;
    this.modeId = 'cup';
    this.startCupRound();
  };

  Modes.prototype.startCupRound = function () {
    var round = this.cupRounds[this.cupIndex];
    this.game.ui.toast(round.label + ' vs ' + round.opp.name);
    this.startMatch(this.homeDef, round.opp, {});
  };

  Modes.prototype.onMatchEnd = function (match) {
    var won = match.home.goals > match.away.goals;
    var draw = match.home.goals === match.away.goals;
    if (this.modeId === 'cup') {
      if (won) {
        this.cupIndex++;
        if (this.cupIndex >= this.cupRounds.length) { this.screen = 'trophy'; this.game.ui.renderScreen(); return; }
        this.game.ui.showCupProgress(this.cupIndex, this.cupRounds.length);
      } else {
        this.game.ui.showCupOut(draw);
      }
      return;
    }
    if (this.modeId === 'tournament') {
      var winner = won ? match.home.def : (draw ? match.home.def : match.away.def);
      var loser = winner === match.home.def ? match.away.def : match.home.def;
      var result = { a: match.home.def, b: match.away.def, scoreA: match.home.goals, scoreB: match.away.goals, winner: winner, loser: loser };
      // Stamp the result onto the bracket tie itself so the bracket screen
      // shows scores and the next-tie picker skips played ties.
      var ties = this.bracket.qf.concat(this.bracket.sf);
      if (this.bracket.final) ties.push(this.bracket.final);
      ties.forEach(function (t) {
        if (!t.winner && ((t.a === result.a && t.b === result.b) || (t.a === result.b && t.b === result.a))) {
          t.scoreA = result.scoreA; t.scoreB = result.scoreB; t.winner = result.winner;
        }
      });
      SCS.teams.advanceBracket(this.bracket, result);
      if (this.bracket.round === 'DONE') { this.screen = 'trophy'; this.game.ui.renderScreen(); return; }
      this.game.ui.showBracket(this.bracket);
      return;
    }
    this.screen = 'fulltime';
    this.game.ui.renderScreen();
  };

  Modes.prototype.nextCupRound = function () {
    this.startCupRound();
  };

  Modes.prototype.startTournament = function () {
    this.modeId = 'tournament';
    this.bracket = SCS.teams.makeBracket(SCS.TEAM_DEFS);
    // The user's team always plays the first quarter-final.
    this.bracket.qf[0].a = this.homeDef;
    this.game.ui.showBracket(this.bracket);
    this.screen = 'bracket';
  };

  Modes.prototype.playBracketMatch = function (tie) {
    var homeDef = tie.a, awayDef = tie.b;
    this.tournamentStage = this.bracket.round;
    this.startMatch(homeDef, awayDef, {});
  };

  Modes.prototype.playNextBracketTie = function () {
    var b = this.bracket;
    if (b.round === 'QF') { var tie = b.qf.filter(function (t) { return !t.winner; })[0]; if (tie) { this.playBracketMatch(tie); return; } }
    if (b.round === 'SF') {
      // Simulate the other semi-final instantly so the bracket stays live.
      if (b.sf.length === 2) {
        var sf = b.sf;
        var w1 = sf[0].winner, w2 = sf[1].winner;
        this.playBracketMatch({ a: w1, b: w2 });
        return;
      }
    }
    if (b.round === 'F') { this.playBracketMatch({ a: b.final.a || b.sf[0].winner, b: b.final.b || b.sf[1].winner }); return; }
  };

  // --- Penalty shootout ---------------------------------------------------
  Modes.prototype.startShootout = function () {
    this.modeId = 'shootout';
    this.shootout = {
      round: 1, userScore: 0, cpuScore: 0,
      userKicks: [], cpuKicks: [],
      phase: 'user-kick',           // user-kick | cpu-kick | done
      message: 'Your kick — pick a corner!',
      target: null, keeperPick: null, result: null,
    };
    this.screen = 'shootout';
    this.game.ui.renderScreen();
    SCS.audio.ensure();
  };

  Modes.prototype.shootoutKick = function (corner) {
    var s = this.shootout;
    if (!s || s.phase !== 'user-kick') return;
    var res = SCS.ai.shootoutShot(null, this.difficulty.keeper);
    res.target = corner;
    var keeperReads = Math.random() < this.difficulty.keeper * 0.5;
    res.keeperPick = keeperReads ? corner : U.pick([-1, -0.55, 0, 0.55, 1]);
    res.scored = Math.abs(corner - res.keeperPick) > 0.4 || Math.random() < 0.2;
    s.target = corner; s.keeperPick = res.keeperPick; s.result = res.scored ? 'GOAL!' : 'SAVED!';
    if (res.scored) { s.userScore++; SCS.audio.cheer(true); } else { SCS.audio.whistle(false); }
    s.userKicks.push(res.scored);
    s.phase = 'cpu-kick';
    s.message = res.scored ? 'GOAL! Now the CPU takes its kick...' : 'Saved! Now the CPU takes its kick...';
    this.game.ui.renderScreen();
    var self = this;
    setTimeout(function () { self.shootoutCpuKick(); }, 1600);
  };

  Modes.prototype.shootoutCpuKick = function () {
    var s = this.shootout;
    if (!s || s.phase !== 'cpu-kick') return;
    var res = SCS.ai.shootoutShot(null, 0.6);
    s.cpuKicks.push(res.scored);
    if (res.scored) { s.cpuScore++; SCS.audio.cheer(false); }
    else SCS.audio.whistle(false);
    s.message = res.scored ? 'CPU scores. Your turn again.' : 'CPU misses! Your turn again.';
    s.phase = 'user-kick';
    s.round++;
    if (s.round > SCS.CONFIG.shootoutRounds) {
      s.phase = 'done';
      var won = s.userScore > s.cpuScore;
      s.message = won ? 'You win the shootout ' + s.userScore + '-' + s.cpuScore + '!' : 'You lose the shootout ' + s.userScore + '-' + s.cpuScore + '.';
      if (won) { SCS.audio.goalJingle(); this.game.renderer.burstConfetti(640, 200, 160); }
    }
    this.game.ui.renderScreen();
  };

  // --- Practice -----------------------------------------------------------
  Modes.prototype.startPractice = function () {
    this.modeId = 'practice';
    this.startMatch(this.homeDef, this.awayDef, {});
    // Practice never ends: the clock is a drill timer, not a half.
    this.game.match.clock = 0;
    this.game.ui.toast('Practice Ground — no clock pressure. Shoot, pass, tackle, repeat.');
  };

  // Practice drills: preset scenarios that repeat until the player leaves.
  // Each drill tracks attempts and goals in the drill scoreboard.
  Modes.prototype.startPracticeDrill = function (drillId) {
    this.modeId = 'practice';
    this.drill = { id: drillId, attempts: 0, goals: 0, best: 0 };
    this.startMatch(this.homeDef, this.awayDef, {});
    var m = this.game.match;
    var pitch = SCS.CONFIG.pitch;
    var taker = m.home.players[5];
    if (drillId === 'shooting') {
      // Ball at the edge of the box, 10 attempts, score as many as you can.
      taker.x = pitch.x + pitch.w - 260; taker.y = pitch.y + pitch.h / 2;
      m.ball.owner = taker; taker.hasBall = true;
      m.ball.x = taker.x + 16; m.ball.y = taker.y;
      m.setControlled(taker);
      m.say('Shooting drill — 10 attempts from the edge of the box. Make them count!');
    } else if (drillId === 'corner') {
      m.awardCorner(m.home, false);
      m.say('Corner drill — whip it to the far post and attack the ball!');
    } else if (drillId === 'freekick') {
      m.awardFreekick(m.home, pitch.x + pitch.w - 300, pitch.y + pitch.h / 2 - 60);
      m.say('Free-kick drill — bend it over the wall, into the top corner!');
    }
    this.game.ui.setMatchInfo('Practice — ' + drillId + ' drill  •  attempts ' + this.drill.attempts + ' · goals ' + this.drill.goals);
    this.game.ui.toast('Drill: ' + drillId + ' — press R to reset the scenario.');
  };

  Modes.prototype.resetDrill = function () {
    if (!this.drill) return;
    var kept = { attempts: this.drill.attempts + 1, goals: this.drill.goals, id: this.drill.id };
    this.startPracticeDrill(kept.id);
    this.drill.attempts = kept.attempts;
    this.drill.goals = kept.goals;
    this.game.ui.setMatchInfo('Practice — ' + kept.id + ' drill  •  attempts ' + kept.attempts + ' · goals ' + kept.goals);
  };

  // A goal during a drill counts toward the drill scoreboard.
  Modes.prototype.onDrillGoal = function () {
    if (!this.drill) return;
    this.drill.goals++;
    this.drill.best = Math.max(this.drill.best, this.drill.goals);
    this.game.ui.toast('Drill goal! ' + this.drill.goals + ' scored in ' + this.drill.attempts + ' attempts.');
  };

  // --- Street 3v3 --------------------------------------------------------
  Modes.prototype.startStreet = function () {
    this.modeId = 'street';
    this.startMatch(this.homeDef, this.awayDef, { size: SCS.CONFIG.streetSize });
    this.game.ui.toast('Street 3v3 — small cage, first to 3 wins the street!');
  };

  SCS.Modes = Modes;
})();
