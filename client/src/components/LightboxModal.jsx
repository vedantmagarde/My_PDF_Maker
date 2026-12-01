import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Crop,
  Check,
  Trash2,
  Download
} from 'lucide-react';
import { formatBytes } from '../utils/helpers';

export default function LightboxModal({
  sessionId,
  images,
  currentImageId,
  onClose,
  onUpdateImage,
  onDeleteImage,
  onNavigate
}) {
  const currentIndex = images.findIndex((img) => img.id === currentImageId);
  const currentImage = images[currentIndex];

  const [zoomLevel, setZoomLevel] = useState(1);
  const [isCropping, setIsCropping] = useState(false);
  const [cropBox, setCropBox] = useState({ x: 10, y: 10, width: 80, height: 80 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const containerRef = useRef(null);

  useEffect(() => {
    setZoomLevel(1);
    setIsCropping(false);
    if (currentImage?.crop) {
      setCropBox(currentImage.crop);
    } else {
      setCropBox({ x: 10, y: 10, width: 80, height: 80 });
    }
  }, [currentImageId]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, images]);

  if (!currentImage) return null;

  const handlePrev = () => {
    if (currentIndex > 0) {
      onNavigate(images[currentIndex - 1].id);
    } else {
      onNavigate(images[images.length - 1].id);
    }
  };

  const handleNext = () => {
    if (currentIndex < images.length - 1) {
      onNavigate(images[currentIndex + 1].id);
    } else {
      onNavigate(images[0].id);
    }
  };

  const handleRotate = (delta) => {
    const currentRot = currentImage.rotation || 0;
    const newRot = (currentRot + delta + 360) % 360;
    onUpdateImage(currentImage.id, { rotation: newRot });
  };

  const handleApplyCrop = () => {
    onUpdateImage(currentImage.id, {
      crop: { ...cropBox, isPercent: true }
    });
    setIsCropping(false);
  };

  const handleResetCrop = () => {
    onUpdateImage(currentImage.id, { crop: null });
    setCropBox({ x: 10, y: 10, width: 80, height: 80 });
    setIsCropping(false);
  };

  const fullImageUrl = `/api/session/${sessionId}/image/${currentImage.id}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md">
      <div className="absolute top-0 left-0 right-0 h-16 px-6 flex items-center justify-between z-10 bg-gradient-to-b from-slate-950/90 to-transparent">
        <div className="flex items-center space-x-3">
          <span className="px-2.5 py-1 rounded-md bg-brand-500/20 text-brand-400 font-bold text-xs">
            Page {currentIndex + 1} of {images.length}
          </span>
          <div className="hidden sm:block">
            <h4 className="text-sm font-semibold text-white truncate max-w-xs md:max-w-md">
              {currentImage.filename}
            </h4>
            <p className="text-xs text-slate-400 font-mono">
              {currentImage.width}×{currentImage.height} • {formatBytes(currentImage.size)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 bg-slate-900/90 border border-slate-800 rounded-lg p-1">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.25))}
              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-300 font-mono w-10 text-center">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(3, z + 0.25))}
              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center space-x-1 bg-slate-900/90 border border-slate-800 rounded-lg p-1">
            <button
              onClick={() => handleRotate(-90)}
              className="p-1.5 text-slate-400 hover:text-brand-400 rounded hover:bg-slate-800"
              title="Rotate 90° CCW"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleRotate(90)}
              className="p-1.5 text-slate-400 hover:text-brand-400 rounded hover:bg-slate-800"
              title="Rotate 90° CW"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setIsCropping(!isCropping)}
            className={`p-2 rounded-lg border text-xs font-medium flex items-center space-x-1.5 transition-colors ${
              isCropping
                ? 'bg-brand-500/20 border-brand-500/50 text-brand-300'
                : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
            title="Non-destructive Interactive Crop Tool"
          >
            <Crop className="w-4 h-4" />
            <span className="hidden sm:inline">Crop</span>
          </button>

          <button
            onClick={() => {
              onDeleteImage(currentImage.id);
              if (images.length <= 1) {
                onClose();
              } else {
                handleNext();
              }
            }}
            className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:text-rose-300 transition-colors"
            title="Delete this image"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Close Lightbox (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full h-full flex items-center justify-center p-16 select-none overflow-hidden"
      >
        <div
          className="relative max-w-full max-h-full transition-transform duration-200"
          style={{
            transform: `scale(${zoomLevel})`
          }}
        >
          <img
            src={fullImageUrl}
            alt={currentImage.filename}
            style={{
              transform: `rotate(${currentImage.rotation || 0}deg)`,
              maxHeight: '75vh',
              maxWidth: '85vw'
            }}
            className="object-contain rounded-lg shadow-2xl transition-transform duration-200"
          />

          {isCropping && (
            <div className="absolute inset-0 pointer-events-auto">
              <div
                className="absolute border-2 border-brand-400 bg-brand-500/20 shadow-2xl cursor-move flex items-center justify-center"
                style={{
                  left: `${cropBox.x}%`,
                  top: `${cropBox.y}%`,
                  width: `${cropBox.width}%`,
                  height: `${cropBox.height}%`
                }}
              >
                <div className="text-[11px] font-mono font-bold bg-slate-950/80 px-2 py-0.5 rounded text-brand-300 shadow">
                  Crop Area: {Math.round(cropBox.width)}% × {Math.round(cropBox.height)}%
                </div>

                <span className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-brand-400 rounded-full border border-white" />
                <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-brand-400 rounded-full border border-white" />
                <span className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-brand-400 rounded-full border border-white" />
                <span className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-brand-400 rounded-full border border-white" />
              </div>
            </div>
          )}
        </div>
      </div>

      {isCropping && (
        <div className="absolute bottom-20 z-20 flex items-center space-x-3 bg-slate-900/95 border border-brand-500/40 px-4 py-2 rounded-xl shadow-2xl backdrop-blur-md">
          <span className="text-xs text-slate-300 font-medium">Preset Crop:</span>
          <button
            onClick={() => setCropBox({ x: 10, y: 10, width: 80, height: 80 })}
            className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-300"
          >
            Square (80%)
          </button>
          <button
            onClick={() => setCropBox({ x: 5, y: 15, width: 90, height: 70 })}
            className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-slate-300"
          >
            Wide (90x70)
          </button>
          <button
            onClick={handleApplyCrop}
            className="text-xs px-3 py-1 bg-brand-600 hover:bg-brand-500 text-white rounded font-medium flex items-center space-x-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Crop</span>
          </button>
          {currentImage.crop && (
            <button
              onClick={handleResetCrop}
              className="text-xs px-2.5 py-1 bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 rounded"
            >
              Reset Crop
            </button>
          )}
        </div>
      )}

      <button
        onClick={handlePrev}
        className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-all shadow-xl"
        title="Previous Image (Left Arrow)"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      <button
        onClick={handleNext}
        className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-all shadow-xl"
        title="Next Image (Right Arrow)"
      >
        <ChevronRight className="w-6 h-6" />
      </button>
    </div>
  );
}
