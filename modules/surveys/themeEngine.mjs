// Pure ESM SurveyKing-inspired Theme & Decoration Engine
// Zero external dependencies, single source of truth for server & browser.

export const THEME_FONT_OPTIONS = [
  { key: 'anuphan', label: 'Anuphan (ทันสมัย)', stack: "'Anuphan', 'Sarabun', sans-serif" },
  { key: 'sarabun', label: 'Sarabun (ราชการไทย)', stack: "'Sarabun', 'Anuphan', sans-serif" },
  { key: 'prompt', label: 'Prompt (โดดเด่น ชัดเจน)', stack: "'Prompt', 'Sarabun', sans-serif" },
  { key: 'kanit', label: 'Kanit (โค้งมน ร่วมสมัย)', stack: "'Kanit', 'Sarabun', sans-serif" },
  { key: 'noto_sans_thai', label: 'Noto Sans Thai (มาตรฐานสากล)', stack: "'Noto Sans Thai', 'Sarabun', sans-serif" },
  { key: 'ibm_plex_thai', label: 'IBM Plex Sans Thai (องค์กร/เทค)', stack: "'IBM Plex Sans Thai', 'Sarabun', sans-serif" },
];

export const THEME_FONT_SIZES = [
  { key: 'sm', label: 'กะทัดรัด', base: '14px', title: '1.3rem', qTitle: '0.9rem' },
  { key: 'md', label: 'มาตรฐาน', base: '15px', title: '1.5rem', qTitle: '0.98rem' },
  { key: 'lg', label: 'ขนาดใหญ่', base: '16.5px', title: '1.75rem', qTitle: '1.08rem' },
];

export const THEME_RADIUS_OPTIONS = [
  { key: 'none', label: 'เหลี่ยม', px: '2px', btnPx: '4px' },
  { key: 'sm', label: 'มนเล็ก', px: '6px', btnPx: '6px' },
  { key: 'md', label: 'มนกลาง', px: '10px', btnPx: '8px' },
  { key: 'lg', label: 'มนใหญ่', px: '14px', btnPx: '10px' },
  { key: 'xl', label: 'มนพิเศษ', px: '18px', btnPx: '12px' },
  { key: '2xl', label: 'โค้งมาก', px: '24px', btnPx: '14px' },
];

export const THEME_SHADOW_OPTIONS = [
  { key: 'none', label: 'ไม่มีเงา', css: 'none' },
  { key: 'sm', label: 'เงาบาง', css: '0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)' },
  { key: 'md', label: 'เงากลาง', css: '0 4px 14px rgba(15, 23, 42, 0.09), 0 2px 4px rgba(15, 23, 42, 0.05)' },
  { key: 'lg', label: 'เงาลึก', css: '0 12px 32px rgba(15, 23, 42, 0.14), 0 4px 8px rgba(15, 23, 42, 0.06)' },
];

export const THEME_CARD_STYLES = [
  { key: 'elevated', label: 'การ์ดมีเงา' },
  { key: 'bordered', label: 'เส้นขอบชัดเจน' },
  { key: 'flat', label: 'เรียบมินิมอล' },
  { key: 'glass', label: 'กระจกโปร่งแสง (Glass)' },
];

export const THEME_HEADER_STYLES = [
  { key: 'accent_bar', label: 'แถบสีด้านบน' },
  { key: 'solid', label: 'หัวสีทึบ' },
  { key: 'gradient', label: 'ไล่เฉดสี (Gradient)' },
  { key: 'image', label: 'รูปแบนเนอร์' },
  { key: 'minimal', label: 'เรียบไม่มีพื้นหลัง' },
];

export const THEME_HEADER_HEIGHTS = [
  { key: 'compact', label: 'กะทัดรัด', padY: '1.25rem', minH: '110px' },
  { key: 'medium', label: 'มาตรฐาน', padY: '1.9rem', minH: '160px' },
  { key: 'tall', label: 'สูงพิเศษ', padY: '2.65rem', minH: '220px' },
];

export const THEME_HEADER_PATTERNS = [
  { key: 'none', label: 'ไม่มีลวดลาย' },
  { key: 'dots', label: 'ลายจุด' },
  { key: 'grid', label: 'ลายตาราง' },
  { key: 'waves', label: 'ลายคลื่น' },
  { key: 'diagonal', label: 'เส้นทแยง' },
  { key: 'thai_motif', label: 'ลายไทยประยุกต์' },
];

