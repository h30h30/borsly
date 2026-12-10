import React, { useEffect, useState } from 'react';
import { Wallet, ArrowRight, Link2, Check, Search, Eye, AlertCircle, RotateCcw } from 'lucide-react';
import {
  estimateImpactPct,
  formatFiat,
  getEffectiveLiquidity,
  getFillTier,
  shortMint,
} from '../utils/format.js';

export default function LockProfitTab({
  assets,
  currencyCode,
  fxRates,
  weekendMode,
  onOpenQuote,
}) {
  // 'demo' | 'readonly' | 'extension'
  const [mode, setMode] = useState('demo');
  const [connectedWallet, setConnectedWallet] = useState(''); // ONLY set by real browser Solana wallet extension connect()
  const [watchedAddress, setWatchedAddress] = useState('');   // Set when user pastes any read-only Solana address
  const [manualAddr, setManualAddr] = useState('');

  const [walletSource, setWalletSource] = useState('snapshot');
  const [totalValueUsd, setTotalValueUsd] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [holdings, setHoldings] = useState([]);
  const [loadingWallet, setLoadingWallet] = useState(false);

  const [selectedHoldingMint, setSelectedHoldingMint] = useState('');
  const [targetSymbol, setTargetSymbol] = useState('TSLAx'); // Default destination: TSLAx
  const [lockPct, setLockPct] = useState(25);
  const [copiedBlink, setCopiedBlink] = useState(false);

  async function loadWallet(addr, nextMode) {
    setLoadingWallet(true);
    setStatusMessage('');
    try {
      const resp = await fetch(`/api/wallet?address=${encodeURIComponent(addr || 'demo')}`);
      const data = await resp.json();
      const list = Array.isArray(data.holdings) ? data.holdings : [];
      setHoldings(list);
      setWalletSource(data.dataMode || 'snapshot');
      setTotalValueUsd(typeof data.totalValueUsd === 'number' ? data.totalValueUsd : null);
      if (nextMode) setMode(nextMode);

      if (data.error) {
        setStatusMessage(data.error);
      } else if (data.notice) {
        setStatusMessage(data.notice);
      } else if (nextMode !== 'demo' && list.length === 0) {
        setStatusMessage('No priced Solana token balances found for this wallet address.');
      }

      if (list.length > 0) {
        // Pick largest USD-valued holding (or SOL if present in demo)
        const preferred =
          nextMode === 'demo'
            ? list.find((h) => h.symbol === 'SOL') || list[0]
            : list[0];
        setSelectedHoldingMint(preferred.mint);
      } else {
        setSelectedHoldingMint('');
      }
    } catch {
      setStatusMessage('Could not reach /api/wallet. Please check that npm run dev is running.');
    } finally {
      setLoadingWallet(false);
    }
  }

  useEffect(() => {
    loadWallet('demo', 'demo');
  }, []);

  async function connectSolanaWallet() {
    setStatusMessage('');
    const provider = window.solana || window.solflare || window.backpack?.solana;
    if (!provider || typeof provider.connect !== 'function') {
      setStatusMessage(
        'No Solana wallet extension detected in this browser. Paste any Solana address below to inspect live balances in read-only mode.'
      );
      return;
    }

    try {
      const resp = await provider.connect();
      const pk = resp?.publicKey?.toString() || provider.publicKey?.toString();
      if (pk) {
        setConnectedWallet(pk);
        setWatchedAddress('');
        setManualAddr(pk);
        await loadWallet(pk, 'extension');
      }
    } catch {
      setStatusMessage('Wallet connection request was cancelled.');
    }
  }

  async function disconnectWallet() {
    try {
      const provider = window.solana || window.solflare || window.backpack?.solana;
      if (provider && typeof provider.disconnect === 'function') {
        await provider.disconnect();
      }
    } catch {
      // ignore
    }
    setConnectedWallet('');
    setWatchedAddress('');
    setManualAddr('');
    await loadWallet('demo', 'demo');
  }

  async function handleInspectAddress(e) {
    e.preventDefault();
    const trimmed = manualAddr.trim();
    if (!trimmed) return;
    // Read-only watch mode — NEVER mark as "Connected" to browser wallet
    setWatchedAddress(trimmed);
    setConnectedWallet('');
    await loadWallet(trimmed, 'readonly');
  }

  async function resetToSample() {
    setWatchedAddress('');
    setConnectedWallet('');
    setManualAddr('');
    await loadWallet('demo', 'demo');
  }

  const activeHolding =
    holdings.find((h) => h.mint === selectedHoldingMint) || holdings[0] || null;
  const targetAsset =
    assets.find((a) => a.symbol === targetSymbol) || assets[0] || null;

  const lockUsd = activeHolding ? (activeHolding.valueUsd * lockPct) / 100 : 0;
  const lockTokenAmount = activeHolding ? (activeHolding.amount * lockPct) / 100 : 0;
  const exitImpact = activeHolding
    ? estimateImpactPct(lockUsd, getEffectiveLiquidity(activeHolding.exitLiquidityUsd, weekendMode))
    : 0;
  const entryImpact = targetAsset
    ? estimateImpactPct(lockUsd, getEffectiveLiquidity(targetAsset.liquidityUsd, weekendMode))
    : 0;
  const totalImpactPct = Number((exitImpact + entryImpact).toFixed(2));
  const totalCostUsd = (lockUsd * totalImpactPct) / 100;
  const fillTier = getFillTier(totalImpactPct);

  function copyBlinkLink() {
    if (!activeHolding || !targetAsset) return;
    const blinkUrl = `https://dial.to/?action=solana-action:https://jup.ag/swap/${activeHolding.mint}-${targetAsset.mint}`;
    navigator.clipboard?.writeText(blinkUrl);
    setCopiedBlink(true);
    setTimeout(() => setCopiedBlink(false), 2200);
  }

  return (
    <div className="space-y-6">
      {/* Wallet Connect / Address Loader */}
      <div className="rounded-2xl bg-[#111827] border border-[#1F2A3E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-white">Crypto-to-Stock Profit Locker</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Move a slice of your Solana balance into verified 24/7 stocks or USDY Treasury savings with full two-leg slippage clarity.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mode === 'extension' && connectedWallet ? (
              <div className="flex items-center gap-2">
                <span className="px-3.5 py-2.5 rounded-xl bg-[#14F195]/15 border border-[#14F195]/40 text-[#14F195] text-xs font-bold inline-flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  <span>Connected: {shortMint(connectedWallet)}</span>
                </span>
                <button
                  onClick={disconnectWallet}
                  className="px-3 py-2.5 rounded-xl bg-[#090D16] hover:bg-slate-800 border border-[#1F2A3E] text-xs font-semibold text-slate-300"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={connectSolanaWallet}
                className="px-4 py-2.5 rounded-xl bg-[#9945FF] hover:brightness-110 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all"
              >
                <Wallet className="w-4 h-4" />
                <span>Connect Solana Wallet</span>
              </button>
            )}
          </div>
        </div>

        {/* Paste any Solana wallet address (Read-Only Watch Mode) */}
        <form onSubmit={handleInspectAddress} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualAddr}
              onChange={(e) => setManualAddr(e.target.value)}
              placeholder="Or paste any Solana wallet address to inspect balances (read-only)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#090D16] border border-[#1F2A3E] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#14F195]"
            />
          </div>
          <button
            type="submit"
            disabled={loadingWallet || !manualAddr.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#090D16] hover:bg-slate-800 disabled:opacity-50 border border-[#1F2A3E] text-xs font-bold text-slate-200"
          >
            {loadingWallet ? 'Loading…' : 'Load Wallet Balances'}
          </button>
          {mode !== 'demo' && (
            <button
              type="button"
              onClick={resetToSample}
              className="px-3 py-2.5 rounded-xl bg-[#090D16] hover:bg-slate-800 border border-[#1F2A3E] text-xs font-semibold text-slate-400 hover:text-white inline-flex items-center gap-1.5"
              title="Switch back to sample demo portfolio"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sample</span>
            </button>
          )}
        </form>

        {/* Honest Status Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 text-slate-400">
            {mode === 'readonly' && watchedAddress && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30 font-semibold">
                <Eye className="w-3 h-3" />
                Read-Only Watch: {shortMint(watchedAddress)}
              </span>
            )}
            <span>
              Balance Source:{' '}
              <strong
                className={
                  walletSource === 'live'
                    ? 'text-[#14F195]'
                    : walletSource === 'error'
                      ? 'text-rose-400'
                      : 'text-amber-300'
                }
              >
                {walletSource === 'live'
                  ? 'Live CoinGecko Wallet Balances API (/onchain/wallets/{address}/balances)'
                  : walletSource === 'error'
                    ? 'Wallet Lookup Error'
                    : 'Sample Demo Holdings (Paste any Solana address or connect wallet for live data)'}
              </strong>
            </span>
          </div>

          {typeof totalValueUsd === 'number' && walletSource === 'live' && (
            <span className="font-mono text-slate-200 font-bold tabular-nums" dir="ltr">
              Portfolio Value: {formatFiat(totalValueUsd, currencyCode, fxRates)}
            </span>
          )}
        </div>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* Two-column Planner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Choose source token & percentage */}
        <div className="lg:col-span-7 rounded-2xl bg-[#111827] border border-[#1F2A3E] p-5 space-y-5">
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              1. Pick Solana Holding to Trim
            </div>

            {holdings.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#090D16] border border-[#1F2A3E] text-center text-xs text-slate-400">
                No holdings available for this address. Try another Solana address or click <strong>Sample</strong>.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" dir="ltr">
                {holdings.map((h) => {
                  const active = activeHolding?.mint === h.mint;
                  return (
                    <button
                      key={`${h.mint}-${h.symbol}`}
                      onClick={() => setSelectedHoldingMint(h.mint)}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-[#14F195]/10 border-[#14F195]/50'
                          : 'bg-[#090D16] border-[#1F2A3E] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-white text-sm truncate">{h.symbol}</span>
                        <span className="font-mono text-xs font-bold text-[#14F195] tabular-nums shrink-0">
                          {h.unpriced
                            ? 'Unpriced'
                            : formatFiat(h.valueUsd, currencyCode, fxRates)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 tabular-nums truncate">
                        {h.amount.toLocaleString('en-US', { maximumFractionDigits: 6 })} {h.symbol}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Slider */}
          <div className="space-y-2.5 pt-2 border-t border-[#1F2A3E]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-400">
                2. Portion to Lock Into Stock / Savings
              </span>
              <span className="font-mono font-extrabold text-[#14F195] text-sm">{lockPct}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="100"
              step="5"
              value={lockPct}
              onChange={(e) => setLockPct(Number(e.target.value))}
              className="w-full accent-[#14F195]"
            />
            <div className="flex justify-between text-[11px] text-slate-500 font-mono">
              <span>5%</span>
              <span>25%</span>
              <span>50%</span>
              <span>75%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Target Stock / USDY */}
          <div className="space-y-2.5 pt-2 border-t border-[#1F2A3E]">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              3. Choose Destination Asset
            </div>
            <div className="flex flex-wrap gap-2">
              {assets.map((a) => (
                <button
                  key={a.mint}
                  onClick={() => setTargetSymbol(a.symbol)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    targetSymbol === a.symbol
                      ? 'bg-[#14F195]/15 text-[#14F195] border-[#14F195]/40'
                      : 'bg-[#090D16] text-slate-300 border-[#1F2A3E] hover:text-white'
                  }`}
                >
                  {a.symbol}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Execution Preview */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111827] border border-[#1F2A3E] p-5 flex flex-col justify-between gap-4">
          {activeHolding && targetAsset ? (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Two-Leg Route Preview
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${fillTier.color}`}>
                    {fillTier.label}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-[#090D16] border border-[#1F2A3E] flex items-center justify-between gap-2" dir="ltr">
                  <div>
                    <div className="text-[11px] text-slate-400">From ({lockPct}%)</div>
                    <div className="text-base font-extrabold text-white">{activeHolding.symbol}</div>
                    <div className="text-xs text-slate-400 tabular-nums">
                      {formatFiat(lockUsd, currencyCode, fxRates)}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                      ({lockTokenAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })} {activeHolding.symbol})
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#14F195]" />
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Into Verified RWA</div>
                    <div className="text-base font-extrabold text-[#14F195]">{targetAsset.symbol}</div>
                    <div className="text-xs text-slate-400 tabular-nums">
                      ~{(lockUsd / targetAsset.priceUsd).toFixed(4)} {targetAsset.symbol}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs p-4 rounded-xl bg-[#090D16] border border-[#1F2A3E]" dir="ltr">
                  <div className="flex justify-between">
                    <span className="text-slate-400">
                      {activeHolding.symbol === 'USDC'
                        ? 'Direct USDC Leg (No Exit Swap)'
                        : `Exit Leg (${activeHolding.symbol} → USDC)`}
                    </span>
                    <span className="font-mono text-slate-200">
                      {activeHolding.symbol === 'USDC' ? '0.00%' : `~${exitImpact.toFixed(2)}%`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Entry Leg (USDC → {targetAsset.symbol})</span>
                    <span className="font-mono text-slate-200">~{entryImpact.toFixed(2)}%</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#1F2A3E] font-bold">
                    <span className="text-white">Combined Est. Impact</span>
                    <span className="font-mono text-white tabular-nums">
                      ~{(activeHolding.symbol === 'USDC' ? entryImpact : totalImpactPct).toFixed(2)}% (
                      {formatFiat(
                        activeHolding.symbol === 'USDC' ? (lockUsd * entryImpact) / 100 : totalCostUsd,
                        currencyCode,
                        fxRates
                      )}
                      )
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">{targetAsset.eligibilityNote}</p>
              </div>

              <div className="space-y-2.5">
                <button
                  onClick={() => onOpenQuote(targetAsset, activeHolding, Math.max(0.5, lockUsd))}
                  disabled={lockUsd <= 0}
                  className="w-full py-3 px-4 rounded-xl bg-[#14F195] hover:brightness-110 disabled:opacity-40 text-[#090D16] text-xs sm:text-sm font-extrabold transition-all"
                >
                  Get Quote on Jupiter ({activeHolding.symbol} → {targetAsset.symbol})
                </button>
                <button
                  onClick={copyBlinkLink}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#090D16] hover:bg-slate-800 border border-[#1F2A3E] text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-2"
                >
                  {copiedBlink ? <Check className="w-4 h-4 text-[#14F195]" /> : <Link2 className="w-4 h-4" />}
                  <span>{copiedBlink ? 'Solana Blink Action URL Copied!' : 'Copy Shareable Solana Blink Link'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">
              Select a Solana holding to preview your route.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
