import React, { useEffect, useState } from 'react';
import { Cpu, RefreshCw, Moon, Sun } from 'lucide-react';
import { isWallStreetOpenNow } from './utils/format.js';
import StockDeskTab from './components/StockDeskTab.jsx';
import LockProfitTab from './components/LockProfitTab.jsx';
import StockGuardTab from './components/StockGuardTab.jsx';
import QuoteModal from './components/QuoteModal.jsx';
import ApiXrayModal from './components/ApiXrayModal.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('desk');
  const [deskData, setDeskData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [orderLocalAmount, setOrderLocalAmount] = useState(100);
  const [weekendMode, setWeekendMode] = useState(false);

  const [quoteModalState, setQuoteModalState] = useState(null);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [guardMintJump, setGuardMintJump] = useState('');

  const wallStreetOpen = isWallStreetOpenNow();

  async function fetchDesk() {
    setLoading(true);
    try {
      const resp = await fetch('/api/desk');
      const data = await resp.json();
      setDeskData(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDesk();
  }, []);

  const assets = deskData?.assets || [];
  const fxRates = deskData?.fxRates || {};

  function openQuote(asset, inputToken = null, customOrderUsd = null) {
    const rate = fxRates[currencyCode] || 1;
    const orderUsd = customOrderUsd ?? Math.max(1, (Number(orderLocalAmount) || 100) / rate);
    setQuoteModalState({ asset, inputToken, orderUsd });
  }

  function jumpToGuard(mint) {
    setGuardMintJump(mint);
    setActiveTab('guard');
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#090D16]/85 border-b border-[#1F2A3E]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Borsly Brand */}
          <button
            onClick={() => setActiveTab('desk')}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#1F2A3E] bg-[#070B17] shadow-md shadow-[#9945FF]/15 shrink-0">
              <img
                src="/logo-icon.png"
                alt="Borsly"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="font-extrabold text-lg tracking-tight text-white leading-none">
                Bors<span className="text-[#14F195]">ly</span>
              </div>
              <div className="text-[10px] text-slate-400 hidden sm:block mt-0.5">
                24/7 Solana Stocks &amp; Dollar Savings
              </div>
            </div>
          </button>

          {/* 3 Main Tabs */}
          <nav className="flex items-center bg-[#111827] border border-[#1F2A3E] rounded-xl p-1 gap-1">
            {[
              { id: 'desk', label: '24/7 Stock Desk' },
              { id: 'lock', label: 'Lock Profit' },
              { id: 'guard', label: 'Stock Guard' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  activeTab === t.id
                    ? 'bg-[#14F195]/15 text-[#14F195] border border-[#14F195]/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setXrayOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#111827] hover:bg-slate-800 border border-[#8DC63F]/40 text-xs font-bold text-[#8DC63F] inline-flex items-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">API X-Ray</span>
            </button>
          </div>
        </div>
      </header>

      {/* Status + Wall Street Hours + Weekend Stress Toggle Strip */}
      <div className="border-b border-[#1F2A3E] bg-[#111827]/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold border ${
                deskData?.dataMode === 'live'
                  ? 'bg-[#14F195]/10 text-[#14F195] border-[#14F195]/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  deskData?.dataMode === 'live' ? 'bg-[#14F195]' : 'bg-amber-400'
                }`}
              />
              {deskData?.dataMode === 'live'
                ? 'Live via CoinGecko Analyst API'
                : `Cached Snapshot (Baseline: ${deskData?.snapshotBaselineDate || 'Dec 10, 2026'})`}
            </span>

            <span className="text-slate-400 hidden md:inline">
              Wall Street:{' '}
              <strong className={wallStreetOpen ? 'text-emerald-400' : 'text-slate-200'}>
                {wallStreetOpen ? 'OPEN' : 'CLOSED'}
              </strong>{' '}
              — Solana Desk Active 24/7
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setWeekendMode((w) => !w)}
              title="Illustrative what-if scenario simulating 45% thinner weekend pool depth — not a market forecast"
              className={`px-3 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 transition-all ${
                weekendMode
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-[#090D16] text-slate-300 border-[#1F2A3E] hover:border-slate-500'
              }`}
            >
              {weekendMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>
                {weekendMode ? 'Weekend Stress ON (-45% Illustrative)' : 'Preview Weekend Stress'}
              </span>
            </button>

            <button
              onClick={fetchDesk}
              disabled={loading}
              className="p-1.5 rounded-lg bg-[#090D16] border border-[#1F2A3E] text-slate-300 hover:text-white"
              title="Refresh data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Main View */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {loading && !deskData ? (
          <div className="py-20 text-center text-sm text-slate-400">
            Loading Solana RWA market snapshot from /api/desk…
          </div>
        ) : (
          <>
            {activeTab === 'desk' && (
              <StockDeskTab
                assets={assets}
                dataMode={deskData?.dataMode}
                updatedAt={deskData?.updatedAt}
                currencyCode={currencyCode}
                setCurrencyCode={setCurrencyCode}
                fxRates={fxRates}
                orderLocalAmount={orderLocalAmount}
                setOrderLocalAmount={setOrderLocalAmount}
                weekendMode={weekendMode}
                onOpenQuote={(a) => openQuote(a)}
                onInspectGuard={jumpToGuard}
              />
            )}

            {activeTab === 'lock' && (
              <LockProfitTab
                assets={assets}
                currencyCode={currencyCode}
                fxRates={fxRates}
                weekendMode={weekendMode}
                onOpenQuote={(asset, inputToken, usd) => openQuote(asset, inputToken, usd)}
              />
            )}

            {activeTab === 'guard' && (
              <StockGuardTab assets={assets} initialMintQuery={guardMintJump} />
            )}
          </>
        )}
      </main>

      {/* Persistent Attribution & Non-Custodial Footer */}
      <footer className="border-t border-[#1F2A3E] bg-[#111827]/60 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#8DC63F]" />
            <span>
              Market &amp; Onchain Data powered by{' '}
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-200 font-semibold hover:text-[#8DC63F] underline"
              >
                CoinGecko API
              </a>{' '}
              • Built for Solana
            </span>
          </div>
          <div className="text-[11px] text-slate-500 text-center sm:text-right">
            Non-custodial interface routing to onchain Solana liquidity via Jupiter. Not financial advice; verify regional eligibility.
          </div>
        </div>
      </footer>

      {/* Modals */}
      {quoteModalState && (
        <QuoteModal
          asset={quoteModalState.asset}
          inputToken={quoteModalState.inputToken}
          orderUsd={quoteModalState.orderUsd}
          currencyCode={currencyCode}
          fxRates={fxRates}
          weekendMode={weekendMode}
          onClose={() => setQuoteModalState(null)}
        />
      )}

      <ApiXrayModal
        open={xrayOpen}
        onClose={() => setXrayOpen(false)}
        deskMeta={deskData}
      />
    </div>
  );
}
