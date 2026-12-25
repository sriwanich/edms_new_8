import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';

const _reloadTag = encodeURIComponent(new URL(import.meta.url).searchParams.get('v') || String(Date.now()));
const dbMod = await import(`./db.mjs?v=${_reloadTag}`);
const collabMod = await import(`./collabHub.mjs?v=${_reloadTag}`);
const aiMod = await import(`./aiProvider.mjs?v=${_reloadTag}`);
const googleFontsMod = await import(`./googleFontsCatalog.mjs?v=${_reloadTag}`);
const { createDesignDb } = dbMod;
const { createDesignCollabHub } = collabMod;
const { getAiStatus, deterministicMagicResize, runAiSuggestion } = aiMod;
const { createGoogleFontsCatalog } = googleFontsMod;

const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);
const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);
const ALLOWED_FONT_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2']);
const FONT_EXT_META = {
  '.ttf': { format: 'truetype', mimeType: 'font/ttf' },
  '.otf': { format: 'opentype', mimeType: 'font/otf' },
  '.woff': { format: 'woff', mimeType: 'font/woff' },
  '.woff2': { format: 'woff2', mimeType: 'font/woff2' },
};
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_FONT_BYTES = 10 * 1024 * 1024; // 10 MB

function isValidFontBuffer(buf, ext) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return false;
  const sig4 = buf.subarray(0, 4);
  const ascii4 = sig4.toString('ascii');
  if (ext === '.woff2') return ascii4 === 'wOF2';
  if (ext === '.woff') return ascii4 === 'wOFF';
  if (ext === '.otf') return ascii4 === 'OTTO' || ascii4 === 'ttcf';
  if (ext === '.ttf') {
    const isSfnt = sig4[0] === 0x00 && sig4[1] === 0x01 && sig4[2] === 0x00 && sig4[3] === 0x00;
    return isSfnt || ascii4 === 'true' || ascii4 === 'ttcf';
  }
  return false;
}

function isSafeExternalFontUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getActor(res) {
  const user = res.locals?.currentUser || null;
  const username = String(user?.username || '');
  const name = user
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || username
    : '';
  return {
    id: username,
    username,
    name,
    email: String(user?.email || ''),
    avatar: String(user?.avatar || ''),
    role: user?.role || 'user',
  };
}

function getLinkTokenFromReq(req) {
  const h = req.headers?.['x-design-link-token'];
  if (typeof h === 'string' && h.trim()) return h.trim();
  const q = req.query?.linkToken;
  if (typeof q === 'string' && q.trim()) return q.trim();
  const b = req.body?.linkToken;
  if (typeof b === 'string' && b.trim()) return b.trim();
  return '';
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeSvgBuffer(buf) {
  const raw = buf.toString('utf8');
  const cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:text\/html/gi, '');
  return Buffer.from(cleaned, 'utf8');
}

function buildShareBaseUrl(req) {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

const CP1252_TO_BYTE_MAP = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f,
};

