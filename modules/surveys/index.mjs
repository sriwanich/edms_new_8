import crypto from 'crypto';
import ejs from 'ejs';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { fileURLToPath, pathToFileURL } from 'url';
import { GoogleGenAI } from '@google/genai';

const _reloadTag = encodeURIComponent(new URL(import.meta.url).searchParams.get('v') || String(Date.now()));
const [dbMod, logicMod, themeMod, reportMod] = await Promise.all([
  import(`./db.mjs?v=${_reloadTag}`),
  import(`./logicEngine.mjs?v=${_reloadTag}`),
  import(`./themeEngine.mjs?v=${_reloadTag}`),
  import(`./reportEngine.mjs?v=${_reloadTag}`),
]);
const { createSurveysDb, DEFAULT_CERTIFICATE_CONFIG, CERTIFICATE_PRESETS, sanitizeCertificateConfig } = dbMod;
const {
  REPORT_CATEGORIES,
  REPORT_BAND_ORDER,
  REPORT_TOOLBOX,
  REPORT_TOKENS,
  REPORT_FONT_OPTIONS,
  REPORT_PRESETS,
  DEFAULT_REPORT_CONFIG,
  sanitizeReportConfig,
  resolveTemplateForSurvey,
  computeSummaryStats,
  renderCrystalReportHtml,
} = reportMod;
const CERTIFICATE_FONTS_HREF = 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&family=Prompt:wght@400;500;600;700&family=Kanit:wght@400;500;600;700&family=Noto+Serif+Thai:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap';

const {
  evaluateSurveyLogic,
  validateFormula,
  analyzeSurveyLogic,
  calculateExamScore,
  normalizeExamConfig,
  isExamQuestionScorable,
  gradeSingleExamQuestion,
  selectExamQuestions,
  stripExamAnswerKeys,
  parseSurveyKingTextQuestions,
  buildExamItemAnalysis,
  LOGIC_OPERATORS,
  LOGIC_ACTIONS,
  FORMULA_FUNCTIONS_DOC,
} = logicMod;

const {
  THEME_FONT_OPTIONS,
  THEME_FONT_SIZES,
  THEME_RADIUS_OPTIONS,
  THEME_SHADOW_OPTIONS,
  THEME_CARD_STYLES,
  THEME_HEADER_STYLES,
  THEME_HEADER_HEIGHTS,
  THEME_HEADER_PATTERNS,
  THEME_BG_STYLES,
  THEME_CARD_WIDTHS,
  THEME_SPACING_OPTIONS,
  THEME_BUTTON_STYLES,
  THEME_SCORE_STYLES,
  THEME_OPTION_COLUMNS,
  THEME_PROGRESS_STYLES,
  THEME_LOGO_POSITIONS,
  THEME_TITLE_ALIGNS,
  THEME_PRESETS,
  DEFAULT_THEME_CONFIG,
  sanitizeColor,
  sanitizeImageUrl,
  sanitizeText,
  hexToRgba,
  isDarkColor,
  findThemePreset,
  normalizeThemeConfig,
  buildPatternDataUri,
  buildThemeCssVars,
  GOOGLE_THAI_FONTS_HREF,
} = themeMod;

const PRESET_LOGOS = Array.isArray(themeMod.PRESET_LOGOS)
  ? themeMod.PRESET_LOGOS
  : [
      { key: 'ddpm', label: 'โลโก้ ปภ.', url: '/ddpm-logo.svg' },
      { key: 'rayong', label: 'โลโก้ ปภ.ระยอง', url: '/images/logo.webp' },
      { key: 'garuda', label: 'ตราครุฑ', url: '/garuda-authentic-clean.png' },
    ];

const resolvePresetLogoUrl = typeof themeMod.resolvePresetLogoUrl === 'function'
  ? themeMod.resolvePresetLogoUrl
  : ((headerLogoType) => {
      const k = String(headerLogoType || '').trim().toLowerCase();
      const found = PRESET_LOGOS.find((p) => p.key === k);
      return found ? found.url : '';
    });

const resolveHeaderLogoUrl = typeof themeMod.resolveHeaderLogoUrl === 'function'
  ? themeMod.resolveHeaderLogoUrl
  : ((themeConfig, settings) => {
      const custom = sanitizeImageUrl(themeConfig?.logoUrl || '');
      if (custom) return custom;
      return resolvePresetLogoUrl(settings?.headerLogoType);
    });

const resolveReportLogoUrl = typeof themeMod.resolveReportLogoUrl === 'function'
  ? themeMod.resolveReportLogoUrl
  : ((survey, siteBrand) => {
      const s = survey || {};
      const fromTheme = resolveHeaderLogoUrl(s.settings?.themeConfig, s.settings);
      if (fromTheme) return fromTheme;
      const fallback = sanitizeImageUrl(siteBrand?.logo || '');
      return fallback || '/ddpm-logo.svg';
    });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let cachedLogicEngineBrowserJs = '';
function getLogicEngineBrowserJs() {
  if (cachedLogicEngineBrowserJs) return cachedLogicEngineBrowserJs;
  const srcPath = path.join(__dirname, 'logicEngine.mjs');
  const raw = fs.readFileSync(srcPath, 'utf8');
  const transformed = raw
    .replace(/^export\s+const\s+/gm, 'const ')
    .replace(/^export\s+function\s+/gm, 'function ');
  cachedLogicEngineBrowserJs = `(function(global){
${transformed}
global.SurveyLogicEngine = {
  LOGIC_OPERATORS,
  LOGIC_ACTIONS,
  FORMULA_FUNCTIONS_DOC,
  resolveVariable,
  extractFormulaReferences,
  evaluateFormula,
  validateFormula,
  evaluateCondition,
  evaluateRuleConditions,
  interpolateText,
  isSafeRedirectUrl,
  countQuestionLogicRules,
  countSurveyLogicRules,
  evaluateSurveyLogic,
  calculateExamScore,
  normalizeExamConfig,
  isExamQuestionScorable,
  gradeSingleExamQuestion,
  selectExamQuestions,
  stripExamAnswerKeys,
  parseSurveyKingTextQuestions,
  buildExamItemAnalysis,
  analyzeSurveyLogic,
};
})(typeof window !== 'undefined' ? window : globalThis);
`;
  return cachedLogicEngineBrowserJs;
}

let cachedThemeEngineBrowserJs = '';
function getThemeEngineBrowserJs() {
  if (cachedThemeEngineBrowserJs) return cachedThemeEngineBrowserJs;
  const srcPath = path.join(__dirname, 'themeEngine.mjs');
  const raw = fs.readFileSync(srcPath, 'utf8');
  const transformed = raw
    .replace(/^export\s+const\s+/gm, 'const ')
    .replace(/^export\s+function\s+/gm, 'function ');
  cachedThemeEngineBrowserJs = `(function(global){
${transformed}
global.SurveyThemeEngine = {
  THEME_FONT_OPTIONS,
  THEME_FONT_SIZES,
  THEME_RADIUS_OPTIONS,
  THEME_SHADOW_OPTIONS,
  THEME_CARD_STYLES,
  THEME_HEADER_STYLES,
  THEME_HEADER_HEIGHTS,
  THEME_HEADER_PATTERNS,
  THEME_BG_STYLES,
  THEME_CARD_WIDTHS,
  THEME_SPACING_OPTIONS,
  THEME_BUTTON_STYLES,
  THEME_SCORE_STYLES,
  THEME_OPTION_COLUMNS,
  THEME_PROGRESS_STYLES,
  THEME_LOGO_POSITIONS,
  THEME_TITLE_ALIGNS,
  THEME_PRESETS,
  DEFAULT_THEME_CONFIG,
  PRESET_LOGOS,
  sanitizeColor,
  sanitizeImageUrl,
  sanitizeText,
  hexToRgba,
  isDarkColor,
  findThemePreset,
  normalizeThemeConfig,
  buildPatternDataUri,
  buildThemeCssVars,
  resolvePresetLogoUrl,
  resolveHeaderLogoUrl,
  resolveReportLogoUrl,
  GOOGLE_THAI_FONTS_HREF,
};
})(typeof window !== 'undefined' ? window : globalThis);
`;
  return cachedThemeEngineBrowserJs;
}

let cachedReportEngineBrowserJs = '';
function getReportEngineBrowserJs() {
  if (cachedReportEngineBrowserJs) return cachedReportEngineBrowserJs;
  const srcPath = path.join(__dirname, 'reportEngine.mjs');
  const raw = fs.readFileSync(srcPath, 'utf8');
  const transformed = raw
    .replace(/^export\s+const\s+/gm, 'const ')
    .replace(/^export\s+function\s+/gm, 'function ');
  cachedReportEngineBrowserJs = `(function(global){
${transformed}
global.SurveyReportEngine = {
  REPORT_CATEGORIES,
  REPORT_BAND_ORDER,
  REPORT_TOOLBOX,
  REPORT_TOKENS,
  REPORT_FONT_OPTIONS,
  REPORT_PRESETS,
  DEFAULT_REPORT_CONFIG,
  buildPresetTemplate,
  sanitizeReportElement,
  sanitizeReportTemplate,
  sanitizeReportConfig,
  resolveTemplateForSurvey,
  getFontStackById,
  resolveReportLogoSrc,
  interpretSatisfactionLevel,
  computeSummaryStats,
  buildTokenMap,
  interpolateReportTokens,
  renderCrystalReportHtml,
};
})(typeof window !== 'undefined' ? window : globalThis);
`;
  return cachedReportEngineBrowserJs;
}

const serializeInlineJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const SUBDOMAIN_RESERVED_ROOTS = new Set([
  'api', 'qr', 'm_qr', 'login', 'logout', 'core', 'modules', 'm_modules',
  'edms', 'm_edms', 'saraban', 'schedule', 'm_schedule', 'surveys', 'm_surveys',
  'forms', 'public', 'static', 's',
  'uploads', 'images', 'assets', 'vendor', 'fonts', 'icons',
  'favicon.ico', 'theme.js', 'manifest.json', 'robots.txt', 'sw.js', 'service-worker.js',
  'offline.html', 'design-system.css', 'device-switch.js', 'passkey-client.js',
  'smart-update-client.js', 'webp-upload.js', 'ddpm-logo.svg', 'garuda-authentic-clean.png',
]);

function getRequestHostWithPort(req) {
  return String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim()
    .replace(/[^a-zA-Z0-9.:[\]-]/g, '');
}

function getRequestHostname(req) {
  const hostWithPort = getRequestHostWithPort(req).toLowerCase();
  if (!hostWithPort) return '';
  if (hostWithPort.startsWith('[')) {
    const endIdx = hostWithPort.indexOf(']');
    return endIdx > 0 ? hostWithPort.slice(0, endIdx + 1) : hostWithPort;
  }
  return hostWithPort.split(':')[0];
}

function getBaseUrl(req) {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = getRequestHostWithPort(req) || 'localhost:3000';
  const safeProto = proto === 'https' ? 'https' : 'http';
  return `${safeProto}://${host}`;
}

function isSurveysSubdomainRequest(req, settings) {
  if (!settings || !settings.subdomainEnabled || !settings.subdomainHost) return false;
  const reqHost = getRequestHostname(req);
  return Boolean(reqHost && reqHost === String(settings.subdomainHost).toLowerCase());
}

function buildPublicSurveyUrl(surveyId, baseUrl, settings) {
  const encId = encodeURIComponent(String(surveyId || ''));
  const legacyUrl = `${baseUrl}/public/survey/${encId}`;
  if (settings && settings.subdomainEnabled && settings.publicBaseUrl) {
    const subBase = String(settings.publicBaseUrl).replace(/\/+$/, '');
    return {
      url: `${subBase}/${encId}`,
      shortUrl: `${subBase}/s/${encId}`,
      legacyUrl,
      usesSubdomain: true,
    };
  }
  return {
    url: legacyUrl,
    shortUrl: legacyUrl,
    legacyUrl,
    usesSubdomain: false,
  };
}

function buildCertificateUrl(surveyId, responseId, baseUrl, settings) {
  const encId = encodeURIComponent(String(surveyId || ''));
  const encResp = encodeURIComponent(String(responseId || ''));
  const legacyUrl = `${baseUrl}/public/survey/${encId}/certificate/${encResp}`;
  if (settings && settings.subdomainEnabled && settings.publicBaseUrl) {
    const subBase = String(settings.publicBaseUrl).replace(/\/+$/, '');
    return `${subBase}/${encId}/certificate/${encResp}`;
  }
  return legacyUrl;
}

const THAI_MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];
const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

function toBangkokDateParts(input) {
  const d = input ? new Date(input) : new Date();
  if (Number.isNaN(d.getTime())) return null;
  const bkk = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return {
    day: bkk.getUTCDate(),
    month: bkk.getUTCMonth(),
    yearBe: bkk.getUTCFullYear() + 543,
    hh: String(bkk.getUTCHours()).padStart(2, '0'),
    mm: String(bkk.getUTCMinutes()).padStart(2, '0'),
  };
}

function formatThaiDateFull(input) {
  const p = toBangkokDateParts(input);
  if (!p) return '—';
  return `${p.day} ${THAI_MONTHS_FULL[p.month]} พ.ศ. ${p.yearBe}`;
}

function formatThaiTime(input) {
  const p = toBangkokDateParts(input);
  if (!p) return '—';
  return `${p.hh}:${p.mm}`;
}

