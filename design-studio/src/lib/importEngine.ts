/// <reference types="vite/client" />
import type { DesignPage, DesignUnit } from '../types';

export interface ImportedPdfPageResult {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
}

export interface ImportedEdmsDesignFile {
  name: string;
  category: string;
  width: number;
  height: number;
  unit: DesignUnit;
  background: string;
  pages: DesignPage[];
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ข้อความได้'));
    reader.readAsText(file, 'utf-8');
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });
}

export async function parseEdmsDesignFile(file: File): Promise<ImportedEdmsDesignFile> {
  const txt = await readFileAsText(file);
  let parsed: any = null;
  try {
    parsed = JSON.parse(txt);
  } catch {
    throw new Error('ไฟล์ .edmsdesign.json ไม่ถูกต้อง');
  }
  const src = parsed?.project && typeof parsed.project === 'object' ? parsed.project : parsed;
  if (!src || !Array.isArray(src.pages) || src.pages.length === 0) {
    throw new Error('ไม่พบข้อมูลหน้าออกแบบ (pages) ในไฟล์โปรเจกต์');
  }
  return {
    name: String(src.name || file.name.replace(/\.edmsdesign\.json$|\.json$/i, '') || 'โปรเจกต์นำเข้า'),
    category: String(src.category || 'Document'),
    width: Math.max(50, Math.min(8000, Number(src.width) || 1080)),
    height: Math.max(50, Math.min(8000, Number(src.height) || 1080)),
    unit: (['px', 'mm', 'cm', 'in'].includes(src.unit) ? src.unit : 'px') as DesignUnit,
    background: String(src.background || '#ffffff'),
    pages: src.pages.map((pg: any, idx: number) => ({
      id: String(pg.id || `pg_imp_${Date.now()}_${idx}`),
      name: String(pg.name || `หน้า ${idx + 1}`),
      background: String(pg.background || src.background || '#ffffff'),
      backgroundImage: pg.backgroundImage,
      objects: Array.isArray(pg.objects) ? pg.objects : [],
      thumbnail: pg.thumbnail || '',
    })),
  };
}

let pdfWorkerConfigured = false;

export async function rasterizePdfFile(
  file: File,
  maxPages = 8,
  renderScale = 2
): Promise<ImportedPdfPageResult[]> {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfWorkerConfigured) {
    try {
      const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      if (pdfjs.GlobalWorkerOptions && workerUrlMod?.default) {
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
      }
    } catch {
      // Fallback gracefully if worker URL import fails
    }
    pdfWorkerConfigured = true;
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const count = Math.min(doc.numPages, Math.max(1, maxPages));
  const pages: ImportedPdfPageResult[] = [];

  for (let p = 1; p <= count; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: renderScale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    pages.push({
      pageNumber: p,
      width: canvas.width,
      height: canvas.height,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  await (doc as { destroy?: () => Promise<void> }).destroy?.();
  return pages;
}
