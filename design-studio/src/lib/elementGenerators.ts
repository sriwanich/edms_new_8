import QRCode from 'qrcode';
import {
  FabricImage,
  FabricObject,
  Group,
  Rect,
  loadSVGFromString,
  util,
} from 'fabric';
import type { ChartConfig, PhotoGridConfig, QrConfig, TableConfig } from '../types';

export const DEFAULT_QR_CONFIG: QrConfig = {
  text: 'https://edms.go.th',
  darkColor: '#09090b',
  lightColor: '#ffffff',
  margin: 2,
  errorCorrectionLevel: 'M',
};

export const DEFAULT_CHART_CONFIG: ChartConfig = {
  chartType: 'bar',
  title: 'สรุปผลการดำเนินงานรายไตรมาส',
  subtitle: 'เปรียบเทียบเป้าหมายและผลลัพธ์',
  kpiValue: '94.8%',
  kpiDelta: '+6.2% จากปีก่อน',
  bgColor: '#ffffff',
  textColor: '#09090b',
  accentColor: '#1d4ed8',
  showValues: true,
  items: [
    { label: 'Q1', value: 68, color: '#18181b' },
    { label: 'Q2', value: 92, color: '#1d4ed8' },
    { label: 'Q3', value: 84, color: '#0f766e' },
    { label: 'Q4', value: 118, color: '#d97706' },
  ],
};

export const DEFAULT_TABLE_CONFIG: TableConfig = {
  headers: ['รายการ', 'เป้าหมาย', 'ผลดำเนินงาน'],
  rows: [
    ['ไตรมาส 1', '100', '108'],
    ['ไตรมาส 2', '120', '126'],
    ['ไตรมาส 3', '150', '149'],
  ],
  headerBg: '#18181b',
  headerColor: '#ffffff',
  stripeBg: '#f4f4f5',
  borderColor: '#e4e4e7',
  textColor: '#18181b',
};

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeSvgString(rawSvg: string): string {
  let s = String(rawSvg || '');
  s = s.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '');
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/javascript\s*:/gi, '');
  return s;
}

export async function generateQrSvg(cfg: QrConfig): Promise<string> {
  const payload = cfg.text?.trim() || 'https://edms.go.th';
  return await QRCode.toString(payload, {
    type: 'svg',
    margin: Math.max(0, Math.min(6, cfg.margin ?? 2)),
    errorCorrectionLevel: cfg.errorCorrectionLevel || 'M',
    color: {
      dark: cfg.darkColor || '#09090b',
      light: cfg.lightColor || '#ffffff',
    },
    width: 220,
  });
}

