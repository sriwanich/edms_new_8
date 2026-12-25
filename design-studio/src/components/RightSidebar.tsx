import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Crop,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Group,
  Italic,
  Lock,
  Scissors,
  Strikethrough,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  ArrowUpToLine,
  ArrowDownToLine,
  ChevronUp,
  ChevronDown,
  X,
  ImagePlus,
  Plus,
  QrCode,
  BarChart3,
  Table2,
  LayoutGrid,
  Bookmark,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { BLEND_MODES, BUILTIN_FONTS, COLOR_SWATCHES } from '../lib/constants';
import { SERIALIZE_PROPS } from '../lib/canvasHelpers';
import { fixMojibake } from '../lib/stringUtils';
import type { CanvasController } from './CanvasStage';
import type { BlendMode, ChartConfig, PhotoGridConfig, QrConfig, TableConfig } from '../types';

interface RightSidebarProps {
  controllerRef: React.RefObject<CanvasController | null>;
  open: boolean;
  onClose: () => void;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({ controllerRef, open, onClose }) => {
  const p = useStudioStore((s) => s.selectedProps);
  const customFonts = useStudioStore((s) => s.customFonts);
  const brandKits = useStudioStore((s) => s.brandKits);
  const assets = useStudioStore((s) => s.assets);
  const uploadAsset = useStudioStore((s) => s.uploadAsset);
  const updateBrandKit = useStudioStore((s) => s.updateBrandKit);
  const createBrandKit = useStudioStore((s) => s.createBrandKit);
  const notify = useStudioStore((s) => s.notify);

  const [fillMode, setFillMode] = useState<'solid' | 'gradient'>('solid');
  const [gradStart, setGradStart] = useState('#09090b');
  const [gradEnd, setGradEnd] = useState('#3b82f6');
  const [gradAngle, setGradAngle] = useState(135);
  const [gradKind, setGradKind] = useState<'linear' | 'radial'>('linear');
  const [lockRatio, setLockRatio] = useState(true);

  const brandColors = useMemo(() => {
    const out: string[] = [];
    for (const bk of brandKits) {
      for (const c of bk.colors || []) {
        if (!out.includes(c)) out.push(c);
      }
    }
    return out.slice(0, 16);
  }, [brandKits]);

  const brandFonts = useMemo(() => {
    const out: Array<{ label: string; family: string; lang: 'TH/EN'; category: string }> = [];
    for (const bk of brandKits) {
      for (const f of bk.fonts || []) {
        if (!out.some((x) => x.family === f.family)) {
          out.push({ label: `${f.family} (${bk.name})`, family: f.family, lang: 'TH/EN', category: 'Brand' });
        }
      }
    }
    return out;
  }, [brandKits]);

  if (!open) return null;

  const isText = p ? p.type.toLowerCase().includes('text') : false;
  const isImage = p ? p.type.toLowerCase() === 'image' : false;

  const allFonts = [
    ...brandFonts,
    ...BUILTIN_FONTS,
    ...customFonts.map((f) => ({ label: `${f.family} (กำหนดเอง)`, family: f.family, lang: 'TH/EN' as const, category: 'Custom' })),
  ];

  const rgb = p ? hexToRgb(p.fill) : { r: 0, g: 0, b: 0 };

  const emitImageFilters = (patch: Record<string, any>) => {
    if (!controllerRef.current || !p) return;
    controllerRef.current.updateSelectedImageFilters({
      brightness: p.brightness ?? 0,
      contrast: p.contrast ?? 0,
      saturation: p.saturation ?? 0,
      blur: p.blur ?? 0,
      sharpen: p.sharpen ?? 0,
      grayscale: Boolean(p.grayscale),
      sepia: Boolean(p.sepia),
      invert: Boolean(p.invert),
      duotoneEnabled: Boolean(p.duotoneEnabled),
      duotoneDark: p.duotoneDark || '#0f172a',
      duotoneLight: p.duotoneLight || '#f59e0b',
      ...patch,
    });
  };

  const applyFilterPreset = (preset: string) => {
    if (!controllerRef.current) return;
    const map: Record<string, any> = {
      original: { brightness: 0, contrast: 0, saturation: 0, blur: 0, sharpen: 0, grayscale: false, sepia: false, invert: false, duotoneEnabled: false },
      vivid: { brightness: 0.08, contrast: 0.2, saturation: 0.35, blur: 0, sharpen: 0.18, grayscale: false, sepia: false, invert: false, duotoneEnabled: false },
      warm: { brightness: 0.06, contrast: 0.05, saturation: 0.15, blur: 0, sharpen: 0, grayscale: false, sepia: true, invert: false, duotoneEnabled: false },
      cool: { brightness: 0.04, contrast: 0.12, saturation: -0.2, blur: 0, sharpen: 0, grayscale: false, sepia: false, invert: false, duotoneEnabled: false },
      noir: { brightness: 0.02, contrast: 0.3, saturation: 0, blur: 0, sharpen: 0.2, grayscale: true, sepia: false, invert: false, duotoneEnabled: false },
      soft: { brightness: 0.12, contrast: -0.1, saturation: -0.15, blur: 0.08, sharpen: 0, grayscale: false, sepia: false, invert: false, duotoneEnabled: false },
    };
    if (map[preset]) controllerRef.current.updateSelectedImageFilters(map[preset]);
  };

  const handleSaveAsBrandComponent = async () => {
    const c = controllerRef.current?.getCanvas();
    const active = c?.getActiveObject();
    if (!active) return;
    const json = active.toObject(SERIALIZE_PROPS);
    let targetKit = brandKits[0];
    if (!targetKit) {
      const created = await createBrandKit({ name: 'Brand Kit ของฉัน', scope: 'personal', colors: [p?.fill || '#09090b'] });
      if (!created) return;
      targetKit = created;
    }
    const nextComponents = [
      ...(targetKit.components || []),
      { id: `cmp_${Date.now().toString(36)}`, name: p?.name || 'Component', objectJson: json },
    ];
    const updated = await updateBrandKit(targetKit.id, { components: nextComponents });
    if (updated) notify(`บันทึก "${p?.name || 'Component'}" ลงใน ${targetKit.name} แล้ว`, 'success');
  };

  const updateQr = (patch: Partial<QrConfig>) => {
    if (!p?.qrConfig || !controllerRef.current) return;
    void controllerRef.current.updateSelectedQrCode({ ...p.qrConfig, ...patch });
  };

  const updateChart = (patch: Partial<ChartConfig>) => {
    if (!p?.chartConfig || !controllerRef.current) return;
    void controllerRef.current.updateSelectedChart({ ...p.chartConfig, ...patch });
  };

  const updateTable = (patch: Partial<TableConfig>) => {
    if (!p?.tableConfig || !controllerRef.current) return;
    void controllerRef.current.updateSelectedTable({ ...p.tableConfig, ...patch });
  };

  const updatePhotoGrid = (patch: Partial<PhotoGridConfig>) => {
    if (!p?.gridConfig || !controllerRef.current) return;
    const nextLayout = patch.layout || p.gridConfig.layout;
    const reqSlots = nextLayout === '2-cols' || nextLayout === '2-rows' ? 2 : nextLayout === '3-split' ? 3 : nextLayout === '6-grid' ? 6 : 4;
    const curSlots = [...(patch.slotImages || p.gridConfig.slotImages || [])];
    while (curSlots.length < reqSlots) curSlots.push(null);
    void controllerRef.current.updateSelectedPhotoGrid({
      ...p.gridConfig,
      ...patch,
      slotImages: curSlots.slice(0, reqSlots),
    });
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 top-12 sm:top-14 z-30 bg-black/35 lg:hidden"
      />
      <aside className="fixed top-12 sm:top-14 bottom-0 right-0 z-40 w-[min(296px,90vw)] lg:static lg:h-full lg:w-[292px] shrink-0 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col shadow-xl lg:shadow-none">
        <div className="h-10 px-3 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {p ? (p.count > 1 ? `เลือกอยู่ ${p.count} วัตถุ` : fixMojibake(p.name)) : 'คุณสมบัติ'}
          </span>
          <button type="button" onClick={onClose} className="lg:hidden p-1 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

      {!p ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-zinc-400">
          คลิกเลือกวัตถุบนแคนวาสเพื่อแก้ไขตำแหน่ง สี ฟอนต์ ฟิลเตอร์ กราฟ QR Code และเอฟเฟกต์
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-4 text-xs">
          {/* Quick Actions */}
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => void controllerRef.current?.duplicateSelected()}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="ทำสำเนา (Ctrl+D)"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.toggleLockSelected()}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title={p.locked ? 'ปลดล็อก' : 'ล็อกวัตถุ'}
            >
              {p.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.toggleVisibilitySelected()}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title={p.visible ? 'ซ่อน' : 'แสดง'}
            >
              {p.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.updateSelectedProp({ flipX: !p.flipX })}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="พลิกแนวนอน"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.updateSelectedProp({ flipY: !p.flipY })}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="พลิกแนวตั้ง"
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
            </button>
            {p.isActiveSelection && (
              <button
                type="button"
                onClick={() => controllerRef.current?.groupSelection()}
                className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                title="รวมกลุ่ม (Ctrl+G)"
              >
                <Group className="w-3.5 h-3.5" />
              </button>
            )}
            {p.isGroup && (
              <button
                type="button"
                onClick={() => controllerRef.current?.ungroupSelection()}
                className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                title="แยกกลุ่ม (Ctrl+Shift+G)"
              >
                <Ungroup className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleSaveAsBrandComponent()}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="บันทึกเป็น Reusable Brand Component"
            >
              <Bookmark className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.deleteSelected()}
              className="ml-auto p-1.5 rounded-md border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              title="ลบวัตถุ"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live QR Code Editor */}
          {p.customKind === 'qrcode' && p.qrConfig && (
            <section className="space-y-2 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                <QrCode className="w-3.5 h-3.5" /> แก้ไข QR Code สด
              </div>
              <input
                type="text"
                value={p.qrConfig.text}
                onChange={(e) => updateQr({ text: e.target.value })}
                placeholder="URL หรือข้อความใน QR Code"
                className="w-full px-2 py-1.5 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
              />
              <div className="grid grid-cols-3 gap-1.5 text-[10px] text-zinc-500">
                <label className="flex items-center gap-1">
                  <input type="color" value={p.qrConfig.darkColor} onChange={(e) => updateQr({ darkColor: e.target.value })} className="w-5 h-5" />
                  สีจุด
                </label>
                <label className="flex items-center gap-1">
                  <input type="color" value={p.qrConfig.lightColor} onChange={(e) => updateQr({ lightColor: e.target.value })} className="w-5 h-5" />
                  พื้นหลัง
                </label>
                <select
                  value={p.qrConfig.errorCorrectionLevel}
                  onChange={(e) => updateQr({ errorCorrectionLevel: e.target.value as QrConfig['errorCorrectionLevel'] })}
                  className="px-1.5 py-1 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-[11px]"
                  title="Error Correction"
                >
                  <option value="L">EC: L</option>
                  <option value="M">EC: M</option>
                  <option value="Q">EC: Q</option>
                  <option value="H">EC: H</option>
                </select>
              </div>
            </section>
          )}

