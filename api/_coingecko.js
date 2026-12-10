// Server-side CoinGecko API helper — API key NEVER leaves the server
const memoryCache = new Map();

export function getApiConfig() {
  const apiKey = process.env.COINGECKO_API_KEY || '';
  const tier = (process.env.COINGECKO_API_TIER || 'pro').toLowerCase();
  const isPro = tier !== 'demo';
  const baseUrl = isPro
    ? 'https://pro-api.coingecko.com/api/v3'
    : 'https://api.coingecko.com/api/v3';
  const headerName = isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';
  return { apiKey, isPro, baseUrl, headerName };
}

export async function cgFetch(path, ttlMs = 60_000) {
  const { apiKey, baseUrl, headerName } = getApiConfig();
  if (!apiKey) {
    return { ok: false, reason: 'NO_API_KEY', data: null };
  }

  const now = Date.now();
  const cached = memoryCache.get(path);
  if (cached && now - cached.ts < ttlMs) {
    return { ok: true, cached: true, fetchedAt: cached.ts, data: cached.data };
  }

  try {
    const resp = await fetch(`${baseUrl}${path}`, {
      headers: {
        Accept: 'application/json',
        [headerName]: apiKey,
      },
      signal: AbortSignal.timeout(8500),
    });

    if (!resp.ok) {
      return { ok: false, status: resp.status, reason: `HTTP_${resp.status}`, data: null };
    }
    const data = await resp.json();
    memoryCache.set(path, { ts: now, data });
    return { ok: true, cached: false, fetchedAt: now, data };
  } catch (err) {
    return { ok: false, reason: err.message || 'FETCH_ERROR', data: null };
  }
}

export function setCors(res) {
  res.setHeader('Cache-Control', 's-maxage=45, stale-while-revalidate=90');
}
