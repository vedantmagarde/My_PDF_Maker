import React, { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { RotateCw, X, HardDrive, Cpu, GripVertical, FileText, Layers, Hash } from 'lucide-react';
import { formatBytes } from '../utils/helpers';

export default function SortablePdfCard({
  pdf,
  index,
  totalCount,
  isSelected,
  onToggleSelect,
  onMoveToPosition,
  onQuickRotate,
  onUpdatePageRange,
  onDelete
}) {
  const [posInput, setPosInput] = useState(String(index + 1));

  useEffect(() => {
    setPosInput(String(index + 1));
  }, [index]);

  const commitPosition = () => {
    const parsed = parseInt(posInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && onMoveToPosition && parsed !== index + 1) {
      onMoveToPosition(pdf.id, parsed);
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
  } = useSortable({ id: pdf.id });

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
      className={`group relative rounded-xl border bg-slate-900/90 overflow-hidden shadow-sm transition-all flex flex-col ${isSelected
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
            title="Drag to reorder PDF merge sequence"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>
          <span className="font-bold text-xs text-brand-400">#</span>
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
            title="Serial position (type a number and press Enter to reorder)"
            className="w-10 bg-slate-900 border border-slate-700/80 rounded px-1 py-0.5 text-xs font-bold text-brand-400 font-mono text-center focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center space-x-2">
          {pdf.storage === 'ssd' ? (
            <span className="flex items-center space-x-0.5 text-[10px] text-amber-400 font-mono bg-amber-500/10 px-1.5 py-0.2 rounded" title="Stored in SSD temp">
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
            onChange={(e) => onToggleSelect(pdf.id, e.target.checked)}
            className="w-3.5 h-3.5 rounded border-slate-700 text-brand-600 focus:ring-brand-500 bg-slate-950 cursor-pointer"
          />
        </div>
      </div>

      <div className="p-3.5 bg-slate-950/40 flex items-center space-x-3">
        <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center flex-shrink-0">
          <FileText className="w-5 h-5 text-rose-400" />
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate font-medium text-slate-200 text-xs" title={pdf.filename}>
            {pdf.filename}
          </p>
          <div className="flex items-center space-x-2 text-[10px] text-slate-400 font-mono">
            <span>{formatBytes(pdf.size)}</span>
            <span>•</span>
            <span className="text-brand-400 font-semibold">{pdf.pageCount} {pdf.pageCount === 1 ? 'page' : 'pages'}</span>
          </div>
        </div>
      </div>

      <div className="px-3 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center justify-between text-xs gap-2">
        <div className="flex items-center space-x-1.5 min-w-0">
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Pages:</span>
          <input
            type="text"
            value={pdf.pageRange || 'all'}
            onChange={(e) => onUpdatePageRange(pdf.id, e.target.value)}
            placeholder="all or 1-3, 5"
            title="Specify page range: 'all', or comma-separated ranges e.g. '1-3, 5, 8-10'"
            className="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-slate-200 font-mono focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="flex items-center space-x-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => onQuickRotate(pdf.id)}
            className={`p-1 rounded transition-colors flex items-center space-x-0.5 text-[10px] font-mono ${pdf.rotation
              ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30'
              : 'text-slate-400 hover:text-brand-400 hover:bg-slate-800'
              }`}
            title="Rotate all pages 90° clockwise"
          >
            <RotateCw className="w-3 h-3" />
            {pdf.rotation ? <span>{pdf.rotation}°</span> : null}
          </button>

          <button
            type="button"
            onClick={() => onDelete(pdf.id)}
            className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
            title="Remove PDF from queue"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
