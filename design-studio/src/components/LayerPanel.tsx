import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Trash2,
  ArrowUp,
  ArrowDown,
  Layers,
  Type,
  Image as ImageIcon,
  Square,
  Group,
  X,
  GripVertical,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { fixMojibake } from '../lib/stringUtils';
import type { CanvasController } from './CanvasStage';

interface LayerPanelProps {
  controllerRef: React.RefObject<CanvasController | null>;
}

function LayerTypeIcon({ type }: { type: string }) {
  const t = type.toLowerCase();
  if (t.includes('text')) return <Type className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
  if (t === 'image') return <ImageIcon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
  if (t === 'group') return <Group className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
  return <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
}

export const LayerPanel: React.FC<LayerPanelProps> = ({ controllerRef }) => {
  const open = useStudioStore((s) => s.layerPanelOpen);
  const setOpen = useStudioStore((s) => s.setLayerPanelOpen);
  const layers = useStudioStore((s) => s.layers);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);

  if (!open) return null;

  const commitRename = (id: string) => {
    if (editName.trim()) {
      controllerRef.current?.renameLayer(id, editName.trim());
    }
    setEditingId(null);
  };

  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const target = layers.find((l) => l.id === targetId);
    if (target) {
      controllerRef.current?.moveLayerToIndex(dragId, target.zIndex);
    }
    setDragId(null);
  };

  return (
    <div className="fixed bottom-16 sm:bottom-[86px] left-2 right-2 sm:left-auto sm:right-4 lg:right-[300px] z-40 sm:w-72 max-h-[55vh] sm:max-h-[340px] rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">เลเยอร์</span>
          <span className="text-[11px] text-zinc-400 tabular-nums">{layers.length}</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-1.5 space-y-0.5">
        {layers.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-400">ยังไม่มีวัตถุในหน้านี้</div>
        ) : (
          layers.map((layer, idx) => (
            <div
              key={layer.id}
              draggable
              onDragStart={() => setDragId(layer.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(layer.id)}
              onClick={() => controllerRef.current?.selectLayerById(layer.id)}
              className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                layer.selected
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              <GripVertical className="w-3 h-3 opacity-35 shrink-0 cursor-grab" />
              <LayerTypeIcon type={layer.type} />
              {editingId === layer.id ? (
                <input
                  type="text"
                  autoFocus
                  value={editName}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => commitRename(layer.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(layer.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  className="flex-1 min-w-0 px-1.5 py-0.5 text-xs rounded bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 focus:outline-none"
                />
              ) : (
                <span
                  className="flex-1 min-w-0 truncate"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setEditingId(layer.id);
                    setEditName(layer.name);
                  }}
                  title="ดับเบิลคลิกเพื่อเปลี่ยนชื่อ"
                >
                  {fixMojibake(layer.name)}
                </span>
              )}

              <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100">
                <button
                  type="button"
                  title="เลื่อนขึ้น"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    controllerRef.current?.moveLayerToIndex(layer.id, layer.zIndex + 1);
                  }}
                  className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-25"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  title="เลื่อนลง"
                  disabled={idx === layers.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    controllerRef.current?.moveLayerToIndex(layer.id, layer.zIndex - 1);
                  }}
                  className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-25"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  title={layer.visible ? 'ซ่อน' : 'แสดง'}
                  onClick={(e) => {
                    e.stopPropagation();
                    controllerRef.current?.toggleLayerVisibility(layer.id);
                  }}
                  className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                >
                  {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-60" />}
                </button>
                <button
                  type="button"
                  title={layer.locked ? 'ปลดล็อก' : 'ล็อก'}
                  onClick={(e) => {
                    e.stopPropagation();
                    controllerRef.current?.toggleLayerLock(layer.id);
                  }}
                  className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                >
                  {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-60" />}
                </button>
                <button
                  type="button"
                  title="ลบ"
                  onClick={(e) => {
                    e.stopPropagation();
                    controllerRef.current?.deleteLayerById(layer.id);
                  }}
                  className="p-0.5 rounded hover:bg-red-500/20 hover:text-red-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
