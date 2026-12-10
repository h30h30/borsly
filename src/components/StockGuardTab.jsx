import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  ExternalLink,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { formatUsdCompact, shortMint } from '../utils/format.js';

export default function StockGuardTab({ assets, initialMintQuery }) {
  const [query, setQuery] = useState(initialMintQuery || '');
  const [inspectResult, setInspectResult] = useState(null);
  const [inspecting, setInspecting] = useState(false);

  const [stonkPools, setStonkPools] = useState([]);
  const [stonkMode, setStonkMode] = useState('snapshot');
  const [copiedMint, setCopiedMint] = useState('');

  useEffect(() => {
    fetch('/api/guard')
      .then((r) => r.json())
      .then((d) => {
        setStonkPools(d.stonkPools || []);
        setStonkMode(d.dataMode || 'snapshot');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialMintQuery) {
      setQuery(initialMintQuery);
      runMintInspect(initialMintQuery);
    }
  }, [initialMintQuery]);

  async function runMintInspect(mintStr) {
    const cleaned = (mintStr || '').trim();
    if (cleaned.length < 32) {
      setInspectResult(null);
      return;
    }
    setInspecting(true);
    try {
      const resp = await fetch(`/api/guard?mint=${encodeURIComponent(cleaned)}`);
      const data = await resp.json();
      setInspectResult(data);
    } finally {
      setInspecting(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    runMintInspect(query);
  }

  function copyAddress(addr) {
    navigator.clipboard?.writeText(addr);
    setCopiedMint(addr);
    setTimeout(() => setCopiedMint(''), 1800);
  }

  const qLower = query.trim().toLowerCase();
  const filteredVerified = assets.filter((a) => {
    if (!qLower) return true;
    return (
      a.symbol.toLowerCase().includes(qLower) ||
      a.name.toLowerCase().includes(qLower) ||
      a.underlying.toLowerCase().includes(qLower) ||
      a.mint.toLowerCase() === qLower
    );
  });

  return (
    <div className="space-y-6">
      {/* Search & Exact Contract Verifier */}
      <div className="rounded-2xl bg-[#111827] border border-[#1F2A3E] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-white">Real Stock Guard &amp; Stonks Detector</h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Search by stock name (e.g. Tesla, NVIDIA, OpenAI) or paste any Solana SPL mint address for an exact character-by-character check against the verified Backed xStocks, Ondo &amp; PreStocks registry.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (e.target.value.trim().length < 32) setInspectResult(null);
              }}
              placeholder="Type Tesla, NVIDIA, OpenAI — or paste a 44-char Solana mint address..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#090D16] border border-[#1F2A3E] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#14F195]"
            />
          </div>
          <button
            type="submit"
            disabled={inspecting || query.trim().length < 32}
            className="px-5 py-3 rounded-xl bg-[#14F195] disabled:bg-slate-800 disabled:text-slate-500 text-[#090D16] text-xs font-extrabold transition-all"
          >
            {inspecting ? 'Checking…' : 'Verify Mint Exact'}
          </button>
        </form>

        {/* Exact Mint Verification Result */}
        {inspectResult && (
          <div
            className={`p-4 rounded-xl border space-y-2 ${
              inspectResult.verified
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-rose-500/10 border-rose-500/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                {inspectResult.verified ? (
                  <>
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <span className="text-emerald-300">
                      Exact Match: Verified {inspectResult.matchedAsset.issuer} ({inspectResult.matchedAsset.symbol})
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-5 h-5 text-rose-400" />
                    <span className="text-rose-300">
                      Unverified Mint — Not in Borsly Verified RWA Registry
                    </span>
                  </>
                )}
              </div>
              <a
                href={`https://solscan.io/token/${inspectResult.mint}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-white hover:underline inline-flex items-center gap-1"
              >
                Inspect on Solscan <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="font-mono text-xs text-slate-300 break-all">{inspectResult.mint}</div>
            {inspectResult.onchainInfo && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-[10px] text-slate-400">Onchain Token</div>
                  <div className="font-bold text-white">{inspectResult.onchainInfo.symbol}</div>
                </div>
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-[10px] text-slate-400">Pool Liquidity</div>
                  <div className="font-mono text-white">
                    {inspectResult.onchainInfo.liquidityUsd
                      ? formatUsdCompact(inspectResult.onchainInfo.liquidityUsd)
                      : 'N/A'}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-[10px] text-slate-400">Top 10 Holders</div>
                  <div className="font-mono text-white">
                    {inspectResult.onchainInfo.top10HoldersPct != null
                      ? `${inspectResult.onchainInfo.top10HoldersPct.toFixed(1)}%`
                      : 'N/A'}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-[10px] text-slate-400">GT Score</div>
                  <div className="font-mono text-white">
                    {inspectResult.onchainInfo.gtScore != null
                      ? `${Number(inspectResult.onchainInfo.gtScore).toFixed(1)}/100`
                      : 'N/A'}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 1: Verified RWA Registry */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#14F195]" />
            <span>Verified Solana RWA Contracts ({filteredVerified.length} shown)</span>
          </h3>
          <span className="text-[11px] text-slate-400">
            Exact Base58 SPL / Token-2022 mints
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredVerified.map((item) => (
            <div
              key={item.mint}
              className="rounded-2xl bg-[#111827] border border-[#1F2A3E] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-white">{item.symbol}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {item.issuer}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">{item.standard}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{item.underlying}</div>
                </div>
                <a
                  href={`https://solscan.io/token/${item.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-[#14F195] hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  Solscan <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Full Mint Address with Copy */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#090D16] border border-[#1F2A3E]">
                <code className="text-[11px] font-mono text-slate-200 truncate" title={item.mint}>
                  {item.mint}
                </code>
                <button
                  onClick={() => copyAddress(item.mint)}
                  className="p-1 rounded text-slate-400 hover:text-white shrink-0"
                  title="Copy exact mint address"
                >
                  {copiedMint === item.mint ? (
                    <Check className="w-3.5 h-3.5 text-[#14F195]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Security Metrics with Custody Context */}
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-slate-500">Pool Age</div>
                  <div className="font-mono font-bold text-slate-200">{item.poolAgeDays}d</div>
                </div>
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-slate-500">Top 10 Share</div>
                  <div className="font-mono font-bold text-slate-200">{item.top10HoldersPct}%</div>
                </div>
                <div className="p-2 rounded-lg bg-[#090D16] border border-[#1F2A3E]">
                  <div className="text-slate-500">Depth</div>
                  <div className="font-mono font-bold text-slate-200">
                    {formatUsdCompact(item.liquidityUsd)}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">{item.holderNote}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Stonks Warning Feed (quote_token_preset=rwa_stock) */}
      <div className="rounded-2xl bg-[#111827] border border-amber-500/30 p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              Stonks Radar — Memecoins Paired Against Tokenized Stocks
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
            /onchain/pools/megafilter?quote_token_preset=rwa_stock • {stonkMode === 'live' ? 'Live' : 'Snapshot'}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          These pools appear when searching stock tickers on Solana DEXs because a memecoin is quoted in TSLAx, NVDAx, or OPENAI. They are <strong className="text-amber-300">NOT</strong> real equity tokens.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {stonkPools.map((p, idx) => (
            <div key={`${p.pair}-${idx}`} className="p-3.5 rounded-xl bg-[#090D16] border border-[#1F2A3E] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-300 text-xs">{p.pair}</span>
                <span className="text-[10px] text-slate-400">{p.dex}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500">Liquidity: </span>
                  <span className="font-mono text-white">{formatUsdCompact(p.liquidityUsd)}</span>
                </div>
                <div>
                  <span className="text-slate-500">24h Vol: </span>
                  <span className="font-mono text-white">{formatUsdCompact(p.volume24hUsd)}</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{p.warning}</p>
              {p.poolAddress && (
                <a
                  href={`https://www.geckoterminal.com/solana/pools/${p.poolAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-amber-300 hover:underline inline-flex items-center gap-1"
                >
                  Inspect Pool ({shortMint(p.poolAddress)}) <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
