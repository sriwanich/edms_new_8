import fs from 'fs';
import path from 'path';
import { Router, Request, Response } from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { store, getPersistPath } from '../db/store.ts';
import {
  hasPermission,
  requireAuth,
  requirePermission,
  resolveUserAccountDetails,
} from '../middleware/auth.ts';
import {
  buildNotificationsFeed,
  getPushStats,
  getVapidPublicKey,
  sendWebPushToAll,
  sendWebPushToSubscription,
} from '../services/notificationService.ts';
import { getGoogleCalendarSyncStatus } from '../services/googleCalendarService.ts';
import {
  getGoogleDriveConfigStatus,
  testGoogleDriveApiConnection,
} from '../services/googleDriveService.ts';
import { getLineConfigStatus } from '../services/lineService.ts';
import { getSmtpConfigStatus } from '../services/emailService.ts';
import { getNormalizedClientIp } from '../services/fail2banService.ts';
import {
  clearSystemCaches,
  formatBytesLabel,
  getSystemCacheStats,
  getUploadsSummary,
} from '../utils/systemCache.ts';
import { executeServerReboot, getSystemResourceMetrics, warmNetworkTelemetry } from '../utils/systemMetrics.ts';
import { flushSessionsSync, flushSessionsToMysqlNow } from '../middleware/session.ts';
import { isAllowedSameOriginMutation } from '../services/socialOAuthService.ts';
import {
  formatDateTimeSQL,
  getBangkokNow,
} from '../utils/thai.ts';
import {
  ensureProfileAvatarDir,
  getUploadUrl,
  isAvatarFileStillReferenced,
  removeUnreferencedUploadFile,
  sanitizeUploadFilename,
  toRelativeUploadPath,
} from '../utils/uploads.ts';
import { CONVERTIBLE_IMAGE_EXTS, convertMulterFileToWebp } from '../utils/imageProcessor.ts';
import { findMatchedPersonForUser } from '../utils/personProfile.ts';
import { CacheConsentChoice, PushSubscriptionItem, UserNotificationPrefs } from '../types.ts';

const router = Router();

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ensureProfileAvatarDir());
  },
  filename: (_req, file, cb) => {
    cb(null, sanitizeUploadFilename(file.originalname || 'avatar.jpg', 'avatar_'));
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = new Set<string>([...CONVERTIBLE_IMAGE_EXTS]);
    if (allowedExts.has(ext) || String(file.mimetype || '').startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('อนุญาตเฉพาะไฟล์รูปภาพเท่านั้น'));
    }
  },
});

