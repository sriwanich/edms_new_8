import fs from 'fs';
import path from 'path';

const _reloadTag = encodeURIComponent(new URL(import.meta.url).searchParams.get('v') || String(Date.now()));
const [
  { evaluateSurveyLogic, calculateExamScore, countSurveyLogicRules, analyzeSurveyLogic, normalizeExamConfig, isExamQuestionScorable },
  themeDbMod,
  reportEngineMod,
] = await Promise.all([
  import(`./logicEngine.mjs?v=${_reloadTag}`),
  import(`./themeEngine.mjs?v=${_reloadTag}`),
  import(`./reportEngine.mjs?v=${_reloadTag}`),
]);

export const {
  DEFAULT_REPORT_CONFIG,
  REPORT_PRESETS,
  REPORT_CATEGORIES,
  sanitizeReportConfig,
  sanitizeReportTemplate,
} = reportEngineMod;

const { normalizeThemeConfig } = themeDbMod;
const resolveHeaderLogoUrl = typeof themeDbMod.resolveHeaderLogoUrl === 'function'
  ? themeDbMod.resolveHeaderLogoUrl
  : ((themeConfig, settings) => {
      const custom = typeof themeConfig?.logoUrl === 'string' ? themeConfig.logoUrl.trim() : '';
      if (custom) return custom;
      const k = String(settings?.headerLogoType || '').trim().toLowerCase();
      if (k === 'ddpm') return '/ddpm-logo.svg';
      if (k === 'rayong') return '/images/logo.webp';
      if (k === 'garuda') return '/garuda-authentic-clean.png';
      return '';
    });

export const SURVEYS_ONLY_COLLECTIONS = [
  'surveys',
  'survey_responses',
  'survey_question_bank',
];

export const SURVEYS_ONLY_MYSQL_TABLES = [
  'surveys',
  'survey_responses',
  'survey_question_bank',
  'survey_settings',
];

export const CERTIFICATE_PRESETS = [
  {
    id: 'royal_navy',
    label: 'ราชการกรมท่า-ทอง',
    primaryColor: '#1e3a8a',
    accentColor: '#ca8a04',
    textColor: '#0f172a',
    mutedColor: '#475569',
    bgColor: '#fffdf7',
    bgGradientTo: '#fef9e7',
    borderStyle: 'double_gold',
    borderWidth: 10,
    innerBorderVisible: true,
    borderRadius: 0,
    fontFamily: 'sarabun',
  },
  {
    id: 'official_gold',
    label: 'ทองสง่างาม (Official Gold)',
    primaryColor: '#78350f',
    accentColor: '#d97706',
    textColor: '#1c1917',
    mutedColor: '#57534e',
    bgColor: '#fffbeb',
    bgGradientTo: '#fef3c7',
    borderStyle: 'ornate_corner',
    borderWidth: 8,
    innerBorderVisible: true,
    borderRadius: 4,
    fontFamily: 'noto_serif_thai',
  },
  {
    id: 'modern_blue',
    label: 'โมเดิร์นฟ้า-กรม',
    primaryColor: '#0f4c81',
    accentColor: '#0284c7',
    textColor: '#0f172a',
    mutedColor: '#475569',
    bgColor: '#ffffff',
    bgGradientTo: '#f0f9ff',
    borderStyle: 'minimal_bar',
    borderWidth: 10,
    innerBorderVisible: false,
    borderRadius: 8,
    fontFamily: 'anuphan',
  },
  {
    id: 'emerald_gov',
    label: 'เขียวมรกตสถาบัน',
    primaryColor: '#065f46',
    accentColor: '#b45309',
    textColor: '#0f172a',
    mutedColor: '#3f3f46',
    bgColor: '#f8fffc',
    bgGradientTo: '#ecfdf5',
    borderStyle: 'double_gold',
    borderWidth: 10,
    innerBorderVisible: true,
    borderRadius: 2,
    fontFamily: 'prompt',
  },
  {
    id: 'minimalist_slate',
    label: 'มินิมอลร่วมสมัย',
    primaryColor: '#18181b',
    accentColor: '#2563eb',
    textColor: '#09090b',
    mutedColor: '#52525b',
    bgColor: '#ffffff',
    bgGradientTo: '#f8fafc',
    borderStyle: 'solid_classic',
    borderWidth: 4,
    innerBorderVisible: true,
    borderRadius: 6,
    fontFamily: 'anuphan',
  },
];

export const DEFAULT_CERTIFICATE_CONFIG = {
  presetId: 'royal_navy',
  primaryColor: '#1e3a8a',
  accentColor: '#ca8a04',
  textColor: '#0f172a',
  mutedColor: '#475569',
  bgColor: '#fffdf7',
  bgGradientTo: '#fef9e7',
  bgImageUrl: '',
  bgImageOpacity: 0.12,
  borderStyle: 'double_gold',
  borderWidth: 10,
  innerBorderVisible: true,
  borderRadius: 0,
  fontFamily: 'sarabun',
  titleAlign: 'center',
  nameSize: 'lg',
  showLogo: true,
  logoUrl: '',
  logoHeight: 68,
  showSealBadge: true,
  sealText: 'ผ่านเกณฑ์การประเมิน',
  orgName: '',
  kickerText: 'ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า',
  subLineText: 'ได้ผ่านการประเมินความรู้และสมรรถนะในหลักสูตร',
  showDepartment: true,
  showScore: true,
  showDate: true,
  datePrefix: 'ให้ไว้ ณ',
  signatureId: '',
  signaturePersonnelId: '',
  signatureImageUrl: '',
  signatureHeight: 46,
  signName: '',
  signRole: '',
  showSignLine: true,
  showSecondSigner: false,
  secondSignatureId: '',
  secondSignaturePersonnelId: '',
  secondSignatureImageUrl: '',
  secondSignName: '',
  secondSignRole: '',
  showQrCode: true,
  qrPosition: 'left',
  qrSize: 88,
  qrTitle: 'สแกนตรวจสอบเกียรติบัตร',
  showRefId: true,
  showQrCodeText: true,
  showWatermark: false,
  watermarkText: 'เอกสารอิเล็กทรอนิกส์',
  footerNote: '',
};

const CERT_ALLOWED_BORDERS = new Set(['double_gold', 'solid_classic', 'ornate_corner', 'minimal_bar', 'none']);
const CERT_ALLOWED_FONTS = new Set(['sarabun', 'anuphan', 'prompt', 'kanit', 'noto_serif_thai']);
const CERT_ALLOWED_NAME_SIZES = new Set(['md', 'lg', 'xl']);
const CERT_ALLOWED_QR_POS = new Set(['left', 'center', 'right']);

function sanitizeCertHex(raw, fallback) {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

function sanitizeCertImageUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/[\x00-\x1f\x7f]/.test(s)) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s.slice(0, 500);
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeCertificateConfig(raw) {
  const src = safeJsonParse(raw, {});
  const obj = src && typeof src === 'object' ? src : {};
  const d = DEFAULT_CERTIFICATE_CONFIG;
  const presetId = CERTIFICATE_PRESETS.some((p) => p.id === String(obj.presetId || ''))
    ? String(obj.presetId)
    : 'custom';
  const borderStyle = CERT_ALLOWED_BORDERS.has(String(obj.borderStyle || '')) ? String(obj.borderStyle) : d.borderStyle;
  const fontFamily = CERT_ALLOWED_FONTS.has(String(obj.fontFamily || '')) ? String(obj.fontFamily) : d.fontFamily;
  const titleAlign = String(obj.titleAlign || '') === 'left' ? 'left' : 'center';
  const nameSize = CERT_ALLOWED_NAME_SIZES.has(String(obj.nameSize || '')) ? String(obj.nameSize) : d.nameSize;
  const qrPosition = CERT_ALLOWED_QR_POS.has(String(obj.qrPosition || '')) ? String(obj.qrPosition) : d.qrPosition;
  const clampNum = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  return {
    presetId,
    primaryColor: sanitizeCertHex(obj.primaryColor, d.primaryColor),
    accentColor: sanitizeCertHex(obj.accentColor, d.accentColor),
    textColor: sanitizeCertHex(obj.textColor, d.textColor),
    mutedColor: sanitizeCertHex(obj.mutedColor, d.mutedColor),
    bgColor: sanitizeCertHex(obj.bgColor, d.bgColor),
    bgGradientTo: sanitizeCertHex(obj.bgGradientTo, d.bgGradientTo),
    bgImageUrl: sanitizeCertImageUrl(obj.bgImageUrl),
    bgImageOpacity: Math.round(clampNum(obj.bgImageOpacity, 0, 1, d.bgImageOpacity) * 100) / 100,
    borderStyle,
    borderWidth: Math.round(clampNum(obj.borderWidth, 0, 20, d.borderWidth)),
    innerBorderVisible: obj.innerBorderVisible !== undefined ? Boolean(obj.innerBorderVisible) : d.innerBorderVisible,
    borderRadius: Math.round(clampNum(obj.borderRadius, 0, 24, d.borderRadius)),
    fontFamily,
    titleAlign,
    nameSize,
    showLogo: obj.showLogo !== undefined ? Boolean(obj.showLogo) : d.showLogo,
    logoUrl: sanitizeCertImageUrl(obj.logoUrl),
    logoHeight: Math.round(clampNum(obj.logoHeight, 36, 120, d.logoHeight)),
    showSealBadge: obj.showSealBadge !== undefined ? Boolean(obj.showSealBadge) : d.showSealBadge,
    sealText: String(obj.sealText !== undefined ? obj.sealText : d.sealText).trim().slice(0, 60),
    orgName: String(obj.orgName !== undefined ? obj.orgName : d.orgName).trim().slice(0, 180),
    kickerText: String(obj.kickerText !== undefined ? obj.kickerText : d.kickerText).trim().slice(0, 160),
    subLineText: String(obj.subLineText !== undefined ? obj.subLineText : d.subLineText).trim().slice(0, 160),
    showDepartment: obj.showDepartment !== undefined ? Boolean(obj.showDepartment) : d.showDepartment,
    showScore: obj.showScore !== undefined ? Boolean(obj.showScore) : d.showScore,
    showDate: obj.showDate !== undefined ? Boolean(obj.showDate) : d.showDate,
    datePrefix: String(obj.datePrefix !== undefined ? obj.datePrefix : d.datePrefix).trim().slice(0, 60),
    signatureId: String(obj.signatureId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80),
    signaturePersonnelId: String(obj.signaturePersonnelId || '').trim().slice(0, 120),
    signatureImageUrl: sanitizeCertImageUrl(obj.signatureImageUrl),
    signatureHeight: Math.round(clampNum(obj.signatureHeight, 24, 90, d.signatureHeight)),
    signName: String(obj.signName !== undefined ? obj.signName : d.signName).trim().slice(0, 120),
    signRole: String(obj.signRole !== undefined ? obj.signRole : d.signRole).trim().slice(0, 120),
    showSignLine: obj.showSignLine !== undefined ? Boolean(obj.showSignLine) : d.showSignLine,
    showSecondSigner: obj.showSecondSigner !== undefined ? Boolean(obj.showSecondSigner) : d.showSecondSigner,
    secondSignatureId: String(obj.secondSignatureId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80),
    secondSignaturePersonnelId: String(obj.secondSignaturePersonnelId || '').trim().slice(0, 120),
    secondSignatureImageUrl: sanitizeCertImageUrl(obj.secondSignatureImageUrl),
    secondSignName: String(obj.secondSignName !== undefined ? obj.secondSignName : d.secondSignName).trim().slice(0, 120),
    secondSignRole: String(obj.secondSignRole !== undefined ? obj.secondSignRole : d.secondSignRole).trim().slice(0, 120),
    showQrCode: obj.showQrCode !== undefined ? Boolean(obj.showQrCode) : d.showQrCode,
    qrPosition,
    qrSize: Math.round(clampNum(obj.qrSize, 60, 124, d.qrSize)),
    qrTitle: String(obj.qrTitle !== undefined ? obj.qrTitle : d.qrTitle).trim().slice(0, 80),
    showRefId: obj.showRefId !== undefined ? Boolean(obj.showRefId) : d.showRefId,
    showQrCodeText: obj.showQrCodeText !== undefined ? Boolean(obj.showQrCodeText) : d.showQrCodeText,
    showWatermark: obj.showWatermark !== undefined ? Boolean(obj.showWatermark) : d.showWatermark,
    watermarkText: String(obj.watermarkText !== undefined ? obj.watermarkText : d.watermarkText).trim().slice(0, 80),
    footerNote: String(obj.footerNote !== undefined ? obj.footerNote : d.footerNote).trim().slice(0, 200),
  };
}

export const SURVEYS_DEFAULT_SETTINGS = {
  subdomainEnabled: false,
  publicBaseUrl: 'https://forms.dpmpry.online',
  subdomainHost: 'forms.dpmpry.online',
  subdomainRootBehavior: 'portal',
  mainFallbackUrl: '',
  certificateConfig: { ...DEFAULT_CERTIFICATE_CONFIG },
  reportConfig: sanitizeReportConfig(DEFAULT_REPORT_CONFIG),
  updatedAt: '',
};

export function validateSafeTargetUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/[\x00-\x1f\x7f]/.test(s)) return null;
  if (s.startsWith('/') && !s.startsWith('//')) {
    return s.slice(0, 2000);
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 2000);
    }
    return null;
  } catch {
    return null;
  }
}

