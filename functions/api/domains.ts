import { jsonResponse, loadDomainCatalog, type CfContext } from '../_shared';

export async function onRequestGet({ request }: CfContext): Promise<Response> {
  const url = new URL(request.url);
  const force = url.searchParams.get('refresh') === '1';
  const catalog = await loadDomainCatalog(force);
  return jsonResponse(
    {
      domains: catalog.map((e) => e.domain),
      live: catalog.length > 0,
      count: catalog.length,
    },
    200,
    { 'Cache-Control': force ? 'no-store' : 'public, max-age=300' }
  );
}
