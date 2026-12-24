import crypto from 'node:crypto';
import QRCode from 'qrcode';

const _reloadTag = encodeURIComponent(new URL(import.meta.url).searchParams.get('v') || String(Date.now()));
const dbMod = await import(`./db.mjs?v=${_reloadTag}`);
const {
  computeQrWorkspaceSummary,
  createQrDb,
  evaluateQrAvailability,
  generateEncryptedCode,
  generateShortCode,
  sanitizeHexColor,
  sanitizeQrStyle,
  sanitizeSharedWith,
  sanitizeShortCode,
} = dbMod;

const IP_HASH_SALT = crypto.randomBytes(16).toString('hex');

const QR_ALLOWED_ECC = new Set(['L', 'M', 'Q', 'H']);
const SUBDOMAIN_RESERVED_ROOTS = new Set([
  'api', 'qr', 'm_qr', 'login', 'logout', 'core', 'modules', 'm_modules',
  'edms', 'm_edms', 'saraban', 'schedule', 'm_schedule', 'surveys', 'm_surveys',
  'uploads', 'images', 'assets', 'vendor', 'fonts', 'icons', 'public', 'static',
  'favicon.ico', 'theme.js', 'manifest.json', 'robots.txt', 'sw.js', 'service-worker.js',
  'offline.html', 'design-system.css', 'device-switch.js', 'passkey-client.js',
  'smart-update-client.js', 'webp-upload.js', 'ddpm-logo.svg', 'garuda-authentic-clean.png',
]);

const CATEGORY_LABELS = {
  document: 'เอกสารราชการ',
  website: 'เว็บไซต์ / ลิงก์',
  survey: 'แบบสำรวจ / ประเมิน',
  event: 'กิจกรรม / นัดหมาย',
  vcard: 'นามบัตรดิจิทัล',
  announcement: 'ประกาศ / คำสั่ง',
  certificate: 'หนังสือรับรอง',
  other: 'อื่น ๆ',
};

const LOGO_PRESETS = {
  none: { label: 'ไม่ใส่โลโก้', url: '' },
  ddpm: { label: 'โลโก้ ปภ.', url: '/ddpm-logo.svg' },
  rayong: { label: 'โลโก้หน่วยงาน', url: '/images/logo.webp' },
  garuda: { label: 'ตราครุฑ', url: '/garuda-authentic-clean.png' },
};

function serializeInlineJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatGenerationTime(startNs) {
  try {
    const elapsedSec = Number(process.hrtime.bigint() - startNs) / 1_000_000_000;
    if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return '0.001';
    return Math.max(0.001, elapsedSec).toFixed(3);
  } catch {
    return '0.001';
  }
}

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

function isQrSubdomainRequest(req, settings) {
  if (!settings || !settings.subdomainEnabled || !settings.subdomainHost) return false;
  const reqHost = getRequestHostname(req);
  return Boolean(reqHost && reqHost === String(settings.subdomainHost).toLowerCase());
}

function buildPublicQrUrls(qr, baseUrl, settings) {
  const encCode = encodeURIComponent(qr.code);
  const legacyGoUrl = `${baseUrl}/qr/go/${encCode}`;
  const legacyVerifyUrl = `${baseUrl}/qr/v/${encCode}`;
  if (settings && settings.subdomainEnabled && settings.publicBaseUrl) {
    const subBase = String(settings.publicBaseUrl).replace(/\/+$/, '');
    return {
      goUrl: `${subBase}/${encCode}`,
      verifyUrl: `${subBase}/v/${encCode}`,
      imgUrl: `${subBase}/img/${encCode}.svg`,
      legacyGoUrl,
      legacyVerifyUrl,
      usesSubdomain: true,
    };
  }
  return {
    goUrl: legacyGoUrl,
    verifyUrl: legacyVerifyUrl,
    imgUrl: `${baseUrl}/qr/img/${encCode}.svg`,
    legacyGoUrl,
    legacyVerifyUrl,
    usesSubdomain: false,
  };
}

