/* Super Cup Soccer v2 — config.js
   Every tunable number of the game lives here: pitch geometry, match length,
   physics constants, difficulty presets, weather, stadiums and mode list. */
(function () {
  'use strict';
  var SCS = window.SCS = window.SCS || {};

  SCS.CONFIG = {
    title: 'Super Cup Soccer v2',
    version: '2.0.0',
    canvasWidth: 1280,
    canvasHeight: 720,
    // Playable pitch rectangle inside the canvas (crowd stands sit above/below).
    pitch: { x: 90, y: 96, w: 1100, h: 528 },
    goalDepth: 34,
    goalWidth: 148,
    ballRadius: 9,
    playerRadius: 15,
    teamSize: 7,          // 7v7 — goalkeeper + 6 outfield
    streetSize: 3,        // Street 3v3
    halfLengthSeconds: 150, // a half lasts 2:30 of real time
    shootoutRounds: 5,
    maxStamina: 100,
    sprintDrain: 26,      // stamina per second while sprinting
    sprintRegen: 15,      // stamina per second while resting
    sprintMin: 12,        // need this much stamina to start a sprint
  };

  SCS.DIFFICULTIES = [
    { id: 'amateur',    name: 'Amateur',     label: 'Relaxed defending, slow keeper',  aiSpeed: 0.82, aiPress: 0.45, aiShot: 0.55, keeper: 0.55, stamina: 1.25 },
    { id: 'pro',        name: 'Pro',         label: 'Balanced, fair challenge',         aiSpeed: 0.95, aiPress: 0.65, aiShot: 0.72, keeper: 0.72, stamina: 1.0 },
    { id: 'legend',     name: 'Legend',      label: 'Tight marking, quick counters',    aiSpeed: 1.06, aiPress: 0.82, aiShot: 0.85, keeper: 0.85, stamina: 0.9 },
    { id: 'worldclass', name: 'World Class', label: 'Relentless press, elite keeper',   aiSpeed: 1.16, aiPress: 0.95, aiShot: 0.95, keeper: 0.95, stamina: 0.8 },
  ];

  SCS.MODES = [
    { id: 'quick',      name: 'Quick Match',       tag: 'One match, 7v7, pick any two teams',        players: 7 },
    { id: 'cup',        name: 'Cup Run',           tag: 'Win 3 knock-out rounds, lift the cup',      players: 7 },
    { id: 'shootout',   name: 'Penalty Shootout',  tag: 'Best of 5 from the spot — nerve test',      players: 1 },
    { id: 'practice',   name: 'Practice Ground',   tag: 'Free play: shooting, corners, free kicks',  players: 7 },
    { id: 'tournament', name: 'Tournament',        tag: '8-team bracket, quarter to final',          players: 7 },
    { id: 'street',     name: 'Street 3v3',        tag: 'Small cage pitch, fast and scrappy',        players: 3 },
  ];

  // Team mentality: how high the team pushes up. Keys 1 / 2 / 3 switch it
  // live during a match; the AI support runs and pressing follow it.
  SCS.MENTALITIES = [
    { id: 'defensive', name: 'Defensive', push: 60,  press: 0.45, label: 'Sit deep, protect the lead' },
    { id: 'balanced',  name: 'Balanced',  push: 130, press: 0.65, label: 'Standard shape' },
    { id: 'attacking', name: 'Attacking', push: 210, press: 0.9,  label: 'Everyone forward, chase the game' },
  ];

  SCS.WEATHER = [
    { id: 'sunny',  name: 'Sunny',  friction: 1.0,  ballSlip: 1.0,  rain: 0,    sky: '#79c4ef' },
    { id: 'cloudy', name: 'Cloudy', friction: 0.98, ballSlip: 1.0,  rain: 0,    sky: '#9db8c6' },
    { id: 'rain',   name: 'Rain',   friction: 0.9,  ballSlip: 1.35, rain: 130,  sky: '#5f7d95' },
    { id: 'storm',  name: 'Storm',  friction: 0.85, ballSlip: 1.55, rain: 260,  sky: '#46586a' },
  ];

  SCS.STADIUMS = [
    { id: 'day',   name: 'Day — Emerald Bowl',   night: false, crowd: 0.9,  flood: 0 },
    { id: 'dusk',  name: 'Dusk — Sunset Arena',  night: false, crowd: 1.0,  flood: 0.35 },
    { id: 'night', name: 'Night — Starlight Dome', night: true, crowd: 1.15, flood: 1 },
  ];

  // Physics tuning shared by ball and players.
  SCS.PHYSICS = {
    ballFriction: 0.985,   // per-frame velocity retention on grass
    ballBounce: 0.62,      // wall / post bounce retention
    maxBallSpeed: 17,
    shotPower: 15.5,
    passPower: 9.5,
    throughPower: 12,
    playerAccel: 0.55,
    playerMaxSpeed: 3.4,
    sprintMultiplier: 1.55,
    tackleRange: 30,
    tackleCooldown: 1.1,   // seconds
    keeperDiveSpeed: 7.5,
    keeperReach: 46,
  };

  // Commentary lines the match commentator cycles through.
  SCS.COMMENTARY = {
    kickoff: ['And we are underway at the {stadium}!', 'The referee blows the whistle — play is on!', 'Both teams are out, the crowd is roaring!'],
    pass: ['Neat passing move down the wing.', 'One-touch football, lovely to watch.', 'Patient build-up from the back.'],
    shot: ['He shoots! What a strike!', 'A thunderous effort on goal!', 'He lets fly from distance!'],
    save: ['What a save by the goalkeeper!', 'The keeper gets a strong hand to it!', 'Brilliant reflexes between the posts!'],
    tackle: ['A crunching sliding tackle!', 'Perfectly timed challenge!', 'He wins it back with a slide!'],
    corner: ['Corner kick — bodies pile into the box.', 'The corner swings in dangerously...'],
    freekick: ['Free kick in a dangerous area.', 'He stands over the ball...'],
    goal: ['GOAL! The net bulges and the crowd erupts!', 'GOAL! An absolute screamer!', 'GOAL! Clinical finish, unstoppable!'],
    halftime: ['Half time — the teams head to the tunnel.', 'The whistle goes for half time.'],
    fulltime: ['Full time! What a match that was!', 'The final whistle blows!'],
    rain: ['The rain is making the ball skid — keepers beware!', 'Slick surface tonight, the ball is flying.'],
    goldenGoal: ['Golden goal — the next goal wins the whole tie!', 'Sudden death now. One mistake and it is over.'],
    comeback: ['What a comeback this would be!', 'The momentum has swung completely!'],
    sub: ['Fresh legs on — the new man sprints straight into the action.', 'A change from the bench, and the crowd applauds.'],
    nearMiss: ['Inches wide! The crowd gasps as one.', 'So close — the ball whistles past the post!'],
    derby: ['A derby atmosphere tonight — every tackle matters.', 'The stands are bouncing, this one means everything.'],
  };

  // Loading-screen tips shown under the menu while the game boots.
  SCS.TIPS = [
    'Tip: hold Shift to sprint, but watch the stamina bar — empty legs cannot chase.',
    'Tip: press C for a through ball into space ahead of your runner.',
    'Tip: in the rain the ball skids further — keep shots low and hard.',
    'Tip: slide tackle with S only when you are close, or you will fly past the ball.',
    'Tip: the keeper dives best against central shots — aim for the corners.',
    'Tip: switch control automatically by winning the ball with a teammate.',
    'Tip: corners are dangerous — aim for the far post where runners crash in.',
    'Tip: a tired team concedes late. Save your sprint for the final minutes.',
    'Tip: press 1 for Defensive when you lead late — your team sits deeper.',
    'Tip: press 3 for Attacking when you chase a goal — everyone pushes up.',
    'Tip: half-time subs replace your most tired player automatically.',
    'Tip: the far-post corner routine is your best friend against tall keepers.',
    'Tip: practice drills reset with R — chase a perfect 10 in shooting.',
    'Tip: derby matches start the crowd one notch louder — ride the noise.',
    'Tip: the keeper rushes out when danger is close — chip him with a high shot.',
  ];

  // Player first/last name pools for generated squads (all original).
  SCS.NAME_POOLS = {
    first: ['Arlo', 'Bram', 'Cato', 'Dario', 'Emil', 'Felix', 'Gus', 'Hugo', 'Ivo', 'Jasper', 'Kian', 'Leo', 'Milo', 'Nils', 'Oscar', 'Pavel', 'Quinn', 'Ravi', 'Stefan', 'Tomas', 'Umar', 'Viktor', 'Wesley', 'Yusuf', 'Zeke', 'Anders', 'Bruno', 'Casper'],
    last: ['Vane', 'Kova', 'Lind', 'Marsh', 'Novak', 'Reyes', 'Stone', 'Frost', 'Hale', 'Berg', 'Costa', 'Drake', 'Ferro', 'Gomes', 'Haas', 'Ivers', 'Jansen', 'Kruger', 'Lopez', 'Marek', 'Nilsen', 'Ortiz', 'Petrov', 'Quist', 'Rossi', 'Silva', 'Thorne', 'Vidal'],
  };

  SCS.ROLES = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW'];
  SCS.STREET_ROLES = ['GK', 'MF', 'FW'];

  SCS.TEAM_DEFS = [
    { id: 'falcons',  name: 'Crimson Falcons', short: 'FAL', home: '#d7263d', away: '#ffffff', att: 86, def: 82, spd: 84 },
    { id: 'sharks',   name: 'Azure Sharks',   short: 'SHK', home: '#1b6fd0', away: '#ffd94d', att: 84, def: 85, spd: 86 },
    { id: 'wolves',   name: 'Iron Wolves',     short: 'WLV', home: '#5b6770', away: '#e8e8e8', att: 82, def: 88, spd: 80 },
    { id: 'eagles',   name: 'Golden Eagles',   short: 'EGL', home: '#f2a900', away: '#1c2733', att: 88, def: 80, spd: 87 },
    { id: 'storm',    name: 'Emerald Storm',   short: 'STM', home: '#0d8a4d', away: '#ffffff', att: 85, def: 83, spd: 85 },
    { id: 'comets',   name: 'Violet Comets',   short: 'CMT', home: '#7b2fbe', away: '#ffe066', att: 83, def: 81, spd: 89 },
    { id: 'tigers',   name: 'Amber Tigers',    short: 'TGR', home: '#ff7a1a', away: '#222222', att: 87, def: 79, spd: 88 },
    { id: 'kings',    name: 'Royal Kings',     short: 'KNG', home: '#20242e', away: '#c9a227', att: 84, def: 86, spd: 82 },
    { id: 'waves',    name: 'Coral Waves',     short: 'WAV', home: '#00a8b5', away: '#ff6b6b', att: 81, def: 84, spd: 86 },
    { id: 'bears',    name: 'Polar Bears',     short: 'POL', home: '#eef4f7', away: '#33506b', att: 80, def: 87, spd: 78 },
    { id: 'foxes',    name: 'Scarlet Foxes',   short: 'FOX', home: '#c0392b', away: '#f5d76e', att: 85, def: 80, spd: 90 },
    { id: 'dragons',  name: 'Jade Dragons',    short: 'DRG', home: '#1f7a3a', away: '#ffd700', att: 89, def: 82, spd: 86 },
    { id: 'hawks',    name: 'Desert Hawks',    short: 'HWK', home: '#b5892e', away: '#3b2f2f', att: 82, def: 83, spd: 84 },
    { id: 'orcas',    name: 'Midnight Orcas',  short: 'ORC', home: '#101820', away: '#7fd4ff', att: 83, def: 85, spd: 83 },
    { id: 'lynx',     name: 'Silver Lynx',     short: 'LYN', home: '#8d99ae', away: '#e63946', att: 84, def: 82, spd: 87 },
    { id: 'phoenix',  name: 'Fire Phoenix',    short: 'PHX', home: '#e5383b', away: '#ffba08', att: 88, def: 81, spd: 88 },
    { id: 'glacier',  name: 'Glacier Giants',   short: 'GLA', home: '#a8d8ea', away: '#0b3954', att: 81, def: 86, spd: 79 },
    { id: 'vipers',   name: 'Neon Vipers',      short: 'VIP', home: '#39ff6a', away: '#111111', att: 86, def: 80, spd: 91 },
    { id: 'sultans',  name: 'Golden Sultans',   short: 'SUL', home: '#d4af37', away: '#5c1a1a', att: 85, def: 84, spd: 83 },
    { id: 'ravens',   name: 'Storm Ravens',     short: 'RVN', home: '#2b2d42', away: '#edf2f4', att: 83, def: 85, spd: 85 },
  ];

  // Fierce rivalries: when these two meet, the commentator calls it a derby
  // and the crowd excitement starts one notch higher.
  SCS.RIVALRIES = [
    { a: 'falcons',  b: 'eagles',   name: 'Battle of the Birds' },
    { a: 'sharks',   b: 'waves',    name: 'Ocean Derby' },
    { a: 'wolves',   b: 'foxes',    name: 'Forest Derby' },
    { a: 'tigers',   b: 'dragons',  name: 'Clash of the Beasts' },
    { a: 'kings',    b: 'phoenix',  name: 'Crown vs Flame' },
    { a: 'storm',    b: 'comets',   name: 'Sky Derby' },
    { a: 'bears',    b: 'glacier',  name: 'Ice Derby' },
    { a: 'vipers',   b: 'ravens',   name: 'Neon Night Derby' },
    { a: 'sultans',  b: 'kings',    name: 'Royal Derby' },
    { a: 'hawks',    b: 'falcons',  name: 'Desert Wings Derby' },
    { a: 'orcas',    b: 'sharks',   name: 'Deep Sea Derby' },
    { a: 'lynx',     b: 'wolves',   name: 'Hunter Derby' },
    { a: 'comets',   b: 'phoenix',  name: 'Fireworks Derby' },
    { a: 'eagles',   b: 'hawks',    name: 'Raptor Derby' },
  ];

  SCS.rivalryName = function (homeId, awayId) {
    var found = null;
    SCS.RIVALRIES.forEach(function (r) {
      if ((r.a === homeId && r.b === awayId) || (r.a === awayId && r.b === homeId)) found = r.name;
    });
    return found;
  };

  SCS.KEYS = {
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    shoot: ['Space'], pass: ['KeyX'], through: ['KeyC'],
    tackle: ['KeyS'], sprint: ['ShiftLeft', 'ShiftRight'],
    pause: ['KeyP', 'Escape'], mute: ['KeyM'], restart: ['KeyR'],
  };

  SCS.util = {
    clamp: function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    dist: function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); },
    angleTo: function (x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); },
    pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    fmtClock: function (sec) {
      sec = Math.max(0, Math.floor(sec));
      var m = Math.floor(sec / 60), s = sec % 60;
      return (m < 10 ? '0' + m : '' + m) + ':' + (s < 10 ? '0' + s : '' + s);
    },
    shuffle: function (arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    },
  };
})();
