// Comet Courier — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the
// kit's starter does. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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

// The gate's own caps: game/ at most 993 entries and 48 MiB, screenshots at
// most 4 files of 256 KiB, dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(checkEntry(out));
  process.exitCode = 1;
}

/**
 * A quick pre-flight over the copied tree, naming what buildDossier would
 * refuse: a missing game/index.html, too many files, an oversized file, or a
 * screenshots/ folder that breaks the image rules. It reads only listings
 * and each screenshot's first bytes, so it stays fast.
 */
function checkEntry(dir: string): string {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  let indexBytes = -1;
  try {
    indexBytes = lstatSync(join(gameDir, 'index.html')).size;
  } catch {
    problems.push('game/index.html is missing');
  }
  if (indexBytes > 1048576) problems.push(`game/index.html is ${indexBytes} bytes (max 1048576)`);
  let entries = 0;
  let bytes = 0;
  const stack = [gameDir];
  while (stack.length > 0) {
    const d = stack.pop()!;
    let names: string[] = [];
    try {
      names = readdirSync(d);
    } catch {
      problems.push(`cannot read ${d}`);
      break;
    }
    for (const name of names) {
      const p = join(d, name);
      const st = lstatSync(p);
      entries += 1;
      if (st.isDirectory()) stack.push(p);
      else if (st.isFile()) bytes += st.size;
      else problems.push(`game/${p.slice(gameDir.length + 1)} is not a plain file`);
    }
  }
  if (entries > 993) problems.push(`game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`game/ totals ${bytes} bytes (max 50331648)`);
  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((n: string) => !n.startsWith('.')).sort();
  } catch {
    problems.push('screenshots/ is missing');
  }
  if (shots.length === 0) problems.push('screenshots/ holds no image');
  if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
    const st = lstatSync(join(shotsDir, name));
    if (st.size > 262144) problems.push(`screenshots/${name} is ${st.size} bytes (max 262144)`);
  }
  return problems.length === 0
    ? 'pre-flight found nothing else wrong'
    : `pre-flight: ${problems.join('; ')}`;
}
