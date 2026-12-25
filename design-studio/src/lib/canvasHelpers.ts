import {
  ActiveSelection,
  Canvas as FabricCanvas,
  Circle,
  FabricImage,
  FabricObject,
  Gradient,
  Group,
  Line,
  Path,
  Polygon,
  Rect,
  Shadow,
  Textbox,
  Triangle,
  filters,
  loadSVGFromString,
  util,
} from 'fabric';
import type {
  AiLayoutElement,
  BlendMode,
  ChartConfig,
  LayerItem,
  PhotoGridConfig,
  QrConfig,
  SelectedObjectProps,
  TableConfig,
} from '../types';
import { buildPatternSvg, type ElementDef } from './constants';
import {
  DEFAULT_CHART_CONFIG,
  DEFAULT_QR_CONFIG,
  DEFAULT_TABLE_CONFIG,
  buildPhotoGridGroup,
  extractSvgColors,
  generateChartSvg,
  generateQrSvg,
  generateTableSvg,
  sanitizeSvgString,
} from './elementGenerators';
import { fixMojibake } from './stringUtils';

export const SERIALIZE_PROPS = [
  'id',
  'customName',
  'locked',
  'maskShape',
  'maskFocalX',
  'maskFocalY',
  'maskScale',
  'assetId',
  'globalCompositeOperation',
  'customKind',
  'qrConfig',
  'chartConfig',
  'tableConfig',
  'gridConfig',
  'slotIndex',
  'textEffect',
  'curveAmount',
  'filterSharpen',
  'filterDuotone',
  'duotoneDark',
  'duotoneLight',
];

export function genObjId(): string {
  return `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function ensureObjMeta(obj: FabricObject, fallbackName?: string): FabricObject {
  const anyObj = obj as any;
  if (!anyObj.id) anyObj.id = genObjId();
  if (anyObj.customName) anyObj.customName = fixMojibake(String(anyObj.customName));
  if (!anyObj.customName) anyObj.customName = fixMojibake(fallbackName) || friendlyTypeName(obj);
  if (typeof anyObj.locked !== 'boolean') anyObj.locked = false;
  return obj;
}

export function friendlyTypeName(obj: FabricObject): string {
  const anyObj = obj as any;
  if (anyObj.customName) return String(anyObj.customName);
  if (anyObj.customKind === 'qrcode') return 'QR Code';
  if (anyObj.customKind === 'chart') return 'กราฟข้อมูล';
  if (anyObj.customKind === 'table') return 'ตารางข้อมูล';
  if (anyObj.customKind === 'photogrid') return 'ตารางภาพถ่าย';
  const t = String(obj.type || '').toLowerCase();
  if (t.includes('text')) {
    const txt = String(anyObj.text || '').trim().replace(/\s+/g, ' ');
    return txt ? txt.slice(0, 24) : 'ข้อความ';
  }
  if (t === 'image') return 'รูปภาพ';
  if (t === 'rect') return 'สี่เหลี่ยม';
  if (t === 'circle') return 'วงกลม';
  if (t === 'triangle') return 'สามเหลี่ยม';
  if (t === 'polygon') return 'รูปหลายเหลี่ยม';
  if (t === 'line') return 'เส้นตรง';
  if (t === 'group') return 'กลุ่มวัตถุ';
  if (t === 'path') return 'เวกเตอร์ SVG';
  return 'วัตถุ';
}

export function colorToHex(color: unknown, fallback = '#09090b'): string {
  if (typeof color !== 'string' || !color) return fallback;
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return color.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(color)) {
    const r = color[1];
    const g = color[2];
    const b = color[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) {
    const h = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${h(m[1])}${h(m[2])}${h(m[3])}`;
  }
  return fallback;
}

export function extractLayers(canvas: FabricCanvas): LayerItem[] {
  const objs = canvas.getObjects();
  const activeSet = new Set(canvas.getActiveObjects());
  return objs
    .map((obj, idx) => {
      ensureObjMeta(obj);
      const anyObj = obj as any;
      return {
        id: String(anyObj.id),
        name: friendlyTypeName(obj),
        type: String(obj.type || 'object'),
        visible: obj.visible !== false,
        locked: Boolean(anyObj.locked),
        selected: activeSet.has(obj),
        opacity: Number(obj.opacity ?? 1),
        zIndex: idx,
      };
    })
    .reverse();
}

