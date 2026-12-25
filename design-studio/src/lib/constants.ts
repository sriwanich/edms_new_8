import type { BlendMode, ReviewStatus, TemplateCategory } from '../types';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Facebook Post',
  'Facebook Cover',
  'Facebook Story',
  'Instagram Post',
  'Instagram Story',
  'YouTube Thumbnail',
  'Presentation',
  'Poster',
  'Infographic',
  'Brochure',
  'Certificate',
  'Business Card',
  'Invitation',
  'Document',
];

export const TEMPLATE_CATEGORY_THAI: Record<string, string> = {
  All: 'ทั้งหมด',
  'Facebook Post': 'โพสต์ Facebook',
  'Facebook Cover': 'ภาพปก Facebook',
  'Facebook Story': 'สตอรี่ Facebook',
  'Instagram Post': 'โพสต์ Instagram',
  'Instagram Story': 'สตอรี่ Instagram',
  'YouTube Thumbnail': 'ปก YouTube',
  Presentation: 'สไลด์นำเสนอ',
  Poster: 'โปสเตอร์',
  Infographic: 'อินโฟกราฟิก',
  Brochure: 'แผ่นพับ / โบรชัวร์',
  Certificate: 'เกียรติบัตร',
  'Business Card': 'นามบัตร',
  Invitation: 'บัตรเชิญ',
  Document: 'เอกสาร / รายงาน',
};

const CATEGORY_ALIASES: Record<string, TemplateCategory> = {
  Posters: 'Poster',
  Poster: 'Poster',
  Infographics: 'Infographic',
  Infographic: 'Infographic',
  Presentations: 'Presentation',
  Presentation: 'Presentation',
  Certificates: 'Certificate',
  Certificate: 'Certificate',
  'Business Cards': 'Business Card',
  'Business Card': 'Business Card',
  Invitations: 'Invitation',
  Invitation: 'Invitation',
  Documents: 'Document',
  Document: 'Document',
  Reports: 'Document',
  Announcements: 'Poster',
  'Educational Materials': 'Infographic',
  'Social Media': 'Instagram Post',
  Banners: 'Facebook Cover',
  Brochures: 'Brochure',
  Brochure: 'Brochure',
  'Facebook Post': 'Facebook Post',
  'Facebook Cover': 'Facebook Cover',
  'Facebook Story': 'Facebook Story',
  'Instagram Post': 'Instagram Post',
  'Instagram Story': 'Instagram Story',
  'YouTube Thumbnail': 'YouTube Thumbnail',
};

export function normalizeTemplateCategory(raw: string): TemplateCategory {
  return CATEGORY_ALIASES[raw] || 'Document';
}