export function validateSubdomainBaseUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return { ok: true, publicBaseUrl: '', subdomainHost: '' };
  if (/[\x00-\x1f\x7f\s]/.test(s)) {
    return { ok: false, error: 'URL ของ Subdomain ต้องไม่มีช่องว่างหรืออักขระควบคุม' };
  }
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  let parsed;
  try {
    parsed = new URL(withProto);
  } catch {
    return { ok: false, error: 'รูปแบบ Subdomain URL ไม่ถูกต้อง (ตัวอย่าง: https://forms.dpmpry.online)' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'รองรับเฉพาะโปรโตคอล https:// หรือ http://' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'ไม่อนุญาตให้ระบุชื่อผู้ใช้หรือรหัสผ่านใน URL' };
  }
  const hostname = String(parsed.hostname || '').toLowerCase();
  if (!hostname || hostname.length > 253 || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(hostname)) {
    return { ok: false, error: 'ชื่อโดเมน/Subdomain ไม่ถูกต้อง (ตัวอย่าง: forms.dpmpry.online)' };
  }
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { ok: false, error: 'ไม่อนุญาตให้ใช้โดเมนภายในเครื่องเป็น Subdomain สาธารณะ' };
  }
  const portPart = parsed.port ? `:${parsed.port}` : '';
  return {
    ok: true,
    publicBaseUrl: `${parsed.protocol}//${hostname}${portPart}`,
    subdomainHost: hostname,
  };
}

export function sanitizeSurveySettings(raw) {
  const obj = safeJsonParse(raw, {});
  const hasExplicitUrl = obj && typeof obj === 'object' && obj.publicBaseUrl !== undefined;
  const rawUrl = hasExplicitUrl ? obj.publicBaseUrl : SURVEYS_DEFAULT_SETTINGS.publicBaseUrl;
  const parsedUrl = validateSubdomainBaseUrl(rawUrl || '');
  const publicBaseUrl = parsedUrl.ok ? parsedUrl.publicBaseUrl : '';
  const subdomainHost = parsedUrl.ok ? parsedUrl.subdomainHost : '';
  const enabled = Boolean(obj?.subdomainEnabled) && Boolean(publicBaseUrl);
  const rootBehavior = String(obj?.subdomainRootBehavior || 'portal') === 'redirect_main' ? 'redirect_main' : 'portal';
  const checkedFallback = validateSafeTargetUrl(obj?.mainFallbackUrl || '');
  return {
    subdomainEnabled: enabled,
    publicBaseUrl,
    subdomainHost,
    subdomainRootBehavior: rootBehavior,
    mainFallbackUrl: checkedFallback && checkedFallback !== null ? checkedFallback : '',
    certificateConfig: sanitizeCertificateConfig(obj?.certificateConfig ?? obj?.certificateConfigJson),
    reportConfig: sanitizeReportConfig(obj?.reportConfig ?? obj?.reportConfigJson),
    updatedAt: String(obj?.updatedAt || ''),
  };
}

const SURVEY_CATEGORY_LABELS = {
  satisfaction: 'ความพึงพอใจ (ก.พ.ร.)',
  rsvp_acknowledgment: 'แบบตอบรับ & ยืนยัน',
  disaster_readiness: 'ความพร้อมรับมือภัย',
  training_quiz: 'แบบทดสอบ / อบรม',
  general: 'แบบฟอร์มทั่วไป',
};

function safeJsonParse(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  try {
    return JSON.parse(trimmed);
  } catch {
    return fallback;
  }
}

function makeShortId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeQuestion(q, idx) {
  if (!q || typeof q !== 'object') return q;
  const id = String(q.id || `q_${idx + 1}`).trim();
  const normalized = {
    ...q,
    id,
    type: String(q.type || 'text_short').trim(),
    title: String(q.title || ''),
    description: String(q.description || ''),
    required: Boolean(q.required),
    hidden: Boolean(q.hidden),
    logicRules: Array.isArray(q.logicRules)
      ? q.logicRules.filter((r) => r && typeof r === 'object').map((r, ri) => ({
          ...r,
          id: String(r.id || `rule_${id}_${ri + 1}`),
          enabled: r.enabled !== false,
          action: String(r.action || 'show'),
          conditionMatch: String(r.conditionMatch || r.match || 'all').toLowerCase(),
          conditions: Array.isArray(r.conditions) ? r.conditions.filter((c) => c && typeof c === 'object') : [],
          formula: typeof r.formula === 'string' ? r.formula : '',
          targetQuestionId: r.targetQuestionId ? String(r.targetQuestionId) : '',
          errorMessage: r.errorMessage ? String(r.errorMessage) : '',
          finishMessage: r.finishMessage ? String(r.finishMessage) : '',
        }))
      : [],
    visibleRule: typeof q.visibleRule === 'string' ? q.visibleRule : '',
    requiredRule: typeof q.requiredRule === 'string' ? q.requiredRule : '',
    jumpRule: typeof q.jumpRule === 'string' ? q.jumpRule : '',
    finishRule: typeof q.finishRule === 'string' ? q.finishRule : '',
    validateRule: typeof q.validateRule === 'string' ? q.validateRule : '',
    validateMessage: typeof q.validateMessage === 'string' ? q.validateMessage : '',
    finishMessage: typeof q.finishMessage === 'string' ? q.finishMessage : '',
    calculate: typeof q.calculate === 'string' ? q.calculate : '',
  };
  return normalized;
}

function isAnswerBlank(val) {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (Array.isArray(val)) return val.length === 0 || val.every(isAnswerBlank);
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    return keys.length === 0 || keys.every((k) => isAnswerBlank(val[k]));
  }
  return false;
}

function normalizeSurvey(row, overrideRespCount) {
  const settings = safeJsonParse(row?.settings, {});
  const questionsRaw = safeJsonParse(row?.questions, []);
  const questions = Array.isArray(questionsRaw) ? questionsRaw.map(normalizeQuestion) : [];
  const category = String(row?.category || 'general');
  const statusRaw = String(row?.status || settings?.status || 'published').toLowerCase();
  const rawTheme = settings?.themeConfig && typeof settings.themeConfig === 'object' ? settings.themeConfig : {};
  const themeConfig = normalizeThemeConfig(rawTheme, settings?.themeColor);
  if (!themeConfig.logoUrl && rawTheme.logoUrl === undefined && settings?.headerLogoType && settings.headerLogoType !== 'none') {
    const presetUrl = resolveHeaderLogoUrl(themeConfig, settings);
    if (presetUrl) themeConfig.logoUrl = presetUrl;
  }
  const examConfig = normalizeExamConfig(settings);
  const normalizedSettings = {
    ...settings,
    themeColor: themeConfig.primaryColor || String(settings?.themeColor || '#2563eb'),
    themeConfig,
    headerLogoType: settings?.headerLogoType !== undefined ? String(settings.headerLogoType) : '',
    allowAnonymous: settings?.allowAnonymous !== false,
    requireLogin: Boolean(settings?.requireLogin),
    showProgressBar: settings?.showProgressBar !== false,
    showQuestionNumbers: settings?.showQuestionNumbers !== false,
    onePageOneQuestion: Boolean(settings?.onePageOneQuestion),
    enablePaging: Boolean(settings?.enablePaging),
    questionsPerPage: Math.max(1, Math.min(50, Number(settings?.questionsPerPage) || 5)),
    thankYouTitle: typeof settings?.thankYouTitle === 'string' ? settings.thankYouTitle : '',
    thankYouMessage: typeof settings?.thankYouMessage === 'string' ? settings.thankYouMessage : '',
    redirectUrl: typeof settings?.redirectUrl === 'string' ? settings.redirectUrl : '',
    redirectRules: Array.isArray(settings?.redirectRules) ? settings.redirectRules : [],
    isExamMode: examConfig.isExamMode,
    passingScore: examConfig.passingScore,
    timeLimitMinutes: examConfig.timeLimitMinutes,
    showScoreAfterSubmit: examConfig.showScoreAfterSubmit,
    showCorrectAnswers: examConfig.showCorrectAnswers,
    certificateOnPass: examConfig.certificateOnPass,
    examConfig,
  };
  const surveyObj = {
    id: String(row?.id || ''),
    title: String(row?.title || 'แบบฟอร์มไม่มีชื่อ'),
    description: String(row?.description || ''),
    category,
    categoryLabel: String(row?.category_label || row?.categoryLabel || SURVEY_CATEGORY_LABELS[category] || category),
    department: String(row?.department || ''),
    creatorId: String(row?.creator_id || row?.creatorId || 'admin'),
    creatorName: String(row?.creator_name || row?.creatorName || 'ผู้ดูแลระบบ'),
    status: statusRaw === 'draft' || statusRaw === 'closed' ? statusRaw : 'published',
    settings: normalizedSettings,
    questions,
    viewCount: Number(row?.view_count ?? row?.viewCount ?? 0) || 0,
    responseCount: overrideRespCount !== undefined ? overrideRespCount : (Number(row?.response_count ?? row?.responseCount ?? 0) || 0),
    createdAt: String(row?.created_at || row?.createdAt || ''),
    updatedAt: String(row?.updated_at || row?.updatedAt || ''),
  };
  surveyObj.logicRulesCount = countSurveyLogicRules(surveyObj);
  return surveyObj;
}

function normalizeQuestionBankItem(row) {
  const tagsRaw = safeJsonParse(row?.tags, []);
  const optsRaw = safeJsonParse(row?.options, []);
  const meta = safeJsonParse(row?.meta, {});
  const caRaw = safeJsonParse(row?.correct_answer ?? row?.correctAnswer, null);
  let correctAnswer = meta.correctAnswer !== undefined ? meta.correctAnswer : row?.correctAnswer;
  let correctOptionId = String(meta.correctOptionId || row?.correctOptionId || '');
  let correctOptionIds = Array.isArray(meta.correctOptionIds) ? meta.correctOptionIds : (Array.isArray(row?.correctOptionIds) ? row.correctOptionIds : []);
  let correctAnswers = Array.isArray(meta.correctAnswers) ? meta.correctAnswers : (Array.isArray(row?.correctAnswers) ? row.correctAnswers : []);
  if (caRaw !== null && caRaw !== undefined) {
    if (typeof caRaw === 'object' && !Array.isArray(caRaw)) {
      if (!correctOptionId && caRaw.correctOptionId) correctOptionId = String(caRaw.correctOptionId);
      if (correctOptionIds.length === 0 && Array.isArray(caRaw.correctOptionIds)) correctOptionIds = caRaw.correctOptionIds;
      if (correctAnswer === undefined && caRaw.correctAnswer !== undefined) correctAnswer = caRaw.correctAnswer;
      if (correctAnswers.length === 0 && Array.isArray(caRaw.correctAnswers)) correctAnswers = caRaw.correctAnswers;
    } else if (Array.isArray(caRaw)) {
      if (correctAnswers.length === 0) correctAnswers = caRaw;
    } else {
      if (correctAnswer === undefined) correctAnswer = caRaw;
    }
  }
  const type = String(row?.type || 'single_choice').trim();
  const diffRaw = String(row?.difficulty || meta.difficulty || 'medium').toLowerCase();
  const difficulty = ['easy', 'medium', 'hard'].includes(diffRaw) ? diffRaw : 'medium';
  return {
    id: String(row?.id || ''),
    title: String(row?.title || ''),
    description: String(row?.description || ''),
    category: String(row?.category || 'general').trim(),
    tags: Array.isArray(tagsRaw) ? tagsRaw.map((t) => String(t).trim()).filter(Boolean) : [],
    type,
    difficulty,
    required: row?.required !== undefined ? Boolean(row.required) : true,
    options: Array.isArray(optsRaw) ? optsRaw : [],
    matrixRows: safeJsonParse(row?.matrix_rows ?? row?.matrixRows, []),
    matrixCols: safeJsonParse(row?.matrix_cols ?? row?.matrixCols, []),
    ratingMax: Number(row?.rating_max ?? row?.ratingMax ?? 5) || 5,
    maxScore: row?.max_score ?? row?.maxScore ?? null,
    minScore: row?.min_score ?? row?.minScore ?? null,
    points: row?.points !== null && row?.points !== undefined ? Number(row.points) : 5,
    wrongPoints: Number(meta.wrongPoints ?? row?.wrongPoints ?? 0) || 0,
    scoreMode: String(meta.scoreMode || row?.scoreMode || 'exact'),
    manualGrading: meta.manualGrading !== undefined ? Boolean(meta.manualGrading) : (row?.manualGrading !== undefined ? Boolean(row.manualGrading) : type === 'text_long'),
    caseSensitive: Boolean(meta.caseSensitive ?? row?.caseSensitive),
    numericTolerance: meta.numericTolerance ?? row?.numericTolerance ?? null,
    keywords: Array.isArray(meta.keywords) ? meta.keywords : (Array.isArray(row?.keywords) ? row.keywords : []),
    correctOptionId,
    correctOptionIds,
    correctAnswer: correctAnswer !== undefined ? correctAnswer : '',
    correctAnswers,
    explanation: String(row?.explanation || meta.explanation || ''),
    usageCount: Number(row?.usage_count ?? row?.usageCount ?? 0) || 0,
    createdBy: String(row?.created_by ?? row?.createdBy ?? 'ระบบกลาง'),
    createdAt: String(row?.created_at ?? row?.createdAt ?? ''),
    updatedAt: String(row?.updated_at ?? row?.updatedAt ?? ''),
  };
}