export function extractSelectedProps(canvas: FabricCanvas): SelectedObjectProps | null {
  const activeObjs = canvas.getActiveObjects();
  if (activeObjs.length === 0) return null;
  const obj = canvas.getActiveObject();
  if (!obj) return null;
  ensureObjMeta(obj);
  const anyObj = obj as any;
  const sh = obj.shadow as Shadow | null;
  const t = String(obj.type || '').toLowerCase();
  const isText = t.includes('text');
  const isImage = t === 'image';

  const base: SelectedObjectProps = {
    count: activeObjs.length,
    id: String(anyObj.id || ''),
    name: friendlyTypeName(obj),
    type: String(obj.type || 'object'),
    left: Math.round(obj.left ?? 0),
    top: Math.round(obj.top ?? 0),
    width: Math.round(obj.getScaledWidth()),
    height: Math.round(obj.getScaledHeight()),
    scaleX: Number((obj.scaleX ?? 1).toFixed(2)),
    scaleY: Number((obj.scaleY ?? 1).toFixed(2)),
    angle: Math.round(((obj.angle ?? 0) % 360 + 360) % 360),
    opacity: Number((obj.opacity ?? 1).toFixed(2)),
    globalCompositeOperation: (anyObj.globalCompositeOperation || 'source-over') as BlendMode,
    visible: obj.visible !== false,
    locked: Boolean(anyObj.locked),
    fill: typeof obj.fill === 'string' ? colorToHex(obj.fill, '#09090b') : '#09090b',
    stroke: typeof obj.stroke === 'string' ? colorToHex(obj.stroke, '#09090b') : '#09090b',
    strokeWidth: Number(obj.strokeWidth ?? 0),
    rx: Number(anyObj.rx ?? 0),
    flipX: Boolean(obj.flipX),
    flipY: Boolean(obj.flipY),
    shadowEnabled: Boolean(sh),
    shadowColor: sh?.color ? colorToHex(sh.color, '#000000') : '#000000',
    shadowBlur: Number(sh?.blur ?? 12),
    shadowOffsetX: Number(sh?.offsetX ?? 0),
    shadowOffsetY: Number(sh?.offsetY ?? 6),
    isGroup: t === 'group',
    isActiveSelection: obj instanceof ActiveSelection,
    customKind: anyObj.customKind,
    qrConfig: anyObj.qrConfig,
    chartConfig: anyObj.chartConfig,
    tableConfig: anyObj.tableConfig,
    gridConfig: anyObj.gridConfig,
  };

  if (anyObj.customKind === 'svg' || (t === 'group' && !anyObj.customKind) || t === 'path') {
    base.svgPalette = extractSvgColors(obj);
  }

  if (isText) {
    base.text = String(anyObj.text ?? '');
    base.fontFamily = String(anyObj.fontFamily ?? 'Anuphan');
    base.fontSize = Math.round(Number(anyObj.fontSize ?? 28));
    base.fontWeight = anyObj.fontWeight ?? 'normal';
    base.fontStyle = String(anyObj.fontStyle ?? 'normal');
    base.underline = Boolean(anyObj.underline);
    base.linethrough = Boolean(anyObj.linethrough);
    base.textAlign = String(anyObj.textAlign ?? 'left');
    base.lineHeight = Number(anyObj.lineHeight ?? 1.25);
    base.charSpacing = Number(anyObj.charSpacing ?? 0);
    base.textBackgroundColor = String(anyObj.textBackgroundColor || '');
    base.textEffect = String(anyObj.textEffect || 'none');
    base.curveAmount = Number(anyObj.curveAmount ?? 0);
  }

  if (isImage) {
    const imgFilters: any[] = Array.isArray(anyObj.filters) ? anyObj.filters : [];
    const find = (name: string) => imgFilters.find((f) => f && f.type === name);
    base.brightness = Number(find('Brightness')?.brightness ?? 0);
    base.contrast = Number(find('Contrast')?.contrast ?? 0);
    base.saturation = Number(find('Saturation')?.saturation ?? 0);
    base.blur = Number(find('Blur')?.blur ?? 0);
    base.sharpen = Number(anyObj.filterSharpen ?? 0);
    base.grayscale = Boolean(find('Grayscale'));
    base.sepia = Boolean(find('Sepia'));
    base.invert = Boolean(find('Invert'));
    base.duotoneEnabled = Boolean(anyObj.filterDuotone);
    base.duotoneDark = String(anyObj.duotoneDark || '#0f172a');
    base.duotoneLight = String(anyObj.duotoneLight || '#f59e0b');
    base.maskShape = String(anyObj.maskShape || 'none');
    base.maskFocalX = Number(anyObj.maskFocalX ?? 0);
    base.maskFocalY = Number(anyObj.maskFocalY ?? 0);
    base.maskScale = Number(anyObj.maskScale ?? 1);
  }

  return base;
}

export function polygonPoints(sides: number, radius: number): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
    pts.push({ x: radius * Math.cos(a), y: radius * Math.sin(a) });
  }
  return pts;
}

export function starPoints(spikes: number, outerR: number, innerR: number): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  const step = Math.PI / spikes;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = i * step - Math.PI / 2;
    pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return pts;
}