          {/* Live Chart / KPI Editor */}
          {p.customKind === 'chart' && p.chartConfig && (
            <section className="space-y-2 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                <BarChart3 className="w-3.5 h-3.5" /> แก้ไขกราฟและ KPI
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(['bar', 'line', 'pie', 'donut', 'kpi'] as const).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => updateChart({ chartType: ct })}
                    className={`py-1 text-[10px] font-medium uppercase rounded border ${
                      p.chartConfig?.chartType === ct
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950'
                    }`}
                  >
                    {ct}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={p.chartConfig.title}
                onChange={(e) => updateChart({ title: e.target.value })}
                placeholder="ชื่อหัวข้อกราฟ"
                className="w-full px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
              />
              {p.chartConfig.chartType === 'kpi' ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={p.chartConfig.kpiValue || ''}
                    onChange={(e) => updateChart({ kpiValue: e.target.value })}
                    placeholder="ค่าตัวเลข (เช่น 94.8%)"
                    className="px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                  />
                  <input
                    type="text"
                    value={p.chartConfig.kpiDelta || ''}
                    onChange={(e) => updateChart({ kpiDelta: e.target.value })}
                    placeholder="ผลเทียบ (+6.2%)"
                    className="px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                  />
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto studio-scroll pr-0.5">
                  {p.chartConfig.items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1">
                      <input
                        type="color"
                        value={item.color}
                        onChange={(e) => {
                          const items = [...p.chartConfig!.items];
                          items[idx] = { ...item, color: e.target.value };
                          updateChart({ items });
                        }}
                        className="w-5 h-5 shrink-0 rounded"
                      />
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const items = [...p.chartConfig!.items];
                          items[idx] = { ...item, label: e.target.value };
                          updateChart({ items });
                        }}
                        className="flex-1 min-w-0 px-1.5 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                      />
                      <input
                        type="number"
                        value={item.value}
                        onChange={(e) => {
                          const items = [...p.chartConfig!.items];
                          items[idx] = { ...item, value: Number(e.target.value) || 0 };
                          updateChart({ items });
                        }}
                        className="w-14 px-1.5 py-1 text-[11px] tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                      />
                      {p.chartConfig!.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => updateChart({ items: p.chartConfig!.items.filter((_, i) => i !== idx) })}
                          className="p-1 text-zinc-400 hover:text-red-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateChart({
                        items: [...p.chartConfig!.items, { label: `Q${p.chartConfig!.items.length + 1}`, value: 50, color: '#0ea5e9' }],
                      })
                    }
                    className="w-full py-1 text-[11px] font-medium rounded border border-dashed border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    + เพิ่มข้อมูล
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Live Data Table Editor */}
          {p.customKind === 'table' && p.tableConfig && (
            <section className="space-y-2 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                <span className="flex items-center gap-1.5"><Table2 className="w-3.5 h-3.5" /> แก้ไขตาราง</span>
                <div className="flex items-center gap-1">
                  <input type="color" value={p.tableConfig.headerBg} onChange={(e) => updateTable({ headerBg: e.target.value })} className="w-4 h-4 rounded" title="สีหัวตาราง" />
                  <input type="color" value={p.tableConfig.stripeBg} onChange={(e) => updateTable({ stripeBg: e.target.value })} className="w-4 h-4 rounded" title="สีแถวสลับ" />
                </div>
              </div>
              <div className="space-y-1 overflow-x-auto">
                <div className="flex gap-1">
                  {p.tableConfig.headers.map((h, ci) => (
                    <input
                      key={ci}
                      type="text"
                      value={h}
                      onChange={(e) => {
                        const headers = [...p.tableConfig!.headers];
                        headers[ci] = e.target.value;
                        updateTable({ headers });
                      }}
                      className="flex-1 min-w-[54px] px-1.5 py-1 text-[10px] font-semibold rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  ))}
                </div>
                {p.tableConfig.rows.map((row, ri) => (
                  <div key={ri} className="flex gap-1">
                    {p.tableConfig!.headers.map((_, ci) => (
                      <input
                        key={ci}
                        type="text"
                        value={row[ci] ?? ''}
                        onChange={(e) => {
                          const rows = p.tableConfig!.rows.map((r) => [...r]);
                          rows[ri][ci] = e.target.value;
                          updateTable({ rows });
                        }}
                        className="flex-1 min-w-[54px] px-1.5 py-1 text-[10px] rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                      />
                    ))}
                  </div>
                ))}
              </div>
              <div className="flex gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => updateTable({ rows: [...p.tableConfig!.rows, p.tableConfig!.headers.map(() => '-')] })}
                  className="flex-1 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  + แถว
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const headers = [...p.tableConfig!.headers, `คอลัมน์ ${p.tableConfig!.headers.length + 1}`];
                    const rows = p.tableConfig!.rows.map((r) => [...r, '-']);
                    updateTable({ headers, rows });
                  }}
                  className="flex-1 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  + คอลัมน์
                </button>
                {p.tableConfig.rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => updateTable({ rows: p.tableConfig!.rows.slice(0, -1) })}
                    className="px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 text-red-500 bg-white dark:bg-zinc-950"
                  >
                    - แถว
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Live Photo Grid Editor */}
          {p.customKind === 'photogrid' && p.gridConfig && (
            <section className="space-y-2 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                <LayoutGrid className="w-3.5 h-3.5" /> แก้ไขตารางภาพถ่าย
              </div>
              <select
                value={p.gridConfig.layout}
                onChange={(e) => updatePhotoGrid({ layout: e.target.value as PhotoGridConfig['layout'] })}
                className="w-full px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
              >
                <option value="2-cols">2 ช่อง แนวตั้ง</option>
                <option value="2-rows">2 ช่อง แนวนอน</option>
                <option value="3-split">3 ช่อง ผสม</option>
                <option value="4-grid">4 ช่อง กริด 2×2</option>
                <option value="6-grid">6 ช่อง กริด 3×2</option>
              </select>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-zinc-500">
                <label>
                  ช่องว่าง ({p.gridConfig.gap}px)
                  <input type="range" min={0} max={36} value={p.gridConfig.gap} onChange={(e) => updatePhotoGrid({ gap: Number(e.target.value) })} className="studio-range mt-1" />
                </label>
                <label>
                  มุมโค้ง ({p.gridConfig.borderRadius}px)
                  <input type="range" min={0} max={40} value={p.gridConfig.borderRadius} onChange={(e) => updatePhotoGrid({ borderRadius: Number(e.target.value) })} className="studio-range mt-1" />
                </label>
              </div>
              <div className="space-y-1.5">
                {p.gridConfig.slotImages.map((slot, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 p-1.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                    <span className="text-[10px] font-medium text-zinc-500 w-10 shrink-0">ช่อง {idx + 1}</span>
                    {slot?.url && <img src={slot.url} alt="" className="w-6 h-6 object-cover rounded shrink-0" />}
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          const found = assets.find((a) => a.url === e.target.value);
                          void controllerRef.current?.assignPhotoToGridSlot(idx, e.target.value, found?.name);
                        }
                      }}
                      className="flex-1 min-w-0 text-[10px] bg-transparent border border-zinc-200 dark:border-zinc-800 rounded px-1 py-0.5"
                    >
                      <option value="">{slot ? 'เปลี่ยนจากคลัง...' : 'เลือกจากคลัง...'}</option>
                      {assets.map((a) => (
                        <option key={a.id} value={a.url}>{a.name}</option>
                      ))}
                    </select>
                    <label className="p-1 rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 cursor-pointer shrink-0" title="อัปโหลดภาพลงช่องนี้">
                      <Plus className="w-3 h-3" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const up = await uploadAsset(f);
                          if (up) await controllerRef.current?.assignPhotoToGridSlot(idx, up.url, up.name);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SVG Palette Recolor */}
          {p.svgPalette && p.svgPalette.length > 0 && (
            <section className="space-y-1.5 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">สีภายในเวกเตอร์ SVG</div>
              <div className="flex flex-wrap gap-1.5">
                {p.svgPalette.map((hex) => (
                  <label key={hex} className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 cursor-pointer" title={`แทนที่สี ${hex}`}>
                    <input
                      type="color"
                      value={hex.length === 7 ? hex : '#18181b'}
                      onChange={(e) => controllerRef.current?.recolorSelectedSvg(hex, e.target.value)}
                      className="w-4 h-4 rounded border-0 cursor-pointer"
                    />
                    <span className="text-[10px] font-mono text-zinc-500">{hex}</span>
                  </label>
                ))}
              </div>
            </section>
          )}

          {/* Align & Stacking */}
          <section className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">จัดแนว ลำดับชั้น และ Blend Mode</div>
            <div className="grid grid-cols-6 gap-1">
              {[
                { id: 'left' as const, ic: <AlignStartVertical className="w-3.5 h-3.5" />, t: 'ชิดซ้าย' },
                { id: 'center' as const, ic: <AlignCenterVertical className="w-3.5 h-3.5" />, t: 'กึ่งกลางแนวนอน' },
                { id: 'right' as const, ic: <AlignEndVertical className="w-3.5 h-3.5" />, t: 'ชิดขวา' },
                { id: 'top' as const, ic: <AlignStartHorizontal className="w-3.5 h-3.5" />, t: 'ชิดบน' },
                { id: 'middle' as const, ic: <AlignCenterHorizontal className="w-3.5 h-3.5" />, t: 'กึ่งกลางแนวตั้ง' },
                { id: 'bottom' as const, ic: <AlignEndHorizontal className="w-3.5 h-3.5" />, t: 'ชิดล่าง' },
              ].map((a) => (
                <button
                  key={a.id}
                  type="button"
                  title={a.t}
                  onClick={() => controllerRef.current?.align(a.id)}
                  className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  {a.ic}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-6 gap-1">
              <button type="button" title="หน้าสุด" onClick={() => controllerRef.current?.stackOrder('front')} className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900">
                <ArrowUpToLine className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="ขึ้น 1 ชั้น" onClick={() => controllerRef.current?.stackOrder('forward')} className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900">
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="ลง 1 ชั้น" onClick={() => controllerRef.current?.stackOrder('backward')} className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900">
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="หลังสุด" onClick={() => controllerRef.current?.stackOrder('back')} className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900">
                <ArrowDownToLine className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="กระจายแนวนอน" disabled={p.count < 3} onClick={() => controllerRef.current?.distribute('horizontal')} className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-35">
                <AlignHorizontalDistributeCenter className="w-3.5 h-3.5" />
              </button>
              <button type="button" title="กระจายแนวตั้ง" disabled={p.count < 3} onClick={() => controllerRef.current?.distribute('vertical')} className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 flex justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-35">
                <AlignVerticalDistributeCenter className="w-3.5 h-3.5" />
              </button>
            </div>
            <label className="flex items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
              <span>Blend Mode</span>
              <select
                value={p.globalCompositeOperation || 'source-over'}
                onChange={(e) => controllerRef.current?.setSelectedBlendMode(e.target.value as BlendMode)}
                className="px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
              >
                {BLEND_MODES.map((bm) => (
                  <option key={bm.id} value={bm.id}>
                    {bm.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* Transform */}
          <section className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">ตำแหน่งและขนาด</span>
              <button
                type="button"
                onClick={() => setLockRatio((v) => !v)}
                className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                {lockRatio ? 'ล็อกสัดส่วน' : 'อิสระ'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-zinc-500">
                X
                <input
                  type="number"
                  value={p.left}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ left: Number(e.target.value) })}
                  className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </label>
              <label className="text-[10px] text-zinc-500">
                Y
                <input
                  type="number"
                  value={p.top}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ top: Number(e.target.value) })}
                  className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </label>
              <label className="text-[10px] text-zinc-500">
                กว้าง (W)
                <input
                  type="number"
                  value={p.width}
                  onChange={(e) => {
                    const nw = Math.max(4, Number(e.target.value) || 4);
                    if (lockRatio && p.width > 0) {
                      controllerRef.current?.updateSelectedProp({ widthTarget: nw, heightTarget: Math.round((nw * p.height) / p.width) });
                    } else {
                      controllerRef.current?.updateSelectedProp({ widthTarget: nw });
                    }
                  }}
                  className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </label>
              <label className="text-[10px] text-zinc-500">
                สูง (H)
                <input
                  type="number"
                  value={p.height}
                  onChange={(e) => {
                    const nh = Math.max(4, Number(e.target.value) || 4);
                    if (lockRatio && p.height > 0) {
                      controllerRef.current?.updateSelectedProp({ heightTarget: nh, widthTarget: Math.round((nh * p.width) / p.height) });
                    } else {
                      controllerRef.current?.updateSelectedProp({ heightTarget: nh });
                    }
                  }}
                  className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-zinc-500">
                หมุน ({p.angle}°)
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={p.angle}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ angle: Number(e.target.value) })}
                  className="studio-range mt-1.5"
                />
              </label>
              <label className="text-[10px] text-zinc-500">
                ความทึบ ({Math.round(p.opacity * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={p.opacity}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ opacity: Number(e.target.value) })}
                  className="studio-range mt-1.5"
                />
              </label>
            </div>
          </section>

          {/* Typography Section */}
          {isText && (
            <section className="space-y-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">ตัวอักษร (Typography)</div>
              <textarea
                rows={2}
                value={p.text || ''}
                onChange={(e) => controllerRef.current?.updateSelectedProp({ text: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 resize-none"
              />
              <select
                value={p.fontFamily || 'Anuphan'}
                onChange={(e) => controllerRef.current?.updateSelectedProp({ fontFamily: e.target.value })}
                className="w-full px-2 py-1.5 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
              >
                {allFonts.map((f) => (
                  <option key={`${f.category}_${f.family}`} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] text-zinc-500">
                  ขนาดฟอนต์
                  <input
                    type="number"
                    min={8}
                    max={240}
                    value={p.fontSize || 28}
                    onChange={(e) => controllerRef.current?.updateSelectedProp({ fontSize: Number(e.target.value) })}
                    className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                  />
                </label>
                <label className="text-[10px] text-zinc-500">
                  น้ำหนัก
                  <select
                    value={String(p.fontWeight || 'normal')}
                    onChange={(e) => controllerRef.current?.updateSelectedProp({ fontWeight: e.target.value })}
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  >
                    <option value="300">บาง (300)</option>
                    <option value="normal">ปกติ (400)</option>
                    <option value="500">กลาง (500)</option>
                    <option value="600">กึ่งหนา (600)</option>
                    <option value="bold">หนา (700)</option>
                  </select>
                </label>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    controllerRef.current?.updateSelectedProp({
                      fontWeight: p.fontWeight === 'bold' || Number(p.fontWeight) >= 700 ? 'normal' : 'bold',
                    })
                  }
                  className={`flex-1 py-1.5 rounded border flex justify-center ${
                    p.fontWeight === 'bold' || Number(p.fontWeight) >= 700
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    controllerRef.current?.updateSelectedProp({ fontStyle: p.fontStyle === 'italic' ? 'normal' : 'italic' })
                  }
                  className={`flex-1 py-1.5 rounded border flex justify-center ${
                    p.fontStyle === 'italic'
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.updateSelectedProp({ underline: !p.underline })}
                  className={`flex-1 py-1.5 rounded border flex justify-center ${
                    p.underline
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <Underline className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.updateSelectedProp({ linethrough: !p.linethrough })}
                  className={`flex-1 py-1.5 rounded border flex justify-center ${
                    p.linethrough
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <Strikethrough className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                {(['left', 'center', 'right'] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => controllerRef.current?.updateSelectedProp({ textAlign: al })}
                    className={`flex-1 py-1.5 rounded border flex justify-center ${
                      p.textAlign === al
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {al === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                    {al === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                    {al === 'right' && <AlignRight className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] text-zinc-500">
                  ระยะบรรทัด ({p.lineHeight?.toFixed(2)})
                  <input
                    type="range"
                    min={0.8}
                    max={2.4}
                    step={0.05}
                    value={p.lineHeight || 1.25}
                    onChange={(e) => controllerRef.current?.updateSelectedProp({ lineHeight: Number(e.target.value) })}
                    className="studio-range mt-1"
                  />
                </label>
                <label className="text-[10px] text-zinc-500">
                  ระยะอักษร ({p.charSpacing || 0})
                  <input
                    type="range"
                    min={-100}
                    max={500}
                    step={10}
                    value={p.charSpacing || 0}
                    onChange={(e) => controllerRef.current?.updateSelectedProp({ charSpacing: Number(e.target.value) })}
                    className="studio-range mt-1"
                  />
                </label>
              </div>
              <label className="block text-[10px] text-zinc-500">
                ข้อความโค้ง (Text on Path: {p.curveAmount || 0})
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={p.curveAmount || 0}
                  onChange={(e) => controllerRef.current?.setSelectedCurve(Number(e.target.value))}
                  className="studio-range mt-1"
                />
              </label>
              <label className="flex items-center justify-between text-[11px] text-zinc-600 dark:text-zinc-400">
                <span>สีพื้นหลังข้อความ</span>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={p.textBackgroundColor || '#fef08a'}
                    onChange={(e) => controllerRef.current?.updateSelectedProp({ textBackgroundColor: e.target.value })}
                    className="w-6 h-6 rounded"
                  />
                  {p.textBackgroundColor && (
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.updateSelectedProp({ textBackgroundColor: '' })}
                      className="text-[10px] underline text-zinc-500"
                    >
                      ล้าง
                    </button>
                  )}
                </div>
              </label>
              <div>
                <div className="text-[10px] text-zinc-500 mb-1">เอฟเฟกต์ข้อความ</div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'none', label: 'ปกติ' },
                    { id: 'shadow', label: 'เงา' },
                    { id: 'lift', label: 'ลอย' },
                    { id: 'outline', label: 'ขอบขาว' },
                    { id: 'hollow', label: 'ตัวโปร่ง' },
                    { id: 'neon', label: 'นีออน' },
                    { id: 'echo', label: 'สะท้อน' },
                  ].map((ef) => (
                    <button
                      key={ef.id}
                      type="button"
                      onClick={() => controllerRef.current?.setSelectedTextEffect(ef.id)}
                      className={`py-1 text-[10px] rounded border ${
                        p.textEffect === ef.id
                          ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                      }`}
                    >
                      {ef.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Image Editor Section */}
          {isImage && (
            <section className="space-y-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">Photo Studio</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => controllerRef.current?.openCropModal()}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs font-medium"
                >
                  <Crop className="w-3.5 h-3.5" />
                  ครอปภาพ
                </button>
                <button
                  type="button"
                  onClick={() => void controllerRef.current?.removeSelectedImageBg()}
                  className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  ลบพื้นหลัง
                </button>
              </div>
              <label className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                เปลี่ยนรูปภาพนี้ (Replace)
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const up = await uploadAsset(f);
                    if (up) await controllerRef.current?.replaceSelectedImageFromUrl(up.url, up.name);
                    e.target.value = '';
                  }}
                />
              </label>

              <div>
                <div className="text-[10px] text-zinc-500 mb-1">มาสก์รูปทรง (Mask & Focal Point)</div>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'none', label: 'ปกติ' },
                    { id: 'circle', label: 'วงกลม' },
                    { id: 'rounded', label: 'ขอบมน' },
                    { id: 'diamond', label: 'เพชร' },
                    { id: 'hexagon', label: '6 เหลี่ยม' },
                    { id: 'star', label: 'ดาว' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => controllerRef.current?.setSelectedImageMask(m.id, 0, 0, 1)}
                      className={`py-1 text-[10px] rounded border ${
                        p.maskShape === m.id
                          ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 font-medium'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {p.maskShape && p.maskShape !== 'none' && (
                  <div className="mt-2 space-y-1.5 p-2 rounded bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-500">
                    <label className="block">
                      จุดโฟกัส X ({Math.round((p.maskFocalX ?? 0) * 100)}%)
                      <input
                        type="range"
                        min={-0.8}
                        max={0.8}
                        step={0.05}
                        value={p.maskFocalX ?? 0}
                        onChange={(e) =>
                          controllerRef.current?.setSelectedImageMask(p.maskShape!, Number(e.target.value), p.maskFocalY ?? 0, p.maskScale ?? 1)
                        }
                        className="studio-range mt-0.5"
                      />
                    </label>
                    <label className="block">
                      จุดโฟกัส Y ({Math.round((p.maskFocalY ?? 0) * 100)}%)
                      <input
                        type="range"
                        min={-0.8}
                        max={0.8}
                        step={0.05}
                        value={p.maskFocalY ?? 0}
                        onChange={(e) =>
                          controllerRef.current?.setSelectedImageMask(p.maskShape!, p.maskFocalX ?? 0, Number(e.target.value), p.maskScale ?? 1)
                        }
                        className="studio-range mt-0.5"
                      />
                    </label>
                    <label className="block">
                      ขนาดกรอบมาสก์ ({Math.round((p.maskScale ?? 1) * 100)}%)
                      <input
                        type="range"
                        min={0.4}
                        max={1.6}
                        step={0.05}
                        value={p.maskScale ?? 1}
                        onChange={(e) =>
                          controllerRef.current?.setSelectedImageMask(p.maskShape!, p.maskFocalX ?? 0, p.maskFocalY ?? 0, Number(e.target.value))
                        }
                        className="studio-range mt-0.5"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div>
                <div className="text-[10px] text-zinc-500 mb-1">ฟิลเตอร์สำเร็จรูป</div>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'original', label: 'ต้นฉบับ' },
                    { id: 'vivid', label: 'สีสด' },
                    { id: 'warm', label: 'โทนอุ่น' },
                    { id: 'cool', label: 'โทนเย็น' },
                    { id: 'noir', label: 'ขาวดำ' },
                    { id: 'soft', label: 'นุ่มนวล' },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => applyFilterPreset(pr.id)}
                      className="py-1 text-[10px] rounded border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>
              {[
                { key: 'brightness', label: 'ความสว่าง', min: -0.6, max: 0.6, step: 0.02, val: p.brightness ?? 0 },
                { key: 'contrast', label: 'คอนทราสต์', min: -0.6, max: 0.6, step: 0.02, val: p.contrast ?? 0 },
                { key: 'saturation', label: 'ความอิ่มสี', min: -1, max: 1, step: 0.04, val: p.saturation ?? 0 },
                { key: 'blur', label: 'ความเบลอ', min: 0, max: 0.8, step: 0.02, val: p.blur ?? 0 },
                { key: 'sharpen', label: 'คมชัด (Sharpen)', min: 0, max: 1.5, step: 0.05, val: p.sharpen ?? 0 },
              ].map((fl) => (
                <label key={fl.key} className="block text-[10px] text-zinc-500">
                  <div className="flex justify-between mb-0.5">
                    <span>{fl.label}</span>
                    <span className="tabular-nums">{Math.round(fl.val * 100)}</span>
                  </div>
                  <input
                    type="range"
                    min={fl.min}
                    max={fl.max}
                    step={fl.step}
                    value={fl.val}
                    onChange={(e) => emitImageFilters({ [fl.key]: Number(e.target.value) })}
                    className="studio-range"
                  />
                </label>
              ))}
              <div className="flex gap-1.5 text-[10px]">
                {[
                  { key: 'grayscale', label: 'ขาวดำ', active: Boolean(p.grayscale) },
                  { key: 'sepia', label: 'ซีเปีย', active: Boolean(p.sepia) },
                  { key: 'invert', label: 'กลับสี', active: Boolean(p.invert) },
                  { key: 'duotoneEnabled', label: 'Duotone', active: Boolean(p.duotoneEnabled) },
                ].map((tg) => (
                  <button
                    key={tg.key}
                    type="button"
                    onClick={() => emitImageFilters({ [tg.key]: !tg.active })}
                    className={`flex-1 py-1 rounded border ${
                      tg.active
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {tg.label}
                  </button>
                ))}
              </div>
              {p.duotoneEnabled && (
                <div className="grid grid-cols-2 gap-2 p-2 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 text-[10px] text-zinc-500">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={p.duotoneDark || '#0f172a'}
                      onChange={(e) => emitImageFilters({ duotoneDark: e.target.value })}
                      className="w-5 h-5"
                    />
                    โทนเข้ม (Shadow)
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={p.duotoneLight || '#f59e0b'}
                      onChange={(e) => emitImageFilters({ duotoneLight: e.target.value })}
                      className="w-5 h-5"
                    />
                    โทนสว่าง (Highlight)
                  </label>
                </div>
              )}
            </section>
          )}

          {/* Color & Fill */}
          {!isImage && (
            <section className="space-y-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">สีเติม (Fill)</span>
                <div className="flex rounded border border-zinc-200 dark:border-zinc-800 overflow-hidden text-[10px]">
                  <button
                    type="button"
                    onClick={() => setFillMode('solid')}
                    className={`px-2 py-0.5 ${fillMode === 'solid' ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : ''}`}
                  >
                    สีทึบ
                  </button>
                  <button
                    type="button"
                    onClick={() => setFillMode('gradient')}
                    className={`px-2 py-0.5 ${fillMode === 'gradient' ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900' : ''}`}
                  >
                    ไล่สี
                  </button>
                </div>
              </div>

              {brandColors.length > 0 && fillMode === 'solid' && (
                <div>
                  <div className="text-[10px] text-zinc-500 mb-1">สีประจำแบรนด์ (Brand Colors)</div>
                  <div className="flex flex-wrap gap-1">
                    {brandColors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => controllerRef.current?.updateSelectedProp({ fill: c })}
                        className="w-5 h-5 rounded border border-zinc-300 dark:border-zinc-700 hover:scale-110 transition-transform"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              )}

              {fillMode === 'solid' ? (
                <>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={p.fill}
                      onChange={(e) => controllerRef.current?.updateSelectedProp({ fill: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer border border-zinc-200 dark:border-zinc-700"
                    />
                    <input
                      type="text"
                      value={p.fill}
                      onChange={(e) => {
                        if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
                          controllerRef.current?.updateSelectedProp({ fill: e.target.value });
                        }
                      }}
                      className="flex-1 px-2 py-1.5 text-xs font-mono rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['r', 'g', 'b'] as const).map((ch) => (
                      <label key={ch} className="text-[10px] text-zinc-500 uppercase">
                        {ch}
                        <input
                          type="number"
                          min={0}
                          max={255}
                          value={rgb[ch]}
                          onChange={(e) => {
                            const next = { ...rgb, [ch]: Number(e.target.value) };
                            controllerRef.current?.updateSelectedProp({ fill: rgbToHex(next.r, next.g, next.b) });
                          }}
                          className="w-full mt-0.5 px-1.5 py-1 text-[11px] tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {COLOR_SWATCHES.slice(0, 16).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => controllerRef.current?.updateSelectedProp({ fill: c })}
                        className="h-5 rounded border border-zinc-300/60 dark:border-zinc-700"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <label className="flex items-center gap-1.5">
                      <input type="color" value={gradStart} onChange={(e) => setGradStart(e.target.value)} className="w-6 h-6" />
                      เริ่ม
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="color" value={gradEnd} onChange={(e) => setGradEnd(e.target.value)} className="w-6 h-6" />
                      จบ
                    </label>
                  </div>
                  <div className="flex gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setGradKind('linear')}
                      className={`flex-1 py-1 rounded border ${gradKind === 'linear' ? 'border-zinc-900 dark:border-zinc-100' : 'border-zinc-200 dark:border-zinc-800'}`}
                    >
                      Linear
                    </button>
                    <button
                      type="button"
                      onClick={() => setGradKind('radial')}
                      className={`flex-1 py-1 rounded border ${gradKind === 'radial' ? 'border-zinc-900 dark:border-zinc-100' : 'border-zinc-200 dark:border-zinc-800'}`}
                    >
                      Radial
                    </button>
                  </div>
                  {gradKind === 'linear' && (
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={gradAngle}
                      onChange={(e) => setGradAngle(Number(e.target.value))}
                      className="studio-range"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.setSelectedGradientFill(gradStart, gradEnd, gradAngle, gradKind)}
                    className="w-full py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  >
                    ใช้สีไล่ระดับ
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Border / Corner */}
          <section className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">เส้นขอบและมุมโค้ง</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-zinc-500 flex items-center gap-1.5">
                <input
                  type="color"
                  value={p.stroke}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ stroke: e.target.value })}
                  className="w-6 h-6 rounded"
                />
                สีขอบ
              </label>
              <label className="text-[10px] text-zinc-500">
                ความหนา ({p.strokeWidth}px)
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={p.strokeWidth}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ strokeWidth: Number(e.target.value) })}
                  className="studio-range mt-1"
                />
              </label>
            </div>
            {p.type === 'rect' && (
              <label className="block text-[10px] text-zinc-500">
                มุมโค้ง ({p.rx}px)
                <input
                  type="range"
                  min={0}
                  max={120}
                  value={p.rx}
                  onChange={(e) => controllerRef.current?.updateSelectedProp({ rx: Number(e.target.value) })}
                  className="studio-range mt-1"
                />
              </label>
            )}
          </section>

          {/* Shadow / Glow */}
          <section className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">เงาและเรืองแสง</span>
              <input
                type="checkbox"
                checked={p.shadowEnabled}
                onChange={(e) =>
                  controllerRef.current?.setSelectedShadow(
                    e.target.checked,
                    p.shadowColor,
                    p.shadowBlur,
                    p.shadowOffsetX,
                    p.shadowOffsetY
                  )
                }
                className="w-4 h-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>
            {p.shadowEnabled && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={p.shadowColor}
                    onChange={(e) =>
                      controllerRef.current?.setSelectedShadow(true, e.target.value, p.shadowBlur, p.shadowOffsetX, p.shadowOffsetY)
                    }
                    className="w-6 h-6 rounded"
                  />
                  <span className="text-[11px] font-mono text-zinc-500">{p.shadowColor}</span>
                </div>
                <label className="block text-[10px] text-zinc-500">
                  ความฟุ้ง ({p.shadowBlur})
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={p.shadowBlur}
                    onChange={(e) =>
                      controllerRef.current?.setSelectedShadow(true, p.shadowColor, Number(e.target.value), p.shadowOffsetX, p.shadowOffsetY)
                    }
                    className="studio-range mt-1"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-zinc-500">
                    X ({p.shadowOffsetX})
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      value={p.shadowOffsetX}
                      onChange={(e) =>
                        controllerRef.current?.setSelectedShadow(true, p.shadowColor, p.shadowBlur, Number(e.target.value), p.shadowOffsetY)
                      }
                      className="studio-range mt-1"
                    />
                  </label>
                  <label className="text-[10px] text-zinc-500">
                    Y ({p.shadowOffsetY})
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      value={p.shadowOffsetY}
                      onChange={(e) =>
                        controllerRef.current?.setSelectedShadow(true, p.shadowColor, p.shadowBlur, p.shadowOffsetX, Number(e.target.value))
                      }
                      className="studio-range mt-1"
                    />
                  </label>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </aside>
    </>
  );
};
