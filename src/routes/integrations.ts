import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { store } from '../db/store.ts';
import { hasPermission, requirePermission } from '../middleware/auth.ts';
import { setIframeCookie, clearIframeCookie } from '../middleware/session.ts';
import { enrichSyncActivityLogs } from '../utils/syncActivityMeta.ts';
import { subscribeSyncRealtime } from '../utils/syncRealtimeBus.ts';
import { appCache, CACHE_TAGS } from '../cache/index.ts';
import {
  getLineConfigStatus,
  fetchLineBotProfileAndQuota,
  LineBotProfileDiagnostics,
  getAppBaseUrl,
} from '../services/lineService.ts';
import { formatThaiDate, getBangkokNow, formatYMD } from '../utils/thai.ts';
import { getPushStats, sendWebPushToAll } from '../services/notificationService.ts';
import https from 'https';
import {
  getGoogleCalendarSyncStatus,
  syncAllEventsToGoogleCalendar,
  clearGoogleCalendarCaches,
  runGoogleOAuthAutoRenew,
} from '../services/googleCalendarService.ts';
import { clearGoogleDriveCaches } from '../services/googleDriveService.ts';
import { getDriveConfigSummary } from './maintenance.ts';
import { getGithubPublicStatus, syncGithubStateFromMysqlSafe } from '../smartUpdate/githubUpdater.ts';
import { getOrCreateUpdateCsrfToken } from '../smartUpdate/security.ts';
import { isModuleInstalled } from '../services/edmsModuleManager.ts';

const router = Router();
const MYSQL_MIGRATION_PATH = path.join(process.cwd(), 'data', 'mysql_migration.sql');

const GOOGLE_OAUTH_STATE_COOKIE = 'g_oauth_state_nonce';
const GOOGLE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const GOOGLE_OAUTH_MAX_PENDING_STATES = 100;
const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/drive.file',
].join(' ');

interface PendingGoogleOAuthState {
  nonceHash: Buffer;
  userId: number;
  username: string;
  actorName: string;
  redirectUri: string;
  codeVerifier: string;
  createdAt: number;
}

const pendingGoogleOAuthStates = new Map<string, PendingGoogleOAuthState>();

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function pruneExpiredGoogleOAuthStates(now = Date.now()): void {
  for (const [key, entry] of pendingGoogleOAuthStates.entries()) {
    if (!entry || now - entry.createdAt > GOOGLE_OAUTH_STATE_TTL_MS) {
      pendingGoogleOAuthStates.delete(key);
    }
  }
  while (pendingGoogleOAuthStates.size >= GOOGLE_OAUTH_MAX_PENDING_STATES) {
    const oldestKey = pendingGoogleOAuthStates.keys().next().value;
    if (!oldestKey) break;
    pendingGoogleOAuthStates.delete(oldestKey);
  }
}

function createGoogleOAuthAuthorization(
  req: Request,
  res: Response,
  clientId: string
): { authUrl: string; redirectUri: string } {
  pruneExpiredGoogleOAuthStates();

  const state = crypto.randomBytes(32).toString('base64url');
  const nonce = crypto.randomBytes(24).toString('base64url');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');

  const baseUrl = getAppBaseUrl(req);
  const redirectUri = `${baseUrl}/auth/google/callback`;
  const actor = res.locals.currentUser;
  const stateKey = crypto.createHash('sha256').update(state, 'utf8').digest('hex');

  pendingGoogleOAuthStates.set(stateKey, {
    nonceHash: sha256Buffer(nonce),
    userId: Number(req.session?.user_id || actor?.id || 0),
    username: String(actor?.username || req.session?.username || 'admin'),
    actorName: actor
      ? `${actor.first_name} ${actor.last_name}`.trim()
      : String(req.session?.username || 'admin'),
    redirectUri,
    codeVerifier,
    createdAt: Date.now(),
  });

  setIframeCookie(
    req,
    res,
    GOOGLE_OAUTH_STATE_COOKIE,
    nonce,
    Math.floor(GOOGLE_OAUTH_STATE_TTL_MS / 1000),
    true
  );

  const authUrl =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: GOOGLE_OAUTH_SCOPES,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    }).toString();

  return { authUrl, redirectUri };
}