export async function addTextToCanvas(
  canvas: FabricCanvas,
  kind: 'heading' | 'subheading' | 'body' | 'official',
  pos?: { x: number; y: number }
) {
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();
  const presets = {
    heading: { text: 'หัวข้อหลัก (Heading)', fontSize: 52, fontWeight: 'bold', fontFamily: 'Anuphan', width: Math.min(680, cw * 0.72), name: 'หัวข้อหลัก' },
    subheading: { text: 'หัวข้อรองประกอบเนื้อหา (Subheading)', fontSize: 30, fontWeight: '600', fontFamily: 'Anuphan', width: Math.min(600, cw * 0.65), name: 'หัวข้อรอง' },
    body: { text: 'พิมพ์ข้อความเนื้อหาของคุณที่นี่ รองรับภาษาไทยและอังกฤษอย่างสมบูรณ์แบบ', fontSize: 20, fontWeight: 'normal', fontFamily: 'Sarabun', width: Math.min(540, cw * 0.6), name: 'ข้อความเนื้อหา' },
    official: { text: 'สำนักงานป้องกันและบรรเทาสาธารณภัย', fontSize: 34, fontWeight: 'bold', fontFamily: 'TH Sarabun New', width: Math.min(680, cw * 0.75), name: 'ข้อความราชการ' },
  }[kind];

  const tb = new Textbox(presets.text, {
    left: pos ? pos.x : Math.max(40, (cw - presets.width) / 2),
    top: pos ? pos.y : Math.max(40, ch / 2 - 40),
    originX: 'left',
    originY: 'top',
    width: presets.width,
    fontSize: presets.fontSize,
    fontWeight: presets.fontWeight,
    fontFamily: presets.fontFamily,
    fill: '#09090b',
    lineHeight: 1.3,
    textAlign: 'left',
    splitByGrapheme: false,
  });
  ensureObjMeta(tb, presets.name);
  canvas.add(tb);
  canvas.setActiveObject(tb);
  canvas.requestRenderAll();
}

