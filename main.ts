// Hands Kite Harbor GP in: copies game/ and screenshots/ to /output and writes /output/dossier.json with
// the vendored make.fun library. Node 22, standard library only. Run it away from the grader with
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const PARTS = ['game', 'screenshots'];

/** The limits the bounty's gate puts on an entry (RULES.txt, The gate and The dossier). */
const LIMITS: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
for (const part of PARTS) {
  // A file left by an earlier local run must not find its way into the dossier.
  rmSync(join(output, part), { recursive: true, force: true });
  cpSync(join(repository, part), join(output, part), { recursive: true });
}

try {
  const dossier = buildDossier(output, LIMITS);
  writeFileSync(join(output, 'dossier.json'), dossier);
  console.log(`Kite Harbor GP: dossier.json written, ${dossier.length} bytes`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`Kite Harbor GP: no dossier.json, the kit refused the entry: ${error.message}`);
  process.exitCode = 1;
}
