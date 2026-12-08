// Super Cup Soccer v2 — entrypoint (Node 22+, standard library only).
//
// The game is plain static files under game/ (game/index.html plus its ES
// classic scripts and stylesheet, no build step, no network request), and
// this program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json with buildDossier
// from the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the game locally for play-testing with any static server, e.g.
//   python3 -m http.server 8080 --directory game
// then open http://localhost:8080 in desktop Chrome.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's reference/gate.json): only
// text_max_bytes shapes the dossier bytes; the others refuse an entry the
// scorer would refuse — more than 4 screenshots or one over 256 KiB, more
// than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes. game/ counts beside /output's own 1000-entry cap,
// its screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

// The dossier must be byte-identical across the grader's two runs, so the
// copy is deterministic: same files, same bytes, no timestamps in the
// output. buildDossier reads only the copied trees, never the clock.
function main(): void {
  mkdirSync(out, { recursive: true });
  copyTree(join(here, 'game'), join(out, 'game'));
  if (existsSync(join(here, 'screenshots'))) {
    copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
  }
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log('dossier written: ' + dossier.length + ' bytes');
  } catch (err) {
    if (err instanceof DossierError) {
      // buildDossier stops at its first refusal; the message names the path
      // and the cap it broke, which is where a local run reads it before
      // submitting. The grader keeps a run's output, so fix it here first.
      console.error('dossier refused: ' + err.message);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