export async function addElementToCanvas(
  canvas: FabricCanvas,
  def: ElementDef,
  pos?: { x: number; y: number }
) {
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();
  const cx = pos ? pos.x : cw / 2 - 90;
  const cy = pos ? pos.y : ch / 2 - 90;
  const baseOpts = { originX: 'left' as const, originY: 'top' as const, left: cx, top: cy };

  let obj: FabricObject | null = null;

  if (def.kind === 'rect') {
    obj = new Rect({ ...baseOpts, width: 200, height: 140, fill: def.fill || '#18181b' });
  } else if (def.kind === 'roundRect') {
    obj = new Rect({ ...baseOpts, width: 220, height: 140, rx: 20, ry: 20, fill: def.fill || '#27272a' });
  } else if (def.kind === 'circle') {
    obj = new Circle({ ...baseOpts, radius: 80, fill: def.fill || '#3f3f46' });
  } else if (def.kind === 'triangle') {
    obj = new Triangle({ ...baseOpts, width: 170, height: 150, fill: def.fill || '#52525b' });
  } else if (def.kind === 'diamond') {
    obj = new Polygon(
      [{ x: 80, y: 0 }, { x: 160, y: 80 }, { x: 80, y: 160 }, { x: 0, y: 80 }],
      { ...baseOpts, fill: def.fill || '#1d4ed8' }
    );
  } else if (def.kind === 'pentagon') {
    obj = new Polygon(polygonPoints(5, 80), { ...baseOpts, fill: def.fill || '#0f766e' });
  } else if (def.kind === 'hexagon') {
    obj = new Polygon(polygonPoints(6, 80), { ...baseOpts, fill: def.fill || '#b45309' });
  } else if (def.kind === 'star') {
    obj = new Polygon(starPoints(5, 85, 38), { ...baseOpts, fill: def.fill || '#d97706' });
  } else if (def.kind === 'line') {
    obj = new Line([0, 0, 260, 0], { ...baseOpts, stroke: '#09090b', strokeWidth: 4, fill: null });
  } else if (def.kind === 'dashedLine') {
    obj = new Line([0, 0, 260, 0], { ...baseOpts, stroke: '#3f3f46', strokeWidth: 4, strokeDashArray: [12, 8], fill: null });
  } else if (def.kind === 'arrow' || def.kind === 'doubleArrow') {
    const svg = def.kind === 'arrow'
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48"><line x1="8" y1="24" x2="210" y2="24" stroke="#09090b" stroke-width="6" stroke-linecap="round"/><polygon points="204,8 236,24 204,40" fill="#09090b"/></svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48"><line x1="28" y1="24" x2="212" y2="24" stroke="#09090b" stroke-width="6"/><polygon points="36,8 4,24 36,40" fill="#09090b"/><polygon points="204,8 236,24 204,40" fill="#09090b"/></svg>`;
    await addSvgStringToCanvas(canvas, svg, def.label, { x: cx, y: cy }, 240);
    return;
  } else if (def.kind === 'connectorElbow') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 120"><polyline points="12,16 110,16 110,104 200,104" fill="none" stroke="#09090b" stroke-width="4" stroke-linejoin="round"/><circle cx="12" cy="16" r="6" fill="#09090b"/><polygon points="196,94 214,104 196,114" fill="#09090b"/></svg>`;
    await addSvgStringToCanvas(canvas, svg, def.label, { x: cx, y: cy }, 220);
    return;
  } else if (def.kind === 'connectorCurved') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 120"><path d="M12,100 C80,100 140,20 200,20" fill="none" stroke="#1d4ed8" stroke-width="4"/><circle cx="12" cy="100" r="6" fill="#1d4ed8"/><polygon points="196,10 214,20 196,30" fill="#1d4ed8"/></svg>`;
    await addSvgStringToCanvas(canvas, svg, def.label, { x: cx, y: cy }, 220);
    return;
  } else if (def.kind === 'frameRect') {
    obj = new Rect({ ...baseOpts, width: 320, height: 220, rx: 12, ry: 12, fill: 'transparent', stroke: '#09090b', strokeWidth: 3 });
  } else if (def.kind === 'frameCircle') {
    obj = new Circle({ ...baseOpts, radius: 110, fill: 'transparent', stroke: '#09090b', strokeWidth: 3 });
  } else if (def.kind === 'qrcode') {
    await addQrCodeToCanvas(canvas, DEFAULT_QR_CONFIG, { x: cx, y: cy });
    return;
  } else if (def.kind === 'table') {
    await addLiveTableToCanvas(canvas, DEFAULT_TABLE_CONFIG, { x: cx - 100, y: cy });
    return;
  } else if (
    def.kind === 'chartBar' ||
    def.kind === 'chartLine' ||
    def.kind === 'chartPie' ||
    def.kind === 'chartDonut' ||
    def.kind === 'chartKpi'
  ) {
    const chartType =
      def.kind === 'chartLine'
        ? 'line'
        : def.kind === 'chartPie'
          ? 'pie'
          : def.kind === 'chartDonut'
            ? 'donut'
            : def.kind === 'chartKpi'
              ? 'kpi'
              : 'bar';
    await addLiveChartToCanvas(canvas, { ...DEFAULT_CHART_CONFIG, chartType }, { x: cx - 80, y: cy });
    return;
  } else if (def.kind === 'photoGrid2' || def.kind === 'photoGrid3' || def.kind === 'photoGrid4' || def.kind === 'photoGrid6') {
    const layout =
      def.kind === 'photoGrid2'
        ? '2-cols'
        : def.kind === 'photoGrid3'
          ? '3-split'
          : def.kind === 'photoGrid6'
            ? '6-grid'
            : '4-grid';
    const slotCount = layout === '2-cols' ? 2 : layout === '3-split' ? 3 : layout === '6-grid' ? 6 : 4;
    await addPhotoGridToCanvas(
      canvas,
      {
        layout,
        gap: 12,
        borderRadius: 10,
        bgColor: '#e4e4e7',
        slotImages: Array.from({ length: slotCount }, () => null),
      },
      { x: Math.max(40, cw / 2 - 270), y: Math.max(40, ch / 2 - 200) }
    );
    return;
  } else if (def.kind === 'patternDots' || def.kind === 'patternGrid' || def.kind === 'patternStripes') {
    await addSvgStringToCanvas(canvas, buildPatternSvg(def.kind), def.label, { x: cx - 40, y: cy - 40 }, 280);
    return;
  } else if (def.kind === 'svg' && def.svg) {
    await addSvgStringToCanvas(canvas, def.svg, def.label, { x: cx, y: cy }, 180);
    return;
  }

  if (obj) {
    ensureObjMeta(obj, def.label);
    canvas.add(obj);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  }
}

export async function addQrCodeToCanvas(
  canvas: FabricCanvas,
  cfg: QrConfig,
  pos?: { x: number; y: number }
) {
  const svg = await generateQrSvg(cfg);
  const { objects, options } = await loadSVGFromString(svg);
  const filtered = objects.filter(Boolean) as FabricObject[];
  if (filtered.length === 0) return;
  const grp = util.groupSVGElements(filtered, options);
  const targetWidth = 220;
  const scale = targetWidth / Math.max(1, grp.width || targetWidth);
  grp.set({
    left: pos ? pos.x : canvas.getWidth() / 2 - targetWidth / 2,
    top: pos ? pos.y : canvas.getHeight() / 2 - targetWidth / 2,
    originX: 'left',
    originY: 'top',
    scaleX: scale,
    scaleY: scale,
  });
  (grp as any).customKind = 'qrcode';
  (grp as any).qrConfig = structuredClone(cfg);
  ensureObjMeta(grp, 'QR Code');
  canvas.add(grp);
  canvas.setActiveObject(grp);
  canvas.requestRenderAll();
}

