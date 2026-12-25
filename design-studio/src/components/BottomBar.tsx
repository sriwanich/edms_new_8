import React from 'react';
import {
  Plus,
  Copy,
  Trash2,
  ClipboardPaste,
  ChevronLeft,
  ChevronRight,
  Layers,
  Grid3X3,
  Magnet,
  Ruler,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Hand,
  MousePointer2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';

interface BottomBarProps {
  onFitZoom: () => void;
  onBeforePageChange: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({ onFitZoom, onBeforePageChange }) => {
  const pages = useStudioStore((s) => s.pages);
  const activePageIndex = useStudioStore((s) => s.activePageIndex);
  const setActivePageIndex = useStudioStore((s) => s.setActivePageIndex);
  const addPage = useStudioStore((s) => s.addPage);
  const duplicatePage = useStudioStore((s) => s.duplicatePage);
  const deletePage = useStudioStore((s) => s.deletePage);
  const movePage = useStudioStore((s) => s.movePage);
  const copyPage = useStudioStore((s) => s.copyPage);
  const pastePage = useStudioStore((s) => s.pastePage);
  const copiedPage = useStudioStore((s) => s.copiedPage);

  const layerPanelOpen = useStudioStore((s) => s.layerPanelOpen);
  const setLayerPanelOpen = useStudioStore((s) => s.setLayerPanelOpen);
  const layers = useStudioStore((s) => s.layers);

  const showGrid = useStudioStore((s) => s.showGrid);
  const showRulers = useStudioStore((s) => s.showRulers);
  const rulerUnit = useStudioStore((s) => s.rulerUnit);
  const manualGuides = useStudioStore((s) => s.manualGuides);
  const snapToGrid = useStudioStore((s) => s.snapToGrid);
  const snapGuides = useStudioStore((s) => s.snapGuides);
  const toggleGrid = useStudioStore((s) => s.toggleGrid);
  const toggleRulers = useStudioStore((s) => s.toggleRulers);
  const clearManualGuides = useStudioStore((s) => s.clearManualGuides);
  const toggleSnapToGrid = useStudioStore((s) => s.toggleSnapToGrid);
  const toggleSnapGuides = useStudioStore((s) => s.toggleSnapGuides);

  const toolMode = useStudioStore((s) => s.toolMode);
  const setToolMode = useStudioStore((s) => s.setToolMode);

  const zoom = useStudioStore((s) => s.zoom);
  const setZoom = useStudioStore((s) => s.setZoom);

  const switchTo = (idx: number) => {
    if (idx === activePageIndex) return;
    onBeforePageChange();
    setActivePageIndex(idx);
  };

  return (
    <footer className="h-14 sm:h-[72px] shrink-0 w-full max-w-full overflow-hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 sm:px-3 flex items-center gap-1.5 sm:gap-3 z-20">
      {/* Page thumbnails & actions */}
      <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto py-1">
        {pages.map((p, idx) => {
          const active = idx === activePageIndex;
          return (
            <div key={p.id} className="relative group shrink-0">
              <button
                type="button"
                onClick={() => switchTo(idx)}
                className={`w-12 h-9 sm:w-16 sm:h-11 rounded-md border overflow-hidden flex items-center justify-center transition-all ${
                  active
                    ? 'border-zinc-900 dark:border-zinc-100 ring-1 ring-zinc-900 dark:ring-zinc-100'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
                style={{ background: p.background || '#ffffff' }}
                title={`${p.name} (หน้า ${idx + 1})`}
              >
                {p.thumbnail ? (
                  <img src={p.thumbnail} alt={p.name} className="w-full h-full object-contain" />
                ) : (
                  <span className="text-[10px] font-medium text-zinc-500 tabular-nums">{idx + 1}</span>
                )}
              </button>
              <span
                className={`absolute bottom-0.5 left-1 text-[9px] font-semibold px-1 rounded tabular-nums ${
                  active ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'bg-white/80 text-zinc-700'
                }`}
              >
                {idx + 1}
              </span>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => {
            onBeforePageChange();
            addPage();
          }}
          className="w-8 h-9 sm:w-9 sm:h-11 shrink-0 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-500"
          title="เพิ่มหน้าใหม่"
        >
          <Plus className="w-4 h-4" />
        </button>

        {/* Active page quick ops */}
        <div className="hidden sm:flex items-center gap-0.5 pl-2 ml-1 border-l border-zinc-200 dark:border-zinc-800 shrink-0">
          <button
            type="button"
            disabled={activePageIndex === 0}
            onClick={() => {
              onBeforePageChange();
              movePage(activePageIndex, activePageIndex - 1);
            }}
            className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-30"
            title="ย้ายหน้าไปซ้าย"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={activePageIndex === pages.length - 1}
            onClick={() => {
              onBeforePageChange();
              movePage(activePageIndex, activePageIndex + 1);
            }}
            className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-30"
            title="ย้ายหน้าไปขวา"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onBeforePageChange();
              duplicatePage(activePageIndex);
            }}
            className="p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            title="ทำสำเนาหน้า"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onBeforePageChange();
              copyPage(activePageIndex);
            }}
            className="px-2 py-1 rounded text-[11px] font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
            title="คัดลอกหน้า"
          >
            คัดลอก
          </button>
          {copiedPage && (
            <button
              type="button"
              onClick={() => {
                onBeforePageChange();
                pastePage();
              }}
              className="p-1.5 rounded text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="วางหน้าที่คัดลอก"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={pages.length <= 1}
            onClick={() => deletePage(activePageIndex)}
            className="p-1.5 rounded text-zinc-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30"
            title="ลบหน้านี้"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tools, Grid, Rulers, Layers & Zoom */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <div className="flex items-center border border-zinc-200 dark:border-zinc-800 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setToolMode('select')}
            className={`p-1 sm:p-1.5 rounded-md ${
              toolMode === 'select'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
            title="เครื่องมือเลือก (V)"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setToolMode('pan')}
            className={`p-1 sm:p-1.5 rounded-md ${
              toolMode === 'pan'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
            title="เลื่อนแคนวาส (H / Space)"
          >
            <Hand className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden md:flex items-center gap-0.5 border border-zinc-200 dark:border-zinc-800 rounded-lg p-0.5">
          <button
            type="button"
            onClick={toggleRulers}
            className={`px-1.5 py-1 rounded-md flex items-center gap-1 text-[10px] font-semibold uppercase ${showRulers ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}
            title={`ไม้บรรทัด (${rulerUnit})`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>{rulerUnit}</span>
          </button>
          {manualGuides.length > 0 && (
            <button
              type="button"
              onClick={clearManualGuides}
              className="px-1.5 py-1 rounded-md text-[10px] font-medium text-sky-600 dark:text-sky-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
              title="ล้างเส้นไกด์ทั้งหมด"
            >
              ล้างไกด์ ({manualGuides.length})
            </button>
          )}
          <button
            type="button"
            onClick={toggleGrid}
            className={`p-1.5 rounded-md ${showGrid ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}
            title="แสดงเส้นกริด"
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleSnapToGrid}
            className={`p-1.5 rounded-md ${snapToGrid ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}
            title="ดูดติดเส้นกริด"
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleSnapGuides}
            className={`px-1.5 py-1 rounded-md text-[10px] font-medium whitespace-nowrap ${snapGuides ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}
            title="เส้นช่วยจัดแนวอัจฉริยะ (Snap to Objects)"
          >
            Snap
          </button>
        </div>

        <button
          type="button"
          onClick={() => setLayerPanelOpen(!layerPanelOpen)}
          className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            layerPanelOpen
              ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
              : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
          }`}
          title="จัดการเลเยอร์"
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">เลเยอร์</span>
          <span className="text-[10px] opacity-70 tabular-nums">{layers.length}</span>
        </button>

        <div className="flex items-center gap-0.5 sm:gap-1 pl-1 border-l border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setZoom(zoom - 0.1)}
            className="p-1 sm:p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            title="ย่อ"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={0.1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="studio-range hidden sm:block w-20"
          />
          <button
            type="button"
            onClick={() => setZoom(zoom + 0.1)}
            className="p-1 sm:p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            title="ขยาย"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitZoom}
            className="px-1.5 sm:px-2 py-1 text-[11px] font-medium tabular-nums rounded text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 min-w-[38px] sm:min-w-[46px]"
            title="ปรับพอดีหน้าจอ"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={onFitZoom}
            className="hidden sm:flex p-1.5 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            title="พอดีหน้าจอ"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
