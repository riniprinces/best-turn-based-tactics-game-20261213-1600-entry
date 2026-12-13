// Thornbanner — Ashes of the Vale: entry packager.
//
// Copies the static game (game/) and its screenshots (screenshots/) from
// this repository into the output directory, then writes dossier.json with
// the kit's buildDossier under the competition caps. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output.
//
// The game itself is plain static files: open game/index.html in desktop
// Chrome (or serve game/ with any static HTTP server) and play — keyboard
// and mouse, no network, no build step. This program only hands it in.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

function fail(message: string): never {
  console.error(`thornbanner: ${message}`);
  process.exitCode = 1;
  throw new Error(message);
}

function checkInputs(): string[] {
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml) || !statSync(indexHtml).isFile()) {
    fail('game/index.html is missing — nothing to hand in');
  }
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    fail('screenshots/ is missing — the dossier needs its cover and scenes');
  }
  const shots = readdirSync(shotsDir)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .sort();
  if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
    fail(`screenshots/ must hold 3–${CAPS.screenshots.max} images, found ${shots.length}`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot)).size;
    if (bytes > CAPS.screenshots.max_bytes) {
      fail(`screenshots/${shot} is ${bytes} bytes, over the ${CAPS.screenshots.max_bytes}-byte cap`);
    }
  }
  return shots;
}

function countGameFiles(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = countGameFiles(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

function main(): void {
  const shots = checkInputs();
  const game = countGameFiles(gameDir);

  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(out, {
      text_max_bytes: CAPS.text_max_bytes,
      screenshots: { max: CAPS.screenshots.max, max_bytes: CAPS.screenshots.max_bytes },
      game_max_files: CAPS.game_max_files,
      game_max_bytes: CAPS.game_max_bytes,
      game_path_max_bytes: CAPS.game_path_max_bytes,
    });
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`thornbanner: dossier refused — ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);

  console.log('⚑ Thornbanner — Ashes of the Vale');
  console.log(`  game/        ${game.files} files, ${game.bytes} bytes -> ${join(out, 'game')}`);
  console.log(`  screenshots/ ${shots.length} images (${shots.join(', ')})`);
  console.log(`  dossier.json ${dossier.length} bytes -> ${join(out, 'dossier.json')}`);
  console.log('  Play it: open game/index.html in desktop Chrome, or serve game/ statically.');
}

main();
