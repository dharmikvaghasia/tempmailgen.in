import {
  DOMAIN_RE,
  isPrivateOrReservedDomain,
  jsonResponse,
  type CfContext,
} from '../../_shared';

interface DohAnswer {
  type?: number;
  data?: string;
}

interface DohResponse {
  Answer?: DohAnswer[];
}

async function queryDoh(domain: string, recordType: 'MX' | 'TXT'): Promise<DohAnswer[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${recordType}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/dns-json' },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as DohResponse;
    return Array.isArray(data.Answer) ? data.Answer : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestPost({ request }: CfContext): Promise<Response> {
  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const domain = typeof body.domain === 'string' ? body.domain.trim().toLowerCase() : '';
  const token = typeof body.verificationToken === 'string' ? body.verificationToken.trim() : '';

  if (!domain || !DOMAIN_RE.test(domain) || isPrivateOrReservedDomain(domain)) {
    return jsonResponse({ error: 'Enter a valid public domain name (e.g., mail.example.com).' }, 400);
  }

  const [mxAnswers, txtAnswers] = await Promise.all([
    queryDoh(domain, 'MX'),
    queryDoh(domain, 'TXT'),
  ]);

  const mxRecords = mxAnswers
    .filter((a) => a.type === 15 && typeof a.data === 'string')
    .map((a) => {
      const parts = String(a.data).trim().split(/\s+/);
      const priority = Number(parts[0]);
      const exchange = (parts[1] || parts[0] || '').replace(/\.$/, '');
      return { exchange, priority: Number.isFinite(priority) ? priority : 10 };
    })
    .filter((r) => Boolean(r.exchange))
    .sort((a, b) => a.priority - b.priority);

  const txtRecords = txtAnswers
    .filter((a) => a.type === 16 && typeof a.data === 'string')
    .map((a) => String(a.data).replace(/^"|"$/g, '').replace(/"\s+"/g, ''));

  const mxVerified = mxRecords.length > 0;
  const txtVerified = token ? txtRecords.some((line) => line.includes(token)) : false;

  return jsonResponse({
    domain,
    mxRecords,
    txtRecords,
    mxVerified,
    txtVerified,
    checkedAt: new Date().toISOString(),
    ...(!mxVerified && !txtVerified
      ? {
          lookupNote:
            'No matching MX or TXT records were found in public DNS yet. DNS propagation can take 5–30 minutes after updating your registrar.',
        }
      : {}),
  });
}
