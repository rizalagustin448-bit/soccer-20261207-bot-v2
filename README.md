# Super Cup Soccer v2 — 7v7 World Cup Arcade Football

A complete, original arcade soccer game that plays offline in a desktop
browser from static files. No libraries, no network requests, no build step:
open `game/index.html` from any static server and play.

## How to play

Serve the `game/` folder, then open it in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move the controlled player (yellow ring + arrow) |
| Space | Shoot (aims at goal, shots rise and bend) |
| X | Pass to the best-placed teammate |
| C | Through ball into space ahead of a runner |
| S | Slide tackle (timed — mistime it and you fly past) |
| Shift | Sprint (drains the stamina bar, recover by resting) |
| P / Esc | Pause · M mute · R restart |

Control switches automatically to the teammate who wins the ball.

## Modes (6)

- **Quick Match** — one 7v7 match, any two of the 16 original teams.
- **Cup Run** — win three knock-out rounds; a draw goes to golden goal, then lift the cup.
- **Penalty Shootout** — best of 5 from the spot against a keeper who reads corners.
- **Practice Ground** — free play with no clock pressure: shooting, corners, free kicks.
- **Tournament** — an 8-team bracket from quarter-final to final, with live scores.
- **Street 3v3** — a small cage pitch, fast and scrappy.

## Difficulty (4)

Amateur, Pro, Legend, World Class — each tunes the AI's speed, pressing,
shooting and the keeper's dive reactions.

## What is inside

- **7v7 football** with formations, support runs, pressing, marking, a
  second presser in your own third, and a diving goalkeeper who tracks the
  shot line and rushes out on danger. Every squad also carries five named
  substitutes on the bench.
- **Set pieces**: corners (far-post routine), free kicks, goal kicks, and
  golden-goal extra time in knock-out ties. Touchlines bounce in arcade
  style so play keeps flowing.
- **Stamina + sprint**, slide tackles with a foul chance, shot curve
  (Magnus effect), and rain that makes the ball skid further.
- **Weather**: Sunny, Cloudy, Rain, Storm — each changes ball friction.
- **Stadiums**: day, dusk and a night dome with floodlight cones.
- **Commentary**: a text commentator calls the play, plus a full stats
  table at full time — shots, passes, tackles, corners, fouls, possession,
  distance run and a rating for every player, with Man of the Match.
- **Feel**: confetti, screen shake, slow-motion on goals, a Mexican wave
  and a roaring crowd, and fully synthesised WebAudio sound — whistle,
  kick thump, post clang, crowd cheer, chants, air horn and a goal jingle.
  No audio files are loaded.

## Structure

```
game/
  index.html        page shell, HUD, overlay screens
  style.css         stage, scoreboard, panels, banner
  js/config.js      tuning, difficulties, modes, weather, stadiums, teams
  js/audio.js       WebAudio synth: whistle, kicks, crowd, horn, jingle
  js/teams.js       squad generation, formations, bench, brackets, cup draws
  js/physics.js     ball + player physics, spin/curve, tackles, trapping
  js/ai.js          support runs, pressing, marking, keeper dives, shootouts
  js/match.js       clock, halves, goals, set pieces, stats, golden goal
  js/render.js      pitch, goals, kits, crowd, rain, confetti, floodlights
  js/modes.js       the six modes and their screens
  js/ui.js          scoreboard, commentary, menus, brackets, trophy screen
  js/main.js        boot, game loop, input, ?shot= demo scenes
main.ts             entrypoint: copies game/ + screenshots/ to /output,
                    writes /output/dossier.json via vendor/makefun-game.ts
screenshots/        4 real renders of the game's own code (menu, live play,
                    goal celebration, full time)
```

Screenshot scenes are real renders: load the game with `?shot=menu`,
`?shot=play`, `?shot=goal` or `?shot=final` to stage each one.

## License

MIT — see `LICENSE`.
