import { Command } from 'commander';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadRuneManifest } from '../runtime/loader.js';
import { getRequiredAuthForSkill, getServiceForSkill } from '../skills/index.js';
import { loadAuthStore } from '../runtime/auth-store.js';
import { logger } from '../utils/logger.js';

const ROOT = process.cwd();
const INSTALLED_DIR = path.join(os.homedir(), '.rune', 'installed');

function missingAuthList(manifestName: string, manifestPath: string) {
  return loadRuneManifest(manifestPath)
    .then(async (manifest) => {
      const store = await loadAuthStore();
      const missing: string[] = [];
      const uniqueSkills = [...new Set(manifest.steps.map((step) => step.skill))];

      for (const skillName of uniqueSkills) {
        const authKeys = getRequiredAuthForSkill(skillName);
        if (!authKeys.length) continue;
        const service = getServiceForSkill(skillName);
        const available = store[service] || {};
        const missingKeys = authKeys.filter((key) => !available[key]);

        if (missingKeys.length > 0) {
          missing.push(`${service} (${missingKeys.join(', ')})`);
        }
      }

      if (missing.length > 0) {
        logger.warn(`Installed: ${manifestName}`);
        logger.warn(`Missing auth: ${missing.join(', ')}`);
        logger.warn('Run: rune auth <service> to configure');
      } else {
        logger.success(`Installed: ${manifestName}`);
      }
    });
}

export function registerInstallCommand(program: Command) {
  program
    .command('install <name>')
    .description('install built-in rune')
    .action(async (name: string) => {
      const source = path.join(ROOT, 'runes', name, 'rune.yaml');
      if (!existsSync(source)) {
        logger.error(`Rune not found in repo: ${name}`);
        return;
      }

      const destination = path.join(INSTALLED_DIR, name, 'rune.yaml');
      mkdirSync(path.dirname(destination), { recursive: true });
      cpSync(source, destination, { force: true });

      await missingAuthList(name, destination);
    });
}
