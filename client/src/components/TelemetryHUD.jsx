import React from 'react';
import { Cpu, HardDrive, Activity, AlertTriangle, Layers, Trash2 } from 'lucide-react';
import { formatBytes } from '../utils/helpers';

export default function TelemetryHUD({ telemetry, activeMode, onWipeSession }) {
  if (!telemetry) return null;

  const {
    process = {},
    system = {},
    disk = {},
    session = {}
  } = telemetry;

  const processRssMb = process.rss ? Math.round(process.rss / (1024 * 1024)) : 0;
  const processHeapMb = process.heapUsed ? Math.round(process.heapUsed / (1024 * 1024)) : 0;

  const sessionRamBytes = session.ramBytes || 0;
  const sessionDiskBytes = session.diskBytes || 0;
  const spilledBytes = session.spilledDiskBytes || 0;

  const sysUsedPercent = system.usedPercent || 0;
  const sysTotalGb = system.totalMem ? (system.totalMem / (1024 * 1024 * 1024)).toFixed(1) : '0';
  const sysFreeGb = system.freeMem ? (system.freeMem / (1024 * 1024 * 1024)).toFixed(1) : '0';

  const hostFreeDisk = disk.available ? formatBytes(disk.available) : 'N/A';

  return (
    <div className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-4 shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="relative flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 live-dot"></span>
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Real-Time Resource Telemetry
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-[11px] text-slate-400">Mode:</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${
              activeMode === 'ram'
                ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                : activeMode === 'ssd'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
            }`}
          >
            {activeMode === 'hybrid'
              ? spilledBytes > 0
                ? `Hybrid (Spilled ${formatBytes(spilledBytes)})`
                : 'Hybrid (RAM + Spillover)'
              : activeMode.toUpperCase()}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
        <div className="space-y-2 bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center space-x-1.5">
              <Cpu className="w-3.5 h-3.5 text-blue-400" />
              <span>RAM Consumption</span>
            </span>
            <span className="font-mono font-semibold text-blue-400">
              {formatBytes(sessionRamBytes)}
            </span>
          </div>

          <div className="text-[11px] text-slate-400 flex justify-between">
            <span>Process RSS / Heap:</span>
            <span className="font-mono text-slate-300">
              {processRssMb} MB / {processHeapMb} MB
            </span>
          </div>

          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>System RAM ({sysUsedPercent}% used)</span>
              <span>{sysFreeGb} GB free of {sysTotalGb} GB</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  sysUsedPercent > 85 ? 'bg-rose-500' : sysUsedPercent > 70 ? 'bg-amber-500' : 'bg-blue-500'
                }`}
                style={{ width: `${sysUsedPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2 bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center space-x-1.5">
              <HardDrive className="w-3.5 h-3.5 text-amber-400" />
              <span>Session Temp Storage</span>
            </span>
            <span className="font-mono font-semibold text-amber-400">
              {formatBytes(sessionDiskBytes)}
            </span>
          </div>

          <div className="text-[11px] text-slate-400 flex justify-between">
            <span>Location:</span>
            <span className="font-mono text-slate-300 truncate max-w-[150px]" title=".temp-sessions/<sessionId>/">
              .temp-sessions/
            </span>
          </div>

          <div className="space-y-1 pt-1">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Host Drive Available</span>
              <span className="font-mono text-slate-300">{hostFreeDisk}</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(5, disk.usedPercent || 40))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span>Queued Images</span>
            </span>
            <span className="font-mono font-bold text-emerald-400">
              {session.imageCount || 0} files
            </span>
          </div>

          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
            <span>Auto Ephemeral:</span>
            <span className="text-emerald-400/90 font-medium">Tab Session Bound</span>
          </div>

          <div className="pt-2">
            <button
              onClick={onWipeSession}
              disabled={session.imageCount === 0 && sessionRamBytes === 0 && sessionDiskBytes === 0}
              className="w-full py-1.5 px-3 rounded-lg text-xs font-medium flex items-center justify-center space-x-1.5 bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-700 hover:border-rose-500/40 transition-all disabled:opacity-40 disabled:hover:bg-slate-800 disabled:hover:text-slate-300"
            >
              <Trash2 className="w-3 h-3 text-rose-400" />
              <span>Wipe Session Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
