import { BaseSkill } from './_base.js';

export class BraveSearchSkill extends BaseSkill {
  name = 'brave-search';
  requiredAuth = ['BRAVE_API_KEY'];

  async execute(action: string, inputs: Record<string, any>, auth: Record<string, any>): Promise<Record<string, any>> {
    if (!['search', 'news'].includes(action)) {
      throw new Error(`Unsupported action: ${action}`);
    }

    const query = inputs.query;
    if (!query) {
      throw new Error('query is required');
    }

    const url = new URL(action === 'search'
      ? 'https://api.search.brave.com/res/v1/web/search'
      : 'https://api.search.brave.com/res/v1/news/search');
    url.searchParams.set('q', String(query));
    url.searchParams.set('count', '5');

    const response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': auth.BRAVE_API_KEY,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Brave request failed: ${text}`);
    }

    const data = await response.json() as any;
    const list =
      (action === 'search' ? data.web?.results : data.results) || [];

    const results = Array.isArray(list)
      ? list.slice(0, 5).map((item: any) => ({
          title: item.title || '',
          url: item.url || item.links?.href || '',
          description: item.description || item.meta_url || '',
        }))
      : [];

    return { results };
  }
}