export async function addLiveChartToCanvas(
  canvas: FabricCanvas,
  cfg: ChartConfig,
  pos?: { x: number; y: number }
) {
  const svg = generateChartSvg(cfg);
  const { objects, options } = await loadSVGFromString(svg);
  const filtered = objects.filter(Boolean) as FabricObject[];
  if (filtered.length === 0) return;
  const grp = util.groupSVGElements(filtered, options);
  const targetWidth = 368;
  const scale = targetWidth / Math.max(1, grp.width || targetWidth);
  grp.set({
    left: pos ? pos.x : canvas.getWidth() / 2 - targetWidth / 2,
    top: pos ? pos.y : canvas.getHeight() / 2 - 110,
    originX: 'left',
    originY: 'top',
    scaleX: scale,
    scaleY: scale,
  });
  (grp as any).customKind = 'chart';
  (grp as any).chartConfig = structuredClone(cfg);
  ensureObjMeta(grp, cfg.title || 'กราฟข้อมูล');
  canvas.add(grp);
  canvas.setActiveObject(grp);
  canvas.requestRenderAll();
}

export async function addLiveTableToCanvas(
  canvas: FabricCanvas,
  cfg: TableConfig,
  pos?: { x: number; y: number }
) {
  const svg = generateTableSvg(cfg);
  const { objects, options } = await loadSVGFromString(svg);
  const filtered = objects.filter(Boolean) as FabricObject[];
  if (filtered.length === 0) return;
  const grp = util.groupSVGElements(filtered, options);
  const targetWidth = Math.max(280, cfg.headers.length * 140);
  const scale = targetWidth / Math.max(1, grp.width || targetWidth);
  grp.set({
    left: pos ? pos.x : canvas.getWidth() / 2 - targetWidth / 2,
    top: pos ? pos.y : canvas.getHeight() / 2 - 90,
    originX: 'left',
    originY: 'top',
    scaleX: scale,
    scaleY: scale,
  });
  (grp as any).customKind = 'table';
  (grp as any).tableConfig = structuredClone(cfg);
  ensureObjMeta(grp, 'ตารางข้อมูล');
  canvas.add(grp);
  canvas.setActiveObject(grp);
  canvas.requestRenderAll();
}

export async function addPhotoGridToCanvas(
  canvas: FabricCanvas,
  cfg: PhotoGridConfig,
  pos?: { x: number; y: number }
) {
  const grp = await buildPhotoGridGroup(cfg);
  grp.set({
    left: pos ? pos.x : Math.max(40, canvas.getWidth() / 2 - 270),
    top: pos ? pos.y : Math.max(40, canvas.getHeight() / 2 - 200),
    originX: 'left',
    originY: 'top',
  });
  ensureObjMeta(grp, `Photo Grid (${cfg.layout})`);
  canvas.add(grp);
  canvas.setActiveObject(grp);
  canvas.requestRenderAll();
}

export async function addSvgStringToCanvas(
  canvas: FabricCanvas,
  svgString: string,
  name: string,
  pos?: { x: number; y: number },
  targetWidth = 220
) {
  const { objects, options } = await loadSVGFromString(sanitizeSvgString(svgString));
  const filtered = objects.filter(Boolean) as FabricObject[];
  if (filtered.length === 0) return;
  const grp = util.groupSVGElements(filtered, options);
  const scale = targetWidth / Math.max(1, grp.width || targetWidth);
  grp.set({
    left: pos ? pos.x : canvas.getWidth() / 2 - targetWidth / 2,
    top: pos ? pos.y : canvas.getHeight() / 2 - ((grp.height || targetWidth) * scale) / 2,
    originX: 'left',
    originY: 'top',
    scaleX: scale,
    scaleY: scale,
  });
  (grp as any).customKind = 'svg';
  ensureObjMeta(grp, name);
  canvas.add(grp);
  canvas.setActiveObject(grp);
  canvas.requestRenderAll();
}

export async function addImageUrlToCanvas(
  canvas: FabricCanvas,
  url: string,
  name: string,
  pos?: { x: number; y: number }
) {
  const img = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
  const maxW = canvas.getWidth() * 0.55;
  const maxH = canvas.getHeight() * 0.55;
  const scale = Math.min(1, maxW / Math.max(1, img.width || 1), maxH / Math.max(1, img.height || 1));
  img.set({
    left: pos ? pos.x : (canvas.getWidth() - (img.width || 300) * scale) / 2,
    top: pos ? pos.y : (canvas.getHeight() - (img.height || 300) * scale) / 2,
    originX: 'left',
    originY: 'top',
    scaleX: scale,
    scaleY: scale,
  });
  ensureObjMeta(img, name || 'รูปภาพ');
  canvas.add(img);
  canvas.setActiveObject(img);
  canvas.requestRenderAll();
}