export interface SizePreset {
  id: string;
  label: string;
  subtitle: string;
  width: number;
  height: number;
  category: TemplateCategory;
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'fb_post', label: 'Facebook Post', subtitle: '1200 × 630 px', width: 1200, height: 630, category: 'Facebook Post' },
  { id: 'fb_cover', label: 'Facebook Cover', subtitle: '820 × 312 px', width: 820, height: 312, category: 'Facebook Cover' },
  { id: 'fb_story', label: 'Facebook Story', subtitle: '1080 × 1920 px', width: 1080, height: 1920, category: 'Facebook Story' },
  { id: 'ig_post', label: 'Instagram Post (4:5)', subtitle: '1080 × 1350 px', width: 1080, height: 1350, category: 'Instagram Post' },
  { id: 'ig_sq', label: 'Instagram 1:1', subtitle: '1080 × 1080 px', width: 1080, height: 1080, category: 'Instagram Post' },
  { id: 'ig_story', label: 'Instagram Story', subtitle: '1080 × 1920 px', width: 1080, height: 1920, category: 'Instagram Story' },
  { id: 'yt_thumb', label: 'YouTube Thumbnail', subtitle: '1280 × 720 px', width: 1280, height: 720, category: 'YouTube Thumbnail' },
  { id: 'presentation', label: 'Presentation 16:9', subtitle: '1280 × 720 px', width: 1280, height: 720, category: 'Presentation' },
  { id: 'poster_a3', label: 'Poster (A3)', subtitle: '1123 × 1587 px', width: 1123, height: 1587, category: 'Poster' },
  { id: 'infographic', label: 'Infographic (A4)', subtitle: '794 × 1123 px', width: 794, height: 1123, category: 'Infographic' },
  { id: 'brochure', label: 'Brochure / แผ่นพับ', subtitle: '1123 × 794 px', width: 1123, height: 794, category: 'Brochure' },
  { id: 'certificate', label: 'Certificate (A4 นอน)', subtitle: '1123 × 794 px', width: 1123, height: 794, category: 'Certificate' },
  { id: 'biz_card', label: 'Business Card', subtitle: '1063 × 650 px', width: 1063, height: 650, category: 'Business Card' },
  { id: 'invite', label: 'Invitation (5×7")', subtitle: '750 × 1050 px', width: 750, height: 1050, category: 'Invitation' },
  { id: 'doc_a4', label: 'Document (A4)', subtitle: '794 × 1123 px', width: 794, height: 1123, category: 'Document' },
];

export const BLEND_MODES: Array<{ id: BlendMode; label: string }> = [
  { id: 'source-over', label: 'ปกติ (Normal)' },
  { id: 'multiply', label: 'ซ้อนทึบ (Multiply)' },
  { id: 'screen', label: 'สว่างโปร่ง (Screen)' },
  { id: 'overlay', label: 'โอเวอร์เลย์ (Overlay)' },
  { id: 'darken', label: 'เข้มสุด (Darken)' },
  { id: 'lighten', label: 'สว่างสุด (Lighten)' },
  { id: 'soft-light', label: 'แสงนุ่ม (Soft Light)' },
  { id: 'color-dodge', label: 'สว่างจัด (Dodge)' },
  { id: 'difference', label: 'ต่างสี (Difference)' },
];

