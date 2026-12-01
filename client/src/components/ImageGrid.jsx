import React from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy
} from '@dnd-kit/sortable';
import {
  ArrowUpDown,
  RotateCw,
  Trash2,
  CheckSquare,
  Square,
  Layers,
  Image as ImageIcon
} from 'lucide-react';
import SortableImageCard from './SortableImageCard';

export default function ImageGrid({
  images,
  selectedIds,
  setSelectedIds,
  onReorder,
  onMoveToPosition,
  onQuickRotate,
  onDeleteImage,
  onBulkRotate,
  onBulkDelete,
  onSortChange,
  sortOption,
  onOpenLightbox
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5
      }
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = images.findIndex((img) => img.id === active.id);
      const newIndex = images.findIndex((img) => img.id === over.id);

      const reordered = [...images];
      const [movedItem] = reordered.splice(oldIndex, 1);
      reordered.splice(newIndex, 0, movedItem);

      onReorder(reordered);
    }
  };

  const handleToggleSelect = (id, checked) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    }
  };

  const handleSelectAll = () => {
    if (selectedIds.length === images.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(images.map((img) => img.id));
    }
  };

  const hashCounts = {};
  images.forEach((img) => {
    if (img.hash) {
      hashCounts[img.hash] = (hashCounts[img.hash] || 0) + 1;
    }
  });

  if (images.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-12 text-center flex flex-col items-center justify-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-slate-800/80 flex items-center justify-center text-slate-500">
          <ImageIcon className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-300">No images uploaded yet</p>
          <p className="text-xs text-slate-500 max-w-sm">
            Drag and drop images above or use the folder picker to start organizing your PDF pages.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleSelectAll}
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
          >
            {selectedIds.length === images.length ? (
              <CheckSquare className="w-3.5 h-3.5 text-brand-400" />
            ) : (
              <Square className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>
              {selectedIds.length === images.length ? 'Deselect All' : 'Select All'}
            </span>
          </button>

          {selectedIds.length > 0 && (
            <div className="flex items-center space-x-1.5 pl-2 border-l border-slate-800">
              <span className="text-slate-400 font-medium">
                {selectedIds.length} selected:
              </span>

              <button
                type="button"
                onClick={onBulkRotate}
                className="flex items-center space-x-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                title="Rotate selected 90°"
              >
                <RotateCw className="w-3 h-3 text-brand-400" />
                <span>Rotate</span>
              </button>

              <button
                type="button"
                onClick={onBulkDelete}
                className="flex items-center space-x-1 px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30"
                title="Delete selected images"
              >
                <Trash2 className="w-3 h-3 text-rose-400" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2 ml-auto">
          <span className="text-slate-400 flex items-center space-x-1">
            <ArrowUpDown className="w-3 h-3" />
            <span>Sort:</span>
          </span>

          <select
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-brand-500 cursor-pointer"
          >
            <option value="upload-asc">Upload Order (First Come, First Served)</option>
            <option value="upload-desc">Upload Order (Last Uploaded First)</option>
            <option value="custom">Custom / Serial Sequence</option>
            <option value="name-asc">Name (A → Z) Alphanumeric</option>
            <option value="name-desc">Name (Z → A) Alphanumeric</option>
            <option value="date-desc">Date (Newest First)</option>
            <option value="date-asc">Date (Oldest First)</option>
            <option value="size-desc">File Size (Largest First)</option>
            <option value="size-asc">File Size (Smallest First)</option>
          </select>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={images.map((img) => img.id)}
          strategy={rectSortingStrategy}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {images.map((image, index) => (
              <SortableImageCard
                key={image.id}
                image={image}
                index={index}
                totalCount={images.length}
                isSelected={selectedIds.includes(image.id)}
                onToggleSelect={handleToggleSelect}
                onMoveToPosition={onMoveToPosition}
                onQuickRotate={onQuickRotate}
                onDelete={onDeleteImage}
                onOpenLightbox={onOpenLightbox}
                isDuplicate={hashCounts[image.hash] > 1}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
