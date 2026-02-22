import { Command } from 'commander';
import inquirer from 'inquirer';
import { loadAuthStore, mergeServiceAuth } from '../runtime/auth-store.js';
import { logger } from '../utils/logger.js';

interface FieldDef {
  name: string;
  message: string;
  type?: 'input' | 'password';
}

interface ServiceDef {
  service: string;
  fields: FieldDef[];
}

const SERVICE_DEFINITIONS: Record<string, ServiceDef> = {
  gmail: {
    service: 'gmail',
    fields: [
      { name: 'GMAIL_CLIENT_ID', message: 'GMAIL_CLIENT_ID' },
      { name: 'GMAIL_CLIENT_SECRET', message: 'GMAIL_CLIENT_SECRET' },
      { name: 'GMAIL_REFRESH_TOKEN', message: 'GMAIL_REFRESH_TOKEN' },
    ],
  },
  openweathermap: {
    service: 'openweathermap',
    fields: [{ name: 'OPENWEATHER_API_KEY', message: 'OPENWEATHER_API_KEY' }],
  },
  brave: {
    service: 'brave',
    fields: [{ name: 'BRAVE_API_KEY', message: 'BRAVE_API_KEY' }],
  },
  anthropic: {
    service: 'anthropic',
    fields: [{ name: 'ANTHROPIC_API_KEY', message: 'ANTHROPIC_API_KEY' }],
  },
  claude: {
    service: 'anthropic',
    fields: [{ name: 'ANTHROPIC_API_KEY', message: 'ANTHROPIC_API_KEY' }],
  },
  telegram: {
    service: 'telegram',
    fields: [
      { name: 'TELEGRAM_BOT_TOKEN', message: 'TELEGRAM_BOT_TOKEN' },
      { name: 'TELEGRAM_CHAT_ID', message: 'TELEGRAM_CHAT_ID' },
    ],
  },
  notion: {
    service: 'notion',
    fields: [
      { name: 'NOTION_API_KEY', message: 'NOTION_API_KEY' },
      { name: 'NOTION_DATABASE_ID', message: 'NOTION_DATABASE_ID' },
    ],
  },
};

function normalizeService(service: string): string {
  const value = service.trim().toLowerCase();
  return value === 'claude' ? 'anthropic' : value;
}

function toPromptFields(fields: FieldDef[]) {
  return fields.map((field) => ({
    name: field.name,
    type: field.type === 'password' ? 'password' : 'input',
    message: field.message,
  }));
}

export function registerAuthCommand(program: Command) {
  program
    .command('auth <service>')
    .description('configure auth for service (or list with: rune auth list)')
    .action(async (service: string) => {
      if (service.toLowerCase() === 'list') {
        const store = await loadAuthStore();
        const keys = Object.keys(store);
        if (keys.length === 0) {
          logger.info('No auths configured yet.');
          return;
        }

        logger.info('Configured auth services:');
        for (const key of keys) {
          logger.info(`- ${key}`);
        }
        return;
      }

      const resolved = normalizeService(service);
      const definition = SERVICE_DEFINITIONS[resolved] || SERVICE_DEFINITIONS[service.toLowerCase()];
      if (!definition) {
        logger.error(`Unknown service: ${service}`);
        return;
      }

      const answers = await inquirer.prompt(toPromptFields(definition.fields));
      await mergeServiceAuth(definition.service, answers);
      logger.success(`Saved auth for ${definition.service}`);
    });
}
