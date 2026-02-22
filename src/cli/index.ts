import { Command } from 'commander';
import { registerAuthCommand } from './cmd-auth.js';
import { registerInstallCommand } from './cmd-install.js';
import { registerListCommand } from './cmd-list.js';
import { registerRunCommand } from './cmd-run.js';

export const program = new Command();

program
  .name('rune')
  .description('RuneHub CLI')
  .version('0.1.0');

registerAuthCommand(program);
registerInstallCommand(program);
registerListCommand(program);
registerRunCommand(program);

