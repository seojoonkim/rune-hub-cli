import { BaseSkill } from './_base.js';

interface TokenResponse {
  access_token: string;
}

export class GmailSkill extends BaseSkill {
  name = 'gmail';
  requiredAuth = ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN'];

  async execute(action: string, inputs: Record<string, any>): Promise<Record<string, any>> {
    if (action !== 'fetch-inbox') {
      throw new Error(`Unsupported action: ${action}`);
    }

    const auth = arguments[2] as Record<string, any>;
    const maxResults = Number(inputs.maxResults || 5);

    const accessToken = await this.getAccessToken(auth);
    const baseUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
    baseUrl.searchParams.set('q', inputs.query || 'is:unread');
    baseUrl.searchParams.set('maxResults', String(maxResults));

    const listResp = await fetch(baseUrl.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!listResp.ok) {
      const body = await listResp.text();
      throw new Error(`Gmail list failed: ${body}`);
    }

    const listData = (await listResp.json()) as {
      messages?: { id: string }[];
    };

    const ids = (listData.messages || []).map((m) => m.id);
    const messages = await Promise.all(
      ids.map(async (id) => {
        const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`;
        const detailResp = await fetch(detailUrl, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!detailResp.ok) {
          return null;
        }

        const detail = (await detailResp.json()) as { snippet?: string; payload?: { headers?: { name?: string; value?: string }[] } };
        const headers = detail.payload?.headers || [];
        const header = (name: string) =>
          headers.find((item) => (item.name || '').toLowerCase() === name.toLowerCase())?.value || '';

        return {
          id,
          subject: header('Subject'),
          from: header('From'),
          snippet: detail.snippet || '',
          date: header('Date'),
        };
      }),
    );

    return {
      messages: messages.filter((item): item is NonNullable<typeof item> => Boolean(item)),
    };
  }

  private async getAccessToken(auth: Record<string, any>): Promise<string> {
    const body = new URLSearchParams();
    body.set('client_id', auth.GMAIL_CLIENT_ID);
    body.set('client_secret', auth.GMAIL_CLIENT_SECRET);
    body.set('refresh_token', auth.GMAIL_REFRESH_TOKEN);
    body.set('grant_type', 'refresh_token');

    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    if (!tokenResp.ok) {
      const bodyText = await tokenResp.text();
      throw new Error(`Gmail token failed: ${bodyText}`);
    }

    const tokenData = (await tokenResp.json()) as TokenResponse;
    if (!tokenData.access_token) {
      throw new Error('Failed to fetch Gmail access token');
    }

    return tokenData.access_token;
  }
}
