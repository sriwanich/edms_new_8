import type { TemplateCategory } from '../types';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Infographics',
  'Posters',
  'Presentations',
  'Social Media',
  'Reports',
  'Documents',
  'Certificates',
  'Banners',
  'Business Cards',
  'Invitations',
  'Announcements',
  'Educational Materials',
];

export const TEMPLATE_CATEGORY_THAI: Record<string, string> = {
  All: 'ทั้งหมด',
  Infographics: 'อินโฟกราฟิก',
  Posters: 'โปสเตอร์',
  Presentations: 'สไลด์นำเสนอ',
  'Social Media': 'โซเชียลมีเดีย',
  Reports: 'รายงาน',
  Documents: 'เอกสาร',
  Certificates: 'เกียรติบัตร',
  Banners: 'แบนเนอร์',
  'Business Cards': 'นามบัตร',
  Invitations: 'บัตรเชิญ',
  Announcements: 'ประกาศ',
  'Educational Materials': 'สื่อการเรียนรู้',
};

export interface SizePreset {
  id: string;
  label: string;
  subtitle: string;
  width: number;
  height: number;
  category: TemplateCategory;
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig_sq', label: 'โซเชียลโพสต์ 1:1', subtitle: '1080 × 1080 px', width: 1080, height: 1080, category: 'Social Media' },
  { id: 'a4_port', label: 'กระดาษ A4 แนวตั้ง', subtitle: '794 × 1123 px', width: 794, height: 1123, category: 'Infographics' },
  { id: 'a4_land', label: 'กระดาษ A4 แนวนอน', subtitle: '1123 × 794 px', width: 1123, height: 794, category: 'Certificates' },
  { id: 'slide_16_9', label: 'สไลด์นำเสนอ 16:9', subtitle: '1280 × 720 px', width: 1280, height: 720, category: 'Presentations' },
  { id: 'story_9_16', label: 'สตอรี่แนวตั้ง 9:16', subtitle: '1080 × 1920 px', width: 1080, height: 1920, category: 'Social Media' },
  { id: 'banner_wide', label: 'แบนเนอร์เว็บไซต์', subtitle: '1200 × 400 px', width: 1200, height: 400, category: 'Banners' },
  { id: 'fb_cover', label: 'ภาพปก Facebook', subtitle: '1200 × 630 px', width: 1200, height: 630, category: 'Banners' },
  { id: 'biz_card', label: 'นามบัตร 90×55 มม.', subtitle: '1063 × 650 px', width: 1063, height: 650, category: 'Business Cards' },
  { id: 'invite_5_7', label: 'บัตรเชิญ 5×7 นิ้ว', subtitle: '750 × 1050 px', width: 750, height: 1050, category: 'Invitations' },
  { id: 'poster_a3', label: 'โปสเตอร์ A3 แนวตั้ง', subtitle: '1123 × 1587 px', width: 1123, height: 1587, category: 'Posters' },
];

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
  kind: 'rect' | 'roundRect' | 'circle' | 'triangle' | 'diamond' | 'pentagon' | 'hexagon' | 'star' | 'line' | 'dashedLine' | 'arrow' | 'doubleArrow' | 'svg' | 'table' | 'chartBar' | 'chartLine' | 'chartPie' | 'frameCircle' | 'frameRect' | 'patternDots' | 'patternGrid';
  svg?: string;
  fill?: string;
}

