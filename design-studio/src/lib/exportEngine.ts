import { Canvas as FabricCanvas, StaticCanvas } from 'fabric';
import { jsPDF } from 'jspdf';
import type { DesignPage, ExportOptions } from '../types';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(',');
  const mime = (meta.match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function sanitizeFilename(name: string): string {
  return (name || 'design')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80);
}

async function renderPageToDataUrl(
  page: DesignPage,
  width: number,
  height: number,
  opts: { format: 'png' | 'jpeg' | 'webp'; scale: number; quality: number; transparentBg: boolean }
): Promise<string> {
  const tempEl = document.createElement('canvas');
  tempEl.width = width;
  tempEl.height = height;
  const sc = new StaticCanvas(tempEl, {
    width,
    height,
    backgroundColor: opts.transparentBg && opts.format !== 'jpeg' ? '' : (page.background || '#ffffff'),
  });
  await sc.loadFromJSON({
    version: '7.0.0',
    objects: Array.isArray(page.objects) ? page.objects : [],
    background: opts.transparentBg && opts.format !== 'jpeg' ? '' : (page.background || '#ffffff'),
  });
  sc.renderAll();
  const dataUrl = sc.toDataURL({
    format: opts.format,
    quality: opts.quality,
    multiplier: opts.scale,
  });
  sc.dispose();
  return dataUrl;
}

async function renderPageToSvg(
  page: DesignPage,
  width: number,
  height: number,
  transparentBg: boolean
): Promise<string> {
  const tempEl = document.createElement('canvas');
  const sc = new StaticCanvas(tempEl, {
    width,
    height,
    backgroundColor: transparentBg ? '' : (page.background || '#ffffff'),
  });
  await sc.loadFromJSON({
    version: '7.0.0',
    objects: Array.isArray(page.objects) ? page.objects : [],
    background: transparentBg ? '' : (page.background || '#ffffff'),
  });
  sc.renderAll();
  const svg = sc.toSVG();
  sc.dispose();
  return svg;
}

function getPdfDimensionsMm(
  pdfSize: ExportOptions['pdfSize'],
  widthPx: number,
  heightPx: number,
  dpi: number
): [number, number] {
  const effDpi = Math.max(72, dpi || 96);
  if (pdfSize === 'a4') return widthPx >= heightPx ? [297, 210] : [210, 297];
  if (pdfSize === 'a3') return widthPx >= heightPx ? [420, 297] : [297, 420];
  if (pdfSize === 'letter') return widthPx >= heightPx ? [279.4, 215.9] : [215.9, 279.4];
  // match design proportions in mm
  const wMm = (widthPx / effDpi) * 25.4;
  const hMm = (heightPx / effDpi) * 25.4;
  return [Math.max(40, wMm), Math.max(40, hMm)];
}

function drawCropMarks(pdf: jsPDF, trimX: number, trimY: number, trimW: number, trimH: number, bleedMm: number) {
  const markLen = Math.min(5, Math.max(3, bleedMm));
  const offset = 1.2;
  pdf.setDrawColor(20, 20, 20);
  pdf.setLineWidth(0.2);

  // Top-left
  pdf.line(trimX - offset - markLen, trimY, trimX - offset, trimY);
  pdf.line(trimX, trimY - offset - markLen, trimX, trimY - offset);
  // Top-right
  pdf.line(trimX + trimW + offset, trimY, trimX + trimW + offset + markLen, trimY);
  pdf.line(trimX + trimW, trimY - offset - markLen, trimX + trimW, trimY - offset);
  // Bottom-left
  pdf.line(trimX - offset - markLen, trimY + trimH, trimX - offset, trimY + trimH);
  pdf.line(trimX, trimY + trimH + offset, trimX, trimY + trimH + offset + markLen);
  // Bottom-right
  pdf.line(trimX + trimW + offset, trimY + trimH, trimX + trimW + offset + markLen, trimY + trimH);
  pdf.line(trimX + trimW, trimY + trimH + offset, trimX + trimW, trimY + trimH + offset + markLen);
}