async function getCachedLineBotDiagnostics(forceRefresh = false): Promise<LineBotProfileDiagnostics> {
  const token = String(store.getEffectiveEnvConfig().lineChannelAccessToken || '').trim();
  if (!token) {
    return {
      configured: false,
      ok: false,
      message: 'ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ในหน้าตั้งค่าระบบ (MySQL) หรือ Environment',
    };
  }
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex').slice(0, 12);
  const cacheKey = `line:bot_diagnostics:${tokenHash}`;
  if (!forceRefresh) {
    const cached = await appCache.get<LineBotProfileDiagnostics>(cacheKey);
    if (cached && cached.ok) return cached;
  }

  try {
    const diagnostics = forceRefresh
      ? await fetchLineBotProfileAndQuota()
      : await Promise.race<LineBotProfileDiagnostics>([
          fetchLineBotProfileAndQuota(),
          new Promise<LineBotProfileDiagnostics>((resolve) =>
            setTimeout(
              () =>
                resolve({
                  configured: true,
                  ok: false,
                  message: 'กำลังตรวจสอบข้อมูลบัญชี LINE Official Account (Timeout)',
                }),
              2500
            )
          ),
        ]);
    if (diagnostics.ok) {
      appCache.setSync(cacheKey, diagnostics, 30_000, [CACHE_TAGS.SETTINGS, CACHE_TAGS.SYSTEM_STATUS]);
    }
    return diagnostics;
  } catch (err) {
    return {
      configured: true,
      ok: false,
      message: `ไม่สามารถเชื่อมต่อ LINE API ได้: ${err instanceof Error ? err.message : 'Network error'}`,
    };
  }
}

