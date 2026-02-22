import { BaseSkill } from './_base.js';

export class CoinGeckoSkill extends BaseSkill {
  name = 'coingecko';
  requiredAuth: string[] = [];

  async execute(action: string, inputs: Record<string, any>): Promise<Record<string, any>> {
    if (action === 'prices') {
      return this.prices(inputs);
    }

    if (action === 'trending') {
      return this.trending();
    }

    throw new Error(`Unsupported action: ${action}`);
  }

  private async prices(inputs: Record<string, any>): Promise<Record<string, any>> {
    const coins = inputs.coins || '';
    const url = new URL('https://api.coingecko.com/api/v3/simple/price');
    url.searchParams.set('ids', coins);
    url.searchParams.set('vs_currencies', 'usd');
    url.searchParams.set('include_24hr_change', 'true');

    const response = await fetch(url.toString());
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`CoinGecko prices failed: ${text}`);
    }

    const data = await response.json() as Record<string, any>;
    return { prices: data };
  }

  private async trending(): Promise<Record<string, any>> {
    const response = await fetch('https://api.coingecko.com/api/v3/search/trending');
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`CoinGecko trending failed: ${text}`);
    }

    const data = (await response.json()) as any;
    const coins = Array.isArray(data.coins)
      ? data.coins
          .slice(0, 5)
          .map((entry: any) => entry.item || entry)
          .map((item: any) => ({
            name: item.name,
            symbol: item.symbol,
            market_cap_rank: item.market_cap_rank,
          }))
      : [];

    return { coins };
  }
}
