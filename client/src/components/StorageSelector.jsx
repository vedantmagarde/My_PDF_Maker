import React from 'react';
import { Zap, HardDrive, Layers, AlertCircle, Info } from 'lucide-react';

export default function StorageSelector({
  mode,
  setMode,
  hybridLimitMb,
  setHybridLimitMb,
  isLowRam
}) {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-md backdrop-blur-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-200 flex items-center space-x-2">
            <span>Storage Engine Configuration</span>
            <span className="text-[11px] font-normal text-slate-400">
              (Controls RAM vs Disk allocation)
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Select how uploaded image buffers are retained during your session.
          </p>
        </div>

        {isLowRam && (
          <div className="flex items-center space-x-1.5 text-xs text-amber-400 bg-amber-500/10 px-3 py-1 rounded-lg border border-amber-500/20">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Host free RAM &lt; 15%</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setMode('ram')}
          className={`text-left p-3.5 rounded-xl border transition-all ${
            mode === 'ram'
              ? 'bg-blue-500/10 border-blue-500/60 shadow-lg shadow-blue-500/10 ring-1 ring-blue-500/40'
              : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-950/80'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-2">
              <Zap className={`w-4 h-4 ${mode === 'ram' ? 'text-blue-400' : 'text-slate-400'}`} />
              <span className={`text-xs font-bold uppercase tracking-wider ${mode === 'ram' ? 'text-blue-300' : 'text-slate-300'}`}>
                RAM Only
              </span>
            </div>
            {mode === 'ram' && (
              <span className="w-2 h-2 rounded-full bg-blue-400 ring-4 ring-blue-400/20" />
            )}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Zero disk writes. Maximum speed and privacy. Buffers stay strictly in Node.js heap memory.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setMode('hybrid')}
          className={`text-left p-3.5 rounded-xl border transition-all ${
            mode === 'hybrid'
              ? 'bg-emerald-500/10 border-brand-500/60 shadow-lg shadow-brand-500/10 ring-1 ring-brand-500/40'
              : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-950/80'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-2">
              <Layers className={`w-4 h-4 ${mode === 'hybrid' ? 'text-emerald-400' : 'text-slate-400'}`} />
              <div className="flex items-center space-x-1.5">
                <span className={`text-xs font-bold uppercase tracking-wider ${mode === 'hybrid' ? 'text-emerald-300' : 'text-slate-300'}`}>
                  Hybrid Spillover
                </span>
                <span className="text-[10px] bg-brand-500/20 text-brand-300 px-1.5 py-0.2 rounded font-medium">
                  Default
                </span>
              </div>
            </div>
            {mode === 'hybrid' && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 ring-4 ring-emerald-400/20" />
            )}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Fast RAM caching up to threshold ({hybridLimitMb} MB). Spills excess files seamlessly to temp SSD.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setMode('ssd')}
          className={`text-left p-3.5 rounded-xl border transition-all ${
            mode === 'ssd'
              ? 'bg-amber-500/10 border-amber-500/60 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/40'
              : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 hover:bg-slate-950/80'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-2">
              <HardDrive className={`w-4 h-4 ${mode === 'ssd' ? 'text-amber-400' : 'text-slate-400'}`} />
              <span className={`text-xs font-bold uppercase tracking-wider ${mode === 'ssd' ? 'text-amber-300' : 'text-slate-300'}`}>
                SSD Only
              </span>
            </div>
            {mode === 'ssd' && (
              <span className="w-2 h-2 rounded-full bg-amber-400 ring-4 ring-amber-400/20" />
            )}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Streams files directly to disk (.temp-sessions/). Leaves Node.js RAM near 0 MB for 1,000+ batches.
          </p>
        </button>
      </div>

      {mode === 'hybrid' && (
        <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-400 gap-2">
          <div className="flex items-center space-x-2">
            <Info className="w-3.5 h-3.5 text-brand-400 flex-shrink-0" />
            <span>Hybrid RAM Spillover Limit:</span>
          </div>

          <div className="flex items-center space-x-2">
            {[256, 512, 1024, 2048].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setHybridLimitMb(preset)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  hybridLimitMb === preset
                    ? 'bg-brand-500/20 border-brand-500/50 text-brand-300'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400'
                }`}
              >
                {preset >= 1024 ? `${preset / 1024} GB` : `${preset} MB`}
              </button>
            ))}
            <div className="flex items-center space-x-1 pl-2">
              <input
                type="number"
                min="64"
                max="16384"
                value={hybridLimitMb}
                onChange={(e) => setHybridLimitMb(Math.max(64, parseInt(e.target.value, 10) || 512))}
                className="w-16 bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-right text-xs text-slate-200 font-mono focus:outline-none focus:border-brand-500"
              />
              <span className="text-slate-500">MB</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