function parseDeviceInfo(uaRaw, refererRaw, ipRaw) {
  const ua = String(uaRaw || '');
  let deviceType = 'desktop';
  if (/bot|crawler|spider|preview|curl|wget/i.test(ua)) deviceType = 'bot';
  else if (/ipad|tablet|playbook|silk/i.test(ua)) deviceType = 'tablet';
  else if (/mobile|android|iphone|ipod|blackberry|opera mini|iemobile/i.test(ua)) deviceType = 'mobile';

  let browser = 'Other';
  if (/Line\//i.test(ua)) browser = 'LINE';
  else if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  let refererHost = '';
  if (refererRaw) {
    try {
      refererHost = new URL(String(refererRaw)).hostname.slice(0, 180);
    } catch {}
  }
  const ipHash = ipRaw
    ? crypto.createHash('sha256').update(`${IP_HASH_SALT}|${String(ipRaw)}`).digest('hex').slice(0, 12)
    : '';

  return { deviceType, browser, refererHost, ipHash };
}

function buildDynamicTargetPayload(qr, baseUrl, settings) {
  const urls = buildPublicQrUrls(qr, baseUrl, settings);
  return qr.mode === 'verify' ? urls.verifyUrl : urls.goUrl;
}

export function createModule(ctx, { Router }) {
  const db = createQrDb(ctx);
  const auth = ctx.auth;
  const router = Router();
  const rootRouter = Router();

  const buildQrPerms = (role) => ({
    view: auth.hasPermission(role, 'page_qr_generator'),
    create: auth.hasPermission(role, 'qr_create'),
    edit: auth.hasPermission(role, 'qr_edit'),
    delete: auth.hasPermission(role, 'qr_delete'),
    settings: auth.hasPermission(role, 'qr_manage_settings'),
  });

  const requireApiAuth = (req, res, next) => {
    if (!res.locals.currentUser) {
      res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      return;
    }
    next();
  };

  const requirePerm = (permKey, msg) => (req, res, next) => {
    if (!auth.hasPermission(res.locals.currentUser?.role, permKey)) {
      res.status(403).json({ ok: false, success: false, error: msg || 'คุณไม่มีสิทธิ์ดำเนินการนี้' });
      return;
    }
    next();
  };

  const renderQrError = (res, status, message) => {
    res.status(status).type('text/html; charset=utf-8').send(
      `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR Generator</title></head><body style="font-family:sans-serif;padding:2rem;"><h3>${String(message).replace(/[<>&]/g, '')}</h3><a href="/qr">กลับหน้า QR Generator</a></body></html>`
    );
  };

  const logQrAudit = (res, action, targetId, detail) => {
    try {
      if (typeof ctx.store?.logAudit !== 'function') return;
      const u = res?.locals?.currentUser;
      const username = String(u?.username || 'system').trim();
      const actorName = String((`${u?.first_name || ''} ${u?.last_name || ''}`.trim()) || u?.username || username).trim();
      ctx.store.logAudit(username, actorName, action, 'qr', targetId ?? null, String(detail || '').trim());
    } catch {}
  };

  const resolveCoreFooterLocals = (res) => {
    const bangkokNow = typeof ctx.getBangkokNow === 'function' ? ctx.getBangkokNow() : new Date();
    const computedYearBE = bangkokNow.getFullYear() + 543;
    const rawVersion =
      (typeof ctx.getAppVersion === 'function' ? ctx.getAppVersion() : '') ||
      res.locals?.currentVersion ||
      (typeof ctx.store?.getLatestVersion === 'function' ? ctx.store.getLatestVersion() : '') ||
      '1.0';
    const currentVersion = String(rawVersion || '1.0').trim() || '1.0';
    const rawYear = Number(res.locals?.currentYearBE || computedYearBE);
    const currentYearBE = Number.isFinite(rawYear) && rawYear > 2400 ? rawYear : computedYearBE;
    const siteBrand =
      res.locals?.siteBrand ||
      (typeof ctx.store?.getResolvedBranding === 'function' ? ctx.store.getResolvedBranding(currentYearBE) : undefined);
    return { currentVersion, currentYearBE, siteBrand };
  };

  const sanitizeWorkspaceSettingsForPerms = (settings, canManageSettings) => {
    const s = settings && typeof settings === 'object' ? settings : {};
    if (canManageSettings) return s;
    return {
      subdomainEnabled: Boolean(s.subdomainEnabled),
      publicBaseUrl: String(s.publicBaseUrl || ''),
      defaultCodeFormat: s.defaultCodeFormat === 'short' ? 'short' : 'encrypted',
    };
  };

  const getShareableUsersDirectory = () => {
    try {
      const rawUsers = ctx.store?.getData?.()?.users;
      if (!Array.isArray(rawUsers)) return [];
      const seen = new Set();
      const out = [];
      for (const u of rawUsers) {
        if (!u || u.is_active === false || !u.username) continue;
        const username = String(u.username).trim().toLowerCase();
        if (!username || seen.has(username)) continue;
        seen.add(username);
        const fullName = (`${u.first_name || ''} ${u.last_name || ''}`.trim() || String(u.username).trim());
        out.push({
          username,
          firstName: String(u.first_name || '').trim().toLowerCase(),
          fullName,
          position: String(u.position || '').trim(),
          department: String(u.department || '').trim(),
        });
      }
      return out.sort((a, b) => a.fullName.localeCompare(b.fullName, 'th'));
    } catch {
      return [];
    }
  };

  const getActorIdentity = (res) => {
    const u = res?.locals?.currentUser;
    const username = String(u?.username || '').trim().toLowerCase();
    const firstName = String(u?.first_name || '').trim().toLowerCase();
    const fullName = (`${u?.first_name || ''} ${u?.last_name || ''}`.trim() || String(u?.username || '')).trim();
    return {
      username,
      firstName,
      fullName,
      role: String(u?.role || 'user'),
    };
  };

  const isQrOwner = (qr, actor, usersDir = []) => {
    if (!qr || !actor?.username) return false;
    const ownerNorm = String(qr.createdBy || '').trim().toLowerCase();
    if (!ownerNorm) return false;
    if (ownerNorm === actor.username) return true;
    // Backwards-compatibility for records created before canonical username storage
    const matchesKnownUsername = Array.isArray(usersDir) && usersDir.some((u) => u.username === ownerNorm);
    if (!matchesKnownUsername && actor.firstName && ownerNorm === actor.firstName) {
      return true;
    }
    return false;
  };

  const resolveQrAccess = (qr, actor, qrPerms, usersDir = []) => {
    const isOwner = isQrOwner(qr, actor, usersDir);
    const sharedList = Array.isArray(qr?.sharedWith)
      ? qr.sharedWith.map((x) => String(x || '').trim().toLowerCase())
      : [];
    const isShared = !isOwner && Boolean(actor?.username) && sharedList.includes(actor.username);
    const canView = Boolean(isOwner || isShared);
    const canEdit = Boolean((isOwner && qrPerms?.edit) || (isShared && qrPerms?.view));
    const canDelete = Boolean(isOwner && qrPerms?.delete);
    const canShare = Boolean(isOwner && qrPerms?.view);
    return { isOwner, isShared, canView, canEdit, canDelete, canShare };
  };

  const decorateQrForActor = (qr, actor, qrPerms, usersDir = []) => {
    if (!qr) return null;
    const userByUsername = new Map(usersDir.map((u) => [u.username, u]));
    const ownerNorm = String(qr.createdBy || '').trim().toLowerCase();
    const ownerEntry = userByUsername.get(ownerNorm)
      || usersDir.find((u) => u.firstName && u.firstName === ownerNorm)
      || null;
    const ownerName = ownerEntry ? ownerEntry.fullName : (qr.createdBy || 'ไม่ระบุ');
    const sharedList = Array.isArray(qr.sharedWith) ? qr.sharedWith : [];
    const sharedUsers = sharedList.map((uname) => {
      const info = userByUsername.get(uname);
      return {
        username: uname,
        fullName: info ? info.fullName : uname,
        position: info ? info.position : '',
        department: info ? info.department : '',
      };
    });
    const access = resolveQrAccess(qr, actor, qrPerms, usersDir);
    return {
      ...qr,
      ownerName,
      sharedUsers,
      isOwner: access.isOwner,
      isShared: access.isShared,
      canEdit: access.canEdit,
      canDelete: access.canDelete,
      canShare: access.canShare,
    };
  };

  const validateShareUsernames = (rawList, ownerUsername, usersDir = []) => {
    const allowed = new Set(usersDir.map((u) => u.username));
    const sanitized = sanitizeSharedWith(rawList, ownerUsername);
    if (allowed.size === 0) return sanitized;
    return sanitized.filter((u) => allowed.has(u));
  };

  const buildScopedWorkspaceForActor = (snap, actor, qrPerms) => {
    const usersDir = getShareableUsersDirectory();
    const allCodes = Array.isArray(snap?.qrCodes) ? snap.qrCodes : [];
    const allLogs = Array.isArray(snap?.scanLogs) ? snap.scanLogs : [];
    const visibleQrs = [];
    for (const q of allCodes) {
      const access = resolveQrAccess(q, actor, qrPerms, usersDir);
      if (access.canView) {
        visibleQrs.push(decorateQrForActor(q, actor, qrPerms, usersDir));
      }
    }
    const visibleIdSet = new Set(visibleQrs.map((q) => q.id));
    const visibleCodeSet = new Set(visibleQrs.map((q) => q.code));
    const visibleLogs = allLogs.filter(
      (l) => visibleIdSet.has(String(l?.qrId || '')) || visibleCodeSet.has(String(l?.code || ''))
    );
    const summary = computeQrWorkspaceSummary(visibleQrs, visibleLogs);
    const publicUsers = usersDir.map(({ username, fullName, position, department }) => ({
      username,
      fullName,
      position,
      department,
    }));
    return {
      workspace: {
        ...snap,
        summary,
        qrCodes: visibleQrs,
        scanLogs: visibleLogs,
      },
      usersDir,
      shareableUsers: publicUsers,
    };
  };

  // Shared public handlers (used by both /qr/* and subdomain short paths)
  async function handleQrImage(req, res) {
    try {
      const raw = String(req.params.codeAndExt || '');
      const m = raw.match(/^([a-zA-Z0-9_-]{3,64})\.(png|svg)$/i);
      if (!m) {
        res.status(400).send('Invalid QR code image request');
        return;
      }
      const code = sanitizeShortCode(m[1]);
      const ext = m[2].toLowerCase();
      const qr = await db.getQrByCode(code);
      if (!qr) {
        res.status(404).send('QR code not found');
        return;
      }
      const settings = await db.getSettings();
      const baseUrl = getBaseUrl(req);
      const payload = buildDynamicTargetPayload(qr, baseUrl, settings);
      const style = sanitizeQrStyle(qr.style);
      const width = Math.max(128, Math.min(2048, Number(req.query?.size || 512) || 512));
      const qrOpts = {
        errorCorrectionLevel: style.logoPreset !== 'none' ? 'H' : style.ecLevel,
        margin: style.margin,
        width,
        color: {
          dark: style.fgColor,
          light: style.bgColor,
        },
      };

      res.setHeader('Cache-Control', 'no-store');
      if (ext === 'svg') {
        const svg = await QRCode.toString(payload, { ...qrOpts, type: 'svg' });
        res.type('image/svg+xml; charset=utf-8').send(svg);
      } else {
        const png = await QRCode.toBuffer(payload, { ...qrOpts, type: 'png' });
        res.type('image/png').send(png);
      }
    } catch {
      res.status(500).send('QR image render error');
    }
  }

  async function handleVerifyPage(req, res) {
    const startNs = process.hrtime.bigint();
    try {
      const code = sanitizeShortCode(req.params.code);
      const settings = await db.getSettings();
      const isSub = isQrSubdomainRequest(req, settings);
      const baseUrl = getBaseUrl(req);
      const qr = code ? await db.getQrByCode(code) : null;
      const footerLocals = resolveCoreFooterLocals(res);
      if (!qr) {
        const notFoundUrl = isSub
          ? `${baseUrl}/v/${encodeURIComponent(String(req.params.code || ''))}`
          : `${baseUrl}/qr/v/${encodeURIComponent(String(req.params.code || ''))}`;
        await ctx.renderModuleView(req, res, 'verify', {
          qr: null,
          lookupMode: false,
          isSubdomain: isSub,
          avail: { state: 'not_found', label: 'ไม่พบรหัส QR นี้ในระบบ', usable: false },
          categoryLabel: '',
          qrSvg: '',
          verifyUrl: notFoundUrl,
          goUrl: '',
          logoUrl: '',
          ...footerLocals,
          generationTime: formatGenerationTime(startNs),
        }, 404);
        return;
      }

      const info = parseDeviceInfo(req.headers['user-agent'], req.headers.referer, req.ip || req.socket?.remoteAddress);
      await db.recordScan(qr, { ...info, action: 'verify' }).catch(() => {});
      const updatedQr = await db.getQrByCode(code) || qr;
      const avail = evaluateQrAvailability(updatedQr);
      const style = sanitizeQrStyle(updatedQr.style);
      const urls = buildPublicQrUrls(updatedQr, baseUrl, settings);
      const qrPayload = buildDynamicTargetPayload(updatedQr, baseUrl, settings);
      const qrSvg = await QRCode.toString(qrPayload, {
        type: 'svg',
        errorCorrectionLevel: style.logoPreset !== 'none' ? 'H' : style.ecLevel,
        margin: style.margin,
        color: { dark: style.fgColor, light: style.bgColor },
      });

      await ctx.renderModuleView(req, res, 'verify', {
        qr: updatedQr,
        lookupMode: false,
        isSubdomain: isSub,
        avail,
        categoryLabel: CATEGORY_LABELS[updatedQr.category] || updatedQr.category,
        qrSvg,
        verifyUrl: urls.verifyUrl,
        goUrl: urls.goUrl,
        logoUrl: (LOGO_PRESETS[style.logoPreset] && LOGO_PRESETS[style.logoPreset].url) || '',
        ...footerLocals,
        generationTime: formatGenerationTime(startNs),
      });
    } catch {
      renderQrError(res, 500, 'เกิดข้อผิดพลาดในการเปิดหน้าตรวจสอบ QR Code');
    }
  }

  async function handleDynamicGo(req, res) {
    try {
      const code = sanitizeShortCode(req.params.code);
      const settings = await db.getSettings();
      const isSub = isQrSubdomainRequest(req, settings);
      const verifyPrefix = isSub ? '/v/' : '/qr/v/';
      if (!code) {
        res.redirect(302, `${verifyPrefix}${encodeURIComponent(String(req.params.code || 'invalid'))}`);
        return;
      }
      const qr = await db.getQrByCode(code);
      if (!qr) {
        res.redirect(302, `${verifyPrefix}${encodeURIComponent(code)}`);
        return;
      }
      const avail = evaluateQrAvailability(qr);
      if (!avail.usable) {
        res.redirect(302, `${verifyPrefix}${encodeURIComponent(code)}`);
        return;
      }
      const info = parseDeviceInfo(req.headers['user-agent'], req.headers.referer, req.ip || req.socket?.remoteAddress);
      await db.recordScan(qr, { ...info, action: 'redirect' }).catch(() => {});

      if (qr.mode === 'redirect' && qr.targetUrl) {
        res.setHeader('Cache-Control', 'no-store');
        res.redirect(302, qr.targetUrl);
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(302, `${verifyPrefix}${encodeURIComponent(code)}`);
    } catch {
      res.status(500).send('Redirect error');
    }
  }

  // Module proxy router (/api/modules/ext/qr/*)
  router.get('/health', (_req, res) => {
    const st = db.getDbStatus();
    res.json({ ok: true, moduleId: 'qr', version: '1.3.4', mode: st.mode });
  });

  // ── Subdomain Short-URL Dispatchers (only active when Host matches configured subdomainHost) ──
  rootRouter.get('/', async (req, res, next) => {
    const startNs = process.hrtime.bigint();
    try {
      const settings = await db.getSettings();
      if (!isQrSubdomainRequest(req, settings)) {
        next();
        return;
      }
      if (settings.subdomainRootBehavior === 'redirect_main' && settings.mainFallbackUrl) {
        res.redirect(302, settings.mainFallbackUrl);
        return;
      }
      await ctx.renderModuleView(req, res, 'verify', {
        qr: null,
        lookupMode: true,
        isSubdomain: true,
        avail: { state: 'lookup', label: 'พร้อมตรวจสอบ', usable: false },
        categoryLabel: '',
        qrSvg: '',
        verifyUrl: getBaseUrl(req),
        goUrl: '',
        logoUrl: '',
        ...resolveCoreFooterLocals(res),
        generationTime: formatGenerationTime(startNs),
      });
    } catch {
      next();
    }
  });

  rootRouter.get('/v/:code', async (req, res, next) => {
    try {
      const settings = await db.getSettings();
      if (!isQrSubdomainRequest(req, settings)) {
        next();
        return;
      }
      await handleVerifyPage(req, res);
    } catch {
      next();
    }
  });

  rootRouter.get('/img/:codeAndExt', async (req, res, next) => {
    try {
      const settings = await db.getSettings();
      if (!isQrSubdomainRequest(req, settings)) {
        next();
        return;
      }
      await handleQrImage(req, res);
    } catch {
      next();
    }
  });

  rootRouter.get('/:code', async (req, res, next) => {
    try {
      const rawSeg = String(req.params.code || '').trim();
      if (!rawSeg || SUBDOMAIN_RESERVED_ROOTS.has(rawSeg.toLowerCase()) || rawSeg.includes('.')) {
        next();
        return;
      }
      const settings = await db.getSettings();
      if (!isQrSubdomainRequest(req, settings)) {
        next();
        return;
      }
      await handleDynamicGo(req, res);
    } catch {
      next();
    }
  });

  // ── Standard Public QR Routes (always work on main domain & subdomain) ──
  rootRouter.get('/qr/img/:codeAndExt', handleQrImage);

  // ── Public Verify JSON API ──
  rootRouter.get('/api/qr/public/verify/:code', async (req, res) => {
    try {
      const code = sanitizeShortCode(req.params.code);
      if (!code) {
        res.status(400).json({ ok: false, status: 'invalid', error: 'รูปแบบรหัสไม่ถูกต้อง' });
        return;
      }
      const qr = await db.getQrByCode(code);
      if (!qr) {
        res.status(404).json({ ok: false, status: 'not_found', error: 'ไม่พบรหัส QR นี้ในระบบ' });
        return;
      }
      const avail = evaluateQrAvailability(qr);
      const settings = await db.getSettings();
      const urls = buildPublicQrUrls(qr, getBaseUrl(req), settings);
      res.json({
        ok: avail.usable,
        status: avail.state,
        statusLabel: avail.label,
        data: {
          code: qr.code,
          title: qr.title,
          category: qr.category,
          categoryLabel: CATEGORY_LABELS[qr.category] || qr.category,
          refNumber: qr.refNumber,
          issuer: qr.issuer,
          description: qr.description,
          mode: qr.mode,
          targetUrl: avail.usable ? qr.targetUrl : '',
          goUrl: urls.goUrl,
          verifyUrl: urls.verifyUrl,
          expiresAt: qr.expiresAt,
          maxScans: qr.maxScans,
          scanCount: qr.scanCount,
          verifyCount: qr.verifyCount,
          verifyHash: qr.verifyHash,
          createdAt: qr.createdAt,
          updatedAt: qr.updatedAt,
        },
      });
    } catch {
      res.status(500).json({ ok: false, error: 'ไม่สามารถตรวจสอบข้อมูลได้' });
    }
  });

  // ── Public Verify Page (/qr/v/:code) & Dynamic Redirect (/qr/go/:code) ──
  rootRouter.get('/qr/v/:code', handleVerifyPage);
  rootRouter.get('/qr/go/:code', handleDynamicGo);

  // ── Protected Static QR Live Render Endpoint (PNG/SVG) ──
  rootRouter.get('/api/qr/render', requireApiAuth, requirePerm('page_qr_generator', 'ไม่มีสิทธิ์ใช้งานระบบ QR Generator'), async (req, res) => {
    try {
      const data = String(req.query?.data || '');
      if (!data) {
        res.status(400).json({ ok: false, error: 'กรุณาระบุข้อมูลสำหรับสร้าง QR Code' });
        return;
      }
      if (data.length > 2900) {
        res.status(400).json({ ok: false, error: 'ข้อมูลยาวเกินขีดจำกัดของ QR Code (สูงสุด 2,900 ตัวอักษร)' });
        return;
      }
      const format = String(req.query?.format || 'svg').toLowerCase() === 'png' ? 'png' : 'svg';
      const ecRaw = String(req.query?.ec || 'M').toUpperCase();
      const ecLevel = QR_ALLOWED_ECC.has(ecRaw) ? ecRaw : 'M';
      const fg = sanitizeHexColor(req.query?.fg, '#0f172a');
      const bg = sanitizeHexColor(req.query?.bg, '#ffffff');
      const margin = Math.max(0, Math.min(8, Math.round(Number(req.query?.margin ?? 2) || 2)));
      const size = Math.max(128, Math.min(2048, Math.round(Number(req.query?.size || 512) || 512)));
      const opts = {
        errorCorrectionLevel: ecLevel,
        margin,
        width: size,
        color: { dark: fg, light: bg },
      };

      res.setHeader('Cache-Control', 'no-store');
      if (format === 'png') {
        const buf = await QRCode.toBuffer(data, { ...opts, type: 'png' });
        if (String(req.query?.download || '') === '1') {
          res.setHeader('Content-Disposition', 'attachment; filename="qr-code.png"');
        }
        res.type('image/png').send(buf);
      } else {
        const svg = await QRCode.toString(data, { ...opts, type: 'svg' });
        if (String(req.query?.download || '') === '1') {
          res.setHeader('Content-Disposition', 'attachment; filename="qr-code.svg"');
        }
        res.type('image/svg+xml; charset=utf-8').send(svg);
      }
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถสร้าง QR Code ได้' });
    }
  });

  // ── Protected Management REST APIs ──
  rootRouter.get('/api/qr/workspace', requireApiAuth, requirePerm('page_qr_generator', 'ไม่มีสิทธิ์เข้าใช้งานระบบ QR Generator'), async (req, res) => {
    const actor = getActorIdentity(res);
    const qrPerms = buildQrPerms(actor.role);
    const rawSnap = await db.getWorkspaceSnapshot();
    const { workspace, shareableUsers } = buildScopedWorkspaceForActor(rawSnap, actor, qrPerms);
    res.json({
      ok: true,
      success: true,
      baseUrl: getBaseUrl(req),
      currentUsername: actor.username,
      shareableUsers,
      ...workspace,
      settings: sanitizeWorkspaceSettingsForPerms(workspace.settings, qrPerms.settings),
    });
  });

  rootRouter.get('/api/qr/users', requireApiAuth, requirePerm('page_qr_generator', 'ไม่มีสิทธิ์เข้าใช้งานระบบ QR Generator'), (_req, res) => {
    const shareableUsers = getShareableUsersDirectory().map(({ username, fullName, position, department }) => ({
      username,
      fullName,
      position,
      department,
    }));
    res.json({ ok: true, success: true, users: shareableUsers });
  });

  rootRouter.get('/api/qr/settings', requireApiAuth, requirePerm('qr_manage_settings', 'ไม่มีสิทธิ์เข้าถึงการตั้งค่า Subdomain ของระบบ QR'), async (_req, res) => {
    const settings = await db.getSettings(true);
    res.json({ ok: true, success: true, data: settings });
  });

  rootRouter.put('/api/qr/settings', requireApiAuth, requirePerm('qr_manage_settings', 'ไม่มีสิทธิ์แก้ไขการตั้งค่า Subdomain ของระบบ QR'), async (req, res) => {
    try {
      const saved = await db.saveSettings(req.body || {});
      logQrAudit(
        res,
        'QR_UPDATE_SETTINGS',
        null,
        `อัปเดตการตั้งค่า QR Code (Subdomain: ${saved?.subdomainEnabled ? (saved?.subdomainHost || 'เปิด') : 'ปิด'})`
      );
      res.json({ ok: true, success: true, data: saved });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้' });
    }
  });

  rootRouter.post('/api/qr/generate-token', requireApiAuth, requirePerm('qr_create', 'ไม่มีสิทธิ์สร้างรหัส QR Code'), async (req, res) => {
    const settings = await db.getSettings();
    const mode = String(req.body?.codeMode || settings.defaultCodeFormat || 'encrypted').toLowerCase();
    const token = mode === 'short'
      ? generateShortCode(8)
      : generateEncryptedCode(settings.tokenLength || 18, String(req.body?.title || ''));
    const normalizedMode = mode === 'short' ? 'short' : 'encrypted';
    logQrAudit(res, 'QR_GENERATE_TOKEN', token, `สร้างรหัส QR Token (${normalizedMode}): ${token}`);
    res.json({ ok: true, success: true, code: token, codeMode: normalizedMode });
  });

  rootRouter.post('/api/qr/codes', requireApiAuth, requirePerm('qr_create', 'ไม่มีสิทธิ์สร้าง Dynamic QR Code'), async (req, res) => {
    try {
      const actor = getActorIdentity(res);
      const qrPerms = buildQrPerms(actor.role);
      const usersDir = getShareableUsersDirectory();
      const body = req.body && typeof req.body === 'object' ? { ...req.body } : {};
      if (body.sharedWith !== undefined) {
        body.sharedWith = validateShareUsernames(body.sharedWith, actor.username, usersDir);
      }
      const created = await db.createQrCode(body, actor.username);
      const decorated = decorateQrForActor(created, actor, qrPerms, usersDir);
      logQrAudit(res, 'QR_CREATE', created?.id ?? created?.code ?? null, `สร้าง Dynamic QR Code: ${created?.title || created?.code || ''} (${created?.code || ''})`);
      res.status(201).json({ ok: true, success: true, data: decorated });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถสร้าง QR Code ได้' });
    }
  });

  rootRouter.put('/api/qr/codes/:id', requireApiAuth, requirePerm('page_qr_generator', 'ไม่มีสิทธิ์ใช้งานระบบ QR Generator'), async (req, res) => {
    try {
      const qrId = String(req.params.id || '');
      const existing = await db.getQrById(qrId);
      if (!existing) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการ QR Code ที่ต้องการแก้ไข' });
        return;
      }
      const actor = getActorIdentity(res);
      const qrPerms = buildQrPerms(actor.role);
      const usersDir = getShareableUsersDirectory();
      const access = resolveQrAccess(existing, actor, qrPerms, usersDir);
      if (!access.canEdit) {
        res.status(403).json({
          ok: false,
          success: false,
          error: access.canView
            ? 'คุณไม่มีสิทธิ์แก้ไข Dynamic QR Code'
            : 'คุณไม่มีสิทธิ์แก้ไข QR Code ของผู้อื่น (ต้องเป็นเจ้าของหรือได้รับสิทธิ์แชร์)',
        });
        return;
      }
      const body = req.body && typeof req.body === 'object' ? { ...req.body } : {};
      if (body.sharedWith !== undefined) {
        if (!access.isOwner) {
          res.status(403).json({ ok: false, success: false, error: 'เฉพาะเจ้าของรายการเท่านั้นที่สามารถจัดการสิทธิ์การแชร์ได้' });
          return;
        }
        body.sharedWith = validateShareUsernames(body.sharedWith, existing.createdBy || actor.username, usersDir);
      }
      const updated = await db.updateQrCode(qrId, body, { allowShareUpdate: access.isOwner });
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการ QR Code ที่ต้องการแก้ไข' });
        return;
      }
      const decorated = decorateQrForActor(updated, actor, qrPerms, usersDir);
      logQrAudit(res, 'QR_UPDATE', updated?.id ?? qrId, `แก้ไข Dynamic QR Code: ${updated?.title || updated?.code || qrId} (${updated?.code || qrId})`);
      res.json({ ok: true, success: true, data: decorated });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไข QR Code ได้' });
    }
  });

  rootRouter.put('/api/qr/codes/:id/share', requireApiAuth, requirePerm('page_qr_generator', 'ไม่มีสิทธิ์ใช้งานระบบ QR Generator'), async (req, res) => {
    try {
      const qrId = String(req.params.id || '');
      const existing = await db.getQrById(qrId);
      if (!existing) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการ QR Code ที่ต้องการแชร์' });
        return;
      }
      const actor = getActorIdentity(res);
      const qrPerms = buildQrPerms(actor.role);
      const usersDir = getShareableUsersDirectory();
      const access = resolveQrAccess(existing, actor, qrPerms, usersDir);
      if (!access.canShare) {
        res.status(403).json({ ok: false, success: false, error: 'เฉพาะเจ้าของรายการเท่านั้นที่สามารถแชร์สิทธิ์แก้ไขให้ผู้อื่นได้' });
        return;
      }
      const sharedList = validateShareUsernames(req.body?.sharedWith, existing.createdBy || actor.username, usersDir);
      const updated = await db.updateQrShares(qrId, sharedList);
      if (!updated) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการ QR Code ที่ต้องการแชร์' });
        return;
      }
      const decorated = decorateQrForActor(updated, actor, qrPerms, usersDir);
      logQrAudit(
        res,
        'QR_SHARE',
        updated?.id ?? qrId,
        sharedList.length > 0
          ? `แชร์สิทธิ์แก้ไข QR Code ${updated?.code || qrId} ให้: ${sharedList.join(', ')}`
          : `ยกเลิกการแชร์ QR Code ${updated?.code || qrId} ทั้งหมด`
      );
      res.json({ ok: true, success: true, data: decorated });
    } catch (err) {
      res.status(400).json({ ok: false, success: false, error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสิทธิ์การแชร์ได้' });
    }
  });

  rootRouter.delete('/api/qr/codes/:id', requireApiAuth, requirePerm('qr_delete', 'ไม่มีสิทธิ์ลบ Dynamic QR Code'), async (req, res) => {
    const qrId = String(req.params.id || '');
    const existing = await db.getQrById(qrId);
    if (!existing) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการ QR Code ที่ต้องการลบ' });
      return;
    }
    const actor = getActorIdentity(res);
    const qrPerms = buildQrPerms(actor.role);
    const usersDir = getShareableUsersDirectory();
    const access = resolveQrAccess(existing, actor, qrPerms, usersDir);
    if (!access.isOwner) {
      res.status(403).json({ ok: false, success: false, error: 'เฉพาะเจ้าของรายการเท่านั้นที่สามารถลบ Dynamic QR Code ได้' });
      return;
    }
    await db.deleteQrCode(qrId);
    logQrAudit(res, 'QR_DELETE', qrId, `ลบ Dynamic QR Code #${qrId}`);
    res.json({ ok: true, success: true });
  });

  rootRouter.delete('/api/qr/logs', requireApiAuth, requirePerm('qr_delete', 'ไม่มีสิทธิ์ล้างประวัติการสแกน'), async (req, res) => {
    const qrId = String(req.query?.qrId || '').trim();
    const actor = getActorIdentity(res);
    const usersDir = getShareableUsersDirectory();
    if (qrId) {
      const existing = await db.getQrById(qrId);
      if (!existing) {
        res.status(404).json({ ok: false, success: false, error: 'ไม่พบรายการ QR Code ที่ระบุ' });
        return;
      }
      if (!isQrOwner(existing, actor, usersDir)) {
        res.status(403).json({ ok: false, success: false, error: 'เฉพาะเจ้าของรายการเท่านั้นที่สามารถล้างประวัติการสแกนของ QR นี้ได้' });
        return;
      }
      await db.clearScanLogs(qrId);
      logQrAudit(res, 'QR_CLEAR_LOGS', qrId, `ล้างประวัติการสแกน QR Code #${qrId}`);
      res.json({ ok: true, success: true });
      return;
    }
    const rawSnap = await db.getWorkspaceSnapshot();
    const ownedIds = rawSnap.qrCodes
      .filter((q) => isQrOwner(q, actor, usersDir))
      .map((q) => q.id);
    await db.clearScanLogs('', ownedIds);
    logQrAudit(res, 'QR_CLEAR_LOGS', null, `ล้างประวัติการสแกน QR Code ของตนเอง (${ownedIds.length} รายการ)`);
    res.json({ ok: true, success: true });
  });

  // ── Management Workspace Pages (/qr & /m_qr) ──
  const renderQrWorkspace = (expectedDevice) => async (req, res) => {
    const startNs = process.hrtime.bigint();
    try {
      const actor = getActorIdentity(res);
      const qrPerms = buildQrPerms(actor.role);
      if (!qrPerms.view) {
        res.status(403).render('error', {
          message: 'คุณไม่มีสิทธิ์เข้าใช้งานระบบสร้างและตรวจสอบ QR Code',
          isMobile: expectedDevice === 'mobile',
        });
        return;
      }
      const pairedPath = expectedDevice === 'mobile' ? '/qr' : '/m_qr';
      if (auth.redirectIfWrongDevice(req, res, expectedDevice, pairedPath)) return;

      const rawTab = String(req.query?.tab || 'overview').toLowerCase();
      if (rawTab === 'settings' && !qrPerms.settings) {
        res.status(403).render('error', {
          message: 'คุณไม่มีสิทธิ์เข้าถึงการตั้งค่า Subdomain ของระบบ QR Code',
          isMobile: expectedDevice === 'mobile',
        });
        return;
      }

      const rawSnap = await db.getWorkspaceSnapshot();
      const { workspace, shareableUsers } = buildScopedWorkspaceForActor(rawSnap, actor, qrPerms);
      const safeSnap = {
        ...workspace,
        settings: sanitizeWorkspaceSettingsForPerms(workspace.settings, qrPerms.settings),
      };
      const coreData = ctx.store?.getData?.() || {};
      const rawGroups = Array.isArray(coreData.group_options) ? coreData.group_options : [];
      const issuerGroups = rawGroups
        .map((g) => String(g?.name || g?.group_name || '').trim())
        .filter(Boolean);
      const sysSettings = ctx.store?.getSystemSettings?.() || {};
      const footerLocals = resolveCoreFooterLocals(res);
      const agencyName = String(
        sysSettings.site_subtitle || sysSettings.org_name || footerLocals.siteBrand?.subtitle || ''
      ).trim();

      const allowedTabs = qrPerms.settings
        ? ['overview', 'dynamic', 'static', 'logs', 'settings']
        : ['overview', 'dynamic', 'static', 'logs'];
      const initialTab = allowedTabs.includes(rawTab) ? rawTab : 'overview';

      await ctx.renderModuleView(req, res, 'qr', {
        isMobile: expectedDevice === 'mobile',
        activeNav: 'module_qr',
        initialTab,
        baseUrl: getBaseUrl(req),
        agencyName,
        currentUsername: actor.username,
        shareableUsersJson: serializeInlineJson(shareableUsers),
        issuerGroupsJson: serializeInlineJson(issuerGroups),
        logoPresetsJson: serializeInlineJson(LOGO_PRESETS),
        categoryLabelsJson: serializeInlineJson(CATEGORY_LABELS),
        qrPerms,
        qrPermsJson: serializeInlineJson(qrPerms),
        workspaceJson: serializeInlineJson(safeSnap),
        ...footerLocals,
        generationTime: formatGenerationTime(startNs),
      });
    } catch (err) {
      renderQrError(res, 500, err instanceof Error ? err.message : 'ไม่สามารถเปิดหน้า QR Generator ได้');
    }
  };

  rootRouter.get('/qr', auth.requireAuth, renderQrWorkspace('desktop'));
  rootRouter.get('/m_qr', auth.requireAuth, renderQrWorkspace('mobile'));

  return {
    router,
    rootRouter,
    getCoreSummary: db.getCoreSummary,
    databaseHooks: {
      ensureSchema: () => db.ensureSchema({ bypassCircuitBreaker: true }),
      exportSnapshot: db.exportSnapshot,
      restoreDatabase: db.restoreDatabase,
      purgeDatabase: db.purgeDatabase,
    },
    healthCheck: () => ({ ok: true, detail: 'QR Generator v1.3.4 (Dynamic QR + Subdomain + Verify Page + Static QR) active (/qr)' }),
  };
}
