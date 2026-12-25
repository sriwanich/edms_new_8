import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  ActiveSelection,
  Canvas as FabricCanvas,
  FabricImage,
  FabricObject,
  Shadow,
  util,
} from 'fabric';
import {
  Crop,
  Check,
  X,
  Copy,
  ClipboardPaste,
  CopyPlus,
  Trash2,
  Lock,
  Unlock,
  Layers,
  Group as GroupIcon,
  Ungroup,
  ArrowUpToLine,
  ArrowDownToLine,
  CornerUpRight,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  SERIALIZE_PROPS,
  addElementToCanvas,
  addImageUrlToCanvas,
  addLiveChartToCanvas,
  addLiveTableToCanvas,
  addPhotoGridToCanvas,
  addQrCodeToCanvas,
  addSvgStringToCanvas,
  addTextToCanvas,
  alignActiveObjects,
  applyCurvedText,
  applyGradientBackground,
  applyGradientFill,
  applyImageFilters,
  applyImageMask,
  colorToHex,
  distributeActiveObjects,
  ensureGroupFromSelection,
  ensureObjMeta,
  extractLayers,
  extractSelectedProps,
  generateThumbnailDataUrl,
  insertAiElements,
  setObjectShadow,
  ungroupSelection,
} from '../lib/canvasHelpers';
import { replaceSvgColor } from '../lib/elementGenerators';
import { readFileAsText } from '../lib/importEngine';
import { UNIT_PX_PER, type ElementDef } from '../lib/constants';
import { designApi } from '../lib/api';
import { collabClient } from '../lib/collabClient';
import { executeExport } from '../lib/exportEngine';
import type {
  AiLayoutElement,
  AiPalette,
  BlendMode,
  ChartConfig,
  ExportOptions,
  PhotoGridConfig,
  QrConfig,
  TableConfig,
} from '../types';

export interface CanvasController {
  getCanvas: () => FabricCanvas | null;
  flushActivePage: () => void;
  fitToScreen: () => void;
  addText: (kind: 'heading' | 'subheading' | 'body' | 'official', pos?: { x: number; y: number }) => Promise<void>;
  addElement: (def: ElementDef, pos?: { x: number; y: number }) => Promise<void>;
  addImageUrl: (url: string, name: string, pos?: { x: number; y: number }) => Promise<void>;
  addCustomSvg: (svgString: string, name?: string, pos?: { x: number; y: number }) => Promise<void>;
  addQrCode: (cfg: QrConfig, pos?: { x: number; y: number }) => Promise<void>;
  updateSelectedQrCode: (cfg: QrConfig) => Promise<void>;
  addChart: (cfg: ChartConfig, pos?: { x: number; y: number }) => Promise<void>;
  updateSelectedChart: (cfg: ChartConfig) => Promise<void>;
  addTable: (cfg: TableConfig, pos?: { x: number; y: number }) => Promise<void>;
  updateSelectedTable: (cfg: TableConfig) => Promise<void>;
  addPhotoGrid: (cfg: PhotoGridConfig, pos?: { x: number; y: number }) => Promise<void>;
  updateSelectedPhotoGrid: (cfg: PhotoGridConfig) => Promise<void>;
  assignPhotoToGridSlot: (slotIdx: number, url: string, name?: string) => Promise<void>;
  recolorSelectedSvg: (oldHex: string, newHex: string) => void;
  setSolidBackground: (color: string) => void;
  setGradientBackground: (start: string, end: string, angle: number) => void;
  setImageBackground: (url: string) => Promise<void>;
  applyTemplatePage: (bg: string, objects: Record<string, any>[]) => Promise<void>;
  insertAiLayout: (elements: AiLayoutElement[], background?: string) => void;
  applyPalette: (palette: AiPalette) => void;
  autoArrange: (mode: 'grid' | 'row' | 'column') => void;
  updateSelectedProp: (patch: Record<string, any>) => void;
  setSelectedBlendMode: (mode: BlendMode) => void;
  setSelectedCurve: (amount: number) => void;
  setSelectedTextEffect: (effect: string) => void;
  setSelectedGradientFill: (start: string, end: string, angle: number, kind: 'linear' | 'radial') => void;
  setSelectedShadow: (enabled: boolean, color: string, blur: number, offsetX: number, offsetY: number) => void;
  updateSelectedImageFilters: (opts: {
    brightness: number;
    contrast: number;
    saturation: number;
    blur: number;
    sharpen?: number;
    grayscale: boolean;
    sepia: boolean;
    invert: boolean;
    duotoneEnabled?: boolean;
    duotoneDark?: string;
    duotoneLight?: string;
  }) => void;
  setSelectedImageMask: (shape: string, focalX?: number, focalY?: number, scale?: number) => void;
  replaceSelectedImageFromUrl: (url: string, name?: string) => Promise<void>;
  removeSelectedImageBg: () => Promise<void>;
  openCropModal: () => void;
  align: (dir: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distribute: (axis: 'horizontal' | 'vertical') => void;
  stackOrder: (action: 'front' | 'forward' | 'backward' | 'back') => void;
  groupSelection: () => void;
  ungroupSelection: () => void;
  copySelectedToClipboard: () => Promise<void>;
  pasteClipboard: () => Promise<void>;
  copySelectedToPage: (targetPageIdx: number) => Promise<void>;
  duplicateSelected: () => Promise<void>;
  deleteSelected: () => void;
  toggleLockSelected: () => void;
  toggleVisibilitySelected: () => void;
  insertReusableComponent: (objJson: Record<string, any>) => Promise<void>;
  selectLayerById: (id: string) => void;
  renameLayer: (id: string, name: string) => void;
  toggleLayerVisibility: (id: string) => void;
  toggleLayerLock: (id: string) => void;
  deleteLayerById: (id: string) => void;
  moveLayerToIndex: (id: string, toIdx: number) => void;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  runExport: (options: ExportOptions) => Promise<void>;
}

interface GuideLine {
  axis: 'x' | 'y';
  pos: number;
}

interface CanvasStageProps {
  controllerRef: React.MutableRefObject<CanvasController | null>;
  readOnly?: boolean;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({ controllerRef, readOnly = false }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasBoxRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<FabricCanvas | null>(null);
  const clipboardRef = useRef<any>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const collabPatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRestoringRef = useRef(false);
  const isInteractingRef = useRef(false);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const docSizeRef = useRef({ w: 1080, h: 1080 });
  const panStateRef = useRef<{ panning: boolean; x: number; y: number; scrollL: number; scrollT: number }>({
    panning: false,
    x: 0,
    y: 0,
    scrollL: 0,
    scrollT: 0,
  });
  const spaceDownRef = useRef(false);
  const prevZoomRef = useRef<number | null>(null);
  const pendingPinchAnchorRef = useRef<{ docX: number; docY: number; vpX: number; vpY: number } | null>(null);
  const suppressTouchPointerRef = useRef(false);
  const pinchRafRef = useRef<number | null>(null);
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    lastZoom: number;
    docX: number;
    docY: number;
    left0: number;
    top0: number;
    scrollL0: number;
    scrollT0: number;
    lastMidX: number;
    lastMidY: number;
    isObjectScaling: boolean;
    activeObj: any | null;
    startScaleX: number;
    startScaleY: number;
  }>({
    active: false,
    startDist: 1,
    startZoom: 1,
    lastZoom: 1,
    docX: 0,
    docY: 0,
    left0: 40,
    top0: 40,
    scrollL0: 0,
    scrollT0: 0,
    lastMidX: 0,
    lastMidY: 0,
    isObjectScaling: false,
    activeObj: null,
    startScaleX: 1,
    startScaleY: 1,
  });

  const [guides, setGuides] = useState<GuideLine[]>([]);
  const [cropState, setCropState] = useState<{ src: string; ratio: string; x: number; y: number; w: number; h: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [isPinching, setIsPinching] = useState(false);
  const [pinchPercent, setPinchPercent] = useState<number | null>(null);
  const [rulerMetrics, setRulerMetrics] = useState<{ offsetX: number; offsetY: number; vpW: number; vpH: number }>({
    offsetX: 40,
    offsetY: 40,
    vpW: 900,
    vpH: 600,
  });
  const [draggingGuideId, setDraggingGuideId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; showPages: boolean } | null>(null);
  const [quickCopyPagesOpen, setQuickCopyPagesOpen] = useState(false);

  const activeProject = useStudioStore((s) => s.activeProject);
  const pages = useStudioStore((s) => s.pages);
  const activePageIndex = useStudioStore((s) => s.activePageIndex);
  const canvasVersion = useStudioStore((s) => s.canvasVersion);
  const lastRemotePatch = useStudioStore((s) => s.lastRemotePatch);
  const remoteCursors = useStudioStore((s) => s.remoteCursors);
  const zoom = useStudioStore((s) => s.zoom);
  const showGrid = useStudioStore((s) => s.showGrid);
  const showRulers = useStudioStore((s) => s.showRulers);
  const rulerUnit = useStudioStore((s) => s.rulerUnit);
  const setRulerUnit = useStudioStore((s) => s.setRulerUnit);
  const manualGuides = useStudioStore((s) => s.manualGuides);
  const addManualGuide = useStudioStore((s) => s.addManualGuide);
  const updateManualGuide = useStudioStore((s) => s.updateManualGuide);
  const removeManualGuide = useStudioStore((s) => s.removeManualGuide);
  const gridSize = useStudioStore((s) => s.gridSize);
  const toolMode = useStudioStore((s) => s.toolMode);
  const selectedProps = useStudioStore((s) => s.selectedProps);

  const docW = activeProject?.width || 1080;
  const docH = activeProject?.height || 1080;
  docSizeRef.current = { w: docW, h: docH };

  const serializeCurrent = (c: FabricCanvas) => {
    const json = c.toObject(SERIALIZE_PROPS);
    return {
      objects: (json.objects || []) as Record<string, any>[],
      background:
        typeof c.backgroundColor === 'string'
          ? c.backgroundColor
          : (json.background ? JSON.stringify(json.background) : '#ffffff'),
      rawBg: c.backgroundColor || '#ffffff',
      fullJson: JSON.stringify({
        version: '7.0.0',
        objects: json.objects || [],
        background: c.backgroundColor || '#ffffff',
        backgroundImage: (json as any).backgroundImage || undefined,
      }),
    };
  };

  const syncUiFromCanvas = (c: FabricCanvas) => {
    const store = useStudioStore.getState();
    store.setLayers(extractLayers(c));
    store.setSelectedProps(extractSelectedProps(c));
  };

  const scheduleAutosave = (c: FabricCanvas) => {
    if (isRestoringRef.current || readOnlyRef.current) return;
    const store = useStudioStore.getState();
    const ser = serializeCurrent(c);
    const thumb = generateThumbnailDataUrl(c);
    const bgStr = typeof ser.rawBg === 'string' ? ser.rawBg : '#ffffff';
    store.syncActivePageSnapshot(ser.objects, bgStr, thumb);
    store.markDirty();

    if (collabPatchTimerRef.current) clearTimeout(collabPatchTimerRef.current);
    collabPatchTimerRef.current = setTimeout(() => {
      const curSt = useStudioStore.getState();
      if (readOnlyRef.current || !curSt.activeProject) return;
      collabClient.sendPatch({
        pageIndex: curSt.activePageIndex,
        objects: ser.objects,
        background: bgStr,
      });
    }, 180);

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void useStudioStore.getState().saveProjectNow();
    }, 2500);
  };

