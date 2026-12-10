import { SOLANA_BASE_MINTS } from '../src/data/registry.js';
import { cgFetch, getApiConfig, setCors } from './_coingecko.js';

const DEMO_HOLDINGS = [
  {
    symbol: 'SOL',
    name: 'Solana',
    mint: SOLANA_BASE_MINTS.SOL,
    amount: 14.5,
    priceUsd: 186.2,
    valueUsd: 2699.9,
    exitLiquidityUsd: 42000000,
    change24h: 4.1,
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    mint: SOLANA_BASE_MINTS.USDC,
    amount: 1250.0,
    priceUsd: 1.0,
    valueUsd: 1250.0,
    exitLiquidityUsd: 150000000,
    change24h: 0.0,
  },
  {
    symbol: 'WIF',
    name: 'dogwifhat',
    mint: SOLANA_BASE_MINTS.WIF,
    amount: 420,
    priceUsd: 2.38,
    valueUsd: 999.6,
    exitLiquidityUsd: 19400000,
    change24h: 11.4,
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: SOLANA_BASE_MINTS.BONK,
    amount: 24000000,
    priceUsd: 0.000028,
    valueUsd: 672.0,
    exitLiquidityUsd: 14200000,
    change24h: 6.8,
  },
];

function extractBalanceItems(payload) {
  if (!payload || typeof payload !== 'object') return [];

  // 1. Official CoinGecko JSON:API schema: { data: { attributes: { balances: [...] } } }
  const attr = payload?.data?.attributes;
  if (Array.isArray(attr?.balances)) return attr.balances;
  if (Array.isArray(attr?.tokens)) return attr.tokens;

  // 2. Network-grouped variant: { data: { attributes: { networks: [{ balances: [...] }] } } }
  if (Array.isArray(attr?.networks)) {
    const flattened = [];
    for (const net of attr.networks) {
      if (Array.isArray(net?.balances)) flattened.push(...net.balances);
      if (Array.isArray(net?.tokens)) flattened.push(...net.tokens);
    }
    if (flattened.length > 0) return flattened;
  }

  // 3. Direct array variants
  if (Array.isArray(payload?.balances)) return payload.balances;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.included)) {
    return payload.included.filter((x) => x?.attributes && (x.attributes.balance != null || x.attributes.balance_raw != null));
  }

  return [];
}

export default async function handler(req, res) {
  setCors(res);
  const address = (req.query?.address || '').trim();
  const { apiKey } = getApiConfig();
  const nowIso = new Date().toISOString();

  // Explicit demo sample request
  if (!address || address === 'demo') {
    return res.status(200).json({
      address: 'DemoWallet',
      dataMode: 'snapshot',
      totalValueUsd: DEMO_HOLDINGS.reduce((s, h) => s + h.valueUsd, 0),
      updatedAt: nowIso,
      holdings: DEMO_HOLDINGS,
    });
  }

  // Basic Solana Base58 address sanity check
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    return res.status(400).json({
      address,
      dataMode: 'error',
      error: 'Invalid Solana wallet address format.',
      updatedAt: nowIso,
      holdings: [],
    });
  }

  if (!apiKey) {
    return res.status(200).json({
      address,
      dataMode: 'snapshot',
      notice: 'Add COINGECKO_API_KEY to .env.local to load live balances for this Solana address.',
      updatedAt: nowIso,
      holdings: [],
    });
  }

  // Official CoinGecko Analyst+ Solana Wallet Balances endpoint
  const balRes = await cgFetch(
    `/onchain/wallets/${encodeURIComponent(address)}/balances?networks=solana&per_page=50`,
    30_000
  );

  if (!balRes.ok || !balRes.data) {
    return res.status(200).json({
      address,
      dataMode: 'error',
      error: `CoinGecko Wallet API returned ${balRes.reason || 'an error'}. Check your Analyst API key or try again.`,
      updatedAt: nowIso,
      holdings: [],
    });
  }

  const rawList = extractBalanceItems(balRes.data);
  const attrMeta = balRes.data?.data?.attributes || {};

  const parsed = rawList
    .map((item) => {
      const a = item?.attributes || item || {};
      const decimals = Number(a.decimals ?? (a.token_type === 'native' ? 9 : 6));

      let amount = a.balance != null ? Number(a.balance) : NaN;
      if (!Number.isFinite(amount) && a.amount != null) {
        amount = Number(a.amount);
      }
      if (!Number.isFinite(amount) && a.balance_raw != null) {
        amount = Number(a.balance_raw) / 10 ** decimals;
      }
      if (!Number.isFinite(amount)) amount = 0;

      const priceUsd = a.price_usd != null ? Number(a.price_usd) : 0;
      let valueUsd = a.value_usd != null
        ? Number(a.value_usd)
        : a.value_in_usd != null
          ? Number(a.value_in_usd)
          : NaN;
      if (!Number.isFinite(valueUsd) && Number.isFinite(priceUsd) && priceUsd > 0) {
        valueUsd = amount * priceUsd;
      }
      if (!Number.isFinite(valueUsd)) valueUsd = 0;

      const isNativeSol =
        a.token_type === 'native' ||
        (!a.token_address && !a.address) ||
        String(a.symbol || '').toUpperCase() === 'SOL';

      const symbol = (a.symbol || (isNativeSol ? 'SOL' : 'SPL')).toUpperCase();
      const mint = isNativeSol
        ? SOLANA_BASE_MINTS.SOL
        : String(a.token_address || a.address || '');

      const exitLiquidityUsd = Number(
        a.total_reserve_in_usd ??
          a.reserve_in_usd ??
          a.liquidity_usd ??
          (isNativeSol ? 42_000_000 : symbol === 'USDC' ? 150_000_000 : 1_000_000)
      );

      return {
        symbol,
        name: a.name || symbol,
        mint,
        decimals,
        amount,
        priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
        valueUsd: Number.isFinite(valueUsd) ? valueUsd : 0,
        exitLiquidityUsd: Number.isFinite(exitLiquidityUsd) && exitLiquidityUsd > 0 ? exitLiquidityUsd : 1_000_000,
        change24h: Number(a.price_change_percentage_24h || 0),
        unpriced: !Number.isFinite(priceUsd) || priceUsd <= 0,
      };
    })
    .filter((h) => h.mint && (h.valueUsd >= 0.01 || h.amount > 0))
    .sort((a, b) => b.valueUsd - a.valueUsd || b.amount - a.amount)
    .slice(0, 12);

  const reportedTotal = Number(attrMeta.total_value_usd);
  const computedTotal = parsed.reduce((sum, h) => sum + h.valueUsd, 0);

  return res.status(200).json({
    address,
    dataMode: 'live',
    totalValueUsd: Number.isFinite(reportedTotal) ? reportedTotal : computedTotal,
    totalHoldingsCount: attrMeta.total_holdings ?? parsed.length,
    updatedAt: nowIso,
    // NEVER silently substitute fake DEMO_HOLDINGS for a real queried address
    holdings: parsed,
  });
}