export async function executeExport(params: {
  canvas: FabricCanvas;
  projectName: string;
  pages: DesignPage[];
  activePageIndex: number;
  width: number;
  height: number;
  options: ExportOptions;
}): Promise<string> {
  const { canvas, projectName, pages, activePageIndex, width, height, options } = params;
  const baseName = sanitizeFilename(projectName);

  // Flush current canvas JSON into active page snapshot
  const liveJson = canvas.toObject(['id', 'customName', 'locked', 'maskShape', 'assetId']);
  const syncedPages = pages.map((p, idx) =>
    idx === activePageIndex
      ? { ...p, background: String(canvas.backgroundColor || p.background || '#ffffff'), objects: liveJson.objects || [] }
      : p
  );

  // Selection-only export
  if (options.scope === 'selection') {
    const active = canvas.getActiveObject();
    if (!active) {
      throw new Error('กรุณาเลือกวัตถุบนแคนวาสก่อนส่งออกเฉพาะส่วนที่เลือก');
    }
    const fmt = options.format === 'jpg' ? 'jpeg' : (options.format === 'webp' ? 'webp' : 'png');
    if (options.format === 'svg') {
      const svg = active.toSVG();
      triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${baseName}_selection.svg`);
      return `${baseName}_selection.svg`;
    }
    const dataUrl = active.toDataURL({
      format: fmt,
      quality: options.quality,
      multiplier: options.scale,
    });
    const ext = options.format === 'jpg' ? 'jpg' : (options.format === 'webp' ? 'webp' : 'png');
    triggerDownload(dataUrlToBlob(dataUrl), `${baseName}_selection.${ext}`);
    return `${baseName}_selection.${ext}`;
  }

  const targetPages = options.scope === 'all' ? syncedPages : [syncedPages[activePageIndex] || syncedPages[0]];

  if (options.format === 'svg') {
    for (let i = 0; i < targetPages.length; i++) {
      const svg = await renderPageToSvg(targetPages[i], width, height, options.transparentBg);
      const suffix = targetPages.length > 1 ? `_page${i + 1}` : '';
      triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${baseName}${suffix}.svg`);
    }
    return `${baseName}.svg`;
  }

  if (options.format === 'pdf' || options.format === 'print-pdf') {
    const isPrint = options.format === 'print-pdf';
    const bleed = isPrint ? Math.max(0, Math.min(15, options.bleedMm || 3)) : 0;
    const extraMargin = isPrint && options.cropMarks ? 6 : 0;
    const [trimW, trimH] = getPdfDimensionsMm(options.pdfSize, width, height, options.dpi);
    const totalW = trimW + (bleed + extraMargin) * 2;
    const totalH = trimH + (bleed + extraMargin) * 2;

    const pdf = new jsPDF({
      orientation: totalW >= totalH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [totalW, totalH],
      compress: true,
    });

    for (let i = 0; i < targetPages.length; i++) {
      if (i > 0) pdf.addPage([totalW, totalH], totalW >= totalH ? 'landscape' : 'portrait');
      const imgData = await renderPageToDataUrl(targetPages[i], width, height, {
        format: 'png',
        scale: Math.max(1, Math.min(3, options.scale)),
        quality: options.quality,
        transparentBg: false,
      });

      const drawX = extraMargin;
      const drawY = extraMargin;
      const drawW = trimW + bleed * 2;
      const drawH = trimH + bleed * 2;
      pdf.addImage(imgData, 'PNG', drawX, drawY, drawW, drawH, undefined, 'FAST');

      if (isPrint && options.cropMarks) {
        drawCropMarks(pdf, extraMargin + bleed, extraMargin + bleed, trimW, trimH, bleed || 3);
      }
    }

    const suffix = isPrint ? '_print' : '';
    const filename = `${baseName}${suffix}.pdf`;
    pdf.save(filename);
    return filename;
  }

  // Raster formats: PNG / JPG / WEBP
  const rasterFmt = options.format === 'jpg' ? 'jpeg' : (options.format === 'webp' ? 'webp' : 'png');
  const ext = options.format;
  for (let i = 0; i < targetPages.length; i++) {
    const dataUrl = await renderPageToDataUrl(targetPages[i], width, height, {
      format: rasterFmt,
      scale: options.scale,
      quality: options.quality,
      transparentBg: options.transparentBg,
    });
    const suffix = targetPages.length > 1 ? `_page${i + 1}` : '';
    triggerDownload(dataUrlToBlob(dataUrl), `${baseName}${suffix}.${ext}`);
  }
  return targetPages.length > 1 ? `${targetPages.length} ไฟล์ (.${ext})` : `${baseName}.${ext}`;
}