export const THEME_BG_STYLES = [
  { key: 'solid', label: 'สีพื้นเรียบ' },
  { key: 'gradient', label: 'ไล่เฉดสี' },
  { key: 'dots', label: 'ลายจุด' },
  { key: 'grid', label: 'ลายตาราง' },
  { key: 'waves', label: 'ลายคลื่น' },
  { key: 'diagonal', label: 'เส้นทแยง' },
  { key: 'image', label: 'รูปภาพพื้นหลัง' },
];

export const THEME_CARD_WIDTHS = [
  { key: 'narrow', label: 'แคบ (620px)', px: '620px' },
  { key: 'medium', label: 'ปกติ (780px)', px: '780px' },
  { key: 'wide', label: 'กว้าง (980px)', px: '980px' },
];

export const THEME_SPACING_OPTIONS = [
  { key: 'compact', label: 'กะทัดรัด', pad: '0.95rem 1.1rem', gap: '0.65rem' },
  { key: 'normal', label: 'ปกติ', pad: '1.3rem 1.45rem', gap: '0.95rem' },
  { key: 'relaxed', label: 'โปร่งสบาย', pad: '1.65rem 1.85rem', gap: '1.25rem' },
];

export const THEME_BUTTON_STYLES = [
  { key: 'filled', label: 'สีทึบ' },
  { key: 'gradient', label: 'ไล่เฉดสี' },
  { key: 'pill', label: 'ทรงแคปซูล' },
  { key: 'outline', label: 'เส้นขอบ' },
];

export const THEME_SCORE_STYLES = [
  { key: 'number', label: 'ตัวเลข', icon: 'bi-123' },
  { key: 'star', label: 'ดาว', icon: 'bi-star-fill' },
  { key: 'heart', label: 'หัวใจ', icon: 'bi-heart-fill' },
  { key: 'thumb', label: 'ถูกใจ', icon: 'bi-hand-thumbs-up-fill' },
  { key: 'smile', label: 'รอยยิ้ม', icon: 'bi-emoji-smile-fill' },
];

export const THEME_OPTION_COLUMNS = [
  { key: '1', label: '1 คอลัมน์' },
  { key: '2', label: '2 คอลัมน์' },
  { key: '3', label: '3 คอลัมน์' },
  { key: 'inline', label: 'เรียงแนวนอน' },
];

export const THEME_PROGRESS_STYLES = [
  { key: 'bar', label: 'แถบความคืบหน้า' },
  { key: 'segmented', label: 'แถบแบ่งช่วง' },
];

export const THEME_LOGO_POSITIONS = [
  { key: 'left', label: 'ชิดซ้าย' },
  { key: 'center', label: 'กึ่งกลาง' },
  { key: 'right', label: 'ชิดขวา' },
];

export const THEME_TITLE_ALIGNS = [
  { key: 'left', label: 'ชิดซ้าย' },
  { key: 'center', label: 'กึ่งกลาง' },
];

