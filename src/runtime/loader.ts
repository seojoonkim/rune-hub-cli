import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import { RuneManifest } from './types.js';

export async function loadRuneManifest(manifestPath: string): Promise<RuneManifest> {
  const raw = await readFile(manifestPath, 'utf8');
  const parsed = parse(raw);

  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`Invalid rune manifest: ${path.basename(manifestPath)}`);
  }

  if (!Array.isArray((parsed as RuneManifest).steps)) {
    throw new Error(`Invalid rune manifest: ${path.basename(manifestPath)} (steps missing)`);
  }

  return parsed as RuneManifest;
}