// Live server status API for Dashboard
router.get('/api/server-status', requirePermission('view_server_status'), async (req: Request, res: Response) => {
  try {
    const probeDrive = String(req.query.probe_drive || '') === '1';
    const driveProbe = probeDrive ? await testGoogleDriveApiConnection() : null;
    const clientIp = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();

    let sysMetrics = getSystemResourceMetrics(clientIp);
    if (!sysMetrics.network.serverIsp || sysMetrics.network.pingMs === null || (clientIp && !sysMetrics.network.clientIsp)) {
      await Promise.race([
        warmNetworkTelemetry(clientIp),
        new Promise<void>((resolve) => setTimeout(resolve, 900)),
      ]);
      sysMetrics = getSystemResourceMetrics(clientIp);
    }
    const healthScore = Math.max(
      40,
      Math.min(100, Math.round(100 - sysMetrics.cpuUsagePercent * 0.25 - sysMetrics.memPercent * 0.2))
    );
    const status = healthScore >= 75 ? 'healthy' : healthScore >= 50 ? 'warning' : 'critical';
    const healthLabel = healthScore >= 75 ? 'ระบบทำงานปกติ' : healthScore >= 50 ? 'โหลดปานกลาง' : 'โหลดสูง';

    let storeBytes = 0;
    try {
      const persistPath = getPersistPath();
      if (fs.existsSync(persistPath)) storeBytes = fs.statSync(persistPath).size;
    } catch {
      storeBytes = 0;
    }

    const uploadsSummary = getUploadsSummary();
    const totalAppDataBytes = storeBytes + uploadsSummary.bytes;
    const mysqlStatus = store.getMysqlStatus();
    const gcalStatus = getGoogleCalendarSyncStatus();
    const gdriveStatus = getGoogleDriveConfigStatus();
    const lineStatus = getLineConfigStatus();
    const pushStats = getPushStats();
    const smtpStatus = getSmtpConfigStatus();
    const githubSync = store.getGithubSyncConfig();
    const cacheStats = getSystemCacheStats(true);

    res.json({
      success: true,
      status,
      healthScore,
      healthLabel,
      nodeVersion: sysMetrics.nodeVersion,
      platform: sysMetrics.platform,
      uptime: sysMetrics.osUptimeFormatted,
      processUptime: sysMetrics.processUptimeFormatted,
      cpu: {
        cores: sysMetrics.cpuCount,
        model: sysMetrics.cpuModel,
        usagePercent: sysMetrics.cpuUsagePercent,
        processPercent: sysMetrics.processCpuPercent,
        percent: sysMetrics.cpuLoad1,
        percent5: sysMetrics.cpuLoad5,
        percent15: sysMetrics.cpuLoad15,
      },
      memory: {
        percent: sysMetrics.memPercent,
        used: sysMetrics.memUsedLabel,
        total: sysMetrics.memTotalLabel,
        free: sysMetrics.memFreeLabel,
        rss: sysMetrics.rssLabel,
        heapUsed: sysMetrics.heapUsedLabel,
        processPercent: sysMetrics.processMemPercent,
      },
      storage: {
        database: mysqlStatus.configured
          ? mysqlStatus.connected
            ? 'MySQL Connected'
            : 'MySQL Configured'
          : 'JSON Store Active',
        mysqlConfigured: mysqlStatus.configured,
        mysqlConnected: mysqlStatus.connected,
        mysqlDatabase: mysqlStatus.database || '-',
        mysqlHost: mysqlStatus.host || '-',
        mysqlCounts: mysqlStatus.counts,
        storeSize: formatBytesLabel(storeBytes),
        uploadsSize: uploadsSummary.sizeLabel,
        uploadsFiles: uploadsSummary.files,
        totalStorageSize: formatBytesLabel(totalAppDataBytes),
        diskUsed: sysMetrics.disk.usedLabel,
        diskTotal: sysMetrics.disk.totalLabel,
        diskFree: sysMetrics.disk.freeLabel,
        diskPercent: sysMetrics.disk.percent,
      },
      network: sysMetrics.network,
      integrations: {
        gcal: {
          configured: gcalStatus.configured,
          synced: gcalStatus.syncedEventsCount,
          total: gcalStatus.totalEvents,
          pending: gcalStatus.pendingEventsCount,
        },
        gdrive: {
          ...gdriveStatus,
          quotaUsedLabel: gdriveStatus.quotaUsed !== null ? formatBytesLabel(gdriveStatus.quotaUsed) : null,
          quotaLimitLabel: gdriveStatus.quotaLimit ? formatBytesLabel(gdriveStatus.quotaLimit) : null,
        },
        line: {
          configured: lineStatus.hasAccessToken && lineStatus.hasChannelSecret,
          hasTarget: Boolean(lineStatus.targetId),
          replyEnabled: lineStatus.replyEnabled,
        },
        webPush: {
          configured: Boolean(getVapidPublicKey()),
          subscribers: pushStats.active,
        },
        smtp: {
          configured: smtpStatus.configured,
          host: smtpStatus.host,
          port: smtpStatus.port,
          fromEmail: smtpStatus.fromEmail,
        },
        github: {
          configured: Boolean(githubSync && (githubSync.enabled || githubSync.repo || githubSync.encryptedToken)),
          repo: githubSync?.repo || '-',
          branch: githubSync?.branch || 'main',
          lastCommitSha: githubSync?.lastSyncedCommitSha
            ? githubSync.lastSyncedCommitSha.slice(0, 7)
            : githubSync?.lastRemoteCommitSha
              ? githubSync.lastRemoteCommitSha.slice(0, 7)
              : null,
          lastSyncedAt: githubSync?.lastSyncedAt || null,
        },
      },
      cacheStats,
      driveProbe,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถดึงสถานะระบบได้',
    });
  }
});

// Clear system caches
router.post('/api/cache-clear', requirePermission('clear_system_cache'), async (req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'admin';
    const result = await clearSystemCaches({ username: actor?.username || 'admin', name: actorName });
    res.json({
      success: true,
      ...result,
      message: `ล้างแคชระบบเรียบร้อยแล้ว (${result.clearedEntries} รายการ)`,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถล้างแคชระบบได้',
    });
  }
});