export const ELEMENT_CATEGORIES = [
  'ทั้งหมด',
  'Basic Shapes',
  'Lines & Arrows',
  'Icons',
  'Stickers',
  'Frames & Grids',
  'Patterns',
  'Infographic',
  'Tables & Charts',
  'Business',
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
  // Lines & Arrows
  { id: 'line_solid', label: 'เส้นตรงทึบ', category: 'Lines & Arrows', kind: 'line' },
  { id: 'line_dashed', label: 'เส้นประ', category: 'Lines & Arrows', kind: 'dashedLine' },
  { id: 'arrow_right', label: 'ลูกศรขวา', category: 'Lines & Arrows', kind: 'arrow' },
  { id: 'arrow_double', label: 'ลูกศรสองทาง', category: 'Lines & Arrows', kind: 'doubleArrow' },
  // Icons (crisp inline SVGs)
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
  // Stickers / Badges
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
    id: 'stk_hotline',
    label: 'ป้าย 1784',
    category: 'Stickers',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 68"><rect x="2" y="2" width="196" height="64" rx="14" fill="#0f172a"/><text x="100" y="27" font-family="Anuphan,sans-serif" font-size="13" fill="#cbd5e1" text-anchor="middle">สายด่วนนิรภัย 24 ชม.</text><text x="100" y="55" font-family="Anuphan,sans-serif" font-size="28" font-weight="700" fill="#f59e0b" text-anchor="middle">1784</text></svg>`,
  },
  // Frames & Grids
  { id: 'frame_rect', label: 'กรอบสี่เหลี่ยม', category: 'Frames & Grids', kind: 'frameRect' },
  { id: 'frame_circle', label: 'กรอบวงกลม', category: 'Frames & Grids', kind: 'frameCircle' },
  // Patterns
  { id: 'pat_dots', label: 'ลายจุดมินิมอล', category: 'Patterns', kind: 'patternDots' },
  { id: 'pat_grid', label: 'ลายตารางกริด', category: 'Patterns', kind: 'patternGrid' },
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
  // Tables & Charts
  { id: 'tbl_3x3', label: 'ตารางข้อมูล 3×3', category: 'Tables & Charts', kind: 'table' },
  { id: 'chart_bar', label: 'กราฟแท่ง', category: 'Tables & Charts', kind: 'chartBar' },
  { id: 'chart_line', label: 'กราฟเส้น', category: 'Tables & Charts', kind: 'chartLine' },
  { id: 'chart_pie', label: 'กราฟวงกลม', category: 'Tables & Charts', kind: 'chartPie' },
  // Business
  {
    id: 'biz_kpi',
    label: 'การ์ดตัวชี้วัด KPI',
    category: 'Business',
    kind: 'svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 150"><rect x="2" y="2" width="256" height="146" rx="14" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/><text x="26" y="42" font-family="Anuphan,sans-serif" font-size="14" fill="#71717a">อัตราความสำเร็จ</text><text x="26" y="96" font-family="Anuphan,sans-serif" font-size="44" font-weight="700" fill="#09090b">94.8%</text><rect x="26" y="116" width="208" height="8" rx="4" fill="#e4e4e7"/><rect x="26" y="116" width="186" height="8" rx="4" fill="#15803d"/></svg>`,
  },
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
];

export function buildChartSvg(kind: 'chartBar' | 'chartLine' | 'chartPie'): string {
  if (kind === 'chartBar') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
      <rect width="360" height="220" rx="12" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/>
      <text x="24" y="34" font-family="Anuphan,sans-serif" font-size="15" font-weight="700" fill="#09090b">สรุปสถิติรายไตรมาส</text>
      <line x1="36" y1="180" x2="332" y2="180" stroke="#d4d4d8" stroke-width="1.5"/>
      <line x1="36" y1="130" x2="332" y2="130" stroke="#f4f4f5" stroke-width="1"/>
      <line x1="36" y1="80" x2="332" y2="80" stroke="#f4f4f5" stroke-width="1"/>
      <rect x="60" y="112" width="42" height="68" rx="4" fill="#18181b"/>
      <rect x="128" y="84" width="42" height="96" rx="4" fill="#1d4ed8"/>
      <rect x="196" y="96" width="42" height="84" rx="4" fill="#3f3f46"/>
      <rect x="264" y="58" width="42" height="122" rx="4" fill="#d97706"/>
      <text x="81" y="200" font-family="Anuphan,sans-serif" font-size="12" fill="#71717a" text-anchor="middle">Q1</text>
      <text x="149" y="200" font-family="Anuphan,sans-serif" font-size="12" fill="#71717a" text-anchor="middle">Q2</text>
      <text x="217" y="200" font-family="Anuphan,sans-serif" font-size="12" fill="#71717a" text-anchor="middle">Q3</text>
      <text x="285" y="200" font-family="Anuphan,sans-serif" font-size="12" fill="#71717a" text-anchor="middle">Q4</text>
    </svg>`;
  }
  if (kind === 'chartLine') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
      <rect width="360" height="220" rx="12" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/>
      <text x="24" y="34" font-family="Anuphan,sans-serif" font-size="15" font-weight="700" fill="#09090b">แนวโน้มการเติบโต</text>
      <line x1="36" y1="180" x2="332" y2="180" stroke="#d4d4d8" stroke-width="1.5"/>
      <line x1="36" y1="128" x2="332" y2="128" stroke="#f4f4f5" stroke-width="1"/>
      <line x1="36" y1="76" x2="332" y2="76" stroke="#f4f4f5" stroke-width="1"/>
      <polyline points="54,158 118,126 182,138 246,88 310,62" fill="none" stroke="#1d4ed8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="54" cy="158" r="5" fill="#1d4ed8"/>
      <circle cx="118" cy="126" r="5" fill="#1d4ed8"/>
      <circle cx="182" cy="138" r="5" fill="#1d4ed8"/>
      <circle cx="246" cy="88" r="5" fill="#1d4ed8"/>
      <circle cx="310" cy="62" r="5" fill="#d97706"/>
      <text x="54" y="200" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">ม.ค.</text>
      <text x="118" y="200" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">มี.ค.</text>
      <text x="182" y="200" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">พ.ค.</text>
      <text x="246" y="200" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">ก.ค.</text>
      <text x="310" y="200" font-family="Anuphan,sans-serif" font-size="11" fill="#71717a" text-anchor="middle">ก.ย.</text>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="320" height="220">
    <rect width="320" height="220" rx="12" fill="#ffffff" stroke="#e4e4e7" stroke-width="2"/>
    <text x="22" y="34" font-family="Anuphan,sans-serif" font-size="15" font-weight="700" fill="#09090b">สัดส่วนตามหมวดหมู่</text>
    <circle cx="110" cy="124" r="56" fill="none" stroke="#18181b" stroke-width="28" stroke-dasharray="176 176" stroke-dashoffset="0"/>
    <circle cx="110" cy="124" r="56" fill="none" stroke="#1d4ed8" stroke-width="28" stroke-dasharray="106 246" stroke-dashoffset="-176"/>
    <circle cx="110" cy="124" r="56" fill="none" stroke="#d97706" stroke-width="28" stroke-dasharray="70 282" stroke-dashoffset="-282"/>
    <rect x="200" y="92" width="12" height="12" rx="2" fill="#18181b"/><text x="220" y="103" font-family="Anuphan,sans-serif" font-size="12" fill="#3f3f46">กลุ่ม A (50%)</text>
    <rect x="200" y="118" width="12" height="12" rx="2" fill="#1d4ed8"/><text x="220" y="129" font-family="Anuphan,sans-serif" font-size="12" fill="#3f3f46">กลุ่ม B (30%)</text>
    <rect x="200" y="144" width="12" height="12" rx="2" fill="#d97706"/><text x="220" y="155" font-family="Anuphan,sans-serif" font-size="12" fill="#3f3f46">กลุ่ม C (20%)</text>
  </svg>`;
}

