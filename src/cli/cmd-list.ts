import { Command } from 'commander';
import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../utils/logger.js';
import { loadRuneManifest } from '../runtime/loader.js';

const INSTALLED_DIR = path.join(os.homedir(), '.rune', 'installed');

export function registerListCommand(program: Command) {
  program
    .command('list')
    .description('list installed runes')
    .action(async () => {
      try {
        const entries = await fs.readdir(INSTALLED_DIR, { withFileTypes: true });
        const names = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

        if (names.length === 0) {
          logger.info('No runes installed.');
          return;
        }

        for (const name of names) {
          const manifestPath = path.join(INSTALLED_DIR, name, 'rune.yaml');
          try {
            const manifest = await loadRuneManifest(manifestPath);
            logger.info(`- ${manifest.name} (${manifest.version})`);
          } catch {
            logger.info(`- ${name}`);
          }
        }
      } catch {
        logger.info('No runes installed.');
      }
    });
}