export const THEME_PRESETS = [
  {
    id: 'default_blue',
    name: 'น้ำเงินมาตรฐาน',
    desc: 'สะอาดตา เหมาะกับทุกแบบฟอร์ม',
    config: {
      presetId: 'default_blue',
      primaryColor: '#2563eb',
      accentColor: '#0ea5e9',
      bgStyle: 'gradient',
      bgColor: '#eff6ff',
      bgGradientTo: '#f8fafc',
      cardBgColor: '#ffffff',
      textColor: '#0f172a',
      mutedTextColor: '#475569',
      borderColor: '#e2e8f0',
      buttonTextColor: '#ffffff',
      fontFamily: 'anuphan',
      fontSize: 'md',
      borderRadius: 'lg',
      cardShadow: 'md',
      cardStyle: 'elevated',
      cardOpacity: 100,
      headerStyle: 'accent_bar',
      headerGradientFrom: '#1d4ed8',
      headerGradientTo: '#0ea5e9',
      headerPattern: 'none',
      headerTitleColor: '#0f172a',
      buttonStyle: 'filled',
    },
  },
  {
    id: 'thai_gov',
    name: 'ราชการไทย (Royal Navy)',
    desc: 'สุขุม น่าเชื่อถือ ลายไทยประยุกต์',
    config: {
      presetId: 'thai_gov',
      primaryColor: '#1e3a8a',
      accentColor: '#b45309',
      bgStyle: 'dots',
      bgColor: '#f1f5f9',
      bgGradientTo: '#e2e8f0',
      cardBgColor: '#ffffff',
      textColor: '#0f172a',
      mutedTextColor: '#475569',
      borderColor: '#cbd5e1',
      buttonTextColor: '#ffffff',
      fontFamily: 'sarabun',
      fontSize: 'md',
      borderRadius: 'xl',
      cardShadow: 'md',
      cardStyle: 'elevated',
      cardOpacity: 100,
      headerStyle: 'gradient',
      headerGradientFrom: '#1e3a8a',
      headerGradientTo: '#1e40af',
      headerPattern: 'thai_motif',
      headerTitleColor: '#ffffff',
      buttonStyle: 'filled',
    },
  },
  {
    id: 'disaster_alert',
    name: 'แจ้งเตือนภัยฉุกเฉิน',
    desc: 'เด่นชัด อ่านง่ายสำหรับงานภาคสนาม',
    config: {
      presetId: 'disaster_alert',
      primaryColor: '#ea580c',
      accentColor: '#f59e0b',
      bgStyle: 'gradient',
      bgColor: '#fff7ed',
      bgGradientTo: '#fef3c7',
      cardBgColor: '#ffffff',
      textColor: '#1c1917',
      mutedTextColor: '#57534e',
      borderColor: '#fed7aa',
      buttonTextColor: '#ffffff',
      fontFamily: 'prompt',
      fontSize: 'md',
      borderRadius: '2xl',
      cardShadow: 'lg',
      cardStyle: 'elevated',
      cardOpacity: 100,
      headerStyle: 'gradient',
      headerGradientFrom: '#c2410c',
      headerGradientTo: '#ea580c',
      headerPattern: 'waves',
      headerTitleColor: '#ffffff',
      buttonStyle: 'gradient',
    },
  },
  {
    id: 'emerald_eco',
    name: 'เขียวมรกตธรรมชาติ',
    desc: 'สบายตา เหมาะกับงานชุมชนและสิ่งแวดล้อม',
    config: {
      presetId: 'emerald_eco',
      primaryColor: '#059669',
      accentColor: '#10b981',
      bgStyle: 'gradient',
      bgColor: '#ecfdf5',
      bgGradientTo: '#f0fdf4',
      cardBgColor: '#ffffff',
      textColor: '#064e3b',
      mutedTextColor: '#4b5563',
      borderColor: '#a7f3d0',
      buttonTextColor: '#ffffff',
      fontFamily: 'sarabun',
      fontSize: 'md',
      borderRadius: 'lg',
      cardShadow: 'lg',
      cardStyle: 'elevated',
      cardOpacity: 100,
      headerStyle: 'gradient',
      headerGradientFrom: '#065f46',
      headerGradientTo: '#059669',
      headerPattern: 'dots',
      headerTitleColor: '#ffffff',
      buttonStyle: 'filled',
    },
  },
  {
    id: 'royal_purple',
    name: 'ม่วงราชันย์ (อบรม/สอบ)',
    desc: 'เหมาะสำหรับแบบทดสอบและหลักสูตรอบรม',
    config: {
      presetId: 'royal_purple',
      primaryColor: '#7c3aed',
      accentColor: '#c026d3',
      bgStyle: 'gradient',
      bgColor: '#f5f3ff',
      bgGradientTo: '#fdf4ff',
      cardBgColor: '#ffffff',
      textColor: '#1e1b4b',
      mutedTextColor: '#5b5b76',
      borderColor: '#ddd6fe',
      buttonTextColor: '#ffffff',
      fontFamily: 'prompt',
      fontSize: 'md',
      borderRadius: 'lg',
      cardShadow: 'lg',
      cardStyle: 'elevated',
      cardOpacity: 100,
      headerStyle: 'gradient',
      headerGradientFrom: '#581c87',
      headerGradientTo: '#7c3aed',
      headerPattern: 'grid',
      headerTitleColor: '#ffffff',
      buttonStyle: 'gradient',
    },
  },
  {
    id: 'ocean_teal',
    name: 'ฟ้าน้ำทะเล (Ocean Teal)',
    desc: 'สดชื่น ทันสมัย เหมาะกับงานบริการประชาชน',
    config: {
      presetId: 'ocean_teal',
      primaryColor: '#0f766e',
      accentColor: '#0284c7',
      bgStyle: 'waves',
      bgColor: '#f0fdfa',
      bgGradientTo: '#e0f2fe',
      cardBgColor: '#ffffff',
      textColor: '#134e4a',
      mutedTextColor: '#475569',
      borderColor: '#99f6e4',
      buttonTextColor: '#ffffff',
      fontFamily: 'ibm_plex_thai',
      fontSize: 'md',
      borderRadius: 'xl',
      cardShadow: 'md',
      cardStyle: 'elevated',
      cardOpacity: 98,
      headerStyle: 'gradient',
      headerGradientFrom: '#0f766e',
      headerGradientTo: '#0284c7',
      headerPattern: 'waves',
      headerTitleColor: '#ffffff',
      buttonStyle: 'pill',
    },
  },
  {
    id: 'rose_warm',
    name: 'กุหลาบอบอุ่น',
    desc: 'เป็นมิตร อ่อนโยน เหมาะกับแบบประเมินความพึงพอใจ',
    config: {
      presetId: 'rose_warm',
      primaryColor: '#be123c',
      accentColor: '#fb7185',
      bgStyle: 'gradient',
      bgColor: '#fff1f2',
      bgGradientTo: '#fff7ed',
      cardBgColor: '#ffffff',
      textColor: '#1f2937',
      mutedTextColor: '#6b7280',
      borderColor: '#fecdd3',
      buttonTextColor: '#ffffff',
      fontFamily: 'kanit',
      fontSize: 'md',
      borderRadius: 'xl',
      cardShadow: 'md',
      cardStyle: 'elevated',
      cardOpacity: 100,
      headerStyle: 'gradient',
      headerGradientFrom: '#9f1239',
      headerGradientTo: '#e11d48',
      headerPattern: 'dots',
      headerTitleColor: '#ffffff',
      buttonStyle: 'pill',
    },
  },
  {
    id: 'amber_heritage',
    name: 'อำพันร่วมสมัย',
    desc: 'อบอุ่น หรูหรา สไตล์กระดาษถนอมสายตา',
    config: {
      presetId: 'amber_heritage',
      primaryColor: '#b45309',
      accentColor: '#d97706',
      bgStyle: 'solid',
      bgColor: '#fefce8',
      bgGradientTo: '#fef3c7',
      cardBgColor: '#fffdf7',
      textColor: '#292524',
      mutedTextColor: '#78716c',
      borderColor: '#fde68a',
      buttonTextColor: '#ffffff',
      fontFamily: 'sarabun',
      fontSize: 'md',
      borderRadius: 'md',
      cardShadow: 'sm',
      cardStyle: 'bordered',
      cardOpacity: 100,
      headerStyle: 'solid',
      headerGradientFrom: '#92400e',
      headerGradientTo: '#b45309',
      headerPattern: 'diagonal',
      headerTitleColor: '#ffffff',
      buttonStyle: 'filled',
    },
  },
  {
    id: 'slate_minimal',
    name: 'มินิมอลเรียบหรู',
    desc: 'ขาว-เทา คมชัด เน้นเนื้อหาเป็นหลัก',
    config: {
      presetId: 'slate_minimal',
      primaryColor: '#0f172a',
      accentColor: '#475569',
      bgStyle: 'grid',
      bgColor: '#f8fafc',
      bgGradientTo: '#f1f5f9',
      cardBgColor: '#ffffff',
      textColor: '#0f172a',
      mutedTextColor: '#64748b',
      borderColor: '#cbd5e1',
      buttonTextColor: '#ffffff',
      fontFamily: 'ibm_plex_thai',
      fontSize: 'md',
      borderRadius: 'sm',
      cardShadow: 'none',
      cardStyle: 'bordered',
      cardOpacity: 100,
      headerStyle: 'accent_bar',
      headerGradientFrom: '#0f172a',
      headerGradientTo: '#334155',
      headerPattern: 'none',
      headerTitleColor: '#0f172a',
      buttonStyle: 'filled',
    },
  },
  {
    id: 'dark_executive',
    name: 'โหมดเข้มผู้บริหาร',
    desc: 'โทนมืดหรูหรา คอนทราสต์สูง',
    config: {
      presetId: 'dark_executive',
      primaryColor: '#38bdf8',
      accentColor: '#818cf8',
      bgStyle: 'gradient',
      bgColor: '#0f172a',
      bgGradientTo: '#1e1b4b',
      cardBgColor: '#1e293b',
      textColor: '#f8fafc',
      mutedTextColor: '#94a3b8',
      borderColor: '#334155',
      buttonTextColor: '#0f172a',
      fontFamily: 'anuphan',
      fontSize: 'md',
      borderRadius: 'xl',
      cardShadow: 'lg',
      cardStyle: 'glass',
      cardOpacity: 88,
      headerStyle: 'gradient',
      headerGradientFrom: '#0f172a',
      headerGradientTo: '#1e3a8a',
      headerPattern: 'grid',
      headerTitleColor: '#f8fafc',
      buttonStyle: 'gradient',
    },
  },
];