// Admin Integration Center (Core: Google OAuth, Drive, MySQL, GitHub, Sync Feed + Handoff to Schedule Settings)
router.get(['/integrations', '/line_settings', '/google_calendar'], requirePermission('manage_integrations'), async (req: Request, res: Response) => {
  const scheduleInstalled = isModuleInstalled('schedule');
  if (scheduleInstalled && req.path === '/line_settings') {
    res.redirect('/schedule-settings?tab=line');
    return;
  }
  if (scheduleInstalled && req.path === '/google_calendar') {
    res.redirect('/schedule-settings?tab=calendar');
    return;
  }

  const startMs = Date.now();
  const [, lineBotDiagnostics] = await Promise.all([
    syncGithubStateFromMysqlSafe(1200),
    getCachedLineBotDiagnostics(false),
  ]);
  const data = store.getData();
  const today = formatYMD(getBangkokNow());
  const baseUrl = getAppBaseUrl(req);
  const lineStatus = getLineConfigStatus();
  const mysqlStatus = store.getMysqlStatus();
  const gcalSyncStatus = getGoogleCalendarSyncStatus();
  const actorRole = res.locals.currentUser?.role;
  const canManageSmartUpdates =
    actorRole === 'admin' && hasPermission(actorRole, 'manage_system_settings');
  const smartCsrfToken = canManageSmartUpdates ? getOrCreateUpdateCsrfToken(req) : '';
  const githubStatus = getGithubPublicStatus();

  const getEnrichedSyncLogs = (limitCount: number) => {
    const rawLogs = store.getSyncActivityLogs(limitCount);
    return enrichSyncActivityLogs(rawLogs, {
      events: data.events || [],
      categories: data.event_categories || [],
      calendarId: gcalSyncStatus.calendarId,
      mysqlHost: mysqlStatus.host,
      mysqlDatabase: mysqlStatus.database,
    });
  };

  const rawTabQuery = String(req.query.tab || '').trim().toLowerCase();
  const initialWorkspaceTab =
    req.path === '/line_settings'
      ? 'line'
      : req.path === '/google_calendar'
        ? 'calendar'
        : ['calendar', 'line', 'drive', 'mysql', 'github', 'sync'].includes(rawTabQuery)
          ? rawTabQuery
          : String(req.query.drive_tab || '').trim() === 'config'
            ? 'drive'
            : 'calendar';

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.render('integrations', {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    initialWorkspaceTab,
    requestPath: req.path,
    scheduleInstalled,
    settings: data.integration_settings,
    lineStatus,
    lineBotDiagnostics,
    mysqlStatus,
    gcalSyncStatus,
    pushStats: getPushStats(),
    syncActivityLogs: getEnrichedSyncLogs(80),
    syncActivitySummary: store.getSyncActivitySummary(),
    canEditEvent: hasPermission(actorRole, 'edit_event'),
    canBackupSystem: hasPermission(actorRole, 'backup_system'),
    canManageSmartUpdates,
    smartCsrfToken,
    githubStatus,
    flashSuccess: req.query.google_success
      ? 'ต่ออายุ Google OAuth Refresh Token สำเร็จเรียบร้อยแล้ว! ระบบพร้อมซิงค์ข้อมูล Google Calendar และ Drive ทันที'
      : undefined,
    flashError: req.query.google_error ? String(req.query.google_error) : undefined,
    driveConfigSummary: getDriveConfigSummary(),
    googleRedirectUri: `${baseUrl}/auth/google/callback`,
    webhookUrl: `${baseUrl}/api/line/webhook`,
    icsFeedUrl: `${baseUrl}/api/calendar-feed.ics`,
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

// Live Google Calendar <-> MySQL sync activity feed (Add / Edit / Delete / Pull Sync)
router.get('/api/integrations/sync-activity', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  const channelFilter = String(req.query.channel || '').trim();
  const opFilter = String(req.query.operation || '').trim();
  const limitRaw = Number(req.query.limit || 60);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 150) : 60;

  let logs = store.getSyncActivityLogs(150);
  if (channelFilter === 'google_calendar' || channelFilter === 'mysql') {
    logs = logs.filter((item) => item.channel === channelFilter);
  }
  if (opFilter === 'create' || opFilter === 'update' || opFilter === 'delete' || opFilter === 'sync') {
    logs = logs.filter((item) => item.operation === opFilter);
  }

  const data = store.getData();
  const mysqlStatus = store.getMysqlStatus();
  const gcalSyncStatus = getGoogleCalendarSyncStatus();
  const enriched = enrichSyncActivityLogs(logs.slice(0, limit), {
    events: data.events || [],
    categories: data.event_categories || [],
    calendarId: gcalSyncStatus.calendarId,
    mysqlHost: mysqlStatus.host,
    mysqlDatabase: mysqlStatus.database,
  });

  res.json({
    success: true,
    logs: enriched,
    summary: store.getSyncActivitySummary(),
    mysqlStatus,
    gcalSyncStatus,
  });
});

// Real-time Server-Sent Events stream for instant Google Calendar <-> MySQL updates (zero refresh)
router.get('/api/integrations/sync-activity/stream', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const buildPayloadSnapshot = () => {
    const data = store.getData();
    const mysqlStatus = store.getMysqlStatus();
    const gcalSyncStatus = getGoogleCalendarSyncStatus();
    const logs = enrichSyncActivityLogs(store.getSyncActivityLogs(80), {
      events: data.events || [],
      categories: data.event_categories || [],
      calendarId: gcalSyncStatus.calendarId,
      mysqlHost: mysqlStatus.host,
      mysqlDatabase: mysqlStatus.database,
    });
    return {
      logs,
      summary: store.getSyncActivitySummary(),
      mysqlStatus,
      gcalSyncStatus,
    };
  };

  const writeSse = (eventName: string, payload: unknown) => {
    if (res.writableEnded) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  writeSse('sync:init', buildPayloadSnapshot());

  const unsubscribe = subscribeSyncRealtime((evt) => {
    if (res.writableEnded) return;
    const mysqlStatus = store.getMysqlStatus();
    const gcalSyncStatus = getGoogleCalendarSyncStatus();
    const summary = store.getSyncActivitySummary();

    if (evt.type === 'activity') {
      const data = store.getData();
      const [enrichedLog] = enrichSyncActivityLogs([evt.log], {
        events: data.events || [],
        categories: data.event_categories || [],
        calendarId: gcalSyncStatus.calendarId,
        mysqlHost: mysqlStatus.host,
        mysqlDatabase: mysqlStatus.database,
      });
      writeSse('sync:activity', {
        log: enrichedLog || evt.log,
        summary,
        mysqlStatus,
        gcalSyncStatus,
      });
      return;
    }

    if (evt.type === 'cleared') {
      writeSse('sync:cleared', {
        cleared: evt.cleared,
        summary,
        mysqlStatus,
        gcalSyncStatus,
      });
      return;
    }

    writeSse('sync:status', {
      reason: evt.reason,
      summary,
      mysqlStatus,
      gcalSyncStatus,
    });
  });

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 25000);
  keepAlive.unref();

  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
});

router.delete('/api/integrations/sync-activity', requirePermission('manage_integrations'), async (_req: Request, res: Response) => {
  const cleared = store.clearSyncActivityLogs();
  const actor = res.locals.currentUser;
  store.logAudit(
    actor?.username || 'admin',
    actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin',
    'CLEAR_SYNC_ACTIVITY_LOGS',
    'system',
    null,
    `ล้างประวัติการซิงค์ Google Calendar และ MySQL (${cleared} รายการ)`
  );
  await store.flushMysqlAuxWrites();
  res.json({
    success: true,
    cleared,
    summary: store.getSyncActivitySummary(),
    message: 'ล้างประวัติการซิงค์ข้อมูลเรียบร้อยแล้ว',
  });
});

// Get Google OAuth Redirect URI and status
router.get('/api/google/oauth/info', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  const eff = store.getEffectiveEnvConfig();
  const baseUrl = getAppBaseUrl(req);
  const redirectUri = `${baseUrl}/auth/google/callback`;
  const gcalStatus = getGoogleCalendarSyncStatus();
  res.json({
    hasClientId: Boolean(eff.googleClientId),
    hasClientSecret: Boolean(eff.googleClientSecret),
    hasRefreshToken: Boolean(eff.googleRefreshToken),
    redirectUri,
    gcalStatus,
  });
});

