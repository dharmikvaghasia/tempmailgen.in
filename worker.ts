import { onRequestGet as adsTxtGet } from './functions/ads.txt';
import { onRequestGet as robotsTxtGet } from './functions/robots.txt';
import { onRequestGet as sitemapXmlGet } from './functions/sitemap.xml';
import { onRequestGet as domainsGet } from './functions/api/domains';
import { onRequestPost as domainsVerifyPost } from './functions/api/domains/verify';
import { onRequestPost as inboundPost } from './functions/api/inbound';
import { onRequestPost as contactPost } from './functions/api/contact';
import { onRequestPost as mailboxCreatePost } from './functions/api/mailbox/create';
import { onRequestGet as mailboxMessagesGet } from './functions/api/mailbox/messages';
import {
  onRequestGet as mailboxMessageByIdGet,
  onRequestDelete as mailboxMessageByIdDelete,
} from './functions/api/mailbox/messages/[id]';
import { onRequestDelete as mailboxDelete } from './functions/api/mailbox/index';
import { onRequestGet as mailboxStreamGet } from './functions/api/mailbox/stream';
import { onRequestPost as mailboxTestDeliverPost } from './functions/api/mailbox/test-deliver';
import { jsonResponse, type CfEnv } from './functions/_shared';

export default {
  async fetch(request: Request, env: CfEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    try {
      // Dynamic SEO endpoints
      if (pathname === '/ads.txt' && method === 'GET') {
        return adsTxtGet({ request, env, params: {} });
      }
      if (pathname === '/robots.txt' && method === 'GET') {
        return robotsTxtGet({ request, env, params: {} });
      }
      if (pathname === '/sitemap.xml' && method === 'GET') {
        return sitemapXmlGet({ request, env, params: {} });
      }

      // Dynamic API routes
      if (pathname === '/api/domains' && method === 'GET') {
        return domainsGet({ request, env, params: {} });
      }
      if (pathname === '/api/domains/verify' && method === 'POST') {
        return domainsVerifyPost({ request, env, params: {} });
      }
      if (pathname === '/api/mailbox/create' && method === 'POST') {
        return mailboxCreatePost({ request, env, params: {} });
      }
      if (pathname === '/api/mailbox/messages' && method === 'GET') {
        return mailboxMessagesGet({ request, env, params: {} });
      }
      if (pathname === '/api/mailbox/stream' && method === 'GET') {
        return mailboxStreamGet();
      }
      if (pathname === '/api/mailbox/test-deliver' && method === 'POST') {
        return mailboxTestDeliverPost({ request, env, params: {} });
      }
      if (pathname === '/api/mailbox' && method === 'DELETE') {
        return mailboxDelete({ request, env, params: {} });
      }
      if (pathname === '/api/inbound' && method === 'POST') {
        return inboundPost({ request, env, params: {} });
      }
      if (pathname === '/api/contact' && method === 'POST') {
        return contactPost({ request, env, params: {} });
      }

      const msgMatch = pathname.match(/^\/api\/mailbox\/messages\/([^/]+)$/);
      if (msgMatch) {
        let id = msgMatch[1];
        try {
          id = decodeURIComponent(id);
        } catch {
          return jsonResponse({ error: 'Invalid message identifier.' }, 400);
        }
        if (method === 'GET') {
          return mailboxMessageByIdGet({ request, env, params: { id } });
        }
        if (method === 'DELETE') {
          return mailboxMessageByIdDelete({ request, env, params: { id } });
        }
        return jsonResponse({ error: 'Method not allowed.' }, 405);
      }

      if (pathname.startsWith('/api/')) {
        return jsonResponse({ error: 'API endpoint not found.' }, 404);
      }
    } catch {
      return jsonResponse({ error: 'Temporary server error. Please retry.' }, 500);
    }

    // Everything else serves directly from Cloudflare Static Assets CDN
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
