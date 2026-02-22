import { BaseSkill } from './_base.js';
import { GmailSkill } from './gmail.js';
import { OpenWeatherSkill } from './openweathermap.js';
import { BraveSearchSkill } from './brave-search.js';
import { ClaudeSkill } from './claude.js';
import { TelegramSkill } from './telegram.js';
import { CoinGeckoSkill } from './coingecko.js';
import { ArxivSkill } from './arxiv.js';
import { NotionSkill } from './notion.js';

type SkillFactory = () => BaseSkill;

const SKILL_FACTORIES: Record<string, SkillFactory> = {
  gmail: () => new GmailSkill(),
  openweathermap: () => new OpenWeatherSkill(),
  'brave-search': () => new BraveSearchSkill(),
  claude: () => new ClaudeSkill(),
  telegram: () => new TelegramSkill(),
  coingecko: () => new CoinGeckoSkill(),
  arxiv: () => new ArxivSkill(),
  notion: () => new NotionSkill(),
};

const SKILL_SERVICE_MAP: Record<string, string> = {
  gmail: 'gmail',
  openweathermap: 'openweathermap',
  'brave-search': 'brave',
  claude: 'anthropic',
  telegram: 'telegram',
  coingecko: 'coingecko',
  arxiv: 'arxiv',
  notion: 'notion',
};

export function createSkill(name: string): BaseSkill {
  const factory = SKILL_FACTORIES[name];
  if (!factory) {
    throw new Error(`Unknown skill: ${name}`);
  }
  return factory();
}

export function getServiceForSkill(name: string): string {
  return SKILL_SERVICE_MAP[name] ?? name;
}

export function getRequiredAuthForSkill(name: string): string[] {
  return createSkill(name).requiredAuth;
}
