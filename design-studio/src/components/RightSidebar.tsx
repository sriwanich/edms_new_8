import React, { useState } from 'react';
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
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { BUILTIN_FONTS, COLOR_SWATCHES } from '../lib/constants';
import { fixMojibake } from '../lib/stringUtils';
import type { CanvasController } from './CanvasStage';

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
  const [fillMode, setFillMode] = useState<'solid' | 'gradient'>('solid');
  const [gradStart, setGradStart] = useState('#09090b');
  const [gradEnd, setGradEnd] = useState('#3b82f6');
  const [gradAngle, setGradAngle] = useState(135);
  const [gradKind, setGradKind] = useState<'linear' | 'radial'>('linear');
  const [lockRatio, setLockRatio] = useState(true);

  if (!open) return null;

  const isText = p ? p.type.toLowerCase().includes('text') : false;
  const isImage = p ? p.type.toLowerCase() === 'image' : false;

  const allFonts = [
    ...BUILTIN_FONTS,
    ...customFonts.map((f) => ({ label: `${f.family} (กำหนดเอง)`, family: f.family, lang: 'TH/EN' as const, category: 'Custom' })),
  ];

  const rgb = p ? hexToRgb(p.fill) : { r: 0, g: 0, b: 0 };

  const applyFilterPreset = (preset: string) => {
    if (!controllerRef.current) return;
    const map: Record<string, any> = {
      original: { brightness: 0, contrast: 0, saturation: 0, blur: 0, grayscale: false, sepia: false, invert: false },
      vivid: { brightness: 0.08, contrast: 0.2, saturation: 0.35, blur: 0, grayscale: false, sepia: false, invert: false },
      warm: { brightness: 0.06, contrast: 0.05, saturation: 0.15, blur: 0, grayscale: false, sepia: true, invert: false },
      cool: { brightness: 0.04, contrast: 0.12, saturation: -0.2, blur: 0, grayscale: false, sepia: false, invert: false },
      noir: { brightness: 0.02, contrast: 0.3, saturation: 0, blur: 0, grayscale: true, sepia: false, invert: false },
      soft: { brightness: 0.12, contrast: -0.1, saturation: -0.15, blur: 0.08, grayscale: false, sepia: false, invert: false },
    };
    if (map[preset]) controllerRef.current.updateSelectedImageFilters(map[preset]);
  };

  const applyTextEffect = (effect: string) => {
    if (!controllerRef.current || !p) return;
    if (effect === 'none') {
      controllerRef.current.setSelectedShadow(false, '#000000', 0, 0, 0);
      controllerRef.current.updateSelectedProp({ strokeWidth: 0, stroke: undefined });
    } else if (effect === 'shadow') {
      controllerRef.current.setSelectedShadow(true, '#000000', 10, 3, 4);
    } else if (effect === 'lift') {
      controllerRef.current.setSelectedShadow(true, '#18181b', 22, 0, 8);
    } else if (effect === 'outline') {
      controllerRef.current.updateSelectedProp({ stroke: '#09090b', strokeWidth: 2 });
    } else if (effect === 'glow') {
      controllerRef.current.setSelectedShadow(true, '#3b82f6', 24, 0, 0);
    }
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 top-12 sm:top-14 z-30 bg-black/35 lg:hidden"
      />
      <aside className="fixed top-12 sm:top-14 bottom-0 right-0 z-40 w-[min(280px,88vw)] lg:static lg:h-full lg:w-[280px] shrink-0 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col shadow-xl lg:shadow-none">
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
          คลิกเลือกวัตถุบนแคนวาสเพื่อแก้ไขตำแหน่ง สี ฟอนต์ ฟิลเตอร์ และเอฟเฟกต์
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
                title="รวมกลุ่ม"
              >
                <Group className="w-3.5 h-3.5" />
              </button>
            )}
            {p.isGroup && (
              <button
                type="button"
                onClick={() => controllerRef.current?.ungroupSelection()}
                className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                title="แยกกลุ่ม"
              >
                <Ungroup className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => controllerRef.current?.deleteSelected()}
              className="ml-auto p-1.5 rounded-md border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
              title="ลบวัตถุ"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Align & Stacking */}
          <section className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">จัดแนวและลำดับชั้น</div>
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
                  <option key={f.family} value={f.family}>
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
                <div className="grid grid-cols-5 gap-1">
                  {[
                    { id: 'none', label: 'ปกติ' },
                    { id: 'shadow', label: 'เงา' },
                    { id: 'lift', label: 'ลอย' },
                    { id: 'outline', label: 'ขอบ' },
                    { id: 'glow', label: 'เรือง' },
                  ].map((ef) => (
                    <button
                      key={ef.id}
                      type="button"
                      onClick={() => applyTextEffect(ef.id)}
                      className="py-1 text-[10px] rounded border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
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
              <div className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">แก้ไขรูปภาพ</div>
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
              <div>
                <div className="text-[10px] text-zinc-500 mb-1">มาสก์รูปทรง (Mask)</div>
                <div className="grid grid-cols-5 gap-1">
                  {[
                    { id: 'none', label: 'ปกติ' },
                    { id: 'circle', label: 'วงกลม' },
                    { id: 'rounded', label: 'มน' },
                    { id: 'diamond', label: 'เพชร' },
                    { id: 'hexagon', label: '6 เหลี่ยม' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => controllerRef.current?.setSelectedImageMask(m.id)}
                      className={`py-1 text-[10px] rounded border ${
                        p.maskShape === m.id
                          ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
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
                    onChange={(e) => {
                      controllerRef.current?.updateSelectedImageFilters({
                        brightness: p.brightness ?? 0,
                        contrast: p.contrast ?? 0,
                        saturation: p.saturation ?? 0,
                        blur: p.blur ?? 0,
                        grayscale: Boolean(p.grayscale),
                        sepia: Boolean(p.sepia),
                        invert: Boolean(p.invert),
                        [fl.key]: Number(e.target.value),
                      });
                    }}
                    className="studio-range"
                  />
                </label>
              ))}
              <div className="flex gap-1.5 text-[10px]">
                {[
                  { key: 'grayscale', label: 'ขาวดำ', active: Boolean(p.grayscale) },
                  { key: 'sepia', label: 'ซีเปีย', active: Boolean(p.sepia) },
                  { key: 'invert', label: 'กลับสี', active: Boolean(p.invert) },
                ].map((tg) => (
                  <button
                    key={tg.key}
                    type="button"
                    onClick={() =>
                      controllerRef.current?.updateSelectedImageFilters({
                        brightness: p.brightness ?? 0,
                        contrast: p.contrast ?? 0,
                        saturation: p.saturation ?? 0,
                        blur: p.blur ?? 0,
                        grayscale: Boolean(p.grayscale),
                        sepia: Boolean(p.sepia),
                        invert: Boolean(p.invert),
                        [tg.key]: !tg.active,
                      })
                    }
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