export const REVIEW_STATUS_META: Record<ReviewStatus, { label: string; cls: string }> = {
  draft: { label: 'ฉบับร่าง', cls: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700' },
  in_review: { label: 'รอตรวจสอบ', cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
  approved: { label: 'อนุมัติแล้ว', cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
  changes_requested: { label: 'ขอให้แก้ไข', cls: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' },
};

export interface FontOption {
  label: string;
  family: string;
  lang: 'TH/EN' | 'EN';
  category: string;
}

export const BUILTIN_FONTS: FontOption[] = [
  { label: 'Anuphan (แนะนำ)', family: 'Anuphan', lang: 'TH/EN', category: 'Sans' },
  { label: 'Sarabun', family: 'Sarabun', lang: 'TH/EN', category: 'Sans' },
  { label: 'TH Sarabun New (ราชการ)', family: 'TH Sarabun New', lang: 'TH/EN', category: 'Official' },
  { label: 'Prompt', family: 'Prompt', lang: 'TH/EN', category: 'Display' },
  { label: 'Kanit', family: 'Kanit', lang: 'TH/EN', category: 'Display' },
  { label: 'Noto Sans Thai', family: 'Noto Sans Thai', lang: 'TH/EN', category: 'Sans' },
  { label: 'Noto Serif Thai', family: 'Noto Serif Thai', lang: 'TH/EN', category: 'Serif' },
  { label: 'Mitr', family: 'Mitr', lang: 'TH/EN', category: 'Rounded' },
  { label: 'Chakra Petch', family: 'Chakra Petch', lang: 'TH/EN', category: 'Tech' },
  { label: 'Bai Jamjuree', family: 'Bai Jamjuree', lang: 'TH/EN', category: 'Geometric' },
  { label: 'Plus Jakarta Sans', family: 'Plus Jakarta Sans', lang: 'EN', category: 'Sans' },
  { label: 'Playfair Display', family: 'Playfair Display', lang: 'EN', category: 'Serif' },
  { label: 'JetBrains Mono', family: 'JetBrains Mono', lang: 'EN', category: 'Mono' },
];

export const COLOR_SWATCHES = [
  '#09090b', '#18181b', '#3f3f46', '#71717a', '#a1a1aa', '#d4d4d8', '#f4f4f5', '#ffffff',
  '#0f172a', '#1e3a8a', '#1d4ed8', '#3b82f6', '#0ea5e9', '#0891b2', '#0f766e', '#15803d',
  '#65a30d', '#ca8a04', '#d97706', '#ea580c', '#dc2626', '#be123c', '#9333ea', '#4f46e5',
];

export const GRADIENT_PRESETS = [
  { name: 'Obsidian', start: '#09090b', end: '#27272a', angle: 135 },
  { name: 'Slate Mist', start: '#f8fafc', end: '#e2e8f0', angle: 180 },
  { name: 'Civic Navy', start: '#0f172a', end: '#1e3a8a', angle: 135 },
  { name: 'Sky Horizon', start: '#0284c7', end: '#e0f2fe', angle: 180 },
  { name: 'Warm Sand', start: '#fef3c7', end: '#f5f5f4', angle: 135 },
  { name: 'Emerald Deep', start: '#064e3b', end: '#047857', angle: 135 },
  { name: 'Sunset Amber', start: '#f59e0b', end: '#ea580c', angle: 135 },
  { name: 'Crimson Dusk', start: '#7f1d1d', end: '#dc2626', angle: 135 },
];

export const UNIT_PX_PER: Record<'px' | 'mm' | 'cm' | 'in', number> = {
  px: 1,
  mm: 3.7795275591,
  cm: 37.795275591,
  in: 96,
};

export interface ElementDef {
  id: string;
  label: string;
  category: string;
  kind:
    | 'rect'
    | 'roundRect'
    | 'circle'
    | 'triangle'
    | 'diamond'
    | 'pentagon'
    | 'hexagon'
    | 'star'
    | 'line'
    | 'dashedLine'
    | 'arrow'
    | 'doubleArrow'
    | 'connectorElbow'
    | 'connectorCurved'
    | 'svg'
    | 'qrcode'
    | 'table'
    | 'chartBar'
    | 'chartLine'
    | 'chartPie'
    | 'chartDonut'
    | 'chartKpi'
    | 'frameCircle'
    | 'frameRect'
    | 'photoGrid2'
    | 'photoGrid3'
    | 'photoGrid4'
    | 'photoGrid6'
    | 'patternDots'
    | 'patternGrid'
    | 'patternStripes';
  svg?: string;
  fill?: string;
}

export const ELEMENT_CATEGORIES = [
  'ทั้งหมด',
  'Basic Shapes',
  'Lines & Connectors',
  'Icons',
  'Stickers',
  'Frames & Grids',
  'Patterns',
  'Infographic',
  'Tables & Charts',
  'QR & Business',
  'Decorative',
];

export const ELEMENT_LIBRARY: ElementDef[] = [
  // Basic Shapes
  { id: 'rect', label: 'สี่เหลี่ยม', category: 'Basic Shapes', kind: 'rect', fill: '#18181b' },
  { id: 'round_rect', label: 'สี่เหลี่ยมมุมโค้ง', category: 'Basic Shapes', kind: 'roundRect', fill: '#27272a' },
  { id: 'circle', label: 'วงกลม', category: 'Basic Shapes', kind: 'circle', fill: '#3f3f46' },
  { id: 'triangle', label: 'สามเหลี่ยม', category: 'Basic Shapes', kind: 'triangle', fill: '#52525b' },
  { id: 'diamond', label: 'ข้าวหลามตัด', category: 'Basic Shapes', kind: 'diamond', fill: '#1d4ed8' },
  { id: 'pentagon', label: 'ห้าเหลี่ยม', category: 'Basic Shapes', kind: 'pentagon', fill: '#0f766e' },
  { id: 'hexagon', label: 'หกเหลี่ยม', category: 'Basic Shapes', kind: 'hexagon', fill: '#b45309' },
  { id: 'star', label: 'ดาว 5 แฉก', category: 'Basic Shapes', kind: 'star', fill: '#d97706' },
  // Lines & Connectors
  { id: 'line_solid', label: 'เส้นตรงทึบ', category: 'Lines & Connectors', kind: 'line' },
  { id: 'line_dashed', label: 'เส้นประ', category: 'Lines & Connectors', kind: 'dashedLine' },
  { id: 'arrow_right', label: 'ลูกศรขวา', category: 'Lines & Connectors', kind: 'arrow' },
  { id: 'arrow_double', label: 'ลูกศรสองทาง', category: 'Lines & Connectors', kind: 'doubleArrow' },
  { id: 'conn_elbow', label: 'ตัวเชื่อมมุมฉาก', category: 'Lines & Connectors', kind: 'connectorElbow' },
  { id: 'conn_curved', label: 'ตัวเชื่อมเส้นโค้ง', category: 'Lines & Connectors', kind: 'connectorCurved' },
  // Icons
  {
    id: 'ic_shield',
    label: 'โล่ป้องกัน',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 8L14 22v26c0 22 15.2 38.4 36 44 20.8-5.6 36-22 36-44V22L50 8z" fill="#0f172a"/><path d="M44 63L30 49l5.6-5.6L44 51.8l20.4-20.4L70 37 44 63z" fill="#f59e0b"/></svg>`,
  },
  {
    id: 'ic_phone',
    label: 'โทรศัพท์',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#18181b"/><path d="M35 26c-3 0-6 2.5-7 6-2 7 1 19 10 29s22 12 29 10c3.5-1 6-4 6-7l-2-9-11-3-5 6c-6-3-11-8-14-14l6-5-3-11-9-2z" fill="#ffffff"/></svg>`,
  },
  {
    id: 'ic_pin',
    label: 'หมุดสถานที่',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10c-16.6 0-30 13.4-30 30 0 22.5 30 50 30 50s30-27.5 30-50c0-16.6-13.4-30-30-30zm0 41a11 11 0 1 1 0-22 11 11 0 0 1 0 22z" fill="#dc2626"/></svg>`,
  },
  {
    id: 'ic_alert',
    label: 'เครื่องหมายเตือน',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10L8 86h84L50 10z" fill="#f59e0b" stroke="#92400e" stroke-width="4" stroke-linejoin="round"/><rect x="46" y="34" width="8" height="28" rx="4" fill="#09090b"/><circle cx="50" cy="72" r="5" fill="#09090b"/></svg>`,
  },
  {
    id: 'ic_check',
    label: 'เครื่องหมายถูก',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#15803d"/><path d="M30 51l14 14 27-28" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'ic_calendar',
    label: 'ปฏิทิน',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="12" y="20" width="76" height="68" rx="10" fill="#ffffff" stroke="#09090b" stroke-width="5"/><rect x="12" y="20" width="76" height="22" rx="8" fill="#1d4ed8"/><line x1="34" y1="10" x2="34" y2="28" stroke="#09090b" stroke-width="6" stroke-linecap="round"/><line x1="66" y1="10" x2="66" y2="28" stroke="#09090b" stroke-width="6" stroke-linecap="round"/><rect x="26" y="54" width="14" height="14" rx="2" fill="#e4e4e7"/><rect x="43" y="54" width="14" height="14" rx="2" fill="#1d4ed8"/><rect x="60" y="54" width="14" height="14" rx="2" fill="#e4e4e7"/></svg>`,
  },
  {
    id: 'ic_megaphone',
    label: 'โทรโข่งข่าว',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M18 40h18l38-18v56L36 60H18a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8z" fill="#1d4ed8"/><path d="M30 60l8 24h-10l-7-24z" fill="#0f172a"/><circle cx="78" cy="50" r="8" fill="#f59e0b"/></svg>`,
  },
  {
    id: 'ic_award',
    label: 'เหรียญรางวัล',
    category: 'Icons',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="36,58 26,92 42,84 50,94 58,84 74,92 64,58" fill="#dc2626"/><circle cx="50" cy="40" r="28" fill="#f59e0b" stroke="#92400e" stroke-width="4"/><polygon points="50,22 55,34 68,35 58,43 61,56 50,49 39,56 42,43 32,35 45,34" fill="#ffffff"/></svg>`,
  },
  // Stickers
  {
    id: 'stk_new',
    label: 'ป้าย NEW',
    category: 'Stickers',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64"><rect x="2" y="2" width="156" height="60" rx="12" fill="#dc2626"/><text x="80" y="42" font-family="Anuphan,sans-serif" font-size="28" font-weight="700" fill="#ffffff" text-anchor="middle">NEW</text></svg>`,
  },
  {
    id: 'stk_verified',
    label: 'ป้าย Verified',
    category: 'Stickers',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 56"><rect x="2" y="2" width="176" height="52" rx="26" fill="#09090b"/><circle cx="28" cy="28" r="14" fill="#16a34a"/><path d="M21 28l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><text x="104" y="34" font-family="Anuphan,sans-serif" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle">VERIFIED</text></svg>`,
  },
  {
    id: 'stk_ribbon',
    label: 'ป้ายประกาศสำคัญ',
    category: 'Stickers',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 64"><path d="M12 8h196l-14 24 14 24H12l14-24L12 8z" fill="#f59e0b"/><text x="110" y="39" font-family="Anuphan,sans-serif" font-size="20" font-weight="700" fill="#09090b" text-anchor="middle">ประกาศสำคัญ</text></svg>`,
  },
  {
    id: 'stk_urgent',
    label: 'ป้าย ด่วนที่สุด',
    category: 'Stickers',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 58"><rect x="2" y="2" width="176" height="54" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="4"/><text x="90" y="37" font-family="Anuphan,sans-serif" font-size="22" font-weight="700" fill="#dc2626" text-anchor="middle">ด่วนที่สุด</text></svg>`,
  },
  // Frames & Grids
  { id: 'frame_rect', label: 'กรอบสี่เหลี่ยม', category: 'Frames & Grids', kind: 'frameRect' },
  { id: 'frame_circle', label: 'กรอบวงกลม', category: 'Frames & Grids', kind: 'frameCircle' },
  { id: 'grid_2', label: 'Photo Grid 2 ช่อง', category: 'Frames & Grids', kind: 'photoGrid2' },
  { id: 'grid_3', label: 'Photo Grid 3 ช่อง', category: 'Frames & Grids', kind: 'photoGrid3' },
  { id: 'grid_4', label: 'Photo Grid 4 ช่อง', category: 'Frames & Grids', kind: 'photoGrid4' },
  { id: 'grid_6', label: 'Photo Grid 6 ช่อง', category: 'Frames & Grids', kind: 'photoGrid6' },
  // Patterns
  { id: 'pat_dots', label: 'ลายจุดมินิมอล', category: 'Patterns', kind: 'patternDots' },
  { id: 'pat_grid', label: 'ลายตารางกริด', category: 'Patterns', kind: 'patternGrid' },
  { id: 'pat_stripes', label: 'ลายเส้นทแยง', category: 'Patterns', kind: 'patternStripes' },
  // Infographic
  {
    id: 'info_step',
    label: 'ป้ายขั้นตอน 01',
    category: 'Infographic',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 90"><rect x="2" y="2" width="256" height="86" rx="14" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/><circle cx="46" cy="45" r="28" fill="#09090b"/><text x="46" y="54" font-family="Anuphan,sans-serif" font-size="22" font-weight="700" fill="#ffffff" text-anchor="middle">01</text><rect x="90" y="28" width="140" height="12" rx="4" fill="#18181b"/><rect x="90" y="50" width="108" height="9" rx="4" fill="#a1a1aa"/></svg>`,
  },
  {
    id: 'info_callout',
    label: 'กล่องคำพูด',
    category: 'Infographic',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 130"><path d="M16 10h168a10 10 0 0 1 10 10v72a10 10 0 0 1-10 10H64l-26 20v-20H16a10 10 0 0 1-10-10V20a10 10 0 0 1 10-10z" fill="#18181b"/></svg>`,
  },
  // Tables & Charts (live-editable in RightSidebar!)
  { id: 'tbl_live', label: 'ตารางข้อมูลแก้ไขได้', category: 'Tables & Charts', kind: 'table' },
  { id: 'chart_bar', label: 'กราฟแท่งแก้ไขได้', category: 'Tables & Charts', kind: 'chartBar' },
  { id: 'chart_line', label: 'กราฟเส้นแก้ไขได้', category: 'Tables & Charts', kind: 'chartLine' },
  { id: 'chart_pie', label: 'กราฟวงกลมแก้ไขได้', category: 'Tables & Charts', kind: 'chartPie' },
  { id: 'chart_donut', label: 'กราฟโดนัทแก้ไขได้', category: 'Tables & Charts', kind: 'chartDonut' },
  { id: 'chart_kpi', label: 'การ์ด KPI แก้ไขได้', category: 'Tables & Charts', kind: 'chartKpi' },
  // QR & Business
  { id: 'qr_live', label: 'QR Code (สร้างจริง)', category: 'QR & Business', kind: 'qrcode' },
  // Decorative
  {
    id: 'dec_corner',
    label: 'ลายมุมกรอบทอง',
    category: 'Decorative',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="M10 110V10h100" fill="none" stroke="#b45309" stroke-width="6"/><path d="M24 96V24h72" fill="none" stroke="#d97706" stroke-width="2"/></svg>`,
  },
  {
    id: 'dec_divider',
    label: 'เส้นคั่นตกแต่ง',
    category: 'Decorative',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 32"><line x1="10" y1="16" x2="128" y2="16" stroke="#b45309" stroke-width="2"/><polygon points="150,4 162,16 150,28 138,16" fill="#b45309"/><line x1="172" y1="16" x2="290" y2="16" stroke="#b45309" stroke-width="2"/></svg>`,
  },
  {
    id: 'dec_blob',
    label: 'รูปทรงอิสระ Blob',
    category: 'Decorative',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M44,-66C57,-57,67,-43,73,-28C79,-12,81,6,75,21C69,37,56,49,41,58C26,68,9,75,-9,76C-27,76,-46,70,-58,57C-70,44,-75,25,-75,7C-75,-12,-70,-30,-58,-44C-46,-58,-28,-69,-10,-71C9,-73,30,-75,44,-66Z" transform="translate(100 100)" fill="#3b82f6"/></svg>`,
  },
];

export function buildPatternSvg(kind: 'patternDots' | 'patternGrid' | 'patternStripes'): string {
  if (kind === 'patternDots') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <defs><pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.2" fill="#a1a1aa"/></pattern></defs>
      <rect width="240" height="240" fill="url(#dots)"/>
    </svg>`;
  }
  if (kind === 'patternStripes') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <defs><pattern id="stripes" width="20" height="20" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="20" stroke="#cbd5e1" stroke-width="5"/></pattern></defs>
      <rect width="240" height="240" fill="url(#stripes)"/>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#d4d4d8" stroke-width="1"/></pattern></defs>
    <rect width="240" height="240" fill="url(#grid)"/>
  </svg>`;
}