function formatThaiDateTimeShort(input) {
  const p = toBangkokDateParts(input);
  if (!p) return '—';
  return `${p.day} ${THAI_MONTHS_SHORT[p.month]} ${p.yearBe} ${p.hh}:${p.mm}`;
}

function formatDurationThai(sec) {
  const n = Math.max(0, Number(sec || 0) || 0);
  if (!n) return '—';
  const m = Math.floor(n / 60);
  const s = n % 60;
  return m > 0 ? `${m} นาที ${s} วินาที` : `${s} วินาที`;
}

function formatAnswerReadable(q, ans) {
  if (ans === null || ans === undefined || ans === '') return '';
  if (typeof ans === 'string') {
    if (ans.startsWith('data:image/')) return '[ลายมือชื่อดิจิทัล]';
    return ans.trim();
  }
  if (typeof ans === 'number' || typeof ans === 'boolean') return String(ans);
  if (Array.isArray(ans)) {
    return ans.map((x) => formatAnswerReadable(q, x)).filter(Boolean).join(', ');
  }
  if (typeof ans === 'object') {
    if (q?.type === 'cascading_dropdown') {
      return [ans.district, ans.subdistrict].filter(Boolean).join(' / ');
    }
    if (q?.type === 'contact_info') {
      return [ans.name, ans.position, ans.dept, ans.phone].filter(Boolean).join(' · ');
    }
    if (q?.type === 'matrix_rating') {
      const rows = Array.isArray(q.matrixRows) ? q.matrixRows : [];
      return Object.entries(ans)
        .map(([k, v]) => {
          const rowObj = rows.find((r) => String(r.id) === String(k));
          const lbl = rowObj ? (rowObj.text || rowObj.label || k) : k;
          return `${lbl}: ${v}`;
        })
        .join(' | ');
    }
    return Object.entries(ans)
      .filter(([, v]) => v !== '' && v !== null && v !== undefined)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
  }
  return String(ans);
}

function buildSurveyAnalytics(survey, responses) {
  const qs = Array.isArray(survey?.questions) ? survey.questions : [];
  const list = Array.isArray(responses) ? responses : [];
  const views = Number(survey?.viewCount || 0);
  const completionRate = views > 0 ? Math.min(100, Math.round((list.length / views) * 100)) : (list.length > 0 ? 100 : 0);

  let nonSectionCount = 0;
  const questionStats = qs.map((q) => {
    if (q.type === 'section' || q.type === 'section_header') {
      return {
        id: q.id,
        title: q.title || '',
        isSection: true,
      };
    }
    nonSectionCount++;
    const values = [];
    for (const r of list) {
      const ans = r?.answers ? r.answers[q.id] : undefined;
      if (ans === undefined || ans === null || ans === '') continue;
      if (Array.isArray(ans) && ans.length === 0) continue;
      if (typeof ans === 'object' && !Array.isArray(ans) && Object.keys(ans).length === 0) continue;
      values.push(ans);
    }

    if (q.type === 'matrix_rating') {
      const mRows = Array.isArray(q.matrixRows) ? q.matrixRows : [];
      const rowMap = new Map();
      for (const mr of mRows) {
        rowMap.set(String(mr.id), { label: mr.text || mr.label || mr.id, sum: 0, count: 0 });
      }
      for (const ans of values) {
        if (ans && typeof ans === 'object') {
          for (const [rk, rv] of Object.entries(ans)) {
            const num = Number(rv);
            if (!rowMap.has(rk)) rowMap.set(rk, { label: rk, sum: 0, count: 0 });
            const entry = rowMap.get(rk);
            entry.count++;
            if (Number.isFinite(num)) entry.sum += num;
          }
        }
      }
      const matrixSummary = Array.from(rowMap.values()).map((it) => ({
        label: it.label,
        count: it.count,
        avg: it.count > 0 ? Number((it.sum / it.count).toFixed(2)) : null,
      }));
      return {
        id: q.id,
        title: q.title || q.id,
        type: q.type,
        kind: 'matrix',
        answeredCount: values.length,
        matrixSummary,
      };
    }

    if (q.type === 'ranking') {
      const firstPlace = new Map();
      const scoreMap = new Map();
      for (const ans of values) {
        if (!Array.isArray(ans)) continue;
        ans.forEach((item, idx) => {
          const label = String(item || '').trim();
          if (!label) return;
          if (!firstPlace.has(label)) firstPlace.set(label, 0);
          if (idx === 0) firstPlace.set(label, firstPlace.get(label) + 1);
          scoreMap.set(label, (scoreMap.get(label) || 0) + (ans.length - idx));
        });
      }
      const total = values.length;
      const distribution = Array.from(scoreMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([label]) => {
          const cnt = firstPlace.get(label) || 0;
          return {
            label,
            count: cnt,
            pct: total > 0 ? Math.round((cnt / total) * 100) : 0,
          };
        });
      return {
        id: q.id,
        title: q.title || q.id,
        type: q.type,
        kind: 'ranking',
        answeredCount: values.length,
        distribution,
      };
    }

    const isNumeric = ['rating', 'likert', 'nps', 'slider_score', 'number'].includes(q.type);
    const isChoice = ['single_choice', 'radio', 'multiple_choice', 'checkbox', 'dropdown', 'select', 'yes_no', 'rsvp_status'].includes(q.type);

    if (isChoice || isNumeric) {
      const counts = new Map();
      const nums = [];
      let choiceTotal = 0;
      for (const ans of values) {
        if (Array.isArray(ans)) {
          for (const it of ans) {
            const k = String(it || '').trim();
            if (!k) continue;
            counts.set(k, (counts.get(k) || 0) + 1);
            choiceTotal++;
          }
        } else {
          const k = String(ans).trim();
          if (k) {
            counts.set(k, (counts.get(k) || 0) + 1);
            choiceTotal++;
          }
          if (isNumeric) {
            const nv = Number(ans);
            if (Number.isFinite(nv)) nums.push(nv);
          }
        }
      }
      const denom = values.length || choiceTotal || 1;
      const distribution = Array.from(counts.entries())
        .sort((a, b) => (isNumeric ? Number(a[0]) - Number(b[0]) : b[1] - a[1]))
        .map(([label, count]) => ({
          label,
          count,
          pct: Math.round((count / denom) * 100),
        }));
      const numericStats = nums.length > 0
        ? {
            avg: Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)),
            min: Math.min(...nums),
            max: Math.max(...nums),
          }
        : null;
      return {
        id: q.id,
        title: q.title || q.id,
        type: q.type,
        kind: isNumeric ? 'numeric' : 'choices',
        answeredCount: values.length,
        distribution,
        numericStats,
      };
    }

    const textSamples = values
      .map((ans) => formatAnswerReadable(q, ans))
      .filter(Boolean);
    return {
      id: q.id,
      title: q.title || q.id,
      type: q.type,
      kind: 'text',
      answeredCount: values.length,
      textSamples,
    };
  });

  const hasAnyScore = list.some((r) => r.totalScore !== null && r.totalScore !== undefined);
  let examStats = null;
  if (survey?.settings?.isExamMode || hasAnyScore) {
    const scored = list.filter((r) => r.totalScore !== null && r.totalScore !== undefined && Number.isFinite(Number(r.totalScore)));
    const maxFromCalc = calculateExamScore(survey, {})?.maxScore;
    const maxScore = maxFromCalc || Number(survey?.settings?.maxScore || 0) || 100;
    const passingPct = Number(survey?.settings?.passingScore ?? 70);
    if (scored.length > 0) {
      const avgScore = Number((scored.reduce((s, r) => s + Number(r.totalScore), 0) / scored.length).toFixed(2));
      const passedCount = scored.filter((r) => {
        if (r.isPassed === true) return true;
        if (r.isPassed === false) return false;
        return maxScore > 0 ? ((Number(r.totalScore) / maxScore) * 100) >= passingPct : false;
      }).length;
      examStats = {
        gradedCount: scored.length,
        avgScore,
        maxScore,
        passedCount,
      };
    }
  }

  return {
    questionCount: nonSectionCount,
    completionRate,
    questionStats,
    hasAnyScore,
    examStats,
  };
}

