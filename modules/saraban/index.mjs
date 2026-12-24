import fs from 'fs';
import path from 'path';
import express from 'express';
const _sarabanModuleQuery = new URL(import.meta.url).search;
const _sarabanDbMod = await import(`./db.mjs${_sarabanModuleQuery}`);
const { createSarabanDb, isValidSarabanDocTab } = _sarabanDbMod;
const isSecretSecrecy = typeof _sarabanDbMod.isSecretSecrecy === 'function'
  ? _sarabanDbMod.isSecretSecrecy
  : (val) => {
      const s = String(val || 'ปกติ').trim();
      return s !== '' && s !== 'ปกติ';
    };

const serializeInlineJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const CP1252_TO_BYTE_MAP = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f,
};

const decodeUploadedFilename = (raw) => {
  if (!raw) return '';
  let str = String(raw).replace(/[\r\n\0]/g, '').trim();
  if (!str) return '';

  if (/%[0-9A-Fa-f]{2}/.test(str)) {
    try {
      const u = decodeURIComponent(str);
      if (u && u !== str) str = u;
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
};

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

const isSarabanPublicPath = (subPath, query = {}) => {
  const p = (subPath || '/').toLowerCase();
  const viewParam = String(query?.view || '').toLowerCase();
  return Boolean(
    p.startsWith('/survey/') ||
      p.startsWith('/public/survey/') ||
      p.startsWith('/view/survey/') ||
      query?.surveyId !== undefined ||
      query?.survey !== undefined ||
      viewParam === 'survey' ||
      viewParam === 'public_survey'
  );
};

export function createModule(ctx, { Router }) {
  const db = createSarabanDb(ctx);
  const { auth, store, multer, uploads, imageProcessor } = ctx;
  const appRoot = ctx.appRoot || process.cwd();
  const distDir = path.join(appRoot, 'dist');
  const distSpaPath = path.join(distDir, 'saraban-spa.html');
  const distIndexFallbackPath = path.join(distDir, 'index.html');
  const resolveDistHtmlPath = () => {
    if (fs.existsSync(distSpaPath)) return distSpaPath;
    if (fs.existsSync(distIndexFallbackPath)) return distIndexFallbackPath;
    return null;
  };
  let cachedDistHtml = '';
  let cachedDistMtime = 0;

  const router = Router();
  router.get('/health', async (_req, res) => {
    const dbStatus = db.getSarabanDbStatus();
    const summary = await db.getSarabanCoreSummary({ includeSecret: false });
    res.json({
      ok: true,
      moduleId: 'saraban',
      subsystem: 'saraban',
      version: '3.6.0',
      authMode: 'core_sso',
      requiresAuth: true,
      loginUrl: '/login',
      entryUrl: '/edms',
      mobileEntryUrl: '/m_edms',
      permissionsCount: 14,
      attachmentsDir: 'uploads/attachments/saraban',
      dbMode: dbStatus.mode,
      summary,
    });
  });

  const rootRouter = Router();

  const requireApiAuth = (req, res, next) => {
    if (!req.session?.logged_in || !res.locals.currentUser) {
      res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      return;
    }
    next();
  };

  const requireSarabanPerm = (permKey, msg = 'คุณไม่มีสิทธิ์ดำเนินการนี้ในระบบสารบรรณ') =>
    (_req, res, next) => {
      if (!auth.hasPermission(res.locals.currentUser?.role, permKey)) {
        res.status(403).json({ ok: false, success: false, code: 'FORBIDDEN', error: msg });
        return;
      }
      next();
    };

  const requireAnySarabanPerm = (permKeys, msg = 'คุณไม่มีสิทธิ์ดำเนินการนี้ในระบบสารบรรณ') =>
    (_req, res, next) => {
      const role = res.locals.currentUser?.role;
      if (!permKeys.some((k) => auth.hasPermission(role, k))) {
        res.status(403).json({ ok: false, success: false, code: 'FORBIDDEN', error: msg });
        return;
      }
      next();
    };

  const buildSarabanPermsForRole = (role) => ({
    view: auth.hasPermission(role, 'page_saraban'),
    viewSecret: auth.hasPermission(role, 'saraban_view_secret'),
    create: auth.hasPermission(role, 'saraban_create_doc'),
    edit: auth.hasPermission(role, 'saraban_edit_doc'),
    delete: auth.hasPermission(role, 'saraban_delete_doc'),
    manageRecycle: auth.hasPermission(role, 'saraban_manage_recycle'),
    manageFolders: auth.hasPermission(role, 'saraban_manage_folders'),
    exportCsv: auth.hasPermission(role, 'saraban_export_csv'),
    reserveNumbers: auth.hasPermission(role, 'saraban_reserve_numbers'),
    manageReservations: auth.hasPermission(role, 'saraban_manage_reservations'),
    manageWorkflow: auth.hasPermission(role, 'saraban_manage_workflow'),
    deleteWorkflow: auth.hasPermission(role, 'saraban_delete_workflow'),
    manageWorkflowRules: auth.hasPermission(role, 'saraban_manage_workflow_rules'),
    manageSettings: auth.hasPermission(role, 'saraban_manage_settings'),
  });

  const canViewSecretForRes = (res) => auth.hasPermission(res.locals.currentUser?.role, 'saraban_view_secret');

  const denySecretAccess = (res, msg = 'คุณไม่มีสิทธิ์เข้าถึงหรือจัดการเอกสารชั้นความลับ') => {
    res.status(403).json({ ok: false, success: false, code: 'FORBIDDEN_SECRET', error: msg });
  };

  const SARABAN_TAB_LABELS = {
    inbox: 'หนังสือรับ',
    outbox: 'หนังสือส่ง',
    admin_docs: 'งานธุรการ',
  };

  const formatSarabanDocAuditLabel = (tab, doc, fallbackId = '') => {
    const tabLabel = SARABAN_TAB_LABELS[tab] || tab || 'เอกสาร';
    const docNo = String(doc?.docNumber || doc?.doc_number || doc?.refNo || '').trim();
    const idStr = String(doc?.id || fallbackId || '').trim();
    const secRaw = String(doc?.secrecy || 'ปกติ').trim();
    const safeTitle = isSecretSecrecy(secRaw)
      ? `[เอกสารชั้นความลับ: ${secRaw}]`
      : String(doc?.title || '').trim();
    const head = docNo ? `${tabLabel} ${docNo}` : `${tabLabel}${idStr ? ` #${idStr}` : ''}`;
    return safeTitle ? `${head} — ${safeTitle}` : head;
  };

  const logSarabanAudit = (res, action, targetId, detail) => {
    try {
      if (typeof store?.logAudit !== 'function') return;
      const u = res?.locals?.currentUser;
      const username = String(u?.username || 'system').trim();
      const actorName = String((`${u?.first_name || ''} ${u?.last_name || ''}`.trim()) || u?.username || username).trim();
      store.logAudit(username, actorName, action, 'saraban', targetId ?? null, String(detail || '').trim());
    } catch {}
  };

  const buildSsoBootstrap = (req, res, unifiedShell, moduleMode = 'saraban') => {
    const ssoUser = buildScheduleSsoPayload(res.locals.currentUser || null);
    if (!ssoUser) return null;
    const sid = req.sessionId || '';
    const yearStr = String(new Date().getFullYear());
    const schedSettings = store.getSystemSettings();
    return {
      authenticated: true,
      unifiedShell,
      moduleMode,
      ssoSource: 'schedule',
      user: ssoUser,
      sid,
      version: String(store.getLatestVersion() || '').trim().replace(/^v/i, ''),
      footerText: String(schedSettings?.footer_text || '').replace(/\{YEAR\}/g, yearStr).trim(),
    };
  };

  const injectBootstrapIntoStandaloneHtml = (html, req, res) => {
    const bootstrapPayload = buildSsoBootstrap(req, res, false);
    if (!bootstrapPayload) return html;
    const scriptTag = `<script>window.__SARABAN_SSO_BOOTSTRAP__=${serializeInlineJson(bootstrapPayload)};</script>`;
    if (html.includes('</head>')) {
      return html.replace('</head>', `${scriptTag}</head>`);
    }
    return html.replace('</body>', `${scriptTag}</body>`);
  };

  const SARABAN_ALLOWED_UPLOAD_EXTS = new Set([
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.txt', '.csv', '.rtf', '.odt', '.ods', '.odp',
    '.zip', '.rar', '.7z',
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.tif', '.tiff', '.avif', '.heic', '.heif',
  ]);

  const sarabanAttachmentUpload = multer({
    defParamCharset: 'utf8',
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        const [year, month] = uploads.resolveDateSubfolderSegments();
        cb(null, uploads.ensureUploadSubdir('attachments', 'saraban', year, month));
      },
      filename: (_req, file, cb) => {
        cb(null, uploads.sanitizeUploadFilename(file.originalname || 'file', 'srb_'));
      },
    }),
    limits: { fileSize: 15 * 1024 * 1024, files: 15 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!SARABAN_ALLOWED_UPLOAD_EXTS.has(ext)) {
        cb(new Error(`ไม่รองรับประเภทไฟล์ "${ext || 'ไม่ระบุ'}"`));
        return;
      }
      cb(null, true);
    },
  });

  // Centralized Core SSO login redirect for legacy saraban/api/login
  rootRouter.all('/saraban/api/login', (req, res) => {
    if (req.method.toUpperCase() === 'GET') {
      const target = auth.isEffectiveMobile(req) ? '/m_edms' : '/edms';
      res.redirect(302, `/login?next=${encodeURIComponent(target)}`);
      return;
    }
    res.status(410).json({
      ok: false,
      success: false,
      code: 'USE_CORE_LOGIN',
      loginUrl: '/login',
      error: 'ย้ายการเข้าสู่ระบบไปที่ EDMS Core (/login) แล้ว กรุณาเข้าสู่ระบบที่หน้าหลัก',
    });
  });

  // Saraban REST APIs
  rootRouter.get('/saraban/api/workspace', requireApiAuth, requireSarabanPerm('page_saraban', 'ไม่มีสิทธิ์เข้าใช้งานระบบสารบรรณ'), async (_req, res) => {
    const username = String(res.locals.currentUser?.username || '');
    const includeSecret = canViewSecretForRes(res);
    const snapshot = await db.getSarabanWorkspaceSnapshot(username, { includeSecret });
    res.json({ ok: true, success: true, ...snapshot });
  });

  rootRouter.post(
    '/saraban/api/attachments/upload',
    requireApiAuth,
    requireAnySarabanPerm(['saraban_create_doc', 'saraban_edit_doc'], 'ไม่มีสิทธิ์อัปโหลดไฟล์แนบในระบบสารบรรณ'),
    (req, res, next) => {
      sarabanAttachmentUpload.array('files', 15)(req, res, (err) => {
        if (err) {
          const message = err?.code === 'LIMIT_FILE_SIZE'
            ? 'ไฟล์มีขนาดใหญ่เกิน 15 MB'
            : err?.code === 'LIMIT_FILE_COUNT'
              ? 'แนบไฟล์ได้สูงสุดครั้งละ 15 ไฟล์'
              : (err?.message || 'อัปโหลดไฟล์ไม่สำเร็จ');
          res.status(400).json({ ok: false, success: false, error: message });
          return;
        }
        next();
      });
    },
    imageProcessor.optimizeUploadedImages('attachment'),
    (req, res) => {
      const uploaded = Array.isArray(req.files) ? req.files : [];
      const nowIso = new Date().toISOString();
      const files = uploaded.map((f) => {
        const relPath = uploads.toRelativeUploadPath(f.path);
        const safeUrl = '/uploads/' + relPath.split('/').map((s) => encodeURIComponent(s)).join('/');
        return {
          name: decodeUploadedFilename(f.originalname || f.filename) || f.filename,
          path: relPath,
          url: safeUrl,
          size: Number(f.size || 0),
          type: String(f.mimetype || 'application/octet-stream'),
          uploadedAt: nowIso,
        };
      });
      if (files.length > 0) {
        const names = files.slice(0, 3).map((f) => f.name).join(', ');
        logSarabanAudit(res, 'SARABAN_UPLOAD_ATTACHMENT', null, `อัปโหลดไฟล์แนบสารบรรณ ${files.length} ไฟล์: ${names}${files.length > 3 ? ' ...' : ''}`);
      }
      res.status(201).json({ ok: true, success: true, files });
    }
  );

  rootRouter.post('/saraban/api/docs/:tab', requireApiAuth, requireSarabanPerm('saraban_create_doc', 'ไม่มีสิทธิ์ลงทะเบียนเอกสารใหม่'), async (req, res) => {
    const tab = String(req.params.tab || '').toLowerCase();
    if (!isValidSarabanDocTab(tab)) {
      res.status(400).json({ ok: false, success: false, error: 'ประเภทเอกสารไม่ถูกต้อง' });
      return;
    }
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ ok: false, success: false, error: 'กรุณาระบุชื่อเรื่องเอกสาร' });
      return;
    }
    if (isSecretSecrecy(req.body?.secrecy) && !canViewSecretForRes(res)) {
      denySecretAccess(res, 'คุณไม่มีสิทธิ์ลงทะเบียนเอกสารชั้นความลับ');
      return;
    }
    const reqCat = String(req.body?.category || '').toLowerCase();
    const isOrderOrCert = tab === 'admin_docs' && (reqCat === 'order' || reqCat === 'announcement' || reqCat === 'certificate');
    const assignee = isOrderOrCert
      ? String(req.body?.assignee || '')
      : String(req.body?.assignee || res.locals.currentUser?.username || '');
    const actorUser = String(res.locals.currentUser?.username || 'system').trim();
    const createPayload = { ...(req.body || {}) };
    delete createPayload.createdAt;
    delete createPayload.updatedBy;
    delete createPayload.updatedAt;
    try {
      const created = await db.createSarabanDoc(tab, {
        ...createPayload,
        title,
        assignee,
        createdBy: actorUser,
      });
      logSarabanAudit(res, 'SARABAN_CREATE_DOC', created?.id ?? null, `ลงทะเบียน${formatSarabanDocAuditLabel(tab, { ...created, title: created?.title || title, secrecy: created?.secrecy || req.body?.secrecy })}`);
      res.status(201).json({
        ok: true,
        success: true,
        data: created,
        appliedRule: created.appliedRule || null,
        usedReservation: created.usedReservation || null,
      });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({
        ok: false,
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถลงทะเบียนเอกสารได้',
      });
    }
  });

  rootRouter.put('/saraban/api/docs/:tab/:id', requireApiAuth, requireSarabanPerm('saraban_edit_doc', 'ไม่มีสิทธิ์แก้ไขเอกสาร'), async (req, res) => {
    const tab = String(req.params.tab || '').toLowerCase();
    if (!isValidSarabanDocTab(tab)) {
      res.status(400).json({ ok: false, success: false, error: 'ประเภทเอกสารไม่ถูกต้อง' });
      return;
    }
    const docId = String(req.params.id || '');
    if (!canViewSecretForRes(res)) {
      const existingSecrecy = await db.getSarabanDocSecrecy(tab, docId);
      if (isSecretSecrecy(existingSecrecy) || (req.body?.secrecy !== undefined && isSecretSecrecy(req.body?.secrecy))) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์แก้ไขหรือกำหนดชั้นความลับให้เอกสาร');
        return;
      }
    }
    const actorUser = String(res.locals.currentUser?.username || 'system').trim();
    const updatePayload = { ...(req.body || {}) };
    delete updatePayload.createdBy;
    delete updatePayload.createdAt;
    delete updatePayload.updatedAt;
    const updated = await db.updateSarabanDoc(tab, docId, {
      ...updatePayload,
      updatedBy: actorUser,
    });
    if (!updated) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบเอกสารที่ต้องการแก้ไข' });
      return;
    }
    logSarabanAudit(res, 'SARABAN_UPDATE_DOC', updated?.id ?? docId, `แก้ไข${formatSarabanDocAuditLabel(tab, updated, docId)}`);
    res.json({ ok: true, success: true, data: updated });
  });

  rootRouter.delete('/saraban/api/docs/:tab/:id', requireApiAuth, requireSarabanPerm('saraban_delete_doc', 'ไม่มีสิทธิ์ลบเอกสาร'), async (req, res) => {
    const tab = String(req.params.tab || '').toLowerCase();
    if (!isValidSarabanDocTab(tab)) {
      res.status(400).json({ ok: false, success: false, error: 'ประเภทเอกสารไม่ถูกต้อง' });
      return;
    }
    const docId = String(req.params.id || '');
    if (!canViewSecretForRes(res)) {
      const existingSecrecy = await db.getSarabanDocSecrecy(tab, docId);
      if (isSecretSecrecy(existingSecrecy)) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์ลบเอกสารชั้นความลับ');
        return;
      }
    }
    const result = await db.deleteSarabanDoc(tab, docId, String(res.locals.currentUser?.username || 'system'));
    if (!result) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบเอกสารที่ต้องการลบ' });
      return;
    }
    const deletedDoc = (result && typeof result === 'object' ? result.deleted : null) || null;
    logSarabanAudit(res, 'SARABAN_DELETE_DOC', docId, `ลบ${formatSarabanDocAuditLabel(tab, deletedDoc, docId)} (ย้ายไปคลังกู้คืน)`);
    res.json({
      ok: true,
      success: true,
      numberingAdjustment: (result && typeof result === 'object' ? result.numberingAdjustment : null) || null,
    });
  });

  rootRouter.post('/saraban/api/recycle/:id/restore', requireApiAuth, requireSarabanPerm('saraban_manage_recycle', 'ไม่มีสิทธิ์กู้คืนเอกสาร'), async (req, res) => {
    const recycleId = String(req.params.id || '');
    if (!canViewSecretForRes(res)) {
      const sec = await db.getRecycleItemSecrecy(recycleId);
      if (isSecretSecrecy(sec)) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์กู้คืนเอกสารชั้นความลับ');
        return;
      }
    }
    const ok = await db.restoreSarabanDoc(recycleId);
    if (!ok) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการในคลังกู้คืน' });
      return;
    }
    logSarabanAudit(res, 'SARABAN_RESTORE_DOC', recycleId, `กู้คืนเอกสารจากคลังกู้คืน #${recycleId}`);
    res.json({ ok: true, success: true });
  });

  rootRouter.delete('/saraban/api/recycle/:id', requireApiAuth, requireSarabanPerm('saraban_manage_recycle', 'ไม่มีสิทธิ์ลบเอกสารจากคลังกู้คืน'), async (req, res) => {
    const recycleId = String(req.params.id || '');
    if (!canViewSecretForRes(res)) {
      const sec = await db.getRecycleItemSecrecy(recycleId);
      if (isSecretSecrecy(sec)) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์ลบเอกสารชั้นความลับจากคลังกู้คืน');
        return;
      }
    }
    await db.purgeRecycleItem(recycleId);
    logSarabanAudit(res, 'SARABAN_PURGE_DOC', recycleId, `ลบเอกสารจากคลังกู้คืนถาวร #${recycleId}`);
    res.json({ ok: true, success: true });
  });

  rootRouter.post('/saraban/api/folders', requireApiAuth, requireSarabanPerm('saraban_manage_folders', 'ไม่มีสิทธิ์สร้างแฟ้มเอกสาร'), async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      res.status(400).json({ ok: false, success: false, error: 'กรุณาระบุชื่อแฟ้มเอกสาร' });
      return;
    }
    const folder = await db.createSarabanFolder(name, String(req.body?.description || ''));
    logSarabanAudit(res, 'SARABAN_CREATE_FOLDER', folder?.id ?? null, `สร้างแฟ้มเอกสารดิจิทัล: ${folder?.name || name}`);
    res.status(201).json({ ok: true, success: true, data: folder });
  });

  rootRouter.delete('/saraban/api/folders/:id', requireApiAuth, requireSarabanPerm('saraban_manage_folders', 'ไม่มีสิทธิ์ลบแฟ้มเอกสาร'), async (req, res) => {
    const id = Number(req.params.id || 0);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, success: false, error: 'รหัสแฟ้มไม่ถูกต้อง' });
      return;
    }
    await db.deleteSarabanFolder(id);
    logSarabanAudit(res, 'SARABAN_DELETE_FOLDER', id, `ลบแฟ้มเอกสารดิจิทัล #${id}`);
    res.json({ ok: true, success: true });
  });

  rootRouter.post('/saraban/api/favorites/toggle', requireApiAuth, requireSarabanPerm('page_saraban', 'ไม่มีสิทธิ์ใช้งานระบบสารบรรณ'), async (req, res) => {
    const docId = String(req.body?.docId || '').trim();
    const docType = String(req.body?.docType || 'inbox').trim().toLowerCase();
    if (!docId) {
      res.status(400).json({ ok: false, success: false, error: 'ไม่พบรหัสเอกสาร' });
      return;
    }
    if (!canViewSecretForRes(res) && isValidSarabanDocTab(docType)) {
      const sec = await db.getSarabanDocSecrecy(docType, docId);
      if (isSecretSecrecy(sec)) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์ปักหมุดเอกสารชั้นความลับ');
        return;
      }
    }
    const isFav = await db.toggleSarabanFavorite(String(res.locals.currentUser?.username || ''), docId, docType);
    logSarabanAudit(
      res,
      isFav ? 'SARABAN_FAVORITE_ADD' : 'SARABAN_FAVORITE_REMOVE',
      docId,
      `${isFav ? 'ปักหมุด' : 'ยกเลิกปักหมุด'}เอกสาร${SARABAN_TAB_LABELS[docType] || docType} #${docId}`
    );
    res.json({ ok: true, success: true, favorited: isFav });
  });

  rootRouter.get('/saraban/api/settings', requireApiAuth, requireSarabanPerm('page_saraban', 'ไม่มีสิทธิ์ใช้งานระบบสารบรรณ'), async (_req, res) => {
    try {
      if (typeof db.getSarabanSettings !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const settings = await db.getSarabanSettings();
      res.json({ ok: true, success: true, data: settings });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดการตั้งค่าโมดูลสารบรรณได้' });
    }
  });

  rootRouter.put('/saraban/api/settings', requireApiAuth, requireSarabanPerm('saraban_manage_settings', 'ไม่มีสิทธิ์แก้ไขการตั้งค่าปี พ.ศ. ของโมดูลสารบรรณ'), async (req, res) => {
    try {
      if (typeof db.updateSarabanSettings !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const updatedBy = String(res.locals.currentUser?.username || '').trim();
      const result = await db.updateSarabanSettings({
        activeYear: req.body?.activeYear,
        note: req.body?.note,
        resetRuleSeqs: Boolean(req.body?.resetRuleSeqs),
        updatedBy,
      });
      logSarabanAudit(
        res,
        'SARABAN_UPDATE_SETTINGS',
        result?.settings?.activeYear ?? req.body?.activeYear ?? null,
        `ตั้งค่าปี พ.ศ. สารบรรณเป็น ${result?.settings?.activeYear || req.body?.activeYear || ''}` +
        `${result?.updatedRulesCount ? ` (ซิงค์กฎ ${result.updatedRulesCount} รายการ)` : ''}` +
        `${result?.resetSeqs ? ' [รีเซ็ตเลขเริ่มต้น]' : ''}`
      );
      res.json({
        ok: true,
        success: true,
        data: result.settings,
        updatedRulesCount: result.updatedRulesCount,
        resetSeqs: result.resetSeqs,
      });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าปี พ.ศ. ได้' });
    }
  });

  rootRouter.get('/saraban/api/numbering-rules/preview', requireApiAuth, requireSarabanPerm('page_saraban', 'ไม่มีสิทธิ์ใช้งานระบบสารบรรณ'), async (req, res) => {
    const tabRaw = String(req.query?.tab || 'outbox').trim().toLowerCase();
    const tab = isValidSarabanDocTab(tabRaw) ? tabRaw : 'outbox';
    const category = String(req.query?.category || '').trim();
    const department = String(req.query?.department || '').trim();
    const year = String(req.query?.year || '').trim();
    const month = String(req.query?.month || '').trim();
    const ruleId = req.query?.ruleId ? Number(req.query.ruleId) : undefined;
    const isCircular = req.query?.isCircular === '1' || req.query?.isCircular === 'true';
    const preview = await db.previewNextDocumentNumber(tab, {
      category,
      department,
      year: year || undefined,
      month: month || undefined,
      ruleId: ruleId && Number.isFinite(ruleId) ? ruleId : undefined,
      isCircular,
    });
    res.json({ ok: true, success: true, ...preview });
  });

  rootRouter.post('/saraban/api/numbering-rules', requireApiAuth, requireSarabanPerm('saraban_manage_settings', 'ไม่มีสิทธิ์จัดการกฎการรันเลขหนังสือ'), async (req, res) => {
    const ruleName = String(req.body?.ruleName || '').trim();
    if (!ruleName) {
      res.status(400).json({ ok: false, success: false, error: 'กรุณาระบุชื่อกฎการรันเลขหนังสือ' });
      return;
    }
    const created = await db.createNumberingRule({ ...req.body, ruleName });
    logSarabanAudit(res, 'SARABAN_CREATE_RULE', created?.id ?? null, `เพิ่มกฎการรันเลขหนังสือ: ${created?.ruleName || ruleName}`);
    res.status(201).json({ ok: true, success: true, data: created });
  });

  rootRouter.put('/saraban/api/numbering-rules/:id', requireApiAuth, requireSarabanPerm('saraban_manage_settings', 'ไม่มีสิทธิ์แก้ไขกฎการรันเลขหนังสือ'), async (req, res) => {
    const id = Number(req.params.id || 0);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, success: false, error: 'รหัสกฎไม่ถูกต้อง' });
      return;
    }
    const ruleName = req.body?.ruleName !== undefined ? String(req.body.ruleName).trim() : undefined;
    if (ruleName !== undefined && !ruleName) {
      res.status(400).json({ ok: false, success: false, error: 'กรุณาระบุชื่อกฎการรันเลขหนังสือ' });
      return;
    }
    const updated = await db.updateNumberingRule(id, req.body || {});
    if (!updated) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบกฎที่ต้องการแก้ไข' });
      return;
    }
    logSarabanAudit(res, 'SARABAN_UPDATE_RULE', id, `แก้ไขกฎการรันเลขหนังสือ: ${updated?.ruleName || ruleName || `#${id}`}`);
    res.json({ ok: true, success: true, data: updated });
  });

  rootRouter.delete('/saraban/api/numbering-rules/:id', requireApiAuth, requireSarabanPerm('saraban_manage_settings', 'ไม่มีสิทธิ์ลบกฎการรันเลขหนังสือ'), async (req, res) => {
    const id = Number(req.params.id || 0);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, success: false, error: 'รหัสกฎไม่ถูกต้อง' });
      return;
    }
    await db.deleteNumberingRule(id);
    logSarabanAudit(res, 'SARABAN_DELETE_RULE', id, `ลบกฎการรันเลขหนังสือ #${id}`);
    res.json({ ok: true, success: true });
  });

  rootRouter.post('/saraban/api/numbering-rules/seed-standard', requireApiAuth, requireSarabanPerm('saraban_manage_settings', 'ไม่มีสิทธิ์สร้างกฎการรันเลขหนังสือมาตรฐาน'), async (_req, res) => {
    try {
      if (typeof db.seedStandardNumberingRules !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const result = await db.seedStandardNumberingRules({ onlyIfEmpty: false });
      logSarabanAudit(res, 'SARABAN_SEED_RULES', null, `โหลดกฎการรันเลขหนังสือมาตรฐาน (${result?.inserted ?? result?.added ?? 0} รายการ)`);
      res.json({ ok: true, success: true, data: result });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดกฎการรันเลขหนังสือมาตรฐานได้' });
    }
  });

  // Number Reservations CRUD (Single & Batch)
  rootRouter.get('/saraban/api/reservations', requireApiAuth, requireSarabanPerm('page_saraban', 'ไม่มีสิทธิ์เข้าดูรายการจองเลขหนังสือ'), async (req, res) => {
    try {
      if (typeof db.listReservedNumbers !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const list = await db.listReservedNumbers({
        status: String(req.query?.status || '').trim(),
        ruleId: req.query?.ruleId ? Number(req.query.ruleId) : undefined,
        docType: String(req.query?.docType || '').trim(),
        q: String(req.query?.q || '').trim(),
      });
      res.json({ ok: true, success: true, data: list });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการจองเลขหนังสือได้' });
    }
  });

  rootRouter.post('/saraban/api/reservations', requireApiAuth, requireSarabanPerm('saraban_reserve_numbers', 'ไม่มีสิทธิ์จองเลขหนังสือ'), async (req, res) => {
    try {
      if (typeof db.createReservedNumbers !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const ruleId = Number(req.body?.ruleId || 0);
      if (!Number.isFinite(ruleId) || ruleId <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'กรุณาเลือกกฎการรันเลขหนังสือที่ต้องการจอง' });
        return;
      }
      const countNum = Number(req.body?.count ?? 1);
      if (!Number.isFinite(countNum) || countNum < 1 || countNum > 500) {
        res.status(400).json({ ok: false, success: false, error: 'จำนวนเลขที่จองต้องอยู่ระหว่าง 1 ถึง 500 เลขต่อครั้ง' });
        return;
      }
      const reservedBy = String(res.locals.currentUser?.username || 'system');
      const created = await db.createReservedNumbers({
        ruleId,
        count: Math.floor(countNum),
        department: String(req.body?.department || '').trim(),
        reservedFor: String(req.body?.reservedFor || '').trim(),
        expiresAt: String(req.body?.expiresAt || '').trim(),
        isCircular: Boolean(req.body?.isCircular === true || req.body?.isCircular === 1 || req.body?.isCircular === '1' || req.body?.isCircular === 'true'),
        reservedBy,
      });
      const reservedItems = Array.isArray(created) ? created : (Array.isArray(created?.items) ? created.items : []);
      const reservedNums = reservedItems.map((it) => it?.reservedNumber || it?.number).filter(Boolean);
      logSarabanAudit(
        res,
        'SARABAN_RESERVE_NUMBERS',
        ruleId,
        `จองเลขหนังสือ ${reservedItems.length || Math.floor(countNum)} เลข${reservedNums.length ? `: ${reservedNums.slice(0, 5).join(', ')}${reservedNums.length > 5 ? ' ...' : ''}` : ''}`
      );
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถจองเลขหนังสือได้' });
    }
  });

  rootRouter.put('/saraban/api/reservations/:id', requireApiAuth, requireAnySarabanPerm(['saraban_reserve_numbers', 'saraban_manage_reservations'], 'ไม่มีสิทธิ์แก้ไขรายการจองเลขหนังสือ'), async (req, res) => {
    try {
      const id = Number(req.params.id || 0);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'รหัสรายการจองไม่ถูกต้อง' });
        return;
      }
      if (typeof db.updateReservedNumber !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || '');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const updated = await db.updateReservedNumber(id, {
        department: req.body?.department,
        reservedFor: req.body?.reservedFor,
        expiresAt: req.body?.expiresAt,
      }, { actor, isAdmin });
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการจองที่ต้องการแก้ไข' });
        return;
      }
      logSarabanAudit(res, 'SARABAN_UPDATE_RESERVATION', id, `แก้ไขรายการจองเลขหนังสือ ${updated?.reservedNumber || `#${id}`}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไขรายการจองได้' });
    }
  });

  rootRouter.post('/saraban/api/reservations/:id/cancel', requireApiAuth, requireAnySarabanPerm(['saraban_reserve_numbers', 'saraban_manage_reservations'], 'ไม่มีสิทธิ์ยกเลิกการจองเลขหนังสือ'), async (req, res) => {
    try {
      const id = Number(req.params.id || 0);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'รหัสรายการจองไม่ถูกต้อง' });
        return;
      }
      if (typeof db.cancelReservedNumber !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || '');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const updated = await db.cancelReservedNumber(id, { actor, isAdmin });
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการจองที่ต้องการยกเลิก' });
        return;
      }
      logSarabanAudit(res, 'SARABAN_CANCEL_RESERVATION', id, `ยกเลิกการจองเลขหนังสือ ${updated?.reservedNumber || `#${id}`}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถยกเลิกการจองได้' });
    }
  });

  rootRouter.delete('/saraban/api/reservations/:id', requireApiAuth, requireSarabanPerm('saraban_manage_reservations', 'ไม่มีสิทธิ์ลบประวัติรายการจองเลขหนังสือ'), async (req, res) => {
    const id = Number(req.params.id || 0);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, success: false, error: 'รหัสรายการจองไม่ถูกต้อง' });
      return;
    }
    if (typeof db.deleteReservedNumber !== 'function') {
      res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
      return;
    }
    await db.deleteReservedNumber(id);
    logSarabanAudit(res, 'SARABAN_DELETE_RESERVATION', id, `ลบประวัติรายการจองเลขหนังสือ #${id}`);
    res.json({ ok: true, success: true });
  });

  // Scheduled Document Number Reservations (24h Backup-style Scheduler)
  rootRouter.get('/saraban/api/scheduled-reservations', requireApiAuth, requireSarabanPerm('page_saraban', 'ไม่มีสิทธิ์ดูรายการตั้งเวลาจองเลขหนังสือ'), async (_req, res) => {
    try {
      if (typeof db.listScheduledReservations !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const list = await db.listScheduledReservations();
      res.json({ ok: true, success: true, data: list });
    } catch (err) {
      res.status(500).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดกำหนดการจองเลขอัตโนมัติได้' });
    }
  });

  rootRouter.post('/saraban/api/scheduled-reservations', requireApiAuth, requireSarabanPerm('saraban_reserve_numbers', 'ไม่มีสิทธิ์สร้างกำหนดการจองเลขหนังสือ'), async (req, res) => {
    try {
      if (typeof db.saveScheduledReservation !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || 'system');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const body = req.body || {};
      const created = await db.saveScheduledReservation({
        name: body.name,
        ruleId: body.ruleId,
        count: body.count,
        isCircular: body.isCircular,
        scheduleType: body.scheduleType || body.frequency,
        weekday: body.weekday,
        scheduledTime: body.scheduledTime || body.time,
        department: body.department,
        reservedFor: body.reservedFor,
        expiresInDays: body.expiresInDays,
        description: body.description,
        isActive: body.isActive !== undefined ? body.isActive : (body.enabled !== undefined ? body.enabled : true),
      }, { actor, isAdmin });
      logSarabanAudit(res, 'SARABAN_CREATE_SCHED_RESV', created?.id ?? null, `สร้างกำหนดการจองเลขอัตโนมัติ: ${created?.name || ''} (${created?.count || 1} เลข @ ${created?.scheduledTime || ''})`);
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถสร้างกำหนดการจองเลขได้' });
    }
  });

  rootRouter.put('/saraban/api/scheduled-reservations/:id', requireApiAuth, requireAnySarabanPerm(['saraban_reserve_numbers', 'saraban_manage_reservations'], 'ไม่มีสิทธิ์แก้ไขกำหนดการจองเลขหนังสือ'), async (req, res) => {
    try {
      const id = Number(req.params.id || 0);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'รหัสกำหนดการไม่ถูกต้อง' });
        return;
      }
      if (typeof db.saveScheduledReservation !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || '');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const body = req.body || {};
      const updated = await db.saveScheduledReservation({
        id,
        name: body.name,
        ruleId: body.ruleId,
        count: body.count,
        isCircular: body.isCircular,
        scheduleType: body.scheduleType || body.frequency,
        weekday: body.weekday,
        scheduledTime: body.scheduledTime || body.time,
        department: body.department,
        reservedFor: body.reservedFor,
        expiresInDays: body.expiresInDays,
        description: body.description,
        isActive: body.isActive !== undefined ? body.isActive : body.enabled,
      }, { actor, isAdmin });
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบกำหนดการที่ต้องการแก้ไข' });
        return;
      }
      logSarabanAudit(res, 'SARABAN_UPDATE_SCHED_RESV', id, `แก้ไขกำหนดการจองเลขอัตโนมัติ: ${updated?.name || `#${id}`} (${updated?.count || 1} เลข @ ${updated?.scheduledTime || ''})`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไขกำหนดการจองเลขได้' });
    }
  });

  rootRouter.post('/saraban/api/scheduled-reservations/:id/toggle', requireApiAuth, requireAnySarabanPerm(['saraban_reserve_numbers', 'saraban_manage_reservations'], 'ไม่มีสิทธิ์เปลี่ยนสถานะกำหนดการจองเลขหนังสือ'), async (req, res) => {
    try {
      const id = Number(req.params.id || 0);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'รหัสกำหนดการไม่ถูกต้อง' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || '');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const enabled = Boolean(req.body?.isActive === true || req.body?.isActive === 1 || req.body?.isActive === '1' || req.body?.isActive === 'true' || req.body?.enabled === true || req.body?.enabled === 1 || req.body?.enabled === '1' || req.body?.enabled === 'true');
      const updated = await db.toggleScheduledReservation(id, enabled, { actor, isAdmin });
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบกำหนดการที่ต้องการเปลี่ยนสถานะ' });
        return;
      }
      logSarabanAudit(res, 'SARABAN_TOGGLE_SCHED_RESV', id, `${enabled ? 'เปิด' : 'ปิด'}กำหนดการจองเลขอัตโนมัติ: ${updated?.name || `#${id}`}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะกำหนดการได้' });
    }
  });

  rootRouter.post('/saraban/api/scheduled-reservations/:id/run', requireApiAuth, requireAnySarabanPerm(['saraban_reserve_numbers', 'saraban_manage_reservations'], 'ไม่มีสิทธิ์สั่งทำงานกำหนดการจองเลขหนังสือ'), async (req, res) => {
    try {
      const id = Number(req.params.id || 0);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'รหัสกำหนดการไม่ถูกต้อง' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || '');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const result = await db.runScheduledReservation(id, { actor, isAdmin, isAuto: false });
      if (!result) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบกำหนดการที่ต้องการสั่งทำงาน' });
        return;
      }
      const created = Array.isArray(result.created) ? result.created : [];
      logSarabanAudit(res, 'SARABAN_RUN_SCHED_RESV', id, `สั่งจองเลขตามกำหนดการ "${result.schedule?.name || `#${id}`}" สำเร็จ ${created.length} เลข`);
      res.json({ ok: true, success: true, data: result });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถสั่งทำงานกำหนดการจองเลขได้' });
    }
  });

  rootRouter.delete('/saraban/api/scheduled-reservations/:id', requireApiAuth, requireAnySarabanPerm(['saraban_reserve_numbers', 'saraban_manage_reservations'], 'ไม่มีสิทธิ์ลบกำหนดการจองเลขหนังสือ'), async (req, res) => {
    try {
      const id = Number(req.params.id || 0);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ ok: false, success: false, error: 'รหัสกำหนดการไม่ถูกต้อง' });
        return;
      }
      const actor = String(res.locals.currentUser?.username || '');
      const isAdmin = auth.hasPermission(res.locals.currentUser?.role, 'saraban_manage_reservations');
      const ok = await db.deleteScheduledReservation(id, { actor, isAdmin });
      if (!ok) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบกำหนดการที่ต้องการลบ' });
        return;
      }
      logSarabanAudit(res, 'SARABAN_DELETE_SCHED_RESV', id, `ลบกำหนดการจองเลขอัตโนมัติ #${id}`);
      res.json({ ok: true, success: true });
    } catch (err) {
      const status = err && typeof err.statusCode === 'number' ? err.statusCode : 400;
      res.status(status).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบกำหนดการได้' });
    }
  });

  // Workflow & SLA Template Rules CRUD
  rootRouter.post('/saraban/api/workflow-templates', requireApiAuth, requireSarabanPerm('saraban_manage_workflow_rules', 'ไม่มีสิทธิ์กำหนดกฎผังการเดินเอกสาร & SLA'), async (req, res) => {
    try {
      if (typeof db.createWorkflowTemplate !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const created = await db.createWorkflowTemplate(req.body || {});
      logSarabanAudit(res, 'SARABAN_CREATE_WF_TEMPLATE', created?.id ?? null, `สร้างกฎผังการเดินเอกสาร & SLA: ${created?.name || req.body?.name || ''}`);
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถสร้างกฎผังการเดินเอกสารได้' });
    }
  });

  rootRouter.post('/saraban/api/workflow-templates/seed-standard', requireApiAuth, requireSarabanPerm('saraban_manage_workflow_rules', 'ไม่มีสิทธิ์สร้างกฎมาตรฐานผังการเดินเอกสาร & SLA'), async (_req, res) => {
    try {
      if (typeof db.seedStandardWorkflowTemplates !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const result = await db.seedStandardWorkflowTemplates({ onlyIfEmpty: false });
      logSarabanAudit(res, 'SARABAN_SEED_WF_TEMPLATES', null, `โหลดกฎมาตรฐานผังการเดินเอกสาร & SLA (${result?.inserted ?? result?.added ?? 0} รายการ)`);
      res.json({ ok: true, success: true, data: result });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดกฎมาตรฐานตามระเบียบสารบรรณไทยได้' });
    }
  });

  rootRouter.put('/saraban/api/workflow-templates/:id', requireApiAuth, requireSarabanPerm('saraban_manage_workflow_rules', 'ไม่มีสิทธิ์แก้ไขกฎผังการเดินเอกสาร & SLA'), async (req, res) => {
    try {
      if (typeof db.updateWorkflowTemplate !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const tplId = String(req.params.id || '');
      const updated = await db.updateWorkflowTemplate(tplId, req.body || {});
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบกฎผังการเดินเอกสารที่ต้องการแก้ไข' });
        return;
      }
      logSarabanAudit(res, 'SARABAN_UPDATE_WF_TEMPLATE', tplId, `แก้ไขกฎผังการเดินเอกสาร & SLA: ${updated?.name || tplId}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไขกฎผังการเดินเอกสารได้' });
    }
  });

  rootRouter.delete('/saraban/api/workflow-templates/:id', requireApiAuth, requireSarabanPerm('saraban_manage_workflow_rules', 'ไม่มีสิทธิ์ลบกฎผังการเดินเอกสาร & SLA'), async (req, res) => {
    if (typeof db.deleteWorkflowTemplate !== 'function') {
      res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
      return;
    }
    const tplId = String(req.params.id || '');
    await db.deleteWorkflowTemplate(tplId);
    logSarabanAudit(res, 'SARABAN_DELETE_WF_TEMPLATE', tplId, `ลบกฎผังการเดินเอกสาร & SLA #${tplId}`);
    res.json({ ok: true, success: true });
  });

  // Workflow Instance Routing & SLA Actions
  rootRouter.post('/saraban/api/workflows/start', requireApiAuth, requireSarabanPerm('saraban_manage_workflow', 'ไม่มีสิทธิ์ส่งเอกสารเข้าผังการเดินเอกสาร'), async (req, res) => {
    try {
      if (typeof db.startWorkflowForDoc !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      if (!canViewSecretForRes(res)) {
        const docType = String(req.body?.docType || '').trim().toLowerCase();
        const docId = String(req.body?.docId || '').trim();
        if (isValidSarabanDocTab(docType) && docId) {
          const sec = await db.getSarabanDocSecrecy(docType, docId);
          if (isSecretSecrecy(sec)) {
            denySecretAccess(res, 'คุณไม่มีสิทธิ์ส่งเอกสารชั้นความลับเข้าผังการเดินเอกสาร');
            return;
          }
        }
      }
      const actor = String(res.locals.currentUser?.first_name || res.locals.currentUser?.username || '');
      const created = await db.startWorkflowForDoc({ ...(req.body || {}), actor });
      logSarabanAudit(res, 'SARABAN_WF_START', created?.id ?? null, `เริ่มผังการเดินเอกสาร: ${created?.docNumber || req.body?.docId || created?.id || ''}`);
      res.status(201).json({ ok: true, success: true, data: created });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถเริ่มผังการเดินเอกสารได้' });
    }
  });

  rootRouter.post('/saraban/api/workflows/:id/action', requireApiAuth, requireSarabanPerm('saraban_manage_workflow', 'ไม่มีสิทธิ์ดำเนินการผังการเดินเอกสาร'), async (req, res) => {
    try {
      if (typeof db.advanceWorkflowStep !== 'function') {
        res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
        return;
      }
      const wfId = String(req.params.id || '');
      if (!canViewSecretForRes(res)) {
        const sec = await db.getWorkflowDocSecrecy(wfId);
        if (isSecretSecrecy(sec)) {
          denySecretAccess(res, 'คุณไม่มีสิทธิ์ดำเนินการผังการเดินเอกสารชั้นความลับ');
          return;
        }
      }
      const actor = String(res.locals.currentUser?.first_name || res.locals.currentUser?.username || '');
      const updated = await db.advanceWorkflowStep(wfId, { ...(req.body || {}), actor });
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการเดินเอกสารที่ระบุ' });
        return;
      }
      const wfAction = String(req.body?.action || 'advance').trim();
      logSarabanAudit(res, 'SARABAN_WF_ACTION', wfId, `ดำเนินการผังการเดินเอกสาร (${wfAction}): ${updated?.docNumber || `#${wfId}`}`);
      res.json({ ok: true, success: true, data: updated });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถดำเนินการผังการเดินเอกสารได้' });
    }
  });

  rootRouter.post('/saraban/api/workflows/:id/escalate', requireApiAuth, requireSarabanPerm('saraban_manage_workflow', 'ไม่มีสิทธิ์เร่งรัด SLA'), async (req, res) => {
    if (typeof db.escalateWorkflow !== 'function') {
      res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
      return;
    }
    const wfId = String(req.params.id || '');
    if (!canViewSecretForRes(res)) {
      const sec = await db.getWorkflowDocSecrecy(wfId);
      if (isSecretSecrecy(sec)) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์เร่งรัด SLA สำหรับเอกสารชั้นความลับ');
        return;
      }
    }
    const actor = String(res.locals.currentUser?.first_name || res.locals.currentUser?.username || '');
    const updated = await db.escalateWorkflow(wfId, { ...(req.body || {}), actor });
    if (!updated) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการเดินเอกสารที่ระบุ' });
      return;
    }
    logSarabanAudit(res, 'SARABAN_WF_ESCALATE', wfId, `เร่งรัด SLA เอกสาร: ${updated?.docNumber || `#${wfId}`}`);
    res.json({ ok: true, success: true, data: updated });
  });

  rootRouter.delete('/saraban/api/workflows/:id', requireApiAuth, requireSarabanPerm('saraban_delete_workflow', 'ไม่มีสิทธิ์ลบรายการเดินเอกสาร'), async (req, res) => {
    if (typeof db.deleteWorkflowInstance !== 'function') {
      res.status(503).json({ ok: false, success: false, error: 'กรุณารีสตาร์ตเซิร์ฟเวอร์เพื่อให้ฐานข้อมูลโมดูลอัปเดตล่าสุด' });
      return;
    }
    const wfId = String(req.params.id || '');
    if (!canViewSecretForRes(res)) {
      const sec = await db.getWorkflowDocSecrecy(wfId);
      if (isSecretSecrecy(sec)) {
        denySecretAccess(res, 'คุณไม่มีสิทธิ์ลบรายการเดินเอกสารชั้นความลับ');
        return;
      }
    }
    await db.deleteWorkflowInstance(wfId);
    logSarabanAudit(res, 'SARABAN_WF_DELETE', wfId, `ลบรายการผังการเดินเอกสาร #${wfId}`);
    res.json({ ok: true, success: true });
  });

  // Primary Saraban EJS Page Routes
  const renderUnifiedEdms = (expectedDevice) => async (req, res) => {
    const startMs = Date.now();
    const pairedPath = expectedDevice === 'desktop' ? '/m_edms' : '/edms';
    if (auth.redirectIfWrongDevice(req, res, expectedDevice, pairedPath)) return;

    if (String(req.query?.tab || '').toLowerCase() === 'surveys') {
      const target = expectedDevice === 'mobile' ? '/m_surveys' : '/surveys';
      res.redirect(302, auth.appendDeviceQuery(req, target));
      return;
    }

    await store.ensureSynced().catch(() => undefined);
    const username = String(res.locals.currentUser?.username || '');
    const role = res.locals.currentUser?.role;
    const sarabanPerms = buildSarabanPermsForRole(role);
    const rawTab = String(req.query?.tab || 'overview').toLowerCase();
    const initialTab =
      (rawTab === 'settings' && !sarabanPerms.manageSettings) ||
      (rawTab === 'recycle_bin' && !sarabanPerms.manageRecycle)
        ? 'overview'
        : rawTab;
    const workspace = await db.getSarabanWorkspaceSnapshot(username, { includeSecret: sarabanPerms.viewSecret });
    const coreData = store.getData() || {};
    const sysSettings = store.getSystemSettings() || {};
    const centralAgencyName = String(
      sysSettings.site_subtitle ||
      sysSettings.org_name ||
      sysSettings.organization_name ||
      sysSettings.agency_name ||
      res.locals.siteBrand?.subtitle ||
      ''
    ).trim();

    const rawGroups = Array.isArray(coreData.group_options) ? coreData.group_options : [];
    const personnelGroups = rawGroups
      .map((g) => ({
        id: Number(g?.id),
        name: String(g?.name || g?.group_name || '').trim(),
      }))
      .filter((g) => Number.isFinite(g.id) && g.name)
      .sort((a, b) => a.id - b.id);

    const groupNameMap = new Map(personnelGroups.map((g) => [g.id, g.name]));
    const ceremonialTeams = Array.isArray(coreData.ceremonial_teams) ? coreData.ceremonial_teams : [];
    const rawPersons = Array.isArray(coreData.responsible_persons) ? coreData.responsible_persons : [];
    const isHiddenCollective = typeof ctx.personnel?.isHiddenCollectiveOrSummaryPerson === 'function'
      ? (p) => ctx.personnel.isHiddenCollectiveOrSummaryPerson(p, ceremonialTeams)
      : () => false;
    const getEffectiveGrp = typeof ctx.personnel?.getEffectivePersonGroupId === 'function'
      ? (p) => ctx.personnel.getEffectivePersonGroupId(p)
      : (p) => Number(p?.group ?? 0);
    const getEffectivePos = typeof ctx.personnel?.getEffectivePersonPosition === 'function'
      ? (p) => ctx.personnel.getEffectivePersonPosition(p)
      : (p) => String(p?.position || '').trim();

    const personnelList = rawPersons
      .filter((p) => p && !p.is_transferred && !isHiddenCollective(p))
      .map((p) => {
        const firstLast = [p.first_name, p.last_name].map((v) => String(v || '').trim()).filter(Boolean).join(' ');
        const displayName = String(firstLast || p.full_name || p.name || '').trim();
        const grpId = getEffectiveGrp(p);
        const grpName = groupNameMap.get(grpId) || (grpId === 0 ? 'ผู้บริหาร' : '');
        return {
          id: Number(p.id || 0),
          name: displayName,
          shortName: String(p.name || '').trim(),
          position: String(getEffectivePos(p) || '').trim(),
          groupId: grpId,
          groupName: grpName,
        };
      })
      .filter((p) => p.name);

    const departments = personnelGroups.length > 0
      ? personnelGroups.map((g) => g.name)
      : (coreData.department_options || []).map((d) => String(d?.name || d || '')).filter(Boolean);
    const bootstrapPayload = buildSsoBootstrap(req, res, true, 'saraban');

    await ctx.renderModuleView(req, res, 'edms', {
      isMobile: expectedDevice === 'mobile',
      initialTab,
      departments,
      centralAgencyName,
      centralAgencyNameJson: serializeInlineJson(centralAgencyName),
      personnelGroupsJson: serializeInlineJson(personnelGroups),
      personnelListJson: serializeInlineJson(personnelList),
      sarabanPerms,
      sarabanPermsJson: serializeInlineJson(sarabanPerms),
      currentUsernameJson: serializeInlineJson(username),
      workspaceJson: serializeInlineJson(workspace),
      departmentsJson: serializeInlineJson(departments),
      sarabanSummary: workspace.summary,
      dbMode: workspace.mode,
      sarabanBootstrapJson: serializeInlineJson(bootstrapPayload),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  };

  rootRouter.get(['/edms', '/saraban-system'], auth.requireAuth, auth.requirePermission('page_saraban'), renderUnifiedEdms('desktop'));
  rootRouter.get('/m_edms', auth.requireAuth, auth.requirePermission('page_saraban'), renderUnifiedEdms('mobile'));

  // Standalone /saraban/* paths
  const buildWorkspaceRedirectUrl = (req) => {
    const targetBase = auth.isEffectiveMobile(req) ? '/m_edms' : '/edms';
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(req.query || {})) {
      if (k === 'embed' || k === '_sid' || k === 'sid') continue;
      if (typeof v === 'string') qs.set(k, v);
    }
    const queryStr = qs.toString();
    return auth.appendDeviceQuery(req, queryStr ? `${targetBase}?${queryStr}` : targetBase);
  };

  if (fs.existsSync(path.join(distDir, 'assets'))) {
    rootRouter.use('/saraban/assets', express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    }));
  }

  if (resolveDistHtmlPath()) {
    const handleSarabanDistRoute = (req, res, next) => {
      const subPath = (req.path || '/').replace(/^\/saraban(?=\/|$)/, '') || '/';
      if (!isSarabanPublicPath(subPath, req.query)) {
        if (!req.session?.logged_in || !res.locals.currentUser) {
          const target = buildWorkspaceRedirectUrl(req);
          if (req.session) req.session.redirect_after_login = target;
          res.redirect(302, `/login?next=${encodeURIComponent(target)}`);
          return;
        }
        res.redirect(302, buildWorkspaceRedirectUrl(req));
        return;
      }
      try {
        const htmlFilePath = resolveDistHtmlPath();
        if (!htmlFilePath) return next();
        const stat = fs.statSync(htmlFilePath);
        if (!cachedDistHtml || cachedDistMtime !== stat.mtimeMs) {
          cachedDistHtml = fs.readFileSync(htmlFilePath, 'utf-8');
          cachedDistMtime = stat.mtimeMs;
        }
        const html = injectBootstrapIntoStandaloneHtml(cachedDistHtml, req, res);
        res.status(200).set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        }).end(html);
      } catch (err) {
        next(err);
      }
    };

    rootRouter.get('/saraban', handleSarabanDistRoute);
    rootRouter.get('/saraban/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/saraban/api/') || req.path.startsWith('/saraban/public/')) return next();
      return handleSarabanDistRoute(req, res, next);
    });
  } else {
    rootRouter.get('/saraban', auth.requireAuth, (req, res) => {
      res.redirect(302, buildWorkspaceRedirectUrl(req));
    });
  }

  // Background 24h scheduler for automated document number reservations (Asia/Bangkok)
  let _schedTickRunning = false;
  const _schedTimer = typeof db.runDueScheduledReservations === 'function'
    ? setInterval(async () => {
        if (_schedTickRunning) return;
        _schedTickRunning = true;
        try {
          const ran = await db.runDueScheduledReservations(new Date());
          if (Array.isArray(ran) && ran.length > 0) {
            ran.forEach((r) => {
              console.log(`[SarabanScheduler] Executed #${r.schedule?.id} "${r.schedule?.name}" -> reserved ${r.created?.length || 0} number(s)`);
            });
          }
        } catch (err) {
          console.warn('[SarabanScheduler] tick error:', err instanceof Error ? err.message : String(err));
        } finally {
          _schedTickRunning = false;
        }
      }, 30 * 1000)
    : null;
  if (_schedTimer && typeof _schedTimer.unref === 'function') {
    _schedTimer.unref();
  }

  return {
    router,
    rootRouter,
    dispose: () => {
      if (_schedTimer) clearInterval(_schedTimer);
    },
    getCoreSummary: db.getSarabanCoreSummary,
    databaseHooks: {
      ensureSchema: db.ensureSarabanSchemaAfterInstall,
      exportSnapshot: db.exportSarabanDatabaseSnapshot,
      restoreDatabase: db.restoreSarabanDatabase,
      purgeDatabase: db.purgeSarabanDatabase,
    },
    healthCheck: () => ({ ok: true, detail: 'ระบบสารบรรณอิเล็กทรอนิกส์ v3.7.0 (Self-Contained) active (/edms)' }),
  };
}
