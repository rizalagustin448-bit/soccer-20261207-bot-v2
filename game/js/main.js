/* Super Cup Soccer v2 — main.js
   Boot, game loop, keyboard input, pause, and the ?shot= demo scenes the
   maker uses for screenshots: menu, live play, goal celebration, full time. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function Game() {
    this.canvas = document.getElementById('game');
    this.renderer = new SCS.Renderer(this.canvas);
    this.ui = new SCS.UI(this);
    this.modes = new SCS.Modes(this);
    this.match = null;
    this.mode = 'menu';
    this.weather = SCS.WEATHER[0];
    this.stadium = SCS.STADIUMS[0];
    this.keys = {};
    this.paused = false;
    this.lastT = 0;
    this.shotScene = null;
    this.bindInput();
  }

  Game.prototype.setMatch = function (match) {
    this.match = match;
    this.mode = 'match';
    this.weather = match.weather;
    this.stadium = match.stadium;
  };

  Game.prototype.bindInput = function () {
    var self = this;
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      self.keys[e.code] = true;
      if (SCS.KEYS.mute.indexOf(e.code) !== -1) SCS.audio.setMuted(!SCS.audio.muted);
      if (SCS.KEYS.pause.indexOf(e.code) !== -1) self.togglePause();
      if (SCS.KEYS.restart.indexOf(e.code) !== -1 && self.match) {
        if (self.modes.drill) self.modes.resetDrill();
        else self.modes.startQuick();
      }
      // Edge-triggered actions.
      if (self.match && self.match.phase === 'play') {
        if (SCS.KEYS.shoot.indexOf(e.code) !== -1) self._shoot = true;
        if (SCS.KEYS.pass.indexOf(e.code) !== -1) self._pass = true;
        if (SCS.KEYS.through.indexOf(e.code) !== -1) self._through = true;
        if (SCS.KEYS.tackle.indexOf(e.code) !== -1) self._tackle = true;
      }
      if (e.code === 'Enter' && self.modes.screen === 'menu') self.modes.setScreen('select');
      // Mentality keys 1 / 2 / 3: Defensive / Balanced / Attacking, live.
      if (self.match && self.modes.screen === 'match' && ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code) !== -1) {
        var ment = SCS.MENTALITIES[parseInt(e.code.slice(-1), 10) - 1];
        self.match.mentality = ment;
        self.ui.toast('Mentality: ' + ment.name + ' — ' + ment.label);
        SCS.audio.click();
      }
      // Arrow-key menu navigation: cycle the six modes on the menu screen.
      if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && self.modes.screen === 'menu') {
        e.preventDefault();
        var order = SCS.MODES.map(function (mm) { return mm.id; });
        var idx = order.indexOf(self.modes.modeId);
        idx = (idx + (e.code === 'ArrowDown' ? 1 : order.length - 1)) % order.length;
        self.modes.modeId = order[idx];
        SCS.audio.click();
        self.ui.renderScreen();
      }
    });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    window.addEventListener('mousedown', function () { SCS.audio.ensure(); });
    window.addEventListener('blur', function () { self.keys = {}; });
  };

  Game.prototype.togglePause = function () {
    if (!this.match || this.modes.screen !== 'match') return;
    this.paused = !this.paused;
    if (this.paused) {
      this.match.phase = 'paused';
      this.ui.showOverlay('<h1>PAUSED</h1><p>Take a breath. The crowd waits.</p>' +
        '<p><button class="btn" id="btn-resume">▶ &nbsp;RESUME</button></p>' +
        '<p class="sub">P / Esc to resume · R restart · M mute</p>');
      var self = this;
      document.getElementById('btn-resume').addEventListener('click', function () { self.togglePause(); });
    } else {
      this.match.phase = 'play';
      this.ui.hideOverlay();
    }
  };

  Game.prototype.readUserInput = function () {
    var k = this.keys;
    var x = 0, y = 0;
    if (SCS.KEYS.left.some(function (c) { return k[c]; })) x -= 1;
    if (SCS.KEYS.right.some(function (c) { return k[c]; })) x += 1;
    if (SCS.KEYS.up.some(function (c) { return k[c]; })) y -= 1;
    if (SCS.KEYS.down.some(function (c) { return k[c]; })) y += 1;
    var len = Math.sqrt(x * x + y * y) || 1;
    var sprint = SCS.KEYS.sprint.some(function (c) { return k[c]; });
    var input = {
      x: x / len, y: y / len, sprint: sprint,
      shootPressed: !!this._shoot, passPressed: !!this._pass,
      throughPressed: !!this._through, tacklePressed: !!this._tackle,
    };
    this._shoot = false; this._pass = false; this._through = false; this._tackle = false;
    return input;
  };

  Game.prototype.update = function (dt) {
    if (!this.match) return;
    if (this.match.phase === 'halftime') {
      if (this.modes.screen !== 'halftime') this.modes.setScreen('halftime');
      return;
    }
    if (this.match.phase === 'fulltime') {
      if (this.modes.screen === 'match') {
        this.modes.onMatchEnd(this.match);
        this.ui.showBanner('FULL TIME', true);
        if (this.modes.screen === 'fulltime') this.ui.renderScreen();
      }
      return;
    }
    if (this.paused) return;
    // Dead-ball phases: let the user take the kick with shoot/pass.
    if (this.match.phase === 'corner' || this.match.phase === 'freekick' || this.match.phase === 'goalkick') {
      var inp = this.readUserInput();
      if (inp.shootPressed || inp.passPressed || inp.throughPressed) {
        var taker = this.match.ball.owner;
        if (taker) {
          var team = this.match.teamOf(taker);
          var gx = team.attackingRight ? SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w : SCS.CONFIG.pitch.x;
          var gy = SCS.CONFIG.pitch.y + SCS.CONFIG.pitch.h / 2;
          if (this.match.phase === 'corner') {
            SCS.physics.shootAt(this.match.ball, taker, gx, gy + (Math.random() - 0.5) * 120, 11);
          } else if (inp.shootPressed) {
            SCS.physics.shootAt(this.match.ball, taker, gx, gy, 13);
          } else {
            // Dead-ball pass: physics-level, since Match.tryPass only runs in open play.
            var mate = SCS.ai.bestPassTarget(taker, team, gx);
            if (mate) SCS.physics.passTo(this.match.ball, taker, mate, inp.throughPressed);
          }
          this.match.phase = 'play';
        }
      }
      // AI takes the dead ball if the user idles.
      this.match.phaseT += dt;
      if (this.match.phaseT > 420) {
        var t2 = this.match.ball.owner;
        if (t2) {
          var team2 = this.match.teamOf(t2);
          var gx2 = team2.attackingRight ? SCS.CONFIG.pitch.x + SCS.CONFIG.pitch.w : SCS.CONFIG.pitch.x;
          SCS.physics.shootAt(this.match.ball, t2, gx2, SCS.CONFIG.pitch.y + SCS.CONFIG.pitch.h / 2, 11);
        }
        this.match.phase = 'play';
      }
      return;
    }
    this.match.update(dt, this.readUserInput());
    // Drill scoring: count each goal once while a practice drill runs.
    if (this.match.phase === 'goal' && !this._drillGoalCounted) {
      this._drillGoalCounted = true;
      if (this.modes.drill) this.modes.onDrillGoal();
    }
    if (this.match.phase !== 'goal') this._drillGoalCounted = false;
    this.ui.updateHud();
  };

  Game.prototype.loop = function (t) {
    var dt = Math.min(3, (t - this.lastT) / 16.666 || 1);
    this.lastT = t;
    if (!this.paused) this.update(dt);
    this.renderer.draw(this);
    requestAnimationFrame(this.loop.bind(this));
  };

  // --- ?shot= demo scenes for screenshots (real renders of the game) -----
  Game.prototype.setupShotScene = function (scene) {
    this.shotScene = scene;
    if (scene === 'menu') {
      this.modes.setScreen('menu');
      return;
    }
    // Build a live match in a fixed, photogenic state.
    this.modes.homeDef = SCS.TEAM_DEFS[0];   // Crimson Falcons
    this.modes.awayDef = SCS.TEAM_DEFS[1];   // Azure Sharks
    this.modes.difficulty = SCS.DIFFICULTIES[1];
    this.modes.weather = scene === 'play' ? SCS.WEATHER[2] : SCS.WEATHER[0]; // rain in live play
    this.modes.stadium = SCS.STADIUMS[2];    // night floodlights
    this.modes.modeId = 'quick';
    this.modes.startMatch(this.modes.homeDef, this.modes.awayDef, {});
    this.modes.screen = 'match';
    this.ui.hideOverlay();
    var m = this.match;
    var pitch = SCS.CONFIG.pitch;
    if (scene === 'play') {
      m.clock = 67; m.half = 1;
      m.home.goals = 1; m.away.goals = 1;
      m.phase = 'play';
      // Mid-attack: home forward dribbling toward the right goal, defenders closing.
      var fw = m.home.players[5];
      fw.x = pitch.x + pitch.w * 0.72; fw.y = pitch.y + pitch.h * 0.42;
      m.ball.owner = fw; fw.hasBall = true;
      m.ball.x = fw.x + 16; m.ball.y = fw.y;
      m.away.players[3].x = fw.x + 60; m.away.players[3].y = fw.y + 40;
      m.away.players[4].x = fw.x + 90; m.away.players[4].y = fw.y - 50;
      m.away.players[0].x = pitch.x + pitch.w - 30; m.away.players[0].y = pitch.y + pitch.h * 0.5;
      m.setControlled(fw);
      m.say('A driving run down the right — the Falcons smell a winner here!');
    } else if (scene === 'goal') {
      m.clock = 78; m.half = 2;
      m.home.goals = 2; m.away.goals = 1;
      m.phase = 'goal'; m.phaseT = 30;
      m._shotFreeze = true; // keep the celebration frozen for the screenshot
      m.goalSide = 1;
      // The ball is in the net, owned by nobody — it must not snap back to
      // the kick-off forward's feet.
      var kickFw = m.home.players[5];
      if (m.ball.owner) { m.ball.owner.hasBall = false; m.ball.owner = null; }
      m.ball.x = pitch.x + pitch.w + 14; m.ball.y = pitch.y + pitch.h / 2; m.ball.inPlay = false;
      m.scorer = kickFw; kickFw.goals = 1;
      m.home.players.forEach(function (p) { p.celebrateT = 1.2; });
      m.home.players[5].x = pitch.x + pitch.w * 0.8; m.home.players[5].y = pitch.y + pitch.h * 0.4;
      m.home.players[6].x = pitch.x + pitch.w * 0.74; m.home.players[6].y = pitch.y + pitch.h * 0.58;
      this.ui.showBanner('GOAL!');
      this.renderer.burstConfetti(640, 200, 160);
      m.say('GOAL! The net bulges and the crowd erupts!');
    } else if (scene === 'final') {
      m.clock = 150; m.half = 2;
      m.home.goals = 3; m.away.goals = 2;
      // Plausible full-time numbers so the stats table reads like a real match.
      m.home.shots = 11; m.away.shots = 8;
      m.home.passes = 64; m.away.passes = 51;
      m.home.tackles = 12; m.away.tackles = 9;
      m.home.corners = 5; m.away.corners = 3;
      m.home.fouls = 6; m.away.fouls = 8;
      m.possessionHome = 90; // 60% of 150 seconds
      m.home.players[5].goals = 2; m.home.players[6].goals = 1;
      m.away.players[5].goals = 1; m.away.players[6].goals = 1;
      m.home.players[5].rating = 8.4; m.home.players[6].rating = 7.6;
      m.away.players[5].rating = 7.2;
      m.home.players.forEach(function (p, i) { p.distance = 240 + i * 38; p.passes = 4 + i * 2; });
      m.away.players.forEach(function (p, i) { p.distance = 220 + i * 34; p.passes = 3 + i * 2; });
      m.phase = 'fulltime';
      m.computeRatings();
      this.modes.screen = 'fulltime';
      this.ui.renderScreen();
      this.renderer.burstConfetti(320, 120, 100);
      this.renderer.burstConfetti(960, 120, 100);
    } else if (scene === 'trophy') {
      this.modes.homeDef = SCS.TEAM_DEFS[0];
      this.modes.modeId = 'cup';
      this.modes.screen = 'trophy';
      this.ui.renderScreen();
      this.renderer.burstConfetti(320, 120, 140);
      this.renderer.burstConfetti(960, 120, 140);
    }
  };

  Game.prototype.boot = function () {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (shot) {
      this.setupShotScene(shot);
    } else {
      this.modes.setScreen('menu');
    }
    this.lastT = performance.now();
    requestAnimationFrame(this.loop.bind(this));
  };

  window.addEventListener('DOMContentLoaded', function () {
    var game = new Game();
    window.SCS_GAME = game;
    game.boot();
  });
})();
