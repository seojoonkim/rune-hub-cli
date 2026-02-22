import { BaseSkill } from './_base.js';

export class TelegramSkill extends BaseSkill {
  name = 'telegram';
  requiredAuth = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'];

  async execute(action: string, inputs: Record<string, any>, auth: Record<string, any>): Promise<Record<string, any>> {
    if (action !== 'send') {
      throw new Error(`Unsupported action: ${action}`);
    }

    const token = auth.TELEGRAM_BOT_TOKEN;
    const chatId = auth.TELEGRAM_CHAT_ID;
    const url = `https://api.telegram.org/bot${token}/sendMessage`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: inputs.text || '',
        parse_mode: inputs.parse_mode || undefined,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Telegram request failed: ${text}`);
    }

    const data = await response.json() as any;
    return {
      message_id: data?.result?.message_id,
      ok: data?.ok,
    };
  }
}
