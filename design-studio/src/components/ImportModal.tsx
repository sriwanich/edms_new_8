import React, { useState } from 'react';
import { X, Upload, FileCode2, FileImage, FileText, FileJson, Layers } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { parseEdmsDesignFile, rasterizePdfFile, readFileAsText, type ImportedPdfPageResult } from '../lib/importEngine';
import type { CanvasController } from './CanvasStage';
import type { DesignPage } from '../types';

interface ImportModalProps {
  controllerRef?: React.MutableRefObject<CanvasController | null>;
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const [meta, b64] = dataUrl.split(',');
  const mime = (meta.match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

export const ImportModal: React.FC<ImportModalProps> = ({ controllerRef }) => {
  const open = useStudioStore((s) => s.importModalOpen);
  const setOpen = useStudioStore((s) => s.setImportModalOpen);
  const mode = useStudioStore((s) => s.mode);
  const activeProject = useStudioStore((s) => s.activeProject);
  const uploadAsset = useStudioStore((s) => s.uploadAsset);
  const createNewProject = useStudioStore((s) => s.createNewProject);
  const appendPages = useStudioStore((s) => s.appendPages);
  const notify = useStudioStore((s) => s.notify);

  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<{ fileName: string; pages: ImportedPdfPageResult[] } | null>(null);
  const [pdfInsertMode, setPdfInsertMode] = useState<'new_project' | 'append_pages' | 'current_page'>('new_project');

  if (!open) return null;

  const isInEditor = mode === 'editor' && Boolean(activeProject && controllerRef?.current);

  const handleFile = async (file: File) => {
    setBusy(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.edmsdesign.json') || (file.type === 'application/json' && lower.endsWith('.json'))) {
        const parsed = await parseEdmsDesignFile(file);
        await createNewProject({
          name: parsed.name,
          width: parsed.width,
          height: parsed.height,
          unit: parsed.unit,
          category: parsed.category,
          background: parsed.background,
          pages: parsed.pages,
        });
        setOpen(false);
        notify(`นำเข้าโปรเจกต์ "${parsed.name}" (${parsed.pages.length} หน้า) แล้ว`, 'success');
        return;
      }

      if (file.type === 'image/svg+xml' || lower.endsWith('.svg')) {
        const svgText = await readFileAsText(file);
        const title = file.name.replace(/\.svg$/i, '');
        if (isInEditor && controllerRef?.current) {
          await controllerRef.current.addCustomSvg(svgText, title);
          setOpen(false);
          notify(`แทรกเวกเตอร์ SVG "${title}" ลงบนแคนวาสแล้ว`, 'success');
        } else {
          await createNewProject({ name: title, width: 1080, height: 1080, unit: 'px', category: 'Poster' });
          setTimeout(() => {
            void controllerRef?.current?.addCustomSvg(svgText, title);
          }, 350);
          setOpen(false);
        }
        return;
      }

      if (file.type === 'application/pdf' || lower.endsWith('.pdf')) {
        const pages = await rasterizePdfFile(file, 8, 2);
        if (pages.length === 0) throw new Error('ไม่พบหน้าที่สามารถอ่านได้ในไฟล์ PDF');
        setPdfPreview({ fileName: file.name.replace(/\.pdf$/i, ''), pages });
        setPdfInsertMode(isInEditor ? 'append_pages' : 'new_project');
        return;
      }

      if (file.type.startsWith('image/')) {
        const asset = await uploadAsset(file);
        if (asset) {
          if (isInEditor && controllerRef?.current) {
            await controllerRef.current.addImageUrl(asset.url, asset.name);
            setOpen(false);
          } else {
            await createNewProject({ name: asset.name || 'งานออกแบบรูปภาพ', width: asset.width || 1080, height: asset.height || 1080, category: 'Poster' });
            setTimeout(() => {
              void controllerRef?.current?.addImageUrl(asset.url, asset.name);
            }, 350);
            setOpen(false);
          }
        }
        return;
      }

      notify('รองรับไฟล์ PNG, JPG, WEBP, SVG, PDF และ .edmsdesign.json เท่านั้น', 'error');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'นำเข้าไฟล์ไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPdf = async () => {
    if (!pdfPreview) return;
    setBusy(true);
    try {
      const targetW = activeProject?.width && pdfInsertMode !== 'new_project' ? activeProject.width : Math.min(1600, Math.max(600, pdfPreview.pages[0].width));
      const targetH = activeProject?.height && pdfInsertMode !== 'new_project' ? activeProject.height : Math.round((targetW / Math.max(1, pdfPreview.pages[0].width)) * pdfPreview.pages[0].height);

      const uploadedUrls: Array<{ url: string; p: ImportedPdfPageResult }> = [];
      for (const p of pdfPreview.pages) {
        const imgFile = dataUrlToFile(p.dataUrl, `${pdfPreview.fileName}_p${p.pageNumber}.png`);
        const asset = await uploadAsset(imgFile);
        uploadedUrls.push({ url: asset?.url || p.dataUrl, p });
      }

      if (pdfInsertMode === 'current_page' && isInEditor && controllerRef?.current) {
        for (const item of uploadedUrls) {
          await controllerRef.current.addImageUrl(item.url, `${pdfPreview.fileName} p.${item.p.pageNumber}`);
        }
        setPdfPreview(null);
        setOpen(false);
        return;
      }

      const designPages: DesignPage[] = uploadedUrls.map((item, idx) => {
        const scale = Math.min(targetW / Math.max(1, item.p.width), targetH / Math.max(1, item.p.height));
        const dw = item.p.width * scale;
        const dh = item.p.height * scale;
        return {
          id: `pg_pdf_${Date.now().toString(36)}_${idx}`,
          name: `${pdfPreview.fileName} (${item.p.pageNumber})`,
          background: '#ffffff',
          objects: [
            {
              type: 'image',
              version: '7.0.0',
              originX: 'left',
              originY: 'top',
              left: Math.round((targetW - dw) / 2),
              top: Math.round((targetH - dh) / 2),
              width: item.p.width,
              height: item.p.height,
              scaleX: scale,
              scaleY: scale,
              src: item.url,
              crossOrigin: 'anonymous',
              customName: `PDF หน้า ${item.p.pageNumber}`,
            },
          ],
        };
      });

      if (pdfInsertMode === 'append_pages' && isInEditor) {
        appendPages(designPages);
        notify(`เพิ่ม ${designPages.length} หน้าจากไฟล์ PDF แล้ว`, 'success');
      } else {
        await createNewProject({
          name: pdfPreview.fileName,
          width: targetW,
          height: targetH,
          unit: 'px',
          category: 'Document',
          background: '#ffffff',
          pages: designPages,
        });
        notify(`สร้างงานออกแบบจาก PDF (${designPages.length} หน้า) แล้ว`, 'success');
      }
      setPdfPreview(null);
      setOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'นำเข้า PDF ไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">นำเข้าไฟล์งานออกแบบ</h2>
              <p className="text-[11px] text-zinc-500">รองรับ PNG, JPG, WEBP, SVG เวกเตอร์, PDF และ .edmsdesign.json</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPdfPreview(null);
              setOpen(false);
            }}
            className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto studio-scroll">
          {!pdfPreview ? (
            <>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleFile(f);
                }}
                className={`flex flex-col items-center justify-center gap-2.5 p-8 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
                  dragOver
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900'
                    : 'border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                }`}
              >
                <Upload className="w-7 h-7 text-zinc-500" />
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {busy ? 'กำลังประมวลผลไฟล์...' : 'ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์'}
                </div>
                <div className="text-[11px] text-zinc-500 text-center">
                  นำเข้า PDF (สูงสุด 8 หน้า), เวกเตอร์ SVG (แก้ไขสีได้), รูปภาพ หรือโปรเจกต์สำรอง
                </div>
                <input
                  type="file"
                  disabled={busy}
                  accept=".png,.jpg,.jpeg,.webp,.svg,.pdf,.json,.edmsdesign.json,image/*,application/pdf,application/json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <FileImage className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-zinc-800 dark:text-zinc-200">รูปภาพ PNG / JPG / WEBP</div>
                    <div className="text-zinc-500">อัปโหลดและแทรกลงบนแคนวาส</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <FileCode2 className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-zinc-800 dark:text-zinc-200">SVG เวกเตอร์</div>
                    <div className="text-zinc-500">แยกชิ้นส่วนและปรับสีแต่ละสีได้</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <FileText className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-zinc-800 dark:text-zinc-200">PDF เอกสาร</div>
                    <div className="text-zinc-500">แปลงทุกหน้าเป็นสไลด์/ภาพความชัดสูง</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <FileJson className="w-4 h-4 text-zinc-600 dark:text-zinc-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-zinc-800 dark:text-zinc-200">.edmsdesign.json</div>
                    <div className="text-zinc-500">กู้คืนโปรเจกต์เต็มรูปแบบทุกหน้า</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  ไฟล์ PDF: {pdfPreview.fileName} ({pdfPreview.pages.length} หน้า)
                </div>
                <button
                  type="button"
                  onClick={() => setPdfPreview(null)}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  เลือกไฟล์อื่น
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-44 overflow-y-auto studio-scroll p-1">
                {pdfPreview.pages.map((p) => (
                  <div key={p.pageNumber} className="rounded border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                    <img src={p.dataUrl} alt={`Page ${p.pageNumber}`} className="w-full h-24 object-contain bg-white" />
                    <div className="text-[10px] text-center py-0.5 text-zinc-500 tabular-nums">หน้า {p.pageNumber}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">รูปแบบการนำเข้า PDF</label>
                <div className="grid grid-cols-1 gap-1.5">
                  {isInEditor && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPdfInsertMode('append_pages')}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs text-left ${
                          pdfInsertMode === 'append_pages'
                            ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 font-medium'
                            : 'border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5" /> เพิ่มเป็นหน้าใหม่ต่อท้ายงานปัจจุบัน ({pdfPreview.pages.length} หน้า)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfInsertMode('current_page')}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs text-left ${
                          pdfInsertMode === 'current_page'
                            ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 font-medium'
                            : 'border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <FileImage className="w-3.5 h-3.5" /> แทรกเป็นรูปภาพลงในหน้าปัจจุบัน
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setPdfInsertMode('new_project')}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs text-left ${
                      pdfInsertMode === 'new_project'
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 font-medium'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" /> สร้างงานออกแบบใหม่ขนาดพอดีกับ PDF
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPdfPreview(null)}
                  className="px-3.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmPdf()}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-50"
                >
                  {busy ? 'กำลังนำเข้า...' : 'ยืนยันนำเข้า PDF'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
