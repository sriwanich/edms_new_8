import React, { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  SIZE_PRESETS,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_THAI,
  UNIT_PX_PER,
} from '../lib/constants';
import type { DesignUnit } from '../types';

export const NewDesignModal: React.FC = () => {
  const open = useStudioStore((s) => s.newDesignModalOpen);
  const setOpen = useStudioStore((s) => s.setNewDesignModalOpen);
  const folders = useStudioStore((s) => s.folders);
  const createNewProject = useStudioStore((s) => s.createNewProject);

  const [name, setName] = useState('งานออกแบบใหม่');
  const [unit, setUnit] = useState<DesignUnit>('px');
  const [widthVal, setWidthVal] = useState(1080);
  const [heightVal, setHeightVal] = useState(1080);
  const [category, setCategory] = useState('Facebook Post');
  const [background, setBackground] = useState('#ffffff');
  const [folderId, setFolderId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const toPx = (val: number, u: DesignUnit) => Math.max(50, Math.min(8000, Math.round(val * UNIT_PX_PER[u])));

  const handleUnitChange = (nextUnit: DesignUnit) => {
    const pxW = widthVal * UNIT_PX_PER[unit];
    const pxH = heightVal * UNIT_PX_PER[unit];
    setUnit(nextUnit);
    setWidthVal(Number((pxW / UNIT_PX_PER[nextUnit]).toFixed(nextUnit === 'px' ? 0 : 1)));
    setHeightVal(Number((pxH / UNIT_PX_PER[nextUnit]).toFixed(nextUnit === 'px' ? 0 : 1)));
  };

  const applyPreset = (w: number, h: number, cat: string, label: string) => {
    setUnit('px');
    setWidthVal(w);
    setHeightVal(h);
    setCategory(cat);
    if (name === 'งานออกแบบใหม่' || !name.trim()) {
      setName(label);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createNewProject({
        name: name.trim() || 'งานออกแบบใหม่',
        width: toPx(widthVal, unit),
        height: toPx(heightVal, unit),
        unit,
        category,
        background,
        folderId: folderId || null,
      });
      setName('งานออกแบบใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-3xl rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">สร้างงานออกแบบใหม่</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">กำหนดขนาดแคนวาสเองหรือเลือกจากขนาดมาตรฐาน</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto studio-scroll p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ชื่อเอกสาร</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 md:col-span-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ความกว้าง</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={widthVal}
                  onChange={(e) => setWidthVal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ความสูง</label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={heightVal}
                  onChange={(e) => setHeightVal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">หน่วยวัด</label>
                <select
                  value={unit}
                  onChange={(e) => handleUnitChange(e.target.value as DesignUnit)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
                >
                  <option value="px">px (พิกเซล)</option>
                  <option value="mm">mm (มิลลิเมตร)</option>
                  <option value="cm">cm (เซนติเมตร)</option>
                  <option value="in">in (นิ้ว)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">หมวดหมู่</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
              >
                {TEMPLATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {TEMPLATE_CATEGORY_THAI[c] || c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">สีพื้นหลัง</label>
                <div className="flex items-center gap-2 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 bg-white dark:bg-zinc-900">
                  <input
                    type="color"
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    className="w-full text-xs font-mono bg-transparent text-zinc-900 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">โฟลเดอร์</label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                >
                  <option value="">ไม่ระบุ</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">ขนาดมาตรฐานยอดนิยม</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {SIZE_PRESETS.map((p) => {
                const active = toPx(widthVal, unit) === p.width && toPx(heightVal, unit) === p.height;
                const maxSide = Math.max(p.width, p.height);
                const rw = Math.max(18, Math.round((p.width / maxSide) * 34));
                const rh = Math.max(14, Math.round((p.height / maxSide) * 34));
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.width, p.height, p.category, p.label)}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <div className="h-10 flex items-center justify-center mb-1.5">
                      <div
                        style={{ width: rw, height: rh }}
                        className="border border-zinc-400 dark:border-zinc-500 bg-zinc-100 dark:bg-zinc-800 rounded-[2px]"
                      />
                    </div>
                    <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100 truncate">{p.label}</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">{p.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <span className="text-xs text-zinc-500 tabular-nums">
              ขนาดจริง: {toPx(widthVal, unit)} × {toPx(heightVal, unit)} px
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {submitting ? 'กำลังสร้าง...' : 'สร้างงานออกแบบ'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
