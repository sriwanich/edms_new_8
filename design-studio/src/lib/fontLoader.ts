import { cache as fabricCache, type Canvas, type StaticCanvas } from 'fabric';
import type { DesignFont, DesignPage } from '../types';

const SYSTEM_FAMILIES = new Set([
  'arial',
  'helvetica',
  'times new roman',
  'georgia',
  'courier new',
  'sans-serif',
  'serif',
  'monospace',
  'th sarabun new',
]);

const loadedFontPromises = new Map<string, Promise<boolean>>();
const loadedStylesheetUrls = new Set<string>();
const loadedCustomFontKeys = new Set<string>();

function sanitizeFamily(family: string): string {
  return String(family || '')
    .replace(/[\r\n"'`{}<>]/g, '')
    .trim();
}

export function buildGoogleFontCssUrl(family: string, variants?: string[]): string {
  const clean = sanitizeFamily(family);
  const encoded = encodeURIComponent(clean).replace(/%20/g, '+');
  if (!variants || variants.length === 0) {
    return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  }

  const normalWeights = new Set<string>();
  const italicWeights = new Set<string>();
  for (const raw of variants) {
    const v = String(raw || '').trim();
    if (!v) continue;
    const isItalic = v.endsWith('i') || v === 'italic';
    const numStr = v.replace(/[^0-9]/g, '') || '400';
    const wNum = Math.min(1000, Math.max(100, Number(numStr) || 400));
    if (isItalic) italicWeights.add(String(wNum));
    else normalWeights.add(String(wNum));
  }

  if (normalWeights.size === 0 && italicWeights.size === 0) {
    return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  }

  if (italicWeights.size > 0) {
    const tuples: string[] = [];
    for (const w of Array.from(normalWeights).sort((a, b) => Number(a) - Number(b))) {
      tuples.push(`0,${w}`);
    }
    for (const w of Array.from(italicWeights).sort((a, b) => Number(a) - Number(b))) {
      tuples.push(`1,${w}`);
    }
    return `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@${tuples.join(';')}&display=swap`;
  }

  const sorted = Array.from(normalWeights).sort((a, b) => Number(a) - Number(b));
  if (sorted.length === 1 && sorted[0] === '400') {
    return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  }
  return `https://fonts.googleapis.com/css2?family=${encoded}:wght@${sorted.join(';')}&display=swap`;
}

function appendStylesheetOnce(href: string, keyPrefix = 'gf'): Promise<boolean> {
  if (typeof document === 'undefined' || !href) return Promise.resolve(false);
  if (loadedStylesheetUrls.has(href)) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = Array.from(document.head.querySelectorAll('link[rel="stylesheet"]')).find(
      (el) => el.getAttribute('href') === href
    );
    if (existing) {
      loadedStylesheetUrls.add(href);
      resolve(true);
      return;
    }

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-design-font-link', keyPrefix);
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok) loadedStylesheetUrls.add(href);
      resolve(ok);
    };
    link.onload = () => done(true);
    link.onerror = () => done(false);
    document.head.appendChild(link);
    setTimeout(() => done(true), 2500);
  });
}

async function waitForDocumentFont(family: string, weight = '400', style = 'normal', timeoutMs = 2400): Promise<boolean> {
  if (typeof document === 'undefined' || !document.fonts?.load) return false;
  const clean = sanitizeFamily(family);
  if (!clean) return false;
  const descriptor = `${style} ${weight} 24px "${clean}"`;
  try {
    if (document.fonts.check(descriptor)) return true;
    await Promise.race([
      document.fonts.load(descriptor, 'ทดสอบ AaBbCc 123'),
      new Promise<void>((res) => setTimeout(res, timeoutMs)),
    ]);
    return document.fonts.check(descriptor) || document.fonts.check(`24px "${clean}"`);
  } catch {
    return false;
  }
}

export async function injectCustomFont(font: DesignFont): Promise<boolean> {
  if (typeof document === 'undefined' || !font?.family) return false;
  const cleanFamily = sanitizeFamily(font.family);
  if (!cleanFamily) return false;

  const key = `${font.id}:${cleanFamily}:${font.weight || '400'}:${font.style || 'normal'}`;
  if (loadedCustomFontKeys.has(key)) return true;

  if (font.source === 'google') {
    const url = buildGoogleFontCssUrl(cleanFamily, font.variants);
    await appendStylesheetOnce(url, 'google');
    await waitForDocumentFont(cleanFamily, font.weight || '400', font.style || 'normal');
    loadedCustomFontKeys.add(key);
    return true;
  }

  if (font.source === 'stylesheet' && font.stylesheetUrl) {
    await appendStylesheetOnce(font.stylesheetUrl, font.id);
    await waitForDocumentFont(cleanFamily, font.weight || '400', font.style || 'normal');
    loadedCustomFontKeys.add(key);
    return true;
  }

  if (font.fileUrl) {
    const formatDecl = font.format ? ` format('${font.format}')` : '';
    const weight = font.weight || '400';
    const style = font.style || 'normal';
    const css = `@font-face {
  font-family: '${cleanFamily}';
  src: url('${font.fileUrl}')${formatDecl};
  font-weight: ${weight};
  font-style: ${style};
  font-display: swap;
}`;

    const existingStyle = document.head.querySelector(`style[data-design-font-id="${font.id}"]`);
    if (!existingStyle) {
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-design-font-id', font.id);
      styleEl.textContent = css;
      document.head.appendChild(styleEl);
    }

    try {
      if (typeof FontFace !== 'undefined') {
        const ff = new FontFace(cleanFamily, `url('${font.fileUrl}')${formatDecl}`, {
          weight,
          style,
          display: 'swap',
        });
        const loadedFace = await Promise.race([
          ff.load(),
          new Promise<null>((res) => setTimeout(() => res(null), 2800)),
        ]);
        if (loadedFace) {
          document.fonts.add(loadedFace);
        }
      }
    } catch {}

    await waitForDocumentFont(cleanFamily, weight, style);
    loadedCustomFontKeys.add(key);
    return true;
  }

  return false;
}

