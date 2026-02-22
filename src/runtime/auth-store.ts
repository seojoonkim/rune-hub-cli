import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AuthStore } from './types.js';

const AUTH_FILE = path.join(os.homedir(), '.rune', 'auth.json');

export async function loadAuthStore(): Promise<AuthStore> {
  try {
    const raw = await fs.readFile(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as AuthStore;
    if (parsed && typeof parsed === 'object') return parsed;
  } catch (error: any) {
    if (error?.code !== 'ENOENT') {
      throw error;
    }
  }

  return {};
}

export async function saveAuthStore(store: AuthStore): Promise<void> {
  const dir = path.dirname(AUTH_FILE);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(AUTH_FILE, JSON.stringify(store, null, 2), 'utf8');
  await fs.chmod(AUTH_FILE, 0o600);
}

export async function mergeServiceAuth(service: string, values: Record<string, any>): Promise<AuthStore> {
  const store = await loadAuthStore();
  store[service] = {
    ...(store[service] ?? {}),
    ...(values || {}),
  };
  await saveAuthStore(store);
  return store;
}
