import React, { useRef, useState } from 'react';
import { UploadCloud, FolderUp, Plus, Loader2, XCircle, FileText } from 'lucide-react';

export default function PdfUploadZone({ onUploadFiles, isUploading, uploadProgress, onCancelUpload }) {
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const pdfs = Array.from(e.dataTransfer.files).filter(f => f.name.toLowerCase().endsWith('.pdf'));
      if (pdfs.length > 0) {
        onUploadFiles(pdfs);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 transition-all text-center backdrop-blur-sm ${
        isDragOver
          ? 'border-brand-500 bg-brand-500/10 scale-[1.005]'
          : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory="true"
        directory="true"
        onChange={handleFileChange}
        className="hidden"
      />

      {isUploading ? (
        <div className="py-4 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-10 h-10 text-brand-400 animate-spin" />
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-slate-200">
              Uploading & Inspecting PDF Files...
            </h4>
            <p className="text-xs text-slate-400">
              {uploadProgress.uploaded} of {uploadProgress.total} PDFs ({uploadProgress.percent}%)
            </p>
          </div>

          <div className="w-full max-w-md h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-500 transition-all duration-300"
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </div>

          {onCancelUpload && (
            <button
              onClick={onCancelUpload}
              className="mt-2 text-xs text-rose-400 hover:text-rose-300 flex items-center space-x-1"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Cancel Upload</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-900 border border-slate-700 flex items-center justify-center shadow-inner">
            <FileText className="w-7 h-7 text-brand-400" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-100">
              Drag & Drop PDF Documents or Folder Here
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Select unlimited PDF documents to merge into a single optimized file. Reorder pages and configure custom page ranges.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white shadow-lg shadow-brand-600/20 flex items-center space-x-2 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Select PDF Files</span>
            </button>

            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center space-x-2 transition-all active:scale-95"
            >
              <FolderUp className="w-4 h-4 text-brand-400" />
              <span>Upload Folder</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