// Start Google OAuth flow (JSON response with authUrl)
router.get('/api/google/oauth/start', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const eff = store.getEffectiveEnvConfig();
  if (!eff.googleClientId) {
    return res.status(400).json({
      success: false,
      message: 'ยังไม่ได้ระบุ Google Client ID ในหน้าตั้งค่าระบบ (MySQL)',
    });
  }

  const { authUrl, redirectUri } = createGoogleOAuthAuthorization(req, res, eff.googleClientId);
  res.json({
    success: true,
    authUrl,
    redirectUri,
  });
});

// Direct link to Google OAuth consent screen
router.get('/auth/google', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const eff = store.getEffectiveEnvConfig();
  if (!eff.googleClientId) {
    return res.redirect('/integrations?google_error=' + encodeURIComponent('ยังไม่ได้ระบุ Google Client ID'));
  }

  const { authUrl } = createGoogleOAuthAuthorization(req, res, eff.googleClientId);
  res.redirect(authUrl);
});

// Google OAuth 2.0 authorization code callback
router.get('/auth/google/callback', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');

  const state = String(req.query.state || '').trim();
  const code = String(req.query.code || '').trim();
  const error = String(req.query.error || '').trim();
  const nonceCookie =
    typeof req.cookies?.[GOOGLE_OAUTH_STATE_COOKIE] === 'string'
      ? req.cookies[GOOGLE_OAUTH_STATE_COOKIE].trim()
      : '';

  clearIframeCookie(req, res, GOOGLE_OAUTH_STATE_COOKIE, true);
  pruneExpiredGoogleOAuthStates();

  const stateKey = state ? crypto.createHash('sha256').update(state, 'utf8').digest('hex') : '';
  const pending = stateKey ? pendingGoogleOAuthStates.get(stateKey) : undefined;
  if (stateKey) {
    pendingGoogleOAuthStates.delete(stateKey);
  }

  const rejectOAuthState = (reason: string, userHint?: string) => {
    const actor = res.locals.currentUser;
    store.logAudit(
      actor?.username || userHint || 'anonymous',
      actor ? `${actor.first_name} ${actor.last_name}`.trim() : userHint || 'OAuth Callback',
      'GOOGLE_OAUTH_STATE_REJECTED',
      'system',
      null,
      `ปฏิเสธ Google OAuth Callback เนื่องจาก ${reason}`
    );
    return res.redirect(
      '/integrations?google_error=' +
        encodeURIComponent('การยืนยันความปลอดภัย OAuth (state) ไม่ถูกต้องหรือหมดอายุ กรุณากด "ต่ออายุ Token (1-Click)" ใหม่อีกครั้ง')
    );
  };

  if (!state || !pending) {
    return rejectOAuthState('ไม่พบหรือไม่ตรงกับ state ที่ระบบสร้างขึ้น');
  }
  if (Date.now() - pending.createdAt > GOOGLE_OAUTH_STATE_TTL_MS) {
    return rejectOAuthState('state หมดอายุเกินกำหนด', pending.username);
  }
  if (!nonceCookie) {
    return rejectOAuthState('ไม่พบ cookie ยืนยันเบราว์เซอร์ผู้เริ่มคำขอ', pending.username);
  }
  const cookieNonceHash = sha256Buffer(nonceCookie);
  if (
    cookieNonceHash.length !== pending.nonceHash.length ||
    !crypto.timingSafeEqual(cookieNonceHash, pending.nonceHash)
  ) {
    return rejectOAuthState('cookie ยืนยันเบราว์เซอร์ไม่ตรงกับ state', pending.username);
  }
  const currentSessionUserId = Number(req.session?.user_id || 0);
  if (pending.userId > 0 && currentSessionUserId > 0 && currentSessionUserId !== pending.userId) {
    return rejectOAuthState('บัญชีผู้ใช้ในเซสชันไม่ตรงกับผู้เริ่มคำขอ OAuth', pending.username);
  }

  if (error) {
    return res.redirect('/integrations?google_error=' + encodeURIComponent(`Google OAuth ไม่อนุญาต: ${error}`));
  }
  if (!code) {
    return res.redirect('/integrations?google_error=' + encodeURIComponent('ไม่พบ authorization code จาก Google'));
  }

  const eff = store.getEffectiveEnvConfig();
  if (!eff.googleClientId || !eff.googleClientSecret) {
    return res.redirect('/integrations?google_error=' + encodeURIComponent('ยังไม่ได้ระบุ Client ID หรือ Client Secret ในระบบ'));
  }

  const redirectUri = pending.redirectUri || `${getAppBaseUrl(req)}/auth/google/callback`;

  try {
    const postData = new URLSearchParams({
      code,
      client_id: eff.googleClientId,
      client_secret: eff.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: pending.codeVerifier,
    }).toString();

    const tokenRes = await new Promise<{ ok: boolean; status: number; data: any; raw: string }>((resolve) => {
      const gReq = https.request(
        {
          hostname: 'oauth2.googleapis.com',
          path: '/token',
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(postData),
          },
        },
        (gRes) => {
          const chunks: Buffer[] = [];
          gRes.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          gRes.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf8');
            try {
              resolve({ ok: gRes.statusCode === 200, status: gRes.statusCode || 200, data: JSON.parse(body), raw: body });
            } catch {
              resolve({ ok: false, status: gRes.statusCode || 500, data: null, raw: body });
            }
          });
        }
      );
      gReq.on('error', (err) => resolve({ ok: false, status: 500, data: null, raw: err.message }));
      gReq.setTimeout(15000, () => gReq.destroy(new Error('OAuth callback timeout')));
      gReq.write(postData);
      gReq.end();
    });

    if (!tokenRes.ok || !tokenRes.data?.refresh_token) {
      const errMsg =
        tokenRes.data?.error_description ||
        tokenRes.data?.error ||
        'Google ไม่ได้ส่ง Refresh Token กลับมา (หากเคยอนุญาตไว้แล้ว กรุณาลบสิทธิ์แอปใน myaccount.google.com/permissions แล้วลองใหม่)';
      return res.redirect('/integrations?google_error=' + encodeURIComponent(`ขอ Refresh Token ไม่สำเร็จ: ${errMsg}`));
    }

    const newRefreshToken = String(tokenRes.data.refresh_token).trim();
    const nowIso = new Date().toISOString();
    await store.saveSystemSettingsImmediate({
      google_refresh_token: newRefreshToken,
      google_drive_refresh_token: newRefreshToken,
      google_token_issued_at: nowIso,
      google_token_last_refreshed_at: nowIso,
      google_token_renew_count: 1,
    });

    clearGoogleCalendarCaches();
    clearGoogleDriveCaches();
    await runGoogleOAuthAutoRenew({ force: true, trigger: 'manual' }).catch(() => {
      // Non-fatal: token was already saved
    });

    const actor = res.locals.currentUser;
    store.logAudit(
      actor?.username || pending.username || 'system',
      actor ? `${actor.first_name} ${actor.last_name}`.trim() : pending.actorName || 'Google OAuth',
      'GOOGLE_OAUTH_RENEW',
      'system',
      null,
      'ต่ออายุ Google OAuth Refresh Token สำเร็จผ่าน 1-Click Authorization Flow (ยืนยัน state & PKCE)'
    );

    res.redirect('/integrations?google_success=1');
  } catch (err: any) {
    res.redirect('/integrations?google_error=' + encodeURIComponent(`เกิดข้อผิดพลาดในการแลกเปลี่ยน Token: ${err?.message || err}`));
  }
});

