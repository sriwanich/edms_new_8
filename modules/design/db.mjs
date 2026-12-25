import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_DESIGN_TEMPLATES } from './seedTemplates.mjs';

export const DESIGN_MYSQL_TABLES = [
  'design_workspaces',
  'design_folders',
  'design_projects',
  'design_document_permissions',
  'design_document_invitations',
  'design_document_comments',
  'design_document_activity_logs',
  'design_versions',
  'design_templates',
  'design_assets',
  'design_brand_kits',
  'design_fonts',
];

const DESIGN_COLUMN_MIGRATIONS = [
  { table: 'design_workspaces', column: 'is_default', sql: 'ALTER TABLE `design_workspaces` ADD COLUMN `is_default` TINYINT(1) NOT NULL DEFAULT 1' },
  { table: 'design_folders', column: 'workspace_id', sql: 'ALTER TABLE `design_folders` ADD COLUMN `workspace_id` VARCHAR(80) NULL' },
  { table: 'design_folders', column: 'color', sql: "ALTER TABLE `design_folders` ADD COLUMN `color` VARCHAR(32) NOT NULL DEFAULT '#18181b'" },
  { table: 'design_folders', column: 'owner_id', sql: "ALTER TABLE `design_folders` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system'" },
  { table: 'design_projects', column: 'workspace_id', sql: 'ALTER TABLE `design_projects` ADD COLUMN `workspace_id` VARCHAR(80) NULL' },
  { table: 'design_projects', column: 'unit', sql: "ALTER TABLE `design_projects` ADD COLUMN `unit` VARCHAR(16) NOT NULL DEFAULT 'px'" },
  { table: 'design_projects', column: 'background', sql: "ALTER TABLE `design_projects` ADD COLUMN `background` VARCHAR(255) NOT NULL DEFAULT '#ffffff'" },
  { table: 'design_projects', column: 'thumbnail', sql: 'ALTER TABLE `design_projects` ADD COLUMN `thumbnail` LONGTEXT NULL' },
  { table: 'design_projects', column: 'folder_id', sql: 'ALTER TABLE `design_projects` ADD COLUMN `folder_id` VARCHAR(80) NULL' },
  { table: 'design_projects', column: 'access_mode', sql: "ALTER TABLE `design_projects` ADD COLUMN `access_mode` VARCHAR(32) NOT NULL DEFAULT 'private'" },
  { table: 'design_projects', column: 'link_token_hash', sql: 'ALTER TABLE `design_projects` ADD COLUMN `link_token_hash` CHAR(64) NULL' },
  { table: 'design_projects', column: 'is_favorite', sql: 'ALTER TABLE `design_projects` ADD COLUMN `is_favorite` TINYINT(1) NOT NULL DEFAULT 0' },
  { table: 'design_projects', column: 'is_archived', sql: 'ALTER TABLE `design_projects` ADD COLUMN `is_archived` TINYINT(1) NOT NULL DEFAULT 0' },
  { table: 'design_projects', column: 'archived_at', sql: 'ALTER TABLE `design_projects` ADD COLUMN `archived_at` DATETIME NULL' },
  { table: 'design_projects', column: 'is_deleted', sql: 'ALTER TABLE `design_projects` ADD COLUMN `is_deleted` TINYINT(1) NOT NULL DEFAULT 0' },
  { table: 'design_projects', column: 'deleted_at', sql: 'ALTER TABLE `design_projects` ADD COLUMN `deleted_at` DATETIME NULL' },
  { table: 'design_projects', column: 'owner_id', sql: "ALTER TABLE `design_projects` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system'" },
  { table: 'design_projects', column: 'owner_name', sql: "ALTER TABLE `design_projects` ADD COLUMN `owner_name` VARCHAR(255) NOT NULL DEFAULT 'System'" },
  { table: 'design_projects', column: 'updated_by', sql: "ALTER TABLE `design_projects` ADD COLUMN `updated_by` VARCHAR(255) NOT NULL DEFAULT 'System'" },
  { table: 'design_projects', column: 'version_num', sql: 'ALTER TABLE `design_projects` ADD COLUMN `version_num` INT NOT NULL DEFAULT 1' },
  { table: 'design_projects', column: 'review_status', sql: "ALTER TABLE `design_projects` ADD COLUMN `review_status` VARCHAR(32) NOT NULL DEFAULT 'draft'" },
  { table: 'design_projects', column: 'review_note', sql: 'ALTER TABLE `design_projects` ADD COLUMN `review_note` VARCHAR(500) NULL' },
  { table: 'design_projects', column: 'reviewed_by', sql: 'ALTER TABLE `design_projects` ADD COLUMN `reviewed_by` VARCHAR(120) NULL' },
  { table: 'design_projects', column: 'reviewed_at', sql: 'ALTER TABLE `design_projects` ADD COLUMN `reviewed_at` DATETIME NULL' },
  { table: 'design_document_permissions', column: 'user_email', sql: 'ALTER TABLE `design_document_permissions` ADD COLUMN `user_email` VARCHAR(255) NULL' },
  { table: 'design_document_permissions', column: 'user_name', sql: "ALTER TABLE `design_document_permissions` ADD COLUMN `user_name` VARCHAR(255) NOT NULL DEFAULT ''" },
  { table: 'design_document_invitations', column: 'recipient_user_id', sql: 'ALTER TABLE `design_document_invitations` ADD COLUMN `recipient_user_id` VARCHAR(120) NULL' },
  { table: 'design_document_invitations', column: 'message', sql: "ALTER TABLE `design_document_invitations` ADD COLUMN `message` VARCHAR(500) NOT NULL DEFAULT ''" },
  { table: 'design_document_invitations', column: 'expires_at', sql: 'ALTER TABLE `design_document_invitations` ADD COLUMN `expires_at` DATETIME NULL' },
  { table: 'design_document_invitations', column: 'responded_at', sql: 'ALTER TABLE `design_document_invitations` ADD COLUMN `responded_at` DATETIME NULL' },
  { table: 'design_document_comments', column: 'parent_comment_id', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `parent_comment_id` VARCHAR(80) NULL' },
  { table: 'design_document_comments', column: 'object_id', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `object_id` VARCHAR(120) NULL' },
  { table: 'design_document_comments', column: 'mentions_json', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `mentions_json` TEXT NULL' },
  { table: 'design_document_comments', column: 'is_resolved', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `is_resolved` TINYINT(1) NOT NULL DEFAULT 0' },
  { table: 'design_document_comments', column: 'resolved_by_id', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `resolved_by_id` VARCHAR(120) NULL' },
  { table: 'design_document_comments', column: 'resolved_by_name', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `resolved_by_name` VARCHAR(255) NULL' },
  { table: 'design_document_comments', column: 'resolved_at', sql: 'ALTER TABLE `design_document_comments` ADD COLUMN `resolved_at` DATETIME NULL' },
  { table: 'design_versions', column: 'diff_summary', sql: 'ALTER TABLE `design_versions` ADD COLUMN `diff_summary` TEXT NULL' },
  { table: 'design_versions', column: 'created_by_id', sql: "ALTER TABLE `design_versions` ADD COLUMN `created_by_id` VARCHAR(120) NOT NULL DEFAULT 'system'" },
  { table: 'design_versions', column: 'created_by', sql: "ALTER TABLE `design_versions` ADD COLUMN `created_by` VARCHAR(255) NOT NULL DEFAULT 'System'" },
  { table: 'design_templates', column: 'description', sql: "ALTER TABLE `design_templates` ADD COLUMN `description` VARCHAR(500) NOT NULL DEFAULT ''" },
  { table: 'design_templates', column: 'scope', sql: "ALTER TABLE `design_templates` ADD COLUMN `scope` VARCHAR(32) NOT NULL DEFAULT 'organization'" },
  { table: 'design_templates', column: 'owner_id', sql: "ALTER TABLE `design_templates` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system'" },
  { table: 'design_templates', column: 'unit', sql: "ALTER TABLE `design_templates` ADD COLUMN `unit` VARCHAR(16) NOT NULL DEFAULT 'px'" },
  { table: 'design_templates', column: 'is_builtin', sql: 'ALTER TABLE `design_templates` ADD COLUMN `is_builtin` TINYINT(1) NOT NULL DEFAULT 0' },
  { table: 'design_templates', column: 'created_by', sql: "ALTER TABLE `design_templates` ADD COLUMN `created_by` VARCHAR(120) NOT NULL DEFAULT 'system'" },
  { table: 'design_templates', column: 'updated_at', sql: 'ALTER TABLE `design_templates` ADD COLUMN `updated_at` DATETIME NULL' },
  { table: 'design_assets', column: 'owner_id', sql: "ALTER TABLE `design_assets` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system'" },
];

const DESIGN_INDEX_MIGRATIONS = [
  { table: 'design_workspaces', index: 'idx_design_ws_owner', sql: 'CREATE INDEX `idx_design_ws_owner` ON `design_workspaces` (`owner_user_id`)' },
  { table: 'design_folders', index: 'idx_design_folders_owner', sql: 'CREATE INDEX `idx_design_folders_owner` ON `design_folders` (`owner_id`)' },
  { table: 'design_folders', index: 'idx_design_folders_ws', sql: 'CREATE INDEX `idx_design_folders_ws` ON `design_folders` (`workspace_id`)' },
  { table: 'design_projects', index: 'idx_design_projects_folder', sql: 'CREATE INDEX `idx_design_projects_folder` ON `design_projects` (`folder_id`)' },
  { table: 'design_projects', index: 'idx_design_projects_owner', sql: 'CREATE INDEX `idx_design_projects_owner` ON `design_projects` (`owner_id`)' },
  { table: 'design_projects', index: 'idx_design_projects_ws', sql: 'CREATE INDEX `idx_design_projects_ws` ON `design_projects` (`workspace_id`)' },
  { table: 'design_projects', index: 'idx_design_projects_access', sql: 'CREATE INDEX `idx_design_projects_access` ON `design_projects` (`access_mode`)' },
  { table: 'design_projects', index: 'idx_design_projects_review', sql: 'CREATE INDEX `idx_design_projects_review` ON `design_projects` (`review_status`)' },
  { table: 'design_projects', index: 'idx_design_projects_archived', sql: 'CREATE INDEX `idx_design_projects_archived` ON `design_projects` (`is_archived`)' },
  { table: 'design_projects', index: 'idx_design_projects_deleted', sql: 'CREATE INDEX `idx_design_projects_deleted` ON `design_projects` (`is_deleted`)' },
  { table: 'design_projects', index: 'idx_design_projects_updated', sql: 'CREATE INDEX `idx_design_projects_updated` ON `design_projects` (`updated_at`)' },
  { table: 'design_document_permissions', index: 'idx_design_perm_doc', sql: 'CREATE INDEX `idx_design_perm_doc` ON `design_document_permissions` (`document_id`)' },
  { table: 'design_document_permissions', index: 'idx_design_perm_user', sql: 'CREATE INDEX `idx_design_perm_user` ON `design_document_permissions` (`user_id`)' },
  { table: 'design_document_invitations', index: 'idx_design_inv_doc', sql: 'CREATE INDEX `idx_design_inv_doc` ON `design_document_invitations` (`document_id`)' },
  { table: 'design_document_invitations', index: 'idx_design_inv_recipient', sql: 'CREATE INDEX `idx_design_inv_recipient` ON `design_document_invitations` (`recipient_user_id`)' },
  { table: 'design_document_invitations', index: 'idx_design_inv_email', sql: 'CREATE INDEX `idx_design_inv_email` ON `design_document_invitations` (`recipient_email`)' },
  { table: 'design_document_invitations', index: 'idx_design_inv_token_hash', sql: 'CREATE INDEX `idx_design_inv_token_hash` ON `design_document_invitations` (`token_hash`)' },
  { table: 'design_document_invitations', index: 'idx_design_inv_status', sql: 'CREATE INDEX `idx_design_inv_status` ON `design_document_invitations` (`status`)' },
  { table: 'design_document_comments', index: 'idx_design_comments_doc', sql: 'CREATE INDEX `idx_design_comments_doc` ON `design_document_comments` (`document_id`)' },
  { table: 'design_document_comments', index: 'idx_design_comments_parent', sql: 'CREATE INDEX `idx_design_comments_parent` ON `design_document_comments` (`parent_comment_id`)' },
  { table: 'design_document_comments', index: 'idx_design_comments_object', sql: 'CREATE INDEX `idx_design_comments_object` ON `design_document_comments` (`object_id`)' },
  { table: 'design_document_activity_logs', index: 'idx_design_activity_doc', sql: 'CREATE INDEX `idx_design_activity_doc` ON `design_document_activity_logs` (`document_id`)' },
  { table: 'design_document_activity_logs', index: 'idx_design_activity_actor', sql: 'CREATE INDEX `idx_design_activity_actor` ON `design_document_activity_logs` (`actor_user_id`)' },
  { table: 'design_document_activity_logs', index: 'idx_design_activity_created', sql: 'CREATE INDEX `idx_design_activity_created` ON `design_document_activity_logs` (`created_at`)' },
  { table: 'design_versions', index: 'idx_design_versions_project', sql: 'CREATE INDEX `idx_design_versions_project` ON `design_versions` (`project_id`)' },
  { table: 'design_versions', index: 'idx_design_versions_num', sql: 'CREATE INDEX `idx_design_versions_num` ON `design_versions` (`version_num`)' },
  { table: 'design_templates', index: 'idx_design_templates_cat', sql: 'CREATE INDEX `idx_design_templates_cat` ON `design_templates` (`category`)' },
  { table: 'design_templates', index: 'idx_design_templates_scope', sql: 'CREATE INDEX `idx_design_templates_scope` ON `design_templates` (`scope`)' },
  { table: 'design_templates', index: 'idx_design_templates_owner', sql: 'CREATE INDEX `idx_design_templates_owner` ON `design_templates` (`owner_id`)' },
  { table: 'design_assets', index: 'idx_design_assets_owner', sql: 'CREATE INDEX `idx_design_assets_owner` ON `design_assets` (`owner_id`)' },
  { table: 'design_brand_kits', index: 'idx_design_bk_scope', sql: 'CREATE INDEX `idx_design_bk_scope` ON `design_brand_kits` (`scope`)' },
  { table: 'design_brand_kits', index: 'idx_design_bk_owner', sql: 'CREATE INDEX `idx_design_bk_owner` ON `design_brand_kits` (`owner_id`)' },
  { table: 'design_fonts', index: 'idx_design_fonts_family', sql: 'CREATE INDEX `idx_design_fonts_family` ON `design_fonts` (`family`)' },
  { table: 'design_fonts', index: 'idx_design_fonts_scope', sql: 'CREATE INDEX `idx_design_fonts_scope` ON `design_fonts` (`scope`)' },
  { table: 'design_fonts', index: 'idx_design_fonts_owner', sql: 'CREATE INDEX `idx_design_fonts_owner` ON `design_fonts` (`owner_id`)' },
];

function toMysqlDateTime(val, fallbackNull = true) {
  if (val === null || val === undefined || val === '') {
    return fallbackNull ? null : new Date().toISOString().slice(0, 19).replace('T', ' ');
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) {
    return fallbackNull ? null : new Date().toISOString().slice(0, 19).replace('T', ' ');
  }
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

export const VALID_ROLES = ['viewer', 'commenter', 'editor', 'owner'];
export const SHAREABLE_ROLES = ['viewer', 'commenter', 'editor'];
export const VALID_ACCESS_MODES = ['private', 'link_view', 'link_comment', 'link_edit'];
export const VALID_REVIEW_STATUSES = ['draft', 'in_review', 'approved', 'changes_requested'];

const ROLE_RANK = {
  viewer: 1,
  commenter: 2,
  editor: 3,
  owner: 4,
};

function nowIso() {
  return new Date().toISOString();
}

const CP1252_TO_BYTE_MAP = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f,
};

export function decodeUploadedFilename(raw) {
  if (!raw) return '';
  let str = String(raw).replace(/[\r\n\0]/g, '').trim();
  if (!str) return '';

  if (/%[0-9A-Fa-f]{2}/.test(str)) {
    try {
      const uriDecoded = decodeURIComponent(str);
      if (uriDecoded && uriDecoded !== str) str = uriDecoded;
    } catch {}
  }

  if (/[\u0E00-\u0E7F]/.test(str) && !/[\u0080-\u00FF\u0100-\u02C6\u2010-\u203A]/.test(str)) {
    return str.replace(/[/\\]+/g, '_').trim();
  }

  if (/[\u0080-\u00FF\u0100-\u02C6\u2010-\u203A]/.test(str)) {
    try {
      const bytes = [];
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code in CP1252_TO_BYTE_MAP) {
          bytes.push(CP1252_TO_BYTE_MAP[code]);
        } else if (code <= 0xff) {
          bytes.push(code);
        } else {
          bytes.push(code & 0xff);
        }
      }
      const candidate = Buffer.from(bytes).toString('utf8');
      if (candidate && !candidate.includes('\uFFFD')) {
        if (/[\u0E00-\u0E7F]/.test(candidate) || candidate !== str) {
          str = candidate;
        }
      }
    } catch {}
  }

  return str.replace(/[/\\]+/g, '_').trim();
}

function makeId(prefix = 'dsn') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function normId(val) {
  return String(val || '').trim().toLowerCase();
}

export function normEmail(val) {
  return String(val || '').trim().toLowerCase();
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

export function safeCompareHash(hashA, hashB) {
  if (!hashA || !hashB) return false;
  const a = Buffer.from(String(hashA), 'hex');
  const b = Buffer.from(String(hashB), 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function generateSecureToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function safeJsonParse(raw, fallback) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function computeVersionDiff(fromSnap, toSnap) {
  const fromPages = Array.isArray(fromSnap?.pages) ? fromSnap.pages : [];
  const toPages = Array.isArray(toSnap?.pages) ? toSnap.pages : [];

  const changes = [];
  if (String(fromSnap?.name || '') !== String(toSnap?.name || '')) {
    changes.push(`เปลี่ยนชื่อเอกสารจาก "${fromSnap?.name || ''}" เป็น "${toSnap?.name || ''}"`);
  }
  if (Number(fromSnap?.width) !== Number(toSnap?.width) || Number(fromSnap?.height) !== Number(toSnap?.height)) {
    changes.push(`ปรับขนาดผ้าใบ ${fromSnap?.width}x${fromSnap?.height} → ${toSnap?.width}x${toSnap?.height}`);
  }
  if (fromPages.length !== toPages.length) {
    changes.push(`จำนวนหน้า ${fromPages.length} → ${toPages.length} หน้า`);
  }

  let totalAdded = 0;
  let totalRemoved = 0;
  let totalModified = 0;
  const maxPages = Math.max(fromPages.length, toPages.length);
  const pageDiffs = [];

  for (let i = 0; i < maxPages; i++) {
    const fp = fromPages[i];
    const tp = toPages[i];
    if (!fp && tp) {
      const cnt = Array.isArray(tp.objects) ? tp.objects.length : 0;
      totalAdded += cnt;
      pageDiffs.push({ pageIndex: i, name: tp.name || `หน้า ${i + 1}`, status: 'added', added: cnt, removed: 0, modified: 0, bgChanged: false });
      continue;
    }
    if (fp && !tp) {
      const cnt = Array.isArray(fp.objects) ? fp.objects.length : 0;
      totalRemoved += cnt;
      pageDiffs.push({ pageIndex: i, name: fp.name || `หน้า ${i + 1}`, status: 'removed', added: 0, removed: cnt, modified: 0, bgChanged: false });
      continue;
    }

    const bgChanged = String(fp.background || '') !== String(tp.background || '');
    const fObjs = Array.isArray(fp.objects) ? fp.objects : [];
    const tObjs = Array.isArray(tp.objects) ? tp.objects : [];

    const keyFor = (obj, idx) => obj?.data?.id || obj?.id || `__idx_${idx}_${obj?.type || 'obj'}`;
    const fMap = new Map(fObjs.map((o, idx) => [keyFor(o, idx), JSON.stringify(o)]));
    const tMap = new Map(tObjs.map((o, idx) => [keyFor(o, idx), JSON.stringify(o)]));

    let added = 0;
    let removed = 0;
    let modified = 0;

    for (const [k, json] of tMap.entries()) {
      if (!fMap.has(k)) added++;
      else if (fMap.get(k) !== json) modified++;
    }
    for (const k of fMap.keys()) {
      if (!tMap.has(k)) removed++;
    }

    totalAdded += added;
    totalRemoved += removed;
    totalModified += modified;

    pageDiffs.push({
      pageIndex: i,
      name: tp.name || fp.name || `หน้า ${i + 1}`,
      status: added || removed || modified || bgChanged ? 'modified' : 'unchanged',
      added,
      removed,
      modified,
      bgChanged,
    });
  }

  if (totalAdded) changes.push(`เพิ่มองค์ประกอบ ${totalAdded} รายการ`);
  if (totalRemoved) changes.push(`ลบองค์ประกอบ ${totalRemoved} รายการ`);
  if (totalModified) changes.push(`แก้ไของค์ประกอบ ${totalModified} รายการ`);

  return {
    summary: changes.length > 0 ? changes.join(' • ') : 'ไม่มีการเปลี่ยนแปลงเชิงโครงสร้าง',
    nameChanged: String(fromSnap?.name || '') !== String(toSnap?.name || ''),
    sizeChanged: Number(fromSnap?.width) !== Number(toSnap?.width) || Number(fromSnap?.height) !== Number(toSnap?.height),
    fromSize: { width: fromSnap?.width || 1080, height: fromSnap?.height || 1080 },
    toSize: { width: toSnap?.width || 1080, height: toSnap?.height || 1080 },
    fromPageCount: fromPages.length,
    toPageCount: toPages.length,
    totalAdded,
    totalRemoved,
    totalModified,
    pageDiffs,
  };
}

function createInitialStore() {
  const ts = nowIso();
  return {
    workspaces: [],
    folders: [],
    projects: [],
    permissions: [],
    invitations: [],
    comments: [],
    activityLogs: [],
    versions: [],
    templates: BUILTIN_DESIGN_TEMPLATES.map((t) => ({
      ...t,
      createdAt: ts,
    })),
    assets: [
      {
        id: 'asset_stock_abstract_blue',
        name: 'พื้นหลังคลื่นสีฟ้ามินิมอล',
        filename: 'abstract-blue.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 0,
        width: 1920,
        height: 1080,
        url: '/design-app/stock/abstract-blue.jpg',
        ownerId: 'system',
        isStock: true,
        createdAt: ts,
      },
      {
        id: 'asset_stock_modern_city',
        name: 'ภาพมุมสูงเมืองชายทะเล',
        filename: 'modern-city.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 0,
        width: 1920,
        height: 1080,
        url: '/design-app/stock/modern-city.jpg',
        ownerId: 'system',
        isStock: true,
        createdAt: ts,
      },
      {
        id: 'asset_stock_desk_flatlay',
        name: 'โต๊ะสตูดิโอออกแบบ',
        filename: 'desk-flatlay.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 0,
        width: 1600,
        height: 1200,
        url: '/design-app/stock/desk-flatlay.jpg',
        ownerId: 'system',
        isStock: true,
        createdAt: ts,
      },
      {
        id: 'asset_stock_warm_poster',
        name: 'พื้นผิวผ้าใบโทนอบอุ่น',
        filename: 'warm-poster.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 0,
        width: 1200,
        height: 1600,
        url: '/design-app/stock/warm-poster.jpg',
        ownerId: 'system',
        isStock: true,
        createdAt: ts,
      },
    ],
    brandKits: [
      {
        id: 'bk_org_default',
        scope: 'organization',
        ownerId: 'system',
        name: 'EDMS Standard Identity',
        colors: ['#0f172a', '#1d4ed8', '#059669', '#d97706', '#dc2626', '#f8fafc'],
        palettes: [
          { name: 'ราชการร่วมสมัย (Modern Official)', colors: ['#0f172a', '#1e293b', '#f8fafc', '#475569', '#d97706'] },
          { name: 'ดิจิทัลคลีน (Tech Blue)', colors: ['#ffffff', '#eff6ff', '#0f172a', '#1d4ed8', '#0284c7'] },
        ],
        fonts: [
          { role: 'heading', fontFamily: 'Anuphan', weight: 'bold' },
          { role: 'subheading', fontFamily: 'Prompt', weight: '600' },
          { role: 'body', fontFamily: 'Sarabun', weight: 'normal' },
        ],
        logos: [],
        assets: [],
        styles: [
          { id: 'st_header_dark', name: 'หัวข้อเข้มคมชัด', type: 'text', fill: '#0f172a', fontFamily: 'Anuphan', fontWeight: 'bold', fontSize: 42 },
          { id: 'st_card_clean', name: 'การ์ดขอบบางสะอาดตา', type: 'shape', fill: '#ffffff', stroke: '#e4e4e7', strokeWidth: 1.5, rx: 14 },
        ],
        components: [],
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    fonts: [],
  };
}

export function createDesignDb(ctx) {
  const dataFile = path.join(ctx.moduleDir, 'database', 'data.json');
  const uploadsDir = path.join(ctx.moduleDir, 'uploads');
  const fontsUploadsDir = path.join(uploadsDir, 'fonts');
  const schemaPath = path.join(ctx.moduleDir, 'database', 'schema.sql');
  const migrationsPath = path.join(ctx.moduleDir, 'database', 'migrations.sql');

  for (const dir of [path.dirname(dataFile), uploadsDir, fontsUploadsDir]) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    } catch {}
  }

  let cache = null;
  let mysqlBrokenUntil = 0;

  function migrateLoadedStore(parsed) {
    const init = createInitialStore();
    const store = {
      workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : [],
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
      versions: Array.isArray(parsed.versions) ? parsed.versions : [],
      templates: Array.isArray(parsed.templates) && parsed.templates.length > 0 ? parsed.templates : init.templates,
      assets: Array.isArray(parsed.assets) ? parsed.assets : init.assets,
      brandKits: Array.isArray(parsed.brandKits) && parsed.brandKits.length > 0 ? parsed.brandKits : init.brandKits,
      fonts: Array.isArray(parsed.fonts) ? parsed.fonts : [],
    };

    // Normalize existing projects to private-by-default ownership & review fields
    for (const p of store.projects) {
      if (!VALID_ACCESS_MODES.includes(p.accessMode)) p.accessMode = 'private';
      if (p.linkTokenHash === undefined) p.linkTokenHash = null;
      if (!VALID_REVIEW_STATUSES.includes(p.reviewStatus)) p.reviewStatus = 'draft';
      if (p.reviewNote === undefined) p.reviewNote = '';
      if (p.reviewedBy === undefined) p.reviewedBy = null;
      if (p.reviewedAt === undefined) p.reviewedAt = null;
      if (p.isArchived === undefined) p.isArchived = false;
      if (p.archivedAt === undefined) p.archivedAt = null;
      if (p.workspaceId === undefined) p.workspaceId = null;
      if (!p.ownerId || p.ownerId === 'system') {
        p.ownerId = 'admin';
        p.ownerName = p.ownerName || 'Administrator';
      }
    }

    // Ensure built-in templates and stock assets are present, with scope & ownerId normalized
    const existingTplIds = new Set(store.templates.map((t) => t.id));
    for (const tpl of BUILTIN_DESIGN_TEMPLATES) {
      if (!existingTplIds.has(tpl.id)) {
        store.templates.push({ scope: 'organization', ownerId: 'system', ...tpl, createdAt: nowIso() });
      }
    }
    for (const t of store.templates) {
      if (!t.scope) t.scope = t.isBuiltin ? 'organization' : 'organization';
      if (!t.ownerId) t.ownerId = t.isBuiltin ? 'system' : 'admin';
    }
    const existingAssetIds = new Set(store.assets.map((a) => a.id));
    for (const stock of init.assets) {
      if (!existingAssetIds.has(stock.id)) {
        store.assets.push(stock);
      }
    }
    for (const a of store.assets) {
      if (a.name) a.name = decodeUploadedFilename(a.name);
    }
    return store;
  }

  function loadJsonStore() {
    if (cache) return cache;
    try {
      if (fs.existsSync(dataFile)) {
        const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        cache = migrateLoadedStore(parsed);
        return cache;
      }
    } catch {}
    cache = createInitialStore();
    saveJsonStore();
    return cache;
  }

  function saveJsonStore() {
    if (!cache) return;
    const tmp = `${dataFile}.tmp_${process.pid}_${Date.now()}`;
    try {
      fs.writeFileSync(tmp, JSON.stringify(cache, null, 2), 'utf8');
      fs.renameSync(tmp, dataFile);
    } catch {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {}
    }
  }

  function canUseMysql() {
    if (!ctx.db?.isMysqlConfigured?.()) return false;
    if (Date.now() < mysqlBrokenUntil) return false;
    return true;
  }

  async function withMysql(fn, opts = {}) {
    if (!opts?.bypassCircuitBreaker && !canUseMysql()) return null;
    if (!ctx.db?.isMysqlConfigured?.()) return null;
    let conn = null;
    try {
      conn = await ctx.db.openMysqlConnection(opts?.bypassCircuitBreaker ? { bypassCircuitBreaker: true } : undefined);
      return await fn(conn);
    } catch (err) {
      if (!opts?.bypassCircuitBreaker) mysqlBrokenUntil = Date.now() + 60_000;
      throw err;
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  function splitSqlSafe(sqlText) {
    return String(sqlText || '')
      .split(';')
      .map((s) => s.replace(/^\s*--.*$/gm, '').trim())
      .filter((s) => s.length > 0);
  }

  async function ensureSchema(opts = { bypassCircuitBreaker: true }) {
    if (!ctx.db?.isMysqlConfigured?.()) return;
    let conn = null;
    try {
      conn = await ctx.db.openMysqlConnection(
        opts?.bypassCircuitBreaker === false ? undefined : { bypassCircuitBreaker: true }
      );
      await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});

      if (fs.existsSync(schemaPath)) {
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');
        for (const stmt of splitSqlSafe(schemaSql)) {
          await conn.query(stmt);
        }
      }

      if (fs.existsSync(migrationsPath)) {
        const migSql = fs.readFileSync(migrationsPath, 'utf8');
        for (const stmt of splitSqlSafe(migSql)) {
          try {
            await conn.query(stmt);
          } catch (err) {
            if (
              err?.errno !== 1060 &&
              err?.errno !== 1061 &&
              !String(err?.message || '').includes('Duplicate column') &&
              !String(err?.message || '').includes('Duplicate key')
            ) {
              console.warn('[DesignDb] migrations.sql warning:', err instanceof Error ? err.message : String(err));
            }
          }
        }
      }

      // Idempotent column checks via INFORMATION_SCHEMA.COLUMNS
      const ph = DESIGN_MYSQL_TABLES.map(() => '?').join(', ');
      const existingCols = new Map();
      try {
        const [colRows] = await conn.query(
          `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS colName
           FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${ph})`,
          DESIGN_MYSQL_TABLES
        );
        for (const r of Array.isArray(colRows) ? colRows : []) {
          const tn = String(r?.tableName || r?.TABLE_NAME || '').trim();
          const cn = String(r?.colName || r?.COLUMN_NAME || '').trim();
          if (!tn || !cn) continue;
          if (!existingCols.has(tn)) existingCols.set(tn, new Set());
          existingCols.get(tn).add(cn.toLowerCase());
        }
      } catch {}

      for (const mig of DESIGN_COLUMN_MIGRATIONS) {
        const cols = existingCols.get(mig.table);
        if (cols && cols.has(String(mig.column).toLowerCase())) continue;
        try {
          await conn.query(mig.sql);
          if (cols) cols.add(String(mig.column).toLowerCase());
        } catch (err) {
          if (err?.errno !== 1060 && !String(err?.message || '').includes('Duplicate column')) {
            console.warn('[DesignDb] Column migration warning:', mig.table, mig.column, err instanceof Error ? err.message : String(err));
          }
        }
      }

      // Idempotent index checks via INFORMATION_SCHEMA.STATISTICS
      const existingIdx = new Map();
      try {
        const [idxRows] = await conn.query(
          `SELECT TABLE_NAME AS tableName, INDEX_NAME AS indexName
           FROM INFORMATION_SCHEMA.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${ph})`,
          DESIGN_MYSQL_TABLES
        );
        for (const r of Array.isArray(idxRows) ? idxRows : []) {
          const tn = String(r?.tableName || r?.TABLE_NAME || '').trim();
          const idxn = String(r?.indexName || r?.INDEX_NAME || '').trim();
          if (!tn || !idxn) continue;
          if (!existingIdx.has(tn)) existingIdx.set(tn, new Set());
          existingIdx.get(tn).add(idxn.toLowerCase());
        }
      } catch {}

      for (const mig of DESIGN_INDEX_MIGRATIONS) {
        const idxs = existingIdx.get(mig.table);
        if (idxs && idxs.has(String(mig.index).toLowerCase())) continue;
        try {
          await conn.query(mig.sql);
        } catch (err) {
          if (err?.errno !== 1061 && !String(err?.message || '').includes('Duplicate key')) {
            console.warn('[DesignDb] Index migration warning:', mig.table, mig.index, err instanceof Error ? err.message : String(err));
          }
        }
      }

      await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    } catch (err) {
      console.warn('[DesignDb] Ensure MySQL schema warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  function expireStaleInvitations(store) {
    const nowMs = Date.now();
    let changed = false;
    for (const inv of store.invitations) {
      if (inv.status === 'pending' && inv.expiresAt) {
        const expMs = Date.parse(inv.expiresAt);
        if (Number.isFinite(expMs) && expMs <= nowMs) {
          inv.status = 'expired';
          inv.updatedAt = nowIso();
          changed = true;
        }
      }
    }
    if (changed) saveJsonStore();
  }

  function getRegisteredUsersDirectory() {
    try {
      const rawUsers = ctx.store?.getData?.()?.users;
      if (!Array.isArray(rawUsers)) return [];
      return rawUsers
        .filter((u) => u && u.is_active !== false && u.username)
        .map((u) => ({
          id: String(u.username),
          username: String(u.username),
          name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || String(u.username),
          email: String(u.email || ''),
          avatar: String(u.avatar || ''),
          role: String(u.role || 'user'),
        }));
    } catch {
      return [];
    }
  }

  function findRegisteredUserByIdentifier(identifier) {
    const q = String(identifier || '').trim().toLowerCase();
    if (!q) return null;
    const dir = getRegisteredUsersDirectory();
    return (
      dir.find((u) => normId(u.username) === q) ||
      dir.find((u) => u.email && normEmail(u.email) === q) ||
      null
    );
  }

  function ensureUserWorkspace(user) {
    const s = loadJsonStore();
    const uid = String(user?.username || user?.id || '').trim();
    if (!uid) return null;
    let ws = s.workspaces.find((w) => normId(w.ownerUserId) === normId(uid) && w.isDefault);
    if (!ws) {
      const ts = nowIso();
      ws = {
        id: makeId('ws'),
        ownerUserId: uid,
        name: `พื้นที่ทำงานของ ${user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || uid}`,
        isDefault: true,
        createdAt: ts,
        updatedAt: ts,
      };
      s.workspaces.push(ws);
      saveJsonStore();
    }
    return ws;
  }

  function getRawProjectById(id) {
    const s = loadJsonStore();
    return s.projects.find((p) => p.id === id) || null;
  }

  function hasExplicitCollaboratorOrOwner(project, user) {
    if (!project || !user) return false;
    const uid = normId(user.username || user.id);
    if (!uid) return false;
    if (normId(project.ownerId) === uid) return true;
    const s = loadJsonStore();
    return s.permissions.some((pm) => pm.documentId === project.id && normId(pm.userId) === uid);
  }

  function resolveDocumentAccess(project, user, linkToken = '') {
    if (!project || !user) return null;
    const uid = normId(user.username || user.id);
    if (!uid) return null;
    if (normId(project.ownerId) === uid) return 'owner';

    const s = loadJsonStore();
    const perm = s.permissions.find(
      (pm) => pm.documentId === project.id && normId(pm.userId) === uid
    );
    if (perm && SHAREABLE_ROLES.includes(perm.role)) {
      return perm.role;
    }

    if (linkToken && project.accessMode && project.accessMode !== 'private' && project.linkTokenHash) {
      const candidateHash = hashToken(linkToken);
      if (safeCompareHash(project.linkTokenHash, candidateHash)) {
        if (project.accessMode === 'link_edit') return 'editor';
        if (project.accessMode === 'link_comment') return 'commenter';
        if (project.accessMode === 'link_view') return 'viewer';
      }
    }

    return null;
  }

  function hasMinRole(role, minRole) {
    return (ROLE_RANK[role] || 0) >= (ROLE_RANK[minRole] || 99);
  }

  function appendActivityLog(projectId, actor, actionType, metadata = {}) {
    const s = loadJsonStore();
    const entry = {
      id: makeId('act'),
      documentId: String(projectId),
      actorUserId: String(actor?.username || actor?.id || 'system'),
      actorName: String(actor?.name || actor?.username || 'System'),
      actionType: String(actionType || 'updated').slice(0, 64),
      metadata: metadata && typeof metadata === 'object' ? metadata : {},
      createdAt: nowIso(),
    };
    s.activityLogs.unshift(entry);
    // Keep up to 500 immutable entries per project to bound JSON file size
    const docLogs = s.activityLogs.filter((l) => l.documentId === projectId);
    if (docLogs.length > 500) {
      const dropIds = new Set(docLogs.slice(500).map((l) => l.id));
      s.activityLogs = s.activityLogs.filter((l) => !dropIds.has(l.id));
    }
    saveJsonStore();
    return entry;
  }

  function listActivityLogs(projectId, limit = 150) {
    const s = loadJsonStore();
    return s.activityLogs
      .filter((l) => l.documentId === projectId)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, Math.max(1, Math.min(500, Number(limit) || 150)));
  }

  function sanitizeProjectResponse(p, includePages = true, viewerUser = null, linkToken = '') {
    if (!p) return null;
    const s = loadJsonStore();
    const myRole = viewerUser ? resolveDocumentAccess(p, viewerUser, linkToken) : null;
    const perms = s.permissions.filter((pm) => pm.documentId === p.id);
    const pendingInvCount = s.invitations.filter(
      (inv) => inv.documentId === p.id && inv.status === 'pending'
    ).length;
    const comments = s.comments.filter((c) => c.documentId === p.id);
    const openComments = comments.filter((c) => !c.parentCommentId && !c.isResolved).length;
    const accessMode = VALID_ACCESS_MODES.includes(p.accessMode) ? p.accessMode : 'private';
    const isShared = perms.length > 0 || pendingInvCount > 0 || accessMode !== 'private';

    const dirMap = new Map(getRegisteredUsersDirectory().map((u) => [normId(u.username), u]));
    const ownerProfile = dirMap.get(normId(p.ownerId));

    const out = {
      id: p.id,
      workspaceId: p.workspaceId || null,
      name: String(p.name || 'งานออกแบบไม่มีชื่อ'),
      category: String(p.category || 'Social Media'),
      folderId: p.folderId || null,
      ownerId: p.ownerId || 'admin',
      ownerName: ownerProfile?.name || p.ownerName || p.ownerId || 'Owner',
      ownerAvatar: ownerProfile?.avatar || '',
      accessMode,
      hasLinkToken: Boolean(p.linkTokenHash),
      width: Math.max(50, Math.min(8000, Number(p.width) || 1080)),
      height: Math.max(50, Math.min(8000, Number(p.height) || 1080)),
      unit: ['px', 'mm', 'cm', 'in'].includes(p.unit) ? p.unit : 'px',
      background: String(p.background || '#ffffff'),
      thumbnail: String(p.thumbnail || ''),
      pageCount: Array.isArray(p.pages) ? p.pages.length : Number(p.pageCount || 1),
      version: Number(p.version || 1),
      reviewStatus: VALID_REVIEW_STATUSES.includes(p.reviewStatus) ? p.reviewStatus : 'draft',
      reviewNote: String(p.reviewNote || ''),
      reviewedBy: p.reviewedBy || null,
      reviewedAt: p.reviewedAt || null,
      isFavorite: Boolean(p.isFavorite),
      isArchived: Boolean(p.isArchived),
      archivedAt: p.archivedAt || null,
      isDeleted: Boolean(p.isDeleted),
      deletedAt: p.deletedAt || null,
      myRole: myRole || (viewerUser ? null : 'owner'),
      isOwner: myRole === 'owner',
      isShared,
      collaboratorCount: perms.length,
      pendingInvitationCount: pendingInvCount,
      collaboratorsPreview: perms.slice(0, 4).map((pm) => {
        const u = dirMap.get(normId(pm.userId));
        return {
          userId: pm.userId,
          name: u?.name || pm.userName || pm.userId,
          avatar: u?.avatar || '',
          role: pm.role,
        };
      }),
      commentCount: comments.length,
      openCommentCount: openComments,
      createdAt: p.createdAt || nowIso(),
      updatedAt: p.updatedAt || nowIso(),
    };
    if (includePages) {
      out.pages = Array.isArray(p.pages) && p.pages.length > 0
        ? p.pages
        : [{ id: 'p1', name: 'หน้า 1', background: out.background, objects: [] }];
      out.assets = Array.isArray(p.assets) ? p.assets : [];
    }
    return out;
  }

  function sanitizeInvitationForViewer(inv, projectMap, dirMap) {
    const proj = projectMap?.get(inv.documentId);
    const inviter = dirMap?.get(normId(inv.invitedByUserId));
    return {
      id: inv.id,
      documentId: inv.documentId,
      documentName: proj?.name || 'เอกสารงานออกแบบ',
      documentThumbnail: proj?.thumbnail || '',
      documentWidth: proj?.width || 1080,
      documentHeight: proj?.height || 1080,
      invitedByUserId: inv.invitedByUserId,
      invitedByName: inviter?.name || inv.invitedByName || inv.invitedByUserId,
      recipientUserId: inv.recipientUserId || null,
      recipientEmail: inv.recipientEmail || '',
      recipientName: inv.recipientName || inv.recipientEmail || inv.recipientUserId || '',
      role: inv.role,
      status: inv.status,
      message: inv.message || '',
      expiresAt: inv.expiresAt || null,
      respondedAt: inv.respondedAt || null,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
    };
  }

  async function getWorkspaceSnapshot(user) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const uid = normId(user?.username || user?.id || '');
    const uEmail = normEmail(user?.email || '');
    const workspace = ensureUserWorkspace(user);
    const dir = getRegisteredUsersDirectory();
    const dirMap = new Map(dir.map((u) => [normId(u.username), u]));
    const projectMap = new Map(s.projects.map((p) => [p.id, p]));

    const myProjects = [];
    const sharedWithMe = [];
    const sharedByMe = [];
    const archivedProjects = [];
    const trashProjects = [];
    const accessibleProjects = [];

    for (const p of s.projects) {
      const role = resolveDocumentAccess(p, user);
      if (!role) continue;
      const sanitized = sanitizeProjectResponse(p, false, user);
      if (role === 'owner') {
        if (p.isDeleted) {
          trashProjects.push(sanitized);
        } else if (p.isArchived) {
          archivedProjects.push(sanitized);
        } else {
          myProjects.push(sanitized);
          if (sanitized.isShared) sharedByMe.push(sanitized);
        }
        accessibleProjects.push(sanitized);
      } else {
        // Collaborators only see active (non-deleted, non-archived) shared documents
        if (!p.isDeleted && !p.isArchived) {
          sharedWithMe.push(sanitized);
          accessibleProjects.push(sanitized);
        }
      }
    }

    const pendingInvitations = s.invitations
      .filter((inv) => {
        if (inv.status !== 'pending') return false;
        const proj = projectMap.get(inv.documentId);
        if (!proj || proj.isDeleted) return false;
        const matchUser = inv.recipientUserId && normId(inv.recipientUserId) === uid;
        const matchEmail = inv.recipientEmail && uEmail && normEmail(inv.recipientEmail) === uEmail;
        return Boolean(matchUser || matchEmail);
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .map((inv) => sanitizeInvitationForViewer(inv, projectMap, dirMap));

    const folders = s.folders.filter((f) => normId(f.ownerId) === uid);
    const templates = s.templates
      .filter((t) => t.scope !== 'personal' || normId(t.ownerId) === uid)
      .map((t) => ({
        ...t,
        scope: t.scope || 'organization',
        ownerId: t.ownerId || (t.isBuiltin ? 'system' : 'admin'),
        pageCount: Array.isArray(t.pages) ? t.pages.length : 1,
      }));
    const assets = s.assets
      .filter((a) => a.isStock || normId(a.ownerId) === uid)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const brandKits = listBrandKits(user);
    const fonts = listFonts(user);

    return {
      user: user ? {
        id: String(user.username || user.id),
        username: String(user.username || user.id),
        name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || String(user.name || user.username),
        email: String(user.email || ''),
        avatar: String(user.avatar || ''),
        role: user.role || 'user',
      } : null,
      workspace,
      projects: accessibleProjects,
      myProjects,
      sharedWithMe,
      sharedByMe,
      archivedProjects,
      trashProjects,
      pendingInvitations,
      registeredUsers: dir,
      folders,
      templates,
      assets,
      brandKits,
      fonts,
      storageMode: canUseMysql() ? 'mysql' : 'json',
    };
  }

  async function getProjectById(id, viewerUser = null, linkToken = '') {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const found = s.projects.find((p) => p.id === id);
    if (!found) return null;
    if (viewerUser && !resolveDocumentAccess(found, viewerUser, linkToken)) return null;
    return sanitizeProjectResponse(found, true, viewerUser, linkToken);
  }

  async function createProject(payload, actor) {
    const s = loadJsonStore();
    const ts = nowIso();
    const ownerId = String(actor?.username || actor?.id || 'admin');
    const ownerName = String(actor?.name || ownerId);
    const ws = ensureUserWorkspace({ username: ownerId, name: ownerName });

    const width = Math.max(50, Math.min(8000, Number(payload.width) || 1080));
    const height = Math.max(50, Math.min(8000, Number(payload.height) || 1080));
    const background = String(payload.background || '#ffffff');
    const pages = Array.isArray(payload.pages) && payload.pages.length > 0
      ? payload.pages
      : [{ id: makeId('pg'), name: 'หน้า 1', background, objects: [] }];

    // Only allow assigning to a folder owned by this user
    let folderId = null;
    if (payload.folderId) {
      const f = s.folders.find((fl) => fl.id === payload.folderId && normId(fl.ownerId) === normId(ownerId));
      if (f) folderId = f.id;
    }

    const proj = {
      id: makeId('proj'),
      workspaceId: ws?.id || null,
      name: String(payload.name || 'งานออกแบบใหม่').trim().slice(0, 200) || 'งานออกแบบใหม่',
      category: String(payload.category || 'Social Media').slice(0, 80),
      folderId,
      ownerId,
      ownerName,
      accessMode: 'private', // Always private by default
      linkTokenHash: null,
      width,
      height,
      unit: ['px', 'mm', 'cm', 'in'].includes(payload.unit) ? payload.unit : 'px',
      background,
      pages,
      assets: Array.isArray(payload.assets) ? payload.assets : [],
      thumbnail: String(payload.thumbnail || ''),
      pageCount: pages.length,
      version: 1,
      reviewStatus: 'draft',
      reviewNote: '',
      reviewedBy: null,
      reviewedAt: null,
      isFavorite: Boolean(payload.isFavorite),
      isArchived: false,
      archivedAt: null,
      isDeleted: false,
      deletedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    s.projects.unshift(proj);

    s.versions.unshift({
      id: makeId('ver'),
      projectId: proj.id,
      versionNumber: 1,
      label: 'สร้างโปรเจกต์เริ่มต้น',
      diffSummary: `สร้างเอกสาร ${proj.width}x${proj.height} (${proj.pageCount} หน้า)`,
      snapshot: {
        name: proj.name,
        width: proj.width,
        height: proj.height,
        unit: proj.unit,
        background: proj.background,
        pages: structuredClone(proj.pages),
      },
      thumbnail: proj.thumbnail,
      createdById: ownerId,
      createdBy: ownerName,
      createdAt: ts,
    });
    saveJsonStore();

    appendActivityLog(proj.id, actor, 'document_created', {
      name: proj.name,
      width: proj.width,
      height: proj.height,
      accessMode: 'private',
    });

    return sanitizeProjectResponse(proj, true, actor);
  }

  async function applyRealtimePatch(id, patch, actor) {
    const s = loadJsonStore();
    const cur = s.projects.find((p) => p.id === id);
    if (!cur || cur.isDeleted) return null;
    const ts = nowIso();
    if (patch.name !== undefined) cur.name = String(patch.name || '').trim().slice(0, 200) || cur.name;
    if (patch.width !== undefined) cur.width = Math.max(50, Math.min(8000, Number(patch.width) || cur.width));
    if (patch.height !== undefined) cur.height = Math.max(50, Math.min(8000, Number(patch.height) || cur.height));
    if (patch.background !== undefined) cur.background = String(patch.background || '#ffffff');
    if (Array.isArray(patch.pages)) {
      cur.pages = patch.pages;
      cur.pageCount = patch.pages.length;
    }
    cur.version = Number(cur.version || 1) + 1;
    cur.updatedBy = actor?.name || actor?.username || 'Collaborator';
    cur.updatedAt = ts;
    saveJsonStore();
    return sanitizeProjectResponse(cur, false, actor);
  }

  async function updateProject(id, payload, actor, opts = {}) {
    const s = loadJsonStore();
    const idx = s.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const cur = s.projects[idx];

    if (
      payload.expectedVersion !== undefined &&
      payload.expectedVersion !== null &&
      !opts.forceOverwrite
    ) {
      const expected = Number(payload.expectedVersion);
      if (Number.isFinite(expected) && expected !== Number(cur.version || 1)) {
        const err = new Error(`ข้อมูลบนเซิร์ฟเวอร์ถูกอัปเดตเป็น v${cur.version} แล้ว กรุณาตรวจสอบหรือยืนยันบันทึกทับ`);
        err.statusCode = 409;
        err.code = 'VERSION_CONFLICT';
        err.currentVersion = Number(cur.version || 1);
        err.serverUpdatedAt = cur.updatedAt;
        err.serverUpdatedBy = cur.updatedBy || cur.ownerName;
        throw err;
      }
    }

    const ts = nowIso();
    const prevSnap = {
      name: cur.name,
      width: cur.width,
      height: cur.height,
      unit: cur.unit,
      background: cur.background,
      pages: structuredClone(cur.pages || []),
    };

    // Explicitly IGNORE ownerId, workspaceId, accessMode, linkTokenHash here to prevent privilege escalation!
    if (payload.name !== undefined) cur.name = String(payload.name || '').trim().slice(0, 200) || cur.name;
    if (payload.category !== undefined) cur.category = String(payload.category || 'Social Media').slice(0, 80);
    if (payload.folderId !== undefined) {
      if (payload.folderId === null || payload.folderId === '') {
        cur.folderId = null;
      } else {
        const ownerFolder = s.folders.find(
          (f) => f.id === payload.folderId && normId(f.ownerId) === normId(cur.ownerId)
        );
        if (ownerFolder) cur.folderId = ownerFolder.id;
      }
    }
    if (payload.width !== undefined) cur.width = Math.max(50, Math.min(8000, Number(payload.width) || cur.width));
    if (payload.height !== undefined) cur.height = Math.max(50, Math.min(8000, Number(payload.height) || cur.height));
    if (payload.unit !== undefined && ['px', 'mm', 'cm', 'in'].includes(payload.unit)) cur.unit = payload.unit;
    if (payload.background !== undefined) cur.background = String(payload.background || '#ffffff');
    if (Array.isArray(payload.pages)) {
      cur.pages = payload.pages;
      cur.pageCount = payload.pages.length;
    }
    if (Array.isArray(payload.assets)) cur.assets = payload.assets;
    if (typeof payload.thumbnail === 'string') cur.thumbnail = payload.thumbnail;
    if (payload.isFavorite !== undefined && normId(actor?.username) === normId(cur.ownerId)) {
      cur.isFavorite = Boolean(payload.isFavorite);
    }
    if (payload.isArchived !== undefined && normId(actor?.username) === normId(cur.ownerId)) {
      cur.isArchived = Boolean(payload.isArchived);
      cur.archivedAt = cur.isArchived ? ts : null;
    }
    if (payload.isDeleted !== undefined && normId(actor?.username) === normId(cur.ownerId)) {
      cur.isDeleted = Boolean(payload.isDeleted);
      cur.deletedAt = cur.isDeleted ? ts : null;
    }

    if (payload.pages !== undefined || opts.createVersion) {
      cur.version = Number(cur.version || 1) + 1;
    }
    cur.updatedBy = actor?.name || actor?.username || 'System';
    cur.updatedAt = ts;

    if (opts.createVersion) {
      const nextSnap = {
        name: cur.name,
        width: cur.width,
        height: cur.height,
        unit: cur.unit,
        background: cur.background,
        pages: structuredClone(cur.pages),
      };
      const diff = computeVersionDiff(prevSnap, nextSnap);
      s.versions.unshift({
        id: makeId('ver'),
        projectId: cur.id,
        versionNumber: cur.version,
        label: String(opts.versionLabel || 'บันทึกเวอร์ชัน').slice(0, 120),
        diffSummary: diff.summary,
        snapshot: nextSnap,
        thumbnail: cur.thumbnail || '',
        createdById: String(actor?.username || actor?.id || 'system'),
        createdBy: String(actor?.name || actor?.username || 'System'),
        createdAt: ts,
      });
      const projectVersions = s.versions.filter((v) => v.projectId === cur.id);
      if (projectVersions.length > 50) {
        const dropIds = new Set(projectVersions.slice(50).map((v) => v.id));
        s.versions = s.versions.filter((v) => !dropIds.has(v.id));
      }
      appendActivityLog(cur.id, actor, 'version_created', {
        versionNumber: cur.version,
        label: opts.versionLabel || 'บันทึกเวอร์ชัน',
        summary: diff.summary,
      });
    } else if (payload.pages !== undefined) {
      appendActivityLog(cur.id, actor, 'document_updated', {
        version: cur.version,
        pageCount: cur.pageCount,
      });
    }

    saveJsonStore();
    return sanitizeProjectResponse(cur, true, actor);
  }

  async function duplicateProject(id, actor) {
    const s = loadJsonStore();
    const src = s.projects.find((p) => p.id === id);
    if (!src) return null;

    // Creates a brand-new independent private copy owned by the actor.
    // The original document's ownership & permissions remain completely untouched.
    const isActorOwner = normId(src.ownerId) === normId(actor?.username);
    const copy = await createProject({
      name: `${src.name} (สำเนา)`,
      category: src.category,
      folderId: isActorOwner ? src.folderId : null,
      width: src.width,
      height: src.height,
      unit: src.unit,
      background: src.background,
      pages: structuredClone(src.pages),
      assets: structuredClone(src.assets || []),
      thumbnail: src.thumbnail || '',
    }, actor);

    appendActivityLog(src.id, actor, 'document_duplicated', {
      copyProjectId: copy.id,
      copyOwnerId: copy.ownerId,
    });
    return copy;
  }

  async function setProjectArchived(id, isArchived, actor) {
    const s = loadJsonStore();
    const cur = s.projects.find((p) => p.id === id);
    if (!cur) return null;
    const ts = nowIso();
    cur.isArchived = Boolean(isArchived);
    cur.archivedAt = cur.isArchived ? ts : null;
    cur.updatedAt = ts;
    saveJsonStore();
    appendActivityLog(cur.id, actor, cur.isArchived ? 'document_archived' : 'document_unarchived', {
      name: cur.name,
    });
    return sanitizeProjectResponse(cur, false, actor);
  }

  async function updateProjectReview(id, payload, actor) {
    const s = loadJsonStore();
    const cur = s.projects.find((p) => p.id === id);
    if (!cur) return null;
    const status = String(payload?.status || '').trim().toLowerCase();
    if (!VALID_REVIEW_STATUSES.includes(status)) {
      throw new Error('สถานะการตรวจงานไม่ถูกต้อง (draft, in_review, approved, changes_requested)');
    }
    const ts = nowIso();
    const prevStatus = cur.reviewStatus || 'draft';
    cur.reviewStatus = status;
    cur.reviewNote = String(payload?.note || '').trim().slice(0, 500);
    cur.reviewedBy = String(actor?.name || actor?.username || 'System');
    cur.reviewedAt = ts;
    cur.updatedAt = ts;
    saveJsonStore();

    appendActivityLog(cur.id, actor, 'review_status_changed', {
      previousStatus: prevStatus,
      newStatus: status,
      note: cur.reviewNote,
    });
    return sanitizeProjectResponse(cur, false, actor);
  }

  async function deleteProject(id, permanent = false, actor = null) {
    const s = loadJsonStore();
    const idx = s.projects.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    const cur = s.projects[idx];
    if (permanent) {
      s.projects.splice(idx, 1);
      s.versions = s.versions.filter((v) => v.projectId !== id);
      s.permissions = s.permissions.filter((pm) => pm.documentId !== id);
      s.invitations = s.invitations.filter((inv) => inv.documentId !== id);
      s.comments = s.comments.filter((c) => c.documentId !== id);
      saveJsonStore();
      // Keep activity logs immutable or clean up? Keep for audit integrity with deletion event.
      appendActivityLog(id, actor, 'document_deleted_permanently', { name: cur.name });
    } else {
      const ts = nowIso();
      cur.isDeleted = true;
      cur.deletedAt = ts;
      cur.updatedAt = ts;
      saveJsonStore();
      appendActivityLog(id, actor, 'document_trashed', { name: cur.name });
    }
    return true;
  }

  async function transferOwnership(projectId, targetUser, actor) {
    const s = loadJsonStore();
    const cur = s.projects.find((p) => p.id === projectId);
    if (!cur) return null;
    if (!targetUser || !targetUser.username) throw new Error('ไม่พบบัญชีผู้ใช้ปลายทาง');
    if (normId(targetUser.username) === normId(cur.ownerId)) {
      throw new Error('ผู้ใช้นี้เป็นเจ้าของเอกสารอยู่แล้ว');
    }
    const prevOwnerId = cur.ownerId;
    const prevOwnerName = cur.ownerName;
    const targetWs = ensureUserWorkspace(targetUser);
    const ts = nowIso();

    cur.ownerId = targetUser.username;
    cur.ownerName = targetUser.name || targetUser.username;
    cur.workspaceId = targetWs?.id || cur.workspaceId;
    cur.folderId = null; // Reset owner-private folder assignment
    cur.updatedAt = ts;

    // Remove target user from collaborators list (now Owner)
    s.permissions = s.permissions.filter(
      (pm) => !(pm.documentId === projectId && normId(pm.userId) === normId(targetUser.username))
    );

    // Keep previous owner as Editor so they don't lose work unexpectedly
    const existingPrev = s.permissions.find(
      (pm) => pm.documentId === projectId && normId(pm.userId) === normId(prevOwnerId)
    );
    if (existingPrev) {
      existingPrev.role = 'editor';
      existingPrev.updatedAt = ts;
    } else {
      s.permissions.push({
        id: makeId('perm'),
        documentId: projectId,
        userId: prevOwnerId,
        userEmail: actor?.email || '',
        userName: prevOwnerName,
        role: 'editor',
        grantedBy: targetUser.username,
        createdAt: ts,
        updatedAt: ts,
      });
    }

    saveJsonStore();
    appendActivityLog(projectId, actor, 'ownership_transferred', {
      fromUserId: prevOwnerId,
      fromName: prevOwnerName,
      toUserId: targetUser.username,
      toName: targetUser.name || targetUser.username,
    });
    return sanitizeProjectResponse(cur, false, actor);
  }

  // ── Sharing, Collaborators, Invitations & Link Access ──
  function getSharingDetails(projectId, viewerUser) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const proj = s.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    const role = resolveDocumentAccess(proj, viewerUser);
    const isOwner = role === 'owner';
    const dir = getRegisteredUsersDirectory();
    const dirMap = new Map(dir.map((u) => [normId(u.username), u]));
    const projectMap = new Map([[proj.id, proj]]);

    const ownerInfo = dirMap.get(normId(proj.ownerId)) || {
      id: proj.ownerId,
      username: proj.ownerId,
      name: proj.ownerName || proj.ownerId,
      email: '',
      avatar: '',
      role: 'user',
    };

    const collaborators = s.permissions
      .filter((pm) => pm.documentId === projectId)
      .sort((a, b) => (ROLE_RANK[b.role] || 0) - (ROLE_RANK[a.role] || 0))
      .map((pm) => {
        const u = dirMap.get(normId(pm.userId));
        return {
          id: pm.id,
          documentId: pm.documentId,
          userId: pm.userId,
          name: u?.name || pm.userName || pm.userId,
          email: u?.email || pm.userEmail || '',
          avatar: u?.avatar || '',
          role: pm.role,
          grantedBy: pm.grantedBy,
          createdAt: pm.createdAt,
          updatedAt: pm.updatedAt,
        };
      });

    // Only Owner sees full invitations list (pending/accepted/declined/expired/revoked)
    const invitations = isOwner
      ? s.invitations
          .filter((inv) => inv.documentId === projectId)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
          .map((inv) => sanitizeInvitationForViewer(inv, projectMap, dirMap))
      : [];

    return {
      documentId: proj.id,
      documentName: proj.name,
      owner: ownerInfo,
      myRole: role,
      accessMode: VALID_ACCESS_MODES.includes(proj.accessMode) ? proj.accessMode : 'private',
      hasLinkToken: Boolean(proj.linkTokenHash),
      collaborators,
      invitations,
    };
  }

  function updateLinkSharing(projectId, { accessMode, regenerateToken = false }, actor) {
    const s = loadJsonStore();
    const proj = s.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    if (!VALID_ACCESS_MODES.includes(accessMode)) {
      throw new Error('โหมดการแชร์ลิงก์ไม่ถูกต้อง');
    }
    const prevMode = proj.accessMode || 'private';
    proj.accessMode = accessMode;
    let rawLinkToken = null;
    if (accessMode === 'private') {
      proj.linkTokenHash = null;
    } else if (!proj.linkTokenHash || regenerateToken) {
      rawLinkToken = generateSecureToken();
      proj.linkTokenHash = hashToken(rawLinkToken);
    }
    proj.updatedAt = nowIso();
    saveJsonStore();

    appendActivityLog(projectId, actor, 'sharing_settings_changed', {
      previousMode: prevMode,
      newMode: accessMode,
      regeneratedToken: Boolean(rawLinkToken),
    });

    return {
      accessMode: proj.accessMode,
      hasLinkToken: Boolean(proj.linkTokenHash),
      rawLinkToken,
    };
  }

  function createInvitation(projectId, payload, actor) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const proj = s.projects.find((p) => p.id === projectId);
    if (!proj) return null;

    const role = String(payload.role || 'viewer').toLowerCase();
    if (!SHAREABLE_ROLES.includes(role)) {
      throw new Error('สิทธิ์ที่เลือกไม่ถูกต้อง (รองรับ viewer, commenter, editor)');
    }

    const rawIdentifier = String(payload.userId || payload.email || '').trim();
    const matchedUser = rawIdentifier ? findRegisteredUserByIdentifier(rawIdentifier) : null;
    const recipientEmail = normEmail(matchedUser?.email || payload.email || '');
    const recipientUserId = matchedUser?.username || null;
    const recipientName = matchedUser?.name || recipientEmail || 'ผู้รับคำเชิญ';

    if (!recipientUserId && !recipientEmail) {
      throw new Error('กรุณาระบุอีเมลหรือเลือกผู้ใช้งานที่ต้องการเชิญ');
    }
    if (recipientUserId && normId(recipientUserId) === normId(proj.ownerId)) {
      throw new Error('ไม่สามารถส่งคำเชิญถึงเจ้าของเอกสารเองได้');
    }
    // Check if already a collaborator
    if (
      recipientUserId &&
      s.permissions.some((pm) => pm.documentId === projectId && normId(pm.userId) === normId(recipientUserId))
    ) {
      throw new Error('ผู้ใช้งานนี้เป็นผู้ร่วมงานในเอกสารนี้อยู่แล้ว กรุณาเปลี่ยนสิทธิ์จากรายชื่อผู้ร่วมงาน');
    }

    // Revoke duplicate pending invite for same recipient so only the latest token is valid
    for (const existing of s.invitations) {
      if (existing.documentId !== projectId || existing.status !== 'pending') continue;
      const sameUser = recipientUserId && existing.recipientUserId && normId(existing.recipientUserId) === normId(recipientUserId);
      const sameEmail = recipientEmail && existing.recipientEmail && normEmail(existing.recipientEmail) === recipientEmail;
      if (sameUser || sameEmail) {
        existing.status = 'revoked';
        existing.respondedAt = nowIso();
        existing.updatedAt = nowIso();
      }
    }

    const expiresInDays = payload.expiresInDays === null || payload.expiresInDays === 0
      ? null
      : Math.max(1, Math.min(90, Number(payload.expiresInDays || 7)));
    const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString() : null;

    const rawToken = generateSecureToken();
    const ts = nowIso();
    const inv = {
      id: makeId('inv'),
      documentId: projectId,
      invitedByUserId: String(actor?.username || actor?.id || proj.ownerId),
      invitedByName: String(actor?.name || actor?.username || proj.ownerName),
      recipientUserId,
      recipientEmail,
      recipientName,
      role,
      tokenHash: hashToken(rawToken),
      status: 'pending',
      message: String(payload.message || '').trim().slice(0, 400),
      expiresAt,
      respondedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    s.invitations.unshift(inv);
    saveJsonStore();

    appendActivityLog(projectId, actor, 'invitation_sent', {
      invitationId: inv.id,
      recipientUserId: inv.recipientUserId,
      recipientEmail: inv.recipientEmail,
      role: inv.role,
      expiresAt: inv.expiresAt,
    });

    const dirMap = new Map(getRegisteredUsersDirectory().map((u) => [normId(u.username), u]));
    return {
      invitation: sanitizeInvitationForViewer(inv, new Map([[proj.id, proj]]), dirMap),
      rawToken,
    };
  }

  function findInvitationById(invId) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    return s.invitations.find((i) => i.id === invId) || null;
  }

  function resendInvitation(invId, actor, expiresInDays = 7) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const inv = s.invitations.find((i) => i.id === invId);
    if (!inv) return null;
    if (inv.status === 'accepted') throw new Error('คำเชิญนี้ถูกตอบรับไปแล้ว');
    const rawToken = generateSecureToken();
    const days = expiresInDays ? Math.max(1, Math.min(90, Number(expiresInDays))) : 7;
    inv.tokenHash = hashToken(rawToken);
    inv.status = 'pending';
    inv.expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
    inv.respondedAt = null;
    inv.updatedAt = nowIso();
    saveJsonStore();

    appendActivityLog(inv.documentId, actor, 'invitation_resent', {
      invitationId: inv.id,
      recipientEmail: inv.recipientEmail,
      recipientUserId: inv.recipientUserId,
      expiresAt: inv.expiresAt,
    });

    const proj = s.projects.find((p) => p.id === inv.documentId);
    const dirMap = new Map(getRegisteredUsersDirectory().map((u) => [normId(u.username), u]));
    return {
      invitation: sanitizeInvitationForViewer(inv, new Map(proj ? [[proj.id, proj]] : []), dirMap),
      rawToken,
    };
  }

  function revokeInvitation(invId, actor) {
    const s = loadJsonStore();
    const inv = s.invitations.find((i) => i.id === invId);
    if (!inv) return null;
    if (inv.status !== 'pending') throw new Error('สามารถยกเลิกได้เฉพาะคำเชิญที่รอการตอบรับ');
    const ts = nowIso();
    inv.status = 'revoked';
    inv.respondedAt = ts;
    inv.updatedAt = ts;
    saveJsonStore();

    appendActivityLog(inv.documentId, actor, 'invitation_revoked', {
      invitationId: inv.id,
      recipientEmail: inv.recipientEmail,
      recipientUserId: inv.recipientUserId,
    });

    const proj = s.projects.find((p) => p.id === inv.documentId);
    const dirMap = new Map(getRegisteredUsersDirectory().map((u) => [normId(u.username), u]));
    return sanitizeInvitationForViewer(inv, new Map(proj ? [[proj.id, proj]] : []), dirMap);
  }

  function isInvitationForUser(inv, user) {
    const uid = normId(user?.username || user?.id);
    const uEmail = normEmail(user?.email || '');
    if (inv.recipientUserId && normId(inv.recipientUserId) === uid) return true;
    if (inv.recipientEmail && uEmail && normEmail(inv.recipientEmail) === uEmail) return true;
    return false;
  }

  function completeAcceptInvitation(s, inv, user) {
    if (inv.status === 'expired') throw new Error('คำเชิญนี้หมดอายุแล้ว');
    if (inv.status === 'revoked') throw new Error('คำเชิญนี้ถูกยกเลิกแล้ว');
    if (inv.status === 'declined') throw new Error('คำเชิญนี้ถูกปฏิเสธแล้ว');
    if (inv.status !== 'pending') throw new Error('คำเชิญนี้ถูกใช้งานไปแล้ว');

    if (inv.expiresAt && Date.parse(inv.expiresAt) <= Date.now()) {
      inv.status = 'expired';
      inv.updatedAt = nowIso();
      saveJsonStore();
      throw new Error('คำเชิญนี้หมดอายุแล้ว');
    }

    const proj = s.projects.find((p) => p.id === inv.documentId);
    if (!proj || proj.isDeleted) throw new Error('ไม่พบเอกสารต้นทางหรือเอกสารถูกลบแล้ว');

    if (normId(proj.ownerId) === normId(user.username)) {
      throw new Error('คุณเป็นเจ้าของเอกสารนี้อยู่แล้ว');
    }

    const ts = nowIso();
    const role = SHAREABLE_ROLES.includes(inv.role) ? inv.role : 'viewer';
    const existingPerm = s.permissions.find(
      (pm) => pm.documentId === inv.documentId && normId(pm.userId) === normId(user.username)
    );
    if (existingPerm) {
      existingPerm.role = role;
      existingPerm.updatedAt = ts;
    } else {
      s.permissions.push({
        id: makeId('perm'),
        documentId: inv.documentId,
        userId: String(user.username),
        userEmail: String(user.email || ''),
        userName: String(user.name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username),
        role,
        grantedBy: inv.invitedByUserId,
        createdAt: ts,
        updatedAt: ts,
      });
    }
    inv.status = 'accepted';
    inv.recipientUserId = String(user.username);
    inv.respondedAt = ts;
    inv.updatedAt = ts;
    saveJsonStore();

    appendActivityLog(inv.documentId, user, 'invitation_accepted', {
      invitationId: inv.id,
      role,
    });
    appendActivityLog(inv.documentId, user, 'collaborator_added', {
      userId: user.username,
      role,
    });

    return sanitizeProjectResponse(proj, false, user);
  }

  function acceptInvitationByToken(rawToken, user) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const candidateHash = hashToken(rawToken);
    const inv = s.invitations.find((i) => safeCompareHash(i.tokenHash, candidateHash));
    if (!inv) throw new Error('ลิงก์คำเชิญไม่ถูกต้องหรือหมดอายุแล้ว');
    // If invitation targets a specific registered user/email, enforce recipient match
    if ((inv.recipientUserId || inv.recipientEmail) && !isInvitationForUser(inv, user)) {
      throw new Error('คำเชิญนี้ไม่ได้ส่งถึงบัญชีผู้ใช้งานของคุณ');
    }
    return completeAcceptInvitation(s, inv, user);
  }

  function acceptInvitationById(invId, user) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const inv = s.invitations.find((i) => i.id === invId);
    if (!inv) throw new Error('ไม่พบคำเชิญ');
    if (!isInvitationForUser(inv, user)) {
      throw new Error('คุณไม่มีสิทธิ์ตอบรับคำเชิญของผู้อื่น');
    }
    return completeAcceptInvitation(s, inv, user);
  }

  function declineInvitationById(invId, user) {
    const s = loadJsonStore();
    expireStaleInvitations(s);
    const inv = s.invitations.find((i) => i.id === invId);
    if (!inv) throw new Error('ไม่พบคำเชิญ');
    if (!isInvitationForUser(inv, user)) {
      throw new Error('คุณไม่มีสิทธิ์ปฏิเสธคำเชิญของผู้อื่น');
    }
    if (inv.status !== 'pending') throw new Error('คำเชิญนี้ไม่ได้อยู่ในสถานะรอตอบรับ');
    const ts = nowIso();
    inv.status = 'declined';
    inv.respondedAt = ts;
    inv.updatedAt = ts;
    saveJsonStore();

    appendActivityLog(inv.documentId, user, 'invitation_declined', {
      invitationId: inv.id,
    });
    return { id: inv.id, status: inv.status };
  }

  function upsertCollaboratorRole(projectId, targetUserId, nextRole, actor) {
    const s = loadJsonStore();
    const proj = s.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    if (!SHAREABLE_ROLES.includes(nextRole)) {
      throw new Error('สิทธิ์ไม่ถูกต้อง (รองรับ viewer, commenter, editor)');
    }
    if (normId(targetUserId) === normId(proj.ownerId)) {
      throw new Error('ไม่สามารถเปลี่ยนสิทธิ์เจ้าของเอกสารได้');
    }
    const perm = s.permissions.find(
      (pm) => pm.documentId === projectId && normId(pm.userId) === normId(targetUserId)
    );
    const ts = nowIso();
    let prevRole = null;
    if (perm) {
      prevRole = perm.role;
      perm.role = nextRole;
      perm.updatedAt = ts;
    } else {
      const targetProfile = findRegisteredUserByIdentifier(targetUserId);
      if (!targetProfile) throw new Error('ไม่พบผู้ใช้งานในระบบ');
      s.permissions.push({
        id: makeId('perm'),
        documentId: projectId,
        userId: targetProfile.username,
        userEmail: targetProfile.email,
        userName: targetProfile.name,
        role: nextRole,
        grantedBy: String(actor?.username || proj.ownerId),
        createdAt: ts,
        updatedAt: ts,
      });
    }
    saveJsonStore();

    appendActivityLog(projectId, actor, 'permission_changed', {
      targetUserId,
      previousRole: prevRole,
      newRole: nextRole,
    });

    return getSharingDetails(projectId, actor);
  }

  function removeCollaborator(projectId, targetUserId, actor) {
    const s = loadJsonStore();
    const idx = s.permissions.findIndex(
      (pm) => pm.documentId === projectId && normId(pm.userId) === normId(targetUserId)
    );
    if (idx === -1) return false;
    const removed = s.permissions[idx];
    s.permissions.splice(idx, 1);
    saveJsonStore();

    appendActivityLog(projectId, actor, 'collaborator_removed', {
      targetUserId: removed.userId,
      previousRole: removed.role,
    });
    return true;
  }

  // ── Comments & Threads ──
  function listComments(projectId) {
    const s = loadJsonStore();
    const dirMap = new Map(getRegisteredUsersDirectory().map((u) => [normId(u.username), u]));
    return s.comments
      .filter((c) => c.documentId === projectId)
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
      .map((c) => {
        const u = dirMap.get(normId(c.authorUserId));
        return {
          ...c,
          authorName: u?.name || c.authorName || c.authorUserId,
          authorAvatar: u?.avatar || c.authorAvatar || '',
        };
      });
  }

  function addComment(projectId, payload, user) {
    const s = loadJsonStore();
    const content = String(payload.content || '').trim().slice(0, 2000);
    if (!content) throw new Error('กรุณาพิมพ์ข้อความความคิดเห็น');
    const parentCommentId = payload.parentCommentId ? String(payload.parentCommentId) : null;
    if (parentCommentId) {
      const parent = s.comments.find((c) => c.id === parentCommentId && c.documentId === projectId);
      if (!parent) throw new Error('ไม่พบความคิดเห็นหลักที่ต้องการตอบกลับ');
    }
    const mentions = Array.isArray(payload.mentions)
      ? payload.mentions.map((m) => String(m).trim()).filter(Boolean).slice(0, 20)
      : Array.from(content.matchAll(/@([a-zA-Z0-9._-]+)/g)).map((m) => m[1]).slice(0, 20);

    const ts = nowIso();
    const comment = {
      id: makeId('cmt'),
      documentId: projectId,
      parentCommentId,
      pageIndex: Math.max(0, Number(payload.pageIndex) || 0),
      objectId: payload.objectId ? String(payload.objectId).slice(0, 120) : null,
      authorUserId: String(user?.username || user?.id),
      authorName: String(user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.username),
      authorAvatar: String(user?.avatar || ''),
      content,
      mentions,
      isResolved: false,
      resolvedById: null,
      resolvedByName: null,
      resolvedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    s.comments.push(comment);
    saveJsonStore();

    appendActivityLog(projectId, user, parentCommentId ? 'comment_replied' : 'comment_added', {
      commentId: comment.id,
      objectId: comment.objectId,
      mentions,
    });
    return comment;
  }

  function updateComment(projectId, commentId, payload, user, role) {
    const s = loadJsonStore();
    const comment = s.comments.find((c) => c.id === commentId && c.documentId === projectId);
    if (!comment) return null;
    const isAuthor = normId(comment.authorUserId) === normId(user?.username);
    const ts = nowIso();

    if (payload.content !== undefined) {
      if (!isAuthor) throw new Error('แก้ไขได้เฉพาะความคิดเห็นของตนเองเท่านั้น');
      const cleaned = String(payload.content || '').trim().slice(0, 2000);
      if (!cleaned) throw new Error('ข้อความความคิดเห็นต้องไม่ว่างเปล่า');
      comment.content = cleaned;
      comment.mentions = Array.from(cleaned.matchAll(/@([a-zA-Z0-9._-]+)/g)).map((m) => m[1]).slice(0, 20);
      comment.updatedAt = ts;
      appendActivityLog(projectId, user, 'comment_edited', { commentId });
    }

    if (payload.isResolved !== undefined) {
      if (!isAuthor && role !== 'owner' && role !== 'editor') {
        throw new Error('คุณไม่มีสิทธิ์เปลี่ยนสถานะความคิดเห็นนี้');
      }
      const nextResolved = Boolean(payload.isResolved);
      comment.isResolved = nextResolved;
      comment.resolvedById = nextResolved ? String(user?.username || '') : null;
      comment.resolvedByName = nextResolved
        ? String(user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.username)
        : null;
      comment.resolvedAt = nextResolved ? ts : null;
      comment.updatedAt = ts;
      appendActivityLog(projectId, user, nextResolved ? 'comment_resolved' : 'comment_reopened', { commentId });
    }

    saveJsonStore();
    return comment;
  }

  function deleteComment(projectId, commentId, user, role) {
    const s = loadJsonStore();
    const comment = s.comments.find((c) => c.id === commentId && c.documentId === projectId);
    if (!comment) return false;
    const isAuthor = normId(comment.authorUserId) === normId(user?.username);
    if (!isAuthor && role !== 'owner') {
      throw new Error('ลบได้เฉพาะผู้เขียนความคิดเห็นหรือเจ้าของเอกสารเท่านั้น');
    }
    s.comments = s.comments.filter(
      (c) => !(c.documentId === projectId && (c.id === commentId || c.parentCommentId === commentId))
    );
    saveJsonStore();
    appendActivityLog(projectId, user, 'comment_deleted', { commentId });
    return true;
  }

  // ── Version History & Comparison ──
  async function listVersions(projectId) {
    const s = loadJsonStore();
    return s.versions
      .filter((v) => v.projectId === projectId)
      .sort((a, b) => Number(b.versionNumber) - Number(a.versionNumber))
      .map((v) => ({
        id: v.id,
        projectId: v.projectId,
        versionNumber: v.versionNumber,
        label: v.label,
        diffSummary: v.diffSummary || '',
        thumbnail: v.thumbnail || '',
        pageCount: Array.isArray(v.snapshot?.pages) ? v.snapshot.pages.length : 1,
        createdById: v.createdById || 'system',
        createdBy: v.createdBy || 'System',
        createdAt: v.createdAt,
      }));
  }

  async function compareVersions(projectId, fromVersionId, toVersionId) {
    const s = loadJsonStore();
    const proj = s.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    const fromVer = s.versions.find((v) => v.projectId === projectId && v.id === fromVersionId);
    if (!fromVer || !fromVer.snapshot) throw new Error('ไม่พบเวอร์ชันต้นทางที่ต้องการเปรียบเทียบ');
    let toSnap;
    let toMeta;
    if (!toVersionId || toVersionId === 'current') {
      toSnap = {
        name: proj.name,
        width: proj.width,
        height: proj.height,
        unit: proj.unit,
        background: proj.background,
        pages: proj.pages || [],
      };
      toMeta = { id: 'current', versionNumber: proj.version, label: 'เวอร์ชันปัจจุบัน', createdAt: proj.updatedAt, createdBy: proj.updatedBy || proj.ownerName };
    } else {
      const toVer = s.versions.find((v) => v.projectId === projectId && v.id === toVersionId);
      if (!toVer || !toVer.snapshot) throw new Error('ไม่พบเวอร์ชันปลายทางที่ต้องการเปรียบเทียบ');
      toSnap = toVer.snapshot;
      toMeta = { id: toVer.id, versionNumber: toVer.versionNumber, label: toVer.label, createdAt: toVer.createdAt, createdBy: toVer.createdBy };
    }
    return {
      from: { id: fromVer.id, versionNumber: fromVer.versionNumber, label: fromVer.label, createdAt: fromVer.createdAt, createdBy: fromVer.createdBy },
      to: toMeta,
      diff: computeVersionDiff(fromVer.snapshot, toSnap),
    };
  }

  async function restoreVersion(projectId, versionId, actor) {
    const s = loadJsonStore();
    const ver = s.versions.find((v) => v.projectId === projectId && v.id === versionId);
    if (!ver || !ver.snapshot) return null;
    const updated = await updateProject(projectId, {
      name: ver.snapshot.name,
      width: ver.snapshot.width,
      height: ver.snapshot.height,
      unit: ver.snapshot.unit,
      background: ver.snapshot.background,
      pages: structuredClone(ver.snapshot.pages),
      thumbnail: ver.thumbnail || '',
    }, actor, { createVersion: true, versionLabel: `กู้คืนจากเวอร์ชัน v${ver.versionNumber}` });
    appendActivityLog(projectId, actor, 'version_restored', { restoredFromVersionId: versionId, versionNumber: ver.versionNumber });
    return updated;
  }

  // ── Personal Folders ──
  async function createFolder(payload, actor) {
    const s = loadJsonStore();
    const name = String(payload.name || '').trim().slice(0, 120);
    if (!name) throw new Error('กรุณาระบุชื่อโฟลเดอร์');
    const ownerId = String(actor?.username || actor?.id || 'admin');
    const ws = ensureUserWorkspace({ username: ownerId, name: actor?.name });
    const ts = nowIso();
    const folder = {
      id: makeId('fld'),
      workspaceId: ws?.id || null,
      name,
      color: /^#[0-9a-fA-F]{6}$/.test(String(payload.color || '')) ? String(payload.color) : '#18181b',
      ownerId,
      createdAt: ts,
      updatedAt: ts,
    };
    s.folders.push(folder);
    saveJsonStore();
    return folder;
  }

  function getFolderById(id) {
    const s = loadJsonStore();
    return s.folders.find((f) => f.id === id) || null;
  }

  async function updateFolder(id, payload, actor) {
    const s = loadJsonStore();
    const folder = s.folders.find((f) => f.id === id);
    if (!folder) return null;
    if (actor && normId(folder.ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์แก้ไขโฟลเดอร์ของผู้อื่น');
    }
    if (payload.name !== undefined && String(payload.name).trim()) {
      folder.name = String(payload.name).trim().slice(0, 120);
    }
    if (payload.color && /^#[0-9a-fA-F]{6}$/.test(String(payload.color))) {
      folder.color = String(payload.color);
    }
    folder.updatedAt = nowIso();
    saveJsonStore();
    return folder;
  }

  async function deleteFolder(id, actor) {
    const s = loadJsonStore();
    const idx = s.folders.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    if (actor && normId(s.folders[idx].ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์ลบโฟลเดอร์ของผู้อื่น');
    }
    s.folders.splice(idx, 1);
    for (const p of s.projects) {
      if (p.folderId === id) p.folderId = null;
    }
    saveJsonStore();
    return true;
  }

  // ── Templates, Brand Kits & Assets ──
  async function createTemplate(payload, actor) {
    const s = loadJsonStore();
    const name = String(payload.name || '').trim().slice(0, 200);
    if (!name) throw new Error('กรุณาระบุชื่อเทมเพลต');
    const ts = nowIso();
    const scope = payload.scope === 'personal' ? 'personal' : 'organization';
    const ownerId = String(actor?.username || actor?.id || 'admin');
    const tpl = {
      id: makeId('tpl'),
      name,
      description: String(payload.description || '').trim().slice(0, 400),
      category: String(payload.category || 'Facebook Post').slice(0, 80),
      scope,
      ownerId,
      width: Math.max(50, Math.min(8000, Number(payload.width) || 1080)),
      height: Math.max(50, Math.min(8000, Number(payload.height) || 1080)),
      unit: ['px', 'mm', 'cm', 'in'].includes(payload.unit) ? payload.unit : 'px',
      background: String(payload.background || '#ffffff'),
      pages: Array.isArray(payload.pages) && payload.pages.length > 0 ? payload.pages : [],
      thumbnail: String(payload.thumbnail || ''),
      isBuiltin: false,
      createdBy: actor?.name || actor?.username || 'User',
      createdAt: ts,
      updatedAt: ts,
    };
    s.templates.unshift(tpl);
    saveJsonStore();
    return { ...tpl, pageCount: tpl.pages.length };
  }

  function getTemplateById(id) {
    const s = loadJsonStore();
    return s.templates.find((t) => t.id === id) || null;
  }

  async function updateTemplate(id, payload, actor) {
    const s = loadJsonStore();
    const tpl = s.templates.find((t) => t.id === id);
    if (!tpl) return null;
    if (tpl.isBuiltin) {
      throw new Error('ไม่สามารถแก้ไขเทมเพลตมาตรฐานของระบบได้');
    }
    if (tpl.scope === 'personal' && actor && normId(tpl.ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์แก้ไขเทมเพลตส่วนตัวของผู้อื่น');
    }
    if (payload.name !== undefined && String(payload.name).trim()) {
      tpl.name = String(payload.name).trim().slice(0, 200);
    }
    if (payload.description !== undefined) {
      tpl.description = String(payload.description || '').trim().slice(0, 400);
    }
    if (payload.category !== undefined) {
      tpl.category = String(payload.category || 'Facebook Post').slice(0, 80);
    }
    if (payload.scope === 'personal' || payload.scope === 'organization') {
      tpl.scope = payload.scope;
    }
    if (Array.isArray(payload.pages) && payload.pages.length > 0) {
      tpl.pages = payload.pages;
    }
    if (typeof payload.thumbnail === 'string') tpl.thumbnail = payload.thumbnail;
    tpl.updatedAt = nowIso();
    saveJsonStore();
    return { ...tpl, pageCount: Array.isArray(tpl.pages) ? tpl.pages.length : 1 };
  }

  async function deleteTemplate(id, actor) {
    const s = loadJsonStore();
    const idx = s.templates.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    const tpl = s.templates[idx];
    if (tpl.isBuiltin) {
      throw new Error('ไม่สามารถลบเทมเพลตมาตรฐานของระบบได้');
    }
    if (tpl.scope === 'personal' && actor && normId(tpl.ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์ลบเทมเพลตส่วนตัวของผู้อื่น');
    }
    s.templates.splice(idx, 1);
    saveJsonStore();
    return true;
  }

  function listBrandKits(user) {
    const s = loadJsonStore();
    const uid = normId(user?.username || user?.id || '');
    return (s.brandKits || []).filter(
      (bk) => bk.scope === 'organization' || (uid && normId(bk.ownerId) === uid)
    );
  }

  function getBrandKitById(id) {
    const s = loadJsonStore();
    return (s.brandKits || []).find((bk) => bk.id === id) || null;
  }

  async function createBrandKit(payload, actor) {
    const s = loadJsonStore();
    if (!Array.isArray(s.brandKits)) s.brandKits = [];
    const name = String(payload.name || '').trim().slice(0, 200);
    if (!name) throw new Error('กรุณาระบุชื่อชุดอัตลักษณ์ (Brand Kit)');
    const ts = nowIso();
    const scope = payload.scope === 'personal' ? 'personal' : 'organization';
    const ownerId = String(actor?.username || actor?.id || 'admin');
    const kit = {
      id: makeId('bk'),
      scope,
      ownerId,
      name,
      colors: Array.isArray(payload.colors) ? payload.colors.slice(0, 32) : ['#0f172a', '#1d4ed8', '#f8fafc'],
      palettes: Array.isArray(payload.palettes) ? payload.palettes.slice(0, 12) : [],
      fonts: Array.isArray(payload.fonts) ? payload.fonts.slice(0, 12) : [
        { role: 'heading', fontFamily: 'Anuphan', weight: 'bold' },
        { role: 'body', fontFamily: 'Sarabun', weight: 'normal' },
      ],
      logos: Array.isArray(payload.logos) ? payload.logos.slice(0, 24) : [],
      assets: Array.isArray(payload.assets) ? payload.assets.slice(0, 48) : [],
      styles: Array.isArray(payload.styles) ? payload.styles.slice(0, 48) : [],
      components: Array.isArray(payload.components) ? payload.components.slice(0, 48) : [],
      createdAt: ts,
      updatedAt: ts,
    };
    s.brandKits.unshift(kit);
    saveJsonStore();
    return kit;
  }

  async function updateBrandKit(id, payload, actor) {
    const s = loadJsonStore();
    if (!Array.isArray(s.brandKits)) s.brandKits = [];
    const kit = s.brandKits.find((bk) => bk.id === id);
    if (!kit) return null;
    if (kit.scope === 'personal' && actor && normId(kit.ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์แก้ไข Brand Kit ส่วนตัวของผู้อื่น');
    }
    if (payload.name !== undefined && String(payload.name).trim()) {
      kit.name = String(payload.name).trim().slice(0, 200);
    }
    if (Array.isArray(payload.colors)) kit.colors = payload.colors.slice(0, 32);
    if (Array.isArray(payload.palettes)) kit.palettes = payload.palettes.slice(0, 12);
    if (Array.isArray(payload.fonts)) kit.fonts = payload.fonts.slice(0, 12);
    if (Array.isArray(payload.logos)) kit.logos = payload.logos.slice(0, 24);
    if (Array.isArray(payload.assets)) kit.assets = payload.assets.slice(0, 48);
    if (Array.isArray(payload.styles)) kit.styles = payload.styles.slice(0, 48);
    if (Array.isArray(payload.components)) kit.components = payload.components.slice(0, 48);
    kit.updatedAt = nowIso();
    saveJsonStore();
    return kit;
  }

  async function deleteBrandKit(id, actor) {
    const s = loadJsonStore();
    if (!Array.isArray(s.brandKits)) return false;
    const idx = s.brandKits.findIndex((bk) => bk.id === id);
    if (idx === -1) return false;
    const kit = s.brandKits[idx];
    if (kit.scope === 'personal' && actor && normId(kit.ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์ลบ Brand Kit ส่วนตัวของผู้อื่น');
    }
    s.brandKits.splice(idx, 1);
    saveJsonStore();
    return true;
  }

  async function addAsset(assetData) {
    const s = loadJsonStore();
    const rawName = String(assetData.name || assetData.filename || 'media');
    const asset = {
      id: makeId('asset'),
      name: decodeUploadedFilename(rawName).slice(0, 200),
      filename: String(assetData.filename),
      mimeType: String(assetData.mimeType || 'image/png'),
      sizeBytes: Number(assetData.sizeBytes || 0),
      width: assetData.width || null,
      height: assetData.height || null,
      url: String(assetData.url),
      ownerId: assetData.ownerId || 'admin',
      isStock: false,
      createdAt: nowIso(),
    };
    s.assets.unshift(asset);
    saveJsonStore();
    return asset;
  }

  async function deleteAsset(id, actor) {
    const s = loadJsonStore();
    const idx = s.assets.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    const asset = s.assets[idx];
    if (asset.isStock) throw new Error('ไม่สามารถลบภาพสต็อกมาตรฐานได้');
    if (actor && normId(asset.ownerId) !== normId(actor.username)) {
      throw new Error('ไม่มีสิทธิ์ลบไฟล์สื่อของผู้อื่น');
    }
    const filePath = path.join(uploadsDir, path.basename(asset.filename || ''));
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {}
    s.assets.splice(idx, 1);
    saveJsonStore();
    return true;
  }

  function canUserAccessAssetFilename(filename, user, linkToken = '') {
    if (!filename || !user) return false;
    const safeName = path.basename(String(filename));
    const s = loadJsonStore();
    const asset = s.assets.find((a) => path.basename(String(a.filename || '')) === safeName);
    if (asset) {
      if (asset.isStock) return true;
      if (normId(asset.ownerId) === normId(user.username)) return true;
    }
    // Check if the user has access to any project referencing this uploaded filename
    for (const p of s.projects) {
      if (!resolveDocumentAccess(p, user, linkToken)) continue;
      const serialized = JSON.stringify(p.pages || []);
      if (
        serialized.includes(safeName) ||
        serialized.includes(encodeURIComponent(safeName)) ||
        String(p.thumbnail || '').includes(safeName)
      ) {
        return true;
      }
    }
    return false;
  }

  // ── Fonts (Custom Uploads, External URLs & Saved Google Fonts) ──
  function listFonts(user) {
    const s = loadJsonStore();
    const uid = normId(user?.username || user?.id || '');
    return (s.fonts || [])
      .filter((f) => f.scope === 'organization' || (uid && normId(f.ownerId) === uid))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  function getFontById(id) {
    const s = loadJsonStore();
    return (s.fonts || []).find((f) => f.id === id) || null;
  }

  async function addFont(fontData, actor) {
    const s = loadJsonStore();
    if (!Array.isArray(s.fonts)) s.fonts = [];
    const family = String(fontData.family || '').replace(/[\r\n"'`{}<>]/g, '').trim().slice(0, 150);
    if (!family) throw new Error('กรุณาระบุชื่อฟอนต์ (Font Family)');
    const source = ['upload', 'url', 'stylesheet', 'google'].includes(fontData.source)
      ? fontData.source
      : 'upload';
    const scope = fontData.scope === 'organization' ? 'organization' : 'personal';
    const ownerId = String(actor?.username || actor?.id || fontData.ownerId || 'admin');
    const ownerName = String(actor?.name || ownerId);
    const weight = String(fontData.weight || '400').trim().slice(0, 32) || '400';
    const style = fontData.style === 'italic' ? 'italic' : 'normal';

    if (source === 'google') {
      const existing = s.fonts.find(
        (f) =>
          f.source === 'google' &&
          f.family.toLowerCase() === family.toLowerCase() &&
          f.scope === scope &&
          (scope === 'organization' || normId(f.ownerId) === normId(ownerId))
      );
      if (existing) return existing;
    }

    const font = {
      id: makeId('fnt'),
      family,
      source,
      category: String(fontData.category || 'Sans Serif').slice(0, 64),
      weight,
      style,
      variants: Array.isArray(fontData.variants) ? fontData.variants.slice(0, 30).map(String) : [weight],
      subsets: Array.isArray(fontData.subsets) ? fontData.subsets.slice(0, 30).map(String) : ['thai', 'latin'],
      fileUrl: fontData.fileUrl ? String(fontData.fileUrl).slice(0, 500) : null,
      stylesheetUrl: fontData.stylesheetUrl ? String(fontData.stylesheetUrl).slice(0, 500) : null,
      filename: fontData.filename ? String(fontData.filename).slice(0, 250) : null,
      format: fontData.format ? String(fontData.format).slice(0, 32) : null,
      mimeType: fontData.mimeType ? String(fontData.mimeType).slice(0, 120) : null,
      sizeBytes: Number(fontData.sizeBytes || 0),
      scope,
      ownerId,
      ownerName,
      createdAt: nowIso(),
    };
    s.fonts.unshift(font);
    saveJsonStore();
    return font;
  }

  async function deleteFont(id, actor, canManageOrg = false) {
    const s = loadJsonStore();
    if (!Array.isArray(s.fonts)) return false;
    const idx = s.fonts.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    const font = s.fonts[idx];
    const isOwner = actor && normId(font.ownerId) === normId(actor.username);
    if (font.scope === 'organization') {
      if (!isOwner && !canManageOrg && actor?.role !== 'admin') {
        throw new Error('ไม่มีสิทธิ์ลบฟอนต์กลางขององค์กร');
      }
    } else if (!isOwner && actor?.role !== 'admin') {
      throw new Error('ไม่มีสิทธิ์ลบฟอนต์ของผู้อื่น');
    }

    if (font.source === 'upload' && font.filename) {
      const filePath = path.join(fontsUploadsDir, path.basename(font.filename));
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {}
    }
    s.fonts.splice(idx, 1);
    saveJsonStore();
    return true;
  }

  function canUserAccessFontFilename(filename, user, linkToken = '') {
    if (!filename || !user) return false;
    const safeName = path.basename(String(filename));
    const s = loadJsonStore();
    const matches = (s.fonts || []).filter((f) => path.basename(String(f.filename || '')) === safeName);
    if (matches.some((f) => f.scope === 'organization' || normId(f.ownerId) === normId(user.username))) {
      return true;
    }
    for (const p of s.projects) {
      if (!resolveDocumentAccess(p, user, linkToken)) continue;
      for (const f of matches) {
        if (JSON.stringify(p.pages || []).includes(f.family)) return true;
      }
    }
    return false;
  }

  function getCoreSummary() {
    const s = loadJsonStore();
    const active = s.projects.filter((p) => !p.isDeleted);
    return {
      totalProjects: active.length,
      totalTemplates: s.templates.length,
      totalAssets: s.assets.length,
      totalFonts: Array.isArray(s.fonts) ? s.fonts.length : 0,
      totalFolders: s.folders.length,
      totalBrandKits: Array.isArray(s.brandKits) ? s.brandKits.length : 0,
      totalSharedDocuments: active.filter(
        (p) => (p.accessMode && p.accessMode !== 'private') || s.permissions.some((pm) => pm.documentId === p.id)
      ).length,
      mode: canUseMysql() ? 'unified_mysql' : 'local_json',
    };
  }

  async function exportSnapshot() {
    const s = loadJsonStore();
    return {
      data: structuredClone(s),
      stats: {
        design_workspaces: s.workspaces.length,
        design_projects: s.projects.length,
        design_permissions: s.permissions.length,
        design_invitations: s.invitations.length,
        design_comments: s.comments.length,
        design_activity_logs: s.activityLogs.length,
        design_versions: s.versions.length,
        design_templates: s.templates.length,
        design_assets: s.assets.length,
        design_folders: s.folders.length,
        design_brand_kits: Array.isArray(s.brandKits) ? s.brandKits.length : 0,
        design_fonts: Array.isArray(s.fonts) ? s.fonts.length : 0,
      },
    };
  }

  async function restoreDatabase(payload, opts = {}) {
    cache = migrateLoadedStore(payload || {});
    saveJsonStore();

    if (opts?.setupMysql !== false && ctx.db?.isMysqlConfigured?.()) {
      await ensureSchema({ bypassCircuitBreaker: true });
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});

        for (const ws of cache.workspaces) {
          await conn.query(
            `INSERT IGNORE INTO \`design_workspaces\` (id, owner_user_id, name, is_default, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [ws.id, ws.ownerUserId, ws.name || 'Workspace', ws.isDefault ? 1 : 0, toMysqlDateTime(ws.createdAt, false), toMysqlDateTime(ws.updatedAt, false)]
          );
        }

        for (const fl of cache.folders) {
          await conn.query(
            `INSERT IGNORE INTO \`design_folders\` (id, workspace_id, name, color, owner_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [fl.id, fl.workspaceId || null, fl.name || 'Folder', fl.color || '#18181b', fl.ownerId || 'system', toMysqlDateTime(fl.createdAt, false), toMysqlDateTime(fl.updatedAt, false)]
          );
        }

        for (const p of cache.projects) {
          await conn.query(
            `INSERT IGNORE INTO \`design_projects\` (id, workspace_id, name, category, width, height, unit, background, pages_json, thumbnail, folder_id, access_mode, link_token_hash, review_status, review_note, reviewed_by, reviewed_at, is_favorite, is_archived, archived_at, is_deleted, deleted_at, owner_id, owner_name, updated_by, version_num, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              p.id,
              p.workspaceId || null,
              p.name || 'Untitled',
              p.category || 'Facebook Post',
              Number(p.width) || 1080,
              Number(p.height) || 1080,
              p.unit || 'px',
              p.background || '#ffffff',
              JSON.stringify(Array.isArray(p.pages) ? p.pages : []),
              p.thumbnail || null,
              p.folderId || null,
              p.accessMode || 'private',
              p.linkTokenHash || null,
              p.reviewStatus || 'draft',
              p.reviewNote || '',
              p.reviewedBy || null,
              toMysqlDateTime(p.reviewedAt, true),
              p.isFavorite ? 1 : 0,
              p.isArchived ? 1 : 0,
              toMysqlDateTime(p.archivedAt, true),
              p.isDeleted ? 1 : 0,
              toMysqlDateTime(p.deletedAt, true),
              p.ownerId || 'system',
              p.ownerName || 'System',
              p.updatedBy || p.ownerName || 'System',
              Number(p.version) || 1,
              toMysqlDateTime(p.createdAt, false),
              toMysqlDateTime(p.updatedAt, false),
            ]
          );
        }

        for (const pm of cache.permissions) {
          await conn.query(
            `INSERT IGNORE INTO \`design_document_permissions\` (id, document_id, user_id, user_email, user_name, role, granted_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [pm.id, pm.documentId, pm.userId, pm.userEmail || null, pm.userName || '', pm.role || 'viewer', pm.grantedBy || 'system', toMysqlDateTime(pm.createdAt, false), toMysqlDateTime(pm.updatedAt, false)]
          );
        }

        for (const inv of cache.invitations) {
          await conn.query(
            `INSERT IGNORE INTO \`design_document_invitations\` (id, document_id, invited_by_user_id, invited_by_name, recipient_user_id, recipient_email, recipient_name, role, token_hash, status, message, expires_at, responded_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [inv.id, inv.documentId, inv.invitedByUserId, inv.invitedByName || '', inv.recipientUserId || null, inv.recipientEmail || '', inv.recipientName || '', inv.role || 'viewer', inv.tokenHash || '', inv.status || 'pending', inv.message || '', toMysqlDateTime(inv.expiresAt, true), toMysqlDateTime(inv.respondedAt, true), toMysqlDateTime(inv.createdAt, false), toMysqlDateTime(inv.updatedAt, false)]
          );
        }

        for (const cm of cache.comments) {
          await conn.query(
            `INSERT IGNORE INTO \`design_document_comments\` (id, document_id, parent_comment_id, page_index, object_id, author_user_id, author_name, author_avatar, content, mentions_json, is_resolved, resolved_by_id, resolved_by_name, resolved_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [cm.id, cm.documentId, cm.parentCommentId || null, Number(cm.pageIndex) || 0, cm.objectId || null, cm.authorUserId, cm.authorName || '', cm.authorAvatar || null, cm.content || '', JSON.stringify(Array.isArray(cm.mentions) ? cm.mentions : []), cm.isResolved ? 1 : 0, cm.resolvedById || null, cm.resolvedByName || null, toMysqlDateTime(cm.resolvedAt, true), toMysqlDateTime(cm.createdAt, false), toMysqlDateTime(cm.updatedAt, false)]
          );
        }

        for (const act of cache.activityLogs) {
          await conn.query(
            `INSERT IGNORE INTO \`design_document_activity_logs\` (id, document_id, actor_user_id, actor_name, action_type, metadata_json, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [act.id, act.documentId, act.actorUserId || 'system', act.actorName || 'System', act.actionType || 'updated', JSON.stringify(act.metadata || {}), toMysqlDateTime(act.createdAt, false)]
          );
        }

        for (const v of cache.versions) {
          const pagesData = Array.isArray(v.snapshot?.pages) ? v.snapshot.pages : (Array.isArray(v.pages) ? v.pages : []);
          await conn.query(
            `INSERT IGNORE INTO \`design_versions\` (id, project_id, version_num, label, pages_json, thumbnail, diff_summary, created_by_id, created_by, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [v.id, v.projectId, Number(v.versionNumber ?? v.version_num) || 1, v.label || 'Snapshot', JSON.stringify(pagesData), v.thumbnail || null, v.diffSummary || null, v.createdById || 'system', v.createdBy || 'System', toMysqlDateTime(v.createdAt, false)]
          );
        }

        for (const tpl of cache.templates) {
          await conn.query(
            `INSERT IGNORE INTO \`design_templates\` (id, name, category, description, scope, owner_id, width, height, unit, background, pages_json, thumbnail, is_builtin, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              tpl.id,
              tpl.name || 'Template',
              tpl.category || 'Facebook Post',
              tpl.description || '',
              tpl.scope || 'organization',
              tpl.ownerId || (tpl.isBuiltin ? 'system' : 'admin'),
              Number(tpl.width) || 1080,
              Number(tpl.height) || 1080,
              tpl.unit || 'px',
              tpl.background || '#ffffff',
              JSON.stringify(Array.isArray(tpl.pages) ? tpl.pages : []),
              tpl.thumbnail || null,
              tpl.isBuiltin ? 1 : 0,
              tpl.createdBy || 'system',
              toMysqlDateTime(tpl.createdAt, false),
              toMysqlDateTime(tpl.updatedAt, true),
            ]
          );
        }

        for (const a of cache.assets) {
          await conn.query(
            `INSERT IGNORE INTO \`design_assets\` (id, name, filename, mime_type, size_bytes, width, height, url, owner_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [a.id, a.name || a.filename || 'asset', a.filename || a.id, a.mimeType || 'image/png', Number(a.sizeBytes) || 0, a.width != null ? Number(a.width) : null, a.height != null ? Number(a.height) : null, a.url || '', a.ownerId || 'system', toMysqlDateTime(a.createdAt, false)]
          );
        }

        for (const bk of cache.brandKits || []) {
          await conn.query(
            `INSERT IGNORE INTO \`design_brand_kits\` (id, scope, owner_id, name, colors_json, palettes_json, fonts_json, logos_json, assets_json, styles_json, components_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              bk.id,
              bk.scope || 'organization',
              bk.ownerId || 'system',
              bk.name || 'Brand Kit',
              JSON.stringify(bk.colors || []),
              JSON.stringify(bk.palettes || []),
              JSON.stringify(bk.fonts || []),
              JSON.stringify(bk.logos || []),
              JSON.stringify(bk.assets || []),
              JSON.stringify(bk.styles || []),
              JSON.stringify(bk.components || []),
              toMysqlDateTime(bk.createdAt, false),
              toMysqlDateTime(bk.updatedAt, false),
            ]
          );
        }

        for (const f of cache.fonts || []) {
          await conn.query(
            `INSERT IGNORE INTO \`design_fonts\` (id, family, source, category, weight, style, variants_json, subsets_json, file_url, stylesheet_url, filename, format, mime_type, size_bytes, scope, owner_id, owner_name, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              f.id,
              f.family || 'Sans',
              f.source || 'upload',
              f.category || 'Sans Serif',
              f.weight || '400',
              f.style || 'normal',
              JSON.stringify(f.variants || []),
              JSON.stringify(f.subsets || []),
              f.fileUrl || null,
              f.stylesheetUrl || null,
              f.filename || null,
              f.format || null,
              f.mimeType || null,
              Number(f.sizeBytes) || 0,
              f.scope || 'personal',
              f.ownerId || 'system',
              f.ownerName || 'System',
              toMysqlDateTime(f.createdAt, false),
            ]
          );
        }

        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[DesignDb] Restore MySQL sync warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    return {
      design_workspaces: cache.workspaces.length,
      design_projects: cache.projects.length,
      design_permissions: cache.permissions.length,
      design_invitations: cache.invitations.length,
      design_comments: cache.comments.length,
      design_activity_logs: cache.activityLogs.length,
      design_versions: cache.versions.length,
      design_templates: cache.templates.length,
      design_assets: cache.assets.length,
      design_folders: cache.folders.length,
      design_brand_kits: Array.isArray(cache.brandKits) ? cache.brandKits.length : 0,
      design_fonts: Array.isArray(cache.fonts) ? cache.fonts.length : 0,
    };
  }

  async function purgeDatabase() {
    cache = createInitialStore();
    saveJsonStore();
    if (ctx.db?.isMysqlConfigured?.()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
        const dropOrder = [
          'design_document_activity_logs',
          'design_document_comments',
          'design_document_invitations',
          'design_document_permissions',
          'design_versions',
          'design_projects',
          'design_folders',
          'design_workspaces',
          'design_brand_kits',
          'design_fonts',
          'design_assets',
          'design_templates',
        ];
        for (const tbl of dropOrder) {
          try {
            await conn.query(`DROP TABLE IF EXISTS \`${tbl}\``);
          } catch {}
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[DesignDb] Purge MySQL warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
  }

  return {
    uploadsDir,
    fontsUploadsDir,
    ensureSchema,
    ensureUserWorkspace,
    getWorkspaceSnapshot,
    getRawProjectById,
    getProjectById,
    resolveDocumentAccess,
    hasExplicitCollaboratorOrOwner,
    hasMinRole,
    findRegisteredUserByIdentifier,
    getRegisteredUsersDirectory,
    createProject,
    applyRealtimePatch,
    updateProject,
    duplicateProject,
    setProjectArchived,
    updateProjectReview,
    deleteProject,
    transferOwnership,
    getSharingDetails,
    updateLinkSharing,
    createInvitation,
    findInvitationById,
    resendInvitation,
    revokeInvitation,
    acceptInvitationByToken,
    acceptInvitationById,
    declineInvitationById,
    upsertCollaboratorRole,
    removeCollaborator,
    listComments,
    addComment,
    updateComment,
    deleteComment,
    appendActivityLog,
    listActivityLogs,
    listVersions,
    compareVersions,
    restoreVersion,
    createFolder,
    getFolderById,
    updateFolder,
    deleteFolder,
    createTemplate,
    getTemplateById,
    updateTemplate,
    deleteTemplate,
    listBrandKits,
    getBrandKitById,
    createBrandKit,
    updateBrandKit,
    deleteBrandKit,
    addAsset,
    deleteAsset,
    canUserAccessAssetFilename,
    listFonts,
    getFontById,
    addFont,
    deleteFont,
    canUserAccessFontFilename,
    getCoreSummary,
    exportSnapshot,
    restoreDatabase,
    purgeDatabase,
    safeJsonParse,
    sanitizeProjectResponse,
  };
}