  const recordMutation = (c: FabricCanvas, pushHist = true) => {
    if (isRestoringRef.current || readOnlyRef.current) return;
    if (pushHist) {
      const ser = serializeCurrent(c);
      useStudioStore.getState().pushHistory(ser.fullJson);
    }
    syncUiFromCanvas(c);
    scheduleAutosave(c);
  };

  const fitToScreen = () => {
    const wrap = containerRef.current;
    const st = useStudioStore.getState();
    const w = st.activeProject?.width || 1080;
    const h = st.activeProject?.height || 1080;
    if (!wrap) return;
    const availW = Math.max(240, wrap.clientWidth - 96);
    const availH = Math.max(240, wrap.clientHeight - 96);
    const scale = Math.min(availW / w, availH / h, 1.2);
    st.setZoom(Math.max(0.15, Number(scale.toFixed(2))));
  };

  const applyLockProps = (obj: FabricObject, locked: boolean) => {
    (obj as any).locked = locked;
    obj.set({
      lockMovementX: locked,
      lockMovementY: locked,
      lockScalingX: locked,
      lockScalingY: locked,
      lockRotation: locked,
      hasControls: !locked,
      selectable: true,
    });
  };

  const findById = (c: FabricCanvas, id: string) =>
    c.getObjects().find((o) => String((o as any).id) === id);

  const measureRulers = useCallback(() => {
    const wrap = containerRef.current;
    const box = canvasBoxRef.current;
    if (!wrap || !box) return;
    const wRect = wrap.getBoundingClientRect();
    const bRect = box.getBoundingClientRect();
    setRulerMetrics({
      offsetX: bRect.left - wRect.left,
      offsetY: bRect.top - wRect.top,
      vpW: wrap.clientWidth,
      vpH: wrap.clientHeight,
    });
  }, []);

  useEffect(() => {
    measureRulers();
    const wrap = containerRef.current;
    if (!wrap) return;
    const onScroll = () => measureRulers();
    wrap.addEventListener('scroll', onScroll, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureRulers()) : null;
    ro?.observe(wrap);
    return () => {
      wrap.removeEventListener('scroll', onScroll);
      ro?.disconnect();
    };
  }, [measureRulers, zoom, docW, docH, showRulers]);

  // Close context menu on outside pointerdown
  useEffect(() => {
    if (!contextMenu) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-studio-ctx-menu="true"]')) return;
      setContextMenu(null);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [contextMenu]);

  useEffect(() => {
    setQuickCopyPagesOpen(false);
  }, [selectedProps?.id]);

  // Handle manual guide dragging
  useEffect(() => {
    if (!draggingGuideId) return;
    const guide = useStudioStore.getState().manualGuides.find((g) => g.id === draggingGuideId);
    if (!guide) {
      setDraggingGuideId(null);
      return;
    }
    const onMove = (e: PointerEvent) => {
      const box = canvasBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const pos = guide.axis === 'x' ? (e.clientX - rect.left) / zoom : (e.clientY - rect.top) / zoom;
      const max = guide.axis === 'x' ? docSizeRef.current.w : docSizeRef.current.h;
      useStudioStore.getState().updateManualGuide(draggingGuideId, Math.max(0, Math.min(max, pos)));
    };
    const onUp = () => setDraggingGuideId(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingGuideId, zoom]);

  // Initialize Fabric canvas
  useEffect(() => {
    if (!canvasElRef.current) return;
    const c = new FabricCanvas(canvasElRef.current, {
      width: docW,
      height: docH,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
      selection: true,
      stopContextMenu: true,
    });
    fabricRef.current = c;

    const onSelect = () => {
      syncUiFromCanvas(c);
      const act = c.getActiveObject() as any;
      collabClient.sendSelection(act?.id ? String(act.id) : null, useStudioStore.getState().activePageIndex);
    };
    const onAdded = () => {
      if (!isRestoringRef.current && !readOnlyRef.current) recordMutation(c, true);
    };
    const onModified = () => {
      isInteractingRef.current = false;
      if (!isRestoringRef.current && !readOnlyRef.current) recordMutation(c, true);
    };
    const onRemoved = () => {
      if (!isRestoringRef.current && !readOnlyRef.current) recordMutation(c, true);
    };

    const onMoving = (opt: any) => {
      if (readOnlyRef.current) return;
      isInteractingRef.current = true;
      const target = opt.target as FabricObject | undefined;
      if (!target || (target as any).locked) return;
      const st = useStudioStore.getState();
      const cw = c.getWidth();
      const ch = c.getHeight();
      const activeGuides: GuideLine[] = [];

      if (st.snapToGrid && st.gridSize > 0) {
        const g = st.gridSize;
        target.set({
          left: Math.round((target.left ?? 0) / g) * g,
          top: Math.round((target.top ?? 0) / g) * g,
        });
      }

      if (st.snapGuides) {
        const tol = 7;
        const br = target.getBoundingRect();
        const xTargets = [br.left, br.left + br.width / 2, br.left + br.width];
        const yTargets = [br.top, br.top + br.height / 2, br.top + br.height];

        const xCandidates: number[] = [0, cw / 2, cw];
        const yCandidates: number[] = [0, ch / 2, ch];

        for (const mg of st.manualGuides) {
          if (mg.axis === 'x') xCandidates.push(mg.pos);
          else yCandidates.push(mg.pos);
        }

        const activeSet = new Set(c.getActiveObjects());
        for (const sib of c.getObjects()) {
          if (sib === target || activeSet.has(sib) || sib.visible === false) continue;
          const sbr = sib.getBoundingRect();
          xCandidates.push(sbr.left, sbr.left + sbr.width / 2, sbr.left + sbr.width);
          yCandidates.push(sbr.top, sbr.top + sbr.height / 2, sbr.top + sbr.height);
        }

        let bestDx: number | null = null;
        let bestXPos: number | null = null;
        let minAbsDx = tol + 1;
        for (const xt of xTargets) {
          for (const xc of xCandidates) {
            const d = xc - xt;
            if (Math.abs(d) < minAbsDx) {
              minAbsDx = Math.abs(d);
              bestDx = d;
              bestXPos = xc;
            }
          }
        }
        if (bestDx !== null && bestXPos !== null) {
          target.set('left', (target.left ?? 0) + bestDx);
          activeGuides.push({ axis: 'x', pos: bestXPos });
        }

        let bestDy: number | null = null;
        let bestYPos: number | null = null;
        let minAbsDy = tol + 1;
        for (const yt of yTargets) {
          for (const yc of yCandidates) {
            const d = yc - yt;
            if (Math.abs(d) < minAbsDy) {
              minAbsDy = Math.abs(d);
              bestDy = d;
              bestYPos = yc;
            }
          }
        }
        if (bestDy !== null && bestYPos !== null) {
          target.set('top', (target.top ?? 0) + bestDy);
          activeGuides.push({ axis: 'y', pos: bestYPos });
        }
      }

      setGuides(activeGuides);
      target.setCoords();
    };

    const onMouseUp = () => {
      isInteractingRef.current = false;
      setGuides([]);
    };

    c.on('selection:created', onSelect);
    c.on('selection:updated', onSelect);
    c.on('selection:cleared', onSelect);
    c.on('object:added', onAdded);
    c.on('object:modified', onModified);
    c.on('object:removed', onRemoved);
    c.on('object:moving', onMoving);
    c.on('mouse:up', onMouseUp);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      c.off('selection:created', onSelect);
      c.off('selection:updated', onSelect);
      c.off('selection:cleared', onSelect);
      c.off('object:added', onAdded);
      c.off('object:modified', onModified);
      c.off('object:removed', onRemoved);
      c.off('object:moving', onMoving);
      c.off('mouse:up', onMouseUp);
      void c.dispose();
      fabricRef.current = null;
    };
  }, []);

  // Load page data whenever canvasVersion changes
  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    const st = useStudioStore.getState();
    const w = st.activeProject?.width || 1080;
    const h = st.activeProject?.height || 1080;
    const page = st.pages[st.activePageIndex];
    if (!page) return;

    let cancelled = false;
    isRestoringRef.current = true;
    setGuides([]);