// Live Google OAuth token lifecycle status (for countdown & auto-renew UI)
router.get('/api/google/oauth/status', requirePermission('manage_integrations'), (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const gcalStatus = getGoogleCalendarSyncStatus();
  res.json({
    success: true,
    gcalStatus,
    tokenLifecycle: gcalStatus.tokenLifecycle,
  });
});

// Manually trigger Access Token renewal immediately (resets ~60-minute access token timer)
router.post('/api/google/oauth/renew-access', requirePermission('manage_integrations'), async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const renewRes = await runGoogleOAuthAutoRenew({ force: true, trigger: 'manual' });
  const gcalStatus = getGoogleCalendarSyncStatus();
  const actor = res.locals.currentUser;
  if (renewRes.ok) {
    store.logAudit(
      actor?.username || 'admin',
      actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin',
      'GOOGLE_ACCESS_TOKEN_RENEW',
      'system',
      null,
      renewRes.message
    );
    await store.flushMysqlAuxWrites();
  }
  res.json({
    success: renewRes.ok,
    message: renewRes.message,
    rotatedRefreshToken: Boolean(renewRes.rotatedRefreshToken),
    gcalStatus,
    tokenLifecycle: gcalStatus.tokenLifecycle,
  });
});

// Update Google OAuth auto-renewal & app mode (testing_7d vs production)
router.post('/api/google/oauth/settings', requirePermission('manage_integrations'), async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const body = (req.body || {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};

  if (typeof body.autoRenewEnabled === 'boolean') {
    patch.google_auto_renew_enabled = body.autoRenewEnabled;
  }
  if (body.appMode === 'testing_7d' || body.appMode === 'production') {
    patch.google_oauth_app_mode = body.appMode;
  }
  if (body.resetCountdownNow === true) {
    patch.google_token_issued_at = new Date().toISOString();
  }

  if (Object.keys(patch).length > 0) {
    await store.saveSystemSettingsImmediate(patch as any);
    if (patch.google_auto_renew_enabled === true) {
      void runGoogleOAuthAutoRenew({ trigger: 'manual' }).catch(() => {});
    }
    const actor = res.locals.currentUser;
    store.logAudit(
      actor?.username || 'admin',
      actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin',
      'UPDATE_GOOGLE_OAUTH_LIFECYCLE',
      'system',
      null,
      `อัปเดตตั้งค่าต่ออายุ Token อัตโนมัติ (${JSON.stringify(patch)})`
    );
    await store.flushMysqlAuxWrites();
  }

  const gcalStatus = getGoogleCalendarSyncStatus();
  res.json({
    success: true,
    message: 'บันทึกการตั้งค่าต่ออายุ Token อัตโนมัติเรียบร้อยแล้ว',
    gcalStatus,
    tokenLifecycle: gcalStatus.tokenLifecycle,
  });
});

