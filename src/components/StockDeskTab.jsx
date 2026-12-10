import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ExternalLink,
  Info,
  PiggyBank,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { CURRENCIES } from '../data/registry.js';
import {
  CLEAN_FILL_THRESHOLD_PCT,
  estimateImpactPct,
  formatFiat,
  formatUsdCompact,
  getEffectiveLiquidity,
  getEffectiveSpread,
  getFillTier,
} from '../utils/format.js';
import Sparkline from './Sparkline.jsx';

const CURVE_USD_TIERS = [100, 500, 2500, 10000];
const QUICK_CURRENCIES = ['USD', 'EUR', 'GBP', 'AED', 'INR', 'TRY', 'BRL', 'NGN'];

export default function StockDeskTab({
  assets,
  dataMode,
  updatedAt,
  currencyCode,
  setCurrencyCode,
  fxRates,
  orderLocalAmount,
  setOrderLocalAmount,
  weekendMode,
  onOpenQuote,
  onInspectGuard,
}) {
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cleanOnly, setCleanOnly] = useState(false);
  const [search, setSearch] = useState('');

  const curMeta = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const fxRate = fxRates?.[currencyCode] ?? curMeta.fallbackRate ?? 1;
  const orderUsd = Math.max(1, (Number(orderLocalAmount) || 0) / fxRate);

  const usdyAsset = useMemo(
    () => assets.find((a) => a.symbol === 'USDY'),
    [assets]
  );

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (q) {
        const hit =
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.underlying.toLowerCase().includes(q) ||
          a.issuer.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (cleanOnly) {
        const effLiq = getEffectiveLiquidity(a.liquidityUsd, weekendMode);
        const imp = estimateImpactPct(orderUsd, effLiq);
        if (imp >= CLEAN_FILL_THRESHOLD_PCT) return false;
      }
      return true;
    });
  }, [assets, categoryFilter, cleanOnly, search, orderUsd, weekendMode]);

  const annualUsdyYieldUsd = usdyAsset ? orderUsd * ((usdyAsset.apyVariable || 4.65) / 100) : 0;

  return (
    <div className="space-y-6">
      {/* Amount + Global Currency Control Bar */}
      <div className="rounded-2xl bg-[#111827] border border-[#1F2A3E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              How much do you want to invest or save?
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 max-w-sm" dir="ltr">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                  {curMeta.prefix}
                </span>
                <input
                  type="number"
                  min="1"
                  value={orderLocalAmount}
                  onChange={(e) => setOrderLocalAmount(Math.max(0, Number(e.target.value)))}
                  className="w-full pl-14 pr-4 py-3 rounded-xl bg-[#090D16] border border-[#1F2A3E] focus:border-[#14F195] focus:outline-none text-lg font-extrabold text-white tabular-nums"
                />
              </div>
              <select
                value={currencyCode}
                onChange={(e) => {
                  const nextCode = e.target.value;
                  const nextMeta = CURRENCIES[nextCode];
                  setCurrencyCode(nextCode);
                  if (nextMeta?.presets?.[0]) setOrderLocalAmount(nextMeta.presets[0]);
                }}
                className="px-3.5 py-3 rounded-xl bg-[#090D16] border border-[#1F2A3E] text-sm font-semibold text-white focus:outline-none focus:border-[#14F195]"
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-slate-400 tabular-nums" dir="ltr">
              {currencyCode !== 'USD' ? (
                <>
                  Equivalent: <strong className="text-slate-200">${orderUsd.toFixed(2)} USD</strong> (CoinGecko FX)
                </>
              ) : (
                <>Every card recalculates estimated price impact and a 4-tier slippage curve for your exact order size.</>
              )}
            </div>
          </div>

          {/* Preset amount buttons */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Quick Sizes ({currencyCode})
            </div>
            <div className="flex flex-wrap gap-2" dir="ltr">
              {curMeta.presets.map((val) => (
                <button
                  key={val}
                  onClick={() => setOrderLocalAmount(val)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums border transition-all ${
                    Number(orderLocalAmount) === val
                      ? 'bg-[#14F195]/15 text-[#14F195] border-[#14F195]/40'
                      : 'bg-[#090D16] text-slate-300 border-[#1F2A3E] hover:border-slate-500'
                  }`}
                >
                  {curMeta.prefix}
                  {val.toLocaleString('en-US')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Popular Global Currencies Bar */}
        <div className="pt-3 border-t border-[#1F2A3E] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">Popular FX:</span>
            {QUICK_CURRENCIES.map((code) => (
              <button
                key={code}
                onClick={() => {
                  setCurrencyCode(code);
                  setOrderLocalAmount(CURRENCIES[code].presets[0]);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all ${
                  currencyCode === code
                    ? 'bg-[#9945FF]/20 text-purple-200 border-[#9945FF]/40'
                    : 'bg-[#090D16] text-slate-400 border-[#1F2A3E] hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <div className="text-[11px] text-slate-400">
            Showing <strong className="text-white">{assets.length} Verified Solana RWAs</strong> (Backed xStocks, Ondo USDY & PreStocks)
          </div>
        </div>
      </div>

      {/* Dollar Savings Spotlight (Consumer "Save" Flow) */}
      {usdyAsset && (
        <div className="rounded-2xl bg-gradient-to-r from-[#111827] via-[#131F2C] to-[#111827] border border-[#14F195]/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14F195]">
              <PiggyBank className="w-4 h-4" />
              <span>Dollar Savings Option — Ondo USDY (US Treasuries)</span>
            </div>
            <p className="text-sm text-slate-200" dir="ltr">
              Holding{' '}
              <strong className="text-white tabular-nums">
                {formatFiat(orderUsd, currencyCode, fxRates)}
              </strong>{' '}
              in USDY earns an estimated{' '}
              <strong className="text-[#14F195] tabular-nums">
                +{formatFiat(annualUsdyYieldUsd, currencyCode, fxRates)}/yr
              </strong>{' '}
              at ~{usdyAsset.apyVariable}% variable APY (not fixed; accrues into token price).
            </p>
            <p className="text-[11px] text-slate-400">{usdyAsset.eligibilityNote}</p>
          </div>
          <button
            onClick={() => onOpenQuote(usdyAsset)}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-[#14F195] hover:brightness-110 text-[#090D16] text-xs font-extrabold transition-all"
          >
            Get Quote on Jupiter (USDY)
          </button>
        </div>
      )}

      {/* Filters Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'xStock', 'ETF', 'Dollar Savings', 'Pre-IPO'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                categoryFilter === cat
                  ? 'bg-[#14F195]/15 text-[#14F195] border-[#14F195]/40'
                  : 'bg-[#111827] text-slate-400 border-[#1F2A3E] hover:text-white'
              }`}
            >
              {cat === 'ALL' ? `All (${assets.length})` : cat}
            </button>
          ))}

          <button
            onClick={() => setCleanOnly((v) => !v)}
            title="Filter to pools where estimated CLMM price impact is below 0.50% for your entered order size"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-all ${
              cleanOnly
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-[#111827] text-slate-300 border-[#1F2A3E] hover:border-slate-500'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Clean Fill Only (&lt; {CLEAN_FILL_THRESHOLD_PCT}% Est. Impact)</span>
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search NVDAx, TSLAx, SPY..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#111827] border border-[#1F2A3E] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#14F195]"
          />
        </div>
      </div>

      {/* Asset Cards Grid */}
      {filteredAssets.length === 0 ? (
        <div className="rounded-2xl bg-[#111827] border border-[#1F2A3E] p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No assets match your current filters.</p>
          <p className="text-xs text-slate-400">
            Try disabling "Clean Fill Only" or lowering your order size to see thinner pools.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredAssets.map((asset) => {
            // FIX #1: Weekend Mode dynamically updates effective liquidity, impact, curve, AND spread!
            const effLiquidity = getEffectiveLiquidity(asset.liquidityUsd, weekendMode);
            const effSpread = asset.spreadPct != null ? getEffectiveSpread(asset.spreadPct, weekendMode) : null;
            const impactPct = estimateImpactPct(orderUsd, effLiquidity);
            const impactLossUsd = (orderUsd * impactPct) / 100;
            const tier = getFillTier(impactPct);
            const positive = (asset.change24h ?? 0) >= 0;
            const updatedLabel = asset.updatedAt
              ? new Date(asset.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : '—';

            return (
              <div
                key={asset.mint}
                className="rounded-2xl bg-[#111827] border border-[#1F2A3E] hover:border-slate-600 p-5 flex flex-col justify-between gap-4 transition-all"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-white">{asset.symbol}</h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        <ShieldCheck className="w-3 h-3" />
                        {asset.issuer}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                          asset.dataMode === 'live'
                            ? 'bg-[#14F195]/10 text-[#14F195] border-[#14F195]/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {asset.dataMode === 'live' ? 'Live' : 'Snapshot'} • {updatedLabel}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>{asset.name}</span>
                      <span>•</span>
                      <a
                        href={
                          asset.poolAddress
                            ? `https://www.geckoterminal.com/solana/pools/${asset.poolAddress}`
                            : `https://www.geckoterminal.com/solana/tokens/${asset.mint}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-300 hover:text-[#14F195] inline-flex items-center gap-0.5 underline decoration-dotted"
                      >
                        {asset.primaryPool} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  {/* Price + 7D Sparkline */}
                  <div className="flex items-center gap-3 shrink-0" dir="ltr">
                    <Sparkline points={asset.sparkline7d} positive={positive} />
                    <div className="text-right tabular-nums">
                      <div className="text-base sm:text-lg font-extrabold text-white">
                        {formatFiat(asset.priceUsd, currencyCode, fxRates)}
                      </div>
                      <div className="text-[11px] flex items-center justify-end gap-1.5">
                        {currencyCode !== 'USD' && (
                          <span className="text-slate-400">${asset.priceUsd.toFixed(2)}</span>
                        )}
                        <span className={positive ? 'text-[#14F195] font-semibold' : 'text-rose-400 font-semibold'}>
                          {positive ? '+' : ''}
                          {asset.change24h.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Plain-English Slippage Verdict + 4-Tier Curve */}
                <div className="rounded-xl bg-[#090D16] border border-[#1F2A3E] p-3.5 space-y-3" dir="ltr">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tier.color}`}>
                      {tier.label}
                    </span>
                    <span
                      className="text-xs text-slate-400 inline-flex items-center gap-1 tabular-nums"
                      title="Estimated CLMM price impact from pool reserve depth. Click Get Quote on Jupiter for an exact live route."
                    >
                      <span>Est. Price Impact:</span>
                      <strong className="text-white">~{impactPct.toFixed(2)}%</strong>
                      <Info className="w-3.5 h-3.5 text-slate-500" />
                    </span>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed tabular-nums">
                    If you buy{' '}
                    <strong className="text-white">{formatFiat(orderUsd, currencyCode, fxRates)}</strong>:
                    estimated price impact is{' '}
                    <strong className="text-white">
                      ~{formatFiat(impactLossUsd, currencyCode, fxRates)} ({impactPct.toFixed(2)}%)
                    </strong>
                    .
                  </p>

                  {/* 4-Step Slippage Curve ($100 / $500 / $2.5K / $10K) — updates live with Weekend Mode! */}
                  <div className="pt-2 border-t border-[#1F2A3E] space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Est. Slippage Curve ({weekendMode ? 'Illustrative Weekend Stress: -45% Depth, not a forecast' : 'Current Depth'})</span>
                      <span>Click tier to preview</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {CURVE_USD_TIERS.map((tierUsd) => {
                        const tImpact = estimateImpactPct(tierUsd, effLiquidity);
                        const tStyle = getFillTier(tImpact);
                        const barHeightPct = Math.min(100, Math.max(14, (tImpact / 3) * 100));
                        return (
                          <button
                            key={tierUsd}
                            type="button"
                            onClick={() => setOrderLocalAmount(Math.round(tierUsd * fxRate))}
                            className="p-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-[#1F2A3E] text-left space-y-1 transition-colors"
                          >
                            <div className="text-[10px] text-slate-400 font-mono">
                              ${tierUsd >= 1000 ? `${tierUsd / 1000}K` : tierUsd}
                            </div>
                            <div className="h-6 flex items-end">
                              <div
                                className={`w-full rounded-sm ${tStyle.barColor} transition-all duration-300`}
                                style={{ height: `${barHeightPct}%` }}
                              />
                            </div>
                            <div className="text-[10px] font-bold text-slate-200 font-mono tabular-nums">
                              ~{tImpact.toFixed(2)}%
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Pool Metrics Strip */}
                <div className="grid grid-cols-3 gap-2 text-xs" dir="ltr">
                  <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1F2A3E]">
                    <div className="text-[10px] text-slate-400">
                      Pool Depth {weekendMode ? '(Wknd)' : ''}
                    </div>
                    <div className={`font-mono font-bold mt-0.5 tabular-nums ${weekendMode ? 'text-amber-300' : 'text-white'}`}>
                      {formatUsdCompact(effLiquidity)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1F2A3E]">
                    <div className="text-[10px] text-slate-400">24h Volume</div>
                    <div className="font-mono font-bold text-white mt-0.5 tabular-nums">
                      {formatUsdCompact(asset.volume24hUsd)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#090D16] border border-[#1F2A3E]">
                    <div className="text-[10px] text-slate-400" title="Solana DEX price vs. CoinGecko /rwas/markets reference price (shows — if no live reference feed matches)">
                      DEX/Ref Spread
                    </div>
                    <div className={`font-mono font-bold mt-0.5 tabular-nums ${effSpread != null && Math.abs(effSpread) > 0.5 ? 'text-amber-300' : 'text-slate-200'}`}>
                      {effSpread != null ? `${effSpread >= 0 ? '+' : ''}${effSpread.toFixed(2)}%` : '—'}
                    </div>
                  </div>
                </div>

                {/* Eligibility / Risk Disclosure Line */}
                <p className="text-[11px] text-slate-400 leading-snug">{asset.eligibilityNote}</p>

                {/* Action Row (Honest Quote Label) */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => onOpenQuote(asset)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#14F195] hover:brightness-110 text-[#090D16] text-xs font-extrabold transition-all"
                  >
                    Get Quote on Jupiter ({asset.symbol})
                  </button>
                  <button
                    onClick={() => onInspectGuard(asset.mint)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#090D16] hover:bg-slate-800 border border-[#1F2A3E] text-xs font-semibold text-slate-200 transition-all"
                  >
                    Guard
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
