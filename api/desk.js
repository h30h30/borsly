import { VERIFIED_SOLANA_RWAS, CURRENCIES } from '../src/data/registry.js';
import { formatDexName } from '../src/utils/format.js';
import { cgFetch, getApiConfig, setCors } from './_coingecko.js';

const SNAPSHOT_BASELINE_DATE = 'Dec 10, 2026';

export default async function handler(req, res) {
  setCors(res);
  const { apiKey } = getApiConfig();
  const nowIso = new Date().toISOString();

  const fxRates = {};
  Object.values(CURRENCIES).forEach((c) => {
    fxRates[c.code] = c.fallbackRate;
  });

  if (!apiKey) {
    const assets = VERIFIED_SOLANA_RWAS.map((item) => ({
      ...item,
      priceUsd: item.fallback.priceUsd,
      change24h: item.fallback.change24h,
      liquidityUsd: item.fallback.liquidityUsd,
      volume24hUsd: item.fallback.volume24hUsd,
      spreadPct: item.fallback.spreadPct,
      spreadIsLive: false,
      poolAgeDays: item.fallback.poolAgeDays,
      top10HoldersPct: item.fallback.top10HoldersPct,
      holdersIsLive: false,
      sparkline7d: item.fallback.sparkline7d,
      dataMode: 'snapshot',
      snapshotBaselineDate: SNAPSHOT_BASELINE_DATE,
      updatedAt: nowIso,
    }));

    return res.status(200).json({
      dataMode: 'snapshot',
      snapshotBaselineDate: SNAPSHOT_BASELINE_DATE,
      notice: 'Add COINGECKO_API_KEY to .env.local (or Vercel Env Vars) to switch to 100% live CoinGecko Analyst API data.',
      updatedAt: nowIso,
      registryCount: assets.length,
      fxRates,
      assets,
    });
  }

  const mints = VERIFIED_SOLANA_RWAS.map((a) => a.mint).join(',');
  const vsList = Object.values(CURRENCIES).map((c) => c.cgKey).join(',');

  // Fetch multi-token metadata + top pools, 14 fiat FX rates, and RWA markets reference prices concurrently
  const [multiRes, fxRes, rwaMarketsRes] = await Promise.all([
    cgFetch(`/onchain/networks/solana/tokens/multi/${mints}?include=top_pools`, 60_000),
    cgFetch(`/simple/price?ids=usd-coin&vs_currencies=${vsList}`, 120_000),
    cgFetch(`/rwas/markets?vs_currency=usd&per_page=250&page=1`, 300_000),
  ]);

  if (fxRes.ok && fxRes.data?.['usd-coin']) {
    const usdcFx = fxRes.data['usd-coin'];
    Object.values(CURRENCIES).forEach((c) => {
      if (typeof usdcFx[c.cgKey] === 'number' && usdcFx[c.cgKey] > 0) {
        fxRates[c.code] = usdcFx[c.cgKey];
      }
    });
  }

  const tokenMap = new Map();
  const poolMap = new Map();

  if (multiRes.ok && Array.isArray(multiRes.data?.data)) {
    for (const t of multiRes.data.data) {
      const addr = t?.attributes?.address;
      if (addr) tokenMap.set(addr, t);
    }
    if (Array.isArray(multiRes.data?.included)) {
      for (const inc of multiRes.data.included) {
        if (inc.type === 'pool') {
          poolMap.set(inc.id, inc);
        }
      }
    }
  }

  // Index RWA reference prices by id AND uppercase symbol
  const rwaRefById = new Map();
  const rwaRefBySymbol = new Map();
  const rwaList = Array.isArray(rwaMarketsRes.data)
    ? rwaMarketsRes.data
    : Array.isArray(rwaMarketsRes.data?.data)
      ? rwaMarketsRes.data.data
      : [];

  for (const r of rwaList) {
    const p = Number(
      r.current_price ?? r.price ?? r.reference_price ?? r.market_data?.current_price?.usd
    );
    if (!Number.isFinite(p) || p <= 0) continue;
    if (r.id) rwaRefById.set(String(r.id).toLowerCase(), p);
    if (r.symbol) rwaRefBySymbol.set(String(r.symbol).toUpperCase(), p);
  }

  // Gather top pool addresses for 7d OHLCV sparklines
  const topPoolAddresses = new Map();
  for (const item of VERIFIED_SOLANA_RWAS) {
    const t = tokenMap.get(item.mint);
    const poolRel = t?.relationships?.top_pools?.data?.[0]?.id;
    if (poolRel && poolMap.has(poolRel)) {
      const pAttr = poolMap.get(poolRel).attributes;
      if (pAttr?.address) topPoolAddresses.set(item.mint, pAttr.address);
    }
  }

  // Fetch 7d OHLCV sparklines (5m cache) and Token Info holders/gtScore (10m cache) in parallel
  const sparklineMap = new Map();
  const tokenInfoMap = new Map();

  await Promise.all([
    ...Array.from(topPoolAddresses.entries()).map(async ([mint, poolAddr]) => {
      const ohlcv = await cgFetch(
        `/onchain/networks/solana/pools/${poolAddr}/ohlcv/day?aggregate=1&limit=7`,
        300_000
      );
      const list = ohlcv.data?.data?.attributes?.ohlcv_list;
      if (ohlcv.ok && Array.isArray(list) && list.length >= 2) {
        const closes = list
          .slice()
          .reverse()
          .map((row) => Number(row[4]))
          .filter((n) => Number.isFinite(n) && n > 0);
        if (closes.length >= 2) sparklineMap.set(mint, closes);
      }
    }),
    ...VERIFIED_SOLANA_RWAS.map(async (item) => {
      const info = await cgFetch(
        `/onchain/networks/solana/tokens/${item.mint}/info`,
        600_000
      );
      const attr = info.data?.data?.attributes;
      if (info.ok && attr) {
        const top10 = attr.holders?.distribution_percentage?.top_10;
        const gtScore = attr.gt_score;
        tokenInfoMap.set(item.mint, {
          top10HoldersPct: top10 != null ? Number(Number(top10).toFixed(1)) : null,
          gtScore: gtScore != null ? Number(Number(gtScore).toFixed(1)) : null,
        });
      }
    }),
  ]);

  let liveCount = 0;
  const assets = VERIFIED_SOLANA_RWAS.map((item) => {
    const t = tokenMap.get(item.mint);
    const attr = t?.attributes || {};
    const poolRel = t?.relationships?.top_pools?.data?.[0]?.id;
    const pool = poolRel ? poolMap.get(poolRel) : null;
    const pAttr = pool?.attributes || {};

    const livePrice = Number(attr.price_usd);
    const isLive = Number.isFinite(livePrice) && livePrice > 0;
    if (isLive) liveCount += 1;

    const liveReserve = Number(pAttr.reserve_in_usd || attr.total_reserve_in_usd);
    const liveVol = Number(pAttr.volume_usd?.h24 || attr.volume_usd?.h24);
    const liveChange = Number(pAttr.price_change_percentage?.h24);
    const poolAddress = pAttr.address || item.poolAddress;
    const dexId = pool?.relationships?.dex?.data?.id;
    const primaryPool = dexId ? formatDexName(dexId) : item.primaryPool;

    let poolAgeDays = item.fallback.poolAgeDays;
    if (pAttr.pool_created_at) {
      const diff = Date.now() - Date.parse(pAttr.pool_created_at);
      if (diff > 0) poolAgeDays = Math.max(1, Math.floor(diff / 86_400_000));
    }

    const refP =
      rwaRefById.get(String(item.rwaId || '').toLowerCase()) ||
      rwaRefBySymbol.get(String(item.rwaSymbol || '').toUpperCase()) ||
      rwaRefBySymbol.get(String(item.symbol || '').toUpperCase());

    // Data honesty: NEVER display a cached fallback spread next to a live asset price.
    let spreadPct = isLive ? null : item.fallback.spreadPct;
    let spreadIsLive = false;
    if (isLive && refP && refP > 0) {
      const computed = ((livePrice - refP) / refP) * 100;
      if (Number.isFinite(computed) && Math.abs(computed) < 50) {
        spreadPct = Number(computed.toFixed(2));
        spreadIsLive = true;
      }
    }

    const liveInfo = tokenInfoMap.get(item.mint);
    const top10HoldersPct =
      liveInfo?.top10HoldersPct != null
        ? liveInfo.top10HoldersPct
        : item.fallback.top10HoldersPct;

    return {
      ...item,
      priceUsd: isLive ? livePrice : item.fallback.priceUsd,
      change24h: Number.isFinite(liveChange) ? liveChange : item.fallback.change24h,
      liquidityUsd: Number.isFinite(liveReserve) && liveReserve > 0 ? liveReserve : item.fallback.liquidityUsd,
      volume24hUsd: Number.isFinite(liveVol) && liveVol > 0 ? liveVol : item.fallback.volume24hUsd,
      spreadPct,
      spreadIsLive,
      primaryPool,
      poolAddress,
      poolAgeDays,
      top10HoldersPct,
      holdersIsLive: liveInfo?.top10HoldersPct != null,
      gtScore: liveInfo?.gtScore ?? null,
      sparkline7d: sparklineMap.get(item.mint) || item.fallback.sparkline7d,
      dataMode: isLive ? 'live' : 'snapshot',
      snapshotBaselineDate: SNAPSHOT_BASELINE_DATE,
      updatedAt: nowIso,
    };
  });

  return res.status(200).json({
    dataMode: liveCount > 0 ? 'live' : 'snapshot',
    snapshotBaselineDate: SNAPSHOT_BASELINE_DATE,
    liveAssetCount: liveCount,
    registryCount: assets.length,
    updatedAt: nowIso,
    fxRates,
    assets,
  });
}