export const DEFAULT_THEME_CONFIG = {
  presetId: 'default_blue',
  primaryColor: '#2563eb',
  accentColor: '#0ea5e9',
  bgStyle: 'gradient',
  bgColor: '#eff6ff',
  bgGradientTo: '#f8fafc',
  backgroundImage: '',
  bgOverlayOpacity: 20,
  bgBlur: 0,
  cardBgColor: '#ffffff',
  cardOpacity: 100,
  cardStyle: 'elevated',
  cardWidth: 'medium',
  spacing: 'normal',
  textColor: '#0f172a',
  mutedTextColor: '#475569',
  borderColor: '#e2e8f0',
  buttonTextColor: '#ffffff',
  fontFamily: 'anuphan',
  fontSize: 'md',
  borderRadius: 'lg',
  cardShadow: 'md',
  headerStyle: 'accent_bar',
  headerGradientFrom: '#1d4ed8',
  headerGradientTo: '#0ea5e9',
  headerPattern: 'none',
  headerImage: '',
  headerHeight: 'medium',
  headerOverlayOpacity: 40,
  headerTitleColor: '#0f172a',
  headerBadgeText: '',
  logoUrl: '',
  logoPosition: 'left',
  titleAlign: 'left',
  buttonStyle: 'filled',
  submitButtonText: 'ส่งคำตอบ',
  submitButtonIcon: 'bi-send-check',
  submitButtonWidth: 'auto',
  scoreStyle: 'number',
  optionColumns: '1',
  progressBarStyle: 'bar',
  showCategoryBadge: true,
  showRespondentInfo: true,
  watermarkText: '',
  footerText: '',
};

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const SAFE_ICON_RE = /^bi-[a-z0-9-]+$/;