function csvCell(val) {
  const s = String(val == null ? '' : val).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const buildScheduleSsoPayload = (u) => {
  if (!u) return null;
  const roleRaw = String(u.role || 'user').toLowerCase();
  const sarabanRole = roleRaw === 'admin' ? 'admin' : roleRaw === 'editor' ? 'moderator' : 'user';
  return {
    id: u.id,
    username: String(u.username || ''),
    email: String(u.email || ''),
    firstName: String(u.first_name || u.firstName || u.username || ''),
    lastName: String(u.last_name || u.lastName || ''),
    position: String(u.position || ''),
    department: String(u.department || ''),
    role: sarabanRole,
    scheduleRole: roleRaw,
    avatar: String(u.profile_image || u.avatar || ''),
    emailNotifications: true,
    ssoSource: 'schedule',
  };
};

export function createModule(ctx, { Router }) {
  const db = createSurveysDb(ctx);
  const { auth, store } = ctx;
  const appRoot = ctx.appRoot || process.cwd();
  const themeAssetsDir = path.resolve(appRoot, 'uploads', 'surveys_theme');

  function resolveInlineLogoDataUri(logoUrl) {
    const clean = String(logoUrl || '').trim();
    if (!clean || clean.startsWith('data:')) return clean;
    let absFile = '';
    if (clean.startsWith('/saraban/api/surveys/theme/assets/')) {
      const fn = clean.slice('/saraban/api/surveys/theme/assets/'.length).replace(/[^a-zA-Z0-9._-]/g, '');
      if (fn) absFile = path.resolve(themeAssetsDir, fn);
    } else if (clean.startsWith('/') && !clean.startsWith('//')) {
      absFile = path.resolve(appRoot, 'public', clean.slice(1));
    }
    if (absFile && fs.existsSync(absFile)) {
      try {
        const ext = path.extname(absFile).toLowerCase();
        const mime = ext === '.svg' ? 'image/svg+xml'
          : ext === '.png' ? 'image/png'
          : ext === '.webp' ? 'image/webp'
          : ext === '.gif' ? 'image/gif'
          : 'image/jpeg';
        const b64 = fs.readFileSync(absFile).toString('base64');
        return `data:${mime};base64,${b64}`;
      } catch {}
    }
    return clean;
  }

  const EXAM_TOKEN_SECRET = String(process.env.SESSION_SECRET || 'edms-surveyking-exam-hmac-v1');
  function signExamSessionToken(payloadObj) {
    const body = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', EXAM_TOKEN_SECRET).update(body).digest('base64url');
    return `${body}.${sig}`;
  }
  function verifyExamSessionToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const expected = crypto.createHmac('sha256', EXAM_TOKEN_SECRET).update(body).digest('base64url');
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
      return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  }

  async function resolveQuestionsFromExamToken(survey, tokenStr) {
    const decoded = verifyExamSessionToken(tokenStr);
    if (!decoded || String(decoded.surveyId) !== String(survey.id) || !Array.isArray(decoded.refs)) return null;
    const baseMap = new Map((survey.questions || []).map((q) => [String(q.id), q]));
    const needBank = decoded.refs.some((r) => r.bankQuestionId || String(r.id || '').startsWith('qb_'));
    const bankMap = new Map();
    if (needBank) {
      const bankAll = await db.listQuestionBank().catch(() => []);
      for (const b of bankAll) bankMap.set(String(b.id), b);
    }
    const resolved = [];
    for (const ref of decoded.refs) {
      const qid = String(ref.id || '');
      const bid = String(ref.bankQuestionId || (qid.startsWith('qb_') ? qid.slice(3) : ''));
      if (baseMap.has(qid)) {
        const q = { ...baseMap.get(qid) };
        if (ref.points != null && Number.isFinite(Number(ref.points))) q.points = Number(ref.points);
        resolved.push(q);
      } else if (bid && bankMap.has(bid)) {
        const b = bankMap.get(bid);
        resolved.push({
          ...b,
          id: qid || `qb_${bid}`,
          bankQuestionId: bid,
          fromQuestionBank: true,
          points: ref.points != null && Number.isFinite(Number(ref.points)) ? Number(ref.points) : (Number(b.points) || 1),
          logicRules: [],
        });
      }
    }
    return resolved.length > 0 ? resolved : null;
  }

  let _qrDbInstance = undefined;
  let _qrDbPromise = null;
  async function getQrDbIfInstalled() {
    if (_qrDbInstance !== undefined) return _qrDbInstance;
    if (_qrDbPromise) return _qrDbPromise;
    _qrDbPromise = (async () => {
      try {
        const qrDir = path.resolve(appRoot, 'modules', 'qr');
        const qrDbPath = path.join(qrDir, 'db.mjs');
        if (!fs.existsSync(qrDbPath)) {
          _qrDbInstance = null;
          return null;
        }
        const mod = await import(`${pathToFileURL(qrDbPath).href}?v=${encodeURIComponent(_reloadTag)}`);
        if (typeof mod?.createQrDb !== 'function') {
          _qrDbInstance = null;
          return null;
        }
        _qrDbInstance = mod.createQrDb({ ...ctx, moduleDir: qrDir, appRoot });
        return _qrDbInstance;
      } catch (err) {
        console.warn('[Surveys] Optional QR Generator integration unavailable:', err instanceof Error ? err.message : String(err));
        _qrDbInstance = null;
        return null;
      } finally {
        _qrDbPromise = null;
      }
    })();
    return _qrDbPromise;
  }

  async function ensureCertificateQrRecord({ req, res, survey, response, settings, actor = 'surveys-module' }) {
    const baseUrl = getBaseUrl(req);
    const certUrl = buildCertificateUrl(survey?.id, response?.id, baseUrl, settings);
    const refId = String(response?.id || '').trim();
    const surveyTitle = String(survey?.title || 'แบบทดสอบวัดผลสัมฤทธิ์').trim();
    const respondentName = String(response?.respondentName || 'ผู้เข้ารับการประเมิน').trim();
    const brand = res?.locals?.siteBrand || {};
    const issuer = String(survey?.department || brand.subtitle || brand.shortSubtitle || brand.title || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง').trim();
    const qrTitle = `เกียรติบัตร: ${surveyTitle} (${respondentName})`.slice(0, 255);
    const qrDesc = `เกียรติบัตรอิเล็กทรอนิกส์ผ่านเกณฑ์ "${surveyTitle}" ออกให้แก่ ${respondentName}`.slice(0, 3000);

    let qrRecord = null;
    let qrScanUrl = certUrl;
    let qrVerifyUrl = certUrl;

    if (refId) {
      try {
        const qrDb = await getQrDbIfInstalled();
        if (qrDb) {
          const snap = await qrDb.getWorkspaceSnapshot();
          const list = Array.isArray(snap?.qrCodes) ? snap.qrCodes : [];
          let existing = list.find(
            (q) =>
              q &&
              ((String(q.refNumber || '').trim() === refId && String(q.category || '').toLowerCase() === 'certificate') ||
                (certUrl && String(q.targetUrl || '').trim() === certUrl))
          ) || null;

          if (existing) {
            if (certUrl && existing.targetUrl !== certUrl) {
              const updated = await qrDb.updateQrCode(existing.id, {
                title: qrTitle,
                targetUrl: certUrl,
                issuer,
                description: qrDesc,
              }).catch(() => null);
              existing = updated || existing;
            }
            qrRecord = existing;
          } else {
            qrRecord = await qrDb.createQrCode(
              {
                title: qrTitle,
                mode: 'both',
                category: 'certificate',
                targetUrl: certUrl,
                refNumber: refId,
                issuer,
                description: qrDesc,
                status: 'active',
                style: {
                  fgColor: '#0f172a',
                  bgColor: '#ffffff',
                  ecLevel: 'M',
                  margin: 1,
                },
              },
              actor || 'surveys-module'
            );
          }

          if (qrRecord?.code) {
            const qrSettings = await qrDb.getSettings().catch(() => snap?.settings || null);
            const encCode = encodeURIComponent(qrRecord.code);
            if (qrSettings && qrSettings.subdomainEnabled && qrSettings.publicBaseUrl) {
              const subBase = String(qrSettings.publicBaseUrl).replace(/\/+$/, '');
              qrScanUrl = `${subBase}/${encCode}`;
              qrVerifyUrl = `${subBase}/v/${encCode}`;
            } else {
              qrScanUrl = `${baseUrl}/qr/go/${encCode}`;
              qrVerifyUrl = `${baseUrl}/qr/v/${encCode}`;
            }
          }
        }
      } catch (err) {
        console.warn('[Surveys] ensureCertificateQrRecord warning:', err instanceof Error ? err.message : String(err));
      }
    }

    let imageDataUrl = '';
    const encodeTarget = qrScanUrl || certUrl;
    if (encodeTarget) {
      try {
        imageDataUrl = await QRCode.toDataURL(encodeTarget, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#0f172a', light: '#ffffff' },
        });
      } catch {}
    }

    return {
      id: qrRecord?.id || '',
      code: qrRecord?.code || '',
      url: qrScanUrl,
      verifyUrl: qrVerifyUrl,
      certUrl,
      imageDataUrl,
      registeredInQrGenerator: Boolean(qrRecord?.id),
    };
  }

  const router = Router();
  router.get('/health', async (_req, res) => {
    try {
      const summary = await db.getSurveysCoreSummary();
      res.json({
        ok: true,
        moduleId: 'surveys',
        subsystem: 'surveys',
        version: '1.6.7',
        features: [
          'subdomain_routing',
          'surveyking_logic_engine',
          'surveyking_theme_engine',
          'surveyking_exam_engine',
          'question_bank',
          'practice_mode',
          'anti_cheat',
          'manual_grading',
          'e_certificate',
          'government_a4_report',
          'word_csv_export',
          'formula_parser',
          'skip_logic',
          'validation_logic',
          'calculation_logic',
          'text_piping',
          'redirect_logic',
          'ai_exam_generator',
        ],
        entryUrl: '/surveys',
        mobileEntryUrl: '/m_surveys',
        summary,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  const rootRouter = Router();

  const requireApiAuth = (req, res, next) => {
    if (!req.session?.logged_in || !res.locals.currentUser) {
      res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      return;
    }
    next();
  };

  const canUserManageSettings = (user) => {
    if (!user) return false;
    const role = String(user.role || '').toLowerCase();
    if (role === 'admin') return true;
    try {
      if (typeof auth?.hasPermission === 'function') {
        return Boolean(auth.hasPermission(role, 'surveys_manage_settings'));
      }
    } catch {}
    return false;
  };

  const requireSettingsPerm = (req, res, next) => {
    if (!canUserManageSettings(res.locals.currentUser)) {
      res.status(403).json({ ok: false, success: false, error: 'คุณไม่มีสิทธิ์แก้ไขการตั้งค่า Subdomain ของระบบแบบฟอร์มออนไลน์' });
      return;
    }
    next();
  };

  const logSurveyAudit = (res, action, targetId, detail, fallbackUser = 'system', fallbackName = '') => {
    try {
      if (typeof store?.logAudit !== 'function') return;
      const u = res?.locals?.currentUser;
      const username = String(u?.username || fallbackUser || 'system').trim();
      const actorName = String(
        (`${u?.first_name || ''} ${u?.last_name || ''}`.trim()) || fallbackName || u?.username || username
      ).trim();
      store.logAudit(username, actorName, action, 'survey', targetId ?? null, String(detail || '').trim());
    } catch {}
  };

  const getCoreFooterText = (res) => {
    const brandFooter = String(res?.locals?.siteBrand?.footerText || '').trim();
    if (brandFooter) return brandFooter;
    const yearBE = String(new Date().getFullYear() + 543);
    const schedSettings = store.getSystemSettings();
    const raw = String(schedSettings?.footer_text || '').trim();
    if (raw) return raw.replace(/\{YEAR\}/g, yearBE);
    const subtitle = String(res?.locals?.siteBrand?.subtitle || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง').trim();
    return `© ${yearBE} ${subtitle}`;
  };

  const getCoreWorkgroups = async () => {
    await store.ensureSynced().catch(() => undefined);
    if (typeof store.refreshPersonnelLookupsFromMysql === 'function') {
      await store.refreshPersonnelLookupsFromMysql().catch(() => undefined);
    }
    const coreData = store.getData() || {};
    const rawGroups = Array.isArray(coreData.group_options) ? coreData.group_options : [];
    const seen = new Set();
    const list = [];
    for (const g of rawGroups) {
      const name = String(g?.name ?? g?.group_name ?? g ?? '').trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      list.push({
        id: g && typeof g === 'object' && g.id !== undefined && g.id !== null ? Number(g.id) : null,
        name,
      });
    }
    return list;
  };

  const buildSsoBootstrap = (req, res) => {
    const ssoUser = buildScheduleSsoPayload(res.locals.currentUser || null);
    if (!ssoUser) return null;
    const sid = req.sessionId || '';
    return {
      authenticated: true,
      unifiedShell: true,
      moduleMode: 'surveys',
      ssoSource: 'schedule',
      user: ssoUser,
      sid,
      version: String(store.getLatestVersion() || '').trim().replace(/^v/i, ''),
      footerText: getCoreFooterText(res),
    };
  };

  // Shared single-source-of-truth browser bundles
  rootRouter.get('/saraban/api/surveys/logic-engine.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(getLogicEngineBrowserJs());
  });

  rootRouter.get('/saraban/api/surveys/theme-engine.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(getThemeEngineBrowserJs());
  });

  rootRouter.get('/saraban/api/surveys/report-engine.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(getReportEngineBrowserJs());
  });

  rootRouter.get('/saraban/api/surveys/report-designer.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.send(fs.readFileSync(path.join(__dirname, 'reportDesigner.js'), 'utf8'));
  });

  // Theme presets & image asset upload APIs
  rootRouter.get('/saraban/api/surveys/theme/presets', (_req, res) => {
    res.json({
      ok: true,
      presets: THEME_PRESETS,
      defaults: DEFAULT_THEME_CONFIG,
      presetLogos: PRESET_LOGOS,
    });
  });

  rootRouter.post('/saraban/api/surveys/theme/upload-image', requireApiAuth, (req, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '').trim();
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
      if (!match) {
        res.status(400).json({ ok: false, error: 'รองรับเฉพาะไฟล์ภาพ PNG, JPG, WEBP หรือ GIF เท่านั้น' });
        return;
      }
      const extRaw = match[1].toLowerCase();
      const ext = extRaw === 'jpeg' ? 'jpg' : extRaw;
      const buf = Buffer.from(match[2], 'base64');
      if (buf.length > 2 * 1024 * 1024) {
        res.status(400).json({ ok: false, error: 'ขนาดไฟล์ภาพต้องไม่เกิน 2 MB' });
        return;
      }
      fs.mkdirSync(themeAssetsDir, { recursive: true });
      const filename = `theme_${Date.now()}_${crypto.randomBytes(5).toString('hex')}.${ext}`;
      const absPath = path.resolve(themeAssetsDir, filename);
      fs.writeFileSync(absPath, buf);
      logSurveyAudit(res, 'SURVEY_UPLOAD_THEME_IMAGE', filename, `อัปโหลดรูปภาพธีมแบบฟอร์ม: ${filename} (${Math.round(buf.length / 1024)} KB)`);
      res.status(201).json({
        ok: true,
        url: `/saraban/api/surveys/theme/assets/${filename}`,
        filename,
        size: buf.length,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ' });
    }
  });

  rootRouter.get('/saraban/api/surveys/theme/assets/:file', (req, res) => {
    const cleanFile = String(req.params.file || '').trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanFile)) {
      res.status(400).end();
      return;
    }
    const absPath = path.resolve(themeAssetsDir, cleanFile);
    if (!absPath.startsWith(themeAssetsDir + path.sep) || !fs.existsSync(absPath)) {
      res.status(404).end();
      return;
    }
    const ext = path.extname(cleanFile).toLowerCase();
    const mime = ext === '.png' ? 'image/png'
      : ext === '.webp' ? 'image/webp'
      : ext === '.gif' ? 'image/gif'
      : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(absPath);
  });

  // Logic metadata & formula/rule tools
  rootRouter.get('/saraban/api/surveys/logic/meta', (_req, res) => {
    res.json({
      ok: true,
      operators: LOGIC_OPERATORS,
      actions: LOGIC_ACTIONS,
      functions: FORMULA_FUNCTIONS_DOC,
    });
  });

  rootRouter.post('/saraban/api/surveys/logic/validate-formula', requireApiAuth, (req, res) => {
    const formula = String(req.body?.formula || '');
    const questionIds = Array.isArray(req.body?.questionIds) ? req.body.questionIds : [];
    const result = validateFormula(formula, questionIds);
    res.json({ ok: true, ...result });
  });

  rootRouter.post('/saraban/api/surveys/logic/evaluate', async (req, res) => {
    try {
      let survey = req.body?.survey || null;
      if (!survey && req.body?.surveyId) {
        survey = await db.getSurveyById(String(req.body.surveyId));
      }
      if (!survey) {
        res.status(400).json({ ok: false, error: 'กรุณาระบุข้อมูลแบบฟอร์มหรือ surveyId' });
        return;
      }
      const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
      const evaluation = evaluateSurveyLogic(survey, answers);
      res.json({ ok: true, ...evaluation });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/logic/analyze', requireApiAuth, async (req, res) => {
    try {
      let survey = req.body?.survey || null;
      if (!survey && req.body?.surveyId) {
        survey = await db.getSurveyById(String(req.body.surveyId));
      }
      if (!survey) {
        res.status(400).json({ ok: false, error: 'กรุณาระบุข้อมูลแบบฟอร์ม' });
        return;
      }
      res.json({ ok: true, ...analyzeSurveyLogic(survey) });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/restore-samples', requireApiAuth, async (_req, res) => {
    try {
      const result = await db.restoreSampleSurveys();
      logSurveyAudit(res, 'SURVEY_RESTORE_SAMPLES', null, `กู้คืนแบบฟอร์มตัวอย่างมาตรฐาน (${result?.restored ?? result?.count ?? 0} รายการ)`);
      res.json({ ok: true, success: true, ...result });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  function buildIndividualResponseItems(survey, response) {
    const qs = (Array.isArray(response?.deliveredQuestions) && response.deliveredQuestions.length > 0)
      ? response.deliveredQuestions
      : (Array.isArray(survey?.questions) ? survey.questions : []);
    const answers = response?.answers && typeof response.answers === 'object' ? response.answers : {};
    const qResults = response?.questionResults && typeof response.questionResults === 'object' ? response.questionResults : {};
    const items = [];
    let qNum = 0;

    for (const q of qs) {
      if (q.type === 'section' || q.type === 'section_header') {
        items.push({
          isSection: true,
          id: q.id,
          title: q.title || '',
        });
        continue;
      }
      qNum++;
      const rawAns = answers[q.id];
      const base = {
        isSection: false,
        num: qNum,
        id: q.id,
        title: q.title || `ข้อ ${qNum}`,
        description: q.description || '',
        type: q.type || 'text_short',
        answered: false,
        kind: 'text',
        displayText: '',
        selectedList: [],
        matrixRows: [],
        rankingItems: [],
        imageSrc: '',
        examGrade: qResults[q.id] || null,
      };

      const isEmpty = rawAns === null || rawAns === undefined || rawAns === '' ||
        (Array.isArray(rawAns) && rawAns.length === 0) ||
        (typeof rawAns === 'object' && !Array.isArray(rawAns) && Object.keys(rawAns).length === 0);

      if (isEmpty) {
        items.push(base);
        continue;
      }

      base.answered = true;
      if (typeof rawAns === 'string' && rawAns.startsWith('data:image/')) {
        base.kind = 'image';
        base.imageSrc = rawAns;
        base.displayText = 'ลายมือชื่อดิจิทัล';
      } else if (q.type === 'matrix_rating' && typeof rawAns === 'object' && !Array.isArray(rawAns)) {
        base.kind = 'matrix';
        const defs = Array.isArray(q.matrixRows) ? q.matrixRows : [];
        const cols = Array.isArray(q.matrixCols) ? q.matrixCols : [];
        const seenKeys = new Set();
        for (const mr of defs) {
          const rk = String(mr.id);
          seenKeys.add(rk);
          const val = rawAns[rk];
          const colMatch = cols.find((c) => String(c.score ?? c.value ?? c.id) === String(val) || String(c.text || c.label) === String(val));
          base.matrixRows.push({
            label: mr.text || mr.label || rk,
            value: val !== undefined && val !== null && val !== '' ? String(val) : '—',
            colLabel: colMatch ? (colMatch.text || colMatch.label || '') : '',
          });
        }
        for (const [rk, val] of Object.entries(rawAns)) {
          if (seenKeys.has(rk)) continue;
          base.matrixRows.push({
            label: rk,
            value: val !== undefined && val !== null && val !== '' ? String(val) : '—',
            colLabel: '',
          });
        }
        base.displayText = formatAnswerReadable(q, rawAns);
      } else if (q.type === 'ranking' && Array.isArray(rawAns)) {
        base.kind = 'ranking';
        base.rankingItems = rawAns.map((v) => formatAnswerReadable(q, v)).filter(Boolean);
        base.displayText = base.rankingItems.join(' > ');
      } else if (Array.isArray(rawAns)) {
        base.kind = 'list';
        base.selectedList = rawAns.map((v) => formatAnswerReadable(q, v)).filter(Boolean);
        base.displayText = base.selectedList.join(', ');
      } else {
        base.kind = 'text';
        base.displayText = formatAnswerReadable(q, rawAns);
      }

      items.push(base);
    }
    return items;
  }

  // Official Government Individual Report & Export Routes
  rootRouter.get('/saraban/api/surveys/:id/export-csv', requireApiAuth, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const responseId = String(req.query?.responseId || '').trim();
      const survey = await db.getSurveyById(id);
      if (!survey) {
        res.status(404).json({ ok: false, error: 'ไม่พบแบบฟอร์มที่ระบุ' });
        return;
      }
      const allResponses = await db.listSurveyResponses(survey.id);
      const responses = responseId
        ? allResponses.filter((r) => String(r.id) === responseId)
        : allResponses;
      if (responseId && responses.length === 0) {
        res.status(404).json({ ok: false, error: 'ไม่พบข้อมูลคำตอบรายบุคคลที่ระบุ' });
        return;
      }
      const questions = (survey.questions || []).filter((q) => q.type !== 'section' && q.type !== 'section_header');
      const hasScore = Boolean(survey.settings?.isExamMode) || responses.some((r) => r.totalScore !== null && r.totalScore !== undefined);
      const isExam = Boolean(survey.settings?.isExamMode);

      const header = ['ลำดับ', 'ชื่อ-นามสกุล', 'หน่วยงาน / สังกัด', 'ตำแหน่ง', 'เวลาที่ส่ง (พ.ศ.)', 'เวลาที่ใช้ (วินาที)'];
      if (hasScore) header.push('คะแนนที่ได้', 'คะแนนเต็ม', 'ร้อยละ');
      if (isExam) header.push('ผลการสอบ', 'สถานะการตรวจ', 'สลับหน้าจอ (ครั้ง)', 'ถูกตัดสิทธิ์', 'หมายเหตุผู้ตรวจ');
      questions.forEach((q, qi) => {
        header.push(`ข้อ ${qi + 1}: ${q.title || q.id}`);
      });

      const rows = [header];
      responses.forEach((r, idx) => {
        const row = [
          idx + 1,
          r.respondentName || 'ผู้ตอบไม่ระบุชื่อ',
          r.respondentDepartment || '',
          r.respondentPosition || '',
          formatThaiDateTimeShort(r.submittedAt),
          Number(r.timeSpentSeconds || 0),
        ];
        if (hasScore) {
          row.push(r.totalScore != null ? r.totalScore : '');
          row.push(r.maxScore != null ? r.maxScore : '');
          row.push(r.percentage != null ? `${r.percentage}%` : '');
        }
        if (isExam) {
          row.push(r.isPassed === true ? 'ผ่านเกณฑ์' : (r.isPassed === false ? 'ไม่ผ่านเกณฑ์' : 'รอตรวจ'));
          row.push(r.reviewStatus === 'pending' ? 'รอตรวจอัตนัย' : (r.reviewStatus === 'graded' ? 'ตรวจแล้ว' : 'ตรวจอัตโนมัติ'));
          row.push(Number(r.screenSwitchCount || 0));
          row.push(r.isDisqualified ? `ใช่ (${r.disqualificationReason || ''})` : 'ไม่');
          row.push(r.reviewerNote || '');
        }
        questions.forEach((q) => {
          const ans = r.answers ? r.answers[q.id] : undefined;
          row.push(formatAnswerReadable(q, ans));
        });
        rows.push(row);
      });

      const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
      const safeSurveyPart = survey.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeRespPart = responseId ? `-${responseId.replace(/[^a-zA-Z0-9_-]/g, '_')}` : '';
      const safeName = `survey-individual-report-${safeSurveyPart}${safeRespPart}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`);
      logSurveyAudit(res, 'SURVEY_EXPORT_CSV', survey.id, `ส่งออกรายงาน CSV แบบฟอร์ม: ${survey.title || survey.id}${responseId ? ` (คำตอบ #${responseId})` : ` (${responses.length} รายการ)`}`);
      res.send(csv);
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  const getFooterMeta = (res, startNs) => {
    const elapsed = startNs
      ? Math.max(0.001, Number(process.hrtime.bigint() - startNs) / 1_000_000_000).toFixed(3)
      : '0.001';
    let ver = '';
    try {
      ver = typeof ctx.getAppVersion === 'function' ? String(ctx.getAppVersion() || '').trim() : '';
    } catch {}
    if (!ver) ver = String(res.locals?.currentVersion || '1.0').trim();
    const yearBE = Number(res.locals?.currentYearBE) || (new Date().getFullYear() + 543);
    return {
      currentVersion: ver,
      currentYearBE: yearBE,
      generationTime: elapsed,
    };
  };

  const renderSurveyReportPage = async (req, res) => {
    const startNs = process.hrtime.bigint();
    try {
      const id = String(req.params.id || '').trim();
      const requestedRespId = String(req.query?.responseId || '').trim();
      const survey = await db.getSurveyById(id);
      if (!survey) {
        res.status(404).type('text/html; charset=utf-8').send('<h3>ไม่พบแบบฟอร์มที่ระบุ</h3><p><a href="/surveys">กลับหน้าระบบแบบฟอร์มออนไลน์</a></p>');
        return;
      }
      const rawResponses = await db.listSurveyResponses(survey.id);
      const responsesList = rawResponses.map((r) => ({
        ...r,
        submittedThai: formatThaiDateTimeShort(r.submittedAt),
        submittedDateThai: formatThaiDateFull(r.submittedAt),
        submittedTimeThai: formatThaiTime(r.submittedAt),
      }));

      let selectedResponse = null;
      if (requestedRespId) {
        selectedResponse = responsesList.find((r) => String(r.id) === requestedRespId) || null;
      } else if (responsesList.length > 0) {
        selectedResponse = responsesList[0];
      }

      const individualItems = selectedResponse ? buildIndividualResponseItems(survey, selectedResponse) : [];
      const analytics = buildSurveyAnalytics(survey, rawResponses);
      const sysSettings = await db.getSettings(false).catch(() => ({}));
      const reportConfig = sanitizeReportConfig(sysSettings?.reportConfig || DEFAULT_REPORT_CONFIG);
      const requestedTemplate = String(req.query?.template || '').trim().toLowerCase();
      const validTemplateIds = new Set(REPORT_CATEGORIES.map((c) => c.id));
      const overrideCat = validTemplateIds.has(requestedTemplate) ? requestedTemplate : '';
      const resolvedTemplate = resolveTemplateForSurvey(reportConfig, survey, overrideCat);
      const reportTemplate = JSON.parse(JSON.stringify(resolvedTemplate));
      const requestedOrient = String(req.query?.orientation || '').trim().toLowerCase();
      if (requestedOrient === 'portrait' || requestedOrient === 'landscape') {
        reportTemplate.page.orientation = requestedOrient;
      }
      const activeReportCategory = overrideCat || reportTemplate.category || survey.category || 'general';
      const requestedMode = String(req.query?.mode || '').trim().toLowerCase();
      const activeReportMode = (requestedMode === 'individual' || requestedMode === 'summary')
        ? requestedMode
        : (reportTemplate.mode === 'individual' || reportTemplate.mode === 'summary'
            ? reportTemplate.mode
            : (selectedResponse ? 'individual' : 'summary'));
      const reportStats = computeSummaryStats(survey, responsesList, analytics);
      const durationThai = selectedResponse ? formatDurationThai(selectedResponse.timeSpentSeconds) : '—';

      const themeBundle = buildThemeCssVars(survey.settings?.themeConfig, survey.settings?.themeColor);
      const siteBrand = res.locals?.siteBrand || null;
      const baseReportLogo = resolveReportLogoUrl(survey, siteBrand);
      const downloadType = String(req.query?.download || '').trim().toLowerCase();
      const isWordDownload = downloadType === 'doc' || downloadType === 'word';
      const reportLogoUrl = isWordDownload ? resolveInlineLogoDataUri(baseReportLogo) : baseReportLogo;
      const now = new Date();
      const generatedDateThai = formatThaiDateFull(now);
      const generatedTimeThai = formatThaiTime(now);

      const crystalReportHtml = renderCrystalReportHtml(
        reportTemplate,
        {
          survey,
          responses: responsesList,
          selectedResponse,
          individualItems,
          analytics,
          stats: reportStats,
          siteBrand,
          reportLogoUrl,
          generatedDateThai,
          generatedTimeThai,
          durationThai,
        },
        { mode: activeReportMode, isWordDownload }
      );

      const pg = reportTemplate.page || {};
      const mm = pg.marginsMm || { top: 15, right: 15, bottom: 15, left: 15 };
      const pgSize = ['A4', 'A5', 'Letter'].includes(pg.size) ? pg.size : 'A4';
      const pgOrient = pg.orientation === 'landscape' ? 'landscape' : 'portrait';
      const reportPageCss = `@page { size: ${pgSize} ${pgOrient}; margin: ${Math.max(4, Math.min(35, Number(mm.top) || 15))}mm ${Math.max(4, Math.min(35, Number(mm.right) || 15))}mm ${Math.max(4, Math.min(35, Number(mm.bottom) || 15))}mm ${Math.max(4, Math.min(35, Number(mm.left) || 15))}mm; }`;
      const canManageSettings = canUserManageSettings(res.locals.currentUser);

      const coreFooterText = getCoreFooterText(res);
      const locals = {
        ...(req.app?.locals || {}),
        ...(res.locals || {}),
        ...getFooterMeta(res, startNs),
        survey,
        responses: responsesList,
        selectedResponse,
        requestedRespId,
        individualItems,
        analytics,
        themeBundle,
        reportLogoUrl,
        coreFooterText,
        isWordDownload,
        generatedDateThai,
        generatedTimeThai,
        reportConfig,
        reportCategories: REPORT_CATEGORIES,
        activeReportCategory,
        activeReportMode,
        reportTemplate,
        reportStats,
        crystalReportHtml,
        reportPageCss,
        canManageSettings,
      };

      if (isWordDownload) {
        const viewFile = path.join(__dirname, 'views', 'survey_report.ejs');
        const html = await ejs.renderFile(viewFile, locals);
        const wordDoc = `\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">\n${html.replace(/^<!DOCTYPE html>\s*<html[^>]*>/i, '').replace(/<\/html>\s*$/i, '')}\n</html>`;
        const safeSurveyPart = survey.id.replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeModePart = activeReportMode === 'summary' ? 'summary' : 'individual';
        const safeRespPart = (activeReportMode === 'individual' && selectedResponse) ? `-${String(selectedResponse.id).replace(/[^a-zA-Z0-9_-]/g, '_')}` : '';
        const safeName = `survey-${safeModePart}-report-${safeSurveyPart}${safeRespPart}.doc`;
        res.setHeader('Content-Type', 'application/msword; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`);
        logSurveyAudit(res, 'SURVEY_EXPORT_REPORT', survey.id, `ดาวน์โหลดรายงาน Word แบบฟอร์ม (${activeReportCategory}/${activeReportMode}): ${survey.title || survey.id}${selectedResponse ? ` (คำตอบ #${selectedResponse.id})` : ''}`);
        res.send(wordDoc);
        return;
      }

      await ctx.renderModuleView(req, res, 'survey_report', locals);
    } catch (err) {
      res.status(500).type('text/html; charset=utf-8').send(`<h3>เกิดข้อผิดพลาดในการสร้างรายงาน</h3><p>${err instanceof Error ? err.message : String(err)}</p>`);
    }
  };

  rootRouter.get('/saraban/api/surveys/:id/report', requireApiAuth, renderSurveyReportPage);
  rootRouter.get('/surveys/report/:id', auth.requireAuth, renderSurveyReportPage);

  // Standalone Printable E-Certificate page (for admins & passing examinees)
  const renderSurveyCertificatePage = async (req, res, opts = {}) => {
    const startNs = process.hrtime.bigint();
    try {
      const id = String(req.params.id || '').trim();
      const responseId = String(req.params.responseId || '').trim();
      const isAdminRoute = Boolean(opts.isAdminRoute);
      const isSubdomain = Boolean(opts.isSubdomain);
      const backUrl = isAdminRoute ? '/surveys' : (isSubdomain ? `/${encodeURIComponent(id)}` : `/public/survey/${encodeURIComponent(id)}`);
      const backLabel = isAdminRoute ? 'กลับหน้าระบบแบบฟอร์มออนไลน์' : 'กลับหน้าแบบทดสอบ';
      const survey = await db.getSurveyById(id);
      if (!survey) {
        await ctx.renderModuleView(req, res, 'survey_certificate', {
          survey: null,
          response: null,
          errorMessage: 'ไม่พบแบบทดสอบที่ระบุ',
          backUrl,
          backLabel,
          googleFontsHref: GOOGLE_THAI_FONTS_HREF,
          ...getFooterMeta(res, startNs),
        }, 404);
        return;
      }
      const allResponses = await db.listSurveyResponses(survey.id);
      const response = allResponses.find((r) => String(r.id) === responseId) || null;
      if (!response) {
        await ctx.renderModuleView(req, res, 'survey_certificate', {
          survey,
          response: null,
          errorMessage: 'ไม่พบข้อมูลผลการสอบที่ระบุ',
          backUrl,
          backLabel,
          googleFontsHref: GOOGLE_THAI_FONTS_HREF,
          ...getFooterMeta(res, startNs),
        }, 404);
        return;
      }
      const exCfg = (survey.settings && survey.settings.examConfig) || {};
      const certEnabled = Boolean(survey.settings?.certificateOnPass || exCfg.certificateOnPass);
      const eligible = Boolean(
        !response.isDisqualified &&
        response.reviewStatus !== 'pending' &&
        response.isPassed === true &&
        (isAdminRoute || certEnabled)
      );
      if (!eligible) {
        const reason = response.isDisqualified
          ? 'ผลการสอบนี้ถูกตัดสิทธิ์ จึงไม่สามารถออกเกียรติบัตรได้'
          : (response.reviewStatus === 'pending'
            ? 'ยังมีข้อสอบอัตนัยที่รอผู้ดูแลตรวจให้คะแนน'
            : (!certEnabled && !isAdminRoute
              ? 'แบบทดสอบนี้ไม่ได้เปิดใช้งานการออกเกียรติบัตรเมื่อสอบผ่าน'
              : 'ผลการสอบนี้ยังไม่ผ่านเกณฑ์ที่กำหนด'));
        await ctx.renderModuleView(req, res, 'survey_certificate', {
          survey,
          response,
          errorMessage: reason,
          backUrl,
          backLabel,
          googleFontsHref: GOOGLE_THAI_FONTS_HREF,
          ...getFooterMeta(res, startNs),
        }, 403);
        return;
      }
      const themeBundle = buildThemeCssVars(survey.settings?.themeConfig, survey.settings?.themeColor);
      const resolvedLogo = resolveHeaderLogoUrl(themeBundle.theme, survey.settings) || resolveReportLogoUrl(survey, res.locals?.siteBrand || null);
      const issuedDate = response.reviewedAt || response.submittedAt || new Date().toISOString();
      const surveysSettings = await db.getSettings().catch(() => null);
      const actorName = String(res.locals?.currentUser?.username || 'surveys-module');
      const certQr = await ensureCertificateQrRecord({
        req,
        res,
        survey,
        response,
        settings: surveysSettings,
        actor: actorName,
      });
      const rawCertCfg = sanitizeCertificateConfig(surveysSettings?.certificateConfig || DEFAULT_CERTIFICATE_CONFIG);
      const resolvedCertCfg = { ...rawCertCfg };
      if (ctx.signatures) {
        try {
          const s1 = rawCertCfg.signatureId
            ? await ctx.signatures.resolveDataUriById(rawCertCfg.signatureId)
            : (!rawCertCfg.signatureImageUrl && (rawCertCfg.signName || exCfg.certificateSignName)
              ? await ctx.signatures.resolveDefaultForPersonnel(rawCertCfg.signName || exCfg.certificateSignName)
              : null);
          if (s1 && s1.dataUri) {
            resolvedCertCfg.signatureImageUrl = s1.dataUri;
            if (!resolvedCertCfg.signName && s1.personnelName) resolvedCertCfg.signName = s1.personnelName;
            if (!resolvedCertCfg.signRole && s1.position) resolvedCertCfg.signRole = s1.position;
          }
          if (rawCertCfg.showSecondSigner) {
            const s2 = rawCertCfg.secondSignatureId
              ? await ctx.signatures.resolveDataUriById(rawCertCfg.secondSignatureId)
              : (!rawCertCfg.secondSignatureImageUrl && rawCertCfg.secondSignName
                ? await ctx.signatures.resolveDefaultForPersonnel(rawCertCfg.secondSignName)
                : null);
            if (s2 && s2.dataUri) {
              resolvedCertCfg.secondSignatureImageUrl = s2.dataUri;
              if (!resolvedCertCfg.secondSignName && s2.personnelName) resolvedCertCfg.secondSignName = s2.personnelName;
              if (!resolvedCertCfg.secondSignRole && s2.position) resolvedCertCfg.secondSignRole = s2.position;
            }
          }
        } catch {}
      }
      await ctx.renderModuleView(req, res, 'survey_certificate', {
        survey,
        response,
        certTitle: String(survey.title || exCfg.certificateTitle || 'แบบทดสอบวัดผลสัมฤทธิ์').trim(),
        certQr,
        certConfig: resolvedCertCfg,
        certLogoUrl: resolvedLogo,
        certDateThai: `${String(resolvedCertCfg.datePrefix || 'ให้ไว้ ณ').trim()} ${formatThaiDateFull(issuedDate)}`.trim(),
        backUrl,
        backLabel,
        errorMessage: '',
        googleFontsHref: CERTIFICATE_FONTS_HREF,
        ...getFooterMeta(res, startNs),
      });
    } catch (err) {
      res.status(500).type('text/html; charset=utf-8').send(`<h3>เกิดข้อผิดพลาดในการสร้างเกียรติบัตร</h3><p>${err instanceof Error ? err.message : String(err)}</p>`);
    }
  };

  rootRouter.get('/surveys/certificate/:id/:responseId', auth.requireAuth, (req, res) => renderSurveyCertificatePage(req, res, { isAdminRoute: true }));
  rootRouter.get('/saraban/api/surveys/:id/certificate/:responseId', requireApiAuth, (req, res) => renderSurveyCertificatePage(req, res, { isAdminRoute: true }));
  rootRouter.get('/public/survey/:id/certificate/:responseId', (req, res) => renderSurveyCertificatePage(req, res, { isAdminRoute: false, isSubdomain: false }));

  // ─── Question Bank REST APIs (must come BEFORE /saraban/api/surveys/:id) ──
  rootRouter.get('/saraban/api/surveys/question-bank', requireApiAuth, async (req, res) => {
    try {
      const items = await db.listQuestionBank({
        search: req.query?.search,
        category: req.query?.category,
        type: req.query?.type,
        difficulty: req.query?.difficulty,
        tag: req.query?.tag,
      });
      const all = await db.listQuestionBank({});
      const categories = Array.from(new Set(all.map((x) => x.category).filter(Boolean)));
      const tags = Array.from(new Set(all.flatMap((x) => x.tags || []).filter(Boolean)));
      res.json({ ok: true, success: true, items, total: all.length, categories, tags });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/question-bank/parse-text', requireApiAuth, (req, res) => {
    try {
      const rawText = String(req.body?.rawText || '');
      const defaults = req.body?.defaults && typeof req.body.defaults === 'object' ? req.body.defaults : {};
      const items = parseSurveyKingTextQuestions(rawText, defaults);
      res.json({ ok: true, success: true, items, count: items.length });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/question-bank/bulk-import', requireApiAuth, async (req, res) => {
    try {
      const u = res.locals.currentUser;
      const actor = { id: u?.id, name: `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || u?.username || 'ผู้ดูแลระบบ' };
      let items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (items.length === 0 && req.body?.rawText) {
        items = parseSurveyKingTextQuestions(String(req.body.rawText), req.body?.defaults || {});
      }
      if (items.length === 0) {
        res.status(400).json({ ok: false, error: 'ไม่พบข้อสอบที่ต้องการนำเข้า' });
        return;
      }
      const created = await db.bulkImportQuestionBank(items, actor);
      logSurveyAudit(res, 'SURVEY_QB_BULK_IMPORT', null, `นำเข้าข้อสอบเข้าคลังจำนวน ${created.length} ข้อ`);
      res.status(201).json({ ok: true, success: true, count: created.length, items: created });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/question-bank', requireApiAuth, async (req, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      if (!title) {
        res.status(400).json({ ok: false, error: 'กรุณาระบุโจทย์คำถาม' });
        return;
      }
      const u = res.locals.currentUser;
      const actor = { id: u?.id, name: `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || u?.username || 'ผู้ดูแลระบบ' };
      const created = await db.createQuestionBankItem({ ...req.body, title }, actor);
      logSurveyAudit(res, 'SURVEY_QB_CREATE', created?.id ?? null, `เพิ่มข้อสอบเข้าคลัง: ${title.slice(0, 80)}`);
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.put('/saraban/api/surveys/question-bank/:qid', requireApiAuth, async (req, res) => {
    try {
      const updated = await db.updateQuestionBankItem(String(req.params.qid || ''), req.body || {});
      if (!updated) {
        res.status(404).json({ ok: false, error: 'ไม่พบข้อสอบในคลัง' });
        return;
      }
      logSurveyAudit(res, 'SURVEY_QB_UPDATE', updated.id, `แก้ไขข้อสอบในคลัง: ${updated.title.slice(0, 80)}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.delete('/saraban/api/surveys/question-bank/:qid', requireApiAuth, async (req, res) => {
    try {
      const qid = String(req.params.qid || '');
      await db.deleteQuestionBankItem(qid);
      logSurveyAudit(res, 'SURVEY_QB_DELETE', qid, `ลบข้อสอบออกจากคลัง #${qid}`);
      res.json({ ok: true, success: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ─── AI Exam Generator Route (@google/genai + AI Hub fallback) ──
  function getGeminiClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }

  function extractInteractionText(interaction) {
    const directText = String(interaction?.output_text || '').trim();
    if (directText) return directText;
    if (Array.isArray(interaction?.steps)) {
      const stepText = interaction.steps
        .filter((s) => s && s.type === 'model_output' && Array.isArray(s.content))
        .flatMap((s) => s.content)
        .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('')
        .trim();
      if (stepText) return stepText;
    }
    return '';
  }

  function parseAiJsonSafe(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return { questions: [] };
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    let jsonCandidate = fenceMatch && fenceMatch[1] ? fenceMatch[1].trim() : trimmed;
    const firstBrace = jsonCandidate.indexOf('{');
    const lastBrace = jsonCandidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      jsonCandidate = jsonCandidate.slice(firstBrace, lastBrace + 1);
    }
    return JSON.parse(jsonCandidate);
  }

  function normalizeAiDifficulty(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'easy' || s === 'ง่าย') return { code: 'easy', th: 'ง่าย' };
    if (s === 'hard' || s === 'ยาก') return { code: 'hard', th: 'ยาก' };
    if (s === 'mixed' || s === 'ผสม' || s === 'คละ' || s === 'คละระดับ') return { code: 'mixed', th: 'คละระดับ (ง่าย ปานกลาง ยาก)' };
    return { code: 'medium', th: 'ปานกลาง' };
  }

  function normalizeAiQuestionType(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'multiple_choice' || s === 'checkbox') return 'multiple_choice';
    if (s === 'yes_no' || s === 'boolean') return 'yes_no';
    if (s === 'text_short' || s === 'short') return 'text_short';
    if (s === 'mixed') return 'mixed';
    return 'single_choice';
  }

  function matchOptionByToken(opts, rawToken) {
    const tok = String(rawToken ?? '').trim();
    if (!tok || opts.length === 0) return null;
    const exact = opts.find((o) => o.text === tok || o.id === tok);
    if (exact) return exact;
    const normTok = tok.toLowerCase();
    const ci = opts.find((o) => o.text.toLowerCase() === normTok);
    if (ci) return ci;
    const letterMap = { a: 0, b: 1, c: 2, d: 3, e: 4, 'ก': 0, 'ข': 1, 'ค': 2, 'ง': 3, 'จ': 4 };
    const cleanLetter = normTok.replace(/[\.)\s]/g, '');
    if (letterMap[cleanLetter] !== undefined && opts[letterMap[cleanLetter]]) {
      return opts[letterMap[cleanLetter]];
    }
    if (/^\d+$/.test(cleanLetter)) {
      const idx = Number(cleanLetter) - 1;
      if (opts[idx]) return opts[idx];
    }
    const stripped = tok.replace(/^(?:[A-Da-dก-ง]|[1-4])\s*[\.):\-]\s*/, '').trim().toLowerCase();
    if (stripped) {
      const partial = opts.find((o) => o.text.toLowerCase() === stripped || o.text.toLowerCase().includes(stripped));
      if (partial) return partial;
    }
    return null;
  }

  function normalizeGeneratedExamQuestions(rawQuestions, opts) {
    const { topic, category, requestedDiff, requestedType, pointsPerQ } = opts;
    const diffLabelMap = { easy: 'ง่าย', medium: 'ปานกลาง', hard: 'ยาก' };
    const stamp = Date.now();
    return (Array.isArray(rawQuestions) ? rawQuestions : [])
      .map((raw, idx) => {
        const title = String(raw?.title || raw?.question || '').trim();
        if (!title) return null;

        let qType = requestedType === 'mixed'
          ? normalizeAiQuestionType(raw?.type)
          : requestedType;
        if (qType === 'mixed') qType = 'single_choice';

        let itemDiff = requestedDiff.code === 'mixed'
          ? normalizeAiDifficulty(raw?.difficulty).code
          : requestedDiff.code;
        if (itemDiff === 'mixed') itemDiff = 'medium';

        const qId = `q_ai_${stamp}_${idx}_${crypto.randomBytes(2).toString('hex')}`;
        const pts = Number(raw?.points) > 0 ? Number(raw.points) : pointsPerQ;
        const explanation = String(raw?.explanation || '').trim();
        const tags = ['AI', diffLabelMap[itemDiff] || 'ปานกลาง'];

        if (qType === 'yes_no') {
          const ynOpts = [{ id: 'yes', text: 'ใช่' }, { id: 'no', text: 'ไม่ใช่' }];
          const caRaw = String(raw?.correctAnswer || '').trim().toLowerCase();
          const isNo = caRaw === 'ไม่ใช่' || caRaw === 'no' || caRaw === 'false' || caRaw === 'ผิด' || caRaw === 'เท็จ';
          const ansText = isNo ? 'ไม่ใช่' : 'ใช่';
          return {
            id: qId,
            title,
            type: 'yes_no',
            difficulty: itemDiff,
            category: category || topic.slice(0, 80),
            tags,
            options: ynOpts,
            correctOptionId: isNo ? 'no' : 'yes',
            correctOptionIds: [],
            correctAnswer: ansText,
            correctAnswers: [],
            points: pts,
            explanation,
            required: true,
            logicRules: [],
          };
        }

        if (qType === 'text_short') {
          const rawAcc = Array.isArray(raw?.correctAnswers) && raw.correctAnswers.length > 0
            ? raw.correctAnswers
            : (raw?.correctAnswer ? String(raw.correctAnswer).split('|') : []);
          const accepted = rawAcc.map((x) => String(x || '').trim()).filter(Boolean);
          return {
            id: qId,
            title,
            type: 'text_short',
            difficulty: itemDiff,
            category: category || topic.slice(0, 80),
            tags,
            options: [],
            correctOptionId: '',
            correctOptionIds: [],
            correctAnswer: accepted[0] || '',
            correctAnswers: accepted,
            points: pts,
            explanation,
            required: true,
            logicRules: [],
          };
        }

        const rawOpts = Array.isArray(raw?.options)
          ? raw.options.map((o) => (o && typeof o === 'object' ? String(o.text || o.label || o.value || '') : String(o || '')).trim()).filter(Boolean)
          : [];
        while (rawOpts.length < 4) {
          rawOpts.push(`ตัวเลือกที่ ${rawOpts.length + 1}`);
        }
        const optObjs = rawOpts.slice(0, 6).map((txt, oi) => ({
          id: `opt_${oi + 1}`,
          text: txt,
        }));

        if (qType === 'multiple_choice') {
          const rawCorrectList = Array.isArray(raw?.correctAnswers) && raw.correctAnswers.length > 0
            ? raw.correctAnswers
            : (raw?.correctAnswer ? String(raw.correctAnswer).split('|') : []);
          const matchedOpts = [];
          for (const tok of rawCorrectList) {
            const m = matchOptionByToken(optObjs, tok);
            if (m && !matchedOpts.some((x) => x.id === m.id)) matchedOpts.push(m);
          }
          if (matchedOpts.length === 0) matchedOpts.push(optObjs[0]);
          return {
            id: qId,
            title,
            type: 'multiple_choice',
            difficulty: itemDiff,
            category: category || topic.slice(0, 80),
            tags,
            scoreMode: 'exact',
            options: optObjs,
            correctOptionId: '',
            correctOptionIds: matchedOpts.map((m) => m.id),
            correctAnswer: matchedOpts[0].text,
            correctAnswers: matchedOpts.map((m) => m.text),
            points: pts,
            explanation,
            required: true,
            logicRules: [],
          };
        }

        const matchedSingle = matchOptionByToken(optObjs, raw?.correctAnswer) || optObjs[0];
        return {
          id: qId,
          title,
          type: 'single_choice',
          difficulty: itemDiff,
          category: category || topic.slice(0, 80),
          tags,
          options: optObjs,
          correctOptionId: matchedSingle.id,
          correctOptionIds: [],
          correctAnswer: matchedSingle.text,
          correctAnswers: [],
          points: pts,
          explanation,
          required: true,
          logicRules: [],
        };
      })
      .filter(Boolean);
  }

  rootRouter.post('/saraban/api/surveys/ai/generate-exam', requireApiAuth, async (req, res) => {
    try {
      const topic = String(req.body?.topic || '').trim().slice(0, 500);
      const count = Math.max(1, Math.min(30, Math.round(Number(req.body?.count) || 5)));
      const diffInfo = normalizeAiDifficulty(req.body?.difficulty || 'ปานกลาง');
      const requestedType = normalizeAiQuestionType(req.body?.questionType || req.body?.type || 'single_choice');
      const pointsRaw = Number(req.body?.points);
      const pointsPerQ = Number.isFinite(pointsRaw) && pointsRaw > 0 ? Math.min(100, pointsRaw) : 1;
      const instructions = String(req.body?.instructions || '').trim().slice(0, 2000);
      const category = String(req.body?.category || topic).trim().slice(0, 100);
      const saveToBank = Boolean(req.body?.saveToBank);

      if (!topic) {
        res.status(400).json({ ok: false, error: 'กรุณาระบุหัวข้อหรือเนื้อหาสำหรับออกข้อสอบ' });
        return;
      }

      const typeInstruction =
        requestedType === 'multiple_choice'
          ? 'All questions MUST be "multiple_choice" with 4 distinct Thai options and 2-3 correct answers listed in "correctAnswers" (exact matching strings from options).'
          : requestedType === 'yes_no'
            ? 'All questions MUST be "yes_no" (true/false statements in Thai). Use options ["ใช่", "ไม่ใช่"] and set "correctAnswer" to either "ใช่" or "ไม่ใช่".'
            : requestedType === 'text_short'
              ? 'All questions MUST be "text_short" (concise fill-in-the-blank or short-answer questions in Thai). Set "options" to [] and provide 1-3 accepted Thai answers in "correctAnswers" and primary answer in "correctAnswer".'
              : requestedType === 'mixed'
                ? 'Mix question types naturally across "single_choice" (majority), "multiple_choice", "yes_no", and "text_short".'
                : 'All questions MUST be "single_choice" with 4 plausible, distinct choices in Thai and exact matching string in "correctAnswer".';

      const difficultyGuidance =
        diffInfo.code === 'easy'
          ? 'Difficulty "ง่าย" (Easy): foundational recall, clear definitions, direct facts, straightforward wording.'
          : diffInfo.code === 'hard'
            ? 'Difficulty "ยาก" (Hard): scenario-based analysis, application of principles/regulations, subtle distractors, critical thinking.'
            : diffInfo.code === 'mixed'
              ? 'Difficulty "คละระดับ" (Mixed): balance questions across easy ("easy"), medium ("medium"), and hard ("hard"), tagging each question difficulty accurately.'
              : 'Difficulty "ปานกลาง" (Medium): comprehension and practical application with well-crafted plausible distractors.';

      const promptText = `Create ${count} high-quality Thai examination questions on the topic: "${topic}".
${instructions ? `Additional context / requirements from examiner:\n${instructions}\n` : ''}
Requirements:
1. Language: Clear, accurate, professional Thai appropriate for official training / assessment.
2. ${difficultyGuidance}
3. ${typeInstruction}
4. Each question MUST include:
   - title: question stem in Thai (no leading numbering like "1.")
   - type: one of "single_choice", "multiple_choice", "yes_no", "text_short"
   - difficulty: one of "easy", "medium", "hard"
   - options: array of option strings (4 options for choice types, ["ใช่","ไม่ใช่"] for yes_no, [] for text_short)
   - correctAnswer: exact string matching the primary correct option (or "ใช่"/"ไม่ใช่", or primary short answer)
   - correctAnswers: array of exact correct option strings (for multiple_choice or accepted text_short answers; can be [] for single_choice)
   - points: ${pointsPerQ}
   - explanation: concise Thai explanation of why the answer is correct.
Return strictly valid JSON with property "questions" containing exactly ${count} items.`;

      const systemInstruction = 'You are a senior Thai examination expert and instructional designer. Output strictly valid JSON matching the requested schema with accurate Thai terminology and unambiguous answer keys.';

      let parsedData = null;
      let usedModel = 'gemini-helium';
      const ai = getGeminiClient();

      if (ai) {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: promptText,
          system_instruction: systemInstruction,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      type: { type: 'string', enum: ['single_choice', 'multiple_choice', 'yes_no', 'text_short'] },
                      difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                      options: { type: 'array', items: { type: 'string' } },
                      correctAnswer: { type: 'string' },
                      correctAnswers: { type: 'array', items: { type: 'string' } },
                      points: { type: 'number' },
                      explanation: { type: 'string' },
                    },
                    required: ['title', 'type', 'difficulty', 'options', 'correctAnswer', 'points', 'explanation'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        });
        const rawOut = extractInteractionText(interaction);
        parsedData = parseAiJsonSafe(rawOut);
      } else if (ctx.aiHub && typeof ctx.aiHub.isReady === 'function' && ctx.aiHub.isReady()) {
        const hubRes = await ctx.aiHub.generateStructuredJson({
          prompt: promptText,
          systemInstruction,
          schemaHint: '{ "questions": [{ "title": "string", "type": "single_choice|multiple_choice|yes_no|text_short", "difficulty": "easy|medium|hard", "options": ["string"], "correctAnswer": "string", "correctAnswers": ["string"], "points": number, "explanation": "string" }] }',
          maxTokens: 4000,
        });
        parsedData = hubRes?.data || { questions: [] };
        usedModel = hubRes?.model || 'ai-hub';
      } else {
        res.status(503).json({
          ok: false,
          code: 'GEMINI_KEY_MISSING',
          error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ หรือเปิดใช้งาน AI Connected ในตั้งค่าระบบ',
        });
        return;
      }

      const questions = normalizeGeneratedExamQuestions(parsedData?.questions, {
        topic,
        category,
        requestedDiff: diffInfo,
        requestedType,
        pointsPerQ,
      });

      if (questions.length === 0) {
        res.status(502).json({
          ok: false,
          error: 'AI ไม่สามารถสร้างข้อสอบได้ตามรูปแบบที่กำหนด กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      let savedBankItems = [];
      if (saveToBank) {
        const u = res.locals.currentUser;
        const actor = {
          id: u?.id,
          name: `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || u?.username || 'ผู้ดูแลระบบ',
        };
        savedBankItems = await db.bulkImportQuestionBank(questions, actor);
      }

      logSurveyAudit(
        res,
        'SURVEY_AI_GENERATE_EXAM',
        null,
        `AI สร้างข้อสอบเรื่อง "${topic}" จำนวน ${questions.length} ข้อ (ระดับ: ${diffInfo.th}, รูปแบบ: ${requestedType})${saveToBank ? ` + บันทึกลงคลัง ${savedBankItems.length} ข้อ` : ''}`
      );
      res.json({
        ok: true,
        success: true,
        model: usedModel,
        difficulty: diffInfo.th,
        questions,
        savedToBankCount: savedBankItems.length,
        savedBankItems,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถสร้างข้อสอบด้วย AI ได้ในขณะนี้',
      });
    }
  });

  // ─── Surveys Subdomain Settings REST APIs (must come BEFORE /saraban/api/surveys/:id) ──
  rootRouter.get('/saraban/api/surveys/settings', requireApiAuth, requireSettingsPerm, async (_req, res) => {
    try {
      const settings = await db.getSettings(true);
      res.json({ ok: true, success: true, data: settings });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.put('/saraban/api/surveys/settings', requireApiAuth, requireSettingsPerm, async (req, res) => {
    try {
      const saved = await db.saveSettings(req.body || {});
      const changedParts = [];
      if (req.body && req.body.subdomainEnabled !== undefined || req.body?.publicBaseUrl !== undefined) {
        changedParts.push(`Subdomain: ${saved?.subdomainEnabled ? (saved?.subdomainHost || 'เปิด') : 'ปิด'}`);
      }
      if (req.body && req.body.certificateConfig !== undefined) {
        changedParts.push(`E-Certificate Preset: ${saved?.certificateConfig?.presetId || 'custom'}`);
      }
      if (req.body && req.body.reportConfig !== undefined) {
        const tKeys = Object.keys(saved?.reportConfig?.templatesByCategory || {});
        changedParts.push(`Report Designer (${tKeys.length} แม่แบบ)`);
      }
      logSurveyAudit(
        res,
        'SURVEY_UPDATE_SETTINGS',
        null,
        `อัปเดตการตั้งค่าระบบแบบฟอร์มออนไลน์ (${changedParts.join(', ') || 'ทั่วไป'})`
      );
      res.json({ ok: true, success: true, data: saved });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้' });
    }
  });

  // Surveys REST APIs
  rootRouter.get('/saraban/api/surveys', requireApiAuth, async (req, res) => {
    try {
      const [result, workgroups, settings] = await Promise.all([
        db.listSurveysWithStats(),
        getCoreWorkgroups(),
        db.getSettings(true),
      ]);
      const baseUrl = getBaseUrl(req);
      const canManageSettings = canUserManageSettings(res.locals.currentUser);
      res.json({
        ok: true,
        success: true,
        ...result,
        workgroups,
        baseUrl,
        canManageSettings,
        settings: canManageSettings ? settings : {
          subdomainEnabled: Boolean(settings.subdomainEnabled),
          publicBaseUrl: String(settings.publicBaseUrl || ''),
          subdomainHost: String(settings.subdomainHost || ''),
        },
      });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.get('/saraban/api/surveys/:id', async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const survey = await db.getSurveyById(id);
      if (!survey) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบแบบฟอร์มที่ระบุ' });
        return;
      }
      const isAuthed = Boolean(req.session?.logged_in && res.locals.currentUser);
      const data = !isAuthed && survey.settings?.isExamMode ? stripExamAnswerKeys(survey) : survey;
      res.json({ ok: true, success: true, data });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys', requireApiAuth, async (req, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      if (!title) {
        res.status(400).json({ ok: false, success: false, error: 'กรุณาระบุชื่อแบบฟอร์ม' });
        return;
      }
      const u = res.locals.currentUser;
      const displayName = `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || u?.username || 'ผู้ดูแลระบบ';
      const created = await db.createSurvey({ ...req.body, title }, { id: u?.id, name: displayName });
      logSurveyAudit(res, 'SURVEY_CREATE', created?.id ?? null, `สร้างแบบฟอร์ม: ${created?.title || title}`);
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.put('/saraban/api/surveys/:id', requireApiAuth, async (req, res) => {
    try {
      const surveyId = String(req.params.id || '');
      const updated = await db.updateSurvey(surveyId, req.body || {});
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบแบบฟอร์มที่ต้องการแก้ไข' });
        return;
      }
      logSurveyAudit(res, 'SURVEY_UPDATE', updated?.id ?? surveyId, `แก้ไขแบบฟอร์ม: ${updated?.title || surveyId}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.delete('/saraban/api/surveys/:id', requireApiAuth, async (req, res) => {
    try {
      const surveyId = String(req.params.id || '');
      await db.deleteSurvey(surveyId);
      logSurveyAudit(res, 'SURVEY_DELETE', surveyId, `ลบแบบฟอร์ม #${surveyId}`);
      res.json({ ok: true, success: true });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/:id/duplicate', requireApiAuth, async (req, res) => {
    try {
      const sourceId = String(req.params.id || '').trim();
      const u = res.locals.currentUser;
      const displayName = `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || u?.username || 'ผู้ดูแลระบบ';
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const cloned = await db.duplicateSurvey(sourceId, {
        title: body.title,
        status: body.status,
        department: body.department,
        category: body.category,
        description: body.description,
      }, { id: u?.id, name: displayName });
      if (!cloned) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบแบบฟอร์มต้นฉบับที่ต้องการคัดลอก' });
        return;
      }
      logSurveyAudit(res, 'SURVEY_DUPLICATE', cloned.id, `คัดลอกแบบฟอร์มจาก #${sourceId} → ${cloned.title}`);
      res.status(201).json({ ok: true, success: true, data: cloned });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  // ─── SurveyKing Exam Session, Practice Mode, Analytics & Manual Review ─
  rootRouter.post('/saraban/api/surveys/:id/exam-session', async (req, res) => {
    try {
      const survey = await db.getSurveyById(String(req.params.id || ''));
      if (!survey) {
        res.status(404).json({ ok: false, error: 'ไม่พบแบบทดสอบที่ระบุ' });
        return;
      }
      if (survey.status !== 'published') {
        res.status(403).json({ ok: false, error: 'แบบทดสอบนี้ยังไม่เปิดให้เข้าสอบ' });
        return;
      }
      if (survey.settings?.requireLogin && !res.locals.currentUser) {
        res.status(401).json({ ok: false, error: 'กรุณาเข้าสู่ระบบก่อนเริ่มทำข้อสอบ' });
        return;
      }
      const examCfg = normalizeExamConfig(survey.settings);
      const mode = String(req.body?.mode || 'exam') === 'practice' ? 'practice' : 'exam';
      if (mode === 'practice' && !examCfg.allowPracticeMode) {
        res.status(403).json({ ok: false, error: 'แบบทดสอบนี้ไม่ได้เปิดโหมดฝึกทำข้อสอบ' });
        return;
      }
      const bankItems = examCfg.randomDrawEnabled ? await db.listQuestionBank({}) : [];
      const selected = selectExamQuestions(survey, bankItems, {
        forceShuffleQuestions: mode === 'practice' && req.body?.practiceOrder === 'random' ? true : undefined,
      });
      const refs = selected.map((q) => ({
        id: String(q.id),
        bankQuestionId: q.bankQuestionId ? String(q.bankQuestionId) : null,
        points: isExamQuestionScorable(q) ? (Number(q.points) > 0 ? Number(q.points) : 1) : null,
      }));
      const examToken = signExamSessionToken({
        surveyId: survey.id,
        mode,
        refs,
        issuedAt: Date.now(),
      });
      const sanitized = stripExamAnswerKeys(survey, selected);
      res.json({
        ok: true,
        mode,
        examToken,
        questions: sanitized.questions,
        examMeta: sanitized.examMeta,
        serverNow: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/:id/practice-check', async (req, res) => {
    try {
      const survey = await db.getSurveyById(String(req.params.id || ''));
      if (!survey) {
        res.status(404).json({ ok: false, error: 'ไม่พบแบบทดสอบ' });
        return;
      }
      const examCfg = normalizeExamConfig(survey.settings);
      if (!examCfg.isExamMode || !examCfg.allowPracticeMode) {
        res.status(403).json({ ok: false, error: 'ไม่อนุญาตให้ตรวจคำตอบระหว่างทำในโหมดนี้' });
        return;
      }
      const qid = String(req.body?.questionId || '').trim();
      const bankId = String(req.body?.bankQuestionId || (qid.startsWith('qb_') ? qid.slice(3) : '')).trim();
      let q = (survey.questions || []).find((x) => String(x.id) === qid) || null;
      if (!q && bankId) {
        q = await db.getQuestionBankItem(bankId);
      }
      if (!q) {
        res.status(404).json({ ok: false, error: 'ไม่พบคำถามที่ระบุ' });
        return;
      }
      const graded = gradeSingleExamQuestion(q, req.body?.answer);
      res.json({ ok: true, result: graded });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.get('/saraban/api/surveys/:id/exam-analytics', requireApiAuth, async (req, res) => {
    try {
      const survey = await db.getSurveyById(String(req.params.id || ''));
      if (!survey) {
        res.status(404).json({ ok: false, error: 'ไม่พบแบบทดสอบ' });
        return;
      }
      const responses = await db.listSurveyResponses(survey.id);
      const analysis = buildExamItemAnalysis(survey, responses);
      res.json({ ok: true, surveyId: survey.id, ...analysis });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.put('/saraban/api/surveys/:id/responses/:respId/review', requireApiAuth, async (req, res) => {
    try {
      const surveyId = String(req.params.id || '').trim();
      const respId = String(req.params.respId || '').trim();
      const u = res.locals.currentUser;
      const reviewer = {
        username: u?.username || 'admin',
        name: `${u?.first_name || ''} ${u?.last_name || ''}`.trim() || u?.username || 'ผู้ตรวจข้อสอบ',
      };
      const updated = await db.reviewSurveyResponse(surveyId, respId, req.body || {}, reviewer);
      if (!updated) {
        res.status(404).json({ ok: false, error: 'ไม่พบข้อมูลคำตอบที่ต้องการตรวจ' });
        return;
      }
      if (!updated.isDisqualified && updated.reviewStatus !== 'pending' && updated.isPassed === true) {
        const surveyObj = await db.getSurveyById(surveyId).catch(() => null);
        const exCfg = (surveyObj?.settings && surveyObj.settings.examConfig) || {};
        if (surveyObj && (surveyObj.settings?.certificateOnPass || exCfg.certificateOnPass)) {
          const surveysSettings = await db.getSettings().catch(() => null);
          const certQr = await ensureCertificateQrRecord({
            req,
            res,
            survey: surveyObj,
            response: updated,
            settings: surveysSettings,
            actor: reviewer.username || 'surveys-module',
          });
          updated.certificateQr = certQr;
          updated.certificateTitle = String(surveyObj.title || '').trim() || updated.certificateTitle;
        }
      }
      logSurveyAudit(res, 'SURVEY_EXAM_REVIEW', respId, `ตรวจข้อสอบ #${respId} แบบทดสอบ ${surveyId}: ${updated.totalScore}/${updated.maxScore}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.get('/saraban/api/surveys/:id/responses', requireApiAuth, async (req, res) => {
    try {
      const surveyId = String(req.params.id || '');
      const [survey, responses] = await Promise.all([
        db.getSurveyById(surveyId),
        db.listSurveyResponses(surveyId),
      ]);
      const examAnalysis = survey ? buildExamItemAnalysis(survey, responses) : null;
      res.json({ ok: true, success: true, responses, examAnalysis });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  rootRouter.post('/saraban/api/surveys/:id/responses', async (req, res) => {
    try {
      const survey = await db.getSurveyById(String(req.params.id || ''));
      if (!survey) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบแบบฟอร์ม' });
        return;
      }
      if (survey.status !== 'published') {
        res.status(403).json({ ok: false, success: false, error: 'แบบฟอร์มนี้ยังไม่เปิดรับคำตอบ' });
        return;
      }
      if (survey.settings?.requireLogin && !res.locals.currentUser) {
        res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนส่งแบบฟอร์ม' });
        return;
      }
      let verifiedDeliveredQuestions = null;
      if (req.body?.examToken) {
        verifiedDeliveredQuestions = await resolveQuestionsFromExamToken(survey, String(req.body.examToken));
      }
      const u = res.locals.currentUser;
      const created = await db.submitSurveyResponse(survey.id, req.body || {}, {
        ip: req.ip,
        userAgent: String(req.headers['user-agent'] || ''),
        username: u?.username || '',
        verifiedDeliveredQuestions,
      });
      if (created && created.certificateEligible === true) {
        const surveysSettings = await db.getSettings().catch(() => null);
        const certQr = await ensureCertificateQrRecord({
          req,
          res,
          survey,
          response: created,
          settings: surveysSettings,
          actor: u?.username || 'surveys-module',
        });
        created.certificateQr = certQr;
        created.certificateTitle = String(survey.title || '').trim() || created.certificateTitle;
      }
      logSurveyAudit(
        res,
        'SURVEY_RESPONSE_SUBMIT',
        survey.id,
        `ส่งคำตอบแบบฟอร์ม: ${survey.title || survey.id} (โดย ${created?.respondentName || 'ผู้ตอบไม่ระบุชื่อ'})`,
        'guest',
        created?.respondentName || 'ผู้ตอบแบบฟอร์ม'
      );
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      if (err && err.code === 'LOGIC_VALIDATION_FAILED') {
        res.status(400).json({
          ok: false,
          success: false,
          code: 'LOGIC_VALIDATION_FAILED',
          error: err.message || 'คำตอบไม่ผ่านเงื่อนไขการตรวจสอบ',
          validationErrors: err.validationErrors || {},
        });
        return;
      }
      res.status(err?.status || 500).json({
        ok: false,
        success: false,
        error: err instanceof Error ? err.message : 'บันทึกคำตอบไม่สำเร็จ',
      });
    }
  });

  // Protected Surveys Manager Page Routes
  const renderSurveysModule = (expectedDevice) => async (req, res) => {
    const startNs = process.hrtime.bigint();
    const pairedPath = expectedDevice === 'desktop' ? '/m_surveys' : '/surveys';
    if (auth.redirectIfWrongDevice(req, res, expectedDevice, pairedPath)) return;

    const [surveysData, workgroups, questionBank, surveysSettings] = await Promise.all([
      (async () => {
        await store.ensureSynced().catch(() => undefined);
        return db.listSurveysWithStats();
      })(),
      getCoreWorkgroups(),
      db.listQuestionBank({}).catch(() => []),
      db.getSettings(true).catch(() => ({
        subdomainEnabled: false,
        publicBaseUrl: 'https://forms.dpmpry.online',
        subdomainHost: 'forms.dpmpry.online',
        subdomainRootBehavior: 'portal',
        mainFallbackUrl: '',
      })),
    ]);
    const workgroupNames = workgroups.map((g) => g.name);
    const initialCat = String(req.query?.cat || 'all').toLowerCase();
    const initialAction = String(req.query?.action || '').toLowerCase();
    const initialView = String(req.query?.view || 'surveys').toLowerCase();
    const rawStab = String(req.query?.stab || 'subdomain').toLowerCase();
    const initialSettingsTab = (rawStab === 'certificate' || rawStab === 'report') ? rawStab : 'subdomain';
    const rawRcat = String(req.query?.rcat || 'rsvp_acknowledgment').toLowerCase();
    const initialReportCat = REPORT_CATEGORIES.some((c) => c.id === rawRcat) ? rawRcat : 'rsvp_acknowledgment';
    const bootstrapPayload = buildSsoBootstrap(req, res);
    const canManageSettings = canUserManageSettings(res.locals.currentUser);
    const baseUrl = getBaseUrl(req);
    const safeSettings = canManageSettings ? surveysSettings : {
      subdomainEnabled: Boolean(surveysSettings.subdomainEnabled),
      publicBaseUrl: String(surveysSettings.publicBaseUrl || ''),
      subdomainHost: String(surveysSettings.subdomainHost || ''),
    };

    const coreSignatures = ctx.signatures
      ? await ctx.signatures.list({ activeOnly: true }).catch(() => [])
      : [];
    const coreFooterText = getCoreFooterText(res);
    await ctx.renderModuleView(req, res, 'surveys', {
      isMobile: expectedDevice === 'mobile',
      initialCat,
      initialAction,
      initialView,
      initialSettingsTab,
      initialReportCat,
      coreFooterText,
      googleFontsHref: CERTIFICATE_FONTS_HREF,
      surveysSummary: surveysData.summary,
      dbMode: surveysData.mode,
      baseUrl,
      canManageSettings,
      surveysSettingsJson: serializeInlineJson(safeSettings),
      certificatePresetsJson: serializeInlineJson(CERTIFICATE_PRESETS),
      certificateDefaultsJson: serializeInlineJson(DEFAULT_CERTIFICATE_CONFIG),
      reportCategoriesJson: serializeInlineJson(REPORT_CATEGORIES),
      reportBandsJson: serializeInlineJson(REPORT_BAND_ORDER),
      reportToolboxJson: serializeInlineJson(REPORT_TOOLBOX),
      reportTokensJson: serializeInlineJson(REPORT_TOKENS),
      reportFontsJson: serializeInlineJson(REPORT_FONT_OPTIONS),
      reportPresetsJson: serializeInlineJson(REPORT_PRESETS),
      reportDefaultsJson: serializeInlineJson(DEFAULT_REPORT_CONFIG),
      presetLogosJson: serializeInlineJson(PRESET_LOGOS),
      coreSignaturesJson: serializeInlineJson(coreSignatures),
      surveysDataJson: serializeInlineJson(surveysData),
      questionBankJson: serializeInlineJson(questionBank),
      workgroupsJson: serializeInlineJson(workgroups),
      departmentsJson: serializeInlineJson(workgroupNames),
      sarabanBootstrapJson: serializeInlineJson(bootstrapPayload),
      ...getFooterMeta(res, startNs),
    });
  };

  rootRouter.get('/surveys', auth.requireAuth, renderSurveysModule('desktop'));
  rootRouter.get('/m_surveys', auth.requireAuth, renderSurveysModule('mobile'));

  // Public survey viewer (for QR codes, shared links, and subdomain short URLs)
  const renderPublicSurveyPage = async (req, res, opts = {}) => {
    const startNs = process.hrtime.bigint();
    try {
      const id = String(req.params.id || '').trim();
      const survey = await db.getSurveyById(id);
      const settings = await db.getSettings().catch(() => null);
      const isSubdomain = opts.isSubdomain !== undefined ? Boolean(opts.isSubdomain) : isSurveysSubdomainRequest(req, settings);
      const baseUrl = getBaseUrl(req);
      const publicUrlInfo = buildPublicSurveyUrl(id, baseUrl, settings);
      const retryUrl = isSubdomain ? `/${encodeURIComponent(id)}` : `/public/survey/${encodeURIComponent(id)}`;
      const backUrl = isSubdomain ? '/' : '/core';
      const backLabel = isSubdomain ? 'หน้ารวมแบบฟอร์ม' : 'หน้าหลัก EDMS';
      const coreFooterText = getCoreFooterText(res);
      if (!survey) {
        await ctx.renderModuleView(req, res, 'public_survey', {
          isMobile: auth.isEffectiveMobile(req),
          survey: null,
          surveyJson: 'null',
          themeBundle: buildThemeCssVars({}, '#2563eb'),
          resolvedLogoUrl: '',
          coreFooterText,
          googleFontsHref: GOOGLE_THAI_FONTS_HREF,
          isSubdomain,
          retryUrl,
          backUrl,
          backLabel,
          publicUrl: publicUrlInfo.url,
          notFound: true,
          ...getFooterMeta(res, startNs),
        }, 404);
        return;
      }
      await db.incrementSurveyView(survey.id).catch(() => {});
      const themeBundle = buildThemeCssVars(survey.settings?.themeConfig, survey.settings?.themeColor);
      const resolvedLogoUrl = resolveHeaderLogoUrl(themeBundle.theme, survey.settings);
      const isExam = Boolean(survey.settings?.isExamMode);
      const bankCount = isExam && survey.settings?.examConfig?.randomDrawEnabled
        ? (await db.listQuestionBank({}).catch(() => [])).length
        : 0;
      const safeSurveyForClient = isExam ? stripExamAnswerKeys(survey) : survey;
      if (isExam && safeSurveyForClient.examMeta) {
        safeSurveyForClient.examMeta.bankAvailableCount = bankCount;
      }
      const rawPubCertCfg = sanitizeCertificateConfig(settings?.certificateConfig || DEFAULT_CERTIFICATE_CONFIG);
      const resolvedPubCertCfg = { ...rawPubCertCfg };
      if (ctx.signatures) {
        try {
          const exCfgPub = (survey.settings && survey.settings.examConfig) || {};
          const ps1 = rawPubCertCfg.signatureId
            ? await ctx.signatures.resolveDataUriById(rawPubCertCfg.signatureId)
            : (!rawPubCertCfg.signatureImageUrl && (rawPubCertCfg.signName || exCfgPub.certificateSignName)
              ? await ctx.signatures.resolveDefaultForPersonnel(rawPubCertCfg.signName || exCfgPub.certificateSignName)
              : null);
          if (ps1 && ps1.dataUri) {
            resolvedPubCertCfg.signatureImageUrl = ps1.dataUri;
            if (!resolvedPubCertCfg.signName && ps1.personnelName) resolvedPubCertCfg.signName = ps1.personnelName;
            if (!resolvedPubCertCfg.signRole && ps1.position) resolvedPubCertCfg.signRole = ps1.position;
          }
          if (rawPubCertCfg.showSecondSigner) {
            const ps2 = rawPubCertCfg.secondSignatureId
              ? await ctx.signatures.resolveDataUriById(rawPubCertCfg.secondSignatureId)
              : (!rawPubCertCfg.secondSignatureImageUrl && rawPubCertCfg.secondSignName
                ? await ctx.signatures.resolveDefaultForPersonnel(rawPubCertCfg.secondSignName)
                : null);
            if (ps2 && ps2.dataUri) {
              resolvedPubCertCfg.secondSignatureImageUrl = ps2.dataUri;
              if (!resolvedPubCertCfg.secondSignName && ps2.personnelName) resolvedPubCertCfg.secondSignName = ps2.personnelName;
              if (!resolvedPubCertCfg.secondSignRole && ps2.position) resolvedPubCertCfg.secondSignRole = ps2.position;
            }
          }
        } catch {}
      }
      await ctx.renderModuleView(req, res, 'public_survey', {
        isMobile: auth.isEffectiveMobile(req),
        survey: safeSurveyForClient,
        surveyJson: serializeInlineJson(safeSurveyForClient),
        themeBundle,
        resolvedLogoUrl,
        certConfig: resolvedPubCertCfg,
        coreFooterText,
        googleFontsHref: CERTIFICATE_FONTS_HREF,
        isSubdomain,
        retryUrl,
        backUrl,
        backLabel,
        publicUrl: publicUrlInfo.url,
        notFound: false,
        ...getFooterMeta(res, startNs),
      });
    } catch (err) {
      res.status(500).type('text/html; charset=utf-8').send(`<h3>เกิดข้อผิดพลาดในการโหลดแบบฟอร์ม</h3><p>${err instanceof Error ? err.message : String(err)}</p>`);
    }
  };

  const isSampleSurvey = (s) => {
    if (!s || typeof s !== 'object') return false;
    const id = String(s.id || '').trim().toLowerCase();
    return id.startsWith('survey_official_') || Boolean(s.settings?.isSample);
  };

  // Public Survey Portal (shown at https://<subdomainHost>/)
  const renderPublicPortalPage = async (req, res, isSubdomain) => {
    const startNs = process.hrtime.bigint();
    const listRes = await db.listSurveysWithStats().catch(() => ({ surveys: [] }));
    const publishedSurveys = (listRes.surveys || [])
      .filter((s) => s && s.status === 'published' && !isSampleSurvey(s))
      .map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description || '',
        category: s.category || 'general',
        categoryLabel: s.categoryLabel || s.category || 'แบบฟอร์ม',
        department: s.department || '',
        isExamMode: Boolean(s.settings?.isExamMode),
        questionCount: Array.isArray(s.questions) ? s.questions.filter((q) => q && q.type !== 'section' && q.type !== 'section_header').length : 0,
        responseCount: Number(s.responseCount || 0),
        primaryColor: s.settings?.themeConfig?.primaryColor || s.settings?.themeColor || '#2563eb',
        href: isSubdomain ? `/${encodeURIComponent(s.id)}` : `/public/survey/${encodeURIComponent(s.id)}`,
      }));
    await ctx.renderModuleView(req, res, 'public_portal', {
      isSubdomain: Boolean(isSubdomain),
      surveys: publishedSurveys,
      lookupPrefix: isSubdomain ? '/' : '/public/survey/',
      baseUrl: getBaseUrl(req),
      coreFooterText: getCoreFooterText(res),
      googleFontsHref: GOOGLE_THAI_FONTS_HREF,
      ...getFooterMeta(res, startNs),
    });
  };

  // ── Subdomain Short-URL Dispatchers (only active when Host matches configured subdomainHost) ──
  rootRouter.get('/', async (req, res, next) => {
    try {
      const settings = await db.getSettings();
      if (!isSurveysSubdomainRequest(req, settings)) {
        next();
        return;
      }
      if (settings.subdomainRootBehavior === 'redirect_main' && settings.mainFallbackUrl) {
        res.redirect(302, settings.mainFallbackUrl);
        return;
      }
      await renderPublicPortalPage(req, res, true);
    } catch {
      next();
    }
  });

  rootRouter.get('/s/:id', async (req, res, next) => {
    try {
      const settings = await db.getSettings();
      if (!isSurveysSubdomainRequest(req, settings)) {
        next();
        return;
      }
      await renderPublicSurveyPage(req, res, { isSubdomain: true });
    } catch {
      next();
    }
  });

  rootRouter.get('/:id/certificate/:responseId', async (req, res, next) => {
    try {
      const rawSeg = String(req.params.id || '').trim();
      if (!rawSeg || SUBDOMAIN_RESERVED_ROOTS.has(rawSeg.toLowerCase()) || rawSeg.includes('.')) {
        next();
        return;
      }
      const settings = await db.getSettings();
      if (!isSurveysSubdomainRequest(req, settings)) {
        next();
        return;
      }
      await renderSurveyCertificatePage(req, res, { isAdminRoute: false, isSubdomain: true });
    } catch {
      next();
    }
  });

  rootRouter.get('/:id', async (req, res, next) => {
    try {
      const rawSeg = String(req.params.id || '').trim();
      if (!rawSeg || SUBDOMAIN_RESERVED_ROOTS.has(rawSeg.toLowerCase()) || rawSeg.includes('.')) {
        next();
        return;
      }
      const settings = await db.getSettings();
      if (!isSurveysSubdomainRequest(req, settings)) {
        next();
        return;
      }
      await renderPublicSurveyPage(req, res, { isSubdomain: true });
    } catch {
      next();
    }
  });

  // ── Standard Public Survey Routes (always work on main domain & subdomain) ──
  rootRouter.get('/public/survey/:id', (req, res) => renderPublicSurveyPage(req, res));
  rootRouter.get('/saraban/public/survey/:id', (req, res) => renderPublicSurveyPage(req, res));
  rootRouter.get('/saraban/survey/:id', (req, res) => renderPublicSurveyPage(req, res));
  rootRouter.get('/saraban/view/survey/:id', (req, res) => renderPublicSurveyPage(req, res));

  return {
    router,
    rootRouter,
    getCoreSummary: db.getSurveysCoreSummary,
    databaseHooks: {
      ensureSchema: db.ensureSurveysSchemaAfterInstall,
      exportSnapshot: db.exportSurveysDatabaseSnapshot,
      restoreDatabase: db.restoreSurveysDatabase,
      purgeDatabase: db.purgeSurveysDatabase,
    },
    healthCheck: () => ({ ok: true, detail: 'ระบบแบบฟอร์มออนไลน์ v1.6.7 (Core E-Signature Integration, Settings Hub, Subdomain forms.dpmpry.online, Full E-Certificate Designer + Auto QR Generator, SurveyKing Exam, Question Bank, Logic & Theme Engine + Gov Report) active (/surveys)' }),
  };
}
