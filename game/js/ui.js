/* Super Cup Soccer v2 — ui.js
   Everything drawn in DOM around the canvas: the scoreboard, the running
   commentary ticker, stamina bar, toasts, and every overlay screen — menu,
   team select, half time, full time with the full stats table, the cup and
   tournament brackets, the shootout screen and the trophy celebration. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function UI(game) {
    this.game = game;
    this.el = {
      hud: document.getElementById('hud'),
      sbHome: document.getElementById('sb-home'),
      sbAway: document.getElementById('sb-away'),
      sbHomeGoals: document.getElementById('sb-home-goals'),
      sbAwayGoals: document.getElementById('sb-away-goals'),
      sbClock: document.getElementById('sb-clock'),
      sbHalf: document.getElementById('sb-half'),
      commentary: document.getElementById('commentary'),
      staminaFill: document.getElementById('stamina-fill'),
      matchInfo: document.getElementById('match-info'),
      overlay: document.getElementById('overlay'),
      banner: document.getElementById('banner'),
      toast: document.getElementById('toast'),
    };
    this.commentaryTimer = null;
  }

  UI.prototype.showHud = function (show) {
    this.el.hud.classList.toggle('hidden', !show);
  };

  UI.prototype.setMatchInfo = function (text) {
    this.el.matchInfo.textContent = text;
  };

  UI.prototype.onCommentary = function (text) {
    this.el.commentary.textContent = '🎙️ ' + text;
    var self = this;
    clearTimeout(this.commentaryTimer);
    this.commentaryTimer = setTimeout(function () {
      if (self.game.match) self.el.commentary.textContent = '🎙️ ' + self.game.match.lastEvent;
    }, 6000);
  };

  UI.prototype.toast = function (text) {
    var t = this.el.toast;
    t.textContent = text;
    t.classList.remove('hidden');
    var self = this;
    setTimeout(function () { t.classList.add('hidden'); }, 4200);
  };

  UI.prototype.showBanner = function (text, small) {
    var b = this.el.banner;
    b.textContent = text;
    b.classList.toggle('small', !!small);
    b.classList.remove('hidden');
    // In a ?shot= demo scene the banner must stay up for the screenshot:
    // virtual time in headless Chrome would otherwise hide it first.
    if (this.game.shotScene) return;
    var self = this;
    setTimeout(function () { b.classList.add('hidden'); }, 2100);
  };

  UI.prototype.updateHud = function () {
    var m = this.game.match;
    if (!m) return;
    this.el.sbHome.textContent = m.home.short;
    this.el.sbAway.textContent = m.away.short;
    this.el.sbHomeGoals.textContent = m.home.goals;
    this.el.sbAwayGoals.textContent = m.away.goals;
    this.el.sbClock.textContent = U.fmtClock(m.clock);
    this.el.sbHalf.textContent = m.half === 1 ? '1ST' : '2ND';
    var ctrl = m.controlled;
    if (ctrl) this.el.staminaFill.style.width = Math.round(ctrl.stamina) + '%';
    // Goal flash: pop the banner the moment a goal lands.
    if (m.phase === 'goal' && m.phaseT < 8 && !this._goalShown) {
      this._goalShown = true;
      this.showBanner('GOAL!');
      this.game.renderer.burstConfetti(640, 240, 140);
    }
    if (m.phase !== 'goal') this._goalShown = false;
  };

  UI.prototype.hideOverlay = function () {
    this.el.overlay.classList.remove('show');
    this.el.overlay.innerHTML = '';
  };

  UI.prototype.showOverlay = function (html) {
    this.el.overlay.innerHTML = '<div class="panel">' + html + '</div>';
    this.el.overlay.classList.add('show');
  };

  UI.prototype.renderScreen = function () {
    var modes = this.game.modes;
    var s = modes.screen;
    if (s === 'menu') return this.screenMenu();
    if (s === 'select') return this.screenSelect();
    if (s === 'help') return this.screenHelp();
    if (s === 'halftime') return this.screenHalftime();
    if (s === 'fulltime') return this.screenFulltime();
    if (s === 'shootout') return this.screenShootout();
    if (s === 'bracket') return this.screenBracket();
    if (s === 'trophy') return this.screenTrophy();
    if (s === 'match') return this.hideOverlay();
    this.hideOverlay();
  };

  UI.prototype.screenMenu = function () {
    var modes = this.game.modes;
    var items = SCS.MODES.map(function (m) {
      return '<div class="menu-item' + (modes.modeId === m.id ? ' sel' : '') + '" data-mode="' + m.id + '">' +
        '<b>' + m.name + '</b><span>' + m.tag + '</span></div>';
    }).join('');
    this.showOverlay(
      '<h1>⚽ SUPER CUP SOCCER v2</h1>' +
      '<h2>7v7 World Cup Arcade Football</h2>' +
      '<p class="sub">Six modes. Sixteen original teams. Rain, floodlights, diving keepers, sliding tackles, ' +
      'through balls, corners, free kicks — and a crowd that erupts when the ball crosses the line.</p>' +
      '<div class="menu-grid">' + items + '</div>' +
      '<p><button class="btn" id="btn-play">▶ &nbsp;CHOOSE TEAMS</button> ' +
      '<button class="btn ghost" id="btn-help">? &nbsp;HOW TO PLAY</button></p>' +
      '<p class="sub">Move <b>WASD / Arrows</b> · Shoot <b>Space</b> · Pass <b>X</b> · Through ball <b>C</b> · ' +
      'Slide tackle <b>S</b> · Sprint <b>Shift</b> · Pause <b>P</b> · Mute <b>M</b></p>'
    );
    var self = this;
    this.el.overlay.querySelectorAll('.menu-item').forEach(function (el) {
      el.addEventListener('click', function () { modes.modeId = el.dataset.mode; SCS.audio.click(); self.renderScreen(); });
    });
    document.getElementById('btn-help').addEventListener('click', function () { SCS.audio.click(); modes.setScreen('help'); });
    document.getElementById('btn-play').addEventListener('click', function () {
      SCS.audio.click();
      if (modes.modeId === 'shootout') modes.startShootout();
      else if (modes.modeId === 'tournament') modes.startTournament();
      else modes.setScreen('select');
    });
  };

  UI.prototype.screenHelp = function () {
    var tips = SCS.TIPS.map(function (t) { return '<p>• ' + t + '</p>'; }).join('');
    this.showOverlay(
      '<h1>HOW TO PLAY</h1>' +
      '<h2>Super Cup Soccer v2 in 60 seconds</h2>' +
      '<p class="keys">' +
      '<b>WASD / ←↑↓→</b> move the ringed player<br>' +
      '<b>Space</b> shoot — aim with your movement direction<br>' +
      '<b>X</b> pass to the best-placed teammate<br>' +
      '<b>C</b> through ball into space ahead of a runner<br>' +
      '<b>S</b> slide tackle — time it, or you fly past the ball<br>' +
      '<b>Shift</b> sprint — drains stamina (the bar, bottom left)<br>' +
      '<b>1 / 2 / 3</b> mentality: Defensive / Balanced / Attacking<br>' +
      '<b>P</b> pause · <b>R</b> restart / reset drill · <b>M</b> mute' +
      '</p>' +
      '<h3>Winning tips</h3>' + tips +
      '<p><button class="btn" id="btn-help-back">← &nbsp;BACK TO MENU</button></p>'
    );
    var self = this;
    document.getElementById('btn-help-back').addEventListener('click', function () { self.game.modes.setScreen('menu'); });
  };

  UI.prototype.screenSelect = function () {
    var modes = this.game.modes;
    var teamChips = function (which) {
      return SCS.TEAM_DEFS.map(function (t) {
        var sel = (which === 'home' ? modes.homeDef : modes.awayDef).id === t.id;
        return '<div class="team-chip' + (sel ? ' sel' : '') + '" data-which="' + which + '" data-team="' + t.id + '">' +
          '<span class="dot" style="background:' + t.home + '"></span>' + t.name +
          ' <span style="font-weight:400;font-size:11px;color:#8fe3a0">ATT ' + t.att + ' · DEF ' + t.def + ' · form ' + SCS.teams.teamForm(t) + '</span></div>';
      }).join('');
    };
    var diffChips = SCS.DIFFICULTIES.map(function (d) {
      return '<div class="team-chip' + (modes.difficulty.id === d.id ? ' sel' : '') + '" data-diff="' + d.id + '">' + d.name + '<br><span style="font-weight:400;font-size:11px">' + d.label + '</span></div>';
    }).join('');
    var weatherChips = SCS.WEATHER.map(function (w) {
      return '<div class="team-chip' + (modes.weather.id === w.id ? ' sel' : '') + '" data-weather="' + w.id + '">' + w.name + '</div>';
    }).join('');
    var stadiumChips = SCS.STADIUMS.map(function (s) {
      return '<div class="team-chip' + (modes.stadium.id === s.id ? ' sel' : '') + '" data-stadium="' + s.id + '">' + s.name + '</div>';
    }).join('');
    this.showOverlay(
      '<h2>' + modes.modeLabel() + ' — Team Select</h2>' +
      '<h3>Your team</h3><div class="team-row">' + teamChips('home') + '</div>' +
      '<h3>Opponent</h3><div class="team-row">' + teamChips('away') + '</div>' +
      '<h3>Difficulty</h3><div class="team-row">' + diffChips + '</div>' +
      '<h3>Weather</h3><div class="team-row">' + weatherChips + '</div>' +
      '<h3>Stadium</h3><div class="team-row">' + stadiumChips + '</div>' +
      '<p><button class="btn" id="btn-kickoff">⚽ &nbsp;KICK OFF</button> ' +
      '<button class="btn ghost" id="btn-back">← Back</button></p>'
    );
    var self = this;
    this.el.overlay.querySelectorAll('[data-team]').forEach(function (el) {
      el.addEventListener('click', function () {
        var t = SCS.TEAM_DEFS.filter(function (x) { return x.id === el.dataset.team; })[0];
        if (el.dataset.which === 'home') modes.homeDef = t; else modes.awayDef = t;
        SCS.audio.click(); self.renderScreen();
      });
    });
    this.el.overlay.querySelectorAll('[data-diff]').forEach(function (el) {
      el.addEventListener('click', function () {
        modes.difficulty = SCS.DIFFICULTIES.filter(function (x) { return x.id === el.dataset.diff; })[0];
        SCS.audio.click(); self.renderScreen();
      });
    });
    this.el.overlay.querySelectorAll('[data-weather]').forEach(function (el) {
      el.addEventListener('click', function () {
        modes.weather = SCS.WEATHER.filter(function (x) { return x.id === el.dataset.weather; })[0];
        SCS.audio.click(); self.renderScreen();
      });
    });
    this.el.overlay.querySelectorAll('[data-stadium]').forEach(function (el) {
      el.addEventListener('click', function () {
        modes.stadium = SCS.STADIUMS.filter(function (x) { return x.id === el.dataset.stadium; })[0];
        SCS.audio.click(); self.renderScreen();
      });
    });
    document.getElementById('btn-kickoff').addEventListener('click', function () {
      SCS.audio.click();
      if (modes.modeId === 'cup') modes.startCup();
      else if (modes.modeId === 'practice') modes.showPracticeDrills();
      else if (modes.modeId === 'street') modes.startStreet();
      else modes.startQuick();
    });
    document.getElementById('btn-back').addEventListener('click', function () { modes.setScreen('menu'); });
  };

  UI.prototype.showPracticeDrills = function () {
    var modes = this.game.modes;
    this.showOverlay(
      '<h1>🎯 PRACTICE GROUND</h1>' +
      '<h2>Pick a drill — or free play with no clock</h2>' +
      '<div class="menu-grid">' +
      '<div class="menu-item" data-drill="shooting"><b>🥅 Shooting Drill</b><span>10 attempts from the edge of the box</span></div>' +
      '<div class="menu-item" data-drill="corner"><b>↗ Corner Drill</b><span>Whip it to the far post, attack the ball</span></div>' +
      '<div class="menu-item" data-drill="freekick"><b>🎯 Free-Kick Drill</b><span>Bend it over the wall, top corner</span></div>' +
      '<div class="menu-item" data-drill="free"><b>⚽ Free Play</b><span>Full match, no clock pressure</span></div>' +
      '</div>' +
      '<p><button class="btn ghost" id="btn-drill-back">← Back</button></p>'
    );
    var self = this;
    this.el.overlay.querySelectorAll('[data-drill]').forEach(function (el) {
      el.addEventListener('click', function () {
        SCS.audio.click();
        if (el.dataset.drill === 'free') modes.startPractice();
        else modes.startPracticeDrill(el.dataset.drill);
      });
    });
    document.getElementById('btn-drill-back').addEventListener('click', function () { modes.setScreen('select'); });
  };

  UI.prototype.screenHalftime = function () {
    var m = this.game.match;
    this.showOverlay(
      '<h1>HALF TIME</h1>' +
      '<h2>' + m.home.name + ' ' + m.home.goals + ' — ' + m.away.goals + ' ' + m.away.name + '</h2>' +
      this.statsTable(m) +
      '<p><button class="btn" id="btn-2nd">▶ &nbsp;SECOND HALF</button></p>'
    );
    var self = this;
    document.getElementById('btn-2nd').addEventListener('click', function () {
      SCS.audio.click();
      m.resumeSecondHalf();
      self.game.modes.setScreen('match');
    });
  };

  UI.prototype.statsTable = function (m) {
    var pos = m.possessionPct();
    function row(label, a, b) { return '<tr><td>' + label + '</td><td class="num">' + a + '</td><td class="num">' + b + '</td></tr>'; }
    return '<table class="stat-table"><tr><th></th><th>' + m.home.short + '</th><th>' + m.away.short + '</th></tr>' +
      row('Goals', m.home.goals, m.away.goals) +
      row('Shots', m.home.shots, m.away.shots) +
      row('Passes', m.home.passes, m.away.passes) +
      row('Tackles', m.home.tackles, m.away.tackles) +
      row('Corners', m.home.corners, m.away.corners) +
      row('Fouls', m.home.fouls, m.away.fouls) +
      row('Possession %', pos.home + '%', pos.away + '%') +
      '</table>';
  };

  UI.prototype.screenFulltime = function () {
    var m = this.game.match;
    var motm = m.manOfTheMatch();
    var result = m.home.goals > m.away.goals ? '🏆 YOU WIN!' : (m.home.goals < m.away.goals ? 'You lose — run it back!' : 'A hard-fought draw!');
    this.showOverlay(
      '<h1>FULL TIME</h1><h2>' + result + '</h2>' +
      '<p style="font-size:26px;font-weight:900">' + m.home.name + ' ' + m.home.goals + ' — ' + m.away.goals + ' ' + m.away.name + '</p>' +
      this.statsTable(m) +
      '<p>⭐ Man of the Match: <b>' + motm.shortName + '</b> (' + motm.role + ', rating ' + motm.rating.toFixed(1) + ')</p>' +
      '<p class="sub">Top scorer: ' + this.topScorerLine(m) + '</p>' +
      this.timelineHtml(m) +
      '<h3>Player ratings — ' + m.home.short + '</h3>' + this.ratingsTable(m.home) +
      '<h3>Player ratings — ' + m.away.short + '</h3>' + this.ratingsTable(m.away) +
      '<p><button class="btn" id="btn-rematch">↻ &nbsp;REMATCH</button> ' +
      '<button class="btn ghost" id="btn-menu2">Main Menu</button></p>'
    );
    var self = this;
    document.getElementById('btn-rematch').addEventListener('click', function () {
      SCS.audio.click();
      self.game.modes.startMatch(self.game.modes.homeDef, self.game.modes.awayDef, {});
    });
    document.getElementById('btn-menu2').addEventListener('click', function () {
      self.game.modes.setScreen('menu');
      self.showHud(false);
    });
  };

  UI.prototype.timelineHtml = function (m) {
    if (!m.timeline || m.timeline.length === 0) return '<p class="sub">No big moments recorded — a quiet match.</p>';
    var rows = m.timeline.map(function (ev) {
      return '<tr><td class="num">' + ev.minute + '’</td><td>' + ev.icon + '</td><td style="text-align:left">' + ev.text + '</td></tr>';
    }).join('');
    return '<h3>Match timeline</h3><table class="stat-table">' + rows + '</table>';
  };

  UI.prototype.ratingsTable = function (team) {
    var rows = team.players.map(function (p) {
      return '<tr><td>#' + p.number + ' ' + p.shortName + ' (' + p.role + ')</td>' +
        '<td class="num">' + p.goals + '</td><td class="num">' + p.passes + '</td>' +
        '<td class="num">' + p.tackles + '</td><td class="num">' + Math.round(p.distance) + 'm</td>' +
        '<td class="num">' + p.rating.toFixed(1) + '</td></tr>';
    }).join('');
    return '<table class="stat-table"><tr><th>Player</th><th>G</th><th>Pass</th><th>Tkl</th><th>Dist</th><th>Rating</th></tr>' + rows + '</table>';
  };

  UI.prototype.topScorerLine = function (m) {
    var best = null;
    m.allPlayers().forEach(function (p) { if (!best || p.goals > best.goals) best = p; });
    if (!best || best.goals === 0) return 'no goals this match';
    return best.shortName + ' — ' + best.goals + ' goal' + (best.goals > 1 ? 's' : '');
  };

  UI.prototype.showCupProgress = function (idx, total) {
    this.showOverlay(
      '<h1>🏆 CUP RUN</h1><h2>You advance! ' + idx + ' of ' + total + ' rounds won.</h2>' +
      '<p>One more knock-out tie stands between you and the trophy.</p>' +
      '<p><button class="btn" id="btn-nextcup">▶ &nbsp;NEXT ROUND</button></p>'
    );
    var self = this;
    document.getElementById('btn-nextcup').addEventListener('click', function () { SCS.audio.click(); self.game.modes.nextCupRound(); });
  };

  UI.prototype.showCupOut = function (draw) {
    this.showOverlay(
      '<h1>CUP RUN OVER</h1><h2>' + (draw ? 'A draw is not enough in a knock-out — you are out.' : 'Knocked out. The cup dream ends here.') + '</h2>' +
      '<p><button class="btn" id="btn-cupretry">↻ &nbsp;TRY AGAIN</button> ' +
      '<button class="btn ghost" id="btn-cupmenu">Main Menu</button></p>'
    );
    var self = this;
    document.getElementById('btn-cupretry').addEventListener('click', function () { SCS.audio.click(); self.game.modes.startCup(); });
    document.getElementById('btn-cupmenu').addEventListener('click', function () { self.game.modes.setScreen('menu'); self.showHud(false); });
  };

  UI.prototype.screenBracket = function () {
    this.showBracket(this.game.modes.bracket);
  };

  UI.prototype.showBracket = function (bracket) {
    var modes = this.game.modes;
    function tieLine(t, label) {
      var s = t.scoreA === null ? ' vs ' : ' ' + t.scoreA + '–' + t.scoreB + ' ';
      var win = t.winner ? ' <span class="win">🏆 ' + t.winner.name + '</span>' : '';
      return '<div>' + label + ': <b>' + t.a.name + '</b>' + s + '<b>' + t.b.name + '</b>' + win + '</div>';
    }
    var html = '<h1>🏆 TOURNAMENT</h1><h2>8-Team Bracket — ' + bracket.round + '</h2><div class="bracket">';
    bracket.qf.forEach(function (t, i) { html += tieLine(t, 'QF' + (i + 1)); });
    bracket.sf.forEach(function (t, i) { html += tieLine(t, 'SF' + (i + 1)); });
    if (bracket.final) html += tieLine(bracket.final, 'FINAL');
    html += '</div>';
    if (bracket.round !== 'DONE') {
      html += '<p><button class="btn" id="btn-bracket">▶ &nbsp;PLAY NEXT TIE</button> ' +
        '<button class="btn ghost" id="btn-bracket-menu">Main Menu</button></p>';
    }
    this.showOverlay(html);
    var self = this;
    var btn = document.getElementById('btn-bracket');
    if (btn) btn.addEventListener('click', function () { SCS.audio.click(); modes.playNextBracketTie(); });
    var bm = document.getElementById('btn-bracket-menu');
    if (bm) bm.addEventListener('click', function () { modes.setScreen('menu'); self.showHud(false); });
  };

  UI.prototype.screenShootout = function () {
    var s = this.game.modes.shootout;
    var dots = function (kicks) {
      return kicks.map(function (scored) { return scored ? '⚽' : '❌'; }).join(' ') || '—';
    };
    var corners = [
      { label: '↖ Top left', v: -1 }, { label: '⬆ Top middle', v: -0.55 },
      { label: '🎯 Centre', v: 0 }, { label: '⬆ Top right', v: 0.55 }, { label: '↗ Top right corner', v: 1 },
    ];
    var btns = s.phase === 'user-kick'
      ? corners.map(function (c) { return '<button class="btn" data-corner="' + c.v + '">' + c.label + '</button>'; }).join(' ')
      : '<p class="sub">Watching the CPU kick…</p>';
    this.showOverlay(
      '<h1>🥅 PENALTY SHOOTOUT</h1>' +
      '<h2>YOU ' + s.userScore + ' — ' + s.cpuScore + ' CPU &nbsp;·&nbsp; Round ' + Math.min(s.round, 5) + ' / 5</h2>' +
      '<p>Your kicks: ' + dots(s.userKicks) + '<br>CPU kicks: ' + dots(s.cpuKicks) + '</p>' +
      '<p style="font-size:18px">' + s.message + '</p>' +
      (s.phase === 'done'
        ? '<p><button class="btn" id="btn-so-again">↻ &nbsp;SHOOTOUT AGAIN</button> <button class="btn ghost" id="btn-so-menu">Main Menu</button></p>'
        : '<p>' + btns + '</p>')
    );
    var self = this;
    this.el.overlay.querySelectorAll('[data-corner]').forEach(function (el) {
      el.addEventListener('click', function () { self.game.modes.shootoutKick(parseFloat(el.dataset.corner)); });
    });
    var again = document.getElementById('btn-so-again');
    if (again) again.addEventListener('click', function () { self.game.modes.startShootout(); });
    var menu = document.getElementById('btn-so-menu');
    if (menu) menu.addEventListener('click', function () { self.game.modes.setScreen('menu'); self.showHud(false); });
  };

  UI.prototype.screenTrophy = function () {
    var modes = this.game.modes;
    var title = modes.modeId === 'cup' ? 'CUP CHAMPIONS!' : 'TOURNAMENT CHAMPIONS!';
    this.showOverlay(
      '<h1>🏆 ' + title + '</h1>' +
      '<h2>' + modes.homeDef.name + ' lift the Super Cup!</h2>' +
      '<p style="font-size:52px">🏆⚽🎉</p>' +
      '<p>Confetti rains on the Emerald Bowl. The crowd chants your team\'s name. ' +
      'Six modes conquered — this is what champions are made of.</p>' +
      '<p><button class="btn" id="btn-trophy-menu">Main Menu</button> ' +
      '<button class="btn ghost" id="btn-trophy-again">Play Again</button></p>'
    );
    var self = this;
    document.getElementById('btn-trophy-menu').addEventListener('click', function () { modes.setScreen('menu'); self.showHud(false); });
    document.getElementById('btn-trophy-again').addEventListener('click', function () {
      modes.modeId = 'quick'; modes.setScreen('select');
    });
    this.game.renderer.burstConfetti(320, 120, 120);
    this.game.renderer.burstConfetti(960, 120, 120);
    SCS.audio.cheer(true);
    SCS.audio.goalJingle();
  };

  SCS.UI = UI;
})();