function normalizeSurveyResponse(row) {
  const answers = safeJsonParse(row?.answers, {});
  const examResult = safeJsonParse(row?.exam_result ?? row?.examResult, null) || {};
  const maxScore = row?.maxScore ?? examResult?.maxScore ?? null;
  const totalScore = row?.total_score ?? row?.score ?? examResult?.totalScore ?? null;
  const percentage = row?.percentage ?? examResult?.percentage ?? (totalScore !== null && maxScore ? Math.round((Number(totalScore) / Number(maxScore)) * 100) : null);
  const isPassed = row?.isPassed !== undefined ? row.isPassed : (examResult?.isPassed !== undefined ? examResult.isPassed : null);
  return {
    id: String(row?.id || ''),
    surveyId: String(row?.survey_id || row?.surveyId || ''),
    surveyTitle: String(row?.survey_title || row?.surveyTitle || ''),
    respondentName: String(row?.respondent_name || row?.respondentName || 'ผู้ตอบไม่ระบุชื่อ'),
    respondentDepartment: String(row?.respondent_department || row?.respondentDepartment || ''),
    respondentPosition: String(row?.respondent_position || row?.respondentPosition || ''),
    respondentPhone: String(row?.respondent_phone || row?.respondentPhone || ''),
    respondentEmail: String(row?.respondent_email || row?.respondentEmail || ''),
    timeSpentSeconds: Number(row?.time_spent_seconds ?? row?.timeSpentSeconds ?? 0) || 0,
    totalScore: totalScore !== undefined && totalScore !== null ? Number(totalScore) : null,
    maxScore: maxScore !== undefined && maxScore !== null ? Number(maxScore) : null,
    percentage: percentage !== undefined && percentage !== null ? Number(percentage) : null,
    isPassed,
    reviewStatus: String(row?.review_status || row?.reviewStatus || examResult?.reviewStatus || 'auto_graded'),
    reviewerNote: String(row?.reviewer_note || row?.reviewerNote || ''),
    reviewedBy: String(row?.reviewed_by || row?.reviewedBy || ''),
    reviewedAt: String(row?.reviewed_at || row?.reviewedAt || ''),
    screenSwitchCount: Number(row?.screen_switch_count ?? row?.screenSwitchCount ?? 0) || 0,
    isDisqualified: Boolean(row?.is_disqualified ?? row?.isDisqualified),
    disqualificationReason: String(row?.disqualification_reason || row?.disqualificationReason || ''),
    questionResults: row?.questionResults || examResult?.questionResults || null,
    manualScores: row?.manualScores || examResult?.manualScores || null,
    deliveredQuestions: Array.isArray(row?.deliveredQuestions) ? row.deliveredQuestions : (Array.isArray(examResult?.deliveredQuestions) ? examResult.deliveredQuestions : null),
    examAttemptMode: String(row?.examAttemptMode || examResult?.examAttemptMode || 'exam'),
    answers,
    submittedAt: String(row?.submitted_at || row?.submittedAt || ''),
  };
}

