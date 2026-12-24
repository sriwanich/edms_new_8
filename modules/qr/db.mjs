import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const QR_MYSQL_TABLES = ['qr_codes', 'qr_scan_logs', 'qr_settings'];

const QR_DEFAULT_SETTINGS = {
  subdomainEnabled: false,
  publicBaseUrl: '',
  subdomainHost: '',
  defaultCodeFormat: 'encrypted',
  tokenLength: 18,
  subdomainRootBehavior: 'verify_portal',
  mainFallbackUrl: '',
};

const QR_ALLOWED_MODES = new Set(['redirect', 'verify', 'both']);
const QR_ALLOWED_STATUSES = new Set(['active', 'paused', 'revoked']);
const QR_ALLOWED_CATEGORIES = new Set([
  'document',
  'website',
  'survey',
  'event',
  'vcard',
  'announcement',
  'certificate',
  'other',
]);
const QR_ALLOWED_ECC = new Set(['L', 'M', 'Q', 'H']);
const QR_ALLOWED_LOGOS = new Set(['none', 'ddpm', 'rayong', 'garuda']);

function safeJsonParse(raw, fallback) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function sanitizeHexColor(raw, fallback = '#0f172a') {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

export function sanitizeShortCode(raw) {
  const s = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(s)) return '';
  return s;
}