export async function hydrateExternalFonts(fonts: DesignFont[]): Promise<void> {
  if (!Array.isArray(fonts) || fonts.length === 0) return;
  await Promise.all(fonts.map((f) => injectCustomFont(f).catch(() => false)));
}

export async function ensureFontLoaded(
  family: string,
  opts?: {
    variants?: string[];
    fontsRegistry?: DesignFont[];
    timeoutMs?: number;
  }
): Promise<boolean> {
  const clean = sanitizeFamily(family);
  if (!clean) return false;
  const lower = clean.toLowerCase();
  if (SYSTEM_FAMILIES.has(lower)) {
    return waitForDocumentFont(clean, '400', 'normal', 800);
  }

  if (typeof document !== 'undefined' && document.fonts?.check?.(`24px "${clean}"`)) {
    return true;
  }

  const inflightKey = lower;
  if (loadedFontPromises.has(inflightKey)) {
    return loadedFontPromises.get(inflightKey)!;
  }

  const p = (async () => {
    try {
      const matchedCustom = (opts?.fontsRegistry || []).filter(
        (f) => sanitizeFamily(f.family).toLowerCase() === lower
      );
      if (matchedCustom.length > 0) {
        await Promise.all(matchedCustom.map((f) => injectCustomFont(f)));
        return waitForDocumentFont(clean, '400', 'normal', opts?.timeoutMs || 2400);
      }

      // Dynamic Google Font loading fallback for all 1,900+ Google Fonts
      const primaryUrl = buildGoogleFontCssUrl(clean, opts?.variants);
      let ok = await appendStylesheetOnce(primaryUrl, 'google');
      if (!ok && opts?.variants && opts.variants.length > 0) {
        ok = await appendStylesheetOnce(buildGoogleFontCssUrl(clean), 'google');
      }
      if (ok) {
        return await waitForDocumentFont(clean, '400', 'normal', opts?.timeoutMs || 2600);
      }
      return false;
    } finally {
      // Allow retries later if font failed to load offline
      if (typeof document !== 'undefined' && !document.fonts?.check?.(`24px "${clean}"`)) {
        loadedFontPromises.delete(inflightKey);
      }
    }
  })();

  loadedFontPromises.set(inflightKey, p);
  return p;
}

export function preloadGooglePreviewBatch(families: string[]): void {
  if (typeof document === 'undefined' || !Array.isArray(families) || families.length === 0) return;
  const missing = families
    .map(sanitizeFamily)
    .filter((fam) => fam && !SYSTEM_FAMILIES.has(fam.toLowerCase()))
    .filter((fam) => !document.fonts?.check?.(`16px "${fam}"`));

  if (missing.length === 0) return;

  // Chunk into batches of 15 to keep URL length well within browser limits
  for (let i = 0; i < missing.length; i += 15) {
    const chunk = missing.slice(i, i + 15);
    const params = chunk
      .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}`)
      .join('&');
    const href = `https://fonts.googleapis.com/css2?${params}&display=swap`;
    void appendStylesheetOnce(href, 'gf-preview');
  }
}

export function extractFontFamiliesFromObjects(objects: Record<string, any>[] = []): string[] {
  const found = new Set<string>();
  const walk = (list: any[]) => {
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.fontFamily === 'string' && item.fontFamily.trim()) {
        found.add(sanitizeFamily(item.fontFamily));
      }
      if (Array.isArray(item.objects)) {
        walk(item.objects);
      }
    }
  };
  walk(objects);
  return Array.from(found);
}

export async function ensureFontsForPages(
  pages: DesignPage[] = [],
  fontsRegistry: DesignFont[] = []
): Promise<string[]> {
  const famSet = new Set<string>();
  for (const pg of pages) {
    for (const fam of extractFontFamiliesFromObjects(pg?.objects || [])) {
      famSet.add(fam);
    }
  }
  const list = Array.from(famSet);
  if (list.length === 0) return [];
  await Promise.all(list.map((fam) => ensureFontLoaded(fam, { fontsRegistry })));
  return list;
}

export function refreshCanvasFonts(
  canvas: Canvas | StaticCanvas | null,
  families?: string[]
): void {
  if (!canvas) return;
  try {
    if (families && families.length > 0) {
      for (const fam of families) {
        if (fam) fabricCache.clearFontCache(fam);
      }
    } else {
      fabricCache.clearFontCache();
    }

    const walk = (objs: any[]) => {
      for (const obj of objs) {
        if (!obj) continue;
        if (typeof obj.fontFamily === 'string') {
          if (!families || families.length === 0 || families.includes(obj.fontFamily)) {
            if (typeof obj.initDimensions === 'function') {
              obj.initDimensions();
            }
            obj.set('dirty', true);
          }
        }
        if (typeof obj.getObjects === 'function') {
          walk(obj.getObjects());
        }
      }
    };
    walk(canvas.getObjects());
    canvas.requestRenderAll();
  } catch {}
}
