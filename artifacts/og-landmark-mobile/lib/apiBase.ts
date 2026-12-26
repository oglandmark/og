export const LIVE_API_BASE = 'https://api.oglandmark.com';

export function shouldFallbackUnauthenticatedReadToLive(
  currentBase: string,
  method: string,
  withAuth: boolean,
  status: number,
  liveBase = LIVE_API_BASE,
): boolean {
  return currentBase !== liveBase
    && !withAuth
    && method.toUpperCase() === 'GET'
    && status === 404;
}

export function getPreviewLiveProxyPath(path: string): string | undefined {
  const queryIndex = path.indexOf('?');
  const pathname = queryIndex < 0 ? path : path.slice(0, queryIndex);
  const query = queryIndex < 0 ? '' : path.slice(queryIndex);

  if (pathname === '/api/properties') return `/api/preview/live/properties${query}`;
  const propertyDetail = pathname.match(/^\/api\/properties\/(\d+)$/);
  if (propertyDetail) return `/api/preview/live/properties/${propertyDetail[1]}${query}`;
  if (pathname === '/api/mobile-agents') return `/api/preview/live/mobile-agents${query}`;
  if (path === '/api/mobile/settings') return '/api/preview/live/mobile/settings';
  return undefined;
}

export function resolveApiBase(previewDomain?: string): string {
  const domain = previewDomain?.trim();
  if (!domain) return LIVE_API_BASE;

  try {
    const parsed = new URL(/^[a-z][a-z\d+.-]*:/i.test(domain) ? domain : `https://${domain}`);
    if (parsed.hostname.toLowerCase() === 'api.oglandmark.com') return parsed.origin;
    if (!/(^|\.)replit\.dev$|(^|\.)repl\.co$|(^|\.)expo\.pike\.replit\.dev$/i.test(parsed.hostname)) {
      return LIVE_API_BASE;
    }
    return `${parsed.origin}/api-legacy`;
  } catch {
    return LIVE_API_BASE;
  }
}

export function resolveSocialAuthApiBase(previewApiBase?: string): string {
  const base = previewApiBase?.trim();
  if (!base) return LIVE_API_BASE;

  try {
    const parsed = new URL(base);
    const isReplitHost =
      /(^|\.)replit\.dev$|(^|\.)repl\.co$|(^|\.)expo\.pike\.replit\.dev$/i.test(parsed.hostname);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (parsed.protocol !== 'https:' || !isReplitHost || pathname !== '/api-legacy') {
      return LIVE_API_BASE;
    }
    return `${parsed.origin}${pathname}`;
  } catch {
    return LIVE_API_BASE;
  }
}

export function resolveAuthenticatedApiBase(
  configuredApiBase: string,
  sessionApiBase: string | null,
  hasToken: boolean,
): string {
  if (!hasToken || configuredApiBase !== LIVE_API_BASE) return configuredApiBase;
  return sessionApiBase || configuredApiBase;
}