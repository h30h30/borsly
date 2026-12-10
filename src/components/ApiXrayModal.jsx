import React from 'react';
import { X, Cpu } from 'lucide-react';
import { COINGECKO_ENDPOINTS_CATALOG } from '../data/registry.js';

export default function ApiXrayModal({ open, onClose, deskMeta }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-[#111827] border border-[#1F2A3E] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1F2A3E] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#8DC63F]/15 border border-[#8DC63F]/30 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-[#8DC63F]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">CoinGecko API X-Ray (Server-Side Proxy)</h3>
              <p className="text-xs text-slate-400">
                All API keys stay strictly inside <code className="text-slate-200">/api/*</code> serverless routes — zero client exposure.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#090D16]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="p-3.5 rounded-xl bg-[#090D16] border border-[#1F2A3E] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300">
              Current Feed Status:{' '}
              <strong className={deskMeta?.dataMode === 'live' ? 'text-[#14F195]' : 'text-amber-300'}>
                {deskMeta?.dataMode === 'live'
                  ? `LIVE CoinGecko Analyst API (${deskMeta.liveAssetCount}/${deskMeta.registryCount} assets live)`
                  : 'Cached Fallback Snapshot (Set COINGECKO_API_KEY in .env.local for live data)'}
              </strong>
            </span>
            <span className="font-mono text-slate-400">
              Updated: {deskMeta?.updatedAt ? new Date(deskMeta.updatedAt).toLocaleTimeString() : '—'}
            </span>
          </div>

          <div className="space-y-2.5">
            {COINGECKO_ENDPOINTS_CATALOG.map((ep, idx) => (
              <div key={ep.path} className="p-3.5 rounded-xl bg-[#090D16] border border-[#1F2A3E] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {idx + 1}. {ep.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#8DC63F]/15 text-[#8DC63F] border border-[#8DC63F]/30">
                    {ep.plan}
                  </span>
                </div>
                <code className="block text-[11px] font-mono text-[#14F195] bg-[#111827] px-2.5 py-1.5 rounded-lg border border-[#1F2A3E] overflow-x-auto">
                  {ep.method} {ep.path}
                </code>
                <p className="text-xs text-slate-400 leading-relaxed">{ep.usage}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