export function sanitizeColor(val, fallback) {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  }
  return fallback;
}

export function sanitizeImageUrl(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length > 3_500_000) return '';
  if (/[\r\n"'()<>\\;]/.test(trimmed)) return '';
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  return '';
}

export function sanitizeText(val, maxLen = 200) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, maxLen);
}

function pickEnum(val, list, fallback) {
  const s = String(val || '').trim();
  return list.some((it) => it.key === s) ? s : fallback;
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function hexToRgba(hex, alpha = 1) {
  let clean = sanitizeColor(hex, '#2563eb').slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const a = clampNum(alpha, 0, 1, 1);
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function isDarkColor(hex) {
  let clean = sanitizeColor(hex, '#ffffff').slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq < 140;
}

export function findThemePreset(presetId) {
  const id = String(presetId || '').trim();
  return THEME_PRESETS.find((p) => p.id === id) || null;
}

export function normalizeThemeConfig(rawTheme, legacyThemeColor) {
  const input = rawTheme && typeof rawTheme === 'object' ? rawTheme : {};
  const preset = findThemePreset(input.presetId);
  const base = {
    ...DEFAULT_THEME_CONFIG,
    ...(preset ? preset.config : {}),
  };

  // Respect legacy themeColor when themeConfig wasn't explicitly provided
  if (!input.primaryColor && typeof legacyThemeColor === 'string' && HEX_COLOR_RE.test(legacyThemeColor.trim())) {
    const legacy = legacyThemeColor.trim().toLowerCase();
    base.primaryColor = legacy;
    if (!preset) {
      base.headerGradientFrom = legacy;
    }
  }

  const headerStyle = pickEnum(input.headerStyle, THEME_HEADER_STYLES, base.headerStyle);
  const primaryColor = sanitizeColor(input.primaryColor, base.primaryColor);
  const defaultHeaderTitle =
    headerStyle === 'solid' || headerStyle === 'gradient' || headerStyle === 'image'
      ? '#ffffff'
      : sanitizeColor(input.textColor, base.textColor);
  const headerTitleColor = input.headerTitleColor
    ? sanitizeColor(input.headerTitleColor, defaultHeaderTitle)
    : (preset && preset.config.headerTitleColor ? preset.config.headerTitleColor : defaultHeaderTitle);

  const bgColor = sanitizeColor(input.bgColor, base.bgColor);
  const cardBgColor = sanitizeColor(input.cardBgColor, base.cardBgColor);
  const textColor = sanitizeColor(input.textColor, base.textColor);
  const rawIcon = typeof input.submitButtonIcon === 'string' ? input.submitButtonIcon.trim() : '';

  return {
    presetId: preset ? preset.id : (input.presetId === 'custom' ? 'custom' : base.presetId),
    primaryColor,
    accentColor: sanitizeColor(input.accentColor, base.accentColor),
    bgStyle: pickEnum(input.bgStyle, THEME_BG_STYLES, base.bgStyle),
    bgColor,
    bgGradientTo: sanitizeColor(input.bgGradientTo, base.bgGradientTo),
    backgroundImage: sanitizeImageUrl(input.backgroundImage),
    bgOverlayOpacity: clampNum(input.bgOverlayOpacity, 0, 90, base.bgOverlayOpacity),
    bgBlur: clampNum(input.bgBlur, 0, 20, base.bgBlur),
    cardBgColor,
    cardOpacity: clampNum(input.cardOpacity, 40, 100, base.cardOpacity),
    cardStyle: pickEnum(input.cardStyle, THEME_CARD_STYLES, base.cardStyle),
    cardWidth: pickEnum(input.cardWidth, THEME_CARD_WIDTHS, base.cardWidth),
    spacing: pickEnum(input.spacing, THEME_SPACING_OPTIONS, base.spacing),
    textColor,
    mutedTextColor: sanitizeColor(input.mutedTextColor, base.mutedTextColor || (isDarkColor(cardBgColor) ? '#94a3b8' : '#475569')),
    borderColor: sanitizeColor(input.borderColor, base.borderColor || (isDarkColor(cardBgColor) ? '#334155' : '#e2e8f0')),
    buttonTextColor: sanitizeColor(input.buttonTextColor, base.buttonTextColor || (isDarkColor(primaryColor) ? '#ffffff' : '#0f172a')),
    fontFamily: pickEnum(input.fontFamily, THEME_FONT_OPTIONS, base.fontFamily),
    fontSize: pickEnum(input.fontSize, THEME_FONT_SIZES, base.fontSize),
    borderRadius: pickEnum(input.borderRadius, THEME_RADIUS_OPTIONS, base.borderRadius),
    cardShadow: pickEnum(input.cardShadow, THEME_SHADOW_OPTIONS, base.cardShadow),
    headerStyle,
    headerGradientFrom: sanitizeColor(input.headerGradientFrom, base.headerGradientFrom || primaryColor),
    headerGradientTo: sanitizeColor(input.headerGradientTo, base.headerGradientTo || base.accentColor),
    headerPattern: pickEnum(input.headerPattern, THEME_HEADER_PATTERNS, base.headerPattern),
    headerImage: sanitizeImageUrl(input.headerImage),
    headerHeight: pickEnum(input.headerHeight, THEME_HEADER_HEIGHTS, base.headerHeight),
    headerOverlayOpacity: clampNum(input.headerOverlayOpacity, 0, 85, base.headerOverlayOpacity),
    headerTitleColor,
    headerBadgeText: sanitizeText(input.headerBadgeText, 80),
    logoUrl: sanitizeImageUrl(input.logoUrl),
    logoPosition: pickEnum(input.logoPosition, THEME_LOGO_POSITIONS, base.logoPosition),
    titleAlign: pickEnum(input.titleAlign, THEME_TITLE_ALIGNS, base.titleAlign),
    buttonStyle: pickEnum(input.buttonStyle, THEME_BUTTON_STYLES, base.buttonStyle),
    submitButtonText: sanitizeText(input.submitButtonText, 60) || 'ส่งคำตอบ',
    submitButtonIcon: rawIcon === '' ? '' : (SAFE_ICON_RE.test(rawIcon) ? rawIcon : base.submitButtonIcon),
    submitButtonWidth: input.submitButtonWidth === 'full' ? 'full' : 'auto',
    scoreStyle: pickEnum(input.scoreStyle, THEME_SCORE_STYLES, base.scoreStyle),
    optionColumns: pickEnum(input.optionColumns, THEME_OPTION_COLUMNS, base.optionColumns),
    progressBarStyle: pickEnum(input.progressBarStyle, THEME_PROGRESS_STYLES, base.progressBarStyle),
    showCategoryBadge: input.showCategoryBadge !== false,
    showRespondentInfo: input.showRespondentInfo !== false,
    watermarkText: sanitizeText(input.watermarkText, 80),
    footerText: sanitizeText(input.footerText, 180),
  };
}

export function buildPatternDataUri(pattern, colorHex = '#ffffff', opacity = 0.14) {
  const c = sanitizeColor(colorHex, '#ffffff');
  const op = clampNum(opacity, 0.02, 0.6, 0.14);
  let svg = '';
  if (pattern === 'dots') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><circle cx='4' cy='4' r='1.6' fill='${c}' fill-opacity='${op}'/><circle cx='16' cy='16' r='1.6' fill='${c}' fill-opacity='${op}'/></svg>`;
  } else if (pattern === 'grid') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M28 0H0V28' fill='none' stroke='${c}' stroke-opacity='${op}' stroke-width='1'/></svg>`;
  } else if (pattern === 'diagonal') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><path d='M-6 6L6 -6M0 24L24 0M18 30L30 18' stroke='${c}' stroke-opacity='${op}' stroke-width='1.2'/></svg>`;
  } else if (pattern === 'waves') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='28'><path d='M0 14 Q30 0 60 14 T120 14' fill='none' stroke='${c}' stroke-opacity='${op}' stroke-width='1.4'/><path d='M0 24 Q30 10 60 24 T120 24' fill='none' stroke='${c}' stroke-opacity='${Number((op * 0.65).toFixed(3))}' stroke-width='1'/></svg>`;
  } else if (pattern === 'thai_motif') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><path d='M24 4L38 24L24 44L10 24Z' fill='none' stroke='${c}' stroke-opacity='${op}' stroke-width='1.1'/><path d='M24 12L31 24L24 36L17 24Z' fill='none' stroke='${c}' stroke-opacity='${Number((op * 0.85).toFixed(3))}' stroke-width='0.9'/><circle cx='24' cy='24' r='2' fill='${c}' fill-opacity='${op}'/></svg>`;
  } else {
    return '';
  }
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function buildThemeCssVars(rawTheme, legacyThemeColor) {
  const t = normalizeThemeConfig(rawTheme, legacyThemeColor);
  const fontOpt = THEME_FONT_OPTIONS.find((f) => f.key === t.fontFamily) || THEME_FONT_OPTIONS[0];
  const sizeOpt = THEME_FONT_SIZES.find((f) => f.key === t.fontSize) || THEME_FONT_SIZES[1];
  const radOpt = THEME_RADIUS_OPTIONS.find((r) => r.key === t.borderRadius) || THEME_RADIUS_OPTIONS[3];
  const shOpt = THEME_SHADOW_OPTIONS.find((s) => s.key === t.cardShadow) || THEME_SHADOW_OPTIONS[2];
  const wOpt = THEME_CARD_WIDTHS.find((w) => w.key === t.cardWidth) || THEME_CARD_WIDTHS[1];
  const spOpt = THEME_SPACING_OPTIONS.find((s) => s.key === t.spacing) || THEME_SPACING_OPTIONS[1];
  const hhOpt = THEME_HEADER_HEIGHTS.find((h) => h.key === t.headerHeight) || THEME_HEADER_HEIGHTS[1];

  const cardBgRgba = hexToRgba(t.cardBgColor, t.cardOpacity / 100);
  const primarySoft = hexToRgba(t.primaryColor, isDarkColor(t.cardBgColor) ? 0.2 : 0.1);
  const primaryBorder = hexToRgba(t.primaryColor, 0.35);
  const darkPage = isDarkColor(t.bgColor);
  const bgPatColor = darkPage ? '#ffffff' : t.primaryColor;
  const bgPatOp = darkPage ? 0.08 : 0.09;

  let pageBgImage = 'none';
  if (t.bgStyle === 'gradient') {
    pageBgImage = `linear-gradient(135deg, ${t.bgColor} 0%, ${t.bgGradientTo} 100%)`;
  } else if (t.bgStyle === 'dots' || t.bgStyle === 'grid' || t.bgStyle === 'diagonal' || t.bgStyle === 'waves') {
    pageBgImage = buildPatternDataUri(t.bgStyle, bgPatColor, bgPatOp);
  } else if (t.bgStyle === 'image' && t.backgroundImage) {
    pageBgImage = `url("${t.backgroundImage}")`;
  }

  const headerPatColor = t.headerStyle === 'accent_bar' || t.headerStyle === 'minimal' ? t.primaryColor : '#ffffff';
  const headerPatOp = t.headerStyle === 'accent_bar' || t.headerStyle === 'minimal' ? 0.08 : 0.15;
  const headerPatternUri = buildPatternDataUri(t.headerPattern, headerPatColor, headerPatOp) || 'none';

  const cardShadowCss = t.cardStyle === 'elevated' || t.cardStyle === 'glass' ? shOpt.css : 'none';
  const inputBg = isDarkColor(t.cardBgColor) ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc';

  const vars = {
    '--sk-primary': t.primaryColor,
    '--sk-primary-soft': primarySoft,
    '--sk-primary-border': primaryBorder,
    '--sk-accent': t.accentColor,
    '--sk-bg': t.bgColor,
    '--sk-bg-to': t.bgGradientTo,
    '--sk-bg-image': pageBgImage,
    '--sk-bg-overlay': hexToRgba(darkPage ? '#020617' : '#ffffff', t.bgOverlayOpacity / 100),
    '--sk-bg-blur': `${t.bgBlur}px`,
    '--sk-card-bg': cardBgRgba,
    '--sk-card-solid': t.cardBgColor,
    '--sk-input-bg': inputBg,
    '--sk-text': t.textColor,
    '--sk-muted': t.mutedTextColor,
    '--sk-border': t.borderColor,
    '--sk-btn-text': t.buttonTextColor,
    '--sk-font': fontOpt.stack,
    '--sk-font-size': sizeOpt.base,
    '--sk-title-size': sizeOpt.title,
    '--sk-q-title-size': sizeOpt.qTitle,
    '--sk-radius': radOpt.px,
    '--sk-btn-radius': t.buttonStyle === 'pill' ? '999px' : radOpt.btnPx,
    '--sk-shadow': cardShadowCss,
    '--sk-width': wOpt.px,
    '--sk-pad': spOpt.pad,
    '--sk-gap': spOpt.gap,
    '--sk-header-from': t.headerGradientFrom,
    '--sk-header-to': t.headerGradientTo,
    '--sk-header-title': t.headerTitleColor,
    '--sk-header-pad-y': hhOpt.padY,
    '--sk-header-min-h': hhOpt.minH,
    '--sk-header-overlay': hexToRgba('#0f172a', t.headerOverlayOpacity / 100),
    '--sk-header-pattern': headerPatternUri,
    '--sk-header-image': t.headerImage ? `url("${t.headerImage}")` : 'none',
  };

  const cssText = Object.entries(vars)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');

  return { theme: t, vars, cssText, isDark: darkPage, isCardDark: isDarkColor(t.cardBgColor) };
}

export const PRESET_LOGOS = [
  { key: 'ddpm', label: 'โลโก้ ปภ.', url: '/ddpm-logo.svg' },
  { key: 'rayong', label: 'โลโก้หน่วยงาน (ปภ.ระยอง)', url: '/images/logo.webp' },
  { key: 'garuda', label: 'ตราครุฑ (ส่วนราชการ)', url: '/garuda-authentic-clean.png' },
];

export function resolvePresetLogoUrl(headerLogoType) {
  const key = String(headerLogoType || '').trim().toLowerCase();
  if (!key || key === 'none') return '';
  const hit = PRESET_LOGOS.find((p) => p.key === key);
  return hit ? hit.url : '';
}

export function resolveHeaderLogoUrl(themeConfig, settings) {
  const direct = sanitizeImageUrl(themeConfig && themeConfig.logoUrl);
  if (direct) return direct;
  const legacyType = settings && settings.headerLogoType;
  return resolvePresetLogoUrl(legacyType);
}

export function resolveReportLogoUrl(survey, siteBrand) {
  const settings = (survey && survey.settings && typeof survey.settings === 'object') ? survey.settings : {};
  const fromForm = resolveHeaderLogoUrl(settings.themeConfig, settings);
  if (fromForm) return fromForm;
  const fromBrand = sanitizeImageUrl(siteBrand && siteBrand.logoUrl);
  return fromBrand || '/ddpm-logo.svg';
}

export const GOOGLE_THAI_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Kanit:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&family=Prompt:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap';

