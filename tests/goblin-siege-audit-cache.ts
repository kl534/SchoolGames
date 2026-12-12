/**
 * The saved fort audit (`tests/goblin-siege-audit-results.json`): fingerprints and file helpers.
 * Node only. Used by `scripts/audit.ts` (writes the file) and `tests/goblin-siege-audit.test.ts`.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORTS } from '../src/games/goblin-siege/forts';
import { WORLDS, worldOf } from '../src/games/goblin-siege/worlds';

const root = fileURLToPath(new URL('..', import.meta.url));
const gameDir = join(root, 'src/games/goblin-siege');

export const RESULTS_PATH = join(root, 'tests/goblin-siege-audit-results.json');
export const AUDIT_SEEDS = [1, 2, 3] as const;

export interface SavedSeed {
  cleared: boolean;
  shots: number;
  stuckAt: number | null;
}

export interface SavedFort {
  index: number;
  name: string;
  fort: string;
  seeds: Record<string, SavedSeed>;
}

export interface SavedAudit {
  code: string;
  forts: SavedFort[];
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

/** Game-local modules a file imports (`from './x'`), forts-*.ts and world-forts.ts data files left out. */
function localImports(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const found: string[] = [];
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*'(\.\/[^']+)'/g)) {
    const path = resolve(dirname(file), `${m[1]}.ts`);
    if (dirname(path) !== gameDir || !existsSync(path)) continue;
    if (/\/(forts-[^/]+|world-forts)\.ts$/.test(path)) continue;
    found.push(path);
  }
  return found;
}

/** Every file the audit's outcome depends on: `audit.ts` and what it imports, recursively, sorted. */
export function fingerprintFiles(): string[] {
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    localImports(file).forEach(walk);
  };
  walk(join(gameDir, 'audit.ts'));
  walk(join(gameDir, 'physics.ts'));
  return [...seen].sort();
}

/** The cannon-es version in package-lock.json. */
function cannonVersion(): string {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  return String(lock.packages?.['node_modules/cannon-es']?.version ?? 'unknown');
}

/** SHA-256 over the audit's source files and the cannon-es version. */
export function codeFingerprint(): string {
  const parts = fingerprintFiles().map(
    (f) => `${f.slice(root.length)}\n${readFileSync(f, 'utf8')}`,
  );
  return sha([...parts, `cannon-es ${cannonVersion()}`].join('\n----\n'));
}

/** SHA-256 over one fort, its index and its world's sturdiness. */
export function fortFingerprint(index: number): string {
  return sha(JSON.stringify([FORTS[index], index, WORLDS[worldOf(index)].sturdiness]));
}

export function loadSaved(): SavedAudit | null {
  if (!existsSync(RESULTS_PATH)) return null;
  return JSON.parse(readFileSync(RESULTS_PATH, 'utf8')) as SavedAudit;
}

/** Stable, line-per-fort formatting so diffs stay small. */
export function saveAudit(audit: SavedAudit): void {
  const forts = [...audit.forts].sort((a, b) => a.index - b.index);
  const lines = forts.map((f) => `    ${JSON.stringify(f)}`);
  const text = `{\n  "code": ${JSON.stringify(audit.code)},\n  "forts": [\n${lines.join(',\n')}\n  ]\n}\n`;
  writeFileSync(RESULTS_PATH, text);
}

/** Indexes whose saved entry is missing or has another fort fingerprint (all, when the code changed). */
export function staleForts(saved: SavedAudit | null): number[] {
  const all = FORTS.map((_, i) => i);
  if (!saved || saved.code !== codeFingerprint()) return all;
  return all.filter((i) => saved.forts.find((f) => f.index === i)?.fort !== fortFingerprint(i));
}

export const FROZEN_PATH = join(root, 'tests/goblin-siege-frozen.json');

/** SHA-256 of `JSON.stringify(FORTS.slice(0, upTo))`: the forts that must never change. */
export function frozenHash(upTo: number): string {
  return sha(JSON.stringify(FORTS.slice(0, upTo)));
}

export interface Frozen {
  upTo: number;
  hash: string;
}

export function loadFrozen(): Frozen {
  return JSON.parse(readFileSync(FROZEN_PATH, 'utf8')) as Frozen;
}

/** Write `tests/goblin-siege-frozen.json` for every fort there is now. */
export function saveFrozen(): Frozen {
  const frozen = { upTo: FORTS.length, hash: frozenHash(FORTS.length) };
  writeFileSync(FROZEN_PATH, `${JSON.stringify(frozen, null, 2)}\n`);
  return frozen;
}
