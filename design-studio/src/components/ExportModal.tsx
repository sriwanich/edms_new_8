import React, { useState } from 'react';
import { X, Download, Printer } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import type { ExportOptions } from '../types';

interface ExportModalProps {
  onExport: (options: ExportOptions) => Promise<void>;
}

const FORMATS: Array<{ id: ExportOptions['format']; label: string; desc: string }> = [
  { id: 'png', label: 'PNG', desc: 'คมชัด รองรับพื้นหลังโปร่งใส' },
  { id: 'jpg', label: 'JPG', desc: 'ไฟล์ขนาดเล็ก เหมาะกับแชร์ออนไลน์' },
  { id: 'webp', label: 'WEBP', desc: 'บีบอัดทันสมัย เหมาะกับเว็บไซต์' },
  { id: 'svg', label: 'SVG', desc: 'เวกเตอร์ขยายไม่แตก' },
  { id: 'pdf', label: 'PDF', desc: 'เอกสารมาตรฐานหลายหน้า' },
  { id: 'print-pdf', label: 'Print PDF', desc: 'พร้อมระยะตก (Bleed) และมาร์กตัด' },
  { id: 'zip', label: 'ZIP รวมทุกหน้า', desc: 'แพ็กรูปภาพทุกหน้าเป็นไฟล์ .zip' },
  { id: 'edmsjson', label: 'Project JSON', desc: 'สำรองไฟล์ .edmsdesign.json เต็มรูปแบบ' },
];

export const ExportModal: React.FC<ExportModalProps> = ({ onExport }) => {
  const open = useStudioStore((s) => s.exportModalOpen);
  const setOpen = useStudioStore((s) => s.setExportModalOpen);
  const activeProject = useStudioStore((s) => s.activeProject);
  const pages = useStudioStore((s) => s.pages);
  const selectedProps = useStudioStore((s) => s.selectedProps);

  const [format, setFormat] = useState<ExportOptions['format']>('png');
  const [scope, setScope] = useState<ExportOptions['scope']>('current');
  const [zipImageFormat, setZipImageFormat] = useState<'png' | 'jpg' | 'webp'>('png');
  const [scale, setScale] = useState(2);
  const [dpi, setDpi] = useState(300);
  const [quality, setQuality] = useState(0.92);
  const [transparentBg, setTransparentBg] = useState(false);
  const [pdfSize, setPdfSize] = useState<ExportOptions['pdfSize']>('match');
  const [bleedMm, setBleedMm] = useState(3);
  const [cropMarks, setCropMarks] = useState(true);
  const [exporting, setExporting] = useState(false);

  if (!open || !activeProject) return null;

  const isRaster = format === 'png' || format === 'jpg' || format === 'webp' || format === 'zip';
  const isPdf = format === 'pdf' || format === 'print-pdf';
  const isPrint = format === 'print-pdf';
  const isJson = format === 'edmsjson';

  const handleRun = async () => {
    setExporting(true);
    try {
      await onExport({
        format,
        scope: format === 'zip' || format === 'edmsjson' ? 'all' : scope,
        zipImageFormat,
        scale,
        dpi,
        quality,
        transparentBg: format === 'jpg' || (format === 'zip' && zipImageFormat === 'jpg') ? false : transparentBg,
        pdfSize,
        bleedMm,
        cropMarks,
      });
      setOpen(false);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            {isPrint ? <Printer className="w-4 h-4 text-zinc-700 dark:text-zinc-300" /> : <Download className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />}
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">ส่งออกและดาวน์โหลด</h2>
              <p className="text-[11px] text-zinc-500 tabular-nums">
                {activeProject.width} × {activeProject.height} px · {pages.length} หน้า
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto studio-scroll">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">รูปแบบไฟล์</label>
            <div className="grid grid-cols-2 gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    format === f.id
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                  }`}
                >
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{f.label}</div>
                  <div className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">{f.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {format === 'zip' && (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">รูปแบบภาพภายใน ZIP</label>
              <div className="grid grid-cols-3 gap-2">
                {(['png', 'jpg', 'webp'] as const).map((ext) => (
                  <button
                    key={ext}
                    type="button"
                    onClick={() => setZipImageFormat(ext)}
                    className={`py-1.5 text-xs font-medium uppercase rounded-lg border ${
                      zipImageFormat === ext
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {ext}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isJson && format !== 'zip' && (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ขอบเขตการส่งออก</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'current', label: 'หน้าปัจจุบัน' },
                  { id: 'all', label: `ทุกหน้า (${pages.length})` },
                  { id: 'selection', label: 'วัตถุที่เลือก', disabled: !selectedProps || isPdf },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    onClick={() => setScope(item.id as ExportOptions['scope'])}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                      scope === item.id
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(isRaster || isPdf) && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  ความละเอียด (Scale)
                </label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`flex-1 py-1.5 text-xs font-medium tabular-nums rounded-md border ${
                        scale === s
                          ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
                <div className="text-[10px] text-zinc-500 mt-1 tabular-nums">
                  {activeProject.width * scale} × {activeProject.height * scale} px
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">DPI</label>
                <select
                  value={dpi}
                  onChange={(e) => setDpi(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs tabular-nums rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                >
                  <option value={72}>72 DPI (หน้าจอ)</option>
                  <option value={150}>150 DPI (มาตรฐาน)</option>
                  <option value={300}>300 DPI (งานพิมพ์)</option>
                </select>
              </div>
            </div>
          )}

          {(format === 'jpg' || format === 'webp' || (format === 'zip' && zipImageFormat !== 'png')) && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">คุณภาพการบีบอัด</label>
                <span className="text-xs tabular-nums text-zinc-500">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.02}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="studio-range"
              />
            </div>
          )}

          {(format === 'png' || format === 'webp' || format === 'svg' || (format === 'zip' && zipImageFormat !== 'jpg')) && (
            <label className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">พื้นหลังโปร่งใส (Transparent)</div>
                <div className="text-[11px] text-zinc-500">ไม่เติมสีพื้นหลังในไฟล์ที่ส่งออก</div>
              </div>
              <input
                type="checkbox"
                checked={transparentBg}
                onChange={(e) => setTransparentBg(e.target.checked)}
                className="w-4 h-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>
          )}

          {isPdf && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ขนาดหน้ากระดาษ PDF</label>
                <select
                  value={pdfSize}
                  onChange={(e) => setPdfSize(e.target.value as ExportOptions['pdfSize'])}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                >
                  <option value="match">ตามสัดส่วนงานออกแบบ</option>
                  <option value="a4">A4 (210 × 297 มม.)</option>
                  <option value="a3">A3 (297 × 420 มม.)</option>
                  <option value="letter">Letter (8.5 × 11 นิ้ว)</option>
                </select>
              </div>
              {isPrint && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      ระยะตก (Bleed mm)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={bleedMm}
                      onChange={(e) => setBleedMm(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 text-xs tabular-nums rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-5 cursor-pointer text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={cropMarks}
                      onChange={(e) => setCropMarks(e.target.checked)}
                      className="w-4 h-4 accent-zinc-900 dark:accent-zinc-100"
                    />
                    แสดงมาร์กตัด (Crop Marks)
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'กำลังสร้างไฟล์...' : `ดาวน์โหลด ${format === 'edmsjson' ? 'JSON' : format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
