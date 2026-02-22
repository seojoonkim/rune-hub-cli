import Anthropic from '@anthropic-ai/sdk';
import { BaseSkill } from './_base.js';

export class ClaudeSkill extends BaseSkill {
  name = 'claude';
  requiredAuth = ['ANTHROPIC_API_KEY'];

  async execute(action: string, inputs: Record<string, any>, auth: Record<string, any>): Promise<Record<string, any>> {
    if (action !== 'chat') {
      throw new Error(`Unsupported action: ${action}`);
    }

    const client = new Anthropic({ apiKey: auth.ANTHROPIC_API_KEY });
    const model = inputs.model || 'claude-opus-4-5';
    const system = inputs.system;
    const prompt = inputs.prompt;

    const response = await client.messages.create({
      model,
      max_tokens: 1024,
      ...(system ? { system } : {}),
      messages: [{ role: 'user', content: String(prompt || '') }],
    });

    const text = response.content
      .filter((chunk): chunk is { type: 'text'; text: string } => chunk.type === 'text')
      .map((chunk) => chunk.text)
      .join('');

    return { text };
  }
}