// Server reboot (AlmaLinux OS reboot + optional Node.js/Passenger app restart)
router.post('/api/system/reboot', requirePermission('manage_system_settings'), async (req: Request, res: Response) => {
  if (!isAllowedSameOriginMutation(req)) {
    res.status(403).json({ success: false, message: 'Forbidden origin' });
    return;
  }

  const mode = req.body?.mode === 'app' ? 'app' : 'os';
  const actor = res.locals.currentUser;
  const actorName = actor
    ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
    : 'admin';

  try {
    flushSessionsSync();
    store.flushPendingSave(false);
    await Promise.race([
      flushSessionsToMysqlNow(),
      new Promise<void>((resolve) => setTimeout(resolve, 900)),
    ]).catch(() => undefined);

    const result = await executeServerReboot(mode);
    if (result.ok) {
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        mode === 'app' ? 'SYSTEM_APP_RESTART' : 'SYSTEM_REBOOT',
        'system',
        null,
        `${result.message}${result.command ? ` (${result.command})` : ''}`
      );
      res.json({ success: true, ...result });
      if (mode === 'app' && !result.isPassenger) {
        const t = setTimeout(() => {
          process.exit(0);
        }, 450);
        t.unref();
      }
      return;
    }

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'SYSTEM_REBOOT_DENIED',
      'system',
      null,
      `สั่ง Reboot เซิร์ฟเวอร์ไม่สำเร็จ (ขาดสิทธิ์ sudo NOPASSWD สำหรับ ${result.currentUser})`
    );
    res.status(403).json({ success: false, ...result });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถสั่ง Reboot เซิร์ฟเวอร์ได้',
    });
  }
});

// Live notifications feed
router.get('/api/notifications', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  const user = res.locals.currentUser;
  const includePrivate = Boolean(
    user && (hasPermission(user.role, 'view_private_live_board') || hasPermission(user.role, 'view_dashboard'))
  );
  const userState = user ? store.getUserNotificationState(user.username) : null;
  const feed = buildNotificationsFeed(userState, { includePrivate });
  res.json(feed);
});

// Update user notification state
router.post('/api/notifications/state', requireAuth, async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  const user = res.locals.currentUser;
  if (!user) {
    res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบก่อน' });
    return;
  }

  const action = String(req.body?.action || '').trim();
  const ids: string[] = Array.isArray(req.body?.ids)
    ? req.body.ids.map((x: unknown) => String(x || '').trim()).filter(Boolean)
    : [];
  const state = store.getUserNotificationState(user.username);
  let readIds = [...(state.read_ids || [])];
  let dismissedIds = [...(state.dismissed_ids || [])];
  let prefs: UserNotificationPrefs | undefined = state.prefs;

  const appendUniqueIdsToTail = (existing: string[], added: string[]): string[] => {
    const cleanAdded = Array.from(new Set(added.map((x) => String(x || '').trim()).filter(Boolean)));
    if (cleanAdded.length === 0) return existing;
    const addSet = new Set(cleanAdded);
    return [...existing.filter((x) => !addSet.has(x)), ...cleanAdded];
  };

  if (action === 'mark_read' && ids.length > 0) {
    readIds = appendUniqueIdsToTail(readIds, ids);
  } else if (action === 'mark_all_read') {
    const feed = buildNotificationsFeed(state, { includePrivate: true });
    const allIds = feed.alerts.map((a) => a.id);
    readIds = appendUniqueIdsToTail(readIds, [...allIds, ...ids]);
  } else if (action === 'dismiss' && ids.length > 0) {
    dismissedIds = appendUniqueIdsToTail(dismissedIds, ids);
  } else if (action === 'dismiss_all') {
    const feed = buildNotificationsFeed(state, { includePrivate: true });
    const allIds = feed.alerts.map((a) => a.id);
    dismissedIds = appendUniqueIdsToTail(dismissedIds, [...allIds, ...ids]);
  } else if (action === 'restore_dismissed') {
    dismissedIds = ids.length > 0 ? dismissedIds.filter((id) => !ids.includes(id)) : [];
  } else if (action === 'save_prefs' && req.body?.prefs && typeof req.body.prefs === 'object') {
    const p = req.body.prefs as Record<string, unknown>;
    prefs = {
      before1h: p.before1h !== undefined ? Boolean(p.before1h) : state.prefs?.before1h ?? true,
      before15m: p.before15m !== undefined ? Boolean(p.before15m) : state.prefs?.before15m ?? true,
      ongoing: p.ongoing !== undefined ? Boolean(p.ongoing) : state.prefs?.ongoing ?? true,
      changes: p.changes !== undefined ? Boolean(p.changes) : state.prefs?.changes ?? true,
    };
  }

  const updated = store.saveUserNotificationState(user.username, {
    read_ids: readIds,
    dismissed_ids: dismissedIds,
    prefs,
  });
  await store.flushMysqlAuxWrites().catch(() => undefined);

  res.json({
    success: true,
    userState: {
      readIds: updated.read_ids,
      dismissedIds: updated.dismissed_ids,
      prefs: updated.prefs || null,
    },
  });
});

