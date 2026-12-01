import React from 'react';
import { Loader2, XCircle, FileText } from 'lucide-react';

export default function ProgressModal({ progress, onCancel }) {
  if (!progress || !progress.isBuilding) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-slate-900 border border-brand-500/40 rounded-2xl p-6 shadow-2xl space-y-4 text-center">
        <div className="w-12 h-12 rounded-xl bg-brand-500/10 border border-brand-500/20 mx-auto flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-brand-400 animate-spin" />
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-bold text-white">
            Streaming PDF Generation...
          </h3>
          <p className="text-xs text-slate-400">
            {progress.current > 0
              ? `Processing image ${progress.current} of ${progress.total}`
              : 'Initializing PDF streaming engine...'}
          </p>
          {progress.filename && (
            <p className="text-[11px] font-mono text-brand-300 truncate max-w-xs mx-auto">
              {progress.filename}
            </p>
          )}
        </div>

        <div className="space-y-1 pt-1">
          <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-brand-500 to-emerald-400 rounded-full transition-all duration-300"
              style={{ width: `${progress.percent || 5}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-500 font-mono">
            <span>Progress</span>
            <span className="text-brand-400 font-bold">{progress.percent || 0}%</span>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center justify-center space-x-1.5 mx-auto transition-colors"
          >
            <XCircle className="w-4 h-4 text-rose-400" />
            <span>Cancel & Free Resources</span>
          </button>
        </div>
      </div>
    </div>
  );
}