    (async () => {
      try {
        c.setDimensions({ width: w, height: h });
        const objects = Array.isArray(page.objects) ? page.objects : [];
        let bg: any = page.background || '#ffffff';
        if (typeof bg === 'string' && bg.startsWith('{')) {
          try {
            bg = JSON.parse(bg);
          } catch {}
        }
        await c.loadFromJSON({
          version: '7.0.0',
          objects,
          background: bg,
        });
        if (cancelled) return;
        c.getObjects().forEach((o) => {
          ensureObjMeta(o);
          if ((o as any).locked || readOnlyRef.current) {
            applyLockProps(o, true);
            if (readOnlyRef.current && 'editable' in o) {
              (o as any).editable = false;
            }
          }
        });
        c.selection = !readOnlyRef.current;
        c.requestRenderAll();
        syncUiFromCanvas(c);
        const initialSnap = serializeCurrent(c).fullJson;
        useStudioStore.getState().pushHistory(initialSnap);
        fitToScreen();
        setTimeout(() => measureRulers(), 30);
      } catch (err) {
        console.error('[DesignCanvas] load error:', err);
      } finally {
        isRestoringRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canvasVersion]);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    c.selection = !readOnly;
    c.getObjects().forEach((o) => {
      const shouldLock = readOnly || Boolean((o as any).locked);
      o.set({
        lockMovementX: shouldLock,
        lockMovementY: shouldLock,
        lockScalingX: shouldLock,
        lockScalingY: shouldLock,
        lockRotation: shouldLock,
        hasControls: !shouldLock,
        selectable: true,
      });
      if ('editable' in o) (o as any).editable = !readOnly && !(o as any).locked;
    });
    c.requestRenderAll();
  }, [readOnly]);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c || !lastRemotePatch) return;
    if (lastRemotePatch.originClientId === collabClient.getClientId()) return;
    if (isInteractingRef.current) return;
    const st = useStudioStore.getState();
    if (lastRemotePatch.pageIndex !== st.activePageIndex && !lastRemotePatch.pages) return;

    const targetPage = lastRemotePatch.pages
      ? lastRemotePatch.pages[st.activePageIndex]
      : { objects: lastRemotePatch.objects || [], background: lastRemotePatch.background };
    if (!targetPage || !Array.isArray(targetPage.objects)) return;

    let cancelled = false;
    isRestoringRef.current = true;
    (async () => {
      try {
        let bg: any = targetPage.background ?? c.backgroundColor ?? '#ffffff';
        if (typeof bg === 'string' && bg.startsWith('{')) {
          try { bg = JSON.parse(bg); } catch {}
        }
        await c.loadFromJSON({
          version: '7.0.0',
          objects: targetPage.objects,
          background: bg,
        });
        if (cancelled) return;
        c.getObjects().forEach((o) => {
          ensureObjMeta(o);
          if ((o as any).locked || readOnlyRef.current) {
            applyLockProps(o, true);
            if (readOnlyRef.current && 'editable' in o) (o as any).editable = false;
          }
        });
        c.requestRenderAll();
        syncUiFromCanvas(c);
      } catch (err) {
        console.error('[DesignCollab] patch apply error:', err);
      } finally {
        isRestoringRef.current = false;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lastRemotePatch?.seq]);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    const wrap = containerRef.current;
    const prevZ = prevZoomRef.current;
    const pinchAnchor = pendingPinchAnchorRef.current;
    pendingPinchAnchorRef.current = null;
    let centerAnchor: { docX: number; docY: number } | null = null;
    const PAD = 40;
    if (!pinchAnchor && wrap && prevZ && Math.abs(prevZ - zoom) > 0.001) {
      const leftPrev = Math.max(PAD, (wrap.clientWidth - docW * prevZ) / 2);
      const topPrev = Math.max(PAD, (wrap.clientHeight - docH * prevZ) / 2);
      centerAnchor = {
        docX: (wrap.scrollLeft + wrap.clientWidth / 2 - leftPrev) / prevZ,
        docY: (wrap.scrollTop + wrap.clientHeight / 2 - topPrev) / prevZ,
      };
    }
    prevZoomRef.current = zoom;

    applyCanvasZoom(c, docW, docH, zoom);

    if (pinchAnchor) {
      requestAnimationFrame(() => {
        const el = containerRef.current;
        if (!el) return;
        const leftNew = Math.max(PAD, (el.clientWidth - docW * zoom) / 2);
        const topNew = Math.max(PAD, (el.clientHeight - docH * zoom) / 2);
        el.scrollLeft = Math.max(0, leftNew + pinchAnchor.docX * zoom - pinchAnchor.vpX);
        el.scrollTop = Math.max(0, topNew + pinchAnchor.docY * zoom - pinchAnchor.vpY);
        measureRulers();
      });
    } else if (centerAnchor) {
      const capturedAnchor = centerAnchor;
      requestAnimationFrame(() => {
        const el = containerRef.current;
        if (!el) return;
        const leftNew = Math.max(PAD, (el.clientWidth - docW * zoom) / 2);
        const topNew = Math.max(PAD, (el.clientHeight - docH * zoom) / 2);
        el.scrollLeft = Math.max(0, leftNew + capturedAnchor.docX * zoom - el.clientWidth / 2);
        el.scrollTop = Math.max(0, topNew + capturedAnchor.docY * zoom - el.clientHeight / 2);
        measureRulers();
      });
    } else {
      requestAnimationFrame(() => measureRulers());
    }
  }, [zoom, docW, docH, measureRulers]);

  // Mobile two-finger pinch-to-zoom & pan gestures
  useEffect(() => {
    const wrap = containerRef.current;
    if (!wrap) return;
    const PAD = 40;

    const abortFabricTouchTransform = () => {
      const c = fabricRef.current as any;
      if (!c) return;
      const t = c._currentTransform;
      if (t && t.target) {
        if (t.original) {
          t.target.set({
            left: t.original.left,
            top: t.original.top,
            scaleX: t.original.scaleX,
            scaleY: t.original.scaleY,
            angle: t.original.angle,
            skewX: t.original.skewX,
            skewY: t.original.skewY,
            flipX: t.original.flipX,
            flipY: t.original.flipY,
          });
          t.target.setCoords();
        }
        t.target.isMoving = false;
        t.target._scaling = false;
        c._currentTransform = null;
      }
      c._groupSelector = null;
      c.selection = false;
      isInteractingRef.current = false;
      setGuides([]);
      c.requestRenderAll();
    };

    const stopPointerPropagationWhilePinching = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && (pinchRef.current.active || suppressTouchPointerRef.current)) {
        e.stopPropagation();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        e.stopPropagation();
        panStateRef.current.panning = false;
        suppressTouchPointerRef.current = true;
        abortFabricTouchTransform();

        const c = fabricRef.current as any;
        const activeObj = c?.getActiveObject?.() || null;
        const isObjectScaling = Boolean(activeObj && !readOnlyRef.current);
        const startScaleX = isObjectScaling ? Number(activeObj.scaleX || 1) : 1;
        const startScaleY = isObjectScaling ? Number(activeObj.scaleY || 1) : 1;

        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const rect = wrap.getBoundingClientRect();
        const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
        const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
        const startDist = Math.max(12, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        const startZoom = useStudioStore.getState().zoom;
        const { w, h } = docSizeRef.current;
        const left0 = Math.max(PAD, (wrap.clientWidth - w * startZoom) / 2);
        const top0 = Math.max(PAD, (wrap.clientHeight - h * startZoom) / 2);
        const scrollL0 = wrap.scrollLeft;
        const scrollT0 = wrap.scrollTop;

        pinchRef.current = {
          active: true,
          startDist,
          startZoom,
          lastZoom: startZoom,
          docX: (scrollL0 + midX - left0) / startZoom,
          docY: (scrollT0 + midY - top0) / startZoom,
          left0,
          top0,
          scrollL0,
          scrollT0,
          lastMidX: midX,
          lastMidY: midY,
          isObjectScaling,
          activeObj,
          startScaleX,
          startScaleY,
        };
        setIsPinching(true);
        setPinchPercent(Math.round((isObjectScaling ? startScaleX : startZoom) * 100));
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinchRef.current.active || e.touches.length < 2) return;
      e.preventDefault();
      e.stopPropagation();

      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const curDist = Math.max(12, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
      const p = pinchRef.current;

      if (p.isObjectScaling && p.activeObj) {
        const ratio = curDist / p.startDist;
        const nextScaleX = Math.max(0.02, Math.min(50, p.startScaleX * ratio));
        const nextScaleY = Math.max(0.02, Math.min(50, p.startScaleY * ratio));

        if (pinchRafRef.current !== null) cancelAnimationFrame(pinchRafRef.current);
        pinchRafRef.current = requestAnimationFrame(() => {
          pinchRafRef.current = null;
          if (!pinchRef.current.active || !pinchRef.current.activeObj) return;
          p.activeObj.set({ scaleX: nextScaleX, scaleY: nextScaleY });
          p.activeObj.setCoords();
          fabricRef.current?.requestRenderAll();
          setPinchPercent(Math.round(nextScaleX * 100));
        });
        return;
      }

      const rect = wrap.getBoundingClientRect();
      const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
      const midY = (t0.clientY + t1.clientY) / 2 - rect.top;
      const nextZoom = Math.min(4, Math.max(0.1, p.startZoom * (curDist / p.startDist)));
      p.lastZoom = nextZoom;
      p.lastMidX = midX;
      p.lastMidY = midY;

      if (pinchRafRef.current !== null) cancelAnimationFrame(pinchRafRef.current);
      pinchRafRef.current = requestAnimationFrame(() => {
        pinchRafRef.current = null;
        const box = canvasBoxRef.current;
        if (!box || !pinchRef.current.active) return;
        const cur = pinchRef.current;
        const ratio = cur.lastZoom / cur.startZoom;
        const tx = cur.lastMidX - (cur.left0 - cur.scrollL0) - cur.docX * cur.lastZoom;
        const ty = cur.lastMidY - (cur.top0 - cur.scrollT0) - cur.docY * cur.lastZoom;
        box.style.transformOrigin = '0 0';
        box.style.willChange = 'transform';
        box.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${ratio})`;
        setPinchPercent(Math.round(cur.lastZoom * 100));
      });
    };

    const finishPinch = (e: TouchEvent) => {
      if (pinchRef.current.active && e.touches.length < 2) {
        e.preventDefault();
        e.stopPropagation();
        if (pinchRafRef.current !== null) {
          cancelAnimationFrame(pinchRafRef.current);
          pinchRafRef.current = null;
        }

        const p = pinchRef.current;
        pinchRef.current.active = false;
        setIsPinching(false);
        setPinchPercent(null);

        if (p.isObjectScaling && p.activeObj) {
          p.activeObj.setCoords();
          fabricRef.current?.requestRenderAll();
          useStudioStore.getState().markDirty();
          controllerRef.current?.flushActivePage();
        } else {
          const box = canvasBoxRef.current;
          if (box) {
            box.style.transform = '';
            box.style.transformOrigin = '';
            box.style.willChange = '';
          }
          if (Math.abs(p.lastZoom - p.startZoom) >= 0.005) {
            pendingPinchAnchorRef.current = {
              docX: p.docX,
              docY: p.docY,
              vpX: p.lastMidX,
              vpY: p.lastMidY,
            };
            useStudioStore.getState().setZoom(Number(p.lastZoom.toFixed(3)));
          } else {
            const { w, h } = docSizeRef.current;
            const leftNew = Math.max(PAD, (wrap.clientWidth - w * p.startZoom) / 2);
            const topNew = Math.max(PAD, (wrap.clientHeight - h * p.startZoom) / 2);
            wrap.scrollLeft = Math.max(0, leftNew + p.docX * p.startZoom - p.lastMidX);
            wrap.scrollTop = Math.max(0, topNew + p.docY * p.startZoom - p.lastMidY);
          }
        }
      }

      if (e.touches.length === 0) {
        suppressTouchPointerRef.current = false;
        const c = fabricRef.current;
        if (c) {
          c.selection = !readOnlyRef.current && useStudioStore.getState().toolMode !== 'pan';
        }
      }
    };

    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    wrap.addEventListener('pointerdown', stopPointerPropagationWhilePinching, true);
    wrap.addEventListener('pointermove', stopPointerPropagationWhilePinching, true);
    wrap.addEventListener('pointerup', stopPointerPropagationWhilePinching, true);
    wrap.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
    wrap.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    wrap.addEventListener('touchend', finishPinch, { passive: false, capture: true });
    wrap.addEventListener('touchcancel', finishPinch, { passive: false, capture: true });
    wrap.addEventListener('gesturestart', preventSafariGesture, { passive: false, capture: true });
    wrap.addEventListener('gesturechange', preventSafariGesture, { passive: false, capture: true });
    wrap.addEventListener('gestureend', preventSafariGesture, { passive: false, capture: true });

    return () => {
      if (pinchRafRef.current !== null) cancelAnimationFrame(pinchRafRef.current);
      wrap.removeEventListener('pointerdown', stopPointerPropagationWhilePinching, true);
      wrap.removeEventListener('pointermove', stopPointerPropagationWhilePinching, true);
      wrap.removeEventListener('pointerup', stopPointerPropagationWhilePinching, true);
      wrap.removeEventListener('touchstart', onTouchStart, true);
      wrap.removeEventListener('touchmove', onTouchMove, true);
      wrap.removeEventListener('touchend', finishPinch, true);
      wrap.removeEventListener('touchcancel', finishPinch, true);
      wrap.removeEventListener('gesturestart', preventSafariGesture, true);
      wrap.removeEventListener('gesturechange', preventSafariGesture, true);
      wrap.removeEventListener('gestureend', preventSafariGesture, true);
    };
  }, []);

  const performCopy = async () => {
    const c = fabricRef.current;
    const active = c?.getActiveObject();
    if (!c || !active) return;
    const cloned = await active.clone(SERIALIZE_PROPS);
    clipboardRef.current = cloned;

    let serialized: Record<string, any>[] = [];
    if (active instanceof ActiveSelection) {
      const items = active.getObjects();
      c.discardActiveObject();
      serialized = items.map((o) => o.toObject(SERIALIZE_PROPS));
      const nextSel = new ActiveSelection(items, { canvas: c });
      c.setActiveObject(nextSel);
      c.requestRenderAll();
    } else {
      serialized = [active.toObject(SERIALIZE_PROPS)];
    }
    useStudioStore.getState().setClipboardObjectsJson(serialized);
    useStudioStore.getState().notify('คัดลอกวัตถุแล้ว (สามารถวางข้ามหน้าได้)', 'info');
  };

  const performPaste = async () => {
    const c = fabricRef.current;
    if (!c) return;
    const clipObjs = useStudioStore.getState().clipboardObjectsJson;
    if (clipboardRef.current) {
      const cloned: FabricObject = await clipboardRef.current.clone(SERIALIZE_PROPS);
      cloned.set({
        left: (cloned.left ?? 0) + 24,
        top: (cloned.top ?? 0) + 24,
      });
      (cloned as any).id = undefined;
      ensureObjMeta(cloned);
      c.add(cloned);
      c.setActiveObject(cloned);
      c.requestRenderAll();
      recordMutation(c, true);
      return;
    }
    if (clipObjs.length > 0) {
      const enlivened = (await util.enlivenObjects(clipObjs)) as FabricObject[];
      const added: FabricObject[] = [];
      for (const obj of enlivened) {
        obj.set({ left: (obj.left ?? 0) + 24, top: (obj.top ?? 0) + 24 });
        (obj as any).id = undefined;
        ensureObjMeta(obj);
        c.add(obj);
        added.push(obj);
      }
      if (added.length === 1) c.setActiveObject(added[0]);
      else if (added.length > 1) c.setActiveObject(new ActiveSelection(added, { canvas: c }));
      c.requestRenderAll();
      recordMutation(c, true);
    }
  };

  const performCopyToPage = async (targetPageIdx: number) => {
    const c = fabricRef.current;
    if (!c) return;
    const objs = c.getActiveObjects();
    if (objs.length === 0) return;
    const wasMulti = objs.length > 1;
    if (wasMulti) c.discardActiveObject();
    const jsonList = objs.map((o) => o.toObject(SERIALIZE_PROPS));
    if (wasMulti) c.setActiveObject(new ActiveSelection(objs, { canvas: c }));
    c.requestRenderAll();
    useStudioStore.getState().copyObjectsToPage(targetPageIdx, jsonList);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if (e.code === 'Space' && !isInput) {
        spaceDownRef.current = true;
        return;
      }

      const c = fabricRef.current;
      if (!c) return;
      const active = c.getActiveObject();
      const isEditingText = active && (active as any).isEditing;

      if (readOnlyRef.current) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        controllerRef.current?.flushActivePage();
        void useStudioStore.getState().saveProjectNow();
        return;
      }

      if (isInput || isEditingText) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) void controllerRef.current?.redo();
        else void controllerRef.current?.undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        void controllerRef.current?.redo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) controllerRef.current?.ungroupSelection();
        else controllerRef.current?.groupSelection();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && active) {
        e.preventDefault();
        void performCopy();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        const hasClip = Boolean(clipboardRef.current || useStudioStore.getState().clipboardObjectsJson.length > 0);
        if (hasClip) {
          e.preventDefault();
          void performPaste();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && active) {
        e.preventDefault();
        void controllerRef.current?.duplicateSelected();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (active) {
          e.preventDefault();
          controllerRef.current?.deleteSelected();
        }
        return;
      }
      if (e.key === 'Escape') {
        setContextMenu(null);
        c.discardActiveObject();
        c.requestRenderAll();
        syncUiFromCanvas(c);
        return;
      }
      if (e.key.toLowerCase() === 'v' && !e.metaKey && !e.ctrlKey) {
        useStudioStore.getState().setToolMode('select');
        return;
      }
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
        useStudioStore.getState().setToolMode('pan');
        return;
      }
      if (active && !(active as any).locked && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowUp') active.set('top', (active.top ?? 0) - step);
        if (e.key === 'ArrowDown') active.set('top', (active.top ?? 0) + step);
        if (e.key === 'ArrowLeft') active.set('left', (active.left ?? 0) - step);
        if (e.key === 'ArrowRight') active.set('left', (active.left ?? 0) + step);
        active.setCoords();
        c.requestRenderAll();
        recordMutation(c, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Expose imperative controller
  useImperativeHandle(controllerRef, () => ({
    getCanvas: () => fabricRef.current,
    flushActivePage: () => {
      const c = fabricRef.current;
      if (!c) return;
      const storeZoom = useStudioStore.getState().zoom;
      c.setZoom(1);
      c.setDimensions({ width: docW, height: docH }, { cssOnly: false });
      const ser = serializeCurrent(c);
      const thumb = generateThumbnailDataUrl(c);
      applyCanvasZoom(c, docW, docH, storeZoom);
      useStudioStore.getState().syncActivePageSnapshot(
        ser.objects,
        typeof ser.rawBg === 'string' ? ser.rawBg : '#ffffff',
        thumb
      );
    },
    fitToScreen,
    addText: async (kind, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      await withUnzoomed(c, docW, docH, async () => {
        await addTextToCanvas(c, kind, pos);
      });
      recordMutation(c, true);
    },
    addElement: async (def, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      await withUnzoomed(c, docW, docH, async () => {
        await addElementToCanvas(c, def, pos);
      });
      recordMutation(c, true);
    },
    addImageUrl: async (url, name, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      try {
        await withUnzoomed(c, docW, docH, async () => {
          await addImageUrlToCanvas(c, url, name, pos);
        });
        recordMutation(c, true);
      } catch {
        useStudioStore.getState().notify('ไม่สามารถโหลดรูปภาพนี้ได้', 'error');
      }
    },
    addCustomSvg: async (svgString, name = 'Custom SVG', pos) => {
      const c = fabricRef.current;
      if (!c) return;
      try {
        await withUnzoomed(c, docW, docH, async () => {
          await addSvgStringToCanvas(c, svgString, name, pos, 240);
        });
        recordMutation(c, true);
      } catch {
        useStudioStore.getState().notify('โค้ด SVG ไม่ถูกต้องหรือไม่รองรับ', 'error');
      }
    },
    addQrCode: async (cfg, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      await withUnzoomed(c, docW, docH, async () => {
        await addQrCodeToCanvas(c, cfg, pos);
      });
      recordMutation(c, true);
    },
    updateSelectedQrCode: async (cfg) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject() as any;
      if (!c || !active || active.customKind !== 'qrcode') return;
      const pos = { x: active.left ?? 80, y: active.top ?? 80 };
      const prevAngle = active.angle ?? 0;
      const prevW = active.getScaledWidth();
      c.remove(active);
      await withUnzoomed(c, docW, docH, async () => {
        await addQrCodeToCanvas(c, cfg, pos);
        const created = c.getActiveObject();
        if (created) {
          const factor = prevW / Math.max(1, created.getScaledWidth());
          created.set({
            scaleX: (created.scaleX || 1) * factor,
            scaleY: (created.scaleY || 1) * factor,
            angle: prevAngle,
          });
          created.setCoords();
        }
      });
      recordMutation(c, true);
    },
    addChart: async (cfg, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      await withUnzoomed(c, docW, docH, async () => {
        await addLiveChartToCanvas(c, cfg, pos);
      });
      recordMutation(c, true);
    },
    updateSelectedChart: async (cfg) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject() as any;
      if (!c || !active || active.customKind !== 'chart') return;
      const pos = { x: active.left ?? 80, y: active.top ?? 80 };
      const prevAngle = active.angle ?? 0;
      const prevW = active.getScaledWidth();
      c.remove(active);
      await withUnzoomed(c, docW, docH, async () => {
        await addLiveChartToCanvas(c, cfg, pos);
        const created = c.getActiveObject();
        if (created) {
          const factor = prevW / Math.max(1, created.getScaledWidth());
          created.set({
            scaleX: (created.scaleX || 1) * factor,
            scaleY: (created.scaleY || 1) * factor,
            angle: prevAngle,
          });
          created.setCoords();
        }
      });
      recordMutation(c, true);
    },
    addTable: async (cfg, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      await withUnzoomed(c, docW, docH, async () => {
        await addLiveTableToCanvas(c, cfg, pos);
      });
      recordMutation(c, true);
    },
    updateSelectedTable: async (cfg) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject() as any;
      if (!c || !active || active.customKind !== 'table') return;
      const pos = { x: active.left ?? 80, y: active.top ?? 80 };
      const prevAngle = active.angle ?? 0;
      const prevW = active.getScaledWidth();
      c.remove(active);
      await withUnzoomed(c, docW, docH, async () => {
        await addLiveTableToCanvas(c, cfg, pos);
        const created = c.getActiveObject();
        if (created) {
          const factor = prevW / Math.max(1, created.getScaledWidth());
          created.set({
            scaleX: (created.scaleX || 1) * factor,
            scaleY: (created.scaleY || 1) * factor,
            angle: prevAngle,
          });
          created.setCoords();
        }
      });
      recordMutation(c, true);
    },
    addPhotoGrid: async (cfg, pos) => {
      const c = fabricRef.current;
      if (!c) return;
      await withUnzoomed(c, docW, docH, async () => {
        await addPhotoGridToCanvas(c, cfg, pos);
      });
      recordMutation(c, true);
    },
    updateSelectedPhotoGrid: async (cfg) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject() as any;
      if (!c || !active || active.customKind !== 'photogrid') return;
      const pos = { x: active.left ?? 60, y: active.top ?? 60 };
      const sx = active.scaleX ?? 1;
      const sy = active.scaleY ?? 1;
      const ang = active.angle ?? 0;
      c.remove(active);
      await withUnzoomed(c, docW, docH, async () => {
        await addPhotoGridToCanvas(c, cfg, pos);
        const created = c.getActiveObject();
        if (created) {
          created.set({ scaleX: sx, scaleY: sy, angle: ang });
          created.setCoords();
        }
      });
      recordMutation(c, true);
    },
    assignPhotoToGridSlot: async (slotIdx, url, name) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject() as any;
      if (!c || !active || active.customKind !== 'photogrid') return;
      const curCfg: PhotoGridConfig = active.gridConfig;
      if (!curCfg) return;
      const nextSlots = [...(curCfg.slotImages || [])];
      nextSlots[slotIdx] = { url, name };
      const nextCfg: PhotoGridConfig = { ...curCfg, slotImages: nextSlots };
      const pos = { x: active.left ?? 60, y: active.top ?? 60 };
      const sx = active.scaleX ?? 1;
      const sy = active.scaleY ?? 1;
      const ang = active.angle ?? 0;
      c.remove(active);
      await withUnzoomed(c, docW, docH, async () => {
        await addPhotoGridToCanvas(c, nextCfg, pos);
        const created = c.getActiveObject();
        if (created) {
          created.set({ scaleX: sx, scaleY: sy, angle: ang });
          created.setCoords();
        }
      });
      recordMutation(c, true);
    },
    recolorSelectedSvg: (oldHex, newHex) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      replaceSvgColor(active, oldHex, newHex);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSolidBackground: (color) => {
      const c = fabricRef.current;
      if (!c) return;
      c.backgroundImage = undefined;
      c.backgroundColor = color;
      c.requestRenderAll();
      useStudioStore.getState().setActivePageBackground(color);
      recordMutation(c, true);
    },
    setGradientBackground: (start, end, angle) => {
      const c = fabricRef.current;
      if (!c) return;
      c.backgroundImage = undefined;
      void withUnzoomed(c, docW, docH, async () => {
        applyGradientBackground(c, start, end, angle);
      });
      recordMutation(c, true);
    },
    setImageBackground: async (url) => {
      const c = fabricRef.current;
      if (!c) return;
      try {
        const img = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
        const scale = Math.max(docW / (img.width || 1), docH / (img.height || 1));
        img.set({ scaleX: scale, scaleY: scale, originX: 'left', originY: 'top', left: 0, top: 0 });
        c.backgroundImage = img;
        c.requestRenderAll();
        recordMutation(c, true);
      } catch {
        useStudioStore.getState().notify('ตั้งค่าภาพพื้นหลังไม่สำเร็จ', 'error');
      }
    },
    applyTemplatePage: async (bg, objects) => {
      const c = fabricRef.current;
      if (!c) return;
      isRestoringRef.current = true;
      try {
        await withUnzoomed(c, docW, docH, async () => {
          await c.loadFromJSON({ version: '7.0.0', objects, background: bg || '#ffffff' });
          c.getObjects().forEach((o) => ensureObjMeta(o));
        });
        c.requestRenderAll();
      } finally {
        isRestoringRef.current = false;
      }
      recordMutation(c, true);
    },
    insertAiLayout: (elements, background) => {
      const c = fabricRef.current;
      if (!c) return;
      void withUnzoomed(c, docW, docH, async () => {
        insertAiElements(c, elements, background);
      });
      recordMutation(c, true);
    },
    applyPalette: (palette) => {
      const c = fabricRef.current;
      if (!c) return;
      c.backgroundColor = palette.colors.bg;
      c.getObjects().forEach((o) => {
        const t = String(o.type || '').toLowerCase();
        if (t.includes('text')) {
          o.set('fill', palette.colors.text);
        } else if (t === 'rect' || t === 'circle' || t === 'triangle' || t === 'polygon') {
          o.set('fill', palette.colors.accent);
        } else if (t === 'line') {
          o.set('stroke', palette.colors.muted);
        }
      });
      c.requestRenderAll();
      recordMutation(c, true);
    },
    autoArrange: (mode) => {
      const c = fabricRef.current;
      if (!c) return;
      const objs = c.getObjects().filter((o) => !(o as any).locked);
      if (objs.length === 0) return;
      const margin = 48;
      const gap = 24;
      if (mode === 'grid') {
        const cols = Math.ceil(Math.sqrt(objs.length));
        const cellW = (docW - margin * 2 - gap * (cols - 1)) / cols;
        const rows = Math.ceil(objs.length / cols);
        const cellH = (docH - margin * 2 - gap * (rows - 1)) / rows;
        objs.forEach((o, i) => {
          const r = Math.floor(i / cols);
          const col = i % cols;
          const bw = o.getScaledWidth();
          const bh = o.getScaledHeight();
          o.set({
            left: margin + col * (cellW + gap) + Math.max(0, (cellW - bw) / 2),
            top: margin + r * (cellH + gap) + Math.max(0, (cellH - bh) / 2),
          });
          o.setCoords();
        });
      } else if (mode === 'row') {
        let cursorX = margin;
        objs.forEach((o) => {
          o.set({ left: cursorX, top: (docH - o.getScaledHeight()) / 2 });
          o.setCoords();
          cursorX += o.getScaledWidth() + gap;
        });
      } else {
        let cursorY = margin;
        objs.forEach((o) => {
          o.set({ left: (docW - o.getScaledWidth()) / 2, top: cursorY });
          o.setCoords();
          cursorY += o.getScaledHeight() + gap;
        });
      }
      c.requestRenderAll();
      recordMutation(c, true);
    },
    updateSelectedProp: (patch) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      if ('widthTarget' in patch) {
        const w = Math.max(4, Number(patch.widthTarget) || 100);
        active.set('scaleX', w / Math.max(1, active.width || 1));
        delete patch.widthTarget;
      }
      if ('heightTarget' in patch) {
        const h = Math.max(4, Number(patch.heightTarget) || 100);
        active.set('scaleY', h / Math.max(1, active.height || 1));
        delete patch.heightTarget;
      }
      if ('customName' in patch) {
        (active as any).customName = patch.customName;
        delete patch.customName;
      }
      if ('rx' in patch) {
        active.set({ rx: Number(patch.rx) || 0, ry: Number(patch.rx) || 0 } as any);
        delete patch.rx;
      }
      active.set(patch);
      active.setCoords();
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSelectedBlendMode: (mode) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      (active as any).globalCompositeOperation = mode;
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSelectedCurve: (amount) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      applyCurvedText(active, amount);
      active.setCoords();
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSelectedTextEffect: (effect) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject() as any;
      if (!c || !active) return;
      const curFill = colorToHex(active.fill, '#09090b');
      const fSize = Number(active.fontSize || 32);
      const sw = Math.max(2, Math.round(fSize / 15));
      if (effect === 'none') {
        active.set({ shadow: null, stroke: undefined, strokeWidth: 0 });
        if (active.fill === 'transparent') active.set('fill', '#09090b');
      } else if (effect === 'shadow') {
        active.set({
          strokeWidth: 0,
          shadow: new Shadow({ color: 'rgba(0,0,0,0.35)', blur: 10, offsetX: 3, offsetY: 5 }),
        });
      } else if (effect === 'lift') {
        active.set({
          strokeWidth: 0,
          shadow: new Shadow({ color: 'rgba(0,0,0,0.48)', blur: 22, offsetX: 0, offsetY: 10 }),
        });
      } else if (effect === 'outline') {
        active.set({ stroke: '#ffffff', strokeWidth: sw, shadow: null });
      } else if (effect === 'hollow') {
        const strokeCol = curFill === '#ffffff' ? '#09090b' : curFill;
        active.set({ fill: 'transparent', stroke: strokeCol, strokeWidth: sw, shadow: null });
      } else if (effect === 'neon') {
        const glowCol = curFill === '#09090b' ? '#38bdf8' : curFill;
        active.set({
          strokeWidth: 0,
          shadow: new Shadow({ color: glowCol, blur: 20, offsetX: 0, offsetY: 0 }),
        });
      } else if (effect === 'echo') {
        active.set({
          strokeWidth: 0,
          shadow: new Shadow({ color: `${curFill}66`, blur: 0, offsetX: 6, offsetY: 6 }),
        });
      }
      active.textEffect = effect;
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSelectedGradientFill: (start, end, angle, kind) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      applyGradientFill(active, start, end, angle, kind);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSelectedShadow: (enabled, color, blur, offsetX, offsetY) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      setObjectShadow(active, enabled, color, blur, offsetX, offsetY);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    updateSelectedImageFilters: (opts) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !(active instanceof FabricImage)) return;
      applyImageFilters(active, opts);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    setSelectedImageMask: (shape, focalX = 0, focalY = 0, scale = 1) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !(active instanceof FabricImage)) return;
      applyImageMask(active, shape, focalX, focalY, scale);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    replaceSelectedImageFromUrl: async (url, name) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !(active instanceof FabricImage)) return;
      try {
        const targetW = active.getScaledWidth();
        const newImg = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
        const scale = targetW / Math.max(1, newImg.width || 1);
        newImg.set({
          left: active.left,
          top: active.top,
          scaleX: scale,
          scaleY: scale,
          angle: active.angle,
          originX: active.originX,
          originY: active.originY,
        });
        ensureObjMeta(newImg, name || (active as any).customName || 'รูปภาพ');
        c.remove(active);
        c.add(newImg);
        c.setActiveObject(newImg);
        c.requestRenderAll();
        recordMutation(c, true);
      } catch {
        useStudioStore.getState().notify('เปลี่ยนรูปภาพไม่สำเร็จ', 'error');
      }
    },
    removeSelectedImageBg: async () => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !(active instanceof FabricImage)) return;
      const store = useStudioStore.getState();
      try {
        store.notify('กำลังลบพื้นหลังรูปภาพ...', 'info');
        const srcDataUrl = active.toDataURL({ format: 'png' });
        const res = await designApi.removeBg(srcDataUrl, 36);
        const newImg = await FabricImage.fromURL(res.dataUrl, { crossOrigin: 'anonymous' });
        newImg.set({
          left: active.left,
          top: active.top,
          scaleX: active.scaleX,
          scaleY: active.scaleY,
          angle: active.angle,
          originX: active.originX,
          originY: active.originY,
        });
        ensureObjMeta(newImg, `${(active as any).customName || 'รูปภาพ'} (ไม่มีพื้นหลัง)`);
        c.remove(active);
        c.add(newImg);
        c.setActiveObject(newImg);
        c.requestRenderAll();
        recordMutation(c, true);
        store.notify('ลบพื้นหลังเรียบร้อยแล้ว', 'success');
      } catch (err) {
        store.notify(err instanceof Error ? err.message : 'ลบพื้นหลังไม่สำเร็จ', 'error');
      }
    },
    openCropModal: () => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!(active instanceof FabricImage)) return;
      const src = active.getSrc();
      setCropState({ src, ratio: 'free', x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
    },
    align: (dir) => {
      const c = fabricRef.current;
      if (!c) return;
      void withUnzoomed(c, docW, docH, async () => {
        alignActiveObjects(c, dir);
      });
      recordMutation(c, true);
    },
    distribute: (axis) => {
      const c = fabricRef.current;
      if (!c) return;
      void withUnzoomed(c, docW, docH, async () => {
        distributeActiveObjects(c, axis);
      });
      recordMutation(c, true);
    },
    stackOrder: (action) => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      if (action === 'front') c.bringObjectToFront(active);
      if (action === 'forward') c.bringObjectForward(active);
      if (action === 'backward') c.sendObjectBackwards(active);
      if (action === 'back') c.sendObjectToBack(active);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    groupSelection: () => {
      const c = fabricRef.current;
      if (!c) return;
      if (ensureGroupFromSelection(c)) recordMutation(c, true);
    },
    ungroupSelection: () => {
      const c = fabricRef.current;
      if (!c) return;
      if (ungroupSelection(c)) recordMutation(c, true);
    },
    copySelectedToClipboard: performCopy,
    pasteClipboard: performPaste,
    copySelectedToPage: performCopyToPage,
    duplicateSelected: async () => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      const cloned = await active.clone(SERIALIZE_PROPS);
      cloned.set({ left: (cloned.left ?? 0) + 24, top: (cloned.top ?? 0) + 24 });
      (cloned as any).id = undefined;
      ensureObjMeta(cloned);
      c.add(cloned);
      c.setActiveObject(cloned);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    deleteSelected: () => {
      const c = fabricRef.current;
      if (!c) return;
      const objs = c.getActiveObjects();
      if (objs.length === 0) return;
      objs.forEach((o) => c.remove(o));
      c.discardActiveObject();
      c.requestRenderAll();
      recordMutation(c, true);
    },
    toggleLockSelected: () => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      applyLockProps(active, !(active as any).locked);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    toggleVisibilitySelected: () => {
      const c = fabricRef.current;
      const active = c?.getActiveObject();
      if (!c || !active) return;
      active.set('visible', active.visible === false);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    insertReusableComponent: async (objJson) => {
      const c = fabricRef.current;
      if (!c) return;
      const enlivened = (await util.enlivenObjects([objJson])) as FabricObject[];
      for (const obj of enlivened) {
        (obj as any).id = undefined;
        obj.set({ left: docW / 2 - (obj.getScaledWidth() / 2), top: docH / 2 - (obj.getScaledHeight() / 2) });
        ensureObjMeta(obj);
        c.add(obj);
        c.setActiveObject(obj);
      }
      c.requestRenderAll();
      recordMutation(c, true);
    },
    selectLayerById: (id) => {
      const c = fabricRef.current;
      if (!c) return;
      const obj = findById(c, id);
      if (obj) {
        c.setActiveObject(obj);
        c.requestRenderAll();
        syncUiFromCanvas(c);
      }
    },
    renameLayer: (id, name) => {
      const c = fabricRef.current;
      if (!c) return;
      const obj = findById(c, id);
      if (obj) {
        (obj as any).customName = name;
        recordMutation(c, false);
      }
    },
    toggleLayerVisibility: (id) => {
      const c = fabricRef.current;
      if (!c) return;
      const obj = findById(c, id);
      if (obj) {
        obj.set('visible', obj.visible === false);
        c.requestRenderAll();
        recordMutation(c, true);
      }
    },
    toggleLayerLock: (id) => {
      const c = fabricRef.current;
      if (!c) return;
      const obj = findById(c, id);
      if (obj) {
        applyLockProps(obj, !(obj as any).locked);
        c.requestRenderAll();
        recordMutation(c, true);
      }
    },
    deleteLayerById: (id) => {
      const c = fabricRef.current;
      if (!c) return;
      const obj = findById(c, id);
      if (obj) {
        c.remove(obj);
        c.discardActiveObject();
        c.requestRenderAll();
        recordMutation(c, true);
      }
    },
    moveLayerToIndex: (id, toIdx) => {
      const c = fabricRef.current;
      if (!c) return;
      const obj = findById(c, id);
      if (!obj) return;
      const clamped = Math.max(0, Math.min(c.getObjects().length - 1, toIdx));
      c.moveObjectTo(obj, clamped);
      c.requestRenderAll();
      recordMutation(c, true);
    },
    undo: async () => {
      const c = fabricRef.current;
      if (!c) return;
      const cur = serializeCurrent(c).fullJson;
      const prev = useStudioStore.getState().popUndo(cur);
      if (!prev) return;
      isRestoringRef.current = true;
      try {
        await c.loadFromJSON(JSON.parse(prev));
        c.requestRenderAll();
        syncUiFromCanvas(c);
        scheduleAutosave(c);
      } finally {
        isRestoringRef.current = false;
      }
    },
    redo: async () => {
      const c = fabricRef.current;
      if (!c) return;
      const cur = serializeCurrent(c).fullJson;
      const next = useStudioStore.getState().popRedo(cur);
      if (!next) return;
      isRestoringRef.current = true;
      try {
        await c.loadFromJSON(JSON.parse(next));
        c.requestRenderAll();
        syncUiFromCanvas(c);
        scheduleAutosave(c);
      } finally {
        isRestoringRef.current = false;
      }
    },
    runExport: async (options) => {
      const c = fabricRef.current;
      const st = useStudioStore.getState();
      if (!c || !st.activeProject) return;
      try {
        c.setZoom(1);
        c.setDimensions({ width: docW, height: docH }, { cssOnly: false });
        const name = await executeExport({
          canvas: c,
          project: st.activeProject,
          pages: st.pages,
          activePageIndex: st.activePageIndex,
          width: docW,
          height: docH,
          options,
        });
        applyCanvasZoom(c, docW, docH, st.zoom);
        st.notify(`ส่งออก "${name}" สำเร็จแล้ว`, 'success');
      } catch (err) {
        applyCanvasZoom(c, docW, docH, st.zoom);
        st.notify(err instanceof Error ? err.message : 'ส่งออกไฟล์ไม่สำเร็จ', 'error');
      }
    },
  }));

  const applyCrop = async () => {
    const c = fabricRef.current;
    const active = c?.getActiveObject();
    if (!c || !(active instanceof FabricImage) || !cropState) {
      setCropState(null);
      return;
    }
    const iw = active.width || 100;
    const ih = active.height || 100;
    active.set({
      cropX: Math.round(cropState.x * iw),
      cropY: Math.round(cropState.y * ih),
      width: Math.max(20, Math.round(cropState.w * iw)),
      height: Math.max(20, Math.round(cropState.h * ih)),
    });
    active.setCoords();
    c.requestRenderAll();
    recordMutation(c, true);
    setCropState(null);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!fabricRef.current || readOnlyRef.current) return;
    const rect = canvasElRef.current?.getBoundingClientRect();
    const pos = rect
      ? {
          x: Math.max(0, (e.clientX - rect.left) / zoom),
          y: Math.max(0, (e.clientY - rect.top) / zoom),
        }
      : undefined;

    const raw = e.dataTransfer.getData('application/x-edms-design');
    if (raw) {
      try {
        const payload = JSON.parse(raw);
        if (payload.type === 'text') await controllerRef.current?.addText(payload.kind, pos);
        if (payload.type === 'element') await controllerRef.current?.addElement(payload.def, pos);
        if (payload.type === 'image') await controllerRef.current?.addImageUrl(payload.url, payload.name, pos);
        if (payload.type === 'svg') await controllerRef.current?.addCustomSvg(payload.svg, payload.name, pos);
      } catch {}
      return;
    }

    const files = Array.from(e.dataTransfer.files || []);
    for (const file of files.slice(0, 5)) {
      if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
        try {
          const svgTxt = await readFileAsText(file);
          await controllerRef.current?.addCustomSvg(svgTxt, file.name.replace(/\.svg$/i, ''), pos);
        } catch {}
      } else if (file.type.startsWith('image/')) {
        const uploaded = await useStudioStore.getState().uploadAsset(file);
        if (uploaded) await controllerRef.current?.addImageUrl(uploaded.url, uploaded.name, pos);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      useStudioStore.getState().setZoom(zoom + delta);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (pinchRef.current.active || suppressTouchPointerRef.current) return;
    if (e.pointerType !== 'touch' && (toolMode === 'pan' || spaceDownRef.current) && containerRef.current) {
      panStateRef.current = {
        panning: true,
        x: e.clientX,
        y: e.clientY,
        scrollL: containerRef.current.scrollLeft,
        scrollT: containerRef.current.scrollTop,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pinchRef.current.active || suppressTouchPointerRef.current) return;
    if (panStateRef.current.panning && containerRef.current) {
      containerRef.current.scrollLeft = panStateRef.current.scrollL - (e.clientX - panStateRef.current.x);
      containerRef.current.scrollTop = panStateRef.current.scrollT - (e.clientY - panStateRef.current.y);
      return;
    }
    const rect = canvasElRef.current?.getBoundingClientRect();
    if (rect) {
      const cx = (e.clientX - rect.left) / zoom;
      const cy = (e.clientY - rect.top) / zoom;
      if (cx >= 0 && cy >= 0 && cx <= docW && cy <= docH) {
        collabClient.sendCursor(cx, cy, activePageIndex);
      }
    }
  };

  const handlePointerUp = () => {
    panStateRef.current.panning = false;
    isInteractingRef.current = false;
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const c = fabricRef.current;
    if (c) {
      try {
        const hit = (c as any).findTarget?.(e.nativeEvent);
        if (hit && hit !== c.getActiveObject()) {
          c.setActiveObject(hit);
          c.requestRenderAll();
          syncUiFromCanvas(c);
        }
      } catch {}
    }
    setContextMenu({
      x: Math.min(window.innerWidth - 220, Math.max(8, e.clientX)),
      y: Math.min(window.innerHeight - 300, Math.max(8, e.clientY)),
      showPages: false,
    });
  };

  // Ruler tick generator helper
  const unitFactor = UNIT_PX_PER[rulerUnit] || 1;
  const rawStepDoc = rulerUnit === 'px' ? (zoom < 0.4 ? 200 : zoom < 0.8 ? 100 : 50) : unitFactor * (rulerUnit === 'in' ? 1 : rulerUnit === 'cm' ? 2 : 20);
  const tickStepDoc = Math.max(10, rawStepDoc);
  const xTicks: Array<{ docX: number; label: string }> = [];
  for (let d = 0; d <= docW + 0.01; d += tickStepDoc) {
    const val = d / unitFactor;
    xTicks.push({ docX: d, label: rulerUnit === 'px' ? String(Math.round(val)) : val.toFixed(1).replace(/\.0$/, '') });
  }
  const yTicks: Array<{ docY: number; label: string }> = [];
  for (let d = 0; d <= docH + 0.01; d += tickStepDoc) {
    const val = d / unitFactor;
    yTicks.push({ docY: d, label: rulerUnit === 'px' ? String(Math.round(val)) : val.toFixed(1).replace(/\.0$/, '') });
  }

  const cycleRulerUnit = () => {
    const order = ['px', 'cm', 'mm', 'in'] as const;
    const idx = order.indexOf(rulerUnit);
    setRulerUnit(order[(idx + 1) % order.length]);
  };

  const hasClipboard = Boolean(clipboardRef.current || useStudioStore.getState().clipboardObjectsJson.length > 0);

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden bg-zinc-100 dark:bg-zinc-900/90">
      {/* Horizontal Ruler */}
      {showRulers && (
        <div className="h-[22px] shrink-0 flex border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 select-none z-10">
          <button
            type="button"
            onClick={cycleRulerUnit}
            className="w-[22px] h-[22px] shrink-0 border-r border-zinc-200 dark:border-zinc-800 text-[9px] font-semibold uppercase text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 flex items-center justify-center"
            title="คลิกเพื่อเปลี่ยนหน่วยไม้บรรทัด (px / cm / mm / in)"
          >
            {rulerUnit}
          </button>
          <div
            onClick={(e) => {
              if (readOnly) return;
              const box = canvasBoxRef.current;
              if (!box) return;
              const docX = (e.clientX - box.getBoundingClientRect().left) / zoom;
              if (docX >= 0 && docX <= docW) addManualGuide('x', docX);
            }}
            className="flex-1 relative overflow-hidden cursor-crosshair"
            title="คลิกบนไม้บรรทัดเพื่อเพิ่มเส้นไกด์แนวตั้ง"
          >
            {xTicks.map((t) => {
              const px = rulerMetrics.offsetX + t.docX * zoom;
              if (px < -30 || px > rulerMetrics.vpW + 30) return null;
              return (
                <div key={t.docX} className="absolute top-0 bottom-0 border-l border-zinc-300 dark:border-zinc-700" style={{ left: px }}>
                  <span className="ml-0.5 text-[9px] text-zinc-500 tabular-nums leading-none">{t.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 min-h-0 flex relative overflow-hidden">
        {/* Vertical Ruler */}
        {showRulers && (
          <div
            onClick={(e) => {
              if (readOnly) return;
              const box = canvasBoxRef.current;
              if (!box) return;
              const docY = (e.clientY - box.getBoundingClientRect().top) / zoom;
              if (docY >= 0 && docY <= docH) addManualGuide('y', docY);
            }}
            className="w-[22px] shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 relative overflow-hidden select-none cursor-crosshair z-10"
            title="คลิกบนไม้บรรทัดเพื่อเพิ่มเส้นไกด์แนวนอน"
          >
            {yTicks.map((t) => {
              const py = rulerMetrics.offsetY + t.docY * zoom;
              if (py < -30 || py > rulerMetrics.vpH + 30) return null;
              return (
                <div key={t.docY} className="absolute left-0 right-0 border-t border-zinc-300 dark:border-zinc-700" style={{ top: py }}>
                  <span
                    className="block text-[9px] text-zinc-500 tabular-nums leading-none pl-0.5 pt-0.5 origin-top-left"
                    style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                  >
                    {t.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Scrollable Canvas Stage */}
        <div
          ref={containerRef}
          onWheel={handleWheel}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`flex-1 min-w-0 min-h-0 overflow-auto studio-scroll studio-touch-canvas relative ${
            isPinching ? 'studio-pinching' : ''
          } ${toolMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : ''} ${
            dragOver ? 'ring-2 ring-inset ring-zinc-900 dark:ring-zinc-100' : ''
          }`}
        >
          {pinchPercent !== null && (
            <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3 py-1 rounded-full bg-zinc-900/85 dark:bg-zinc-100/90 text-white dark:text-zinc-900 text-xs font-semibold tabular-nums shadow-lg backdrop-blur-sm">
              {pinchPercent}%
            </div>
          )}
          <div className="min-w-full min-h-full w-max h-max flex items-center justify-center p-10">
            <div
              ref={canvasBoxRef}
              onContextMenu={handleContextMenu}
              className={`relative shrink-0 shadow-lg ${toolMode === 'pan' ? 'pointer-events-none' : ''}`}
              style={{ width: docW * zoom, height: docH * zoom }}
            >
              <canvas ref={canvasElRef} />

              {/* Grid overlay */}
              {showGrid && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(24,24,27,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,24,27,0.09) 1px, transparent 1px)',
                    backgroundSize: `${Math.max(8, gridSize * zoom)}px ${Math.max(8, gridSize * zoom)}px`,
                  }}
                />
              )}

              {/* Persistent Manual Guides */}
              {manualGuides.map((g) =>
                g.axis === 'x' ? (
                  <div
                    key={g.id}
                    onPointerDown={(e) => {
                      if (readOnly) return;
                      e.stopPropagation();
                      setDraggingGuideId(g.id);
                    }}
                    onDoubleClick={(e) => {
                      if (readOnly) return;
                      e.stopPropagation();
                      removeManualGuide(g.id);
                    }}
                    title="ลากเพื่อปรับตำแหน่ง · ดับเบิลคลิกเพื่อลบเส้นไกด์"
                    className="group absolute top-0 bottom-0 w-2 -ml-1 cursor-ew-resize z-20 flex justify-center"
                    style={{ left: g.pos * zoom }}
                  >
                    <div className="w-px h-full bg-sky-500/80 group-hover:bg-sky-600" />
                  </div>
                ) : (
                  <div
                    key={g.id}
                    onPointerDown={(e) => {
                      if (readOnly) return;
                      e.stopPropagation();
                      setDraggingGuideId(g.id);
                    }}
                    onDoubleClick={(e) => {
                      if (readOnly) return;
                      e.stopPropagation();
                      removeManualGuide(g.id);
                    }}
                    title="ลากเพื่อปรับตำแหน่ง · ดับเบิลคลิกเพื่อลบเส้นไกด์"
                    className="group absolute left-0 right-0 h-2 -mt-1 cursor-ns-resize z-20 flex items-center"
                    style={{ top: g.pos * zoom }}
                  >
                    <div className="h-px w-full bg-sky-500/80 group-hover:bg-sky-600" />
                  </div>
                )
              )}

              {/* Smart Alignment Guides */}
              {guides.map((g, i) =>
                g.axis === 'x' ? (
                  <div
                    key={i}
                    className="pointer-events-none absolute top-0 bottom-0 w-px bg-rose-500 z-20"
                    style={{ left: g.pos * zoom }}
                  />
                ) : (
                  <div
                    key={i}
                    className="pointer-events-none absolute left-0 right-0 h-px bg-rose-500 z-20"
                    style={{ top: g.pos * zoom }}
                  />
                )
              )}

              {/* Floating Quick-Action Bar near selected object */}
              {selectedProps && !readOnly && !isInteractingRef.current && toolMode !== 'pan' && (
                <div
                  className="absolute z-30 flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-700 shadow-lg backdrop-blur-sm"
                  style={{
                    left: Math.max(4, Math.min(docW * zoom - 240, (selectedProps.left + selectedProps.width / 2) * zoom - 110)),
                    top: selectedProps.top * zoom > 46 ? selectedProps.top * zoom - 40 : Math.min(docH * zoom - 36, (selectedProps.top + selectedProps.height) * zoom + 8),
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void performCopy()}
                    className="p-1.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    title="คัดลอก (Ctrl+C)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void controllerRef.current?.duplicateSelected()}
                    className="p-1.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    title="ทำสำเนา (Ctrl+D)"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                  </button>
                  {pages.length > 1 && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setQuickCopyPagesOpen((v) => !v)}
                        className="p-1.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        title="คัดลอกไปหน้าอื่น"
                      >
                        <CornerUpRight className="w-3.5 h-3.5" />
                      </button>
                      {quickCopyPagesOpen && (
                        <div className="absolute left-0 top-full mt-1 w-36 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl py-1 z-40">
                          <div className="px-2 py-1 text-[10px] font-medium text-zinc-500">คัดลอกไปหน้า</div>
                          {pages.map((p, idx) =>
                            idx === activePageIndex ? null : (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setQuickCopyPagesOpen(false);
                                  void performCopyToPage(idx);
                                }}
                                className="w-full text-left px-2.5 py-1 text-[11px] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 truncate"
                              >
                                หน้า {idx + 1}: {p.name}
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.toggleLockSelected()}
                    className={`p-1.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 ${selectedProps.locked ? 'text-amber-600' : 'text-zinc-600 dark:text-zinc-300'}`}
                    title={selectedProps.locked ? 'ปลดล็อก' : 'ล็อก'}
                  >
                    {selectedProps.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.stackOrder('forward')}
                    className="p-1.5 rounded text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    title="เลื่อนขึ้น 1 ชั้น"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.deleteSelected()}
                    className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                    title="ลบ (Delete)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Real-time Collaborator Cursors */}
              {Object.values(remoteCursors)
                .filter((rc) => rc.pageIndex === activePageIndex && Date.now() - rc.updatedAt < 10_000)
                .map((rc) => (
                  <div
                    key={rc.clientId}
                    className="pointer-events-none absolute z-30 transition-transform duration-75"
                    style={{
                      transform: `translate(${rc.x * zoom}px, ${rc.y * zoom}px)`,
                      left: 0,
                      top: 0,
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="drop-shadow">
                      <path d="M1 1L6 14L8.2 8.2L14 6L1 1Z" fill={rc.color} stroke="#ffffff" strokeWidth="1.2" />
                    </svg>
                    <span
                      className="ml-3 -mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-medium text-white shadow whitespace-nowrap"
                      style={{ backgroundColor: rc.color }}
                    >
                      {rc.name}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          data-studio-ctx-menu="true"
          className="fixed z-[120] w-52 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl py-1.5 text-xs"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {selectedProps && (
            <>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  void performCopy();
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <span className="flex items-center gap-2"><Copy className="w-3.5 h-3.5" /> คัดลอก</span>
                <span className="text-[10px] text-zinc-400">Ctrl+C</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={!hasClipboard}
            onClick={() => {
              setContextMenu(null);
              void performPaste();
            }}
            className="w-full flex items-center justify-between px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40"
          >
            <span className="flex items-center gap-2"><ClipboardPaste className="w-3.5 h-3.5" /> วาง</span>
            <span className="text-[10px] text-zinc-400">Ctrl+V</span>
          </button>
          {selectedProps && (
            <>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  void controllerRef.current?.duplicateSelected();
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <span className="flex items-center gap-2"><CopyPlus className="w-3.5 h-3.5" /> ทำสำเนา</span>
                <span className="text-[10px] text-zinc-400">Ctrl+D</span>
              </button>

              {pages.length > 1 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setContextMenu((m) => (m ? { ...m, showPages: !m.showPages } : null))}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <span className="flex items-center gap-2"><CornerUpRight className="w-3.5 h-3.5" /> คัดลอกไปหน้าอื่น</span>
                    <span className="text-[10px] text-zinc-400">▸</span>
                  </button>
                  {contextMenu.showPages && (
                    <div className="border-t border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 py-1 max-h-36 overflow-y-auto">
                      {pages.map((p, idx) =>
                        idx === activePageIndex ? null : (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setContextMenu(null);
                              void performCopyToPage(idx);
                            }}
                            className="w-full text-left px-5 py-1 text-[11px] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 truncate"
                          >
                            หน้า {idx + 1}: {p.name}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
              {selectedProps.isActiveSelection && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    controllerRef.current?.groupSelection();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <GroupIcon className="w-3.5 h-3.5" /> รวมกลุ่ม (Group)
                </button>
              )}
              {selectedProps.isGroup && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    controllerRef.current?.ungroupSelection();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <Ungroup className="w-3.5 h-3.5" /> แยกกลุ่ม (Ungroup)
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  controllerRef.current?.stackOrder('front');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <ArrowUpToLine className="w-3.5 h-3.5" /> นำมาหน้าสุด
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  controllerRef.current?.stackOrder('back');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" /> ส่งไปหลังสุด
              </button>
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  controllerRef.current?.toggleLockSelected();
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                {selectedProps.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {selectedProps.locked ? 'ปลดล็อกวัตถุ' : 'ล็อกวัตถุ'}
              </button>
              <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  controllerRef.current?.deleteSelected();
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <span className="flex items-center gap-2"><Trash2 className="w-3.5 h-3.5" /> ลบวัตถุ</span>
                <span className="text-[10px] opacity-60">Del</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Interactive Crop Modal */}
      {cropState && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Crop className="w-4 h-4" />
                ครอปรูปภาพ
              </div>
              <button type="button" onClick={() => setCropState(null)} className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-900">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative bg-zinc-900 rounded-lg overflow-hidden flex items-center justify-center h-60">
                <img src={cropState.src} alt="" className="max-w-full max-h-full object-contain opacity-45" />
                <div
                  className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] pointer-events-none"
                  style={{
                    left: `${cropState.x * 100}%`,
                    top: `${cropState.y * 100}%`,
                    width: `${cropState.w * 100}%`,
                    height: `${cropState.h * 100}%`,
                  }}
                />
              </div>
              <div className="flex gap-1.5">
                {[
                  { id: 'free', label: 'อิสระ', x: 0.1, y: 0.1, w: 0.8, h: 0.8 },
                  { id: '1:1', label: '1:1', x: 0.15, y: 0.15, w: 0.7, h: 0.7 },
                  { id: '4:3', label: '4:3', x: 0.08, y: 0.18, w: 0.84, h: 0.64 },
                  { id: '16:9', label: '16:9', x: 0.05, y: 0.22, w: 0.9, h: 0.56 },
                  { id: 'reset', label: 'เต็มภาพ', x: 0, y: 0, w: 1, h: 1 },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setCropState((s) => (s ? { ...s, ratio: r.id, x: r.x, y: r.y, w: r.w, h: r.h } : null))}
                    className={`flex-1 py-1 text-[11px] font-medium rounded border ${
                      cropState.ratio === r.id
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <label>
                  ซ้าย ({Math.round(cropState.x * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.02}
                    value={cropState.x}
                    onChange={(e) => {
                      const x = Number(e.target.value);
                      setCropState((s) => (s ? { ...s, x, w: Math.min(s.w, 1 - x) } : null));
                    }}
                    className="studio-range mt-1"
                  />
                </label>
                <label>
                  บน ({Math.round(cropState.y * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.02}
                    value={cropState.y}
                    onChange={(e) => {
                      const y = Number(e.target.value);
                      setCropState((s) => (s ? { ...s, y, h: Math.min(s.h, 1 - y) } : null));
                    }}
                    className="studio-range mt-1"
                  />
                </label>
                <label>
                  กว้าง ({Math.round(cropState.w * 100)}%)
                  <input
                    type="range"
                    min={0.2}
                    max={1 - cropState.x}
                    step={0.02}
                    value={cropState.w}
                    onChange={(e) => setCropState((s) => (s ? { ...s, w: Number(e.target.value) } : null))}
                    className="studio-range mt-1"
                  />
                </label>
                <label>
                  สูง ({Math.round(cropState.h * 100)}%)
                  <input
                    type="range"
                    min={0.2}
                    max={1 - cropState.y}
                    step={0.02}
                    value={cropState.h}
                    onChange={(e) => setCropState((s) => (s ? { ...s, h: Number(e.target.value) } : null))}
                    className="studio-range mt-1"
                  />
                </label>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
              <button type="button" onClick={() => setCropState(null)} className="px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800">
                ยกเลิก
              </button>
              <button type="button" onClick={() => void applyCrop()} className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900">
                <Check className="w-3.5 h-3.5" />
                ใช้การครอป
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function applyCanvasZoom(c: FabricCanvas, docW: number, docH: number, zoom: number) {
  const dpr = typeof window !== 'undefined' ? Math.min(3, Math.max(1, window.devicePixelRatio || 1)) : 1;
  const maxBackingPixels = 10_000_000;
  const desiredPixels = docW * zoom * docH * zoom * dpr * dpr;
  const backingRatio = desiredPixels > maxBackingPixels ? Math.sqrt(maxBackingPixels / desiredPixels) : 1;
  const renderScale = zoom * backingRatio;

  c.setDimensions({ width: docW * renderScale, height: docH * renderScale }, { cssOnly: false });
  c.setZoom(renderScale);
  if (backingRatio < 0.999) {
    c.setDimensions({ width: docW * zoom, height: docH * zoom }, { cssOnly: true });
  }
  c.requestRenderAll();
}

async function withUnzoomed(c: FabricCanvas, docW: number, docH: number, fn: () => Promise<void>) {
  const storeZoom = useStudioStore.getState().zoom;
  c.setZoom(1);
  c.setDimensions({ width: docW, height: docH }, { cssOnly: false });
  try {
    await fn();
  } finally {
    applyCanvasZoom(c, docW, docH, storeZoom);
  }
}

export { ActiveSelection, util };