// Send test Web Push notification
router.post('/api/notifications/test', requirePermission('send_test_notification'), async (req: Request, res: Response) => {
  const endpoint = String(req.body?.endpoint || '').trim();
  const samplePayload = {
    title: 'ทดสอบการแจ้งเตือนระบบวาระงาน ปภ.ระยอง',
    body: 'ระบบ Web Push Notification พร้อมใช้งานแล้ว',
    url: '/',
    tag: 'dpmpry-test-push',
  };

  if (endpoint) {
    const sub = (store.getData().push_subscriptions || []).find((s) => s.endpoint === endpoint);
    if (sub) {
      const r = await sendWebPushToSubscription(sub, samplePayload);
      res.json({ success: r.ok, webPushSent: r.ok ? 1 : 0, error: r.error, samplePayload });
      return;
    }
  }

  const broadcast = await sendWebPushToAll(samplePayload);
  res.json({
    success: true,
    webPushSent: broadcast.sent,
    total: broadcast.total,
    failed: broadcast.failed,
    samplePayload,
  });
});

// VAPID public key
router.get('/api/push/vapid-public-key', (_req: Request, res: Response) => {
  res.json({ publicKey: getVapidPublicKey() });
});

// Push subscribe
router.post('/api/push-subscription', (req: Request, res: Response) => {
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const subObj =
    body.subscription && typeof body.subscription === 'object'
      ? (body.subscription as Record<string, unknown>)
      : body;
  const endpoint = String(subObj.endpoint || '').trim();
  const keys = subObj.keys && typeof subObj.keys === 'object' ? (subObj.keys as Record<string, unknown>) : {};
  const p256dh = String(keys.p256dh || subObj.p256dh || '').trim();
  const auth = String(keys.auth || subObj.auth || '').trim();

  if (!endpoint || !p256dh || !auth) {
    res.status(400).json({ success: false, message: 'ข้อมูล Push Subscription ไม่ครบถ้วน' });
    return;
  }

  const data = store.getData();
  if (!Array.isArray(data.push_subscriptions)) data.push_subscriptions = [];
  const existing = data.push_subscriptions.find((s) => s.endpoint === endpoint);
  const nowStr = formatDateTimeSQL(getBangkokNow());

  if (existing) {
    existing.p256dh = p256dh;
    existing.auth = auth;
    existing.is_active = 1;
  } else {
    const nextId = data.nextIds.push || Math.max(0, ...data.push_subscriptions.map((s) => s.id || 0)) + 1;
    data.nextIds.push = nextId + 1;
    const item: PushSubscriptionItem = {
      id: nextId,
      endpoint,
      p256dh,
      auth,
      is_active: 1,
      created_at: nowStr,
    };
    data.push_subscriptions.push(item);
  }
  store.save(false);
  res.json({ success: true, message: 'บันทึกการรับแจ้งเตือนเรียบร้อยแล้ว' });
});

// Push unsubscribe
router.post('/api/push-unsubscribe', async (req: Request, res: Response) => {
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const endpoint = String(body.endpoint || '').trim();
  if (endpoint) {
    await store.syncPushSubscriptionDeactivate(endpoint);
  }
  res.json({ success: true, message: 'ยกเลิกการรับแจ้งเตือนเรียบร้อยแล้ว' });
});

// QR Code generator
router.get('/api/qr', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  const format = String(req.query.format || 'png').trim().toLowerCase() === 'svg' ? 'svg' : 'png';
  const download = String(req.query.download || '') === '1';

  const fallbackTarget = `${req.protocol}://${req.get('host') || 'localhost:3000'}/`;
  const target = rawUrl || fallbackTarget;

  try {
    if (format === 'svg') {
      const svg = await QRCode.toString(target, { type: 'svg', margin: 2, width: 320 });
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      if (download) {
        res.setHeader('Content-Disposition', 'attachment; filename="dpmpry-qr.svg"');
      }
      res.send(svg);
      return;
    }

    const buf = await QRCode.toBuffer(target, { type: 'png', margin: 2, width: 320 });
    res.setHeader('Content-Type', 'image/png');
    if (download) {
      res.setHeader('Content-Disposition', 'attachment; filename="dpmpry-qr.png"');
    }
    res.send(buf);
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถสร้าง QR Code ได้',
    });
  }
});

