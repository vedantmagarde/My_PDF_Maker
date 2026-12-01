import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import Navbar from './components/Navbar';
import TelemetryHUD from './components/TelemetryHUD';
import StorageSelector from './components/StorageSelector';
import UploadZone from './components/UploadZone';
import ImageGrid from './components/ImageGrid';
import LightboxModal from './components/LightboxModal';
import PdfControlsSidebar from './components/PdfControlsSidebar';
import ProgressModal from './components/ProgressModal';

import PdfUploadZone from './components/PdfUploadZone';
import PdfMergeGrid from './components/PdfMergeGrid';
import PdfMergeSidebar from './components/PdfMergeSidebar';

import { naturalSort, sortByDate, sortBySize, sortByUploadOrder } from './utils/helpers';

export default function App() {
  const [sessionId] = useState(() => {
    let id = sessionStorage.getItem('pdf_studio_session_id');
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem('pdf_studio_session_id', id);
    }
    return id;
  });

  const [theme, setTheme] = useState('dark');
  const [studioMode, setStudioMode] = useState('images-to-pdf');

  const [storageMode, setStorageMode] = useState('hybrid');
  const [hybridLimitMb, setHybridLimitMb] = useState(512);

  const [telemetry, setTelemetry] = useState(null);

  const [images, setImages] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [sortOption, setSortOption] = useState('upload-asc');
  const [activeLightboxId, setActiveLightboxId] = useState(null);

  const [pdfs, setPdfs] = useState([]);
  const [selectedPdfIds, setSelectedPdfIds] = useState([]);
  const [pdfSortOption, setPdfSortOption] = useState('upload-asc');

  const sortOptionRef = useRef(sortOption);
  sortOptionRef.current = sortOption;
  const pdfSortOptionRef = useRef(pdfSortOption);
  pdfSortOptionRef.current = pdfSortOption;

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ uploaded: 0, total: 0, percent: 0 });
  const uploadAbortRef = useRef(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState({ isBuilding: false, current: 0, total: 0, percent: 0 });

  const [pdfOptions, setPdfOptions] = useState({
    pageSize: 'uniform-width',
    orientation: 'auto',
    margin: 'none',
    background: 'white',
    qualityMode: 'original',
    quality: 85,
    dpi: 'original',
    filename: `document-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.pdf`,
    title: '',
    author: '',
    encrypted: false,
    password: '',
    confirmPassword: '',
    allowPrinting: true,
    allowCopying: true,
    autoCleanupAfterDownload: true
  });

  const [mergeOptions, setMergeOptions] = useState({
    qualityMode: 'original',
    quality: 80,
    dpi: 'original',
    pageSizeMode: 'uniform-width',
    filename: `merged-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.pdf`,
    title: '',
    author: '',
    encrypted: false,
    password: '',
    confirmPassword: '',
    allowPrinting: true,
    allowCopying: true,
    autoCleanupAfterDownload: true
  });

  useEffect(() => {
    const handleUnload = () => {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(`/api/session/${sessionId}/cleanup`);
      }
    };

    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [sessionId]);

  useEffect(() => {
    let eventSource = null;

    const connectSSE = () => {
      eventSource = new EventSource(`/api/session/${sessionId}/telemetry`);

      eventSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'telemetry') {
            setTelemetry(payload.data);
          } else if (payload.type === 'pdf-progress') {
            setGenerationProgress({
              isBuilding: payload.status === 'building' || payload.status === 'starting' || payload.status === 'compressing' || payload.status === 'merging' || payload.status === 'saving' || payload.status === 'encrypting',
              current: payload.current || payload.currentFile || 0,
              total: payload.total || payload.totalFiles || 0,
              percent: payload.percent || 0,
              filename: payload.filename || payload.message || ''
            });

            if (payload.status === 'completed' && payload.downloadUrl) {
              triggerDownload(payload.downloadUrl, payload.filename);
            } else if (payload.status === 'error') {
              setIsGenerating(false);
              setGenerationProgress({ isBuilding: false, current: 0, total: 0, percent: 0 });
              alert(`PDF Generation / Merge Error: ${payload.error || 'Unknown error'}`);
            }
          }
        } catch (e) {
          console.error('Error parsing SSE event:', e);
        }
      };

      eventSource.onerror = () => {
      };
    };

    connectSSE();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [sessionId]);

  const handleStorageModeChange = async (newMode) => {
    setStorageMode(newMode);
    try {
      await fetch(`/api/session/${sessionId}/storage-mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: newMode, hybridRamLimit: hybridLimitMb * 1024 * 1024 })
      });
    } catch (err) {
      console.error('Failed to update storage mode:', err);
    }
  };

  const handleHybridLimitChange = async (newLimitMb) => {
    setHybridLimitMb(newLimitMb);
    try {
      await fetch(`/api/session/${sessionId}/storage-mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: storageMode, hybridRamLimit: newLimitMb * 1024 * 1024 })
      });
    } catch (err) {
      console.error('Failed to update hybrid limit:', err);
    }
  };

  const handleUploadFiles = async (files) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    uploadAbortRef.current = false;
    const totalFiles = files.length;
    let completedCount = 0;

    setUploadProgress({ uploaded: 0, total: totalFiles, percent: 0 });

    const BATCH_SIZE = 5;
    const chunks = [];
    for (let i = 0; i < files.length; i += BATCH_SIZE) {
      chunks.push(files.slice(i, i + BATCH_SIZE));
    }

    for (const chunk of chunks) {
      if (uploadAbortRef.current) break;

      const formData = new FormData();
      chunk.forEach((file) => formData.append('files', file));

      try {
        const response = await fetch(`/api/session/${sessionId}/upload`, {
          method: 'POST',
          body: formData
        });

        if (response.ok) {
          const result = await response.json();
          if (result.uploaded && result.uploaded.length > 0) {
            const activeSort = sortOptionRef.current;
            setImages((prev) => {
              const updated = [...prev, ...result.uploaded];
              if (activeSort === 'upload-asc' || activeSort === 'custom') {
                return updated;
              }
              const sorted = applySort(updated, activeSort);
              queueMicrotask(() => syncReorder(sorted));
              return sorted;
            });
          }
        }
      } catch (err) {
        console.error('Batch upload error:', err);
      }

      completedCount += chunk.length;
      setUploadProgress({
        uploaded: Math.min(completedCount, totalFiles),
        total: totalFiles,
        percent: Math.round((Math.min(completedCount, totalFiles) / totalFiles) * 100)
      });
    }

    setIsUploading(false);
  };

  const handleCancelUpload = () => {
    uploadAbortRef.current = true;
    setIsUploading(false);
  };

  const applySort = (list, option) => {
    switch (option) {
      case 'upload-asc':
        return sortByUploadOrder(list, 'asc');
      case 'upload-desc':
        return sortByUploadOrder(list, 'desc');
      case 'name-asc':
        return naturalSort(list, 'asc');
      case 'name-desc':
        return naturalSort(list, 'desc');
      case 'date-desc':
        return sortByDate(list, 'desc');
      case 'date-asc':
        return sortByDate(list, 'asc');
      case 'size-desc':
        return sortBySize(list, 'desc');
      case 'size-asc':
        return sortBySize(list, 'asc');
      case 'custom':
      default:
        return list;
    }
  };

  const handleSortChange = (newSort) => {
    setSortOption(newSort);
    const sorted = applySort(images, newSort);
    setImages(sorted);
    syncReorder(sorted);
  };

  const handleReorder = (newImages) => {
    setSortOption('custom');
    setImages(newImages);
    syncReorder(newImages);
  };

  const handleMoveImageToPosition = (imageId, targetPosition) => {
    const oldIndex = images.findIndex((img) => img.id === imageId);
    if (oldIndex === -1) return;
    const clampedPos = Math.max(1, Math.min(images.length, targetPosition));
    const newIndex = clampedPos - 1;
    if (oldIndex === newIndex) return;

    const reordered = [...images];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);
    setSortOption('custom');
    setImages(reordered);
    syncReorder(reordered);
  };

  const syncReorder = async (list) => {
    try {
      await fetch(`/api/session/${sessionId}/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: list.map((img) => img.id) })
      });
    } catch (err) {
      console.error('Failed to sync reorder:', err);
    }
  };

  const handleQuickRotate = async (imageId) => {
    const img = images.find((i) => i.id === imageId);
    if (!img) return;
    const newRot = ((img.rotation || 0) + 90) % 360;

    setImages((prev) =>
      prev.map((item) => (item.id === imageId ? { ...item, rotation: newRot } : item))
    );

    try {
      await fetch(`/api/session/${sessionId}/image/${imageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotation: newRot })
      });
    } catch (err) {
      console.error('Failed to rotate image:', err);
    }
  };

  const handleDeleteImage = async (imageId) => {
    setImages((prev) => prev.filter((i) => i.id !== imageId));
    setSelectedIds((prev) => prev.filter((id) => id !== imageId));

    try {
      await fetch(`/api/session/${sessionId}/image/${imageId}`, {
        method: 'DELETE'
      });
    } catch (err) {
      console.error('Failed to delete image:', err);
    }
  };

  const handleUpdateImage = async (imageId, updates) => {
    setImages((prev) =>
      prev.map((item) => (item.id === imageId ? { ...item, ...updates } : item))
    );

    try {
      await fetch(`/api/session/${sessionId}/image/${imageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
    } catch (err) {
      console.error('Failed to update image:', err);
    }
  };

  const handleBulkRotate = async () => {
    if (selectedIds.length === 0) return;

    setImages((prev) =>
      prev.map((img) => {
        if (selectedIds.includes(img.id)) {
          return { ...img, rotation: ((img.rotation || 0) + 90) % 360 };
        }
        return img;
      })
    );

    for (const id of selectedIds) {
      const img = images.find((i) => i.id === id);
      const newRot = (((img?.rotation || 0) + 90) % 360);
      fetch(`/api/session/${sessionId}/image/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotation: newRot })
      }).catch(console.error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const toDelete = [...selectedIds];

    setImages((prev) => prev.filter((img) => !toDelete.includes(img.id)));
    setSelectedIds([]);

    for (const id of toDelete) {
      fetch(`/api/session/${sessionId}/image/${id}`, {
        method: 'DELETE'
      }).catch(console.error);
    }
  };

  const handleUploadPdfs = async (files) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    uploadAbortRef.current = false;
    const totalFiles = files.length;
    let completedCount = 0;

    setUploadProgress({ uploaded: 0, total: totalFiles, percent: 0 });

    const BATCH_SIZE = 5;
    const chunks = [];
    for (let i = 0; i < files.length; i += BATCH_SIZE) {
      chunks.push(files.slice(i, i + BATCH_SIZE));
    }

    for (const chunk of chunks) {
      if (uploadAbortRef.current) break;

      const formData = new FormData();
      chunk.forEach((file) => formData.append('files', file));

      try {
        const response = await fetch(`/api/session/${sessionId}/upload-pdfs`, {
          method: 'POST',
          body: formData
        });

        if (response.ok) {
          const result = await response.json();
          if (result.uploaded && result.uploaded.length > 0) {
            const activeSort = pdfSortOptionRef.current;
            setPdfs((prev) => {
              const updated = [...prev, ...result.uploaded];
              if (activeSort === 'upload-asc' || activeSort === 'custom') {
                return updated;
              }
              const sorted = applyPdfSort(updated, activeSort);
              queueMicrotask(() => syncPdfReorder(sorted));
              return sorted;
            });
          }
        }
      } catch (err) {
        console.error('Batch PDF upload error:', err);
      }

      completedCount += chunk.length;
      setUploadProgress({
        uploaded: Math.min(completedCount, totalFiles),
        total: totalFiles,
        percent: Math.round((Math.min(completedCount, totalFiles) / totalFiles) * 100)
      });
    }

    setIsUploading(false);
  };

  const applyPdfSort = (list, option) => {
    switch (option) {
      case 'upload-asc':
        return sortByUploadOrder(list, 'asc');
      case 'upload-desc':
        return sortByUploadOrder(list, 'desc');
      case 'name-asc':
        return naturalSort(list, 'asc');
      case 'name-desc':
        return naturalSort(list, 'desc');
      case 'pages-desc':
        return [...list].sort((a, b) => (b.pageCount || 1) - (a.pageCount || 1));
      case 'pages-asc':
        return [...list].sort((a, b) => (a.pageCount || 1) - (b.pageCount || 1));
      case 'size-desc':
        return sortBySize(list, 'desc');
      case 'size-asc':
        return sortBySize(list, 'asc');
      case 'custom':
      default:
        return list;
    }
  };

  const handlePdfSortChange = (newSort) => {
    setPdfSortOption(newSort);
    const sorted = applyPdfSort(pdfs, newSort);
    setPdfs(sorted);
    syncPdfReorder(sorted);
  };

  const handlePdfReorder = (newPdfs) => {
    setPdfSortOption('custom');
    setPdfs(newPdfs);
    syncPdfReorder(newPdfs);
  };

  const handleMovePdfToPosition = (pdfId, targetPosition) => {
    const oldIndex = pdfs.findIndex((p) => p.id === pdfId);
    if (oldIndex === -1) return;
    const clampedPos = Math.max(1, Math.min(pdfs.length, targetPosition));
    const newIndex = clampedPos - 1;
    if (oldIndex === newIndex) return;

    const reordered = [...pdfs];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);
    setPdfSortOption('custom');
    setPdfs(reordered);
    syncPdfReorder(reordered);
  };

  const syncPdfReorder = async (list) => {
    try {
      await fetch(`/api/session/${sessionId}/reorder-pdfs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: list.map((p) => p.id) })
      });
    } catch (err) {
      console.error('Failed to sync PDF reorder:', err);
    }
  };

  const handleQuickRotatePdf = async (pdfId) => {
    const p = pdfs.find((item) => item.id === pdfId);
    if (!p) return;
    const newRot = ((p.rotation || 0) + 90) % 360;

    setPdfs((prev) =>
      prev.map((item) => (item.id === pdfId ? { ...item, rotation: newRot } : item))
    );

    try {
      await fetch(`/api/session/${sessionId}/pdf/${pdfId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotation: newRot })
      });
    } catch (err) {
      console.error('Failed to rotate PDF:', err);
    }
  };

  const handleUpdatePdfPageRange = async (pdfId, range) => {
    setPdfs((prev) =>
      prev.map((item) => (item.id === pdfId ? { ...item, pageRange: range } : item))
    );

    try {
      await fetch(`/api/session/${sessionId}/pdf/${pdfId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageRange: range })
      });
    } catch (err) {
      console.error('Failed to update PDF page range:', err);
    }
  };

  const handleDeletePdf = async (pdfId) => {
    setPdfs((prev) => prev.filter((p) => p.id !== pdfId));
    setSelectedPdfIds((prev) => prev.filter((id) => id !== pdfId));

    try {
      await fetch(`/api/session/${sessionId}/pdf/${pdfId}`, {
        method: 'DELETE'
      });
    } catch (err) {
      console.error('Failed to delete PDF:', err);
    }
  };

  const handleBulkRotatePdfs = async () => {
    if (selectedPdfIds.length === 0) return;

    setPdfs((prev) =>
      prev.map((p) => {
        if (selectedPdfIds.includes(p.id)) {
          return { ...p, rotation: ((p.rotation || 0) + 90) % 360 };
        }
        return p;
      })
    );

    for (const id of selectedPdfIds) {
      const p = pdfs.find((item) => item.id === id);
      const newRot = (((p?.rotation || 0) + 90) % 360);
      fetch(`/api/session/${sessionId}/pdf/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotation: newRot })
      }).catch(console.error);
    }
  };

  const handleBulkDeletePdfs = async () => {
    if (selectedPdfIds.length === 0) return;
    const toDelete = [...selectedPdfIds];

    setPdfs((prev) => prev.filter((p) => !toDelete.includes(p.id)));
    setSelectedPdfIds([]);

    for (const id of toDelete) {
      fetch(`/api/session/${sessionId}/pdf/${id}`, {
        method: 'DELETE'
      }).catch(console.error);
    }
  };

  const triggerDownload = (downloadUrl, filename) => {
    setIsGenerating(false);
    setGenerationProgress({ isBuilding: false, current: 0, total: 0, percent: 0 });

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename || (studioMode === 'images-to-pdf' ? pdfOptions.filename : mergeOptions.filename) || 'document.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    try {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 }
      });
    } catch (e) {
    }

    if (studioMode === 'images-to-pdf' && pdfOptions.autoCleanupAfterDownload) {
      setImages([]);
      setSelectedIds([]);
    } else if (studioMode === 'merge-pdfs' && mergeOptions.autoCleanupAfterDownload) {
      setPdfs([]);
      setSelectedPdfIds([]);
    }
  };

  const handleGeneratePdf = async () => {
    if (images.length === 0) return;

    setIsGenerating(true);
    setGenerationProgress({ isBuilding: true, current: 0, total: images.length, percent: 0 });

    try {
      const response = await fetch(`/api/session/${sessionId}/start-generate-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pdfOptions)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: Failed to start PDF generation`);
      }
    } catch (err) {
      console.error('PDF generation error:', err);
      setIsGenerating(false);
      setGenerationProgress({ isBuilding: false, current: 0, total: 0, percent: 0 });
      alert(`PDF Generation Error: ${err.message}`);
    }
  };

  const handleMergePdf = async () => {
    if (pdfs.length === 0) return;

    setIsGenerating(true);
    setGenerationProgress({ isBuilding: true, current: 0, total: pdfs.length, percent: 0 });

    try {
      const response = await fetch(`/api/session/${sessionId}/start-merge-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mergeOptions)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: Failed to start PDF merge`);
      }
    } catch (err) {
      console.error('PDF merge error:', err);
      setIsGenerating(false);
      setGenerationProgress({ isBuilding: false, current: 0, total: 0, percent: 0 });
      alert(`PDF Merge Error: ${err.message}`);
    }
  };

  const handleCancelPdf = async () => {
    try {
      await fetch(`/api/session/${sessionId}/cancel-pdf`, { method: 'POST' });
    } catch (e) {
      console.error(e);
    }
    setIsGenerating(false);
    setGenerationProgress({ isBuilding: false, current: 0, total: 0, percent: 0 });
  };

  const handleWipeSession = async () => {
    if (!window.confirm('Are you sure you want to wipe all session files? This flushes RAM buffers and deletes SSD temporary files immediately.')) {
      return;
    }

    setImages([]);
    setSelectedIds([]);
    setPdfs([]);
    setSelectedPdfIds([]);
    setActiveLightboxId(null);

    try {
      await fetch(`/api/session/${sessionId}/wipe`, {
        method: 'POST'
      });
    } catch (err) {
      console.error('Failed to wipe session:', err);
    }
  };

  const isLowRam = telemetry?.system?.isLowRamWarning || false;
  const currentItemCount = studioMode === 'images-to-pdf' ? images.length : pdfs.length;

  return (
    <div className={`min-h-screen ${theme === 'dark' ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <Navbar
        theme={theme}
        setTheme={setTheme}
        onWipeSession={handleWipeSession}
        itemCount={currentItemCount}
        isLowRam={isLowRam}
        studioMode={studioMode}
        setStudioMode={setStudioMode}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <TelemetryHUD
          telemetry={telemetry}
          activeMode={storageMode}
          onWipeSession={handleWipeSession}
        />

        <StorageSelector
          mode={storageMode}
          setMode={handleStorageModeChange}
          hybridLimitMb={hybridLimitMb}
          setHybridLimitMb={handleHybridLimitChange}
          isLowRam={isLowRam}
        />

        {studioMode === 'images-to-pdf' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <UploadZone
                onUploadFiles={handleUploadFiles}
                isUploading={isUploading}
                uploadProgress={uploadProgress}
                onCancelUpload={handleCancelUpload}
              />

              <ImageGrid
                images={images}
                selectedIds={selectedIds}
                setSelectedIds={setSelectedIds}
                onReorder={handleReorder}
                onMoveToPosition={handleMoveImageToPosition}
                onQuickRotate={handleQuickRotate}
                onDeleteImage={handleDeleteImage}
                onBulkRotate={handleBulkRotate}
                onBulkDelete={handleBulkDelete}
                onSortChange={handleSortChange}
                sortOption={sortOption}
                onOpenLightbox={(id) => setActiveLightboxId(id)}
              />
            </div>

            <div className="lg:col-span-1 lg:sticky lg:top-20">
              <PdfControlsSidebar
                images={images}
                pdfOptions={pdfOptions}
                setPdfOptions={setPdfOptions}
                onGeneratePdf={handleGeneratePdf}
                isGenerating={isGenerating}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              <PdfUploadZone
                onUploadFiles={handleUploadPdfs}
                isUploading={isUploading}
                uploadProgress={uploadProgress}
                onCancelUpload={handleCancelUpload}
              />

              <PdfMergeGrid
                pdfs={pdfs}
                selectedIds={selectedPdfIds}
                setSelectedIds={setSelectedPdfIds}
                onReorder={handlePdfReorder}
                onMoveToPosition={handleMovePdfToPosition}
                onQuickRotate={handleQuickRotatePdf}
                onUpdatePageRange={handleUpdatePdfPageRange}
                onDeletePdf={handleDeletePdf}
                onBulkRotate={handleBulkRotatePdfs}
                onBulkDelete={handleBulkDeletePdfs}
                onSortChange={handlePdfSortChange}
                sortOption={pdfSortOption}
              />
            </div>

            <div className="lg:col-span-1 lg:sticky lg:top-20">
              <PdfMergeSidebar
                pdfs={pdfs}
                mergeOptions={mergeOptions}
                setMergeOptions={setMergeOptions}
                onMergePdf={handleMergePdf}
                isGenerating={isGenerating}
              />
            </div>
          </div>
        )}
      </main>

      {activeLightboxId && (
        <LightboxModal
          sessionId={sessionId}
          images={images}
          currentImageId={activeLightboxId}
          onClose={() => setActiveLightboxId(null)}
          onUpdateImage={handleUpdateImage}
          onDeleteImage={handleDeleteImage}
          onNavigate={(id) => setActiveLightboxId(id)}
        />
      )}

      <ProgressModal
        progress={generationProgress}
        onCancel={handleCancelPdf}
      />
    </div>
  );
}
