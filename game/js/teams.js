/* Super Cup Soccer v2 — teams.js
   Builds squads from the 16 original team definitions: generated names,
   per-player attributes, 7v7 formations (and 3v3 street roles), plus the
   8-team tournament bracket and cup-round draw helpers. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};
  var U = SCS.util;

  function makePlayer(teamDef, role, index, isUser) {
    var first = U.pick(SCS.NAME_POOLS.first);
    var last = U.pick(SCS.NAME_POOLS.last);
    var base = role === 'GK' ? teamDef.def : (role === 'FW' ? teamDef.att : (teamDef.att + teamDef.def) / 2);
    var jitter = function () { return Math.round((Math.random() * 10 - 5)); };
    return {
      id: teamDef.id + '-' + index,
      teamId: teamDef.id,
      name: first + ' ' + last,
      shortName: first.charAt(0) + '. ' + last,
      number: index + 1,
      role: role,
      x: 0, y: 0, vx: 0, vy: 0,
      homeX: 0, homeY: 0,            // formation anchor
      speed: U.clamp((teamDef.spd + jitter()) / 26, 2.2, 4.2),
      shoot: U.clamp((base + jitter()) / 26, 2.4, 4.4),
      pass: U.clamp((base + jitter()) / 26, 2.4, 4.4),
      tackle: U.clamp((teamDef.def + jitter()) / 26, 2.2, 4.2),
      stamina: 100,
      facing: 0,                 // radians; set from formation side on build
      isUser: !!isUser,
      isKeeper: role === 'GK',
      hasBall: false,
      slideT: 0,                     // sliding tackle timer
      slideCd: 0,
      diveT: 0, diveDir: 0,          // keeper dive animation
      celebrateT: 0,
      distance: 0,                   // metres run this match (for the stats table)
      rating: 6.0,
      goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, saves: 0,
    };
  }

  // Five substitutes on the bench, named and rated like the starters.
  function makeBench(teamDef) {
    var bench = [];
    var roles = ['DF', 'MF', 'MF', 'FW', 'FW'];
    for (var i = 0; i < 5; i++) bench.push(makePlayer(teamDef, roles[i], 11 + i, false));
    return bench;
  }

  // Recent form: five fictional last results per team, shown on the
  // team-select screen so every team feels like it has a history.
  function teamForm(teamDef) {
    var seed = 0;
    for (var i = 0; i < teamDef.id.length; i++) seed += teamDef.id.charCodeAt(i);
    var results = ['W', 'D', 'L'];
    var form = [];
    for (var j = 0; j < 5; j++) {
      seed = (seed * 9301 + 49297) % 233280;
      var r = results[Math.floor((seed / 233280) * 3)];
      // Stronger teams win a little more often.
      if (teamDef.att >= 87 && r === 'L') r = 'W';
      form.push(r);
    }
    return form.join('');
  }

  // 7v7 formation anchors, as fractions of the pitch (attacking left -> right).
  function formationSpots(size, attackingRight) {
    var spots;
    if (size === 3) {
      spots = [
        { role: 'GK', fx: 0.04, fy: 0.50 },
        { role: 'MF', fx: 0.38, fy: 0.50 },
        { role: 'FW', fx: 0.68, fy: 0.50 },
      ];
    } else {
      spots = [
        { role: 'GK', fx: 0.04, fy: 0.50 },
        { role: 'DF', fx: 0.24, fy: 0.28 },
        { role: 'DF', fx: 0.24, fy: 0.72 },
        { role: 'MF', fx: 0.46, fy: 0.24 },
        { role: 'MF', fx: 0.46, fy: 0.76 },
        { role: 'FW', fx: 0.68, fy: 0.32 },
        { role: 'FW', fx: 0.68, fy: 0.68 },
      ];
    }
    if (!attackingRight) {
      spots = spots.map(function (s) { return { role: s.role, fx: 1 - s.fx, fy: s.fy }; });
    }
    return spots;
  }

  function buildTeam(teamDef, attackingRight, size, userControlled) {
    var roles = size === 3 ? SCS.STREET_ROLES : SCS.ROLES;
    var spots = formationSpots(size, attackingRight);
    var pitch = SCS.CONFIG.pitch;
    var players = [];
    for (var i = 0; i < roles.length; i++) {
      var p = makePlayer(teamDef, roles[i], i, userControlled && i === 5);
      p.facing = attackingRight ? 0 : Math.PI;
      var s = spots[i];
      p.homeX = pitch.x + s.fx * pitch.w;
      p.homeY = pitch.y + s.fy * pitch.h;
      p.x = p.homeX; p.y = p.homeY;
      players.push(p);
    }
    return {
      def: teamDef,
      id: teamDef.id,
      name: teamDef.name,
      short: teamDef.short,
      color: teamDef.home,
      altColor: teamDef.away,
      attackingRight: attackingRight,
      players: players,
      bench: makeBench(teamDef),
      goals: 0,
      shots: 0, shotsOnTarget: 0, passes: 0, tackles: 0, possession: 0,
      corners: 0, fouls: 0,
    };
  }

  function resetPositions(team, attackingRight) {
    var spots = formationSpots(team.players.length, attackingRight);
    var pitch = SCS.CONFIG.pitch;
    team.players.forEach(function (p, i) {
      p.homeX = pitch.x + spots[i].fx * pitch.w;
      p.homeY = pitch.y + spots[i].fy * pitch.h;
      p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
      p.slideT = 0; p.diveT = 0; p.hasBall = false;
    });
  }

  function kickoffPositions(team, attackingRight) {
    resetPositions(team, attackingRight);
    var pitch = SCS.CONFIG.pitch;
    var cx = pitch.x + pitch.w / 2, cy = pitch.y + pitch.h / 2;
    var fw = team.players.filter(function (p) { return p.role === 'FW'; });
    if (fw[0]) { fw[0].x = cx - 26; fw[0].y = cy; }
    if (fw[1]) { fw[1].x = cx + 26; fw[1].y = cy + 10; }
  }

  // Pick the outfield player nearest a point (used for switching control).
  function nearestOutfield(team, x, y) {
    var best = null, bd = 1e9;
    team.players.forEach(function (p) {
      if (p.isKeeper) return;
      var d = U.dist(p.x, p.y, x, y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  function bestShooter(team) {
    var best = team.players[0];
    team.players.forEach(function (p) { if (!p.isKeeper && p.shoot > best.shoot) best = p; });
    return best;
  }

  // --- Tournament / cup draws ---------------------------------------------
  function makeBracket(teamDefs) {
    var shuffled = U.shuffle(teamDefs);
    var qf = [];
    for (var i = 0; i < 4; i++) qf.push({ a: shuffled[i * 2], b: shuffled[i * 2 + 1], scoreA: null, scoreB: null, winner: null });
    return { round: 'QF', qf: qf, sf: [], final: null, champion: null };
  }

  function advanceBracket(bracket, match) {
    var round = bracket.round;
    if (round === 'QF') {
      bracket.sf.push(match);
      if (bracket.sf.length === 2) bracket.round = 'SF';
    } else if (round === 'SF') {
      bracket.final = match;
      bracket.round = 'F';
    } else if (round === 'F') {
      bracket.champion = match.winner;
      bracket.round = 'DONE';
    }
  }

  function cupDraw(teamDefs, userTeamId) {
    var others = teamDefs.filter(function (t) { return t.id !== userTeamId; });
    var opp = U.shuffle(others).slice(0, 3);
    return [
      { label: 'Round of 16', opp: opp[0] },
      { label: 'Quarter-final', opp: opp[1] },
      { label: 'Final', opp: opp[2] },
    ];
  }

  SCS.teams = {
    buildTeam: buildTeam,
    makeBench: makeBench,
    teamForm: teamForm,
    resetPositions: resetPositions,
    kickoffPositions: kickoffPositions,
    nearestOutfield: nearestOutfield,
    bestShooter: bestShooter,
    makeBracket: makeBracket,
    advanceBracket: advanceBracket,
    cupDraw: cupDraw,
    formationSpots: formationSpots,
  };
})();