// Serve idempotent MySQL/MariaDB migration SQL script for DBA execution
router.get('/api/mysql/migration-sql', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  if (!fs.existsSync(MYSQL_MIGRATION_PATH)) {
    return res.status(404).json({ success: false, message: 'ไม่พบไฟล์สคริปต์ปรับปรุงฐานข้อมูล MySQL' });
  }
  const sql = fs.readFileSync(MYSQL_MIGRATION_PATH, 'utf-8');
  if (req.query.download === '1') {
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mysql_migration.sql"');
    return res.send(sql);
  }
  return res.json({
    success: true,
    filename: 'mysql_migration.sql',
    sql,
    status: store.getMysqlStatus(),
  });
});

// Upgrade MySQL schema safely (idempotent ADD COLUMN IF NOT EXISTS / CREATE TABLE IF NOT EXISTS)
router.post('/api/mysql/upgrade-schema', requirePermission('manage_integrations'), async (_req: Request, res: Response) => {
  const result = await store.upgradeMysql();
  const actor = res.locals.currentUser;
  store.logAudit(
    actor?.username || 'admin',
    actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin',
    'MYSQL_SCHEMA_UPGRADE',
    'database',
    null,
    `ปรับปรุงโครงสร้างฐานข้อมูล MySQL - ${result.message}`
  );
  res.json({
    success: result.ok,
    message: result.message,
    applied: result.applied,
    status: result.status,
  });
});

