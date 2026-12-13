/**
 * The saved fort audit (`tests/goblin-siege-audit-results.json`): fingerprints and file helpers.
 * Node only. Used by `scripts/audit.ts` (writes the file) and `tests/goblin-siege-audit.test.ts`.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fortFeatures } from '../src/games/goblin-siege/fort-features';
import { FORTS } from '../src/games/goblin-siege/forts';
import { ELEMENTS } from '../src/games/goblin-siege/plugins';
import { WORLDS, worldOf } from '../src/games/goblin-siege/worlds';

const root = fileURLToPath(new URL('..', import.meta.url));
const gameDir = join(root, 'src/games/goblin-siege');
const pluginDir = join(gameDir, 'plugins');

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

/**
 * Game-local modules a file imports (`from './x'`, or `'../x'` from a plug-in), the forts-*.ts,
 * world-forts.ts and worlds.ts data files left out (a world's sturdiness is part of each of its
 * forts' fingerprints, so a new world or a new look does not make the old forts stale).
 */
function localImports(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const found: string[] = [];
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*'(\.{1,2}\/[^']+)'/g)) {
    const path = resolve(dirname(file), `${m[1]}.ts`);
    if (!existsSync(path)) continue;
    const dir = dirname(path);
    if (dir !== gameDir && dir !== pluginDir) continue;
    if (/\/(forts-[^/]+|world-forts|worlds)\.ts$/.test(path)) continue;
    found.push(path);
  }
  return found;
}

/**
 * The core files the audit's outcome depends on: `audit.ts` and `physics.ts` and what they import,
 * recursively, sorted. The plug-in folder is not core: its files count per fort (`fortFingerprint`).
 */
export function fingerprintFiles(): string[] {
  if (coreFiles) return coreFiles;
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file) || dirname(file) === pluginDir) return;
    seen.add(file);
    localImports(file).forEach(walk);
  };
  walk(join(gameDir, 'audit.ts'));
  walk(join(gameDir, 'physics.ts'));
  coreFiles = [...seen].sort();
  return coreFiles;
}
let coreFiles: string[] | null = null;
const pluginHashes = new Map<string, string>();

/** The files one plug-in adds to the core: its own and what only it imports (never another plug-in's). */
export function pluginFiles(id: string): string[] {
  const core = new Set(fingerprintFiles());
  const own = join(pluginDir, `${id}.ts`);
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file) || core.has(file)) return;
    if (dirname(file) === pluginDir && file !== own && basename(file) !== 'index.ts') {
      throw new Error(`${id}: a plug-in may not import another plug-in (${file})`);
    }
    seen.add(file);
    localImports(file).forEach(walk);
  };
  walk(own);
  return [...seen].sort();
}

/** The ids of the elements a fort has, each with a hash of the files of its plug-in, in registry order. */
export function fortPlugins(index: number): [string, string][] {
  const features = fortFeatures(FORTS[index]);
  return ELEMENTS.filter((def) => def.uses(features, FORTS[index])).map((def) => {
    if (!pluginHashes.has(def.id)) {
      const parts = pluginFiles(def.id).map(
        (f) => `${f.slice(root.length)}\n${readFileSync(f, 'utf8')}`,
      );
      pluginHashes.set(def.id, sha(parts.join('\n----\n')));
    }
    return [def.id, pluginHashes.get(def.id)!];
  });
}

/** The cannon-es version in package-lock.json. */
function cannonVersion(): string {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  return String(lock.packages?.['node_modules/cannon-es']?.version ?? 'unknown');
}

/** SHA-256 over the core source files of the audit (not the plug-ins) and the cannon-es version. */
export function codeFingerprint(): string {
  const parts = fingerprintFiles().map(
    (f) => `${f.slice(root.length)}\n${readFileSync(f, 'utf8')}`,
  );
  return sha([...parts, `cannon-es ${cannonVersion()}`].join('\n----\n'));
}

/**
 * SHA-256 over one fort, its index, its world's sturdiness and the plug-ins of the elements it uses
 * (their ids and file hashes): a plug-in a fort does not use never makes it stale.
 */
export function fortFingerprint(index: number): string {
  return sha(
    JSON.stringify([FORTS[index], index, WORLDS[worldOf(index)].sturdiness, fortPlugins(index)]),
  );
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
