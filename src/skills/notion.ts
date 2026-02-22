import { BaseSkill } from './_base.js';

export class NotionSkill extends BaseSkill {
  name = 'notion';
  requiredAuth = ['NOTION_API_KEY', 'NOTION_DATABASE_ID'];

  async execute(action: string, inputs: Record<string, any>, auth: Record<string, any>): Promise<Record<string, any>> {
    if (action !== 'create-page') {
      throw new Error(`Unsupported action: ${action}`);
    }

    const title = String(inputs.title || 'Untitled');
    const content = String(inputs.content || '');
    const chunks = this.chunkText(content, 500);

    const response = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${auth.NOTION_API_KEY}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        parent: {
          database_id: auth.NOTION_DATABASE_ID,
        },
        properties: {
          Name: {
            title: [
              {
                type: 'text',
                text: {
                  content: title,
                },
              },
            ],
          },
        },
        children: chunks.map((chunk) => ({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: chunk,
                },
              },
            ],
          },
        })),
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Notion create-page failed: ${text}`);
    }

    const data = (await response.json()) as any;
    return {
      page_id: data.id,
      url: data.url,
    };
  }

  private chunkText(source: string, size: number): string[] {
    const out: string[] = [];
    for (let i = 0; i < source.length; i += size) {
      out.push(source.slice(i, i + size));
    }
    return out.length === 0 ? [''] : out;
  }
}