export function buildTableSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 168" width="420" height="168">
    <rect width="420" height="168" rx="8" fill="#ffffff" stroke="#d4d4d8" stroke-width="2"/>
    <rect width="420" height="44" rx="8" fill="#18181b"/>
    <rect y="36" width="420" height="8" fill="#18181b"/>
    <line x1="140" y1="0" x2="140" y2="168" stroke="#e4e4e7" stroke-width="1.5"/>
    <line x1="280" y1="0" x2="280" y2="168" stroke="#e4e4e7" stroke-width="1.5"/>
    <line x1="0" y1="84" x2="420" y2="84" stroke="#e4e4e7" stroke-width="1.5"/>
    <line x1="0" y1="126" x2="420" y2="126" stroke="#e4e4e7" stroke-width="1.5"/>
    <text x="70" y="28" font-family="Anuphan,sans-serif" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">รายการ</text>
    <text x="210" y="28" font-family="Anuphan,sans-serif" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">เป้าหมาย</text>
    <text x="350" y="28" font-family="Anuphan,sans-serif" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">ผลดำเนินงาน</text>
    <text x="70" y="70" font-family="Anuphan,sans-serif" font-size="13" fill="#27272a" text-anchor="middle">ไตรมาส 1</text>
    <text x="210" y="70" font-family="Anuphan,sans-serif" font-size="13" fill="#52525b" text-anchor="middle">100</text>
    <text x="350" y="70" font-family="Anuphan,sans-serif" font-size="13" font-weight="700" fill="#15803d" text-anchor="middle">108</text>
    <text x="70" y="112" font-family="Anuphan,sans-serif" font-size="13" fill="#27272a" text-anchor="middle">ไตรมาส 2</text>
    <text x="210" y="112" font-family="Anuphan,sans-serif" font-size="13" fill="#52525b" text-anchor="middle">120</text>
    <text x="350" y="112" font-family="Anuphan,sans-serif" font-size="13" font-weight="700" fill="#15803d" text-anchor="middle">126</text>
    <text x="70" y="152" font-family="Anuphan,sans-serif" font-size="13" fill="#27272a" text-anchor="middle">ไตรมาส 3</text>
    <text x="210" y="152" font-family="Anuphan,sans-serif" font-size="13" fill="#52525b" text-anchor="middle">150</text>
    <text x="350" y="152" font-family="Anuphan,sans-serif" font-size="13" font-weight="700" fill="#1d4ed8" text-anchor="middle">149</text>
  </svg>`;
}

export function buildPatternSvg(kind: 'patternDots' | 'patternGrid'): string {
  if (kind === 'patternDots') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <defs><pattern id="dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.2" fill="#a1a1aa"/></pattern></defs>
      <rect width="240" height="240" fill="url(#dots)"/>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#d4d4d8" stroke-width="1"/></pattern></defs>
    <rect width="240" height="240" fill="url(#grid)"/>
  </svg>`;
}