// Cache consent tracking
router.post('/api/cache-consent', (req: Request, res: Response) => {
  const rawStatus = String(req.body?.status || '').trim().toLowerCase();
  const status: CacheConsentChoice =
    rawStatus === 'accepted' || rawStatus === 'declined' || rawStatus === 'revoked'
      ? rawStatus
      : 'accepted';
  const clientId = String(req.body?.client_id || '').trim() || `anon_${Date.now()}`;
  const user = res.locals.currentUser;
  const displayName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username : null;

  const stats = store.recordCacheConsent({
    client_id: clientId.slice(0, 120),
    status,
    user_id: user?.id ?? null,
    username: user?.username ?? null,
    display_name: displayName,
    ip: getNormalizedClientIp(req),
    user_agent: String(req.headers['user-agent'] || '').slice(0, 240),
  });

  res.json({ success: true, stats });
});

router.get('/api/cache-consent/stats', requirePermission('manage_system_settings'), (_req: Request, res: Response) => {
  res.json({
    success: true,
    stats: store.getCacheConsentStats(),
    records: store.getCacheConsentRecords(50),
  });
});

router.post('/api/cache-consent/reset-stats', requirePermission('manage_system_settings'), (req: Request, res: Response) => {
  const actor = res.locals.currentUser;
  const actorName = actor
    ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
    : 'admin';
  const stats = store.resetCacheConsentStats();
  store.logAudit(
    actor?.username || 'admin',
    actorName,
    'RESET_CACHE_CONSENT_STATS',
    'system',
    null,
    'รีเซ็ตสถิติความยินยอมการจัดเก็บแคชและคุกกี้'
  );
  res.json({ success: true, stats, message: 'รีเซ็ตสถิติความยินยอมเรียบร้อยแล้ว' });
});

// Immediate profile avatar upload
router.post('/api/upload-avatar', requirePermission('edit_own_profile'), (req: Request, res: Response) => {
  avatarUpload.single('profile_image')(req, res, async (err: unknown) => {
    if (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ',
      });
      return;
    }
    const actor = res.locals.currentUser;
    if (!actor) {
      res.status(401).json({ success: false, message: 'กรุณาเข้าสู่ระบบก่อน' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ success: false, message: 'กรุณาเลือกไฟล์รูปภาพ' });
      return;
    }

    try {
      await convertMulterFileToWebp(req.file, 'avatar');
      const data = store.getData();
      const user = (data.users || []).find((u) => u.id === actor.id) || actor;
      const oldUserImg = user.profile_image || user.avatar;
      const relPath = toRelativeUploadPath(req.file.path);
      const avatarUrl = getUploadUrl(relPath);

      user.profile_image = avatarUrl;
      user.avatar = avatarUrl;
      store.syncUserWrite(user, false);

      const matchedPerson = findMatchedPersonForUser(user, data.responsible_persons || []);
      if (matchedPerson) {
        matchedPerson.profile_image = avatarUrl;
        matchedPerson.avatar = avatarUrl;
        store.syncPersonProfileWrite(matchedPerson, false);
      }

      if (oldUserImg && oldUserImg !== avatarUrl) {
        removeUnreferencedUploadFile(
          oldUserImg,
          isAvatarFileStillReferenced(data.users || [], data.responsible_persons || [], oldUserImg)
        );
      }

      const details = resolveUserAccountDetails(user);
      store.logAudit(
        user.username,
        user.full_name || details.nickname || user.username,
        'UPDATE_AVATAR',
        'user',
        user.id,
        'อัปเดตรูปโปรไฟล์ผู้ใช้งาน'
      );

      res.json({ success: true, avatarUrl, message: 'บันทึกรูปโปรไฟล์เรียบร้อยแล้ว' });
    } catch (uploadErr) {
      res.status(500).json({
        success: false,
        message: uploadErr instanceof Error ? uploadErr.message : 'ไม่สามารถบันทึกรูปโปรไฟล์ได้',
      });
    }
  });
});

export default router;
