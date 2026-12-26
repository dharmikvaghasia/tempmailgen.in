import {
  DOMAIN_RE,
  MAIL_TM_BASE,
  SAFE_LOCAL_PART_RE,
  SESSION_TTL_MS,
  TEMPMAIL_IO_BASE,
  encodeSessionToken,
  fetchJsonWithTimeout,
  generateShortUsername,
  isPrivateOrReservedDomain,
  jsonResponse,
  loadDomainCatalog,
  pickRandomDomain,
  randomHex,
  type CfContext,
  type DomainEntry,
  type ProviderId,
} from "../../_shared";

export async function onRequestPost({
  request,
  env,
}: CfContext): Promise<Response> {
  try {
    let body: Record<string, unknown> = {};
    try {
      const parsed = await request.json();
      if (parsed && typeof parsed === "object")
        body = parsed as Record<string, unknown>;
    } catch {
      body = {};
    }

    const rawLocalPart =
      typeof body.localPart === "string"
        ? body.localPart.trim().toLowerCase()
        : "";
    const rawDomain =
      typeof body.domain === "string" ? body.domain.trim().toLowerCase() : "";
    const avoidDomain =
      typeof body.avoidDomain === "string"
        ? body.avoidDomain.trim().toLowerCase()
        : undefined;
    const isCustom = Boolean(body.isCustomDomain);

    if (rawLocalPart && !SAFE_LOCAL_PART_RE.test(rawLocalPart)) {
      return jsonResponse(
        {
          error:
            "Address prefix must be 3–30 lowercase letters, numbers, dots, underscores, or hyphens.",
        },
        400,
      );
    }

    const localPart = rawLocalPart || generateShortUsername();
    const now = Date.now();

    if (isCustom) {
      if (
        !rawDomain ||
        !DOMAIN_RE.test(rawDomain) ||
        isPrivateOrReservedDomain(rawDomain)
      ) {
        return jsonResponse(
          { error: "Please provide a valid custom domain name." },
          400,
        );
      }
      const address = `${localPart}@${rawDomain}`;
      const sessionId = await encodeSessionToken(
        {
          address,
          domain: rawDomain,
          provider: "custom",
          mode: "custom",
          upstreamToken: null,
          upstreamAccountId: null,
          createdAt: now,
          expiresAt: now + SESSION_TTL_MS,
        },
        env.SESSION_SECRET,
      );
      return jsonResponse({
        sessionId,
        address,
        domain: rawDomain,
        mode: "custom",
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
        webhookConfigured: Boolean(env.INBOUND_WEBHOOK_SECRET && env.INBOX_KV),
      });
    }

    const catalog = await loadDomainCatalog();
    if (catalog.length === 0) {
      return jsonResponse(
        {
          error:
            "Public mail relays are temporarily unreachable. Please retry.",
        },
        503,
      );
    }

    let entry: DomainEntry | undefined = rawDomain
      ? catalog.find((e) => e.domain === rawDomain)
      : undefined;
    if (!entry) {
      entry = pickRandomDomain(catalog, avoidDomain);
    }

    let finalAddress = `${localPart}@${entry.domain}`;
    let upstreamToken: string | null = null;
    let upstreamAccountId: string | null = null;
    let selectedProvider: Exclude<ProviderId, "custom"> = entry.provider;
    let selectedDomain = entry.domain;

    if (selectedProvider === "tempmail_io") {
      const payload = { name: localPart, domain: selectedDomain };
      const cr = await fetchJsonWithTimeout(
        `${TEMPMAIL_IO_BASE}/email/new`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        5500,
      );

      if (cr.ok && cr.json && typeof cr.json === "object") {
        const data = cr.json as Record<string, unknown>;
        if (typeof data.email === "string" && data.email.includes("@")) {
          finalAddress = data.email.toLowerCase();
          selectedDomain = finalAddress.split("@")[1];
          upstreamToken = typeof data.token === "string" ? data.token : null;
        }
      } else {
        const fallback = catalog.find(
          (e) => e.provider === "inboxes" || e.provider === "tempmail_plus",
        );
        if (fallback) {
          selectedProvider = fallback.provider;
          selectedDomain = fallback.domain;
          finalAddress = `${localPart}@${selectedDomain}`;
        }
      }
    } else if (selectedProvider === "mail_tm") {
      const password = randomHex(18);
      const cr = await fetchJsonWithTimeout(
        `${MAIL_TM_BASE}/accounts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address: finalAddress, password }),
        },
        5500,
      );
      if (cr.ok) {
        const acc = (cr.json || {}) as Record<string, unknown>;
        upstreamAccountId = typeof acc.id === "string" ? acc.id : null;
        const tok = await fetchJsonWithTimeout(
          `${MAIL_TM_BASE}/token`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ address: finalAddress, password }),
          },
          5500,
        );
        if (tok.ok && tok.json && typeof tok.json === "object") {
          const t = (tok.json as Record<string, unknown>).token;
          upstreamToken = typeof t === "string" ? t : null;
        }
      }
      if (!upstreamToken) {
        const fallback = catalog.find(
          (e) => e.provider === "inboxes" || e.provider === "tempmail_plus",
        );
        if (fallback) {
          selectedProvider = fallback.provider;
          selectedDomain = fallback.domain;
          finalAddress = `${localPart}@${selectedDomain}`;
        }
      }
    }

    const sessionId = await encodeSessionToken(
      {
        address: finalAddress,
        domain: selectedDomain,
        provider: selectedProvider,
        mode: "live",
        upstreamToken,
        upstreamAccountId,
        createdAt: now,
        expiresAt: now + SESSION_TTL_MS,
      },
      env.SESSION_SECRET,
    );

    return jsonResponse({
      sessionId,
      address: finalAddress,
      domain: selectedDomain,
      mode: "live",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      webhookConfigured: Boolean(env.INBOUND_WEBHOOK_SECRET && env.INBOX_KV),
    });
  } catch {
    return jsonResponse(
      { error: "Unable to provision an inbox right now. Please retry." },
      502,
    );
  }
}