function hexToNormRgb(hex: string): [number, number, number] {
  const c = colorToHex(hex, '#000000').replace('#', '');
  return [
    (parseInt(c.slice(0, 2), 16) || 0) / 255,
    (parseInt(c.slice(2, 4), 16) || 0) / 255,
    (parseInt(c.slice(4, 6), 16) || 0) / 255,
  ];
}

export function applyImageFilters(
  img: FabricImage,
  opts: {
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
  }
) {
  const next: any[] = [];
  if (Math.abs(opts.brightness) > 0.005) next.push(new filters.Brightness({ brightness: opts.brightness }));
  if (Math.abs(opts.contrast) > 0.005) next.push(new filters.Contrast({ contrast: opts.contrast }));
  if (Math.abs(opts.saturation) > 0.005) next.push(new filters.Saturation({ saturation: opts.saturation }));
  if (opts.blur > 0.005) next.push(new filters.Blur({ blur: opts.blur }));
  const sharpAmt = Number(opts.sharpen ?? 0);
  if (sharpAmt > 0.02) {
    const s = Math.min(2, sharpAmt);
    next.push(
      new filters.Convolute({
        matrix: [0, -s, 0, -s, 1 + 4 * s, -s, 0, -s, 0],
      })
    );
  }
  if (opts.grayscale) next.push(new filters.Grayscale());
  if (opts.sepia) next.push(new filters.Sepia());
  if (opts.invert) next.push(new filters.Invert());
  if (opts.duotoneEnabled) {
    const [dr, dg, db] = hexToNormRgb(opts.duotoneDark || '#0f172a');
    const [lr, lg, lb] = hexToNormRgb(opts.duotoneLight || '#f59e0b');
    const rr = lr - dr;
    const gg = lg - dg;
    const bb = lb - db;
    // Map luminance (0.2126 R + 0.7152 G + 0.0722 B) linearly between dark and light colors
    next.push(
      new filters.ColorMatrix({
        matrix: [
          0.2126 * rr, 0.7152 * rr, 0.0722 * rr, 0, dr,
          0.2126 * gg, 0.7152 * gg, 0.0722 * gg, 0, dg,
          0.2126 * bb, 0.7152 * bb, 0.0722 * bb, 0, db,
          0, 0, 0, 1, 0,
        ],
      })
    );
  }
  (img as any).filterSharpen = sharpAmt;
  (img as any).filterDuotone = Boolean(opts.duotoneEnabled);
  (img as any).duotoneDark = opts.duotoneDark || '#0f172a';
  (img as any).duotoneLight = opts.duotoneLight || '#f59e0b';
  img.filters = next;
  img.applyFilters();
}

export function applyImageMask(
  obj: FabricImage,
  shape: string,
  focalX = 0,
  focalY = 0,
  maskScale = 1
) {
  const w = obj.width || 200;
  const h = obj.height || 200;
  const minDim = Math.min(w, h);
  const safeScale = Math.max(0.4, Math.min(2, maskScale || 1));
  const left = (focalX || 0) * (w * 0.45);
  const top = (focalY || 0) * (h * 0.45);
  let clip: FabricObject | undefined;

  if (shape === 'circle') {
    clip = new Circle({ radius: (minDim / 2) * safeScale, left, top, originX: 'center', originY: 'center' });
  } else if (shape === 'rounded') {
    clip = new Rect({
      width: w * safeScale,
      height: h * safeScale,
      rx: minDim * 0.14 * safeScale,
      ry: minDim * 0.14 * safeScale,
      left,
      top,
      originX: 'center',
      originY: 'center',
    });
  } else if (shape === 'diamond') {
    const r = (minDim / 2) * safeScale;
    clip = new Polygon(
      [{ x: 0, y: -r }, { x: r, y: 0 }, { x: 0, y: r }, { x: -r, y: 0 }],
      { left, top, originX: 'center', originY: 'center' }
    );
  } else if (shape === 'hexagon') {
    clip = new Polygon(polygonPoints(6, (minDim / 2) * safeScale), {
      left,
      top,
      originX: 'center',
      originY: 'center',
    });
  } else if (shape === 'star') {
    const outer = (minDim / 2) * safeScale;
    clip = new Polygon(starPoints(5, outer, outer * 0.45), {
      left,
      top,
      originX: 'center',
      originY: 'center',
    });
  }

  obj.set({ clipPath: clip });
  (obj as any).maskShape = shape;
  (obj as any).maskFocalX = focalX;
  (obj as any).maskFocalY = focalY;
  (obj as any).maskScale = safeScale;
}

