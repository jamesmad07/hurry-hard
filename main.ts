// HURRY HARD! — Rival Skip Ladder, Called-Shot Drills & Ghost Replay (8-End Curling vs AI).
// Hand-in program (Node 22, standard library only): copies the static game
// in game/ and the screenshots in screenshots/ to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json with the
// vendored make.fun library, exactly as the kit starter does.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files: open game/index.html in desktop
// Chrome, or serve the folder with any static HTTP server. No build step,
// no network requests, no external assets.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game tree limits from the kit rules.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