export function generateShortCode(len = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

const TOKEN_SECRET_KEY = crypto
  .createHash('sha256')
  .update(String(process.env.QR_TOKEN_SECRET || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')))
  .digest();

export function generateEncryptedCode(length = 18, contextHint = '') {
  const targetLen = Math.max(12, Math.min(32, Math.round(Number(length || 18) || 18)));
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', TOKEN_SECRET_KEY, nonce);
  const payload = Buffer.from(`${Date.now().toString(36)}|${String(contextHint || '').slice(0, 24)}|${crypto.randomBytes(8).toString('hex')}`);
  const enc = Buffer.concat([cipher.update(payload), cipher.final(), cipher.getAuthTag()]);
  const token = Buffer.concat([nonce.subarray(0, 4), enc]).toString('base64url').replace(/[^a-zA-Z0-9_-]/g, '');
  if (token.length >= targetLen) {
    return token.slice(0, targetLen);
  }
  return (token + crypto.randomBytes(targetLen).toString('base64url')).slice(0, targetLen);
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
    return { ok: false, error: 'รูปแบบ Subdomain URL ไม่ถูกต้อง (ตัวอย่าง: https://qrcode.dpmpry.online)' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'รองรับเฉพาะโปรโตคอล https:// หรือ http://' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'ไม่อนุญาตให้ระบุชื่อผู้ใช้หรือรหัสผ่านใน URL' };
  }
  const hostname = String(parsed.hostname || '').toLowerCase();
  if (!hostname || hostname.length > 253 || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(hostname)) {
    return { ok: false, error: 'ชื่อโดเมน/Subdomain ไม่ถูกต้อง (ตัวอย่าง: qrcode.dpmpry.online)' };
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

export function sanitizeQrSettings(raw) {
  const obj = safeJsonParse(raw, {});
  const parsedUrl = validateSubdomainBaseUrl(obj?.publicBaseUrl || '');
  const publicBaseUrl = parsedUrl.ok ? parsedUrl.publicBaseUrl : '';
  const subdomainHost = parsedUrl.ok ? parsedUrl.subdomainHost : '';
  const enabled = Boolean(obj?.subdomainEnabled) && Boolean(publicBaseUrl);
  const fmt = String(obj?.defaultCodeFormat || 'encrypted').toLowerCase() === 'short' ? 'short' : 'encrypted';
  const tokenLengthNum = Number(obj?.tokenLength || 18);
  const tokenLength = Number.isFinite(tokenLengthNum) ? Math.max(12, Math.min(32, Math.round(tokenLengthNum))) : 18;
  const rootBehavior = String(obj?.subdomainRootBehavior || 'verify_portal') === 'redirect_main' ? 'redirect_main' : 'verify_portal';
  const checkedFallback = validateSafeTargetUrl(obj?.mainFallbackUrl || '');
  return {
    subdomainEnabled: enabled,
    publicBaseUrl,
    subdomainHost,
    defaultCodeFormat: fmt,
    tokenLength,
    subdomainRootBehavior: rootBehavior,
    mainFallbackUrl: checkedFallback && checkedFallback !== null ? checkedFallback : '',
    updatedAt: String(obj?.updatedAt || ''),
  };
}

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

export function sanitizeQrStyle(raw) {
  const obj = safeJsonParse(raw, {});
  const ec = String(obj?.ecLevel || 'M').toUpperCase();
  const marginNum = Number(obj?.margin);
  const logoPreset = String(obj?.logoPreset || 'none').toLowerCase();
  return {
    fgColor: sanitizeHexColor(obj?.fgColor, '#0f172a'),
    bgColor: sanitizeHexColor(obj?.bgColor, '#ffffff'),
    ecLevel: QR_ALLOWED_ECC.has(ec) ? ec : 'M',
    margin: Number.isFinite(marginNum) ? Math.max(0, Math.min(8, Math.round(marginNum))) : 2,
    caption: String(obj?.caption || '').trim().slice(0, 80),
    logoPreset: QR_ALLOWED_LOGOS.has(logoPreset) ? logoPreset : 'none',
  };
}

export function computeVerifyHash(code, refNumber, issuedAt) {
  return crypto
    .createHash('sha256')
    .update(`EDMS-QR|${String(code || '')}|${String(refNumber || '')}|${String(issuedAt || '')}`)
    .digest('hex')
    .slice(0, 32)
    .toUpperCase();
}

export function evaluateQrAvailability(qr, nowMs = Date.now()) {
  if (!qr) return { state: 'not_found', label: 'ไม่พบรหัส QR', usable: false };
  const status = String(qr.status || 'active').toLowerCase();
  if (status === 'revoked') {
    return { state: 'revoked', label: 'ถูกยกเลิกแล้ว', usable: false };
  }
  if (status === 'paused') {
    return { state: 'paused', label: 'ระงับชั่วคราว', usable: false };
  }
  if (qr.expiresAt) {
    const expMs = Date.parse(String(qr.expiresAt));
    if (Number.isFinite(expMs) && nowMs > expMs) {
      return { state: 'expired', label: 'หมดอายุแล้ว', usable: false };
    }
  }
  const maxScans = Number(qr.maxScans || 0);
  const scanCount = Number(qr.scanCount || 0);
  if (maxScans > 0 && scanCount >= maxScans) {
    return { state: 'limit_reached', label: 'ครบจำนวนสแกนที่กำหนด', usable: false };
  }
  return { state: 'active', label: 'ถูกต้อง · ใช้งานได้', usable: true };
}

export function sanitizeSharedWith(raw, ownerUsername = '') {
  const ownerNorm = String(ownerUsername || '').trim().toLowerCase();
  const parsed = Array.isArray(raw) ? raw : safeJsonParse(raw, []);
  if (!Array.isArray(parsed)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of parsed) {
    const val = typeof entry === 'string'
      ? entry
      : (entry && typeof entry === 'object' ? (entry.username || entry.id || '') : '');
    const norm = String(val || '').trim().toLowerCase().slice(0, 120);
    if (!norm || norm === ownerNorm || /[\x00-\x1f\x7f\s]/.test(norm)) continue;
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
      if (out.length >= 100) break;
    }
  }
  return out;
}

export function computeQrWorkspaceSummary(qrCodes = [], scanLogs = []) {
  const list = Array.isArray(qrCodes) ? qrCodes : [];
  const logs = Array.isArray(scanLogs) ? scanLogs : [];
  const totalScans = list.reduce((s, q) => s + Number(q?.scanCount || 0), 0);
  const totalVerifies = list.reduce((s, q) => s + Number(q?.verifyCount || 0), 0);
  const activeCount = list.filter((q) => q?.effectiveStatus === 'active').length;
  const pausedCount = list.filter((q) => q?.effectiveStatus === 'paused').length;
  const expiredOrLimitCount = list.filter(
    (q) => q?.effectiveStatus === 'expired' || q?.effectiveStatus === 'limit_reached' || q?.effectiveStatus === 'revoked'
  ).length;
  const deviceBreakdown = { mobile: 0, desktop: 0, tablet: 0, bot: 0 };
  for (const lg of logs) {
    const dt = String(lg?.deviceType || 'desktop');
    if (dt in deviceBreakdown) deviceBreakdown[dt] += 1;
    else deviceBreakdown.desktop += 1;
  }
  return {
    totalCount: list.length,
    activeCount,
    pausedCount,
    expiredOrLimitCount,
    totalScans,
    totalVerifies,
    logsCount: logs.length,
    deviceBreakdown,
  };
}

function normalizeQrRow(row) {
  if (!row || typeof row !== 'object') return null;
  const createdAt = String(row.createdAt || new Date().toISOString());
  const refNumber = String(row.refNumber || '').trim();
  const code = String(row.code || '').trim();
  const createdBy = String(row.createdBy || '').trim();
  const sharedWith = sanitizeSharedWith(row.sharedWithJson ?? row.sharedWith, createdBy);
  const item = {
    id: String(row.id || ''),
    code,
    title: String(row.title || '').trim(),
    mode: QR_ALLOWED_MODES.has(String(row.mode || '').toLowerCase()) ? String(row.mode).toLowerCase() : 'both',
    category: QR_ALLOWED_CATEGORIES.has(String(row.category || '').toLowerCase()) ? String(row.category).toLowerCase() : 'document',
    targetUrl: String(row.targetUrl || '').trim(),
    refNumber,
    issuer: String(row.issuer || '').trim(),
    description: String(row.description || '').trim(),
    status: QR_ALLOWED_STATUSES.has(String(row.status || '').toLowerCase()) ? String(row.status).toLowerCase() : 'active',
    expiresAt: String(row.expiresAt || '').trim(),
    maxScans: Math.max(0, Math.round(Number(row.maxScans || 0) || 0)),
    scanCount: Math.max(0, Math.round(Number(row.scanCount || 0) || 0)),
    verifyCount: Math.max(0, Math.round(Number(row.verifyCount || 0) || 0)),
    lastScannedAt: String(row.lastScannedAt || '').trim(),
    verifyHash: String(row.verifyHash || '').trim() || computeVerifyHash(code, refNumber, createdAt),
    style: sanitizeQrStyle(row.styleJson ?? row.style),
    createdBy,
    sharedWith,
    createdAt,
    updatedAt: String(row.updatedAt || createdAt),
  };
  const avail = evaluateQrAvailability(item);
  return {
    ...item,
    effectiveStatus: avail.state,
    effectiveLabel: avail.label,
    isUsable: avail.usable,
  };
}

function normalizeScanLogRow(row) {
  if (!row || typeof row !== 'object') return null;
  return {
    id: String(row.id || ''),
    qrId: String(row.qrId || ''),
    code: String(row.code || ''),
    action: String(row.action || 'redirect'),
    deviceType: String(row.deviceType || 'desktop'),
    browser: String(row.browser || ''),
    refererHost: String(row.refererHost || ''),
    ipHash: String(row.ipHash || ''),
    scannedAt: String(row.scannedAt || ''),
  };
}

export function createQrDb(ctx) {
  const appRoot = ctx.appRoot || process.cwd();
  const STORE_PATH = path.resolve(appRoot, 'uploads', 'qr_store.json');
  const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS \`qr_codes\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`code\` VARCHAR(64) NOT NULL UNIQUE,
  \`title\` VARCHAR(255) NOT NULL,
  \`mode\` VARCHAR(20) NOT NULL DEFAULT 'both',
  \`category\` VARCHAR(60) NOT NULL DEFAULT 'document',
  \`targetUrl\` TEXT NULL,
  \`refNumber\` VARCHAR(120) NULL,
  \`issuer\` VARCHAR(255) NULL,
  \`description\` TEXT NULL,
  \`status\` VARCHAR(20) NOT NULL DEFAULT 'active',
  \`expiresAt\` VARCHAR(40) NULL,
  \`maxScans\` INT NOT NULL DEFAULT 0,
  \`scanCount\` INT NOT NULL DEFAULT 0,
  \`verifyCount\` INT NOT NULL DEFAULT 0,
  \`lastScannedAt\` VARCHAR(40) NULL,
  \`verifyHash\` VARCHAR(64) NULL,
  \`styleJson\` JSON NULL,
  \`createdBy\` VARCHAR(120) NULL,
  \`sharedWithJson\` JSON NULL,
  \`createdAt\` VARCHAR(40) NOT NULL,
  \`updatedAt\` VARCHAR(40) NOT NULL,
  INDEX \`idx_qr_status\` (\`status\`),
  INDEX \`idx_qr_category\` (\`category\`),
  INDEX \`idx_qr_created\` (\`createdAt\`),
  INDEX \`idx_qr_createdBy\` (\`createdBy\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`qr_scan_logs\` (
  \`id\` VARCHAR(64) PRIMARY KEY,
  \`qrId\` VARCHAR(64) NOT NULL,
  \`code\` VARCHAR(64) NOT NULL,
  \`action\` VARCHAR(20) NOT NULL DEFAULT 'redirect',
  \`deviceType\` VARCHAR(20) NOT NULL DEFAULT 'desktop',
  \`browser\` VARCHAR(60) NULL,
  \`refererHost\` VARCHAR(180) NULL,
  \`ipHash\` VARCHAR(64) NULL,
  \`scannedAt\` VARCHAR(40) NOT NULL,
  INDEX \`idx_qrlog_qrId\` (\`qrId\`),
  INDEX \`idx_qrlog_code\` (\`code\`),
  INDEX \`idx_qrlog_scannedAt\` (\`scannedAt\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS \`qr_settings\` (
  \`k\` VARCHAR(64) PRIMARY KEY,
  \`v\` TEXT NULL,
  \`updatedAt\` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

  function readLocalStore() {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
        return {
          qr_codes: Array.isArray(parsed?.qr_codes) ? parsed.qr_codes : [],
          qr_scan_logs: Array.isArray(parsed?.qr_scan_logs) ? parsed.qr_scan_logs : [],
          qr_settings: parsed?.qr_settings && typeof parsed.qr_settings === 'object' ? parsed.qr_settings : { ...QR_DEFAULT_SETTINGS },
        };
      }
    } catch {}
    return { qr_codes: [], qr_scan_logs: [], qr_settings: { ...QR_DEFAULT_SETTINGS } };
  }

  function writeLocalStore(data) {
    const dir = path.dirname(STORE_PATH);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${STORE_PATH}.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify({
      qr_codes: Array.isArray(data?.qr_codes) ? data.qr_codes : [],
      qr_scan_logs: Array.isArray(data?.qr_scan_logs) ? data.qr_scan_logs : [],
      qr_settings: data?.qr_settings && typeof data.qr_settings === 'object' ? data.qr_settings : { ...QR_DEFAULT_SETTINGS },
    }, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  }

  function getDbStatus() {
    const mysql = ctx.store?.getMysqlStatus?.() || { configured: false, connected: false, database: '', host: '', lastError: null };
    const cfg = ctx.db?.getMysqlConfigFromEnv?.() || {};
    const configured = Boolean(mysql.configured || ctx.db?.isMysqlConfigured?.());
    const online = Boolean(mysql.connected);
    return {
      configured,
      online,
      database: mysql.database || cfg.database || 'local_json',
      host: mysql.host || cfg.host || null,
      port: cfg.port || 3306,
      mode: online ? 'unified_mysql' : 'local_json',
      lastError: mysql.lastError || null,
    };
  }

  let _schemaEnsured = false;
  let _schemaPromise = null;

  const QR_COLUMN_MIGRATIONS = [
    { table: 'qr_codes', column: 'mode', sql: "ALTER TABLE `qr_codes` ADD COLUMN `mode` VARCHAR(20) NOT NULL DEFAULT 'both'" },
    { table: 'qr_codes', column: 'category', sql: "ALTER TABLE `qr_codes` ADD COLUMN `category` VARCHAR(60) NOT NULL DEFAULT 'document'" },
    { table: 'qr_codes', column: 'targetUrl', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `targetUrl` TEXT NULL' },
    { table: 'qr_codes', column: 'refNumber', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `refNumber` VARCHAR(120) NULL' },
    { table: 'qr_codes', column: 'issuer', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `issuer` VARCHAR(255) NULL' },
    { table: 'qr_codes', column: 'description', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `description` TEXT NULL' },
    { table: 'qr_codes', column: 'status', sql: "ALTER TABLE `qr_codes` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'active'" },
    { table: 'qr_codes', column: 'expiresAt', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `expiresAt` VARCHAR(40) NULL' },
    { table: 'qr_codes', column: 'maxScans', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `maxScans` INT NOT NULL DEFAULT 0' },
    { table: 'qr_codes', column: 'scanCount', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `scanCount` INT NOT NULL DEFAULT 0' },
    { table: 'qr_codes', column: 'verifyCount', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `verifyCount` INT NOT NULL DEFAULT 0' },
    { table: 'qr_codes', column: 'lastScannedAt', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `lastScannedAt` VARCHAR(40) NULL' },
    { table: 'qr_codes', column: 'verifyHash', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `verifyHash` VARCHAR(64) NULL' },
    { table: 'qr_codes', column: 'styleJson', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `styleJson` JSON NULL' },
    { table: 'qr_codes', column: 'createdBy', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `createdBy` VARCHAR(120) NULL' },
    { table: 'qr_codes', column: 'sharedWithJson', sql: 'ALTER TABLE `qr_codes` ADD COLUMN `sharedWithJson` JSON NULL' },
    { table: 'qr_codes', column: 'createdAt', sql: "ALTER TABLE `qr_codes` ADD COLUMN `createdAt` VARCHAR(40) NOT NULL DEFAULT ''" },
    { table: 'qr_codes', column: 'updatedAt', sql: "ALTER TABLE `qr_codes` ADD COLUMN `updatedAt` VARCHAR(40) NOT NULL DEFAULT ''" },
    { table: 'qr_scan_logs', column: 'action', sql: "ALTER TABLE `qr_scan_logs` ADD COLUMN `action` VARCHAR(20) NOT NULL DEFAULT 'redirect'" },
    { table: 'qr_scan_logs', column: 'deviceType', sql: "ALTER TABLE `qr_scan_logs` ADD COLUMN `deviceType` VARCHAR(20) NOT NULL DEFAULT 'desktop'" },
    { table: 'qr_scan_logs', column: 'browser', sql: 'ALTER TABLE `qr_scan_logs` ADD COLUMN `browser` VARCHAR(60) NULL' },
    { table: 'qr_scan_logs', column: 'refererHost', sql: 'ALTER TABLE `qr_scan_logs` ADD COLUMN `refererHost` VARCHAR(180) NULL' },
    { table: 'qr_scan_logs', column: 'ipHash', sql: 'ALTER TABLE `qr_scan_logs` ADD COLUMN `ipHash` VARCHAR(64) NULL' },
    { table: 'qr_settings', column: 'updatedAt', sql: "ALTER TABLE `qr_settings` ADD COLUMN `updatedAt` VARCHAR(40) NOT NULL DEFAULT ''" },
  ];

  const QR_INDEX_MIGRATIONS = [
    { table: 'qr_codes', index: 'idx_qr_status', sql: 'CREATE INDEX `idx_qr_status` ON `qr_codes` (`status`)' },
    { table: 'qr_codes', index: 'idx_qr_category', sql: 'CREATE INDEX `idx_qr_category` ON `qr_codes` (`category`)' },
    { table: 'qr_codes', index: 'idx_qr_created', sql: 'CREATE INDEX `idx_qr_created` ON `qr_codes` (`createdAt`)' },
    { table: 'qr_codes', index: 'idx_qr_createdBy', sql: 'CREATE INDEX `idx_qr_createdBy` ON `qr_codes` (`createdBy`)' },
    { table: 'qr_scan_logs', index: 'idx_qrlog_qrId', sql: 'CREATE INDEX `idx_qrlog_qrId` ON `qr_scan_logs` (`qrId`)' },
    { table: 'qr_scan_logs', index: 'idx_qrlog_code', sql: 'CREATE INDEX `idx_qrlog_code` ON `qr_scan_logs` (`code`)' },
    { table: 'qr_scan_logs', index: 'idx_qrlog_scannedAt', sql: 'CREATE INDEX `idx_qrlog_scannedAt` ON `qr_scan_logs` (`scannedAt`)' },
  ];

  async function ensureSchema(opts = {}) {
    if (!ctx.db?.isMysqlConfigured?.()) return;
    const schemaPath = path.resolve(ctx.moduleDir || path.join(appRoot, 'modules', 'qr'), 'database', 'schema.sql');
    const rawSql = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf8') : SCHEMA_SQL;
    const statements = rawSql
      .split(';')
      .map((s) => s.replace(/^\s*--[^\r\n]*(?:\r?\n|$)/gm, '').trim())
      .filter((s) => s.length > 0);
    let conn = null;
    try {
      conn = await ctx.db.openMysqlConnection(opts?.bypassCircuitBreaker ? { bypassCircuitBreaker: true } : undefined);
      for (const stmt of statements) {
        const upper = stmt.toUpperCase();
        if (upper.startsWith('SET NAMES') || upper.startsWith('SET FOREIGN_KEY_CHECKS')) continue;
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
      for (const mig of QR_COLUMN_MIGRATIONS) {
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
      for (const idx of QR_INDEX_MIGRATIONS) {
        const idxSet = await getIdx(idx.table);
        if (!idxSet.has(idx.index.toLowerCase())) {
          try {
            await conn.query(idx.sql);
            idxSet.add(idx.index.toLowerCase());
          } catch {}
        }
      }

      _schemaEnsured = true;
    } catch (err) {
      console.warn('[QrDb] ensureSchema warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  async function ensureSchemaOnce() {
    if (_schemaEnsured || !ctx.db?.isMysqlConfigured?.()) return;
    if (!_schemaPromise) {
      _schemaPromise = ensureSchema().finally(() => { _schemaPromise = null; });
    }
    await _schemaPromise;
  }

  let _settingsCache = null;

  async function getSettings(forceFresh = false) {
    if (_settingsCache && !forceFresh) return _settingsCache;
    const status = getDbStatus();
    if (status.online && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchemaOnce();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT `k`, `v`, `updatedAt` FROM `qr_settings`');
        const map = {};
        for (const r of (Array.isArray(rows) ? rows : [])) {
          if (r && r.k) map[String(r.k)] = r.v;
        }
        if (Object.keys(map).length > 0) {
          _settingsCache = sanitizeQrSettings({
            subdomainEnabled: map.subdomainEnabled === 'true' || map.subdomainEnabled === '1',
            publicBaseUrl: map.publicBaseUrl || '',
            defaultCodeFormat: map.defaultCodeFormat || 'encrypted',
            tokenLength: Number(map.tokenLength || 18),
            subdomainRootBehavior: map.subdomainRootBehavior || 'verify_portal',
            mainFallbackUrl: map.mainFallbackUrl || '',
            updatedAt: map.updatedAt || '',
          });
          return _settingsCache;
        }
      } catch (err) {
        console.warn('[QrDb] getSettings MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const local = readLocalStore();
    _settingsCache = sanitizeQrSettings(local.qr_settings);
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
      throw new Error('กรุณาระบุ Subdomain URL ก่อนเปิดใช้งาน (เช่น https://qrcode.dpmpry.online)');
    }
    let mainFallbackUrl = cur.mainFallbackUrl;
    if (input.mainFallbackUrl !== undefined) {
      const checkedFb = validateSafeTargetUrl(input.mainFallbackUrl);
      if (checkedFb === null) {
        throw new Error('URL หน้าหลักปลายทางไม่ถูกต้อง (รองรับเฉพาะ https://, http:// หรือ /path)');
      }
      mainFallbackUrl = checkedFb;
    }

    const updatedAt = new Date().toISOString();
    const nextSettings = sanitizeQrSettings({
      subdomainEnabled: enabledReq,
      publicBaseUrl: checkedUrl.publicBaseUrl,
      defaultCodeFormat: input.defaultCodeFormat !== undefined ? input.defaultCodeFormat : cur.defaultCodeFormat,
      tokenLength: input.tokenLength !== undefined ? input.tokenLength : cur.tokenLength,
      subdomainRootBehavior: input.subdomainRootBehavior !== undefined ? input.subdomainRootBehavior : cur.subdomainRootBehavior,
      mainFallbackUrl,
      updatedAt,
    });

    const local = readLocalStore();
    local.qr_settings = nextSettings;
    writeLocalStore(local);
    _settingsCache = nextSettings;

    const status = getDbStatus();
    if (status.online && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchemaOnce();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const entries = [
          ['subdomainEnabled', nextSettings.subdomainEnabled ? 'true' : 'false'],
          ['publicBaseUrl', nextSettings.publicBaseUrl],
          ['subdomainHost', nextSettings.subdomainHost],
          ['defaultCodeFormat', nextSettings.defaultCodeFormat],
          ['tokenLength', String(nextSettings.tokenLength)],
          ['subdomainRootBehavior', nextSettings.subdomainRootBehavior],
          ['mainFallbackUrl', nextSettings.mainFallbackUrl],
          ['updatedAt', nextSettings.updatedAt],
        ];
        for (const [k, v] of entries) {
          await conn.query(
            'INSERT INTO `qr_settings` (`k`, `v`, `updatedAt`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `v` = VALUES(`v`), `updatedAt` = VALUES(`updatedAt`)',
            [k, String(v ?? ''), updatedAt]
          );
        }
      } catch (err) {
        console.warn('[QrDb] saveSettings MySQL warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    return nextSettings;
  }

  async function getWorkspaceSnapshot() {
    const status = getDbStatus();
    const useMysql = Boolean(status.online && ctx.db?.isMysqlConfigured?.());
    if (useMysql) await ensureSchemaOnce();
    const settings = await getSettings(true);
    let qrCodes = [];
    let scanLogs = [];
    let mode = useMysql ? 'unified_mysql' : 'local_json';

    if (useMysql) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [qRows] = await conn.query('SELECT * FROM `qr_codes` ORDER BY `createdAt` DESC');
        const [lRows] = await conn.query('SELECT * FROM `qr_scan_logs` ORDER BY `scannedAt` DESC LIMIT 200');
        qrCodes = (Array.isArray(qRows) ? qRows : []).map(normalizeQrRow).filter(Boolean);
        scanLogs = (Array.isArray(lRows) ? lRows : []).map(normalizeScanLogRow).filter(Boolean);
      } catch (err) {
        console.warn('[QrDb] MySQL read fallback to JSON:', err instanceof Error ? err.message : String(err));
        mode = 'local_json';
        const local = readLocalStore();
        qrCodes = local.qr_codes.map(normalizeQrRow).filter(Boolean)
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        scanLogs = local.qr_scan_logs.map(normalizeScanLogRow).filter(Boolean)
          .sort((a, b) => String(b.scannedAt).localeCompare(String(a.scannedAt)))
          .slice(0, 200);
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    } else {
      const local = readLocalStore();
      qrCodes = local.qr_codes.map(normalizeQrRow).filter(Boolean)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      scanLogs = local.qr_scan_logs.map(normalizeScanLogRow).filter(Boolean)
        .sort((a, b) => String(b.scannedAt).localeCompare(String(a.scannedAt)))
        .slice(0, 200);
    }

    const summary = computeQrWorkspaceSummary(qrCodes, scanLogs);

    return {
      mode,
      dbStatus: { ...status, mode },
      settings,
      summary,
      qrCodes,
      scanLogs,
    };
  }

  async function getCoreSummary() {
    const snap = await getWorkspaceSnapshot();
    return {
      totalCount: snap.summary.totalCount,
      activeCount: snap.summary.activeCount,
      totalScans: snap.summary.totalScans,
      totalVerifies: snap.summary.totalVerifies,
      subdomainEnabled: Boolean(snap.settings?.subdomainEnabled),
      publicBaseUrl: snap.settings?.publicBaseUrl || '',
      mode: snap.mode,
    };
  }

  async function getQrByCode(rawCode) {
    const code = sanitizeShortCode(rawCode);
    if (!code) return null;
    const status = getDbStatus();
    if (status.online && ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM `qr_codes` WHERE `code` = ? LIMIT 1', [code]);
        if (Array.isArray(rows) && rows.length > 0) return normalizeQrRow(rows[0]);
        return null;
      } catch (err) {
        console.warn('[QrDb] getQrByCode MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const local = readLocalStore();
    const found = local.qr_codes.find((r) => String(r?.code || '') === code);
    return found ? normalizeQrRow(found) : null;
  }

  async function getQrById(rawId) {
    const id = String(rawId || '').trim();
    if (!id) return null;
    const status = getDbStatus();
    if (status.online && ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM `qr_codes` WHERE `id` = ? LIMIT 1', [id]);
        if (Array.isArray(rows) && rows.length > 0) return normalizeQrRow(rows[0]);
        return null;
      } catch (err) {
        console.warn('[QrDb] getQrById MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const local = readLocalStore();
    const found = local.qr_codes.find((r) => String(r?.id || '') === id);
    return found ? normalizeQrRow(found) : null;
  }

  async function createQrCode(input = {}, actor = '') {
    const title = String(input.title || '').trim().slice(0, 255);
    if (!title) throw new Error('กรุณาระบุชื่อรายการ QR Code');

    const modeRaw = String(input.mode || 'both').trim().toLowerCase();
    const mode = QR_ALLOWED_MODES.has(modeRaw) ? modeRaw : 'both';
    const catRaw = String(input.category || 'document').trim().toLowerCase();
    const category = QR_ALLOWED_CATEGORIES.has(catRaw) ? catRaw : 'document';
    const statusRaw = String(input.status || 'active').trim().toLowerCase();
    const status = QR_ALLOWED_STATUSES.has(statusRaw) ? statusRaw : 'active';

    const validatedUrl = validateSafeTargetUrl(input.targetUrl);
    if (validatedUrl === null) {
      throw new Error('URL ปลายทางไม่ถูกต้อง (รองรับเฉพาะ http://, https:// หรือเส้นทางภายในที่ขึ้นต้นด้วย /)');
    }
    if (mode === 'redirect' && !validatedUrl) {
      throw new Error('โหมดเปลี่ยนเส้นทาง (Redirect) ต้องระบุ URL ปลายทาง');
    }

    let code = sanitizeShortCode(input.code);
    if (input.code && !code) {
      throw new Error('รหัสย่อ (Short Code) ต้องประกอบด้วยตัวอักษรภาษาอังกฤษ ตัวเลข ขีดกลาง หรือขีดล่าง ความยาว 3–64 ตัวอักษร');
    }
    if (!code) {
      const curSettings = await getSettings();
      const codeMode = String(input.codeMode || curSettings.defaultCodeFormat || 'encrypted').toLowerCase();
      code = codeMode === 'short'
        ? generateShortCode(8)
        : generateEncryptedCode(curSettings.tokenLength || 18, title);
    }

    const refNumber = String(input.refNumber || '').trim().slice(0, 120);
    const issuer = String(input.issuer || '').trim().slice(0, 255);
    const description = String(input.description || '').trim().slice(0, 3000);
    const expiresAtRaw = String(input.expiresAt || '').trim();
    const expiresAt = expiresAtRaw && Number.isFinite(Date.parse(expiresAtRaw)) ? new Date(expiresAtRaw).toISOString() : '';
    const maxScans = Math.max(0, Math.min(10000000, Math.round(Number(input.maxScans || 0) || 0)));
    const style = sanitizeQrStyle(input.style);
    const nowIso = new Date().toISOString();
    const id = `qr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const verifyHash = computeVerifyHash(code, refNumber, nowIso);
    const createdBy = String(actor || '').trim().slice(0, 120);
    const sharedWith = sanitizeSharedWith(input.sharedWith, createdBy);

    const record = {
      id,
      code,
      title,
      mode,
      category,
      targetUrl: validatedUrl,
      refNumber,
      issuer,
      description,
      status,
      expiresAt,
      maxScans,
      scanCount: 0,
      verifyCount: 0,
      lastScannedAt: '',
      verifyHash,
      styleJson: style,
      createdBy,
      sharedWithJson: sharedWith,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const dbStatus = getDbStatus();
    if (dbStatus.online && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchemaOnce();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [dup] = await conn.query('SELECT id FROM `qr_codes` WHERE `code` = ? LIMIT 1', [code]);
        if (Array.isArray(dup) && dup.length > 0) {
          throw new Error(`รหัสย่อ "${code}" ถูกใช้งานแล้ว กรุณาใช้รหัสอื่น`);
        }
        await conn.query(
          `INSERT INTO \`qr_codes\` (id, code, title, mode, category, targetUrl, refNumber, issuer, description, status, expiresAt, maxScans, scanCount, verifyCount, lastScannedAt, verifyHash, styleJson, createdBy, sharedWithJson, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            record.id, record.code, record.title, record.mode, record.category,
            record.targetUrl, record.refNumber, record.issuer, record.description,
            record.status, record.expiresAt, record.maxScans, 0, 0, '',
            record.verifyHash, JSON.stringify(record.styleJson), record.createdBy,
            JSON.stringify(record.sharedWithJson), record.createdAt, record.updatedAt,
          ]
        );
        return normalizeQrRow(record);
      } catch (err) {
        if (err instanceof Error && err.message.includes('ถูกใช้งานแล้ว')) throw err;
        console.warn('[QrDb] createQrCode MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const local = readLocalStore();
    if (local.qr_codes.some((r) => String(r?.code || '') === code)) {
      throw new Error(`รหัสย่อ "${code}" ถูกใช้งานแล้ว กรุณาใช้รหัสอื่น`);
    }
    local.qr_codes.unshift(record);
    writeLocalStore(local);
    return normalizeQrRow(record);
  }

  async function updateQrCode(rawId, input = {}, opts = {}) {
    const id = String(rawId || '').trim();
    if (!id) throw new Error('ไม่พบรหัสรายการ QR Code');
    const existing = await getQrById(id);
    if (!existing) return null;

    const title = input.title !== undefined ? String(input.title || '').trim().slice(0, 255) : existing.title;
    if (!title) throw new Error('กรุณาระบุชื่อรายการ QR Code');

    const modeRaw = input.mode !== undefined ? String(input.mode || '').trim().toLowerCase() : existing.mode;
    const mode = QR_ALLOWED_MODES.has(modeRaw) ? modeRaw : existing.mode;
    const catRaw = input.category !== undefined ? String(input.category || '').trim().toLowerCase() : existing.category;
    const category = QR_ALLOWED_CATEGORIES.has(catRaw) ? catRaw : existing.category;
    const statusRaw = input.status !== undefined ? String(input.status || '').trim().toLowerCase() : existing.status;
    const status = QR_ALLOWED_STATUSES.has(statusRaw) ? statusRaw : existing.status;

    let targetUrl = existing.targetUrl;
    if (input.targetUrl !== undefined) {
      const checked = validateSafeTargetUrl(input.targetUrl);
      if (checked === null) {
        throw new Error('URL ปลายทางไม่ถูกต้อง (รองรับเฉพาะ http://, https:// หรือเส้นทางภายในที่ขึ้นต้นด้วย /)');
      }
      targetUrl = checked;
    }
    if (mode === 'redirect' && !targetUrl) {
      throw new Error('โหมดเปลี่ยนเส้นทาง (Redirect) ต้องระบุ URL ปลายทาง');
    }

    const refNumber = input.refNumber !== undefined ? String(input.refNumber || '').trim().slice(0, 120) : existing.refNumber;
    const issuer = input.issuer !== undefined ? String(input.issuer || '').trim().slice(0, 255) : existing.issuer;
    const description = input.description !== undefined ? String(input.description || '').trim().slice(0, 3000) : existing.description;
    let expiresAt = existing.expiresAt;
    if (input.expiresAt !== undefined) {
      const rawExp = String(input.expiresAt || '').trim();
      expiresAt = rawExp && Number.isFinite(Date.parse(rawExp)) ? new Date(rawExp).toISOString() : '';
    }
    const maxScans = input.maxScans !== undefined
      ? Math.max(0, Math.min(10000000, Math.round(Number(input.maxScans || 0) || 0)))
      : existing.maxScans;
    const style = input.style !== undefined ? sanitizeQrStyle(input.style) : existing.style;
    const sharedWith = (opts && opts.allowShareUpdate === true && input.sharedWith !== undefined)
      ? sanitizeSharedWith(input.sharedWith, existing.createdBy)
      : sanitizeSharedWith(existing.sharedWith, existing.createdBy);
    const updatedAt = new Date().toISOString();
    const verifyHash = computeVerifyHash(existing.code, refNumber, existing.createdAt);

    const dbStatus = getDbStatus();
    if (dbStatus.online && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchemaOnce();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `UPDATE \`qr_codes\` SET title=?, mode=?, category=?, targetUrl=?, refNumber=?, issuer=?, description=?, status=?, expiresAt=?, maxScans=?, verifyHash=?, styleJson=?, sharedWithJson=?, updatedAt=? WHERE id=?`,
          [title, mode, category, targetUrl, refNumber, issuer, description, status, expiresAt, maxScans, verifyHash, JSON.stringify(style), JSON.stringify(sharedWith), updatedAt, id]
        );
        return normalizeQrRow({
          ...existing, title, mode, category, targetUrl, refNumber, issuer, description, status, expiresAt, maxScans, verifyHash, styleJson: style, sharedWithJson: sharedWith, updatedAt,
        });
      } catch (err) {
        console.warn('[QrDb] updateQrCode MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const local = readLocalStore();
    const idx = local.qr_codes.findIndex((r) => String(r?.id || '') === id);
    if (idx < 0) return null;
    local.qr_codes[idx] = {
      ...local.qr_codes[idx],
      title, mode, category, targetUrl, refNumber, issuer, description, status, expiresAt, maxScans, verifyHash, styleJson: style, sharedWithJson: sharedWith, updatedAt,
    };
    writeLocalStore(local);
    return normalizeQrRow(local.qr_codes[idx]);
  }

  async function updateQrShares(rawId, sharedWithInput) {
    const id = String(rawId || '').trim();
    if (!id) throw new Error('ไม่พบรหัสรายการ QR Code');
    const existing = await getQrById(id);
    if (!existing) return null;
    const sharedWith = sanitizeSharedWith(sharedWithInput, existing.createdBy);
    const updatedAt = new Date().toISOString();

    const dbStatus = getDbStatus();
    if (dbStatus.online && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchemaOnce();
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          'UPDATE `qr_codes` SET sharedWithJson = ?, updatedAt = ? WHERE id = ?',
          [JSON.stringify(sharedWith), updatedAt, id]
        );
        return normalizeQrRow({
          ...existing,
          sharedWithJson: sharedWith,
          updatedAt,
        });
      } catch (err) {
        console.warn('[QrDb] updateQrShares MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const local = readLocalStore();
    const idx = local.qr_codes.findIndex((r) => String(r?.id || '') === id);
    if (idx < 0) return null;
    local.qr_codes[idx] = {
      ...local.qr_codes[idx],
      sharedWithJson: sharedWith,
      updatedAt,
    };
    writeLocalStore(local);
    return normalizeQrRow(local.qr_codes[idx]);
  }

  async function deleteQrCode(rawId) {
    const id = String(rawId || '').trim();
    if (!id) return false;
    const dbStatus = getDbStatus();
    if (dbStatus.online && ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM `qr_scan_logs` WHERE `qrId` = ?', [id]);
        await conn.query('DELETE FROM `qr_codes` WHERE `id` = ?', [id]);
        return true;
      } catch (err) {
        console.warn('[QrDb] deleteQrCode MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const local = readLocalStore();
    local.qr_codes = local.qr_codes.filter((r) => String(r?.id || '') !== id);
    local.qr_scan_logs = local.qr_scan_logs.filter((l) => String(l?.qrId || '') !== id);
    writeLocalStore(local);
    return true;
  }

  async function recordScan(qr, meta = {}) {
    if (!qr || !qr.id) return;
    const action = meta.action === 'verify' ? 'verify' : 'redirect';
    const deviceType = ['mobile', 'tablet', 'desktop', 'bot'].includes(meta.deviceType) ? meta.deviceType : 'desktop';
    const browser = String(meta.browser || '').trim().slice(0, 60);
    const refererHost = String(meta.refererHost || '').trim().slice(0, 180);
    const ipHash = String(meta.ipHash || '').trim().slice(0, 64);
    const scannedAt = new Date().toISOString();
    const logEntry = {
      id: `qrl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      qrId: qr.id,
      code: qr.code,
      action,
      deviceType,
      browser,
      refererHost,
      ipHash,
      scannedAt,
    };

    const dbStatus = getDbStatus();
    if (dbStatus.online && ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        if (action === 'verify') {
          await conn.query('UPDATE `qr_codes` SET `verifyCount` = `verifyCount` + 1, `lastScannedAt` = ? WHERE `id` = ?', [scannedAt, qr.id]);
        } else {
          await conn.query('UPDATE `qr_codes` SET `scanCount` = `scanCount` + 1, `lastScannedAt` = ? WHERE `id` = ?', [scannedAt, qr.id]);
        }
        await conn.query(
          `INSERT INTO \`qr_scan_logs\` (id, qrId, code, action, deviceType, browser, refererHost, ipHash, scannedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [logEntry.id, logEntry.qrId, logEntry.code, logEntry.action, logEntry.deviceType, logEntry.browser, logEntry.refererHost, logEntry.ipHash, logEntry.scannedAt]
        );
        return;
      } catch (err) {
        console.warn('[QrDb] recordScan MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const local = readLocalStore();
    const idx = local.qr_codes.findIndex((r) => String(r?.id || '') === qr.id);
    if (idx >= 0) {
      if (action === 'verify') {
        local.qr_codes[idx].verifyCount = Number(local.qr_codes[idx].verifyCount || 0) + 1;
      } else {
        local.qr_codes[idx].scanCount = Number(local.qr_codes[idx].scanCount || 0) + 1;
      }
      local.qr_codes[idx].lastScannedAt = scannedAt;
    }
    local.qr_scan_logs.unshift(logEntry);
    if (local.qr_scan_logs.length > 2000) {
      local.qr_scan_logs = local.qr_scan_logs.slice(0, 2000);
    }
    writeLocalStore(local);
  }

  async function clearScanLogs(rawQrId, allowedQrIds = null) {
    const qrId = String(rawQrId || '').trim();
    const idList = Array.isArray(allowedQrIds)
      ? Array.from(new Set(allowedQrIds.map((x) => String(x || '').trim()).filter(Boolean)))
      : null;
    if (!qrId && idList && idList.length === 0) {
      return true;
    }

    const dbStatus = getDbStatus();
    if (dbStatus.online && ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        if (qrId) {
          await conn.query('DELETE FROM `qr_scan_logs` WHERE `qrId` = ?', [qrId]);
        } else if (idList && idList.length > 0) {
          const placeholders = idList.map(() => '?').join(',');
          await conn.query(`DELETE FROM \`qr_scan_logs\` WHERE \`qrId\` IN (${placeholders})`, idList);
        } else {
          await conn.query('DELETE FROM `qr_scan_logs`');
        }
        return true;
      } catch (err) {
        console.warn('[QrDb] clearScanLogs MySQL fallback:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const local = readLocalStore();
    if (qrId) {
      local.qr_scan_logs = local.qr_scan_logs.filter((l) => String(l?.qrId || '') !== qrId);
    } else if (idList) {
      const idSet = new Set(idList);
      local.qr_scan_logs = local.qr_scan_logs.filter((l) => !idSet.has(String(l?.qrId || '')));
    } else {
      local.qr_scan_logs = [];
    }
    writeLocalStore(local);
    return true;
  }

  async function exportSnapshot() {
    const snap = await getWorkspaceSnapshot();
    const s = snap.settings || { ...QR_DEFAULT_SETTINGS };
    const settingRows = [
      { k: 'subdomainEnabled', v: s.subdomainEnabled ? 'true' : 'false', updatedAt: s.updatedAt || '' },
      { k: 'publicBaseUrl', v: s.publicBaseUrl || '', updatedAt: s.updatedAt || '' },
      { k: 'subdomainHost', v: s.subdomainHost || '', updatedAt: s.updatedAt || '' },
      { k: 'defaultCodeFormat', v: s.defaultCodeFormat || 'encrypted', updatedAt: s.updatedAt || '' },
      { k: 'tokenLength', v: String(s.tokenLength || 18), updatedAt: s.updatedAt || '' },
      { k: 'subdomainRootBehavior', v: s.subdomainRootBehavior || 'verify_portal', updatedAt: s.updatedAt || '' },
      { k: 'mainFallbackUrl', v: s.mainFallbackUrl || '', updatedAt: s.updatedAt || '' },
    ];
    return {
      format: 'edms-module-db',
      moduleId: 'qr',
      version: '1.2.0',
      exportedAt: new Date().toISOString(),
      stats: {
        qr_codes: snap.qrCodes.length,
        qr_scan_logs: snap.scanLogs.length,
        qr_settings: settingRows.length,
      },
      data: {
        qr_codes: snap.qrCodes.map((q) => ({
          id: q.id,
          code: q.code,
          title: q.title,
          mode: q.mode,
          category: q.category,
          targetUrl: q.targetUrl,
          refNumber: q.refNumber,
          issuer: q.issuer,
          description: q.description,
          status: q.status,
          expiresAt: q.expiresAt,
          maxScans: q.maxScans,
          scanCount: q.scanCount,
          verifyCount: q.verifyCount,
          lastScannedAt: q.lastScannedAt,
          verifyHash: q.verifyHash,
          styleJson: q.style,
          createdBy: q.createdBy,
          sharedWithJson: q.sharedWith,
          createdAt: q.createdAt,
          updatedAt: q.updatedAt,
        })),
        qr_scan_logs: snap.scanLogs,
        qr_settings: settingRows,
      },
    };
  }

  async function restoreDatabase(snapshot, opts = {}) {
    const data = snapshot && typeof snapshot === 'object' ? snapshot : {};
    const qList = Array.isArray(data.qr_codes) ? data.qr_codes : [];
    const lList = Array.isArray(data.qr_scan_logs) ? data.qr_scan_logs : [];
    const sRaw = data.qr_settings;
    let restoredSettings = { ...QR_DEFAULT_SETTINGS };
    if (Array.isArray(sRaw)) {
      const m = {};
      for (const row of sRaw) {
        if (row && row.k) m[String(row.k)] = row.v;
      }
      restoredSettings = sanitizeQrSettings({
        subdomainEnabled: m.subdomainEnabled === 'true' || m.subdomainEnabled === '1',
        publicBaseUrl: m.publicBaseUrl || '',
        defaultCodeFormat: m.defaultCodeFormat || 'encrypted',
        tokenLength: Number(m.tokenLength || 18),
        subdomainRootBehavior: m.subdomainRootBehavior || 'verify_portal',
        mainFallbackUrl: m.mainFallbackUrl || '',
        updatedAt: m.updatedAt || '',
      });
    } else if (sRaw && typeof sRaw === 'object') {
      restoredSettings = sanitizeQrSettings(sRaw);
    }

    writeLocalStore({ qr_codes: qList, qr_scan_logs: lList, qr_settings: restoredSettings });
    _settingsCache = restoredSettings;

    if (opts?.setupMysql !== false && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchema({ bypassCircuitBreaker: true });
      if (qList.length > 0 || lList.length > 0 || restoredSettings.publicBaseUrl || restoredSettings.subdomainEnabled) {
        let conn = null;
        try {
          conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
          for (const q of qList) {
            if (!q?.id || !q?.code) continue;
            await conn.query(
              `INSERT IGNORE INTO \`qr_codes\` (id, code, title, mode, category, targetUrl, refNumber, issuer, description, status, expiresAt, maxScans, scanCount, verifyCount, lastScannedAt, verifyHash, styleJson, createdBy, sharedWithJson, createdAt, updatedAt)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                String(q.id), String(q.code), String(q.title || ''), String(q.mode || 'both'),
                String(q.category || 'document'), String(q.targetUrl || ''), String(q.refNumber || ''),
                String(q.issuer || ''), String(q.description || ''), String(q.status || 'active'),
                String(q.expiresAt || ''), Number(q.maxScans || 0), Number(q.scanCount || 0),
                Number(q.verifyCount || 0), String(q.lastScannedAt || ''), String(q.verifyHash || ''),
                JSON.stringify(sanitizeQrStyle(q.styleJson ?? q.style)), String(q.createdBy || ''),
                JSON.stringify(sanitizeSharedWith(q.sharedWithJson ?? q.sharedWith, q.createdBy)),
                String(q.createdAt || new Date().toISOString()), String(q.updatedAt || new Date().toISOString()),
              ]
            );
          }
          for (const l of lList) {
            if (!l?.id || !l?.qrId) continue;
            await conn.query(
              `INSERT IGNORE INTO \`qr_scan_logs\` (id, qrId, code, action, deviceType, browser, refererHost, ipHash, scannedAt)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                String(l.id), String(l.qrId), String(l.code || ''), String(l.action || 'redirect'),
                String(l.deviceType || 'desktop'), String(l.browser || ''), String(l.refererHost || ''),
                String(l.ipHash || ''), String(l.scannedAt || new Date().toISOString()),
              ]
            );
          }
          const sUpdatedAt = restoredSettings.updatedAt || new Date().toISOString();
          const sEntries = [
            ['subdomainEnabled', restoredSettings.subdomainEnabled ? 'true' : 'false'],
            ['publicBaseUrl', restoredSettings.publicBaseUrl],
            ['subdomainHost', restoredSettings.subdomainHost],
            ['defaultCodeFormat', restoredSettings.defaultCodeFormat],
            ['tokenLength', String(restoredSettings.tokenLength)],
            ['subdomainRootBehavior', restoredSettings.subdomainRootBehavior],
            ['mainFallbackUrl', restoredSettings.mainFallbackUrl],
            ['updatedAt', sUpdatedAt],
          ];
          for (const [k, v] of sEntries) {
            await conn.query(
              'INSERT INTO `qr_settings` (`k`, `v`, `updatedAt`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `v` = VALUES(`v`), `updatedAt` = VALUES(`updatedAt`)',
              [k, String(v ?? ''), sUpdatedAt]
            );
          }
        } catch (err) {
          console.warn('[QrDb] restoreDatabase MySQL warning:', err instanceof Error ? err.message : String(err));
        } finally {
          if (conn) await conn.end().catch(() => {});
        }
      }
    }
    return { qr_codes: qList.length, qr_scan_logs: lList.length, qr_settings: 1 };
  }

  async function purgeDatabase() {
    _schemaEnsured = false;
    _settingsCache = null;
    try {
      if (fs.existsSync(STORE_PATH)) fs.unlinkSync(STORE_PATH);
    } catch {}
    if (ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
        for (const tbl of QR_MYSQL_TABLES) {
          await conn.query(`DROP TABLE IF EXISTS \`${tbl}\``).catch(() => {});
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[QrDb] purgeDatabase MySQL warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
  }

  return {
    getDbStatus,
    ensureSchema,
    getSettings,
    saveSettings,
    getWorkspaceSnapshot,
    getCoreSummary,
    getQrByCode,
    getQrById,
    createQrCode,
    updateQrCode,
    updateQrShares,
    deleteQrCode,
    recordScan,
    clearScanLogs,
    exportSnapshot,
    restoreDatabase,
    purgeDatabase,
  };
}