export function applyCurvedText(obj: FabricObject, curveAmount: number) {
  const amt = Math.max(-100, Math.min(100, Number(curveAmount) || 0));
  const anyObj = obj as any;
  anyObj.curveAmount = amt;
  if (Math.abs(amt) < 2) {
    obj.set({ path: undefined } as any);
    return;
  }
  const w = Math.max(120, obj.width || 300);
  const sag = -(amt / 100) * (w * 0.42);
  const pathData = `M 0 0 Q ${w / 2} ${sag} ${w} 0`;
  const path = new Path(pathData, { visible: false });
  obj.set({ path, pathSide: 'left', pathAlign: 'center' } as any);
}

export function applyGradientFill(
  obj: FabricObject,
  startColor: string,
  endColor: string,
  angleDeg = 135,
  kind: 'linear' | 'radial' = 'linear'
) {
  const w = obj.width || 100;
  const h = obj.height || 100;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const grad =
    kind === 'radial'
      ? new Gradient({
          type: 'radial',
          coords: { x1: w / 2, y1: h / 2, r1: 0, x2: w / 2, y2: h / 2, r2: Math.max(w, h) / 2 },
          colorStops: [
            { offset: 0, color: startColor },
            { offset: 1, color: endColor },
          ],
        })
      : new Gradient({
          type: 'linear',
          coords: {
            x1: w / 2 - (cos * w) / 2,
            y1: h / 2 - (sin * h) / 2,
            x2: w / 2 + (cos * w) / 2,
            y2: h / 2 + (sin * h) / 2,
          },
          colorStops: [
            { offset: 0, color: startColor },
            { offset: 1, color: endColor },
          ],
        });

  obj.set('fill', grad);
}

export function applyGradientBackground(canvas: FabricCanvas, startColor: string, endColor: string, angleDeg = 135) {
  const w = canvas.getWidth();
  const h = canvas.getHeight();
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const grad = new Gradient({
    type: 'linear',
    coords: {
      x1: w / 2 - (cos * w) / 2,
      y1: h / 2 - (sin * h) / 2,
      x2: w / 2 + (cos * w) / 2,
      y2: h / 2 + (sin * h) / 2,
    },
    colorStops: [
      { offset: 0, color: startColor },
      { offset: 1, color: endColor },
    ],
  });
  canvas.backgroundColor = grad as any;
  canvas.requestRenderAll();
}

export function insertAiElements(canvas: FabricCanvas, elements: AiLayoutElement[], background?: string) {
  if (background && /^#[0-9a-fA-F]{6}$/.test(background)) {
    canvas.backgroundColor = background;
  }
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();

  for (const el of elements) {
    const left = Math.max(0, Math.min(cw - 20, Number(el.left) || 0));
    const top = Math.max(0, Math.min(ch - 20, Number(el.top) || 0));
    if (el.kind === 'rect') {
      const r = new Rect({
        left,
        top,
        originX: 'left',
        originY: 'top',
        width: Math.max(10, Number(el.width) || 200),
        height: Math.max(10, Number(el.height) || 100),
        fill: el.fill || '#18181b',
        stroke: el.stroke || undefined,
        strokeWidth: Number(el.strokeWidth || 0),
        rx: Number(el.rx || 0),
        ry: Number(el.rx || 0),
      });
      ensureObjMeta(r, el.name || 'กล่องสี');
      canvas.add(r);
    } else if (el.kind === 'circle') {
      const c = new Circle({
        left,
        top,
        originX: 'left',
        originY: 'top',
        radius: Math.max(8, Number(el.radius) || 50),
        fill: el.fill || '#3f3f46',
      });
      ensureObjMeta(c, el.name || 'วงกลม');
      canvas.add(c);
    } else if (el.kind === 'line') {
      const l = new Line([left, top, left + Math.max(20, Number(el.width) || 200), top], {
        left,
        top,
        originX: 'left',
        originY: 'top',
        stroke: el.stroke || el.fill || '#09090b',
        strokeWidth: Math.max(1, Number(el.strokeWidth || 2)),
      });
      ensureObjMeta(l, el.name || 'เส้นคั่น');
      canvas.add(l);
    } else if (el.kind === 'text' && el.text) {
      const tb = new Textbox(el.text, {
        left,
        top,
        originX: 'left',
        originY: 'top',
        width: Math.max(60, Math.min(cw - left - 16, Number(el.width) || cw * 0.7)),
        fill: el.fill || '#09090b',
        fontFamily: el.fontFamily || 'Anuphan',
        fontSize: Math.max(12, Math.min(120, Number(el.fontSize) || 28)),
        fontWeight: el.fontWeight || 'normal',
        textAlign: (el.textAlign as any) || 'left',
        lineHeight: 1.32,
        splitByGrapheme: false,
      });
      ensureObjMeta(tb, el.name || el.text.slice(0, 18));
      canvas.add(tb);
    }
  }
  canvas.requestRenderAll();
}

