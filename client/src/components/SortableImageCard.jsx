import React, { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { RotateCw, X, Eye, HardDrive, Cpu, AlertCircle, GripVertical } from 'lucide-react';
import { formatBytes } from '../utils/helpers';

export default function SortableImageCard({
  image,
  index,
  totalCount,
  isSelected,
  onToggleSelect,
  onMoveToPosition,
  onQuickRotate,
  onDelete,
  onOpenLightbox,
  isDuplicate
}) {
  const [posInput, setPosInput] = useState(String(index + 1));

  useEffect(() => {
    setPosInput(String(index + 1));
  }, [index]);

  const commitPosition = () => {
    const parsed = parseInt(posInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && onMoveToPosition && parsed !== index + 1) {
      onMoveToPosition(image.id, parsed);
    } else {
      setPosInput(String(index + 1));
    }
  };

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: image.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.6 : 1
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative rounded-xl border bg-slate-900/90 overflow-hidden shadow-sm transition-all flex flex-col ${
        isSelected
          ? 'border-brand-500 ring-2 ring-brand-500/40 shadow-brand-500/10'
          : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-950/60 border-b border-slate-800/80 text-[11px]">
        <div className="flex items-center space-x-1">
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-0.5 text-slate-500 hover:text-slate-300"
            title="Drag to reorder page"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>
          <span className="font-bold text-xs text-brand-400">P</span>
          <input
            type="number"
            min="1"
            max={totalCount || 9999}
            value={posInput}
            onChange={(e) => setPosInput(e.target.value)}
            onBlur={commitPosition}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            title="Serial page number (type a number and press Enter to move)"
            className="w-10 bg-slate-900 border border-slate-700/80 rounded px-1 py-0.5 text-xs font-bold text-brand-400 font-mono text-center focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center space-x-2">
          {image.storage === 'ssd' ? (
            <span className="flex items-center space-x-0.5 text-[10px] text-amber-400 font-mono bg-amber-500/10 px-1.5 py-0.2 rounded" title="Stored on SSD temp">
              <HardDrive className="w-2.5 h-2.5" />
              <span>SSD</span>
            </span>
          ) : (
            <span className="flex items-center space-x-0.5 text-[10px] text-blue-400 font-mono bg-blue-500/10 px-1.5 py-0.2 rounded" title="Stored in RAM">
              <Cpu className="w-2.5 h-2.5" />
              <span>RAM</span>
            </span>
          )}

          <input
            type="checkbox"
            checked={isSelected}
            onChange={(e) => onToggleSelect(image.id, e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-700 text-brand-600 focus:ring-brand-500 bg-slate-950 cursor-pointer"
          />
        </div>
      </div>

      <div
        onClick={() => onOpenLightbox(image.id)}
        className="relative aspect-video sm:aspect-square bg-slate-950/40 flex items-center justify-center p-2 cursor-pointer overflow-hidden group/thumb"
      >
        <img
          src={image.thumbnail}
          alt={image.filename}
          loading="lazy"
          style={{
            transform: `rotate(${image.rotation || 0}deg)`,
            transition: 'transform 0.2s ease-in-out'
          }}
          className="max-h-full max-w-full object-contain rounded drop-shadow-md select-none group-hover/thumb:scale-105 transition-transform"
        />

        <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center space-x-2">
          <span className="p-2 rounded-full bg-slate-900/90 text-white shadow-lg border border-slate-700">
            <Eye className="w-4 h-4 text-brand-400" />
          </span>
        </div>

        {isDuplicate && (
          <div className="absolute top-2 left-2 flex items-center space-x-1 px-1.5 py-0.5 rounded bg-rose-500/90 text-white text-[10px] font-semibold shadow">
            <AlertCircle className="w-3 h-3" />
            <span>Duplicate</span>
          </div>
        )}

        {image.rotation ? (
          <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-brand-400 text-[10px] font-mono">
            {image.rotation}°
          </div>
        ) : null}
      </div>

      <div className="p-2 bg-slate-950/40 border-t border-slate-800/80 flex items-center justify-between text-xs">
        <div className="min-w-0 pr-1.5">
          <p className="truncate font-medium text-slate-200 text-[11px]" title={image.filename}>
            {image.filename}
          </p>
          <p className="text-[10px] text-slate-400 font-mono">
            {image.width}×{image.height} • {formatBytes(image.size)}
          </p>
        </div>

        <div className="flex items-center space-x-1 flex-shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickRotate(image.id);
            }}
            className="p-1 rounded text-slate-400 hover:text-brand-400 hover:bg-slate-800 transition-colors"
            title="Rotate 90° Clockwise"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(image.id);
            }}
            className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
            title="Remove from queue"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
