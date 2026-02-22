import { BaseSkill } from './_base.js';

export class OpenWeatherSkill extends BaseSkill {
  name = 'openweathermap';
  requiredAuth = ['OPENWEATHER_API_KEY'];

  async execute(action: string, inputs: Record<string, any>, auth: Record<string, any>): Promise<Record<string, any>> {
    if (action !== 'current') {
      throw new Error(`Unsupported action: ${action}`);
    }

    const city = inputs.city || 'Seoul';
    const key = auth.OPENWEATHER_API_KEY;
    const url = new URL('https://api.openweathermap.org/data/2.5/weather');
    url.searchParams.set('q', city);
    url.searchParams.set('appid', key);
    url.searchParams.set('units', 'metric');
    url.searchParams.set('lang', 'kr');

    const response = await fetch(url);
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`OpenWeather request failed: ${text}`);
    }

    const data = await response.json() as any;
    const weather = data.weather?.[0] || {};

    const summary = `${data.name}: ${weather.description || 'N/A'} / ${data.main?.temp ?? 'n/a'}°C`;

    return {
      temp: data.main?.temp,
      feels_like: data.main?.feels_like,
      description: weather.description,
      humidity: data.main?.humidity,
      city: data.name,
      summary,
    };
  }
}