function decodeUploadedFilename(raw) {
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

export function createModule(ctx, { Router }) {
  const db = createDesignDb(ctx);
  const collabHub = createDesignCollabHub(db);
  const googleFontsCatalog = createGoogleFontsCatalog(
    path.join(ctx.moduleDir, 'database', 'google_fonts_cache.json')
  );
  const auth = ctx.auth;
  const router = Router();
  const rootRouter = Router();

  const buildPerms = (role) => ({
    view: auth.hasPermission(role, 'page_design_studio'),
    create: auth.hasPermission(role, 'design_create'),
    edit: auth.hasPermission(role, 'design_edit'),
    delete: auth.hasPermission(role, 'design_delete'),
    manageTemplates: auth.hasPermission(role, 'design_manage_templates'),
    aiAssist: auth.hasPermission(role, 'design_ai_assist'),
  });

  const requireApiAuth = (req, res, next) => {
    if (!res.locals.currentUser) {
      res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      return;
    }
    next();
  };

  const requirePerm = (permKey, msg) => (_req, res, next) => {
    if (!auth.hasPermission(res.locals.currentUser?.role, permKey)) {
      res.status(403).json({ ok: false, success: false, error: msg || 'คุณไม่มีสิทธิ์ดำเนินการนี้' });
      return;
    }
    next();
  };

  const logDesignAudit = (res, action, targetId, detail) => {
    try {
      if (typeof ctx.store?.logAudit !== 'function') return;
      const actor = getActor(res);
      ctx.store.logAudit(actor.username, actor.name, action, 'design', targetId ?? null, String(detail || '').trim());
    } catch {}
  };

  // Strict per-document RBAC guard
  const requireDocAccess = (minRole, customErrorMsg) => (req, res, next) => {
    const projId = String(req.params.id || '');
    const raw = db.getRawProjectById(projId);
    if (!raw) {
      res.status(404).json({ ok: false, error: 'ไม่พบเอกสารงานออกแบบ' });
      return;
    }
    const actor = getActor(res);
    const linkToken = getLinkTokenFromReq(req);
    const docRole = db.resolveDocumentAccess(raw, actor, linkToken);
    if (!docRole) {
      res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เข้าถึงเอกสารนี้ (เอกสารถูกตั้งค่าเป็นส่วนตัว)' });
      return;
    }
    if (!db.hasMinRole(docRole, minRole)) {
      const defaults = {
        owner: 'เฉพาะเจ้าของเอกสารเท่านั้นที่ดำเนินการนี้ได้',
        editor: 'คุณไม่มีสิทธิ์แก้ไขเอกสารนี้ (สิทธิ์ของคุณคืออ่าน/แสดงความคิดเห็นเท่านั้น)',
        commenter: 'คุณไม่มีสิทธิ์แสดงความคิดเห็นในเอกสารนี้ (สิทธิ์ของคุณคือดูอย่างเดียว)',
        viewer: 'คุณไม่มีสิทธิ์เข้าถึงเอกสารนี้',
      };
      res.status(403).json({ ok: false, error: customErrorMsg || defaults[minRole] || 'คุณไม่มีสิทธิ์ดำเนินการนี้' });
      return;
    }
    res.locals.designProjectRaw = raw;
    res.locals.designDocRole = docRole;
    res.locals.designLinkToken = linkToken;
    next();
  };

  const upload = ctx.multer({
    storage: ctx.multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
      const ext = path.extname(file.originalname || '').toLowerCase();
      const mime = String(file.mimetype || '').toLowerCase();
      if (ALLOWED_IMAGE_EXTS.has(ext) && (ALLOWED_IMAGE_MIMES.has(mime) || mime === 'application/octet-stream')) {
        cb(null, true);
      } else {
        cb(new Error('รองรับเฉพาะไฟล์ภาพ PNG, JPG, JPEG, WEBP และ SVG เท่านั้น'));
      }
    },
  });

  const fontUpload = ctx.multer({
    storage: ctx.multer.memoryStorage(),
    limits: { fileSize: MAX_FONT_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (ALLOWED_FONT_EXTS.has(ext)) {
        cb(null, true);
      } else {
        cb(new Error('รองรับเฉพาะไฟล์ฟอนต์ TTF, OTF, WOFF และ WOFF2 เท่านั้น'));
      }
    },
  });

  // Rate limit AI requests per user
  const aiRateMap = new Map();
  function checkAiRateLimit(key) {
    const now = Date.now();
    const list = (aiRateMap.get(key) || []).filter((ts) => now - ts < 60_000);
    if (list.length >= 20) return false;
    list.push(now);
    aiRateMap.set(key, list);
    return true;
  }

  // ── Static Assets for Built React Studio App ──
  const appDistDir = path.join(ctx.moduleDir, 'public', 'app');
  const stockDir = path.join(ctx.moduleDir, 'public', 'stock');
  rootRouter.use('/design-app/stock', express.static(stockDir, { maxAge: '7d' }));
  rootRouter.use('/design-app', express.static(appDistDir, { maxAge: '1h', index: false }));

  // Secure private uploaded media serving (confined path + ownership/collaborator verification)
  rootRouter.get('/design-uploads/:filename', requireApiAuth, (req, res) => {
    const rawName = String(req.params.filename || '');
    const safeName = path.basename(rawName);
    if (!safeName || safeName !== rawName || safeName.includes('..') || safeName.includes('/') || safeName.includes('\\')) {
      res.status(400).send('Invalid filename');
      return;
    }
    const uploadsRoot = path.resolve(db.uploadsDir);
    const absPath = path.resolve(uploadsRoot, safeName);
    if (!absPath.startsWith(uploadsRoot + path.sep)) {
      res.status(400).send('Invalid path');
      return;
    }
    if (!fs.existsSync(absPath)) {
      res.status(404).send('Asset not found');
      return;
    }
    const actor = getActor(res);
    const linkToken = getLinkTokenFromReq(req);
    if (!db.canUserAccessAssetFilename(safeName, actor, linkToken)) {
      res.status(403).send('Forbidden: you do not have access to this private asset');
      return;
    }
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(absPath);
  });

  // Secure custom font file serving (scoped by organization/owner/collaborator access)
  rootRouter.get('/design-font-uploads/:filename', requireApiAuth, (req, res) => {
    const rawName = String(req.params.filename || '');
    const safeName = path.basename(rawName);
    if (!safeName || safeName !== rawName || safeName.includes('..') || safeName.includes('/') || safeName.includes('\\')) {
      res.status(400).send('Invalid font filename');
      return;
    }
    const fontsRoot = path.resolve(db.fontsUploadsDir);
    const absPath = path.resolve(fontsRoot, safeName);
    if (!absPath.startsWith(fontsRoot + path.sep)) {
      res.status(400).send('Invalid font path');
      return;
    }
    if (!fs.existsSync(absPath)) {
      res.status(404).send('Font not found');
      return;
    }
    const actor = getActor(res);
    const linkToken = getLinkTokenFromReq(req);
    if (!db.canUserAccessFontFilename(safeName, actor, linkToken)) {
      res.status(403).send('Forbidden: you do not have access to this font');
      return;
    }
    const ext = path.extname(safeName).toLowerCase();
    const meta = FONT_EXT_META[ext];
    if (meta?.mimeType) {
      res.setHeader('Content-Type', meta.mimeType);
    }
    res.setHeader('Cache-Control', 'private, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(absPath);
  });

  // ── Personal Workspace & Projects REST API ──
  rootRouter.get('/api/design/workspace', requireApiAuth, requirePerm('page_design_studio'), async (_req, res) => {
    try {
      const snap = await db.getWorkspaceSnapshot(res.locals.currentUser);
      const perms = buildPerms(res.locals.currentUser?.role);
      res.json({ ok: true, success: true, ...snap, permissions: perms });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลพื้นที่ทำงานได้' });
    }
  });

  rootRouter.get('/api/design/users', requireApiAuth, requirePerm('page_design_studio'), (_req, res) => {
    res.json({ ok: true, users: db.getRegisteredUsersDirectory() });
  });

  rootRouter.get(
    '/api/design/projects/:id',
    requireApiAuth,
    requirePerm('page_design_studio'),
    requireDocAccess('viewer'),
    async (req, res) => {
      try {
        const actor = getActor(res);
        const proj = await db.getProjectById(String(req.params.id || ''), actor, res.locals.designLinkToken);
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์งานออกแบบ' });
          return;
        }
        res.json({ ok: true, project: proj, myRole: proj.myRole, presence: collabHub.listPresence(proj.id) });
      } catch (err) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดโปรเจกต์' });
      }
    }
  );

  rootRouter.post('/api/design/projects', requireApiAuth, requirePerm('design_create', 'ไม่มีสิทธิ์สร้างงานออกแบบใหม่'), async (req, res) => {
    try {
      const proj = await db.createProject(req.body || {}, getActor(res));
      logDesignAudit(res, 'DESIGN_CREATE_PROJECT', proj?.id ?? null, `สร้างงานออกแบบส่วนตัว: ${proj?.name || 'Untitled'} (${proj?.width || ''}x${proj?.height || ''})`);
      res.status(201).json({ ok: true, project: proj });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถสร้างโปรเจกต์ได้' });
    }
  });

  rootRouter.put(
    '/api/design/projects/:id',
    requireApiAuth,
    requireDocAccess('editor'),
    async (req, res) => {
      try {
        const body = req.body || {};
        const projId = String(req.params.id || '');
        const docRole = res.locals.designDocRole;
        const actor = getActor(res);

        // Enforce owner-only flags even for editors
        if ((body.isDeleted !== undefined || body.isArchived !== undefined || body.isFavorite !== undefined) && docRole !== 'owner') {
          if (body.isDeleted !== undefined || body.isArchived !== undefined) {
            res.status(403).json({ ok: false, error: 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถเก็บเข้าคลังหรือลบเอกสารได้' });
            return;
          }
        }

        const createVersion = Boolean(body.createVersion);
        const versionLabel = typeof body.versionLabel === 'string' ? body.versionLabel : undefined;
        const proj = await db.updateProject(projId, body, actor, {
          createVersion,
          versionLabel,
          forceOverwrite: Boolean(body.forceOverwrite),
        });
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์งานออกแบบ' });
          return;
        }
        collabHub.notifyDocumentSaved(proj.id, proj, typeof body.clientId === 'string' ? body.clientId : null);
        logDesignAudit(
          res,
          createVersion ? 'DESIGN_CREATE_VERSION' : 'DESIGN_UPDATE_PROJECT',
          proj?.id ?? projId,
          `${createVersion ? `บันทึกเวอร์ชันงานออกแบบ (${versionLabel || 'Snapshot'})` : 'บันทึกแก้ไขงานออกแบบ'}: ${proj?.name || projId}`
        );
        res.json({ ok: true, project: proj });
      } catch (err) {
        if (err?.code === 'VERSION_CONFLICT' || err?.statusCode === 409) {
          res.status(409).json({
            ok: false,
            code: 'VERSION_CONFLICT',
            currentVersion: err.currentVersion,
            serverUpdatedAt: err.serverUpdatedAt,
            serverUpdatedBy: err.serverUpdatedBy,
            error: err.message,
          });
          return;
        }
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกโปรเจกต์ได้' });
      }
    }
  );

  rootRouter.put(
    '/api/design/projects/:id/review',
    requireApiAuth,
    requireDocAccess('editor', 'เฉพาะเจ้าของหรือผู้แก้ไขเอกสารเท่านั้นที่เปลี่ยนสถานะตรวจงานได้'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const proj = await db.updateProjectReview(projId, req.body || {}, getActor(res));
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์งานออกแบบ' });
          return;
        }
        logDesignAudit(res, 'DESIGN_REVIEW_STATUS', proj.id, `อัปเดตสถานะตรวจงานเป็น ${proj.reviewStatus}: ${proj.name}`);
        res.json({ ok: true, project: proj });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'อัปเดตสถานะตรวจงานไม่สำเร็จ' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/duplicate',
    requireApiAuth,
    requirePerm('design_create', 'ไม่มีสิทธิ์ทำสำเนางานออกแบบ'),
    requireDocAccess('viewer'),
    async (req, res) => {
      try {
        const srcId = String(req.params.id || '');
        const proj = await db.duplicateProject(srcId, getActor(res));
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์ต้นฉบับ' });
          return;
        }
        logDesignAudit(res, 'DESIGN_DUPLICATE_PROJECT', proj?.id ?? null, `ทำสำเนางานออกแบบ: ${proj?.name || proj?.id || ''} (จาก #${srcId})`);
        res.status(201).json({ ok: true, project: proj });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถทำสำเนาโปรเจกต์ได้' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/archive',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถจัดเก็บเอกสารได้'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const isArchived = req.body?.archived !== undefined ? Boolean(req.body.archived) : true;
        const proj = await db.setProjectArchived(projId, isArchived, getActor(res));
        logDesignAudit(res, isArchived ? 'DESIGN_ARCHIVE_PROJECT' : 'DESIGN_UNARCHIVE_PROJECT', projId, `${isArchived ? 'จัดเก็บเข้าคลัง' : 'นำออกจากคลัง'}: ${proj?.name || projId}`);
        res.json({ ok: true, project: proj });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถดำเนินการได้' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/restore',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถกู้คืนเอกสารได้'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const proj = await db.updateProject(projId, { isDeleted: false }, getActor(res));
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์ที่ต้องการกู้คืน' });
          return;
        }
        logDesignAudit(res, 'DESIGN_RESTORE_PROJECT', proj?.id ?? projId, `กู้คืนงานออกแบบจากถังขยะ: ${proj?.name || projId}`);
        res.json({ ok: true, project: proj });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถกู้คืนโปรเจกต์ได้' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/transfer-ownership',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถโอนกรรมสิทธิ์ได้'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const targetId = String(req.body?.targetUserId || req.body?.email || '').trim();
        const targetUser = db.findRegisteredUserByIdentifier(targetId);
        if (!targetUser) {
          res.status(404).json({ ok: false, error: 'ไม่พบผู้ใช้งานปลายทางในระบบ' });
          return;
        }
        const proj = await db.transferOwnership(projId, targetUser, getActor(res));
        collabHub.updateUserRole(projId, targetUser.username, 'owner');
        collabHub.updateUserRole(projId, getActor(res).username, 'editor');
        logDesignAudit(res, 'DESIGN_TRANSFER_OWNERSHIP', projId, `โอนกรรมสิทธิ์เอกสาร #${projId} ให้กับ ${targetUser.name} (${targetUser.username})`);
        res.json({ ok: true, project: proj });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโอนกรรมสิทธิ์ได้' });
      }
    }
  );

  rootRouter.delete(
    '/api/design/projects/:id',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถลบเอกสารได้'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const permanent = String(req.query?.permanent || '') === '1';
        const ok = await db.deleteProject(projId, permanent, getActor(res));
        if (!ok) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์' });
          return;
        }
        collabHub.disconnectAllForProject(projId, permanent ? 'เอกสารนี้ถูกลบถาวรแล้ว' : 'เอกสารนี้ถูกย้ายลงถังขยะแล้ว');
        logDesignAudit(
          res,
          permanent ? 'DESIGN_DELETE_PROJECT' : 'DESIGN_TRASH_PROJECT',
          projId,
          permanent ? `ลบงานออกแบบถาวร #${projId}` : `ย้ายงานออกแบบลงถังขยะ #${projId}`
        );
        res.json({ ok: true, permanent });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบโปรเจกต์ได้' });
      }
    }
  );

  // ── Sharing, Collaborators, Link Sharing & Invitations API ──
  rootRouter.get(
    '/api/design/projects/:id/sharing',
    requireApiAuth,
    requireDocAccess('viewer'),
    (req, res) => {
      const details = db.getSharingDetails(String(req.params.id || ''), getActor(res));
      if (!details) {
        res.status(404).json({ ok: false, error: 'ไม่พบเอกสาร' });
        return;
      }
      res.json({ ok: true, ...details });
    }
  );

  rootRouter.put(
    '/api/design/projects/:id/sharing/link',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่เปลี่ยนการตั้งค่าลิงก์แชร์ได้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const accessMode = String(req.body?.accessMode || 'private');
        const regenerateToken = Boolean(req.body?.regenerateToken);
        const result = db.updateLinkSharing(projId, { accessMode, regenerateToken }, getActor(res));
        if (!result) {
          res.status(404).json({ ok: false, error: 'ไม่พบเอกสาร' });
          return;
        }
        // Immediately revoke/downgrade existing link-based WebSocket sessions
        collabHub.revokeLinkGuests(projId, result.accessMode);
        const shareUrl = result.rawLinkToken
          ? `${buildShareBaseUrl(req)}/design?project=${encodeURIComponent(projId)}&linkToken=${encodeURIComponent(result.rawLinkToken)}`
          : null;
        logDesignAudit(res, 'DESIGN_LINK_SHARING_CHANGED', projId, `เปลี่ยนโหมดแชร์ลิงก์เอกสาร #${projId} เป็น ${result.accessMode}`);
        res.json({ ok: true, ...result, shareUrl });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตการแชร์ลิงก์ได้' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/invitations',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถเชิญผู้ร่วมงานได้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const { invitation, rawToken } = db.createInvitation(projId, req.body || {}, getActor(res));
        const inviteUrl = `${buildShareBaseUrl(req)}/design?invite=${encodeURIComponent(rawToken)}`;
        logDesignAudit(res, 'DESIGN_INVITE_COLLABORATOR', projId, `เชิญ ${invitation.recipientName} (${invitation.role}) เข้าร่วมเอกสาร #${projId}`);
        res.status(201).json({ ok: true, invitation, inviteUrl });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถส่งคำเชิญได้' });
      }
    }
  );

  rootRouter.post('/api/design/invitations/:invId/resend', requireApiAuth, (req, res) => {
    try {
      const invId = String(req.params.invId || '');
      const existing = db.findInvitationById(invId);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'ไม่พบคำเชิญ' });
        return;
      }
      const proj = db.getRawProjectById(existing.documentId);
      const actor = getActor(res);
      if (!proj || db.resolveDocumentAccess(proj, actor) !== 'owner') {
        res.status(403).json({ ok: false, error: 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถส่งคำเชิญซ้ำได้' });
        return;
      }
      const { invitation, rawToken } = db.resendInvitation(invId, actor, req.body?.expiresInDays);
      const inviteUrl = `${buildShareBaseUrl(req)}/design?invite=${encodeURIComponent(rawToken)}`;
      logDesignAudit(res, 'DESIGN_RESEND_INVITATION', proj.id, `ส่งคำเชิญซ้ำให้ ${invitation.recipientName}`);
      res.json({ ok: true, invitation, inviteUrl });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถส่งคำเชิญซ้ำได้' });
    }
  });

  rootRouter.post('/api/design/invitations/:invId/revoke', requireApiAuth, (req, res) => {
    try {
      const invId = String(req.params.invId || '');
      const existing = db.findInvitationById(invId);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'ไม่พบคำเชิญ' });
        return;
      }
      const proj = db.getRawProjectById(existing.documentId);
      const actor = getActor(res);
      if (!proj || db.resolveDocumentAccess(proj, actor) !== 'owner') {
        res.status(403).json({ ok: false, error: 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถยกเลิกคำเชิญได้' });
        return;
      }
      const invitation = db.revokeInvitation(invId, actor);
      logDesignAudit(res, 'DESIGN_REVOKE_INVITATION', proj.id, `ยกเลิกคำเชิญของ ${invitation.recipientName}`);
      res.json({ ok: true, invitation });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถยกเลิกคำเชิญได้' });
    }
  });

  rootRouter.post('/api/design/invitations/accept', requireApiAuth, (req, res) => {
    try {
      const rawToken = String(req.body?.token || '').trim();
      if (!rawToken) {
        res.status(400).json({ ok: false, error: 'ไม่พบรหัสคำเชิญ' });
        return;
      }
      const actor = getActor(res);
      const project = db.acceptInvitationByToken(rawToken, actor);
      logDesignAudit(res, 'DESIGN_ACCEPT_INVITATION', project.id, `ตอบรับคำเชิญเข้าร่วมเอกสาร: ${project.name}`);
      res.json({ ok: true, project });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถตอบรับคำเชิญได้' });
    }
  });

  rootRouter.post('/api/design/invitations/:invId/accept', requireApiAuth, (req, res) => {
    try {
      const actor = getActor(res);
      const project = db.acceptInvitationById(String(req.params.invId || ''), actor);
      logDesignAudit(res, 'DESIGN_ACCEPT_INVITATION', project.id, `ตอบรับคำเชิญเข้าร่วมเอกสาร: ${project.name}`);
      res.json({ ok: true, project });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถตอบรับคำเชิญได้' });
    }
  });

  rootRouter.post('/api/design/invitations/:invId/decline', requireApiAuth, (req, res) => {
    try {
      const actor = getActor(res);
      const result = db.declineInvitationById(String(req.params.invId || ''), actor);
      logDesignAudit(res, 'DESIGN_DECLINE_INVITATION', result.id, `ปฏิเสธคำเชิญ #${result.id}`);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถปฏิเสธคำเชิญได้' });
    }
  });

  rootRouter.put(
    '/api/design/projects/:id/collaborators/:userId',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถเปลี่ยนสิทธิ์ผู้ร่วมงานได้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const targetUserId = String(req.params.userId || '');
        const nextRole = String(req.body?.role || '');
        const details = db.upsertCollaboratorRole(projId, targetUserId, nextRole, getActor(res));
        collabHub.updateUserRole(projId, targetUserId, nextRole);
        logDesignAudit(res, 'DESIGN_CHANGE_COLLABORATOR_ROLE', projId, `เปลี่ยนสิทธิ์ ${targetUserId} เป็น ${nextRole}`);
        res.json({ ok: true, ...details });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสิทธิ์ได้' });
      }
    }
  );

  rootRouter.delete(
    '/api/design/projects/:id/collaborators/:userId',
    requireApiAuth,
    requireDocAccess('owner', 'เฉพาะเจ้าของเอกสารเท่านั้นที่สามารถถอนสิทธิ์ผู้ร่วมงานได้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const targetUserId = String(req.params.userId || '');
        const ok = db.removeCollaborator(projId, targetUserId, getActor(res));
        if (!ok) {
          res.status(404).json({ ok: false, error: 'ไม่พบผู้ร่วมงานรายนี้' });
          return;
        }
        // Immediately disconnect active WebSocket connections for the revoked user
        const disconnected = collabHub.revokeUserAccess(projId, targetUserId, 'เจ้าของเอกสารยกเลิกสิทธิ์การเข้าถึงของคุณแล้ว');
        logDesignAudit(res, 'DESIGN_REVOKE_COLLABORATOR', projId, `ถอนสิทธิ์ ${targetUserId} ออกจากเอกสาร #${projId}`);
        res.json({ ok: true, disconnected });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถถอนสิทธิ์ได้' });
      }
    }
  );

  // ── Comments & Discussions API ──
  rootRouter.get(
    '/api/design/projects/:id/comments',
    requireApiAuth,
    requireDocAccess('viewer'),
    (req, res) => {
      const comments = db.listComments(String(req.params.id || ''));
      res.json({ ok: true, comments });
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/comments',
    requireApiAuth,
    requireDocAccess('commenter', 'สิทธิ์ของคุณคือดูอย่างเดียว ไม่สามารถแสดงความคิดเห็นได้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const comment = db.addComment(projId, req.body || {}, getActor(res));
        collabHub.notifyCommentUpdated(projId, { action: 'added', commentId: comment.id });
        logDesignAudit(res, 'DESIGN_ADD_COMMENT', projId, `เพิ่มความคิดเห็นในเอกสาร #${projId}`);
        res.status(201).json({ ok: true, comment });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถเพิ่มความคิดเห็นได้' });
      }
    }
  );

  rootRouter.put(
    '/api/design/projects/:id/comments/:commentId',
    requireApiAuth,
    requireDocAccess('commenter', 'คุณไม่มีสิทธิ์จัดการความคิดเห็นในเอกสารนี้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const commentId = String(req.params.commentId || '');
        const comment = db.updateComment(projId, commentId, req.body || {}, getActor(res), res.locals.designDocRole);
        if (!comment) {
          res.status(404).json({ ok: false, error: 'ไม่พบความคิดเห็น' });
          return;
        }
        collabHub.notifyCommentUpdated(projId, { action: 'updated', commentId });
        res.json({ ok: true, comment });
      } catch (err) {
        res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไขความคิดเห็นได้' });
      }
    }
  );

  rootRouter.delete(
    '/api/design/projects/:id/comments/:commentId',
    requireApiAuth,
    requireDocAccess('commenter', 'คุณไม่มีสิทธิ์ลบความคิดเห็นนี้'),
    (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const commentId = String(req.params.commentId || '');
        const ok = db.deleteComment(projId, commentId, getActor(res), res.locals.designDocRole);
        if (!ok) {
          res.status(404).json({ ok: false, error: 'ไม่พบความคิดเห็น' });
          return;
        }
        collabHub.notifyCommentUpdated(projId, { action: 'deleted', commentId });
        res.json({ ok: true });
      } catch (err) {
        res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบความคิดเห็นได้' });
      }
    }
  );

  // ── Immutable Activity Log API (Read-Only) ──
  rootRouter.get(
    '/api/design/projects/:id/activity',
    requireApiAuth,
    requireDocAccess('viewer'),
    (req, res) => {
      const limit = Number(req.query?.limit || 150);
      const logs = db.listActivityLogs(String(req.params.id || ''), limit);
      res.json({ ok: true, activityLogs: logs });
    }
  );

  // ── Version History & Compare API ──
  rootRouter.get(
    '/api/design/projects/:id/versions',
    requireApiAuth,
    requireDocAccess('viewer'),
    async (req, res) => {
      try {
        const versions = await db.listVersions(String(req.params.id || ''));
        res.json({ ok: true, versions });
      } catch (err) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'โหลดประวัติเวอร์ชันไม่สำเร็จ' });
      }
    }
  );

  rootRouter.get(
    '/api/design/projects/:id/versions/compare',
    requireApiAuth,
    requireDocAccess('viewer'),
    async (req, res) => {
      try {
        const fromId = String(req.query?.from || '').trim();
        const toId = String(req.query?.to || 'current').trim();
        if (!fromId) {
          res.status(400).json({ ok: false, error: 'กรุณาเลือกเวอร์ชันที่ต้องการเปรียบเทียบ' });
          return;
        }
        const comparison = await db.compareVersions(String(req.params.id || ''), fromId, toId);
        if (!comparison) {
          res.status(404).json({ ok: false, error: 'ไม่พบเอกสารหรือเวอร์ชัน' });
          return;
        }
        res.json({ ok: true, ...comparison });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถเปรียบเทียบเวอร์ชันได้' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/versions',
    requireApiAuth,
    requireDocAccess('editor'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const label = String(req.body?.label || 'บันทึกเวอร์ชันด้วยตนเอง').trim().slice(0, 120);
        const proj = await db.updateProject(projId, req.body || {}, getActor(res), {
          createVersion: true,
          versionLabel: label,
        });
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบโปรเจกต์' });
          return;
        }
        const versions = await db.listVersions(proj.id);
        logDesignAudit(res, 'DESIGN_CREATE_VERSION', proj.id, `บันทึกเวอร์ชันงานออกแบบ: ${proj?.name || proj.id} (${label})`);
        res.status(201).json({ ok: true, project: proj, versions });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'สร้างเวอร์ชันไม่สำเร็จ' });
      }
    }
  );

  rootRouter.post(
    '/api/design/projects/:id/versions/:versionId/restore',
    requireApiAuth,
    requireDocAccess('editor'),
    async (req, res) => {
      try {
        const projId = String(req.params.id || '');
        const verId = String(req.params.versionId || '');
        const proj = await db.restoreVersion(projId, verId, getActor(res));
        if (!proj) {
          res.status(404).json({ ok: false, error: 'ไม่พบเวอร์ชันที่ต้องการกู้คืน' });
          return;
        }
        collabHub.notifyDocumentSaved(proj.id, proj, null);
        const versions = await db.listVersions(proj.id);
        logDesignAudit(res, 'DESIGN_RESTORE_VERSION', proj.id, `กู้คืนเวอร์ชัน #${verId} ของงานออกแบบ: ${proj?.name || proj.id}`);
        res.json({ ok: true, project: proj, versions });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'กู้คืนเวอร์ชันไม่สำเร็จ' });
      }
    }
  );

  // ── Personal Folder Management API ──
  rootRouter.post('/api/design/folders', requireApiAuth, requirePerm('design_create'), async (req, res) => {
    try {
      const folder = await db.createFolder(req.body || {}, getActor(res));
      logDesignAudit(res, 'DESIGN_CREATE_FOLDER', folder?.id ?? null, `สร้างโฟลเดอร์ส่วนตัว: ${folder?.name || ''}`);
      res.status(201).json({ ok: true, folder });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'สร้างโฟลเดอร์ไม่สำเร็จ' });
    }
  });

  rootRouter.put('/api/design/folders/:id', requireApiAuth, requirePerm('design_edit'), async (req, res) => {
    try {
      const folderId = String(req.params.id || '');
      const folder = await db.updateFolder(folderId, req.body || {}, getActor(res));
      if (!folder) {
        res.status(404).json({ ok: false, error: 'ไม่พบโฟลเดอร์' });
        return;
      }
      logDesignAudit(res, 'DESIGN_UPDATE_FOLDER', folder?.id ?? folderId, `แก้ไขโฟลเดอร์: ${folder?.name || folderId}`);
      res.json({ ok: true, folder });
    } catch (err) {
      res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'แก้ไขโฟลเดอร์ไม่สำเร็จ' });
    }
  });

  rootRouter.delete('/api/design/folders/:id', requireApiAuth, async (req, res) => {
    try {
      const folderId = String(req.params.id || '');
      const ok = await db.deleteFolder(folderId, getActor(res));
      if (!ok) {
        res.status(404).json({ ok: false, error: 'ไม่พบโฟลเดอร์' });
        return;
      }
      logDesignAudit(res, 'DESIGN_DELETE_FOLDER', folderId, `ลบโฟลเดอร์ #${folderId}`);
      res.json({ ok: true });
    } catch (err) {
      res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'ลบโฟลเดอร์ไม่สำเร็จ' });
    }
  });

  // ── Templates API (Personal & Organization Scopes) ──
  rootRouter.post('/api/design/templates', requireApiAuth, async (req, res) => {
    try {
      const scope = req.body?.scope === 'personal' ? 'personal' : 'organization';
      const role = res.locals.currentUser?.role;
      if (scope === 'personal') {
        if (!auth.hasPermission(role, 'design_create')) {
          res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์สร้างเทมเพลตส่วนตัว' });
          return;
        }
      } else if (!auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์บันทึกเทมเพลตกลางขององค์กร' });
        return;
      }
      const template = await db.createTemplate(req.body || {}, getActor(res));
      logDesignAudit(res, 'DESIGN_CREATE_TEMPLATE', template?.id ?? null, `บันทึกเทมเพลต (${scope}): ${template?.name || ''}`);
      res.status(201).json({ ok: true, template });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'บันทึกเทมเพลตไม่สำเร็จ' });
    }
  });

  rootRouter.put('/api/design/templates/:id', requireApiAuth, async (req, res) => {
    try {
      const tplId = String(req.params.id || '');
      const existing = db.getTemplateById(tplId);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'ไม่พบเทมเพลต' });
        return;
      }
      const actor = getActor(res);
      const role = res.locals.currentUser?.role;
      if (existing.scope === 'organization' && !auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์แก้ไขเทมเพลตกลางขององค์กร' });
        return;
      }
      const template = await db.updateTemplate(tplId, req.body || {}, actor);
      logDesignAudit(res, 'DESIGN_UPDATE_TEMPLATE', tplId, `แก้ไขเทมเพลต: ${template?.name || tplId}`);
      res.json({ ok: true, template });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'แก้ไขเทมเพลตไม่สำเร็จ' });
    }
  });

  rootRouter.delete('/api/design/templates/:id', requireApiAuth, async (req, res) => {
    try {
      const tplId = String(req.params.id || '');
      const existing = db.getTemplateById(tplId);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'ไม่พบเทมเพลต' });
        return;
      }
      const actor = getActor(res);
      const role = res.locals.currentUser?.role;
      if (existing.scope !== 'personal' && !auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์ลบเทมเพลตกลางขององค์กร' });
        return;
      }
      const ok = await db.deleteTemplate(tplId, actor);
      if (!ok) {
        res.status(404).json({ ok: false, error: 'ไม่พบเทมเพลต' });
        return;
      }
      logDesignAudit(res, 'DESIGN_DELETE_TEMPLATE', tplId, `ลบเทมเพลต #${tplId}`);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ลบเทมเพลตไม่สำเร็จ' });
    }
  });

  // ── Brand Kits API (Personal & Organization Identity) ──
  rootRouter.get('/api/design/brand-kits', requireApiAuth, requirePerm('page_design_studio'), (_req, res) => {
    res.json({ ok: true, brandKits: db.listBrandKits(getActor(res)) });
  });

  rootRouter.post('/api/design/brand-kits', requireApiAuth, async (req, res) => {
    try {
      const scope = req.body?.scope === 'personal' ? 'personal' : 'organization';
      const role = res.locals.currentUser?.role;
      if (scope === 'personal' && !auth.hasPermission(role, 'design_create')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์สร้างชุดแบรนด์ส่วนตัว' });
        return;
      }
      if (scope === 'organization' && !auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์จัดการชุดแบรนด์กลางขององค์กร' });
        return;
      }
      const brandKit = await db.createBrandKit(req.body || {}, getActor(res));
      logDesignAudit(res, 'DESIGN_CREATE_BRAND_KIT', brandKit.id, `สร้างชุดแบรนด์ (${scope}): ${brandKit.name}`);
      res.status(201).json({ ok: true, brandKit });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'สร้าง Brand Kit ไม่สำเร็จ' });
    }
  });

  rootRouter.put('/api/design/brand-kits/:id', requireApiAuth, async (req, res) => {
    try {
      const kitId = String(req.params.id || '');
      const existing = db.getBrandKitById(kitId);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'ไม่พบชุดแบรนด์' });
        return;
      }
      const role = res.locals.currentUser?.role;
      if (existing.scope === 'organization' && !auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์แก้ไขชุดแบรนด์กลางขององค์กร' });
        return;
      }
      const brandKit = await db.updateBrandKit(kitId, req.body || {}, getActor(res));
      logDesignAudit(res, 'DESIGN_UPDATE_BRAND_KIT', kitId, `อัปเดตชุดแบรนด์: ${brandKit.name}`);
      res.json({ ok: true, brandKit });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'อัปเดต Brand Kit ไม่สำเร็จ' });
    }
  });

  rootRouter.delete('/api/design/brand-kits/:id', requireApiAuth, async (req, res) => {
    try {
      const kitId = String(req.params.id || '');
      const existing = db.getBrandKitById(kitId);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'ไม่พบชุดแบรนด์' });
        return;
      }
      const role = res.locals.currentUser?.role;
      if (existing.scope === 'organization' && !auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์ลบชุดแบรนด์กลางขององค์กร' });
        return;
      }
      const ok = await db.deleteBrandKit(kitId, getActor(res));
      if (!ok) {
        res.status(404).json({ ok: false, error: 'ไม่พบชุดแบรนด์' });
        return;
      }
      logDesignAudit(res, 'DESIGN_DELETE_BRAND_KIT', kitId, `ลบชุดแบรนด์ #${kitId}`);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ลบ Brand Kit ไม่สำเร็จ' });
    }
  });

  // ── Asset Upload & Sharp Image Processing API ──
  rootRouter.post(
    '/api/design/assets',
    requireApiAuth,
    requirePerm('design_create'),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ ok: false, error: err?.message || 'อัปโหลดไฟล์ไม่สำเร็จ' });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        if (!req.file?.buffer) {
          res.status(400).json({ ok: false, error: 'กรุณาเลือกไฟล์รูปภาพ' });
          return;
        }
        const rawName = String(req.body?.name || req.file.originalname || 'image.png');
        const origName = decodeUploadedFilename(rawName);
        const ext = path.extname(origName).toLowerCase() || path.extname(req.file.originalname || '').toLowerCase() || '.png';
        const cleanName = path.basename(origName, path.extname(origName)).slice(0, 120).trim() || 'image';
        const storedName = `media_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}${ext}`;
        const destPath = path.join(db.uploadsDir, storedName);

        let bufferToSave = req.file.buffer;
        let width = null;
        let height = null;

        if (ext === '.svg') {
          bufferToSave = sanitizeSvgBuffer(req.file.buffer);
        } else {
          try {
            const meta = await sharp(req.file.buffer).metadata();
            width = meta.width || null;
            height = meta.height || null;
            if ((width || 0) > 3600 || (height || 0) > 3600) {
              bufferToSave = await sharp(req.file.buffer)
                .resize(3600, 3600, { fit: 'inside', withoutEnlargement: true })
                .toBuffer();
              const resizedMeta = await sharp(bufferToSave).metadata();
              width = resizedMeta.width || width;
              height = resizedMeta.height || height;
            }
          } catch {}
        }

        fs.writeFileSync(destPath, bufferToSave);

        const asset = await db.addAsset({
          name: cleanName,
          filename: storedName,
          mimeType: ext === '.svg' ? 'image/svg+xml' : (req.file.mimetype || 'image/png'),
          sizeBytes: bufferToSave.length,
          width,
          height,
          url: `/design-uploads/${encodeURIComponent(storedName)}`,
          ownerId: getActor(res).username,
        });
        logDesignAudit(res, 'DESIGN_UPLOAD_ASSET', asset?.id ?? storedName, `อัปโหลดไฟล์สื่อส่วนตัว: ${asset?.name || cleanName}`);
        res.status(201).json({ ok: true, asset });
      } catch (err) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถประมวลผลไฟล์รูปภาพได้' });
      }
    }
  );

  rootRouter.delete('/api/design/assets/:id', requireApiAuth, async (req, res) => {
    try {
      const assetId = String(req.params.id || '');
      const ok = await db.deleteAsset(assetId, getActor(res));
      if (!ok) {
        res.status(404).json({ ok: false, error: 'ไม่พบไฟล์สื่อ' });
        return;
      }
      logDesignAudit(res, 'DESIGN_DELETE_ASSET', assetId, `ลบไฟล์สื่อส่วนตัว #${assetId}`);
      res.json({ ok: true });
    } catch (err) {
      res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบไฟล์สื่อได้' });
    }
  });

  // ── Fonts Catalog (All Google Fonts) & External Font Import API ──
  rootRouter.get('/api/design/fonts', requireApiAuth, requirePerm('page_design_studio'), (_req, res) => {
    try {
      const fonts = db.listFonts(getActor(res));
      res.json({ ok: true, fonts });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดคลังฟอนต์ได้' });
    }
  });

  rootRouter.get('/api/design/fonts/google', requireApiAuth, requirePerm('page_design_studio'), async (req, res) => {
    try {
      const result = await googleFontsCatalog.queryGoogleFonts({
        q: typeof req.query?.q === 'string' ? req.query.q : '',
        category: typeof req.query?.category === 'string' ? req.query.category : '',
        subset: typeof req.query?.subset === 'string' ? req.query.subset : '',
        sort: typeof req.query?.sort === 'string' ? req.query.sort : 'popularity',
        offset: req.query?.offset,
        limit: req.query?.limit,
        refresh: String(req.query?.refresh || '') === '1',
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการ Google Fonts ได้' });
    }
  });

  rootRouter.post(
    '/api/design/fonts/upload',
    requireApiAuth,
    (req, res, next) => {
      fontUpload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ ok: false, error: err?.message || 'อัปโหลดไฟล์ฟอนต์ไม่สำเร็จ' });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        const scope = req.body?.scope === 'organization' ? 'organization' : 'personal';
        const role = res.locals.currentUser?.role;
        if (scope === 'personal' && !auth.hasPermission(role, 'design_create')) {
          res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์นำเข้าฟอนต์ส่วนตัว' });
          return;
        }
        if (scope === 'organization' && !auth.hasPermission(role, 'design_manage_templates')) {
          res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์นำเข้าฟอนต์กลางขององค์กร' });
          return;
        }
        if (!req.file?.buffer) {
          res.status(400).json({ ok: false, error: 'กรุณาเลือกไฟล์ฟอนต์ (.ttf, .otf, .woff, .woff2)' });
          return;
        }
        const origName = decodeUploadedFilename(req.file.originalname || 'font.ttf');
        const ext = path.extname(origName).toLowerCase();
        if (!ALLOWED_FONT_EXTS.has(ext) || !FONT_EXT_META[ext]) {
          res.status(400).json({ ok: false, error: 'รองรับเฉพาะไฟล์ฟอนต์ TTF, OTF, WOFF และ WOFF2 เท่านั้น' });
          return;
        }
        if (!isValidFontBuffer(req.file.buffer, ext)) {
          res.status(400).json({ ok: false, error: 'ไฟล์ที่อัปโหลดไม่ใช่ไฟล์ฟอนต์ที่ถูกต้อง (Signature ไม่ตรงตามมาตรฐาน)' });
          return;
        }

        const rawFamily = String(req.body?.family || path.basename(origName, ext) || '').trim();
        const family = rawFamily.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150);
        if (!family) {
          res.status(400).json({ ok: false, error: 'กรุณาระบุชื่อฟอนต์ (Font Family)' });
          return;
        }

        const storedName = `font_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}${ext}`;
        const destPath = path.join(db.fontsUploadsDir, storedName);
        fs.writeFileSync(destPath, req.file.buffer);

        const extMeta = FONT_EXT_META[ext];
        const weight = String(req.body?.weight || '400').trim() || '400';
        const style = req.body?.style === 'italic' ? 'italic' : 'normal';
        const category = String(req.body?.category || 'Sans Serif').trim() || 'Sans Serif';

        const font = await db.addFont(
          {
            family,
            source: 'upload',
            category,
            weight,
            style,
            variants: [style === 'italic' ? `${weight}i` : weight],
            subsets: ['thai', 'latin'],
            fileUrl: `/design-font-uploads/${encodeURIComponent(storedName)}`,
            filename: storedName,
            format: extMeta.format,
            mimeType: extMeta.mimeType,
            sizeBytes: req.file.buffer.length,
            scope,
          },
          getActor(res)
        );
        logDesignAudit(res, 'DESIGN_UPLOAD_FONT', font.id, `นำเข้าฟอนต์ (${scope}): ${font.family}`);
        res.status(201).json({ ok: true, font });
      } catch (err) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถนำเข้าไฟล์ฟอนต์ได้' });
      }
    }
  );

  rootRouter.post('/api/design/fonts/url', requireApiAuth, async (req, res) => {
    try {
      const body = req.body || {};
      const scope = body.scope === 'organization' ? 'organization' : 'personal';
      const role = res.locals.currentUser?.role;
      if (scope === 'personal' && !auth.hasPermission(role, 'design_create')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์นำเข้าฟอนต์ส่วนตัว' });
        return;
      }
      if (scope === 'organization' && !auth.hasPermission(role, 'design_manage_templates')) {
        res.status(403).json({ ok: false, error: 'ไม่มีสิทธิ์นำเข้าฟอนต์กลางขององค์กร' });
        return;
      }

      const source = ['url', 'stylesheet', 'google'].includes(body.source) ? body.source : 'url';
      const family = String(body.family || '').replace(/[\r\n"'`{}<>]/g, '').trim().slice(0, 150);
      if (!family) {
        res.status(400).json({ ok: false, error: 'กรุณาระบุชื่อฟอนต์ (Font Family)' });
        return;
      }

      let fileUrl = null;
      let stylesheetUrl = null;
      let format = null;
      let variants = Array.isArray(body.variants) ? body.variants : [String(body.weight || '400')];
      let subsets = Array.isArray(body.subsets) ? body.subsets : ['thai', 'latin'];
      let category = String(body.category || 'Sans Serif');

      if (source === 'url') {
        const rawUrl = String(body.fileUrl || body.url || '').trim();
        if (!isSafeExternalFontUrl(rawUrl)) {
          res.status(400).json({ ok: false, error: 'URL ไฟล์ฟอนต์ต้องขึ้นต้นด้วย https:// หรือ http://' });
          return;
        }
        fileUrl = rawUrl;
        const lower = rawUrl.split('?')[0].toLowerCase();
        if (lower.endsWith('.woff2')) format = 'woff2';
        else if (lower.endsWith('.woff')) format = 'woff';
        else if (lower.endsWith('.otf')) format = 'opentype';
        else if (lower.endsWith('.ttf')) format = 'truetype';
      } else if (source === 'stylesheet') {
        const rawCss = String(body.stylesheetUrl || body.url || '').trim();
        if (!isSafeExternalFontUrl(rawCss)) {
          res.status(400).json({ ok: false, error: 'URL ของ CSS Stylesheet ต้องขึ้นต้นด้วย https:// หรือ http://' });
          return;
        }
        stylesheetUrl = rawCss;
      } else if (source === 'google') {
        const meta = await googleFontsCatalog.findGoogleFont(family).catch(() => null);
        if (meta) {
          variants = meta.variants || variants;
          subsets = meta.subsets || subsets;
          category = meta.category || category;
        }
      }

      const font = await db.addFont(
        {
          family,
          source,
          category,
          weight: String(body.weight || '400'),
          style: body.style === 'italic' ? 'italic' : 'normal',
          variants,
          subsets,
          fileUrl,
          stylesheetUrl,
          format,
          scope,
        },
        getActor(res)
      );
      logDesignAudit(res, 'DESIGN_IMPORT_FONT', font.id, `เพิ่มฟอนต์ (${source}/${scope}): ${font.family}`);
      res.status(201).json({ ok: true, font });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกฟอนต์จากภายนอกได้' });
    }
  });

  rootRouter.delete('/api/design/fonts/:id', requireApiAuth, async (req, res) => {
    try {
      const fontId = String(req.params.id || '');
      const canManageOrg = auth.hasPermission(res.locals.currentUser?.role, 'design_manage_templates');
      const ok = await db.deleteFont(fontId, getActor(res), canManageOrg);
      if (!ok) {
        res.status(404).json({ ok: false, error: 'ไม่พบฟอนต์ที่ต้องการลบ' });
        return;
      }
      logDesignAudit(res, 'DESIGN_DELETE_FONT', fontId, `ลบฟอนต์ #${fontId}`);
      res.json({ ok: true });
    } catch (err) {
      res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบฟอนต์ได้' });
    }
  });

  // Server-side smart background cutout using Sharp
  rootRouter.post('/api/design/images/remove-bg', requireApiAuth, requirePerm('design_edit'), async (req, res) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const tolerance = Math.max(8, Math.min(110, Number(req.body?.tolerance || 36)));
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
      if (!match) {
        res.status(400).json({ ok: false, error: 'รูปแบบรูปภาพไม่ถูกต้อง (ต้องเป็น PNG, JPG หรือ WEBP)' });
        return;
      }
      const inputBuf = Buffer.from(match[2], 'base64');
      if (inputBuf.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ ok: false, error: 'ไฟล์ภาพมีขนาดใหญ่เกิน 15 MB' });
        return;
      }
      const { data, info } = await sharp(inputBuf)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const w = info.width;
      const h = info.height;
      const corners = [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ].map(([x, y]) => {
        const i = (y * w + x) * 4;
        return [data[i], data[i + 1], data[i + 2]];
      });

      const out = Buffer.from(data);
      const tolSq = tolerance * tolerance * 3;
      const softSq = (tolerance + 18) * (tolerance + 18) * 3;

      for (let idx = 0; idx < out.length; idx += 4) {
        const r = out[idx];
        const g = out[idx + 1];
        const b = out[idx + 2];
        let minDistSq = Infinity;
        for (const [cr, cg, cb] of corners) {
          const dSq = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
          if (dSq < minDistSq) minDistSq = dSq;
        }
        if (minDistSq <= tolSq) out[idx + 3] = 0;
        else if (minDistSq <= softSq) {
          const ratio = (minDistSq - tolSq) / Math.max(1, softSq - tolSq);
          out[idx + 3] = Math.round(out[idx + 3] * ratio);
        }
      }

      const resultPng = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
      logDesignAudit(res, 'DESIGN_REMOVE_BG', null, `ลบพื้นหลังภาพด้วยเครื่องมืออัจฉริยะ (${w}x${h})`);
      res.json({ ok: true, dataUrl: `data:image/png;base64,${resultPng.toString('base64')}`, width: w, height: h });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบพื้นหลังภาพได้' });
    }
  });

  // ── AI Design Assistant & Smart Magic Resize API ──
  rootRouter.get('/api/design/ai/status', requireApiAuth, requirePerm('page_design_studio'), (_req, res) => {
    res.json({ ok: true, ...getAiStatus(ctx) });
  });

  rootRouter.post('/api/design/ai/magic-resize', requireApiAuth, requirePerm('design_edit'), async (req, res) => {
    try {
      const pages = Array.isArray(req.body?.pages) ? req.body.pages : [];
      const fromWidth = Number(req.body?.fromWidth || 1080);
      const fromHeight = Number(req.body?.fromHeight || 1080);
      const toWidth = Number(req.body?.toWidth || 1080);
      const toHeight = Number(req.body?.toHeight || 1080);
      const result = deterministicMagicResize({ pages, fromWidth, fromHeight, toWidth, toHeight });
      logDesignAudit(res, 'DESIGN_MAGIC_RESIZE', req.body?.projectId || null, `ปรับขนาดอัจฉริยะ ${fromWidth}x${fromHeight} → ${toWidth}x${toHeight}`);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถปรับขนาดเอกสารได้' });
    }
  });

  rootRouter.post('/api/design/ai/suggest', requireApiAuth, requirePerm('design_ai_assist', 'ไม่มีสิทธิ์ใช้งาน AI Design Assistant'), async (req, res) => {
    const actor = getActor(res);
    if (!checkAiRateLimit(actor.username)) {
      res.status(429).json({ ok: false, error: 'เรียกใช้งาน AI ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่' });
      return;
    }

    const mode = String(req.body?.mode || 'layout').toLowerCase();
    const prompt = String(req.body?.prompt || '').trim();
    const currentText = String(req.body?.currentText || '').trim();

    if (mode !== 'critique' && !prompt && !currentText) {
      res.status(400).json({ ok: false, error: 'กรุณาพิมพ์คำอธิบายสิ่งที่ต้องการให้ AI ช่วยออกแบบ' });
      return;
    }

    try {
      const output = await runAiSuggestion(ctx, req.body || {});
      logDesignAudit(res, 'DESIGN_AI_SUGGEST', null, `เรียกใช้ AI Design Assistant (${output.mode}): ${prompt.slice(0, 80)}`);
      res.json({ ok: true, mode: output.mode, result: output.result });
    } catch (err) {
      const status = err?.statusCode || 502;
      res.status(status).json({
        ok: false,
        code: err?.code || 'AI_ERROR',
        error: err instanceof Error ? err.message : 'ไม่สามารถเรียกใช้บริการ AI ได้ในขณะนี้',
      });
    }
  });

  // ── Embedded Studio SPA Route (inside EDMS Core shell iframe) ──
  const serveStudioEmbed = (_req, res) => {
    const role = res.locals.currentUser?.role;
    if (!auth.hasPermission(role, 'page_design_studio')) {
      res.status(403).type('text/html; charset=utf-8').send(
        `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>ไม่มีสิทธิ์เข้าใช้งาน</title></head>` +
        `<body style="font-family:'Anuphan',sans-serif;padding:48px;text-align:center;background:#fafafa;color:#09090b;">` +
        `<h2>คุณไม่มีสิทธิ์เข้าใช้งาน Graphic Design Studio</h2><p><a href="/core" target="_top">กลับศูนย์กลางระบบ EDMS</a></p></body></html>`
      );
      return;
    }
    const indexHtml = path.join(appDistDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
      return;
    }
    res.status(503).type('text/html; charset=utf-8').send(
      `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>Graphic Design Studio</title></head>` +
      `<body style="font-family:'Anuphan',sans-serif;padding:48px;text-align:center;">` +
      `<h2>กำลังเตรียมไฟล์แอป Graphic Design Studio</h2><p>กรุณารัน <code>npm run build:design</code> แล้วรีเฟรชหน้านี้</p></body></html>`
    );
  };

  // ── Primary EDMS Core Shell Route (/design & /m_design) ──
  const renderDesignWorkspace = (expectedDevice) => async (req, res) => {
    const role = res.locals.currentUser?.role;
    const designPerms = buildPerms(role);
    if (!designPerms.view) {
      res.status(403).render('error', {
        message: 'คุณไม่มีสิทธิ์เข้าใช้งานระบบออกแบบกราฟิกและสื่อประชาสัมพันธ์',
        isMobile: expectedDevice === 'mobile',
      });
      return;
    }
    if (String(req.query?.standalone || '') === '1') {
      serveStudioEmbed(req, res);
      return;
    }
    const pairedPath = expectedDevice === 'mobile' ? '/design' : '/m_design';
    if (auth.redirectIfWrongDevice(req, res, expectedDevice, pairedPath)) return;

    const validTabs = new Set([
      'recent',
      'my_designs',
      'projects',
      'shared_with_me',
      'shared_by_me',
      'favorites',
      'templates',
      'archived',
      'trash',
    ]);
    const rawTab = String(req.query?.tab || 'my_designs').toLowerCase();
    const initialTab = validTabs.has(rawTab)
      ? (rawTab === 'projects' ? 'my_designs' : rawTab)
      : 'my_designs';

    const embedParams = new URLSearchParams();
    embedParams.set('embed', '1');
    if (initialTab !== 'my_designs') embedParams.set('tab', initialTab);
    if (req.query?.action === 'new') embedParams.set('action', 'new');
    if (typeof req.query?.project === 'string' && req.query.project.trim()) {
      embedParams.set('project', req.query.project.trim());
    }
    if (typeof req.query?.invite === 'string' && req.query.invite.trim()) {
      embedParams.set('invite', req.query.invite.trim());
    }
    if (typeof req.query?.linkToken === 'string' && req.query.linkToken.trim()) {
      embedParams.set('linkToken', req.query.linkToken.trim());
    }

    try {
      await ctx.renderModuleView(req, res, 'design', {
        isMobile: expectedDevice === 'mobile',
        activeNav: 'module_design',
        activeSubsystem: 'design',
        initialTab,
        designPerms,
        embedSrc: `/design-app/embed?${embedParams.toString()}`,
      });
    } catch (err) {
      res.status(500).type('text/html; charset=utf-8').send(
        `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>Graphic Design Studio</title></head>` +
        `<body style="font-family:'Anuphan',sans-serif;padding:48px;text-align:center;">` +
        `<h3>ไม่สามารถเปิดหน้า Graphic Design Studio ได้</h3><p>${String(err instanceof Error ? err.message : err).replace(/[<>&]/g, '')}</p>` +
        `<p><a href="/core">กลับศูนย์กลางระบบ EDMS</a></p></body></html>`
      );
    }
  };

  rootRouter.get('/design-app/embed', auth.requireAuth, serveStudioEmbed);
  rootRouter.get('/design', auth.requireAuth, renderDesignWorkspace('desktop'));
  rootRouter.get('/m_design', auth.requireAuth, renderDesignWorkspace('mobile'));
  rootRouter.get('/design/{*splat}', auth.requireAuth, renderDesignWorkspace('desktop'));

  router.get('/health', (_req, res) => {
    res.json({ ok: true, moduleId: 'design', summary: db.getCoreSummary() });
  });

  return {
    router,
    rootRouter,
    handleWsUpgrade: collabHub.handleWsUpgrade,
    getCoreSummary: db.getCoreSummary,
    databaseHooks: {
      ensureSchema: db.ensureSchema,
      exportSnapshot: db.exportSnapshot,
      restoreDatabase: db.restoreDatabase,
      purgeDatabase: db.purgeDatabase,
    },
    dispose: () => collabHub.dispose(),
    healthCheck: () => ({ ok: true, detail: 'Graphic Design Studio Pro v2.0.0 ready (/design)' }),
  };
}
