import React, { useState } from 'react';
import {
  FileText,
  Sliders,
  Lock,
  Eye,
  EyeOff,
  Download,
  AlertCircle,
  Files
} from 'lucide-react';
import { formatBytes, checkPasswordStrength } from '../utils/helpers';

export default function PdfMergeSidebar({
  pdfs,
  mergeOptions,
  setMergeOptions,
  onMergePdf,
  isGenerating
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);

  const passwordStrength = checkPasswordStrength(mergeOptions.password);
  const passwordsMatch = mergeOptions.password === mergeOptions.confirmPassword;
  const isPasswordValid = !mergeOptions.encrypted || (mergeOptions.password && passwordsMatch);

  const totalRawBytes = pdfs.reduce((acc, p) => acc + (p.size || 0), 0);
  const totalPages = pdfs.reduce((acc, p) => acc + (p.pageCount || 1), 0);

  let estimatedSize = totalRawBytes;
  if (mergeOptions.qualityMode === 'custom') {
    const qRatio = Math.max(0.1, (mergeOptions.quality || 80) / 100);
    let dpiRatio = 1.0;
    if (mergeOptions.dpi === '300') dpiRatio = 0.85;
    else if (mergeOptions.dpi === '150') dpiRatio = 0.55;
    else if (mergeOptions.dpi === '96') dpiRatio = 0.35;
    estimatedSize = Math.round(totalRawBytes * (0.2 + 0.8 * qRatio * dpiRatio));
  } else {
    estimatedSize = Math.round(totalRawBytes * 0.95);
  }

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl backdrop-blur-md space-y-6">
      <div className="flex items-center space-x-2 pb-3 border-b border-slate-800">
        <Files className="w-5 h-5 text-brand-400" />
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
          PDF Merge & Compress
        </h3>
      </div>

      <div className="space-y-3">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
          <span>Merge Compression</span>
          <span className="text-[11px] font-normal font-mono text-brand-400">
            Est: {formatBytes(estimatedSize)}
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMergeOptions({ ...mergeOptions, qualityMode: 'original' })}
            className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${mergeOptions.qualityMode === 'original'
              ? 'bg-brand-500/10 border-brand-500/50 text-brand-300 ring-1 ring-brand-500/30'
              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
          >
            <div className="font-semibold text-slate-200">Lossless / Fast</div>
            <div className="text-[10px] text-slate-400">Direct page copy</div>
          </button>

          <button
            type="button"
            onClick={() => setMergeOptions({ ...mergeOptions, qualityMode: 'custom' })}
            className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${mergeOptions.qualityMode === 'custom'
              ? 'bg-brand-500/10 border-brand-500/50 text-brand-300 ring-1 ring-brand-500/30'
              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
          >
            <div className="font-semibold text-slate-200">Compress PDF</div>
            <div className="text-[10px] text-slate-400">Image downsampling</div>
          </button>
        </div>

        {mergeOptions.qualityMode === 'custom' && (
          <div className="space-y-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Image Stream Quality:</span>
                <span className="font-mono font-bold text-brand-400">{mergeOptions.quality}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={mergeOptions.quality}
                onChange={(e) => setMergeOptions({ ...mergeOptions, quality: parseInt(e.target.value, 10) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Image Resolution / DPI:</span>
                <span className="font-mono text-slate-300">
                  {mergeOptions.dpi === 'original' ? 'Original' : `${mergeOptions.dpi} DPI`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 pt-1">
                {[
                  { label: 'Original', value: 'original' },
                  { label: '300 DPI', value: '300' },
                  { label: '150 DPI', value: '150' },
                  { label: '96 DPI', value: '96' }
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMergeOptions({ ...mergeOptions, dpi: item.value })}
                    className={`py-1 text-[11px] rounded font-medium transition-colors ${mergeOptions.dpi === item.value
                      ? 'bg-brand-500/20 text-brand-300 border border-brand-500/40'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-400 bg-slate-900/60 p-2 rounded-lg border border-slate-800/80 leading-relaxed">
              💡 <span className="font-semibold text-slate-300">Note:</span> Compresses embedded photos, scans, and PNG/JPEG images. Pure text and vector shapes are kept crisp at native vector resolution.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
          Page Size & Mobile Fit
        </label>

        <select
          value={mergeOptions.pageSizeMode || 'uniform-width'}
          onChange={(e) => setMergeOptions({ ...mergeOptions, pageSizeMode: e.target.value })}
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-brand-500 cursor-pointer"
        >
          <option value="uniform-width">Uniform Width (Mobile Friendly)</option>
          <option value="a4">Standard A4 Portrait (Fit & Center)</option>
          <option value="original">Keep Original Mixed Page Sizes</option>
        </select>

        <p className="text-[11px] text-slate-400 bg-slate-950/60 p-2 rounded-lg border border-slate-800/80 leading-relaxed">
          {(mergeOptions.pageSizeMode || 'uniform-width') === 'uniform-width'
            ? 'Scales all pages to the exact same width (keeping height proportional) so mobile portrait mode fits cleanly with zero left/right sliding.'
            : mergeOptions.pageSizeMode === 'a4'
              ? 'Centers every page proportionally inside uniform printable A4 portrait sheets.'
              : 'Keeps original page dimensions from each PDF (may require horizontal scrolling on mobile if sizes differ).'}
        </p>
      </div>

      <div className="space-y-3">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Output & Metadata
        </label>

        <div className="space-y-2">
          <div>
            <span className="text-[11px] text-slate-400 block mb-1">Output Filename:</span>
            <input
              type="text"
              value={mergeOptions.filename}
              onChange={(e) => setMergeOptions({ ...mergeOptions, filename: e.target.value })}
              placeholder="merged-document.pdf"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Title (optional):</span>
              <input
                type="text"
                value={mergeOptions.title}
                onChange={(e) => setMergeOptions({ ...mergeOptions, title: e.target.value })}
                placeholder="Merged Document"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Author (optional):</span>
              <input
                type="text"
                value={mergeOptions.author}
                onChange={(e) => setMergeOptions({ ...mergeOptions, author: e.target.value })}
                placeholder="Your Name"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5 cursor-pointer">
            <Lock className="w-3.5 h-3.5 text-brand-400" />
            <span>Encrypt & Password Protect Merged PDF</span>
          </label>
          <input
            type="checkbox"
            checked={mergeOptions.encrypted}
            onChange={(e) => setMergeOptions({ ...mergeOptions, encrypted: e.target.checked })}
            className="w-4 h-4 rounded border-slate-700 text-brand-600 focus:ring-brand-500 bg-slate-950 cursor-pointer"
          />
        </div>

        {mergeOptions.encrypted && (
          <div className="space-y-3 p-3 rounded-xl bg-slate-950/80 border border-brand-500/30">
            <div className="space-y-1">
              <span className="text-[11px] text-slate-400">Set PDF Password:</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={mergeOptions.password}
                  onChange={(e) => setMergeOptions({ ...mergeOptions, password: e.target.value })}
                  placeholder="Enter strong password"
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              {mergeOptions.password && (
                <div className="flex items-center space-x-2 pt-1">
                  <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${passwordStrength.color} transition-all`}
                      style={{ width: `${(passwordStrength.score / 5) * 100}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400">{passwordStrength.label}</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-slate-400">Confirm Password:</span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={mergeOptions.confirmPassword}
                onChange={(e) => setMergeOptions({ ...mergeOptions, confirmPassword: e.target.value })}
                placeholder="Re-type password"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
              {mergeOptions.password && mergeOptions.confirmPassword && !passwordsMatch && (
                <p className="text-[10px] text-rose-400 flex items-center space-x-1">
                  <AlertCircle className="w-3 h-3" />
                  <span>Passwords do not match</span>
                </p>
              )}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPermissions(!showPermissions)}
                className="text-[11px] text-brand-400 hover:underline flex items-center space-x-1"
              >
                <span>{showPermissions ? 'Hide' : 'Configure'} PDF Permissions</span>
              </button>

              {showPermissions && (
                <div className="mt-2 space-y-1.5 pl-2 border-l border-slate-800 text-[11px] text-slate-300">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mergeOptions.allowPrinting}
                      onChange={(e) => setMergeOptions({ ...mergeOptions, allowPrinting: e.target.checked })}
                      className="rounded border-slate-700 text-brand-600 bg-slate-900"
                    />
                    <span>Allow Printing</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mergeOptions.allowCopying}
                      onChange={(e) => setMergeOptions({ ...mergeOptions, allowCopying: e.target.checked })}
                      className="rounded border-slate-700 text-brand-600 bg-slate-900"
                    />
                    <span>Allow Copying Text & Images</span>
                  </label>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-slate-800">
        <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={mergeOptions.autoCleanupAfterDownload}
            onChange={(e) => setMergeOptions({ ...mergeOptions, autoCleanupAfterDownload: e.target.checked })}
            className="w-4 h-4 rounded border-slate-700 text-brand-600 focus:ring-brand-500 bg-slate-950 cursor-pointer"
          />
          <span>Auto-clear session files after merge download completes</span>
        </label>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={onMergePdf}
          disabled={pdfs.length === 0 || !isPasswordValid || isGenerating}
          className="w-full py-3.5 px-4 rounded-xl text-sm font-bold bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white shadow-xl shadow-brand-500/20 flex items-center justify-center space-x-2 transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
        >
          <Download className="w-5 h-5" />
          <span>
            {isGenerating
              ? 'Merging PDFs...'
              : `Merge & Download PDF (${pdfs.length} files, ${totalPages} pages)`}
          </span>
        </button>

        {!isPasswordValid && mergeOptions.encrypted && (
          <p className="text-[11px] text-amber-400 text-center mt-2">
            Please enter matching passwords to enable export
          </p>
        )}
      </div>
    </div>
  );
}