export function alignActiveObjects(
  canvas: FabricCanvas,
  dir: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
) {
  const active = canvas.getActiveObject();
  if (!active) return;
  const cw = canvas.getWidth();
  const ch = canvas.getHeight();
  const br = active.getBoundingRect();

  if (dir === 'left') active.set('left', (active.left ?? 0) - br.left);
  if (dir === 'center') active.set('left', (active.left ?? 0) + (cw / 2 - (br.left + br.width / 2)));
  if (dir === 'right') active.set('left', (active.left ?? 0) + (cw - (br.left + br.width)));
  if (dir === 'top') active.set('top', (active.top ?? 0) - br.top);
  if (dir === 'middle') active.set('top', (active.top ?? 0) + (ch / 2 - (br.top + br.height / 2)));
  if (dir === 'bottom') active.set('top', (active.top ?? 0) + (ch - (br.top + br.height)));

  active.setCoords();
  canvas.requestRenderAll();
}

export function distributeActiveObjects(canvas: FabricCanvas, axis: 'horizontal' | 'vertical') {
  const objs = canvas.getActiveObjects();
  if (objs.length < 3) return;
  if (axis === 'horizontal') {
    const sorted = [...objs].sort((a, b) => (a.left ?? 0) - (b.left ?? 0));
    const minX = sorted[0].getBoundingRect().left;
    const maxObj = sorted[sorted.length - 1];
    const maxRight = maxObj.getBoundingRect().left + maxObj.getBoundingRect().width;
    const totalW = sorted.reduce((acc, o) => acc + o.getBoundingRect().width, 0);
    const gap = (maxRight - minX - totalW) / (sorted.length - 1);
    let cursor = minX;
    for (const o of sorted) {
      const br = o.getBoundingRect();
      o.set('left', (o.left ?? 0) + (cursor - br.left));
      o.setCoords();
      cursor += br.width + gap;
    }
  } else {
    const sorted = [...objs].sort((a, b) => (a.top ?? 0) - (b.top ?? 0));
    const minY = sorted[0].getBoundingRect().top;
    const maxObj = sorted[sorted.length - 1];
    const maxBottom = maxObj.getBoundingRect().top + maxObj.getBoundingRect().height;
    const totalH = sorted.reduce((acc, o) => acc + o.getBoundingRect().height, 0);
    const gap = (maxBottom - minY - totalH) / (sorted.length - 1);
    let cursor = minY;
    for (const o of sorted) {
      const br = o.getBoundingRect();
      o.set('top', (o.top ?? 0) + (cursor - br.top));
      o.setCoords();
      cursor += br.height + gap;
    }
  }
  canvas.requestRenderAll();
}

export function generateThumbnailDataUrl(canvas: FabricCanvas): string {
  try {
    const w = canvas.getWidth();
    const h = canvas.getHeight();
    const scale = Math.min(0.32, 320 / Math.max(w, h));
    return canvas.toDataURL({
      format: 'jpeg',
      quality: 0.72,
      multiplier: Math.max(0.08, scale),
    });
  } catch {
    return '';
  }
}

export function setObjectShadow(
  obj: FabricObject,
  enabled: boolean,
  color = '#000000',
  blur = 14,
  offsetX = 0,
  offsetY = 6
) {
  if (!enabled) {
    obj.set('shadow', null);
  } else {
    obj.set(
      'shadow',
      new Shadow({
        color,
        blur,
        offsetX,
        offsetY,
      })
    );
  }
}

export function ensureGroupFromSelection(canvas: FabricCanvas): Group | null {
  const active = canvas.getActiveObject();
  if (!(active instanceof ActiveSelection)) return null;
  const objs = active.getObjects();
  if (objs.length < 2) return null;
  canvas.discardActiveObject();
  for (const o of objs) canvas.remove(o);
  const group = new Group(objs, { originX: 'left', originY: 'top' });
  ensureObjMeta(group, 'กลุ่มวัตถุ');
  canvas.add(group);
  canvas.setActiveObject(group);
  canvas.requestRenderAll();
  return group;
}

export function ungroupSelection(canvas: FabricCanvas): boolean {
  const active = canvas.getActiveObject();
  if (!(active instanceof Group) || active instanceof ActiveSelection) return false;
  const items = active.removeAll();
  canvas.remove(active);
  for (const item of items) {
    ensureObjMeta(item);
    canvas.add(item);
  }
  canvas.requestRenderAll();
  return true;
}
