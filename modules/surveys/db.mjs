import fs from 'fs';
import path from 'path';

const _reloadTag = encodeURIComponent(new URL(import.meta.url).searchParams.get('v') || String(Date.now()));
const [
  { evaluateSurveyLogic, calculateExamScore, countSurveyLogicRules, analyzeSurveyLogic },
  themeDbMod,
] = await Promise.all([
  import(`./logicEngine.mjs?v=${_reloadTag}`),
  import(`./themeEngine.mjs?v=${_reloadTag}`),
]);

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
];

const SURVEY_CATEGORY_LABELS = {
  satisfaction: 'ความพึงพอใจ (ก.พ.ร.)',
  rsvp_acknowledgment: 'แบบตอบรับ & ยืนยัน',
  disaster_readiness: 'ความพร้อมรับมือภัย',
  training_quiz: 'แบบทดสอบ / อบรม',
  general: 'แบบสำรวจทั่วไป',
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
  };
  const surveyObj = {
    id: String(row?.id || ''),
    title: String(row?.title || 'แบบสำรวจไม่มีชื่อ'),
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

function normalizeSurveyResponse(row) {
  const answers = safeJsonParse(row?.answers, {});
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
    totalScore: row?.total_score ?? row?.score ?? null,
    maxScore: row?.maxScore ?? null,
    isPassed: row?.isPassed ?? null,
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
    \`usage_count\` INT DEFAULT 0,
    \`created_by\` VARCHAR(255) DEFAULT 'ระบบกลาง',
    \`created_at\` VARCHAR(50),
    \`updated_at\` VARCHAR(50)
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
    return { data, stats };
  }

  async function purgeSurveysDatabase() {
    if (fs.existsSync(DB_STORE_PATH)) {
      const localDb = readLocalDbStore();
      for (const col of SURVEYS_ONLY_COLLECTIONS) {
        delete localDb[col];
      }
      writeLocalDbStore(localDb);
    }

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
      throw new Error('ข้อมูลฐานข้อมูลของโมดูลแบบสำรวจไม่ถูกต้อง');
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
          await conn.query(
            `INSERT IGNORE INTO survey_responses (id, survey_id, survey_title, respondent_name, respondent_department, respondent_position, respondent_phone, respondent_email, respondent_ip, device_info, time_spent_seconds, total_score, answers, review_status, reviewer_note, reviewed_by, reviewed_at, screen_switch_count, is_disqualified, disqualification_reason, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(r.id), String(r.survey_id || r.surveyId), r.survey_title ?? r.surveyTitle ?? null,
              r.respondent_name ?? r.respondentName ?? null, r.respondent_department ?? r.respondentDepartment ?? null,
              r.respondent_position ?? r.respondentPosition ?? null, r.respondent_phone ?? r.respondentPhone ?? null,
              r.respondent_email ?? r.respondentEmail ?? null, r.respondent_ip ?? r.respondentIp ?? null,
              r.device_info ?? r.deviceInfo ?? null, Number(r.time_spent_seconds ?? r.timeSpentSeconds ?? 0) || 0,
              r.total_score ?? r.score ?? null, typeof r.answers === 'string' ? r.answers : JSON.stringify(r.answers || {}),
              String(r.review_status ?? r.reviewStatus ?? 'pending'), r.reviewer_note ?? r.reviewerNote ?? null,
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
          await conn.query(
            `INSERT IGNORE INTO survey_question_bank (id, title, description, category, tags, type, required, options, matrix_rows, matrix_cols, rating_max, max_score, min_score, correct_answer, points, explanation, usage_count, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(q.id), String(q.title), q.description ?? null, String(q.category || 'general'),
              typeof q.tags === 'string' ? q.tags : JSON.stringify(q.tags || []),
              String(q.type || 'single_choice'), q.required ? 1 : 0,
              typeof q.options === 'string' ? q.options : JSON.stringify(q.options || []),
              typeof q.matrix_rows === 'string' ? q.matrix_rows : JSON.stringify(q.matrix_rows || []),
              typeof q.matrix_cols === 'string' ? q.matrix_cols : JSON.stringify(q.matrix_cols || []),
              Number(q.rating_max ?? 5) || 5, q.max_score ?? null, q.min_score ?? null,
              typeof q.correct_answer === 'string' ? q.correct_answer : JSON.stringify(q.correct_answer ?? null),
              q.points ?? null, q.explanation ?? null, Number(q.usage_count ?? 0) || 0,
              String(q.created_by || 'ระบบกลาง'), q.created_at ?? null, q.updated_at ?? null,
            ]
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
    const surveysWithLogicCount = surveys.filter((s) => (s.logicRulesCount || 0) > 0).length;
    const totalLogicRules = surveys.reduce((acc, s) => acc + (s.logicRulesCount || 0), 0);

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

  async function submitSurveyResponse(surveyId, payload = {}, meta = {}) {
    const survey = await getSurveyById(surveyId);
    if (!survey) return null;

    const rawAnswers = payload.answers && typeof payload.answers === 'object' ? payload.answers : {};
    const logicResult = evaluateSurveyLogic(survey, rawAnswers);

    // Enforce SurveyKing validation logic & dynamic required fields on visible questions only
    const fieldErrors = { ...logicResult.validationErrors };
    const skipRequiredCheck = Boolean(meta?.skipValidation);
    if (!skipRequiredCheck) {
      for (const q of survey.questions || []) {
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
    const examResult = calculateExamScore(survey, answers);
    const totalScore = payload.totalScore !== undefined && payload.totalScore !== null
      ? payload.totalScore
      : examResult.totalScore;
    const nowIso = new Date().toISOString();
    const id = makeShortId('resp');
    const logicMeta = {
      finishTriggered: logicResult.finishTriggered,
      skippedCount: Object.keys(logicResult.skippedByJump || {}).length,
      calculatedKeys: Object.keys(logicResult.calculatedValues || {}),
      redirectUrl: logicResult.redirectUrl,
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
      isPassed: examResult.isPassed,
      answers,
      logicMeta,
      submitted_at: nowIso,
      submittedAt: nowIso,
    };

    const responseExtra = {
      calculatedValues: logicResult.calculatedValues,
      finishTriggered: logicResult.finishTriggered,
      finishMessage: logicResult.finishTriggered?.message || null,
      redirectUrl: logicResult.redirectUrl,
      pipedThankYouTitle: logicResult.pipedThankYouTitle,
      pipedThankYouMessage: logicResult.pipedThankYouMessage,
      maxScore: examResult.maxScore,
      percentage: examResult.percentage ?? null,
      isPassed: examResult.isPassed,
      skippedCount: logicMeta.skippedCount,
    };

    if (ctx.db.isMysqlConfigured() && getSurveysDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `INSERT INTO survey_responses (id, survey_id, survey_title, respondent_name, respondent_department, respondent_position, respondent_phone, respondent_email, respondent_ip, device_info, time_spent_seconds, total_score, answers, submitted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [record.id, record.survey_id, record.survey_title, record.respondent_name, record.respondent_department, record.respondent_position, record.respondent_phone, record.respondent_email, record.respondent_ip, record.device_info, record.time_spent_seconds, record.total_score, JSON.stringify(answers), nowIso]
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

  async function restoreSampleSurveys() {
    const seedPath = path.resolve(moduleDir, 'database', 'data.json');
    if (!fs.existsSync(seedPath)) {
      return { addedSurveys: 0, addedResponses: 0, totalSurveys: 0 };
    }
    const seed = safeJsonParse(fs.readFileSync(seedPath, 'utf8'), {});
    const seedSurveys = Array.isArray(seed?.data?.surveys) ? seed.data.surveys : [];
    const seedResponses = Array.isArray(seed?.data?.survey_responses) ? seed.data.survey_responses : [];

    const db = readLocalDbStore();
    if (!Array.isArray(db.surveys)) db.surveys = [];
    if (!Array.isArray(db.survey_responses)) db.survey_responses = [];

    const existingSurveyIds = new Set(db.surveys.map((s) => String(s?.id || '')));
    const existingRespIds = new Set(db.survey_responses.map((r) => String(r?.id || '')));
    let addedSurveys = 0;
    let addedResponses = 0;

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
    if (addedSurveys > 0 || addedResponses > 0) {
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
      } catch {}
      finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    return { addedSurveys, addedResponses, totalSurveys: db.surveys.length };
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
    updateSurvey,
    deleteSurvey,
    listSurveyResponses,
    submitSurveyResponse,
    restoreSampleSurveys,
    analyzeSurveyLogic,
  };
}