// Trigger live pull from external MySQL (Read-Write mode) and push unsynced events to Google Calendar
router.post('/api/mysql/sync', requirePermission('manage_integrations'), async (_req: Request, res: Response) => {
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
  const result = await store.syncFromMysql({ recordActivity: true, actorName });
  if (result.ok) {
    void syncAllEventsToGoogleCalendar({ trigger: 'mysql_sync', actorName });
  }
  store.logAudit(
    actor?.username || 'admin',
    actorName,
    'MYSQL_SYNC_PULL',
    'database',
    null,
    `ซิงค์ข้อมูลจากฐานข้อมูล MySQL (อ่าน-เขียน) - ${result.ok ? 'สำเร็จ' : result.message}`
  );
  res.json({
    success: result.ok,
    message: result.message,
    status: result.status,
    gcalSyncStatus: getGoogleCalendarSyncStatus(),
    syncSummary: store.getSyncActivitySummary(),
  });
});

// Legacy POST /integrations/settings — Schedule Calendar & LINE settings now live in modules/schedule (/schedule-settings)
router.post('/integrations/settings', requirePermission('manage_integrations'), (req: Request, res: Response) => {
  const formSection = String(req.body?.form_section || '').trim().toLowerCase();
  const targetTab = formSection === 'line' ? 'line' : 'calendar';
  const targetUrl = isModuleInstalled('schedule') ? `/schedule-settings?tab=${targetTab}` : `/integrations?tab=${targetTab}`;
  const msg = 'การตั้งค่า Google Calendar และ LINE ถูกย้ายไปที่เมนู "ตั้งค่าระบบปฏิทินและนัดหมายงาน" (/schedule-settings) แล้ว';
  const wantsJson =
    req.xhr ||
    String(req.headers.accept || '').includes('application/json') ||
    String(req.headers['x-requested-with'] || '').toLowerCase() === 'xmlhttprequest';
  if (wantsJson) {
    res.status(410).json({ success: false, moved: true, redirect: targetUrl, message: msg });
    return;
  }
  req.session.success = msg;
  res.redirect(targetUrl);
});

// Admin broadcast Web Push test notification
router.post('/api/push/test-broadcast', requirePermission('send_test_notification'), async (_req: Request, res: Response) => {
  const result = await sendWebPushToAll({
    title: '🔔 ทดสอบแจ้งเตือนระบบ (สนง.ปภ.จ.ระยอง)',
    body: 'ผู้ดูแลระบบได้ทดสอบการส่งข้อความแจ้งเตือนผ่านเบราว์เซอร์ (Web Push) สำเร็จ',
    tag: 'dpmpry-admin-push-test',
    url: '/',
    requireInteraction: false,
  });
  const actor = res.locals.currentUser;
  store.logAudit(
    actor?.username || 'admin',
    actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin',
    'WEB_PUSH_TEST',
    'system',
    null,
    `ทดสอบส่ง Web Push (${result.sent}/${result.total} อุปกรณ์)`
  );
  res.json({
    success: true,
    ...result,
    stats: getPushStats(),
    message:
      result.total === 0
        ? 'ยังไม่มีอุปกรณ์ที่สมัครรับแจ้งเตือนผ่านเบราว์เซอร์ในขณะนี้'
        : `ส่งแจ้งเตือนทดสอบสำเร็จ ${result.sent} จาก ${result.total} อุปกรณ์${result.deactivated ? ` (ล้างอุปกรณ์หมดอายุ ${result.deactivated} รายการ)` : ''}`,
  });
});

export default router;
