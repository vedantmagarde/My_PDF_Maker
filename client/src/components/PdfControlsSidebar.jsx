import React, { useState } from 'react';
import {
  FileText,
  Sliders,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  Download,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  HardDrive
} from 'lucide-react';
import { formatBytes, checkPasswordStrength, estimatePdfSize } from '../utils/helpers';

export default function PdfControlsSidebar({
  images,
  pdfOptions,
  setPdfOptions,
  onGeneratePdf,
  isGenerating
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);

  const passwordStrength = checkPasswordStrength(pdfOptions.password);
  const passwordsMatch = pdfOptions.password === pdfOptions.confirmPassword;
  const isPasswordValid = !pdfOptions.encrypted || (pdfOptions.password && passwordsMatch);

  const estimatedSize = estimatePdfSize(
    images,
    pdfOptions.qualityMode,
    pdfOptions.quality,
    pdfOptions.dpi
  );

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl backdrop-blur-md space-y-6">
      <div className="flex items-center space-x-2 pb-3 border-b border-slate-800">
        <Sliders className="w-5 h-5 text-brand-400" />
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
          PDF Export Controls
        </h3>
      </div>

      <div className="space-y-3">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
          <span>Quality & Compression</span>
          <span className="text-[11px] font-normal font-mono text-brand-400">
            Est: {formatBytes(estimatedSize)}
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPdfOptions({ ...pdfOptions, qualityMode: 'original' })}
            className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${pdfOptions.qualityMode === 'original'
              ? 'bg-brand-500/10 border-brand-500/50 text-brand-300 ring-1 ring-brand-500/30'
              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
          >
            <div className="font-semibold text-slate-200">Original (Lossless)</div>
            <div className="text-[10px] text-slate-400">Direct bytes embed</div>
          </button>

          <button
            type="button"
            onClick={() => setPdfOptions({ ...pdfOptions, qualityMode: 'custom' })}
            className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${pdfOptions.qualityMode === 'custom'
              ? 'bg-brand-500/10 border-brand-500/50 text-brand-300 ring-1 ring-brand-500/30'
              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
          >
            <div className="font-semibold text-slate-200">Custom Mode</div>
            <div className="text-[10px] text-slate-400">DPI & JPEG Slider</div>
          </button>
        </div>

        {pdfOptions.qualityMode === 'custom' && (
          <div className="space-y-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Quality:</span>
                <span className="font-mono font-bold text-brand-400">{pdfOptions.quality}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={pdfOptions.quality}
                onChange={(e) => setPdfOptions({ ...pdfOptions, quality: parseInt(e.target.value, 10) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Max Resolution / DPI:</span>
                <span className="font-mono text-slate-300">
                  {pdfOptions.dpi === 'original' ? 'Original' : `${pdfOptions.dpi} DPI`}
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
                    onClick={() => setPdfOptions({ ...pdfOptions, dpi: item.value })}
                    className={`py-1 text-[11px] rounded font-medium transition-colors ${pdfOptions.dpi === item.value
                      ? 'bg-brand-500/20 text-brand-300 border border-brand-500/40'
                      : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Page Layout & Geometry
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Page Size:</span>
            <select
              value={pdfOptions.pageSize}
              onChange={(e) => setPdfOptions({ ...pdfOptions, pageSize: e.target.value })}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="uniform-width">Uniform Width (Mobile Friendly)</option>
              <option value="fit">Fit to Image (Original Pixels)</option>
              <option value="a4">A4 (210 × 297 mm)</option>
              <option value="letter">US Letter (8.5 × 11 in)</option>
              <option value="legal">Legal (8.5 × 14 in)</option>
            </select>
          </div>

          {pdfOptions.pageSize !== 'fit' && pdfOptions.pageSize !== 'uniform-width' && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Orientation:</span>
              <select
                value={pdfOptions.orientation}
                onChange={(e) => setPdfOptions({ ...pdfOptions, orientation: e.target.value })}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              >
                <option value="auto">Auto (Match each image)</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Margins:</span>
            <select
              value={pdfOptions.margin}
              onChange={(e) => setPdfOptions({ ...pdfOptions, margin: e.target.value })}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="none">None (0px)</option>
              <option value="small">Small (0.25 in)</option>
              <option value="medium">Medium (0.5 in)</option>
              <option value="large">Large (0.75 in)</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Background Fill:</span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setPdfOptions({ ...pdfOptions, background: 'white' })}
                className={`px-2.5 py-1 rounded text-xs border ${pdfOptions.background === 'white'
                  ? 'bg-white text-slate-950 font-bold border-white'
                  : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
              >
                White
              </button>
              <button
                type="button"
                onClick={() => setPdfOptions({ ...pdfOptions, background: 'black' })}
                className={`px-2.5 py-1 rounded text-xs border ${pdfOptions.background === 'black'
                  ? 'bg-slate-950 text-white font-bold border-brand-500'
                  : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
              >
                Black
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Output & Metadata
        </label>

        <div className="space-y-2">
          <div>
            <span className="text-[11px] text-slate-400 block mb-1">Filename:</span>
            <input
              type="text"
              value={pdfOptions.filename}
              onChange={(e) => setPdfOptions({ ...pdfOptions, filename: e.target.value })}
              placeholder="document-YYYYMMDD.pdf"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Title (optional):</span>
              <input
                type="text"
                value={pdfOptions.title}
                onChange={(e) => setPdfOptions({ ...pdfOptions, title: e.target.value })}
                placeholder="My Document"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block mb-1">Author (optional):</span>
              <input
                type="text"
                value={pdfOptions.author}
                onChange={(e) => setPdfOptions({ ...pdfOptions, author: e.target.value })}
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
            <span>Encrypt & Password Protect PDF</span>
          </label>
          <input
            type="checkbox"
            checked={pdfOptions.encrypted}
            onChange={(e) => setPdfOptions({ ...pdfOptions, encrypted: e.target.checked })}
            className="w-4 h-4 rounded border-slate-700 text-brand-600 focus:ring-brand-500 bg-slate-950 cursor-pointer"
          />
        </div>

        {pdfOptions.encrypted && (
          <div className="space-y-3 p-3 rounded-xl bg-slate-950/80 border border-brand-500/30">
            <div className="space-y-1">
              <span className="text-[11px] text-slate-400">Set PDF Password:</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={pdfOptions.password}
                  onChange={(e) => setPdfOptions({ ...pdfOptions, password: e.target.value })}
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

              {pdfOptions.password && (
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
                value={pdfOptions.confirmPassword}
                onChange={(e) => setPdfOptions({ ...pdfOptions, confirmPassword: e.target.value })}
                placeholder="Re-type password"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
              />
              {pdfOptions.password && pdfOptions.confirmPassword && !passwordsMatch && (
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
                      checked={pdfOptions.allowPrinting}
                      onChange={(e) => setPdfOptions({ ...pdfOptions, allowPrinting: e.target.checked })}
                      className="rounded border-slate-700 text-brand-600 bg-slate-900"
                    />
                    <span>Allow Printing</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdfOptions.allowCopying}
                      onChange={(e) => setPdfOptions({ ...pdfOptions, allowCopying: e.target.checked })}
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
            checked={pdfOptions.autoCleanupAfterDownload}
            onChange={(e) => setPdfOptions({ ...pdfOptions, autoCleanupAfterDownload: e.target.checked })}
            className="w-4 h-4 rounded border-slate-700 text-brand-600 focus:ring-brand-500 bg-slate-950 cursor-pointer"
          />
          <span>Auto-clear session files after PDF download completes</span>
        </label>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={onGeneratePdf}
          disabled={images.length === 0 || !isPasswordValid || isGenerating}
          className="w-full py-3.5 px-4 rounded-xl text-sm font-bold bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white shadow-xl shadow-brand-500/20 flex items-center justify-center space-x-2 transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
        >
          <Download className="w-5 h-5" />
          <span>
            {isGenerating
              ? 'Generating PDF...'
              : `Generate & Download PDF (${images.length} pages)`}
          </span>
        </button>

        {!isPasswordValid && pdfOptions.encrypted && (
          <p className="text-[11px] text-amber-400 text-center mt-2">
            Please enter matching passwords to enable export
          </p>
        )}
      </div>
    </div>
  );
}
