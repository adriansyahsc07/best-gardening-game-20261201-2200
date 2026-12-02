// Sunpatch Farm — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser; it plays fully offline). This program prepares the entry
// the judge reads: it copies game/ and screenshots/ into the output
// directory and asks the vendored make.fun library to build dossier.json
// from them, under the scorer's caps. If the library refuses, the refusal
// is printed and the program exits 1, so a local run shows the problem
// before anything is submitted.
//
// Run it the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer applies to a game entry: dossier text budget, at most
// 4 screenshots of at most 256 KiB each, and the game tree's file, byte and
// path limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stage() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    mkdirSync(join(out, 'screenshots'), { recursive: true });
    cpSync(shots, join(out, 'screenshots'), { recursive: true });
  }
}

/** A one-line receipt for a local run: what was staged and how big the dossier came out. */
function receipt() {
  const count = (dir: string): number => {
    let n = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      n += entry.isDirectory() ? count(join(dir, entry.name)) : 1;
    }
    return n;
  };
  const gameFiles = count(join(out, 'game'));
  const shotsDir = join(out, 'screenshots');
  const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).length : 0;
  const bytes = statSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: Sunpatch Farm handed in — ${gameFiles} game files, ${shots} screenshots, dossier.json ${bytes} bytes.`);
}

function main() {
  stage();
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  receipt();
}

main();
