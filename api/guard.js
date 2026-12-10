import { VERIFIED_SOLANA_RWAS, FALLBACK_STONK_POOLS } from '../src/data/registry.js';
import { formatDexName } from '../src/utils/format.js';
import { cgFetch, getApiConfig, setCors } from './_coingecko.js';

export default async function handler(req, res) {
  setCors(res);
  const { apiKey } = getApiConfig();
  const mintQuery = (req.query?.mint || '').trim();
  const nowIso = new Date().toISOString();

  // Mode A: Inspect a specific pasted Solana mint address
  if (mintQuery) {
    const exactMatch = VERIFIED_SOLANA_RWAS.find((r) => r.mint === mintQuery);

    let onchainInfo = null;
    let dataMode = 'snapshot';

    if (apiKey) {
      const [infoRes, tokenRes] = await Promise.all([
        cgFetch(`/onchain/networks/solana/tokens/${mintQuery}/info`, 60_000),
        cgFetch(`/onchain/networks/solana/tokens/${mintQuery}?include=top_pools`, 60_000),
      ]);

      if (infoRes.ok || tokenRes.ok) {
        dataMode = 'live';
        const iAttr = infoRes.data?.data?.attributes || {};
        const tAttr = tokenRes.data?.data?.attributes || {};
        const topPool = tokenRes.data?.included?.find((x) => x.type === 'pool')?.attributes;
        const rawGtScore = iAttr.gt_score != null ? Number(iAttr.gt_score) : null;
        onchainInfo = {
          name: tAttr.name || iAttr.name || 'Unknown Token',
          symbol: tAttr.symbol || iAttr.symbol || 'UNKNOWN',
          priceUsd: Number(tAttr.price_usd) || null,
          liquidityUsd: Number(topPool?.reserve_in_usd || tAttr.total_reserve_in_usd) || null,
          volume24hUsd: Number(topPool?.volume_usd?.h24 || tAttr.volume_usd?.h24) || null,
          poolCreatedAt: topPool?.pool_created_at || null,
          gtScore: Number.isFinite(rawGtScore) ? Number(rawGtScore.toFixed(1)) : null,
          holdersCount: iAttr.holders?.count ?? null,
          top10HoldersPct: iAttr.holders?.distribution_percentage?.top_10
            ? Number(Number(iAttr.holders.distribution_percentage.top_10).toFixed(1))
            : null,
          coingeckoCoinId: tAttr.coingecko_coin_id || iAttr.coingecko_coin_id || null,
        };
      }
    }

    return res.status(200).json({
      mint: mintQuery,
      verified: Boolean(exactMatch),
      matchedAsset: exactMatch || null,
      onchainInfo,
      dataMode,
      checkedAt: nowIso,
    });
  }

  // Mode B: Fetch live Stonks via official CoinGecko Pools Megafilter endpoint
  if (!apiKey) {
    return res.status(200).json({
      dataMode: 'snapshot',
      updatedAt: nowIso,
      stonkPools: FALLBACK_STONK_POOLS,
    });
  }

  // Official path: /onchain/pools/megafilter (NOT /onchain/networks/solana/pools/megafilter)
  const megaRes = await cgFetch(
    '/onchain/pools/megafilter?networks=solana&quote_token_preset=rwa_stock&include=base_token,quote_token,dex&sort=h24_volume_usd_desc&page=1',
    90_000
  );

  if (!megaRes.ok || !Array.isArray(megaRes.data?.data) || megaRes.data.data.length === 0) {
    return res.status(200).json({
      dataMode: 'snapshot',
      reason: megaRes.reason || 'EMPTY_MEGAFILTER',
      updatedAt: nowIso,
      stonkPools: FALLBACK_STONK_POOLS,
    });
  }

  const includedMap = new Map();
  for (const inc of megaRes.data.included || []) {
    includedMap.set(inc.id, inc);
  }

  const stonkPools = megaRes.data.data.slice(0, 9).map((pool) => {
    const attr = pool.attributes || {};
    const dexId = pool.relationships?.dex?.data?.id || 'Solana DEX';
    const quoteToken = includedMap.get(pool.relationships?.quote_token?.data?.id);
    const quoteSymbol = quoteToken?.attributes?.symbol || 'RWA Stock';
    const ageHours = attr.pool_created_at
      ? Math.max(1, Math.floor((Date.now() - Date.parse(attr.pool_created_at)) / 3_600_000))
      : null;

    return {
      pair: attr.name || 'Unknown / RWA',
      dex: formatDexName(dexId),
      quoteSymbol,
      liquidityUsd: Number(attr.reserve_in_usd) || 0,
      volume24hUsd: Number(attr.volume_usd?.h24) || 0,
      poolAgeHours: ageHours,
      poolAddress: attr.address || '',
      warning: `Paired against ${quoteSymbol} (quote_token_preset=rwa_stock) — memecoin/alt pool, NOT underlying stock equity.`,
    };
  });

  return res.status(200).json({
    dataMode: 'live',
    updatedAt: nowIso,
    stonkPools,
  });
}