export function generateChartSvg(cfg: ChartConfig): string {
  const items = Array.isArray(cfg.items) && cfg.items.length > 0 ? cfg.items : DEFAULT_CHART_CONFIG.items;
  const bg = escXml(cfg.bgColor || '#ffffff');
  const txt = escXml(cfg.textColor || '#09090b');
  const title = escXml(cfg.title || 'สรุปสถิติ');

  if (cfg.chartType === 'kpi') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 190" width="340" height="190">
      <rect width="340" height="190" rx="14" fill="${bg}" stroke="#e4e4e7" stroke-width="2"/>
      <text x="26" y="42" font-family="Anuphan,sans-serif" font-size="14" font-weight="600" fill="#71717a">${title}</text>
      <text x="26" y="106" font-family="Anuphan,sans-serif" font-size="52" font-weight="700" fill="${txt}">${escXml(cfg.kpiValue || '94.8%')}</text>
      <text x="26" y="138" font-family="Anuphan,sans-serif" font-size="14" font-weight="600" fill="${escXml(cfg.accentColor || '#15803d')}">${escXml(cfg.kpiDelta || '+6.2%')}</text>
      <rect x="26" y="156" width="288" height="8" rx="4" fill="#e4e4e7"/>
      <rect x="26" y="156" width="236" height="8" rx="4" fill="${escXml(cfg.accentColor || '#1d4ed8')}"/>
    </svg>`;
  }

  if (cfg.chartType === 'pie' || cfg.chartType === 'donut') {
    const total = Math.max(1, items.reduce((sum, i) => sum + Math.max(0, Number(i.value) || 0), 0));
    const r = 56;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const slices = items
      .map((item) => {
        const val = Math.max(0, Number(item.value) || 0);
        const len = (val / total) * circ;
        const el = `<circle cx="104" cy="122" r="${cfg.chartType === 'pie' ? 32 : r}" fill="none" stroke="${escXml(item.color)}" stroke-width="${cfg.chartType === 'pie' ? 64 : 26}" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}"/>`;
        offset += len;
        return el;
      })
      .join('');
    const legends = items
      .slice(0, 5)
      .map((item, idx) => {
        const pct = Math.round((Math.max(0, Number(item.value) || 0) / total) * 100);
        const y = 78 + idx * 24;
        return `<rect x="192" y="${y - 10}" width="12" height="12" rx="3" fill="${escXml(item.color)}"/><text x="212" y="${y}" font-family="Anuphan,sans-serif" font-size="12" fill="${txt}">${escXml(item.label)} (${pct}%)</text>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
      <rect width="360" height="220" rx="12" fill="${bg}" stroke="#e4e4e7" stroke-width="2"/>
      <text x="22" y="34" font-family="Anuphan,sans-serif" font-size="15" font-weight="700" fill="${txt}">${title}</text>
      ${slices}
      ${legends}
    </svg>`;
  }

  const maxVal = Math.max(1, ...items.map((i) => Math.max(0, Number(i.value) || 0)));
  const chartW = 296;
  const startX = 36;
  const baseY = 176;
  const maxH = 112;

  if (cfg.chartType === 'line') {
    const step = items.length > 1 ? chartW / (items.length - 1) : chartW;
    const pts = items.map((item, i) => {
      const x = Math.round(startX + i * step);
      const y = Math.round(baseY - (Math.max(0, Number(item.value) || 0) / maxVal) * maxH);
      return { x, y, item };
    });
    const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const dots = pts
      .map(
        (p) =>
          `<circle cx="${p.x}" cy="${p.y}" r="5" fill="${escXml(p.item.color || cfg.accentColor || '#1d4ed8')}"/>` +
          (cfg.showValues ? `<text x="${p.x}" y="${p.y - 10}" font-family="Anuphan,sans-serif" font-size="10" font-weight="700" fill="${txt}" text-anchor="middle">${Number(p.item.value) || 0}</text>` : '') +
          `<text x="${p.x}" y="198" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">${escXml(p.item.label)}</text>`
      )
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368 220" width="368" height="220">
      <rect width="368" height="220" rx="12" fill="${bg}" stroke="#e4e4e7" stroke-width="2"/>
      <text x="24" y="34" font-family="Anuphan,sans-serif" font-size="15" font-weight="700" fill="${txt}">${title}</text>
      <line x1="28" y1="${baseY}" x2="340" y2="${baseY}" stroke="#d4d4d8" stroke-width="1.5"/>
      <line x1="28" y1="120" x2="340" y2="120" stroke="#f4f4f5" stroke-width="1"/>
      <line x1="28" y1="68" x2="340" y2="68" stroke="#f4f4f5" stroke-width="1"/>
      <polyline points="${poly}" fill="none" stroke="${escXml(cfg.accentColor || '#1d4ed8')}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>`;
  }

  // Bar chart
  const colW = chartW / Math.max(1, items.length);
  const barW = Math.min(46, Math.max(18, colW * 0.62));
  const bars = items
    .map((item, i) => {
      const h = Math.max(6, Math.round((Math.max(0, Number(item.value) || 0) / maxVal) * maxH));
      const cx = startX + i * colW + colW / 2;
      const x = Math.round(cx - barW / 2);
      const y = baseY - h;
      return (
        `<rect x="${x}" y="${y}" width="${Math.round(barW)}" height="${h}" rx="4" fill="${escXml(item.color || cfg.accentColor)}"/>` +
        (cfg.showValues ? `<text x="${Math.round(cx)}" y="${y - 6}" font-family="Anuphan,sans-serif" font-size="11" font-weight="700" fill="${txt}" text-anchor="middle">${Number(item.value) || 0}</text>` : '') +
        `<text x="${Math.round(cx)}" y="198" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">${escXml(item.label)}</text>`
      );
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368 220" width="368" height="220">
    <rect width="368" height="220" rx="12" fill="${bg}" stroke="#e4e4e7" stroke-width="2"/>
    <text x="24" y="34" font-family="Anuphan,sans-serif" font-size="15" font-weight="700" fill="${txt}">${title}</text>
    <line x1="28" y1="${baseY}" x2="340" y2="${baseY}" stroke="#d4d4d8" stroke-width="1.5"/>
    <line x1="28" y1="120" x2="340" y2="120" stroke="#f4f4f5" stroke-width="1"/>
    <line x1="28" y1="68" x2="340" y2="68" stroke="#f4f4f5" stroke-width="1"/>
    ${bars}
  </svg>`;
}

export function generateTableSvg(cfg: TableConfig): string {
  const headers = cfg.headers.length > 0 ? cfg.headers : ['คอลัมน์ 1', 'คอลัมน์ 2'];
  const cols = headers.length;
  const rows = cfg.rows.length > 0 ? cfg.rows : [['ข้อมูล', '-']];
  const colW = 140;
  const rowH = 42;
  const width = Math.max(240, cols * colW);
  const height = (rows.length + 1) * rowH;

  const headerCells = headers
    .map(
      (h, c) =>
        `<text x="${c * colW + colW / 2}" y="27" font-family="Anuphan,sans-serif" font-size="14" font-weight="700" fill="${escXml(cfg.headerColor || '#ffffff')}" text-anchor="middle">${escXml(h)}</text>`
    )
    .join('');

  const bodyRows = rows
    .map((row, r) => {
      const y = (r + 1) * rowH;
      const stripe =
        r % 2 === 1
          ? `<rect x="0" y="${y}" width="${width}" height="${rowH}" fill="${escXml(cfg.stripeBg || '#f4f4f5')}"/>`
          : '';
      const cells = headers
        .map(
          (_, c) =>
            `<text x="${c * colW + colW / 2}" y="${y + 26}" font-family="Anuphan,sans-serif" font-size="13" fill="${escXml(cfg.textColor || '#18181b')}" text-anchor="middle">${escXml(row[c] ?? '')}</text>`
        )
        .join('');
      const border = `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${escXml(cfg.borderColor || '#e4e4e7')}" stroke-width="1.2"/>`;
      return `${stripe}${border}${cells}`;
    })
    .join('');

  const vLines = headers
    .slice(1)
    .map(
      (_, idx) =>
        `<line x1="${(idx + 1) * colW}" y1="0" x2="${(idx + 1) * colW}" y2="${height}" stroke="${escXml(cfg.borderColor || '#e4e4e7')}" stroke-width="1.2"/>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" rx="8" fill="#ffffff" stroke="${escXml(cfg.borderColor || '#d4d4d8')}" stroke-width="2"/>
    <rect width="${width}" height="${rowH}" rx="8" fill="${escXml(cfg.headerBg || '#18181b')}"/>
    <rect y="${rowH - 8}" width="${width}" height="8" fill="${escXml(cfg.headerBg || '#18181b')}"/>
    ${bodyRows}
    ${vLines}
    ${headerCells}
  </svg>`;
}

export async function svgToFabricGroup(svgString: string): Promise<Group> {
  const { objects, options } = await loadSVGFromString(sanitizeSvgString(svgString));
  const filtered = objects.filter(Boolean) as FabricObject[];
  return util.groupSVGElements(filtered, options) as Group;
}

export function getPhotoGridSlots(
  layout: PhotoGridConfig['layout'],
  totalW = 540,
  totalH = 400,
  gap = 12
): Array<{ x: number; y: number; w: number; h: number }> {
  const halfW = (totalW - gap) / 2;
  const halfH = (totalH - gap) / 2;
  if (layout === '2-cols') {
    return [
      { x: 0, y: 0, w: halfW, h: totalH },
      { x: halfW + gap, y: 0, w: halfW, h: totalH },
    ];
  }
  if (layout === '2-rows') {
    return [
      { x: 0, y: 0, w: totalW, h: halfH },
      { x: 0, y: halfH + gap, w: totalW, h: halfH },
    ];
  }
  if (layout === '3-split') {
    return [
      { x: 0, y: 0, w: halfW, h: totalH },
      { x: halfW + gap, y: 0, w: halfW, h: halfH },
      { x: halfW + gap, y: halfH + gap, w: halfW, h: halfH },
    ];
  }
  if (layout === '6-grid') {
    const colW = (totalW - gap * 2) / 3;
    const slots: Array<{ x: number; y: number; w: number; h: number }> = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        slots.push({ x: c * (colW + gap), y: r * (halfH + gap), w: colW, h: halfH });
      }
    }
    return slots;
  }
  return [
    { x: 0, y: 0, w: halfW, h: halfH },
    { x: halfW + gap, y: 0, w: halfW, h: halfH },
    { x: 0, y: halfH + gap, w: halfW, h: halfH },
    { x: halfW + gap, y: halfH + gap, w: halfW, h: halfH },
  ];
}

