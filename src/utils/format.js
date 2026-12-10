import { CURRENCIES } from '../data/registry.js';

export const CLEAN_FILL_THRESHOLD_PCT = 0.5;
export const SPLIT_ORDER_THRESHOLD_PCT = 2.0;
export const WEEKEND_LIQUIDITY_MULTIPLIER = 0.55; // -45% depth in simulated weekend stress
export const WEEKEND_SPREAD_MULTIPLIER = 2.8;

/**
 * Normalizes raw CoinGecko DEX slugs like "raydium-clmm", "meteora-dlmm", "orca"
 * into clean display labels.
 */
export function formatDexName(raw) {
  if (!raw) return 'Solana DEX';
  const cleaned = String(raw)
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return cleaned
    .replace(/\bClmm\b/gi, 'CLMM')
    .replace(/\bDlmm\b/gi, 'DLMM')
    .replace(/\bAmm\b/gi, 'AMM')
    .replace(/\bCp\b/gi, 'CP')
    .replace(/\bDamm\b/gi, 'DAMM');
}

/**
 * Estimates CLMM price impact (%) for a USD order size given pool reserve USD.
 * Clearly labeled as an estimate in UI; live exact CLMM quotes come from /api/quote (Jupiter).
 */
export function estimateImpactPct(orderUsd, effectiveLiquidityUsd) {
  if (!effectiveLiquidityUsd || effectiveLiquidityUsd <= 0) return 9.99;
  const activeDepth = effectiveLiquidityUsd * 0.35;
  const raw = (orderUsd / (activeDepth + orderUsd)) * 100;
  return Math.min(25, Math.max(0.01, Number(raw.toFixed(2))));
}

export function getFillTier(impactPct) {
  if (impactPct < CLEAN_FILL_THRESHOLD_PCT) {
    return {
      key: 'clean',
      label: 'Clean Fill',
      color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
      barColor: 'bg-emerald-400',
      advice: 'Smooth execution — estimated impact stays under 0.50%.',
    };
  }
  if (impactPct <= SPLIT_ORDER_THRESHOLD_PCT) {
    return {
      key: 'split',
      label: 'Split Order',
      color: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
      barColor: 'bg-amber-400',
      advice: 'Noticeable impact — split into 2–4 smaller chunks 10 minutes apart.',
    };
  }
  return {
    key: 'thin',
    label: 'Too Thin',
    color: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
    barColor: 'bg-rose-400',
    advice: 'Pool depth is too thin for this single order size — reduce size or wait for deeper liquidity.',
  };
}

export function getEffectiveLiquidity(baseLiquidityUsd, weekendMode) {
  return weekendMode ? baseLiquidityUsd * WEEKEND_LIQUIDITY_MULTIPLIER : baseLiquidityUsd;
}

export function getEffectiveSpread(baseSpreadPct, weekendMode) {
  return weekendMode
    ? Number((baseSpreadPct * WEEKEND_SPREAD_MULTIPLIER).toFixed(2))
    : baseSpreadPct;
}

export function formatFiat(amountUsd, currencyCode, fxRates, compact = false) {
  const meta = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const rate = fxRates?.[currencyCode] ?? meta.fallbackRate ?? 1;
  const val = amountUsd * rate;

  if (compact) {
    if (Math.abs(val) >= 1_000_000_000) return `${meta.prefix}${(val / 1e9).toFixed(2)}B`;
    if (Math.abs(val) >= 1_000_000) return `${meta.prefix}${(val / 1e6).toFixed(2)}M`;
    if (Math.abs(val) >= 10_000) return `${meta.prefix}${(val / 1e3).toFixed(1)}K`;
  }

  const absVal = Math.abs(val);
  const decimals = absVal >= 1000 ? 0 : absVal >= 0.01 ? 2 : 4;
  const formatted = val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${meta.prefix}${formatted}`;
}

export function formatUsdCompact(n) {
  if (!Number.isFinite(n)) return '$0';
  if (n >= 1_000_000_000) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

export function shortMint(addr) {
  if (!addr || addr.length < 12) return addr || '';
  return `${addr.slice(0, 6)}…${addr.slice(-6)}`;
}

export function isWallStreetOpenNow() {
  try {
    const ny = new Date(
      new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })
    );
    const day = ny.getDay();
    const mins = ny.getHours() * 60 + ny.getMinutes();
    return day >= 1 && day <= 5 && mins >= 570 && mins < 960;
  } catch {
    return false;
  }
}
