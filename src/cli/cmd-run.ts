import { Command } from 'commander';
import os from 'node:os';
import path from 'node:path';
import ora from 'ora';
import chalk from 'chalk';
import { getServiceForSkill } from '../skills/index.js';
import { buildLevels, runSteps } from '../runtime/engine.js';
import { loadAuthStore } from '../runtime/auth-store.js';
import { loadRuneManifest } from '../runtime/loader.js';
import { logger } from '../utils/logger.js';
import { getRequiredAuthForSkill, createSkill } from '../skills/index.js';

const INSTALLED_DIR = path.join(os.homedir(), '.rune', 'installed');

function parseSetArgs(values: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const item of values) {
    const [key, ...rest] = item.split('=');
    out[key] = rest.join('=');
  }
  return out;
}

function parseSetValue(value: string, prev: string[] = []): string[] {
  prev.push(value);
  return prev;
}

export function registerRunCommand(program: Command) {
  program
    .command('run <name>')
    .description('run installed rune')
    .option('-s, --set <key=value>', 'set input variable', parseSetValue, [])
    .option('--verbose', 'verbose logs')
    .option('--dry-run', 'print dag and exit')
    .action(async (name: string, options: { set: string[]; verbose: boolean; dryRun: boolean }) => {
      const runePath = path.join(INSTALLED_DIR, name, 'rune.yaml');
      const manifest = await loadRuneManifest(runePath);
      const auth = await loadAuthStore();
      const variables = parseSetArgs(options.set || []);

      const uniqueSkills = [...new Set(manifest.steps.map((s) => s.skill))];
      for (const skillName of uniqueSkills) {
        const skill = createSkill(skillName);
        const service = getServiceForSkill(skillName);
        skill.validateAuth(auth[service] || {});
        const required = getRequiredAuthForSkill(skillName);
        const missing = required.filter((key) => !(auth[service] || {})[key]);
        if (missing.length > 0) {
          throw new Error(`Missing auth for ${service}: ${missing.join(', ')}.`);
        }
      }

      const levels = buildLevels(manifest.steps);
      if (options.dryRun) {
        logger.info(`DAG for ${manifest.name}:`);
        for (let i = 0; i < levels.length; i++) {
          logger.info(`Level ${i + 1}: ${levels[i].join(' -> ')}`);
        }
        return;
      }

      const spinner = ora('Running rune').start();
      const { results } = await runSteps(manifest.steps, auth, variables, {
        verbose: options.verbose,
        onLevelStart: (levelIndex, stepIds) => {
          spinner.text = `Level ${levelIndex}: ${stepIds.join(', ')}`;
        },
        onStepComplete: (result) => {
          const color = result.status === 'success'
            ? chalk.green
            : result.status === 'error'
            ? chalk.red
            : chalk.yellow;
          spinner.text = `${color(result.status.toUpperCase())}: ${result.stepId}`;
        },
      });

      const total = manifest.steps.length;
      const success = Object.values(results).filter((r) => r.status === 'success').length;
      const skipped = Object.values(results).filter((r) => r.status === 'skipped').length;
      const failed = Object.values(results).filter((r) => r.status === 'error').length;

      if (failed > 0) {
        spinner.fail(`Failed (${failed}/${total})`);
      } else {
        spinner.succeed(`Finished (${success}/${total} success, ${skipped} skipped)`);
      }

      for (const step of manifest.steps) {
        const result = results[step.id];
        if (result.status === 'error' && options.verbose) {
          logger.error(`${step.id}: ${result.error}`);
        }
      }
    });
}
