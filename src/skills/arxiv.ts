import { BaseSkill } from './_base.js';

export class ArxivSkill extends BaseSkill {
  name = 'arxiv';
  requiredAuth: string[] = [];

  async execute(action: string, inputs: Record<string, any>): Promise<Record<string, any>> {
    if (action !== 'search') {
      throw new Error(`Unsupported action: ${action}`);
    }

    const query = inputs.query;
    if (!query) throw new Error('query is required');

    const url = new URL('http://export.arxiv.org/api/query');
    url.searchParams.set('search_query', `all:${query}`);
    url.searchParams.set('max_results', '5');
    url.searchParams.set('sortBy', 'submittedDate');
    url.searchParams.set('sortOrder', 'descending');

    const response = await fetch(url.toString());
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`arXiv search failed: ${text}`);
    }

    const xml = await response.text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    const papers = entries.slice(0, 5).map((entry) => {
      const block = entry[1];
      const title = this.extract(block, 'title');
      const summary = this.extract(block, 'summary');
      const published = this.extract(block, 'published');
      const link = this.extractAttribute(block, 'link', 'href');
      const authors = [...block.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/g)]
        .map((item) => this.clean(item[1]))
        .filter(Boolean);

      return {
        title,
        summary,
        authors,
        url: link,
        published,
      };
    });

    return { papers };
  }

  private extract(source: string, tag: string): string {
    const match = source.match(new RegExp(`<${tag}>([\s\S]*?)<\/${tag}>`, 'i'));
    return this.clean(match?.[1] || '');
  }

  private extractAttribute(source: string, tag: string, attr: string): string {
    const match = source.match(new RegExp(`<${tag}[^>]* ${attr}="([^"]+)"`, 'i'));
    return this.clean(match?.[1] || '');
  }

  private clean(value: string): string {
    return value
      .replace(/\n+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }
}