const DEFAULT_SURVEYS_DDL = [
  `CREATE TABLE IF NOT EXISTS \`surveys\` (
    \`id\` VARCHAR(100) PRIMARY KEY,
    \`title\` VARCHAR(255) NOT NULL,
    \`description\` TEXT DEFAULT NULL,
    \`category\` VARCHAR(100) DEFAULT 'satisfaction',
    \`category_label\` VARCHAR(100) DEFAULT 'ความพึงพอใจ',
    \`department\` VARCHAR(255) DEFAULT '',
    \`creator_id\` VARCHAR(100) DEFAULT 'admin',
    \`creator_name\` VARCHAR(255) DEFAULT 'ผู้ดูแลระบบ',
    \`status\` VARCHAR(50) DEFAULT 'published',
    \`settings\` LONGTEXT,
    \`questions\` LONGTEXT,
    \`view_count\` INT DEFAULT 0,
    \`response_count\` INT DEFAULT 0,
    \`created_at\` VARCHAR(50),
    \`updated_at\` VARCHAR(50)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
  `CREATE TABLE IF NOT EXISTS \`survey_responses\` (
    \`id\` VARCHAR(100) PRIMARY KEY,
    \`survey_id\` VARCHAR(100) NOT NULL,
    \`survey_title\` VARCHAR(255) DEFAULT NULL,
    \`respondent_name\` VARCHAR(255) DEFAULT NULL,
    \`respondent_department\` VARCHAR(255) DEFAULT NULL,
    \`respondent_position\` VARCHAR(255) DEFAULT NULL,
    \`respondent_phone\` VARCHAR(50) DEFAULT NULL,
    \`respondent_email\` VARCHAR(255) DEFAULT NULL,
    \`respondent_ip\` VARCHAR(100) DEFAULT NULL,
    \`device_info\` VARCHAR(255) DEFAULT NULL,
    \`time_spent_seconds\` INT DEFAULT 0,
    \`total_score\` DECIMAL(10,2) DEFAULT NULL,
    \`answers\` LONGTEXT,
    \`exam_result\` LONGTEXT,
    \`review_status\` VARCHAR(32) DEFAULT 'pending',
    \`reviewer_note\` TEXT DEFAULT NULL,
    \`reviewed_by\` VARCHAR(255) DEFAULT NULL,
    \`reviewed_at\` VARCHAR(50) DEFAULT NULL,
    \`screen_switch_count\` INT DEFAULT 0,
    \`is_disqualified\` TINYINT(1) DEFAULT 0,
    \`disqualification_reason\` TEXT DEFAULT NULL,
    \`submitted_at\` VARCHAR(50)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
  `CREATE TABLE IF NOT EXISTS \`survey_question_bank\` (
    \`id\` VARCHAR(100) PRIMARY KEY,
    \`title\` TEXT NOT NULL,
    \`description\` TEXT DEFAULT NULL,
    \`category\` VARCHAR(100) DEFAULT 'general',
    \`tags\` LONGTEXT,
    \`type\` VARCHAR(64) NOT NULL DEFAULT 'single_choice',
    \`difficulty\` VARCHAR(32) DEFAULT 'medium',
    \`required\` TINYINT(1) DEFAULT 1,
    \`options\` LONGTEXT,
    \`matrix_rows\` LONGTEXT,
    \`matrix_cols\` LONGTEXT,
    \`rating_max\` INT DEFAULT 5,
    \`max_score\` INT DEFAULT NULL,
    \`min_score\` INT DEFAULT NULL,
    \`correct_answer\` LONGTEXT,
    \`points\` DECIMAL(10,2) DEFAULT NULL,
    \`explanation\` TEXT DEFAULT NULL,
    \`meta\` LONGTEXT,
    \`usage_count\` INT DEFAULT 0,
    \`created_by\` VARCHAR(255) DEFAULT 'ระบบกลาง',
    \`created_at\` VARCHAR(50),
    \`updated_at\` VARCHAR(50)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
  `CREATE TABLE IF NOT EXISTS \`survey_settings\` (
    \`k\` VARCHAR(64) PRIMARY KEY,
    \`v\` TEXT NULL,
    \`updatedAt\` VARCHAR(40) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
];

export function createSurveysDb(ctx) {
  const appRoot = ctx.appRoot || process.cwd();
  const moduleDir = ctx.moduleDir || path.join(appRoot, 'modules', 'surveys');
  const DB_STORE_PATH = path.resolve(appRoot, 'uploads', 'db_store.json');
  const MODULE_SCHEMA_SQL_PATH = path.resolve(moduleDir, 'database', 'schema.sql');

  function readLocalDbStore() {
    try {
      if (fs.existsSync(DB_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(DB_STORE_PATH, 'utf8'));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    try {
      const bakPath = `${DB_STORE_PATH}.bak`;
      if (fs.existsSync(bakPath)) {
        const parsed = JSON.parse(fs.readFileSync(bakPath, 'utf8'));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  }

  function writeLocalDbStore(data) {
    const uploadsDir = path.dirname(DB_STORE_PATH);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const tmpPath = `${DB_STORE_PATH}.tmp.${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
    fs.renameSync(tmpPath, DB_STORE_PATH);
    try {
      fs.copyFileSync(DB_STORE_PATH, `${DB_STORE_PATH}.bak`);
    } catch {}
  }

  function getSurveysDbStatus() {
    const mysql = ctx.store.getMysqlStatus();
    return {
      online: Boolean(mysql.connected),
      mode: mysql.connected ? 'unified_mysql' : 'local_json',
    };
  }

  const SURVEYS_COLUMN_MIGRATIONS = [
    { table: 'surveys', column: 'category_label', sql: "ALTER TABLE `surveys` ADD COLUMN `category_label` VARCHAR(100) DEFAULT 'ความพึงพอใจ'" },
    { table: 'surveys', column: 'department', sql: "ALTER TABLE `surveys` ADD COLUMN `department` VARCHAR(255) DEFAULT ''" },
    { table: 'surveys', column: 'creator_id', sql: "ALTER TABLE `surveys` ADD COLUMN `creator_id` VARCHAR(100) DEFAULT 'admin'" },
    { table: 'surveys', column: 'creator_name', sql: "ALTER TABLE `surveys` ADD COLUMN `creator_name` VARCHAR(255) DEFAULT 'ผู้ดูแลระบบ'" },
    { table: 'surveys', column: 'status', sql: "ALTER TABLE `surveys` ADD COLUMN `status` VARCHAR(50) DEFAULT 'published'" },
    { table: 'surveys', column: 'settings', sql: 'ALTER TABLE `surveys` ADD COLUMN `settings` LONGTEXT' },
    { table: 'surveys', column: 'questions', sql: 'ALTER TABLE `surveys` ADD COLUMN `questions` LONGTEXT' },
    { table: 'surveys', column: 'view_count', sql: 'ALTER TABLE `surveys` ADD COLUMN `view_count` INT DEFAULT 0' },
    { table: 'surveys', column: 'response_count', sql: 'ALTER TABLE `surveys` ADD COLUMN `response_count` INT DEFAULT 0' },
    { table: 'survey_responses', column: 'survey_title', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `survey_title` VARCHAR(255) DEFAULT NULL' },
    { table: 'survey_responses', column: 'respondent_department', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `respondent_department` VARCHAR(255) DEFAULT NULL' },
    { table: 'survey_responses', column: 'respondent_position', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `respondent_position` VARCHAR(255) DEFAULT NULL' },
    { table: 'survey_responses', column: 'respondent_phone', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `respondent_phone` VARCHAR(50) DEFAULT NULL' },
    { table: 'survey_responses', column: 'respondent_email', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `respondent_email` VARCHAR(255) DEFAULT NULL' },
    { table: 'survey_responses', column: 'respondent_ip', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `respondent_ip` VARCHAR(100) DEFAULT NULL' },
    { table: 'survey_responses', column: 'device_info', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `device_info` VARCHAR(255) DEFAULT NULL' },
    { table: 'survey_responses', column: 'time_spent_seconds', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `time_spent_seconds` INT DEFAULT 0' },
    { table: 'survey_responses', column: 'total_score', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `total_score` DECIMAL(10,2) DEFAULT NULL' },
    { table: 'survey_responses', column: 'review_status', sql: "ALTER TABLE `survey_responses` ADD COLUMN `review_status` VARCHAR(32) DEFAULT 'pending'" },
    { table: 'survey_responses', column: 'reviewer_note', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `reviewer_note` TEXT DEFAULT NULL' },
    { table: 'survey_responses', column: 'reviewed_by', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `reviewed_by` VARCHAR(255) DEFAULT NULL' },
    { table: 'survey_responses', column: 'reviewed_at', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `reviewed_at` VARCHAR(50) DEFAULT NULL' },
    { table: 'survey_responses', column: 'screen_switch_count', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `screen_switch_count` INT DEFAULT 0' },
    { table: 'survey_responses', column: 'is_disqualified', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `is_disqualified` TINYINT(1) DEFAULT 0' },
    { table: 'survey_responses', column: 'disqualification_reason', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `disqualification_reason` TEXT DEFAULT NULL' },
    { table: 'survey_responses', column: 'exam_result', sql: 'ALTER TABLE `survey_responses` ADD COLUMN `exam_result` LONGTEXT' },
    { table: 'survey_question_bank', column: 'difficulty', sql: "ALTER TABLE `survey_question_bank` ADD COLUMN `difficulty` VARCHAR(32) DEFAULT 'medium'" },
    { table: 'survey_question_bank', column: 'meta', sql: 'ALTER TABLE `survey_question_bank` ADD COLUMN `meta` LONGTEXT' },
  ];

  const SURVEYS_INDEX_MIGRATIONS = [
    { table: 'surveys', index: 'idx_category', sql: 'CREATE INDEX `idx_category` ON `surveys` (`category`)' },
    { table: 'surveys', index: 'idx_status', sql: 'CREATE INDEX `idx_status` ON `surveys` (`status`)' },
    { table: 'survey_responses', index: 'idx_survey_id', sql: 'CREATE INDEX `idx_survey_id` ON `survey_responses` (`survey_id`)' },
    { table: 'survey_responses', index: 'idx_submitted_at', sql: 'CREATE INDEX `idx_submitted_at` ON `survey_responses` (`submitted_at`)' },
    { table: 'survey_responses', index: 'idx_review_status', sql: 'CREATE INDEX `idx_review_status` ON `survey_responses` (`review_status`)' },
  ];

  async function ensureSurveysSchemaAfterInstall() {
    if (!ctx.db.isMysqlConfigured()) return;
    let statements = DEFAULT_SURVEYS_DDL;
    if (fs.existsSync(MODULE_SCHEMA_SQL_PATH)) {
      const rawSql = fs.readFileSync(MODULE_SCHEMA_SQL_PATH, 'utf8');
      const extracted = [];
      for (const tbl of SURVEYS_ONLY_MYSQL_TABLES) {
        const re = new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?\\\`?${tbl}\\\`?[\\s\\S]*?;`, 'i');
        const m = rawSql.match(re);
        if (m && m[0]) extracted.push(m[0]);
      }
      if (extracted.length > 0) statements = extracted;
    }

    let conn = null;
    try {
      conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
      for (const stmt of statements) {
        await conn.query(stmt);
      }
      const colCache = new Map();
      const getCols = async (tbl) => {
        if (colCache.has(tbl)) return colCache.get(tbl);
        const [rows] = await conn.query(
          'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
          [tbl]
        );
        const set = new Set((Array.isArray(rows) ? rows : []).map((r) => String(r.COLUMN_NAME || r.column_name || '').toLowerCase()));
        colCache.set(tbl, set);
        return set;
      };
      for (const mig of SURVEYS_COLUMN_MIGRATIONS) {
        const cols = await getCols(mig.table);
        if (cols.size > 0 && !cols.has(mig.column.toLowerCase())) {
          try {
            await conn.query(mig.sql);
            cols.add(mig.column.toLowerCase());
          } catch {}
        }
      }
      const idxCache = new Map();
      const getIdx = async (tbl) => {
        if (idxCache.has(tbl)) return idxCache.get(tbl);
        const [rows] = await conn.query(
          'SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
          [tbl]
        );
        const set = new Set((Array.isArray(rows) ? rows : []).map((r) => String(r.INDEX_NAME || r.index_name || '').toLowerCase()));
        idxCache.set(tbl, set);
        return set;
      };
      for (const idx of SURVEYS_INDEX_MIGRATIONS) {
        const idxSet = await getIdx(idx.table);
        if (!idxSet.has(idx.index.toLowerCase())) {
          try {
            await conn.query(idx.sql);
            idxSet.add(idx.index.toLowerCase());
          } catch {}
        }
      }
    } catch (err) {
      console.warn('[SurveysDb] Ensure MySQL tables warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  async function getSurveysCoreSummary() {
    const status = getSurveysDbStatus();
    const empty = {
      totalSurveys: 0,
      publishedSurveys: 0,
      draftSurveys: 0,
      totalResponses: 0,
      totalViews: 0,
      completionRate: 0,
      rsvpCount: 0,
      satisfactionCount: 0,
      mode: status.mode,
    };
    if (typeof ctx.isModuleInstalled === 'function' && !ctx.isModuleInstalled('surveys')) {
      return empty;
    }

    if (status.online && ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query(`
          SELECT status, category, view_count,
            (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id) AS resp_cnt
          FROM surveys s
        `);
        if (!Array.isArray(rows) || rows.length === 0) return empty;
        let publishedSurveys = 0;
        let draftSurveys = 0;
        let totalResponses = 0;
        let totalViews = 0;
        let rsvpCount = 0;
        let satisfactionCount = 0;
        for (const row of rows) {
          const st = String(row.status || 'published').toLowerCase();
          if (st === 'published') publishedSurveys++;
          else draftSurveys++;
          totalViews += Number(row.view_count) || 0;
          totalResponses += Number(row.resp_cnt) || 0;
          const cat = String(row.category || '').toLowerCase();
          if (cat === 'rsvp_acknowledgment') rsvpCount++;
          if (cat === 'satisfaction') satisfactionCount++;
        }
        return {
          totalSurveys: rows.length,
          publishedSurveys,
          draftSurveys,
          totalResponses,
          totalViews,
          completionRate: totalViews > 0 ? Math.min(100, Math.round((totalResponses / totalViews) * 100)) : 0,
          rsvpCount,
          satisfactionCount,
          mode: 'unified_mysql',
        };
      } catch {
        // fall through to local JSON
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const db = readLocalDbStore();
    const surveysArr = Array.isArray(db.surveys) ? db.surveys : [];
    const responsesArr = Array.isArray(db.survey_responses) ? db.survey_responses : [];
    if (surveysArr.length === 0) return empty;
    let publishedSurveys = 0;
    let draftSurveys = 0;
    let totalViews = 0;
    let rsvpCount = 0;
    let satisfactionCount = 0;
    for (const row of surveysArr) {
      const st = String(row?.status || 'published').toLowerCase();
      if (st === 'published') publishedSurveys++;
      else draftSurveys++;
      totalViews += Number(row?.view_count ?? row?.viewCount ?? 0) || 0;
      const cat = String(row?.category || '').toLowerCase();
      if (cat === 'rsvp_acknowledgment') rsvpCount++;
      if (cat === 'satisfaction') satisfactionCount++;
    }
    const totalResponses = responsesArr.length;
    return {
      totalSurveys: surveysArr.length,
      publishedSurveys,
      draftSurveys,
      totalResponses,
      totalViews,
      completionRate: totalViews > 0 ? Math.min(100, Math.round((totalResponses / totalViews) * 100)) : 0,
      rsvpCount,
      satisfactionCount,
      mode: 'local_json',
    };
  }

  async function exportSurveysDatabaseSnapshot() {
    const data = {};
    const stats = {};
    const localDb = readLocalDbStore();

    if (ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        for (const table of SURVEYS_ONLY_MYSQL_TABLES) {
          try {
            const [rows] = await conn.query(`SELECT * FROM \`${table}\``);
            const arr = Array.isArray(rows) ? rows : [];
            data[table] = arr;
            stats[table] = arr.length;
          } catch {
            data[table] = [];
            stats[table] = 0;
          }
        }
        for (const col of SURVEYS_ONLY_COLLECTIONS) {
          if (!(col in data) || (data[col].length === 0 && Array.isArray(localDb[col]) && localDb[col].length > 0)) {
            const arr = Array.isArray(localDb[col]) ? JSON.parse(JSON.stringify(localDb[col])) : [];
            data[col] = arr;
            stats[col] = arr.length;
          }
        }
        const curSettingsMysql = await getSettings(true);
        const settingRowsMysql = settingsObjectToRows(curSettingsMysql);
        if (!Array.isArray(data.survey_settings) || data.survey_settings.length === 0) {
          data.survey_settings = settingRowsMysql;
          stats.survey_settings = settingRowsMysql.length;
        }
        return { data, stats };
      } catch {
        // fall through to JSON
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    for (const col of SURVEYS_ONLY_COLLECTIONS) {
      const arr = Array.isArray(localDb[col]) ? JSON.parse(JSON.stringify(localDb[col])) : [];
      data[col] = arr;
      stats[col] = arr.length;
    }
    const curSettingsLocal = sanitizeSurveySettings(localDb.survey_settings);
    const settingRowsLocal = settingsObjectToRows(curSettingsLocal);
    data.survey_settings = settingRowsLocal;
    stats.survey_settings = settingRowsLocal.length;
    return { data, stats };
  }

  let _settingsCache = null;

  function settingsObjectToRows(s) {
    const clean = sanitizeSurveySettings(s);
    const updatedAt = clean.updatedAt || '';
    return [
      { k: 'subdomainEnabled', v: clean.subdomainEnabled ? 'true' : 'false', updatedAt },
      { k: 'publicBaseUrl', v: clean.publicBaseUrl || '', updatedAt },
      { k: 'subdomainHost', v: clean.subdomainHost || '', updatedAt },
      { k: 'subdomainRootBehavior', v: clean.subdomainRootBehavior || 'portal', updatedAt },
      { k: 'mainFallbackUrl', v: clean.mainFallbackUrl || '', updatedAt },
      { k: 'certificateConfigJson', v: JSON.stringify(clean.certificateConfig || DEFAULT_CERTIFICATE_CONFIG), updatedAt },
      { k: 'reportConfigJson', v: JSON.stringify(clean.reportConfig || DEFAULT_REPORT_CONFIG), updatedAt },
    ];
  }

  function settingsRowsToObject(rows) {
    const m = {};
    for (const row of (Array.isArray(rows) ? rows : [])) {
      if (row && row.k) m[String(row.k)] = row.v;
    }
    return sanitizeSurveySettings({
      subdomainEnabled: m.subdomainEnabled === 'true' || m.subdomainEnabled === '1',
      publicBaseUrl: m.publicBaseUrl !== undefined ? m.publicBaseUrl : SURVEYS_DEFAULT_SETTINGS.publicBaseUrl,
      subdomainRootBehavior: m.subdomainRootBehavior || 'portal',
      mainFallbackUrl: m.mainFallbackUrl || '',
      certificateConfigJson: m.certificateConfigJson || '',
      reportConfigJson: m.reportConfigJson || '',
      updatedAt: m.updatedAt || '',
    });
  }

  async function getSettings(forceFresh = false) {
    if (_settingsCache && !forceFresh) return _settingsCache;
    const status = getSurveysDbStatus();
    if (status.online && ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT `k`, `v`, `updatedAt` FROM `survey_settings`');
        if (Array.isArray(rows) && rows.length > 0) {
          _settingsCache = settingsRowsToObject(rows);
          return _settingsCache;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/doesn't exist|no such table/i.test(msg)) {
          await ensureSurveysSchemaAfterInstall().catch(() => {});
        } else {
          console.warn('[SurveysDb] getSettings MySQL fallback:', msg);
        }
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (Array.isArray(localDb.survey_settings)) {
      _settingsCache = settingsRowsToObject(localDb.survey_settings);
    } else if (localDb.survey_settings && typeof localDb.survey_settings === 'object') {
      _settingsCache = sanitizeSurveySettings(localDb.survey_settings);
    } else {
      _settingsCache = sanitizeSurveySettings(SURVEYS_DEFAULT_SETTINGS);
    }
    return _settingsCache;
  }

  async function saveSettings(input = {}) {
    const cur = await getSettings(true);
    const nextRawUrl = input.publicBaseUrl !== undefined ? String(input.publicBaseUrl || '').trim() : cur.publicBaseUrl;
    const checkedUrl = validateSubdomainBaseUrl(nextRawUrl);
    if (!checkedUrl.ok) {
      throw new Error(checkedUrl.error || 'URL ของ Subdomain ไม่ถูกต้อง');
    }
    const enabledReq = input.subdomainEnabled !== undefined ? Boolean(input.subdomainEnabled) : cur.subdomainEnabled;
    if (enabledReq && !checkedUrl.publicBaseUrl) {
      throw new Error('กรุณาระบุ Subdomain URL ก่อนเปิดใช้งาน (เช่น https://forms.dpmpry.online)');
    }
    let mainFallbackUrl = cur.mainFallbackUrl;
    if (input.mainFallbackUrl !== undefined) {
      const checkedFb = validateSafeTargetUrl(input.mainFallbackUrl);
      if (checkedFb === null) {
        throw new Error('URL หน้าหลักปลายทางไม่ถูกต้อง (รองรับเฉพาะ https://, http:// หรือ /path)');
      }
      mainFallbackUrl = checkedFb;
    }

    const nextCertificateConfig = input.certificateConfig !== undefined
      ? sanitizeCertificateConfig(input.certificateConfig)
      : sanitizeCertificateConfig(cur.certificateConfig);

    const nextReportConfig = input.reportConfig !== undefined
      ? sanitizeReportConfig(input.reportConfig)
      : sanitizeReportConfig(cur.reportConfig);

    const updatedAt = new Date().toISOString();
    const nextSettings = sanitizeSurveySettings({
      subdomainEnabled: enabledReq,
      publicBaseUrl: checkedUrl.publicBaseUrl,
      subdomainRootBehavior: input.subdomainRootBehavior !== undefined ? input.subdomainRootBehavior : cur.subdomainRootBehavior,
      mainFallbackUrl,
      certificateConfig: nextCertificateConfig,
      reportConfig: nextReportConfig,
      updatedAt,
    });

    const localDb = readLocalDbStore();
    localDb.survey_settings = nextSettings;
    writeLocalDbStore(localDb);
    _settingsCache = nextSettings;

    const status = getSurveysDbStatus();
    if (status.online && ctx.db.isMysqlConfigured()) {
      await ensureSurveysSchemaAfterInstall();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const entries = [
          ['subdomainEnabled', nextSettings.subdomainEnabled ? 'true' : 'false'],
          ['publicBaseUrl', nextSettings.publicBaseUrl],
          ['subdomainHost', nextSettings.subdomainHost],
          ['subdomainRootBehavior', nextSettings.subdomainRootBehavior],
          ['mainFallbackUrl', nextSettings.mainFallbackUrl],
          ['certificateConfigJson', JSON.stringify(nextSettings.certificateConfig)],
          ['reportConfigJson', JSON.stringify(nextSettings.reportConfig)],
          ['updatedAt', nextSettings.updatedAt],
        ];
        for (const [k, v] of entries) {
          await conn.query(
            'INSERT INTO `survey_settings` (`k`, `v`, `updatedAt`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `v` = VALUES(`v`), `updatedAt` = VALUES(`updatedAt`)',
            [k, String(v ?? ''), updatedAt]
          );
        }
      } catch (err) {
        console.warn('[SurveysDb] saveSettings MySQL warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    return nextSettings;
  }

  async function purgeSurveysDatabase() {
    if (fs.existsSync(DB_STORE_PATH)) {
      const localDb = readLocalDbStore();
      for (const col of SURVEYS_ONLY_COLLECTIONS) {
        delete localDb[col];
      }
      delete localDb.survey_settings;
      writeLocalDbStore(localDb);
    }
    _settingsCache = null;

    if (ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
        for (const table of SURVEYS_ONLY_MYSQL_TABLES) {
          try {
            await conn.query(`DROP TABLE IF EXISTS \`${table}\``);
          } catch {}
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[SurveysDb] MySQL purge warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
  }

  async function restoreSurveysDatabase(snapshot, opts = {}) {
    if (!snapshot || typeof snapshot !== 'object') {
      throw new Error('ข้อมูลฐานข้อมูลของโมดูลแบบฟอร์มไม่ถูกต้อง');
    }
    const localDb = readLocalDbStore();
    const stats = {};
    for (const col of SURVEYS_ONLY_COLLECTIONS) {
      const rawArr = snapshot[col];
      if (Array.isArray(rawArr)) {
        localDb[col] = JSON.parse(JSON.stringify(rawArr));
        stats[col] = localDb[col].length;
      } else if (!Array.isArray(localDb[col])) {
        localDb[col] = [];
        stats[col] = 0;
      } else {
        stats[col] = localDb[col].length;
      }
    }
    let restoredSettings = sanitizeSurveySettings(SURVEYS_DEFAULT_SETTINGS);
    if (Array.isArray(snapshot.survey_settings) && snapshot.survey_settings.length > 0) {
      restoredSettings = settingsRowsToObject(snapshot.survey_settings);
    } else if (snapshot.survey_settings && typeof snapshot.survey_settings === 'object') {
      restoredSettings = sanitizeSurveySettings(snapshot.survey_settings);
    } else if (localDb.survey_settings) {
      restoredSettings = Array.isArray(localDb.survey_settings)
        ? settingsRowsToObject(localDb.survey_settings)
        : sanitizeSurveySettings(localDb.survey_settings);
    }
    localDb.survey_settings = restoredSettings;
    _settingsCache = restoredSettings;
    stats.survey_settings = settingsObjectToRows(restoredSettings).length;
    writeLocalDbStore(localDb);
    if (opts?.setupMysql !== false && ctx.db.isMysqlConfigured()) {
      await ensureSurveysSchemaAfterInstall();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        for (const s of (Array.isArray(localDb.surveys) ? localDb.surveys : [])) {
          if (!s?.id) continue;
          const settingsObj = s.settings && typeof s.settings === 'object' ? s.settings : {};
          const statusVal = String(s.status || settingsObj.status || 'published');
          await conn.query(
            `INSERT IGNORE INTO surveys (id, title, description, category, category_label, department, creator_id, creator_name, status, settings, questions, view_count, response_count, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(s.id), String(s.title || ''), s.description ?? null, String(s.category || 'satisfaction'),
              String(s.category_label || s.categoryLabel || 'ความพึงพอใจ'), String(s.department || ''),
              String(s.creator_id || s.creatorId || 'admin'), String(s.creator_name || s.creatorName || 'ผู้ดูแลระบบ'),
              statusVal, typeof s.settings === 'string' ? s.settings : JSON.stringify(s.settings || {}),
              typeof s.questions === 'string' ? s.questions : JSON.stringify(s.questions || []),
              Number(s.view_count ?? s.viewCount ?? 0) || 0, Number(s.response_count ?? s.responseCount ?? 0) || 0,
              s.created_at || s.createdAt || null, s.updated_at || s.updatedAt || null,
            ]
          ).catch(() => {});
        }
        for (const r of (Array.isArray(localDb.survey_responses) ? localDb.survey_responses : [])) {
          if (!r?.id || !(r?.survey_id || r?.surveyId)) continue;
          const examResPayload = r.exam_result || r.examResult || {
            maxScore: r.maxScore ?? null,
            percentage: r.percentage ?? null,
            isPassed: r.isPassed ?? null,
            questionResults: r.questionResults ?? null,
            manualScores: r.manualScores ?? null,
            deliveredQuestions: r.deliveredQuestions ?? null,
            examAttemptMode: r.examAttemptMode ?? 'exam',
          };
          await conn.query(
            `INSERT IGNORE INTO survey_responses (id, survey_id, survey_title, respondent_name, respondent_department, respondent_position, respondent_phone, respondent_email, respondent_ip, device_info, time_spent_seconds, total_score, answers, exam_result, review_status, reviewer_note, reviewed_by, reviewed_at, screen_switch_count, is_disqualified, disqualification_reason, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(r.id), String(r.survey_id || r.surveyId), r.survey_title ?? r.surveyTitle ?? null,
              r.respondent_name ?? r.respondentName ?? null, r.respondent_department ?? r.respondentDepartment ?? null,
              r.respondent_position ?? r.respondentPosition ?? null, r.respondent_phone ?? r.respondentPhone ?? null,
              r.respondent_email ?? r.respondentEmail ?? null, r.respondent_ip ?? r.respondentIp ?? null,
              r.device_info ?? r.deviceInfo ?? null, Number(r.time_spent_seconds ?? r.timeSpentSeconds ?? 0) || 0,
              r.total_score ?? r.score ?? null, typeof r.answers === 'string' ? r.answers : JSON.stringify(r.answers || {}),
              typeof examResPayload === 'string' ? examResPayload : JSON.stringify(examResPayload || {}),
              String(r.review_status ?? r.reviewStatus ?? 'auto_graded'), r.reviewer_note ?? r.reviewerNote ?? null,
              r.reviewed_by ?? r.reviewedBy ?? null, r.reviewed_at ?? r.reviewedAt ?? null,
              Number(r.screen_switch_count ?? r.screenSwitchCount ?? 0) || 0,
              r.is_disqualified || r.isDisqualified ? 1 : 0,
              r.disqualification_reason ?? r.disqualificationReason ?? null,
              r.submitted_at ?? r.submittedAt ?? null,
            ]
          ).catch(() => {});
        }
        for (const q of (Array.isArray(localDb.survey_question_bank) ? localDb.survey_question_bank : [])) {
          if (!q?.id || !q?.title) continue;
          const normQ = normalizeQuestionBankItem(q);
          const metaObj = {
            correctOptionId: normQ.correctOptionId,
            correctOptionIds: normQ.correctOptionIds,
            correctAnswer: normQ.correctAnswer,
            correctAnswers: normQ.correctAnswers,
            wrongPoints: normQ.wrongPoints,
            scoreMode: normQ.scoreMode,
            manualGrading: normQ.manualGrading,
            caseSensitive: normQ.caseSensitive,
            numericTolerance: normQ.numericTolerance,
            keywords: normQ.keywords,
            difficulty: normQ.difficulty,
          };
          await conn.query(
            `INSERT IGNORE INTO survey_question_bank (id, title, description, category, tags, type, difficulty, required, options, matrix_rows, matrix_cols, rating_max, max_score, min_score, correct_answer, points, explanation, meta, usage_count, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              normQ.id, normQ.title, normQ.description || null, normQ.category,
              JSON.stringify(normQ.tags), normQ.type, normQ.difficulty, normQ.required ? 1 : 0,
              JSON.stringify(normQ.options), JSON.stringify(normQ.matrixRows), JSON.stringify(normQ.matrixCols),
              normQ.ratingMax, normQ.maxScore, normQ.minScore,
              JSON.stringify(normQ.correctAnswer ?? normQ.correctOptionId ?? null),
              normQ.points, normQ.explanation || null, JSON.stringify(metaObj), normQ.usageCount,
              normQ.createdBy, normQ.createdAt || null, normQ.updatedAt || null,
            ]
          ).catch(() => {});
        }
        const sUpdatedAt = restoredSettings.updatedAt || new Date().toISOString();
        const sEntries = [
          ['subdomainEnabled', restoredSettings.subdomainEnabled ? 'true' : 'false'],
          ['publicBaseUrl', restoredSettings.publicBaseUrl],
          ['subdomainHost', restoredSettings.subdomainHost],
          ['subdomainRootBehavior', restoredSettings.subdomainRootBehavior],
          ['mainFallbackUrl', restoredSettings.mainFallbackUrl],
          ['updatedAt', sUpdatedAt],
        ];
        for (const [k, v] of sEntries) {
          await conn.query(
            'INSERT INTO `survey_settings` (`k`, `v`, `updatedAt`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `v` = VALUES(`v`), `updatedAt` = VALUES(`updatedAt`)',
            [k, String(v ?? ''), sUpdatedAt]
          ).catch(() => {});
        }
      } catch (err) {
        console.warn('[SurveysDb] MySQL restore sync warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    return stats;
  }

  async function listSurveysWithStats() {
    const status = getSurveysDbStatus();
    const useMysql = Boolean(status.online && ctx.db.isMysqlConfigured());
    let surveys = [];
    let mode = useMysql ? 'unified_mysql' : 'local_json';

    if (useMysql) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query(`
          SELECT s.*,
            (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id) AS live_resp_cnt
          FROM surveys s
          ORDER BY s.updated_at DESC, s.created_at DESC
        `);
        if (Array.isArray(rows)) {
          surveys = rows.map((r) => normalizeSurvey(r, Number(r?.live_resp_cnt ?? r?.response_count ?? 0) || 0));
        }
      } catch {
        mode = 'local_json';
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    if (mode === 'local_json') {
      const db = readLocalDbStore();
      const sArr = Array.isArray(db.surveys) ? db.surveys : [];
      const rArr = Array.isArray(db.survey_responses) ? db.survey_responses : [];
      const respCounts = new Map();
      for (const r of rArr) {
        const sid = String(r?.survey_id || r?.surveyId || '');
        if (sid) respCounts.set(sid, (respCounts.get(sid) || 0) + 1);
      }
      surveys = sArr
        .map((s) => normalizeSurvey(s, respCounts.get(String(s?.id || '')) ?? (Number(s?.responseCount ?? s?.response_count ?? 0) || 0)))
        .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
    }

    const publishedSurveys = surveys.filter((s) => s.status === 'published').length;
    const draftSurveys = surveys.filter((s) => s.status === 'draft').length;
    const closedSurveys = surveys.filter((s) => s.status === 'closed').length;
    const totalResponses = surveys.reduce((acc, s) => acc + s.responseCount, 0);
    const totalViews = surveys.reduce((acc, s) => acc + s.viewCount, 0);
    const rsvpCount = surveys.filter((s) => s.category === 'rsvp_acknowledgment').length;
    const satisfactionCount = surveys.filter((s) => s.category === 'satisfaction').length;
    const readinessCount = surveys.filter((s) => s.category === 'disaster_readiness').length;
    const examCount = surveys.filter((s) => Boolean(s.settings?.isExamMode) || s.category === 'training_quiz').length;
    const surveysWithLogicCount = surveys.filter((s) => (s.logicRulesCount || 0) > 0).length;
    const totalLogicRules = surveys.reduce((acc, s) => acc + (s.logicRulesCount || 0), 0);
    const bankItems = await listQuestionBank().catch(() => []);

    return {
      mode,
      summary: {
        totalSurveys: surveys.length,
        publishedSurveys,
        draftSurveys,
        closedSurveys,
        totalResponses,
        totalViews,
        completionRate: totalViews > 0 ? Math.min(100, Math.round((totalResponses / totalViews) * 100)) : 0,
        rsvpCount,
        satisfactionCount,
        readinessCount,
        examCount,
        questionBankCount: bankItems.length,
        surveysWithLogicCount,
        totalLogicRules,
      },
      surveys,
    };
  }

  async function getSurveyById(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query(
          `SELECT s.*, (SELECT COUNT(*) FROM survey_responses sr WHERE sr.survey_id = s.id) AS live_resp_cnt
           FROM surveys s WHERE s.id = ? LIMIT 1`,
          [cleanId]
        );
        if (Array.isArray(rows) && rows.length > 0) {
          const r = rows[0];
          return normalizeSurvey(r, Number(r?.live_resp_cnt ?? r?.response_count ?? 0) || 0);
        }
      } catch {
        // fall through
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    const sArr = Array.isArray(db.surveys) ? db.surveys : [];
    const found = sArr.find((s) => String(s?.id || '') === cleanId);
    if (!found) return null;
    const rArr = Array.isArray(db.survey_responses) ? db.survey_responses : [];
    const cnt = rArr.filter((r) => String(r?.survey_id || r?.surveyId || '') === cleanId).length;
    return normalizeSurvey(found, cnt);
  }

  async function incrementSurveyView(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return;
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('UPDATE surveys SET view_count = COALESCE(view_count, 0) + 1 WHERE id = ?', [cleanId]);
        return;
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    if (!Array.isArray(db.surveys)) return;
    const target = db.surveys.find((s) => String(s?.id || '') === cleanId);
    if (target) {
      const next = (Number(target.viewCount ?? target.view_count ?? 0) || 0) + 1;
      target.viewCount = next;
      target.view_count = next;
      writeLocalDbStore(db);
    }
  }

  async function createSurvey(input = {}, creator = {}) {
    const nowIso = new Date().toISOString();
    const id = makeShortId('srv');
    const category = String(input.category || 'general').trim();
    const categoryLabel = String(input.categoryLabel || input.category_label || SURVEY_CATEGORY_LABELS[category] || category).trim();
    const statusVal = ['published', 'draft', 'closed'].includes(String(input.status || '').toLowerCase())
      ? String(input.status).toLowerCase()
      : 'published';
    const questions = Array.isArray(input.questions) ? input.questions : [];
    const rawSettings = input.settings && typeof input.settings === 'object' ? input.settings : {};
    const themeConfig = normalizeThemeConfig(rawSettings.themeConfig, rawSettings.themeColor);
    const settings = {
      themeColor: themeConfig.primaryColor || '#2563eb',
      allowAnonymous: true,
      showProgressBar: true,
      showQuestionNumbers: true,
      ...rawSettings,
      themeConfig,
      status: statusVal,
    };
    const record = {
      id,
      title: String(input.title || '').trim(),
      description: String(input.description || '').trim(),
      category,
      category_label: categoryLabel,
      categoryLabel,
      department: String(input.department || '').trim(),
      creator_id: String(creator?.id || 'admin'),
      creatorId: String(creator?.id || 'admin'),
      creator_name: String(creator?.name || 'ผู้ดูแลระบบ'),
      creatorName: String(creator?.name || 'ผู้ดูแลระบบ'),
      status: statusVal,
      settings,
      questions,
      view_count: 0,
      viewCount: 0,
      response_count: 0,
      responseCount: 0,
      created_at: nowIso,
      createdAt: nowIso,
      updated_at: nowIso,
      updatedAt: nowIso,
    };

    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `INSERT INTO surveys (id, title, description, category, category_label, department, creator_id, creator_name, status, settings, questions, view_count, response_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
          [record.id, record.title, record.description, record.category, record.category_label, record.department, record.creator_id, record.creator_name, record.status, JSON.stringify(settings), JSON.stringify(questions), nowIso, nowIso]
        );
        return normalizeSurvey(record, 0);
      } catch (err) {
        console.warn('[SurveysDb] MySQL insert fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const db = readLocalDbStore();
    if (!Array.isArray(db.surveys)) db.surveys = [];
    db.surveys.unshift(record);
    writeLocalDbStore(db);
    return normalizeSurvey(record, 0);
  }

  async function duplicateSurvey(id, overrides = {}, creator = {}) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;
    const source = await getSurveyById(cleanId);
    if (!source) return null;

    const clonedQuestions = JSON.parse(JSON.stringify(Array.isArray(source.questions) ? source.questions : []));
    const clonedSettings = JSON.parse(JSON.stringify(source.settings && typeof source.settings === 'object' ? source.settings : {}));

    const reqTitle = String(overrides.title || '').trim();
    const baseTitle = String(source.title || 'แบบฟอร์ม').trim();
    const nextTitle = reqTitle || `${baseTitle} (สำเนา)`;
    const reqStatus = String(overrides.status || 'draft').trim().toLowerCase();
    const nextStatus = ['published', 'draft', 'closed'].includes(reqStatus) ? reqStatus : 'draft';
    const nextCategory = String(overrides.category || source.category || 'general').trim();
    const nextDept = overrides.department !== undefined
      ? String(overrides.department || '').trim()
      : String(source.department || '').trim();

    clonedSettings.status = nextStatus;
    clonedSettings.duplicatedFromId = source.id;
    clonedSettings.duplicatedFromTitle = baseTitle;
    clonedSettings.duplicatedAt = new Date().toISOString();

    return createSurvey({
      title: nextTitle,
      description: String(overrides.description !== undefined ? overrides.description : (source.description || '')).trim(),
      category: nextCategory,
      categoryLabel: String(overrides.categoryLabel || SURVEY_CATEGORY_LABELS[nextCategory] || source.categoryLabel || nextCategory).trim(),
      department: nextDept,
      status: nextStatus,
      settings: clonedSettings,
      questions: clonedQuestions,
    }, creator);
  }

  async function updateSurvey(id, input = {}) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;
    const existing = await getSurveyById(cleanId);
    if (!existing) return null;
    const nowIso = new Date().toISOString();
    const category = input.category !== undefined ? String(input.category).trim() : existing.category;
    const categoryLabel = input.categoryLabel !== undefined
      ? String(input.categoryLabel).trim()
      : (SURVEY_CATEGORY_LABELS[category] || existing.categoryLabel);
    const statusVal = input.status !== undefined && ['published', 'draft', 'closed'].includes(String(input.status).toLowerCase())
      ? String(input.status).toLowerCase()
      : existing.status;
    const questions = Array.isArray(input.questions) ? input.questions : existing.questions;
    const rawInputSettings = input.settings && typeof input.settings === 'object' ? input.settings : {};
    const mergedRaw = {
      ...existing.settings,
      ...rawInputSettings,
      status: statusVal,
    };
    const themeConfig = normalizeThemeConfig(
      rawInputSettings.themeConfig !== undefined ? rawInputSettings.themeConfig : mergedRaw.themeConfig,
      mergedRaw.themeColor
    );
    const settings = {
      ...mergedRaw,
      themeColor: themeConfig.primaryColor || mergedRaw.themeColor || '#2563eb',
      themeConfig,
    };
    const title = input.title !== undefined ? String(input.title).trim() : existing.title;
    const description = input.description !== undefined ? String(input.description).trim() : existing.description;
    const department = input.department !== undefined ? String(input.department).trim() : existing.department;

    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `UPDATE surveys SET title=?, description=?, category=?, category_label=?, department=?, status=?, settings=?, questions=?, updated_at=? WHERE id=?`,
          [title, description, category, categoryLabel, department, statusVal, JSON.stringify(settings), JSON.stringify(questions), nowIso, cleanId]
        );
        return normalizeSurvey({ ...existing, title, description, category, category_label: categoryLabel, department, status: statusVal, settings, questions, updated_at: nowIso }, existing.responseCount);
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const db = readLocalDbStore();
    if (!Array.isArray(db.surveys)) return null;
    const idx = db.surveys.findIndex((s) => String(s?.id || '') === cleanId);
    if (idx < 0) return null;
    db.surveys[idx] = {
      ...db.surveys[idx],
      title,
      description,
      category,
      category_label: categoryLabel,
      categoryLabel,
      department,
      status: statusVal,
      settings,
      questions,
      updated_at: nowIso,
      updatedAt: nowIso,
    };
    writeLocalDbStore(db);
    return normalizeSurvey(db.surveys[idx], existing.responseCount);
  }

  async function deleteSurvey(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM survey_responses WHERE survey_id = ?', [cleanId]);
        await conn.query('DELETE FROM surveys WHERE id = ?', [cleanId]);
        return true;
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    db.surveys = (Array.isArray(db.surveys) ? db.surveys : []).filter((s) => String(s?.id || '') !== cleanId);
    db.survey_responses = (Array.isArray(db.survey_responses) ? db.survey_responses : []).filter((r) => String(r?.survey_id || r?.surveyId || '') !== cleanId);
    writeLocalDbStore(db);
    return true;
  }

  async function listSurveyResponses(surveyId) {
    const cleanId = String(surveyId || '').trim();
    if (!cleanId) return [];
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM survey_responses WHERE survey_id = ? ORDER BY submitted_at DESC', [cleanId]);
        if (Array.isArray(rows)) {
          return rows.map(normalizeSurveyResponse);
        }
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    const rArr = Array.isArray(db.survey_responses) ? db.survey_responses : [];
    return rArr
      .filter((r) => String(r?.survey_id || r?.surveyId || '') === cleanId)
      .map(normalizeSurveyResponse)
      .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)));
  }

  // ─── Question Bank CRUD (SurveyKing Repository) ─────────────────────────
  async function listQuestionBank(filters = {}) {
    let list = [];
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM survey_question_bank ORDER BY updated_at DESC, created_at DESC');
        if (Array.isArray(rows)) list = rows.map(normalizeQuestionBankItem);
      } catch {
        list = null;
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    } else {
      list = null;
    }

    if (list === null) {
      const db = readLocalDbStore();
      const raw = Array.isArray(db.survey_question_bank) ? db.survey_question_bank : [];
      list = raw.map(normalizeQuestionBankItem)
        .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
    }

    const q = String(filters?.search || '').trim().toLowerCase();
    const cat = String(filters?.category || '').trim();
    const type = String(filters?.type || '').trim();
    const diff = String(filters?.difficulty || '').trim();
    const tag = String(filters?.tag || '').trim().toLowerCase();

    return list.filter((it) => {
      if (cat && cat !== 'all' && it.category !== cat) return false;
      if (type && type !== 'all' && it.type !== type) return false;
      if (diff && diff !== 'all' && it.difficulty !== diff) return false;
      if (tag && !(it.tags || []).some((t) => String(t).toLowerCase() === tag)) return false;
      if (q && `${it.title} ${it.description} ${it.category} ${(it.tags || []).join(' ')}`.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  async function getQuestionBankItem(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM survey_question_bank WHERE id = ? LIMIT 1', [cleanId]);
        if (Array.isArray(rows) && rows.length > 0) return normalizeQuestionBankItem(rows[0]);
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    const found = (Array.isArray(db.survey_question_bank) ? db.survey_question_bank : []).find((x) => String(x?.id || '') === cleanId);
    return found ? normalizeQuestionBankItem(found) : null;
  }

  function buildQuestionBankRecord(input = {}, existing = null, creator = {}) {
    const nowIso = new Date().toISOString();
    const id = existing ? existing.id : (String(input.id || '').trim() || makeShortId('qb'));
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim()).filter(Boolean)
      : (typeof input.tags === 'string' ? input.tags.split(',').map((t) => t.trim()).filter(Boolean) : (existing?.tags || []));
    const options = Array.isArray(input.options)
      ? input.options.map((o, idx) => typeof o === 'object' && o ? { id: String(o.id || `opt_${idx + 1}`), text: String(o.text || o.label || o.value || '') } : { id: `opt_${idx + 1}`, text: String(o || '') })
      : (existing?.options || []);
    const type = String(input.type || existing?.type || 'single_choice').trim();
    const diffRaw = String(input.difficulty || existing?.difficulty || 'medium').toLowerCase();
    const difficulty = ['easy', 'medium', 'hard'].includes(diffRaw) ? diffRaw : 'medium';
    const norm = normalizeQuestionBankItem({
      id,
      title: String(input.title !== undefined ? input.title : (existing?.title || '')).trim(),
      description: String(input.description !== undefined ? input.description : (existing?.description || '')).trim(),
      category: String(input.category !== undefined ? input.category : (existing?.category || 'general')).trim() || 'general',
      tags,
      type,
      difficulty,
      required: input.required !== undefined ? Boolean(input.required) : (existing?.required !== false),
      options,
      points: input.points !== undefined && input.points !== null && input.points !== '' ? Number(input.points) : (existing?.points ?? 5),
      wrongPoints: input.wrongPoints !== undefined ? Number(input.wrongPoints) : (existing?.wrongPoints ?? 0),
      scoreMode: String(input.scoreMode || existing?.scoreMode || 'exact'),
      manualGrading: input.manualGrading !== undefined ? Boolean(input.manualGrading) : (existing ? existing.manualGrading : type === 'text_long'),
      caseSensitive: input.caseSensitive !== undefined ? Boolean(input.caseSensitive) : Boolean(existing?.caseSensitive),
      numericTolerance: input.numericTolerance !== undefined ? input.numericTolerance : (existing?.numericTolerance ?? null),
      keywords: Array.isArray(input.keywords) ? input.keywords : (typeof input.keywords === 'string' ? input.keywords.split(',').map((k) => k.trim()).filter(Boolean) : (existing?.keywords || [])),
      correctOptionId: input.correctOptionId !== undefined ? String(input.correctOptionId || '') : (existing?.correctOptionId || ''),
      correctOptionIds: Array.isArray(input.correctOptionIds) ? input.correctOptionIds : (existing?.correctOptionIds || []),
      correctAnswer: input.correctAnswer !== undefined ? input.correctAnswer : (existing?.correctAnswer ?? ''),
      correctAnswers: Array.isArray(input.correctAnswers) ? input.correctAnswers : (existing?.correctAnswers || []),
      explanation: String(input.explanation !== undefined ? input.explanation : (existing?.explanation || '')).trim(),
      usageCount: existing?.usageCount || 0,
      createdBy: existing?.createdBy || String(creator?.name || 'ผู้ดูแลระบบ'),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    });
    const metaObj = {
      correctOptionId: norm.correctOptionId,
      correctOptionIds: norm.correctOptionIds,
      correctAnswer: norm.correctAnswer,
      correctAnswers: norm.correctAnswers,
      wrongPoints: norm.wrongPoints,
      scoreMode: norm.scoreMode,
      manualGrading: norm.manualGrading,
      caseSensitive: norm.caseSensitive,
      numericTolerance: norm.numericTolerance,
      keywords: norm.keywords,
      difficulty: norm.difficulty,
    };
    return { norm, metaObj };
  }

  async function createQuestionBankItem(input = {}, creator = {}) {
    const { norm, metaObj } = buildQuestionBankRecord(input, null, creator);
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `INSERT INTO survey_question_bank (id, title, description, category, tags, type, difficulty, required, options, matrix_rows, matrix_cols, rating_max, max_score, min_score, correct_answer, points, explanation, meta, usage_count, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
          [
            norm.id, norm.title, norm.description || null, norm.category, JSON.stringify(norm.tags),
            norm.type, norm.difficulty, norm.required ? 1 : 0, JSON.stringify(norm.options),
            JSON.stringify(norm.matrixRows || []), JSON.stringify(norm.matrixCols || []),
            norm.ratingMax, norm.maxScore, norm.minScore,
            JSON.stringify(norm.correctAnswer ?? norm.correctOptionId ?? null),
            norm.points, norm.explanation || null, JSON.stringify(metaObj),
            norm.createdBy, norm.createdAt, norm.updatedAt,
          ]
        );
        return norm;
      } catch (err) {
        console.warn('[SurveysDb] MySQL question bank insert fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    if (!Array.isArray(db.survey_question_bank)) db.survey_question_bank = [];
    db.survey_question_bank.unshift(norm);
    writeLocalDbStore(db);
    return norm;
  }

  async function updateQuestionBankItem(id, input = {}) {
    const existing = await getQuestionBankItem(id);
    if (!existing) return null;
    const { norm, metaObj } = buildQuestionBankRecord(input, existing);
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `UPDATE survey_question_bank SET title=?, description=?, category=?, tags=?, type=?, difficulty=?, required=?, options=?, correct_answer=?, points=?, explanation=?, meta=?, updated_at=? WHERE id=?`,
          [
            norm.title, norm.description || null, norm.category, JSON.stringify(norm.tags),
            norm.type, norm.difficulty, norm.required ? 1 : 0, JSON.stringify(norm.options),
            JSON.stringify(norm.correctAnswer ?? norm.correctOptionId ?? null),
            norm.points, norm.explanation || null, JSON.stringify(metaObj), norm.updatedAt, norm.id,
          ]
        );
        return norm;
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    if (!Array.isArray(db.survey_question_bank)) db.survey_question_bank = [];
    const idx = db.survey_question_bank.findIndex((x) => String(x?.id || '') === norm.id);
    if (idx >= 0) db.survey_question_bank[idx] = norm;
    else db.survey_question_bank.unshift(norm);
    writeLocalDbStore(db);
    return norm;
  }

  async function deleteQuestionBankItem(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM survey_question_bank WHERE id = ?', [cleanId]);
        return true;
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    db.survey_question_bank = (Array.isArray(db.survey_question_bank) ? db.survey_question_bank : []).filter((x) => String(x?.id || '') !== cleanId);
    writeLocalDbStore(db);
    return true;
  }

  async function bulkImportQuestionBank(items = [], creator = {}) {
    const created = [];
    for (const item of items) {
      if (!item || !String(item.title || '').trim()) continue;
      const saved = await createQuestionBankItem(item, creator);
      created.push(saved);
    }
    return created;
  }

  async function incrementQuestionBankUsage(ids = []) {
    const cleanIds = Array.from(new Set((Array.isArray(ids) ? ids : []).map((x) => String(x || '').trim()).filter(Boolean)));
    if (cleanIds.length === 0) return;
    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        for (const bid of cleanIds) {
          await conn.query('UPDATE survey_question_bank SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?', [bid]).catch(() => {});
        }
        return;
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const db = readLocalDbStore();
    if (!Array.isArray(db.survey_question_bank)) return;
    let changed = false;
    for (const item of db.survey_question_bank) {
      if (cleanIds.includes(String(item?.id || ''))) {
        item.usageCount = (Number(item.usageCount ?? item.usage_count ?? 0) || 0) + 1;
        item.usage_count = item.usageCount;
        changed = true;
      }
    }
    if (changed) writeLocalDbStore(db);
  }

  async function submitSurveyResponse(surveyId, payload = {}, meta = {}) {
    const survey = await getSurveyById(surveyId);
    if (!survey) return null;

    const examCfg = normalizeExamConfig(survey.settings);
    const attemptMode = String(payload.examAttemptMode || 'exam') === 'practice' ? 'practice' : 'exam';
    const isTimedOrAntiCheatSubmit = Boolean(examCfg.isExamMode && (payload.autoSubmitted || payload.isDisqualified));

    if (examCfg.isExamMode && !meta?.skipScheduleCheck) {
      const nowMs = Date.now();
      if (examCfg.examStartAt) {
        const sMs = Date.parse(examCfg.examStartAt);
        if (Number.isFinite(sMs) && nowMs < sMs) {
          const err = new Error('ยังไม่ถึงเวลาเปิดให้ทำแบบทดสอบนี้');
          err.status = 403;
          throw err;
        }
      }
      if (examCfg.examEndAt) {
        const eMs = Date.parse(examCfg.examEndAt);
        if (Number.isFinite(eMs) && nowMs > eMs) {
          const err = new Error('หมดเวลาเปิดให้ทำแบบทดสอบนี้แล้ว');
          err.status = 403;
          throw err;
        }
      }
      if (examCfg.maxAttempts > 0 && attemptMode === 'exam') {
        const existingResps = await listSurveyResponses(survey.id);
        const identName = String(payload.respondentName || '').trim().toLowerCase();
        const identEmail = String(payload.respondentEmail || '').trim().toLowerCase();
        const identUser = String(meta?.username || '').trim().toLowerCase();
        if (identEmail || (identName && identName !== 'ผู้ตอบไม่ระบุชื่อ') || identUser) {
          const prevCount = existingResps.filter((r) => {
            if (r.examAttemptMode === 'practice') return false;
            if (identEmail && String(r.respondentEmail || '').trim().toLowerCase() === identEmail) return true;
            if (identName && identName !== 'ผู้ตอบไม่ระบุชื่อ' && String(r.respondentName || '').trim().toLowerCase() === identName) return true;
            return false;
          }).length;
          if (prevCount >= examCfg.maxAttempts) {
            const err = new Error(`ท่านได้ส่งคำตอบครบจำนวนสูงสุด (${examCfg.maxAttempts} ครั้ง) แล้ว`);
            err.status = 403;
            throw err;
          }
        }
      }
    }

    const activeQuestions = Array.isArray(meta?.verifiedDeliveredQuestions) && meta.verifiedDeliveredQuestions.length > 0
      ? meta.verifiedDeliveredQuestions
      : (survey.questions || []);
    const activeSurveyForEval = { ...survey, questions: activeQuestions };
    const rawAnswers = payload.answers && typeof payload.answers === 'object' ? payload.answers : {};
    const logicResult = evaluateSurveyLogic(activeSurveyForEval, rawAnswers);

    // Enforce SurveyKing validation logic & dynamic required fields on visible questions only
    const fieldErrors = { ...logicResult.validationErrors };
    const skipRequiredCheck = Boolean(meta?.skipValidation || isTimedOrAntiCheatSubmit);
    if (!skipRequiredCheck) {
      for (const q of activeQuestions) {
        if (!q?.id) continue;
        if (q.type === 'section' || q.type === 'section_header') continue;
        if (!logicResult.visibleMap[q.id]) continue;
        if (logicResult.calculatedValues && Object.prototype.hasOwnProperty.call(logicResult.calculatedValues, q.id)) continue;
        if (logicResult.requiredMap[q.id] && isAnswerBlank(logicResult.effectiveAnswers[q.id])) {
          if (!fieldErrors[q.id]) {
            fieldErrors[q.id] = `กรุณาตอบคำถามข้อ "${q.title || q.id}"`;
          }
        }
      }
      if (Object.keys(fieldErrors).length > 0) {
        const firstMsg = Object.values(fieldErrors)[0];
        const err = new Error(firstMsg || 'ข้อมูลคำตอบไม่ผ่านเงื่อนไขการตรวจสอบ');
        err.status = 400;
        err.code = 'LOGIC_VALIDATION_FAILED';
        err.validationErrors = fieldErrors;
        throw err;
      }
    }

    const answers = logicResult.effectiveAnswers;
    const examResult = calculateExamScore(survey, answers, { questionsOverride: activeQuestions });
    const hasAnyScorable = Boolean(examResult && examResult.maxScore !== null);
    const totalScore = hasAnyScorable
      ? examResult.totalScore
      : (payload.totalScore !== undefined && payload.totalScore !== null ? Number(payload.totalScore) : null);
    const reviewStatus = hasAnyScorable
      ? (examResult.hasPendingManual ? 'pending' : 'auto_graded')
      : 'auto_graded';
    const screenSwitchCount = Math.max(0, Number(payload.screenSwitchCount || 0) || 0);
    const isDisqualified = Boolean(payload.isDisqualified);
    const disqualificationReason = isDisqualified ? String(payload.disqualificationReason || 'สลับหน้าจอเกินจำนวนที่กำหนด').slice(0, 480) : '';
    const finalIsPassed = isDisqualified ? false : examResult.isPassed;

    const nowIso = new Date().toISOString();
    const id = makeShortId('resp');
    const logicMeta = {
      finishTriggered: logicResult.finishTriggered,
      skippedCount: Object.keys(logicResult.skippedByJump || {}).length,
      calculatedKeys: Object.keys(logicResult.calculatedValues || {}),
      redirectUrl: logicResult.redirectUrl,
    };
    const storedExamResult = {
      maxScore: examResult.maxScore,
      percentage: examResult.percentage ?? null,
      isPassed: finalIsPassed,
      correctCount: examResult.correctCount || 0,
      wrongCount: examResult.wrongCount || 0,
      partialCount: examResult.partialCount || 0,
      pendingManualCount: examResult.pendingManualCount || 0,
      hasPendingManual: Boolean(examResult.hasPendingManual),
      reviewStatus,
      examAttemptMode: attemptMode,
      questionResults: examResult.questionResults || {},
      manualScores: {},
      deliveredQuestions: Array.isArray(meta?.verifiedDeliveredQuestions) ? meta.verifiedDeliveredQuestions : null,
    };

    const record = {
      id,
      survey_id: survey.id,
      surveyId: survey.id,
      survey_title: survey.title,
      respondent_name: String(payload.respondentName || '').trim() || 'ผู้ตอบไม่ระบุชื่อ',
      respondentName: String(payload.respondentName || '').trim() || 'ผู้ตอบไม่ระบุชื่อ',
      respondent_department: String(payload.respondentDepartment || '').trim(),
      respondentDepartment: String(payload.respondentDepartment || '').trim(),
      respondent_position: String(payload.respondentPosition || '').trim(),
      respondentPosition: String(payload.respondentPosition || '').trim(),
      respondent_phone: String(payload.respondentPhone || '').trim(),
      respondent_email: String(payload.respondentEmail || '').trim(),
      respondent_ip: String(meta?.ip || '').slice(0, 90),
      device_info: String(meta?.userAgent || '').slice(0, 240),
      time_spent_seconds: Math.max(0, Number(payload.timeSpentSeconds || 0) || 0),
      total_score: totalScore ?? null,
      maxScore: examResult.maxScore,
      percentage: examResult.percentage ?? null,
      isPassed: finalIsPassed,
      review_status: reviewStatus,
      reviewStatus,
      screen_switch_count: screenSwitchCount,
      screenSwitchCount,
      is_disqualified: isDisqualified ? 1 : 0,
      isDisqualified,
      disqualification_reason: disqualificationReason,
      disqualificationReason,
      questionResults: storedExamResult.questionResults,
      manualScores: {},
      deliveredQuestions: storedExamResult.deliveredQuestions,
      examAttemptMode: attemptMode,
      exam_result: storedExamResult,
      answers,
      logicMeta,
      submitted_at: nowIso,
      submittedAt: nowIso,
    };

    // Track bank usage counts
    const usedBankIds = activeQuestions.map((q) => q?.bankQuestionId).filter(Boolean);
    if (usedBankIds.length > 0) {
      await incrementQuestionBankUsage(usedBankIds).catch(() => {});
    }

    // Build examinee-safe exam report honoring visibility settings
    const safeQuestionResults = {};
    if (examCfg.isExamMode && (examCfg.showCorrectAnswers || examCfg.showExplanation)) {
      for (const [qid, qr] of Object.entries(examResult.questionResults || {})) {
        safeQuestionResults[qid] = {
          questionId: qr.questionId,
          title: qr.title,
          type: qr.type,
          status: qr.status,
          earnedPoints: examCfg.showScoreAfterSubmit ? qr.earnedPoints : null,
          maxPoints: qr.maxPoints,
          userAnswer: qr.userAnswer,
          expectedAnswer: examCfg.showCorrectAnswers ? qr.expectedAnswer : undefined,
          explanation: examCfg.showExplanation ? qr.explanation : undefined,
        };
      }
    }

    const responseExtra = {
      calculatedValues: logicResult.calculatedValues,
      finishTriggered: logicResult.finishTriggered,
      finishMessage: logicResult.finishTriggered?.message || null,
      redirectUrl: logicResult.redirectUrl,
      pipedThankYouTitle: logicResult.pipedThankYouTitle,
      pipedThankYouMessage: logicResult.pipedThankYouMessage,
      maxScore: examCfg.isExamMode && !examCfg.showScoreAfterSubmit ? null : examResult.maxScore,
      totalScore: examCfg.isExamMode && !examCfg.showScoreAfterSubmit ? null : totalScore,
      percentage: examCfg.isExamMode && !examCfg.showScoreAfterSubmit ? null : (examResult.percentage ?? null),
      isPassed: examCfg.isExamMode && !examCfg.showScoreAfterSubmit ? null : finalIsPassed,
      reviewStatus,
      hasPendingManual: Boolean(examResult.hasPendingManual),
      pendingManualCount: examResult.pendingManualCount || 0,
      correctCount: examCfg.showScoreAfterSubmit ? (examResult.correctCount || 0) : null,
      wrongCount: examCfg.showScoreAfterSubmit ? (examResult.wrongCount || 0) : null,
      partialCount: examCfg.showScoreAfterSubmit ? (examResult.partialCount || 0) : null,
      passingScore: examCfg.passingScore,
      certificateEligible: Boolean(examCfg.certificateOnPass && finalIsPassed === true && !examResult.hasPendingManual),
      certificateTitle: examCfg.certificateTitle,
      questionResults: Object.keys(safeQuestionResults).length > 0 ? safeQuestionResults : null,
      skippedCount: logicMeta.skippedCount,
    };

    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `INSERT INTO survey_responses (id, survey_id, survey_title, respondent_name, respondent_department, respondent_position, respondent_phone, respondent_email, respondent_ip, device_info, time_spent_seconds, total_score, answers, exam_result, review_status, screen_switch_count, is_disqualified, disqualification_reason, submitted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            record.id, record.survey_id, record.survey_title, record.respondent_name,
            record.respondent_department, record.respondent_position, record.respondent_phone,
            record.respondent_email, record.respondent_ip, record.device_info,
            record.time_spent_seconds, record.total_score, JSON.stringify(answers),
            JSON.stringify(storedExamResult), reviewStatus, screenSwitchCount,
            isDisqualified ? 1 : 0, disqualificationReason || null, nowIso,
          ]
        );
        await conn.query('UPDATE surveys SET response_count = COALESCE(response_count, 0) + 1 WHERE id = ?', [survey.id]);
        return { ...normalizeSurveyResponse(record), ...responseExtra };
      } catch (err) {
        console.warn('[SurveysDb] MySQL response insert fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const db = readLocalDbStore();
    if (!Array.isArray(db.survey_responses)) db.survey_responses = [];
    db.survey_responses.unshift(record);
    if (Array.isArray(db.surveys)) {
      const s = db.surveys.find((item) => String(item?.id || '') === survey.id);
      if (s) {
        const next = (Number(s.responseCount ?? s.response_count ?? 0) || 0) + 1;
        s.responseCount = next;
        s.response_count = next;
      }
    }
    writeLocalDbStore(db);
    return { ...normalizeSurveyResponse(record), ...responseExtra };
  }

  async function reviewSurveyResponse(surveyId, responseId, reviewPayload = {}, reviewer = {}) {
    const cleanSurveyId = String(surveyId || '').trim();
    const cleanRespId = String(responseId || '').trim();
    const survey = await getSurveyById(cleanSurveyId);
    if (!survey) return null;
    const allResponses = await listSurveyResponses(cleanSurveyId);
    const target = allResponses.find((r) => String(r.id) === cleanRespId);
    if (!target) return null;

    const mergedManual = { ...(target.manualScores || {}) };
    if (reviewPayload.manualScores && typeof reviewPayload.manualScores === 'object') {
      for (const [qid, entry] of Object.entries(reviewPayload.manualScores)) {
        if (!entry || typeof entry !== 'object') continue;
        mergedManual[qid] = {
          earnedPoints: entry.earnedPoints !== undefined && entry.earnedPoints !== null && entry.earnedPoints !== '' ? Number(entry.earnedPoints) : undefined,
          comment: String(entry.comment || '').trim(),
        };
      }
    }

    const activeQuestions = Array.isArray(target.deliveredQuestions) && target.deliveredQuestions.length > 0
      ? target.deliveredQuestions
      : (survey.questions || []);
    const recalc = calculateExamScore(survey, target.answers || {}, {
      questionsOverride: activeQuestions,
      manualScores: mergedManual,
    });

    const overridePassed = typeof reviewPayload.isPassed === 'boolean' ? reviewPayload.isPassed : null;
    const finalIsPassed = target.isDisqualified ? false : (overridePassed !== null ? overridePassed : recalc.isPassed);
    const finalScore = recalc.maxScore !== null ? recalc.totalScore : target.totalScore;
    const finalPct = recalc.maxScore !== null ? recalc.percentage : target.percentage;
    const reviewStatus = recalc.hasPendingManual ? 'pending' : 'graded';
    const reviewerNote = reviewPayload.reviewerNote !== undefined ? String(reviewPayload.reviewerNote || '').trim() : (target.reviewerNote || '');
    const reviewedBy = String(reviewer?.name || reviewer?.username || 'ผู้ตรวจข้อสอบ');
    const reviewedAt = new Date().toISOString();

    const updatedExamResult = {
      maxScore: recalc.maxScore ?? target.maxScore,
      percentage: finalPct,
      isPassed: finalIsPassed,
      correctCount: recalc.correctCount || 0,
      wrongCount: recalc.wrongCount || 0,
      partialCount: recalc.partialCount || 0,
      pendingManualCount: recalc.pendingManualCount || 0,
      hasPendingManual: Boolean(recalc.hasPendingManual),
      reviewStatus,
      examAttemptMode: target.examAttemptMode || 'exam',
      questionResults: recalc.questionResults || {},
      manualScores: mergedManual,
      deliveredQuestions: target.deliveredQuestions || null,
    };

    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `UPDATE survey_responses SET total_score=?, exam_result=?, review_status=?, reviewer_note=?, reviewed_by=?, reviewed_at=? WHERE id=? AND survey_id=?`,
          [finalScore, JSON.stringify(updatedExamResult), reviewStatus, reviewerNote || null, reviewedBy, reviewedAt, cleanRespId, cleanSurveyId]
        );
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const db = readLocalDbStore();
    if (Array.isArray(db.survey_responses)) {
      const idx = db.survey_responses.findIndex((r) => String(r?.id || '') === cleanRespId);
      if (idx >= 0) {
        db.survey_responses[idx] = {
          ...db.survey_responses[idx],
          total_score: finalScore,
          totalScore: finalScore,
          maxScore: updatedExamResult.maxScore,
          percentage: finalPct,
          isPassed: finalIsPassed,
          review_status: reviewStatus,
          reviewStatus,
          reviewer_note: reviewerNote,
          reviewerNote,
          reviewed_by: reviewedBy,
          reviewedBy,
          reviewed_at: reviewedAt,
          reviewedAt,
          questionResults: updatedExamResult.questionResults,
          manualScores: mergedManual,
          exam_result: updatedExamResult,
        };
        writeLocalDbStore(db);
      }
    }

    return normalizeSurveyResponse({
      ...target,
      total_score: finalScore,
      maxScore: updatedExamResult.maxScore,
      percentage: finalPct,
      isPassed: finalIsPassed,
      review_status: reviewStatus,
      reviewer_note: reviewerNote,
      reviewed_by: reviewedBy,
      reviewed_at: reviewedAt,
      questionResults: updatedExamResult.questionResults,
      manualScores: mergedManual,
      exam_result: updatedExamResult,
    });
  }

  async function restoreSampleSurveys() {
    const seedPath = path.resolve(moduleDir, 'database', 'data.json');
    if (!fs.existsSync(seedPath)) {
      return { addedSurveys: 0, addedResponses: 0, addedQuestions: 0, totalSurveys: 0, totalQuestionBank: 0 };
    }
    const seed = safeJsonParse(fs.readFileSync(seedPath, 'utf8'), {});
    const seedSurveys = Array.isArray(seed?.data?.surveys) ? seed.data.surveys : [];
    const seedResponses = Array.isArray(seed?.data?.survey_responses) ? seed.data.survey_responses : [];
    const seedBank = Array.isArray(seed?.data?.survey_question_bank) ? seed.data.survey_question_bank : [];

    const db = readLocalDbStore();
    if (!Array.isArray(db.surveys)) db.surveys = [];
    if (!Array.isArray(db.survey_responses)) db.survey_responses = [];
    if (!Array.isArray(db.survey_question_bank)) db.survey_question_bank = [];

    const existingSurveyIds = new Set(db.surveys.map((s) => String(s?.id || '')));
    const existingRespIds = new Set(db.survey_responses.map((r) => String(r?.id || '')));
    const existingBankIds = new Set(db.survey_question_bank.map((q) => String(q?.id || '')));
    let addedSurveys = 0;
    let addedResponses = 0;
    let addedQuestions = 0;

    for (const s of seedSurveys) {
      if (!s?.id || existingSurveyIds.has(String(s.id))) continue;
      db.surveys.push(JSON.parse(JSON.stringify(s)));
      existingSurveyIds.add(String(s.id));
      addedSurveys++;
    }
    for (const r of seedResponses) {
      if (!r?.id || existingRespIds.has(String(r.id))) continue;
      db.survey_responses.push(JSON.parse(JSON.stringify(r)));
      existingRespIds.add(String(r.id));
      addedResponses++;
    }
    for (const q of seedBank) {
      if (!q?.id || existingBankIds.has(String(q.id))) continue;
      db.survey_question_bank.push(JSON.parse(JSON.stringify(q)));
      existingBankIds.add(String(q.id));
      addedQuestions++;
    }
    if (addedSurveys > 0 || addedResponses > 0 || addedQuestions > 0) {
      writeLocalDbStore(db);
    }

    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        for (const s of seedSurveys) {
          if (!s?.id) continue;
          const norm = normalizeSurvey(s);
          await conn.query(
            `INSERT IGNORE INTO surveys (id, title, description, category, category_label, department, creator_id, creator_name, status, settings, questions, view_count, response_count, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [norm.id, norm.title, norm.description, norm.category, norm.categoryLabel, norm.department, norm.creatorId, norm.creatorName, norm.status, JSON.stringify(norm.settings), JSON.stringify(norm.questions), norm.viewCount, norm.responseCount, norm.createdAt, norm.updatedAt]
          );
        }
        for (const r of seedResponses) {
          if (!r?.id || !(r?.survey_id || r?.surveyId)) continue;
          const examResPayload = r.exam_result || r.examResult || {
            maxScore: r.maxScore ?? null,
            percentage: r.percentage ?? null,
            isPassed: r.isPassed ?? null,
            questionResults: r.questionResults ?? null,
            manualScores: r.manualScores ?? null,
            deliveredQuestions: r.deliveredQuestions ?? null,
            examAttemptMode: r.examAttemptMode ?? 'exam',
          };
          await conn.query(
            `INSERT IGNORE INTO survey_responses (id, survey_id, survey_title, respondent_name, respondent_department, respondent_position, respondent_phone, respondent_email, respondent_ip, device_info, time_spent_seconds, total_score, answers, exam_result, review_status, reviewer_note, reviewed_by, reviewed_at, screen_switch_count, is_disqualified, disqualification_reason, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(r.id), String(r.survey_id || r.surveyId), r.survey_title ?? r.surveyTitle ?? null,
              r.respondent_name ?? r.respondentName ?? null, r.respondent_department ?? r.respondentDepartment ?? null,
              r.respondent_position ?? r.respondentPosition ?? null, r.respondent_phone ?? r.respondentPhone ?? null,
              r.respondent_email ?? r.respondentEmail ?? null, r.respondent_ip ?? r.respondentIp ?? null,
              r.device_info ?? r.deviceInfo ?? null, Number(r.time_spent_seconds ?? r.timeSpentSeconds ?? 0) || 0,
              r.total_score ?? r.score ?? null, typeof r.answers === 'string' ? r.answers : JSON.stringify(r.answers || {}),
              JSON.stringify(examResPayload),
              String(r.review_status ?? r.reviewStatus ?? 'auto_graded'), r.reviewer_note ?? r.reviewerNote ?? null,
              r.reviewed_by ?? r.reviewedBy ?? null, r.reviewed_at ?? r.reviewedAt ?? null,
              Number(r.screen_switch_count ?? r.screenSwitchCount ?? 0) || 0,
              r.is_disqualified || r.isDisqualified ? 1 : 0,
              r.disqualification_reason ?? r.disqualificationReason ?? null,
              r.submitted_at ?? r.submittedAt ?? null,
            ]
          ).catch(() => {});
        }
        for (const q of seedBank) {
          if (!q?.id || !q?.title) continue;
          const normQ = normalizeQuestionBankItem(q);
          const metaObj = {
            correctOptionId: normQ.correctOptionId,
            correctOptionIds: normQ.correctOptionIds,
            correctAnswer: normQ.correctAnswer,
            correctAnswers: normQ.correctAnswers,
            wrongPoints: normQ.wrongPoints,
            scoreMode: normQ.scoreMode,
            manualGrading: normQ.manualGrading,
            caseSensitive: normQ.caseSensitive,
            numericTolerance: normQ.numericTolerance,
            keywords: normQ.keywords,
            difficulty: normQ.difficulty,
          };
          await conn.query(
            `INSERT IGNORE INTO survey_question_bank (id, title, description, category, tags, type, difficulty, required, options, matrix_rows, matrix_cols, rating_max, max_score, min_score, correct_answer, points, explanation, meta, usage_count, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              normQ.id, normQ.title, normQ.description || null, normQ.category, JSON.stringify(normQ.tags),
              normQ.type, normQ.difficulty, normQ.required ? 1 : 0, JSON.stringify(normQ.options),
              JSON.stringify(normQ.matrixRows || []), JSON.stringify(normQ.matrixCols || []),
              normQ.ratingMax, normQ.maxScore, normQ.minScore,
              JSON.stringify(normQ.correctAnswer ?? normQ.correctOptionId ?? null),
              normQ.points, normQ.explanation || null, JSON.stringify(metaObj), normQ.usageCount,
              normQ.createdBy, normQ.createdAt || null, normQ.updatedAt || null,
            ]
          ).catch(() => {});
        }
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    return {
      addedSurveys,
      addedResponses,
      addedQuestions,
      totalSurveys: db.surveys.length,
      totalQuestionBank: db.survey_question_bank.length,
    };
  }

  return {
    getSurveysDbStatus,
    getSurveysCoreSummary,
    ensureSurveysSchemaAfterInstall,
    exportSurveysDatabaseSnapshot,
    restoreSurveysDatabase,
    purgeSurveysDatabase,
    listSurveysWithStats,
    getSurveyById,
    incrementSurveyView,
    createSurvey,
    duplicateSurvey,
    updateSurvey,
    deleteSurvey,
    listSurveyResponses,
    submitSurveyResponse,
    reviewSurveyResponse,
    listQuestionBank,
    getQuestionBankItem,
    createQuestionBankItem,
    updateQuestionBankItem,
    deleteQuestionBankItem,
    bulkImportQuestionBank,
    incrementQuestionBankUsage,
    restoreSampleSurveys,
    analyzeSurveyLogic,
    getSettings,
    saveSettings,
    sanitizeSurveySettings,
    sanitizeCertificateConfig,
    validateSubdomainBaseUrl,
  };
}
