import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { store } from '../db/store.ts';
import {
  appendDeviceQuery,
  isEffectiveMobile,
  redirectIfWrongDevice,
  requireAdmin,
  requireAuth,
} from '../middleware/auth.ts';
import {
  buildAndDetachModulePackage,
  buildSampleModuleZipBuffer,
  createDynamicModuleApiProxyRouter,
  EdmsSubsystemType,
  getActiveZipModuleSlot,
  getModuleRecord,
  getSavedModulePackageFile,
  handleModuleStaticAssetRequest,
  installBuiltinModule,
  installModuleFromSavedPackage,
  installModuleFromZipBuffer,
  listAllModules,
  listInstalledModules,
  listSavedModulePackages,
  uninstallModule,
} from '../services/edmsModuleManager.ts';
import { getOrCreateUpdateCsrfToken, verifyUpdateCsrf } from '../smartUpdate/security.ts';

const router = Router();

const moduleZipUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const nameLower = String(file.originalname || '').toLowerCase();
    const mimeLower = String(file.mimetype || '').toLowerCase();
    if (
      nameLower.endsWith('.zip') ||
      mimeLower === 'application/zip' ||
      mimeLower === 'application/x-zip-compressed' ||
      mimeLower === 'multipart/x-zip' ||
      mimeLower === 'application/octet-stream'
    ) {
      cb(null, true);
    } else {
      cb(new Error('อนุญาตเฉพาะไฟล์แพ็กเกจ .zip เท่านั้น'));
    }
  },
});

function getActor(res: Response): { username: string; name: string } {
  const user = (res.locals.currentUser || null) as {
    username?: string;
    first_name?: string;
    last_name?: string;
  } | null;
  const username = String(user?.username || 'admin');
  const name = user
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || username
    : username;
  return { username, name };
}

