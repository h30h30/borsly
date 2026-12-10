import React, { useEffect, useState } from 'react';
import { X, ExternalLink, ShieldCheck, AlertTriangle, RefreshCw } from 'lucide-react';
import { SOLANA_BASE_MINTS } from '../data/registry.js';
import {
  estimateImpactPct,
  formatFiat,
  getEffectiveLiquidity,
  shortMint,
} from '../utils/format.js';

export default function QuoteModal({
  asset,
  inputToken,
  orderUsd,
  currencyCode,
  fxRates,
  weekendMode,
  onClose,
}) {
  const [loading, setLoading] = useState(true);
  const [quote, setQuote] = useState(null);

  const inputMint = inputToken?.mint || SOLANA_BASE_MINTS.USDC;
  const inputSymbol = inputToken?.symbol || 'USDC';
  const inputDecimals = inputSymbol === 'SOL' ? 9 : inputSymbol === 'BONK' ? 5 : 6;
  const rawInputAmount =
    inputToken?.priceUsd && inputToken.priceUsd > 0
      ? Math.max(1, Math.round((orderUsd / inputToken.priceUsd) * 10 ** inputDecimals))
      : Math.max(1, Math.round(orderUsd * 10 ** 6));

  async function fetchLiveQuote() {
    if (!asset) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        inputMint,
        outputMint: asset.mint,
        amount: String(rawInputAmount),
        amountUsd: String(orderUsd),
        inputDecimals: String(inputDecimals),
      });
      const resp = await fetch(`/api/quote?${qs.toString()}`);
      const data = await resp.json();
      setQuote(data);
    } catch {
      setQuote({
        ok: false,
        dataMode: 'estimate',
        jupUrl: `https://jup.ag/swap/${inputMint}-${asset.mint}`,
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLiveQuote();
  }, [asset?.mint, inputMint, orderUsd]);

  if (!asset) return null;

  const effLiq = getEffectiveLiquidity(asset.liquidityUsd, weekendMode);
  const estImpact = estimateImpactPct(orderUsd, effLiq);
  const displayedImpact =
    quote?.ok && quote.priceImpactPct != null ? quote.priceImpactPct : estImpact;
  const estShares = asset.priceUsd > 0 ? orderUsd / asset.priceUsd : 0;
  const jupUrl = quote?.jupUrl || `https://jup.ag/swap/${inputMint}-${asset.mint}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-[#1F2A3E] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2A3E] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span>Jupiter Quote — {asset.symbol}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  quote?.ok
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {loading ? 'Fetching…' : quote?.ok ? 'Live Jupiter Route' : 'CLMM Estimate'}
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Non-custodial quote preview • Executes directly on Jupiter
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#090D16]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Route summary */}
          <div className="rounded-xl bg-[#090D16] border border-[#1F2A3E] p-4 space-y-3" dir="ltr">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Order Size ({inputSymbol})</span>
              <span className="font-mono text-white font-bold tabular-nums">
                {formatFiat(orderUsd, currencyCode, fxRates)}
                {currencyCode !== 'USD' && (
                  <span className="text-slate-400 font-normal"> (${orderUsd.toFixed(2)} USD)</span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Estimated Output</span>
              <span className="font-mono text-[#14F195] font-bold tabular-nums">
                {quote?.ok && quote.outAmount
                  ? `${(Number(quote.outAmount) / 10 ** (asset.decimals || 8)).toFixed(4)} ${asset.symbol}`
                  : `~${estShares.toFixed(4)} ${asset.symbol}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{quote?.ok ? 'Live Price Impact' : 'Est. CLMM Price Impact'}</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  displayedImpact < 0.5
                    ? 'text-emerald-400'
                    : displayedImpact <= 2
                      ? 'text-amber-400'
                      : 'text-rose-400'
                }`}
              >
                {displayedImpact.toFixed(2)}% (~{formatFiat((orderUsd * displayedImpact) / 100, currencyCode, fxRates)})
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Verified Mint</span>
              <a
                href={`https://solscan.io/token/${asset.mint}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-slate-200 hover:text-[#14F195] inline-flex items-center gap-1"
              >
                {shortMint(asset.mint)} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            {quote?.ok && quote.routeLabels?.length > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-[#1F2A3E]">
                <span>Jupiter Pools</span>
                <span className="text-slate-200 font-medium">{quote.routeLabels.join(' → ')}</span>
              </div>
            )}
          </div>

          {weekendMode && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                Weekend Stress Preview is ON in Borsly. Live Jupiter route reflects current onchain Solana pool depth right now.
              </span>
            </div>
          )}

          {/* Eligibility reminder */}
          <div className="p-3 rounded-xl bg-[#090D16] border border-[#1F2A3E] text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#14F195] shrink-0 mt-0.5" />
            <span>{asset.eligibilityNote}</span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              onClick={fetchLiveQuote}
              disabled={loading}
              className="px-3.5 py-2.5 rounded-xl bg-[#090D16] hover:bg-slate-800 border border-[#1F2A3E] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <a
              href={jupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#14F195] hover:brightness-110 text-[#090D16] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all"
            >
              <span>Open Swap on Jupiter</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
