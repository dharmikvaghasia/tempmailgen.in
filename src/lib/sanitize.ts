import DOMPurify from 'dompurify';

export function buildSandboxedEmailDocument(
  rawHtml: string,
  options: { allowRemoteImages: boolean; darkMode: boolean }
): string {
  const cleaned = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'style'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'action', 'formaction'],
    ALLOW_DATA_ATTR: false,
  });

  const imgDirective = options.allowRemoteImages ? 'img-src https: data:;' : "img-src 'none';";
  const csp = `default-src 'none'; ${imgDirective} style-src 'unsafe-inline'; font-src 'none'; script-src 'none'; form-action 'none';`;
  const textColor = options.darkMode ? '#e2e8f0' : '#0f172a';
  const mutedColor = options.darkMode ? '#94a3b8' : '#475569';
  const bgColor = options.darkMode ? '#0f172a' : '#ffffff';
  const linkColor = options.darkMode ? '#60a5fa' : '#1d4ed8';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <meta name="referrer" content="no-referrer" />
    <base target="_blank" />
    <style>
      body {
        margin: 0;
        padding: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 14px;
        line-height: 1.6;
        color: ${textColor};
        background: ${bgColor};
        word-break: break-word;
      }
      a { color: ${linkColor}; text-decoration: underline; }
      img { max-width: 100%; height: auto; border-radius: 6px; }
      pre, code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12px;
        background: ${options.darkMode ? '#1e293b' : '#f1f5f9'};
        padding: 2px 5px;
        border-radius: 4px;
      }
      table { max-width: 100% !important; border-collapse: collapse; }
      blockquote {
        margin: 12px 0;
        padding-left: 12px;
        border-left: 2px solid ${mutedColor};
        color: ${mutedColor};
      }
    </style>
  </head>
  <body>${cleaned}</body>
</html>`;
}

export function buildCloudflareWorkerSnippet(webhookUrl: string): string {
  return `/**
 * Cloudflare Email Worker for TempMailGen.in Custom Domain Routing
 * Deploy via Cloudflare Dashboard -> Workers & Pages -> Create Worker
 * Add secret: INBOUND_WEBHOOK_SECRET (matching your server environment)
 */
export default {
  async email(message, env) {
    const rawEmail = await new Response(message.raw).text();
    const subjectMatch = rawEmail.match(/^Subject:\\s*(.*)$/im);
    const subject = subjectMatch ? subjectMatch[1].trim() : "(No subject)";

    // Split headers and body cleanly
    const splitIdx = rawEmail.search(/\\r?\\n\\r?\\n/);
    const body = splitIdx > -1 ? rawEmail.slice(splitIdx + 2) : rawEmail;

    const response = await fetch("${webhookUrl}", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Secret": env.INBOUND_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        to: message.to,
        from: message.from,
        subject,
        text: body.slice(0, 100000),
        html: body.includes("<html") || body.includes("<div") ? body.slice(0, 200000) : "",
      }),
    });

    if (!response.ok) {
      message.setReject("Unable to route message to TempMailGen.in endpoint.");
    }
  },
};`;
}