export async function buildPhotoGridGroup(cfg: PhotoGridConfig): Promise<Group> {
  const totalW = 540;
  const totalH = 400;
  const slots = getPhotoGridSlots(cfg.layout, totalW, totalH, cfg.gap ?? 12);
  const children: FabricObject[] = [];

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const slotImg = cfg.slotImages?.[i];
    const bgRect = new Rect({
      left: s.x,
      top: s.y,
      width: s.w,
      height: s.h,
      rx: cfg.borderRadius ?? 8,
      ry: cfg.borderRadius ?? 8,
      fill: cfg.bgColor || '#e4e4e7',
      stroke: '#cbd5e1',
      strokeWidth: 1.5,
      originX: 'left',
      originY: 'top',
    });
    (bgRect as any).slotIndex = i;
    children.push(bgRect);

    if (slotImg?.url) {
      try {
        const img = await FabricImage.fromURL(slotImg.url, { crossOrigin: 'anonymous' });
        const iw = img.width || 100;
        const ih = img.height || 100;
        const scale = Math.max(s.w / iw, s.h / ih);
        const clip = new Rect({
          width: s.w / scale,
          height: s.h / scale,
          rx: (cfg.borderRadius ?? 8) / scale,
          ry: (cfg.borderRadius ?? 8) / scale,
          originX: 'center',
          originY: 'center',
        });
        img.set({
          left: s.x + s.w / 2,
          top: s.y + s.h / 2,
          originX: 'center',
          originY: 'center',
          scaleX: scale,
          scaleY: scale,
          clipPath: clip,
        });
        (img as any).slotIndex = i;
        children.push(img);
      } catch {
        // Fallback to empty placeholder rect if URL fails
      }
    }
  }

  const grp = new Group(children, {
    originX: 'left',
    originY: 'top',
  });
  (grp as any).customKind = 'photogrid';
  (grp as any).gridConfig = cfg;
  return grp;
}

export function extractSvgColors(obj: FabricObject): string[] {
  const colors = new Set<string>();
  const walk = (node: any) => {
    if (!node) return;
    if (typeof node.fill === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(node.fill)) {
      colors.add(node.fill.toLowerCase());
    }
    if (typeof node.stroke === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(node.stroke)) {
      colors.add(node.stroke.toLowerCase());
    }
    if (typeof node.getObjects === 'function') {
      node.getObjects().forEach(walk);
    }
  };
  walk(obj);
  return Array.from(colors).slice(0, 12);
}

export function replaceSvgColor(obj: FabricObject, oldHex: string, newHex: string): void {
  const target = oldHex.toLowerCase();
  const walk = (node: any) => {
    if (!node) return;
    if (typeof node.fill === 'string' && node.fill.toLowerCase() === target) {
      node.set('fill', newHex);
    }
    if (typeof node.stroke === 'string' && node.stroke.toLowerCase() === target) {
      node.set('stroke', newHex);
    }
    if (typeof node.getObjects === 'function') {
      node.getObjects().forEach(walk);
    }
  };
  walk(obj);
}