// Module Manager Console (Admin only)
const renderModulesManager = (expectedDevice: 'desktop' | 'mobile') => (req: Request, res: Response): void => {
  const paired = expectedDevice === 'desktop' ? '/m_modules' : '/modules';
  if (redirectIfWrongDevice(req, res, expectedDevice, paired)) return;
  const startMs = Date.now();
  res.render('edms_modules', {
    isMobile: expectedDevice === 'mobile',
    modules: listAllModules(),
    savedPackages: listSavedModulePackages(),
    csrfToken: getOrCreateUpdateCsrfToken(req),
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
};

router.get('/modules', requireAdmin, renderModulesManager('desktop'));
router.get('/m_modules', requireAdmin, renderModulesManager('mobile'));

// API: list modules
router.get('/api/modules', requireAuth, (req: Request, res: Response) => {
  const isAdmin = res.locals.currentUser?.role === 'admin';
  const list = isAdmin ? listAllModules() : listInstalledModules();
  res.json({
    ok: true,
    modules: list,
  });
});

// API: download starter sample module .zip
router.get('/api/modules/sample-zip', requireAdmin, (_req: Request, res: Response) => {
  const buf = buildSampleModuleZipBuffer();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="edms-quick-memo-module.zip"');
  res.setHeader('Cache-Control', 'no-store');
  res.send(buf);
});

// API: list saved module packages (.zip with database snapshots)
router.get('/api/modules/packages', requireAdmin, (_req: Request, res: Response) => {
  res.json({
    ok: true,
    packages: listSavedModulePackages(),
  });
});

// API: download saved module package .zip
router.get('/api/modules/packages/:moduleId/download', requireAdmin, (req: Request, res: Response) => {
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  const pkgFile = getSavedModulePackageFile(modId);
  if (!pkgFile) {
    res.status(404).json({
      ok: false,
      success: false,
      error: `ไม่พบไฟล์แพ็กเกจ .zip สำหรับโมดูล "${modId}"`,
    });
    return;
  }
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${pkgFile.filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(pkgFile.absPath);
});

// API: install saved module package .zip + restore its database
router.post('/api/modules/packages/:moduleId/install', requireAdmin, verifyUpdateCsrf, async (req: Request, res: Response) => {
  const actor = getActor(res);
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  try {
    const result = await installModuleFromSavedPackage(modId, actor.username);
    const totalRows = Object.values(result.databaseStats || {}).reduce((s, n) => s + (Number(n) || 0), 0);
    store.logAudit(
      actor.username,
      actor.name,
      'INSTALL_MODULE_PACKAGE',
      'module',
      result.record.id,
      `ติดตั้งโมดูล "${result.record.name}" จากคลังแพ็กเกจ ${result.packageFilename}${result.databaseRestored ? ` พร้อมกู้คืนฐานข้อมูล (${totalRows} รายการ)` : ''}`
    );
    res.json({
      ok: true,
      success: true,
      module: result.record,
      modules: listAllModules(),
      packages: listSavedModulePackages(),
      databaseRestored: result.databaseRestored,
      databaseStats: result.databaseStats,
      message: `ติดตั้งโมดูล "${result.record.name}"${result.databaseRestored ? ' และกู้คืนฐานข้อมูลเรียบร้อยแล้ว' : ' เรียบร้อยแล้ว'}`,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      success: false,
      error: err instanceof Error ? err.message : 'ไม่สามารถติดตั้งแพ็กเกจโมดูลได้',
    });
  }
});

// API: install custom .zip module
router.post(
  '/api/modules/install-zip',
  requireAdmin,
  verifyUpdateCsrf,
  (req: Request, res: Response, next: NextFunction) => {
    moduleZipUpload.single('moduleZip')(req, res, (err: any) => {
      if (err) {
        res.status(400).json({
          ok: false,
          success: false,
          error: err?.message || 'ไม่สามารถอัปโหลดไฟล์ .zip ได้',
        });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    const actor = getActor(res);
    if (!req.file?.buffer) {
      res.status(400).json({ ok: false, success: false, error: 'กรุณาเลือกไฟล์โมดูล .zip ก่อนติดตั้ง' });
      return;
    }
    try {
      const result = await installModuleFromZipBuffer(req.file.buffer, req.file.originalname, actor.username);
      const totalRows = Object.values(result.databaseStats || {}).reduce((s, n) => s + (Number(n) || 0), 0);
      store.logAudit(
        actor.username,
        actor.name,
        result.replacedExisting ? 'UPDATE_MODULE_ZIP' : 'INSTALL_MODULE_ZIP',
        'module',
        result.record.id,
        `${result.replacedExisting ? 'อัปเดต' : 'ติดตั้ง'}โมดูล ${result.record.name} v${result.record.version} จากไฟล์ ${req.file.originalname} (${result.fileCount} ไฟล์${result.databaseRestored ? `, กู้คืนฐานข้อมูล ${totalRows} รายการ` : ''})`
      );
      res.json({
        ok: true,
        success: true,
        module: result.record,
        modules: listAllModules(),
        packages: listSavedModulePackages(),
        databaseRestored: result.databaseRestored,
        databaseStats: result.databaseStats,
        message: `${result.replacedExisting ? 'อัปเดต' : 'ติดตั้ง'}โมดูล "${result.record.name}"${result.databaseRestored ? ' และกู้คืนฐานข้อมูลเรียบร้อยแล้ว' : ' เรียบร้อยแล้ว'}`,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        success: false,
        error: err instanceof Error ? err.message : 'ติดตั้งโมดูล .zip ไม่สำเร็จ',
      });
    }
  }
);

// API: install built-in module (saraban / schedule)
router.post('/api/modules/:moduleId/install', requireAdmin, verifyUpdateCsrf, async (req: Request, res: Response) => {
  const actor = getActor(res);
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  try {
    const rec = await installBuiltinModule(modId, actor.username);
    store.logAudit(
      actor.username,
      actor.name,
      'INSTALL_MODULE',
      'module',
      rec.id,
      `ติดตั้งโมดูลมาตรฐาน "${rec.name}" เข้าสู่ระบบหลัก EDMS`
    );
    res.json({
      ok: true,
      success: true,
      module: rec,
      modules: listAllModules(),
      message: `ติดตั้งโมดูล "${rec.name}" เรียบร้อยแล้ว`,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      success: false,
      error: err instanceof Error ? err.message : 'ไม่สามารถติดตั้งโมดูลได้',
    });
  }
});

// API: package module + database into .zip and detach from EDMS Core
router.post('/api/modules/:moduleId/detach-zip', requireAdmin, verifyUpdateCsrf, async (req: Request, res: Response) => {
  const actor = getActor(res);
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  if (modId !== 'saraban' && modId !== 'schedule' && modId !== 'surveys') {
    res.status(400).json({
      ok: false,
      success: false,
      error: 'รองรับการถอดพร้อมสร้างแพ็กเกจ .zip และฐานข้อมูลเฉพาะโมดูล saraban, schedule และ surveys เท่านั้น',
    });
    return;
  }
  try {
    const result = await buildAndDetachModulePackage(modId as EdmsSubsystemType, {
      detach: true,
      savePackageFile: true,
      actor: actor.username,
    });
    const totalRows = Object.values(result.stats || {}).reduce((s, n) => s + (Number(n) || 0), 0);
    store.logAudit(
      actor.username,
      actor.name,
      'DETACH_MODULE_ZIP',
      'module',
      modId,
      `ถอดโมดูล "${modId}" พร้อมฐานข้อมูล (${totalRows} รายการ, ${result.attachmentsCount} ไฟล์แนบ) และสร้างแพ็กเกจ ${result.filename}`
    );
    res.json({
      ok: true,
      success: true,
      filename: result.filename,
      sha256: result.sha256,
      stats: result.stats,
      attachmentsCount: result.attachmentsCount,
      downloadUrl: `/api/modules/packages/${encodeURIComponent(modId)}/download`,
      modules: listAllModules(),
      packages: listSavedModulePackages(),
      message: `ถอดโมดูล "${modId}" และฐานข้อมูลออกเรียบร้อยแล้ว พร้อมสร้างแพ็กเกจ ${result.filename}`,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      success: false,
      error: err instanceof Error ? err.message : 'ไม่สามารถถอดโมดูลและสร้างแพ็กเกจ .zip ได้',
    });
  }
});

// API: uninstall built-in or .zip module (with optional database removal)
router.post('/api/modules/:moduleId/uninstall', requireAdmin, verifyUpdateCsrf, async (req: Request, res: Response) => {
  const actor = getActor(res);
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  const removeDatabase = req.body?.removeDatabase !== false;
  try {
    const result = await uninstallModule(modId, actor.username, { removeDatabase });
    store.logAudit(
      actor.username,
      actor.name,
      'UNINSTALL_MODULE',
      'module',
      result.record.id,
      `ถอดการติดตั้งโมดูล "${result.record.name}"${result.removedDatabase ? ' พร้อมฐานข้อมูลของโมดูล' : ''}`
    );
    res.json({
      ok: true,
      success: true,
      module: result.record,
      databaseRemoved: result.removedDatabase,
      modules: listAllModules(),
      packages: listSavedModulePackages(),
      message: `ถอดการติดตั้งโมดูล "${result.record.name}"${result.removedDatabase ? ' และฐานข้อมูลของโมดูล' : ''} เรียบร้อยแล้ว`,
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      success: false,
      error: err instanceof Error ? err.message : 'ไม่สามารถถอดการติดตั้งโมดูลได้',
    });
  }
});

// Dynamic runtime backend router proxy for installed .zip modules
router.use('/api/modules/ext', createDynamicModuleApiProxyRouter());

// Serve static assets for an installed .zip module
router.get('/modules/:moduleId/static/{*splat}', handleModuleStaticAssetRequest);

// Host page for opening a custom .zip module inside EDMS Core shell
router.get('/modules/:moduleId', (req: Request, res: Response) => {
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  const mobile = isEffectiveMobile(req);

  if (modId === 'saraban') {
    res.redirect(302, appendDeviceQuery(req, mobile ? '/m_edms' : '/edms'));
    return;
  }
  if (modId === 'schedule') {
    res.redirect(302, appendDeviceQuery(req, mobile ? '/m_schedule' : '/schedule'));
    return;
  }
  if (modId === 'surveys') {
    res.redirect(302, appendDeviceQuery(req, mobile ? '/m_surveys' : '/surveys'));
    return;
  }

  const rec = getModuleRecord(modId);
  if (!rec || !rec.installed) {
    const savedPkg = getSavedModulePackageFile(modId);
    res.status(404).render('module_uninstalled', {
      isMobile: mobile,
      moduleId: modId,
      moduleName: rec?.name || `โมดูล ${modId}`,
      moduleDescription: rec?.description || 'โมดูลนี้ยังไม่ได้ติดตั้งหรือถูกถอดการติดตั้งออกจากระบบ EDMS Core แล้ว',
      canReinstall: false,
      hasSavedPackage: Boolean(savedPkg),
      savedPackageFilename: savedPkg?.filename || '',
      csrfToken: res.locals.currentUser?.role === 'admin' ? getOrCreateUpdateCsrfToken(req) : '',
    });
    return;
  }

  if (rec.requiresAuth && (!req.session?.logged_in || !res.locals.currentUser)) {
    req.session.redirect_after_login = req.originalUrl;
    res.redirect('/login');
    return;
  }

  if (modId === 'design') {
    res.redirect(302, appendDeviceQuery(req, mobile ? '/m_design' : '/design'));
    return;
  }

  if (modId === 'office') {
    res.redirect(302, appendDeviceQuery(req, mobile ? '/m_office' : '/office'));
    return;
  }

  const targetNativeEntry = mobile ? (rec.mobileEntryUrl || rec.entryUrl) : rec.entryUrl;
  if (targetNativeEntry && targetNativeEntry !== `/modules/${modId}` && !targetNativeEntry.startsWith(`/modules/${modId}/`)) {
    res.redirect(302, appendDeviceQuery(req, targetNativeEntry));
    return;
  }

  const slot = getActiveZipModuleSlot(modId);
  const startMs = Date.now();
  let uiStaticUrl: string | null = null;
  if (rec.uiEntry) {
    const cleanRel = rec.uiEntry.replace(/^public\//i, '').replace(/^\/+/, '');
    uiStaticUrl = `/modules/${encodeURIComponent(rec.id)}/static/${cleanRel}`;
  }

  res.render('edms_module_host', {
    isMobile: mobile,
    mod: rec,
    uiStaticUrl,
    hasBackendApi: Boolean(slot && slot.router),
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

export default router;
