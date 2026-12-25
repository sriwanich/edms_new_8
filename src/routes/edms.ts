import { Router, Request, Response } from 'express';
import { store } from '../db/store.ts';
import {
  hasPermission,
  redirectIfWrongDevice,
  requireAuth,
} from '../middleware/auth.ts';
import { getActiveLoggedInUsersCount } from '../middleware/session.ts';
import { getCoreMysqlStatus } from '../db/subsystemDb.ts';
import {
  getActiveZipModuleSlot,
  isModuleInstalled,
  listAllModules,
  listInstalledModules,
} from '../services/edmsModuleManager.ts';
import { formatThaiShortDate, formatTimeHM, formatYMD, getBangkokNow } from '../utils/thai.ts';
import { getElectronicSignatureSummary } from '../services/electronicSignatureService.ts';

export interface EdmsRouterOptions {
  appRoot: string;
  isProd: boolean;
  useViteDev: boolean;
}

export async function createEdmsRouter(_opts?: EdmsRouterOptions): Promise<Router> {
  const router = Router();

  const renderEdmsCorePortal = (expectedDevice: 'desktop' | 'mobile') => async (req: Request, res: Response): Promise<void> => {
    const startMs = Date.now();
    const pairedPath = expectedDevice === 'desktop' ? '/m_core' : '/core';
    if (redirectIfWrongDevice(req, res, expectedDevice, pairedPath)) return;

    await store.ensureSynced().catch(() => undefined);
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const currentUser = res.locals.currentUser || null;
    const canViewPrivate = Boolean(
      currentUser && hasPermission(currentUser.role, 'view_private_live_board')
    );

    const activeEvents = (data.events || []).filter((ev: any) => {
      if (ev.is_deleted) return false;
      if (!canViewPrivate && Number(ev.is_private) === 1) return false;
      return true;
    });
    const todayEventsCount = activeEvents.filter(
      (ev: any) => ev.date === today && ev.status !== 'ยกเลิก' && ev.status !== 'เลื่อน'
    ).length;
    const upcomingEventsCount = activeEvents.filter(
      (ev: any) => (ev.date || '') >= today && ev.status !== 'ยกเลิก' && ev.status !== 'เลื่อน'
    ).length;

    const categoryNameMap = new Map<string, string>();
    for (const cat of data.event_categories || []) {
      if (cat?.id != null) categoryNameMap.set(String(cat.id), String(cat.name || 'ภารกิจ'));
    }

    const upcomingEventsPreview = activeEvents
      .filter((ev: any) => (ev.date || '') >= today && ev.status !== 'ยกเลิก' && ev.status !== 'เลื่อน')
      .sort((a: any, b: any) => {
        const dCmp = String(a.date || '').localeCompare(String(b.date || ''));
        if (dCmp !== 0) return dCmp;
        return String(a.time_from || '').localeCompare(String(b.time_from || ''));
      })
      .slice(0, 8)
      .map((ev: any) => {
        const fromStr = formatTimeHM(ev.time_from);
        const toStr = ev.time_to ? formatTimeHM(ev.time_to) : '';
        const timeStr = toStr && toStr !== '--:--' ? `${fromStr}–${toStr}` : `${fromStr}`;
        return {
          id: ev.id,
          date: String(ev.date || ''),
          dateThai: formatThaiShortDate(ev.date),
          timeStr,
          title: String(ev.title || 'ไม่ระบุวาระงาน'),
          location: String(ev.location || '—'),
          chairman: String(ev.chairman || '—'),
          categoryName: categoryNameMap.get(String(ev.category_id ?? '')) || String(ev.category_name || 'วาระงาน'),
          status: String(ev.status || 'กำลังจะมาถึง'),
          isToday: ev.date === today,
        };
      });

    const sarabanInstalled = isModuleInstalled('saraban');
    const scheduleInstalled = isModuleInstalled('schedule');
    const surveysInstalled = isModuleInstalled('surveys');
    const installedModulesList = listInstalledModules();
    const allModulesList = listAllModules();
    const coreDbStatus = getCoreMysqlStatus();

    const canAccessSaraban = Boolean(currentUser && hasPermission(currentUser.role, 'page_saraban'));
    const canViewSecretSaraban = Boolean(currentUser && hasPermission(currentUser.role, 'saraban_view_secret'));
    const sarabanSlot = sarabanInstalled ? getActiveZipModuleSlot('saraban') : null;
    const sarabanSummary = (canAccessSaraban && sarabanSlot?.getCoreSummary)
      ? await Promise.resolve((sarabanSlot.getCoreSummary as any)({ includeSecret: canViewSecretSaraban })).catch(() => null)
      : null;

    const surveysSlot = surveysInstalled ? getActiveZipModuleSlot('surveys') : null;
    const surveysSummary = (currentUser && surveysSlot?.getCoreSummary)
      ? await Promise.resolve(surveysSlot.getCoreSummary()).catch(() => null)
      : null;

    const scheduleMysql = store.getMysqlStatus();
    const recentChangelogs = [...(data.changelog || [])]
      .sort((a: any, b: any) => String(b.created_at || b.date || '').localeCompare(String(a.created_at || a.date || '')))
      .slice(0, 6)
      .map((log: any) => ({
        id: log.id,
        version: String(log.version || '1.0').replace(/^v/i, ''),
        date: String(log.date || log.created_at || '').slice(0, 10),
        dateThai: formatThaiShortDate(String(log.date || log.created_at || '').slice(0, 10)),
        title: String(log.title || log.description || 'อัปเดตแพลตฟอร์ม EDMS'),
        category: String(log.category || log.type || 'Update'),
      }));
    const activeDutyRecords = [...(data.person_leaves || []), ...(data.person_travels || [])].filter(
      (rec) => String(rec.end_datetime || '').slice(0, 10) >= today
    );

    const signatureSummary = await getElectronicSignatureSummary().catch(() => ({ total: 0, active: 0, personnelWithSignatures: 0, defaults: 0, mode: 'local_json' as const }));

    res.render('edms_core', {
      isMobile: expectedDevice === 'mobile',
      todayIso: today,
      sarabanInstalled,
      scheduleInstalled,
      surveysInstalled,
      installedModules: installedModulesList,
      allModulesCount: allModulesList.length,
      coreStats: {
        personnelCount: (data.responsible_persons || []).length,
        departmentsCount: (data.department_options || []).length,
        usersCount: (data.users || []).length,
        onlineUsersCount: getActiveLoggedInUsersCount(),
        signaturesCount: signatureSummary.active,
        dbMode: scheduleMysql.connected || coreDbStatus.online ? 'unified_mysql' : 'local_json',
        dbOnline: Boolean(scheduleMysql.connected || coreDbStatus.online),
        dbName: scheduleMysql.database || coreDbStatus.database || 'local_store',
        ssoEnabled: true,
      },
      sarabanSummary: sarabanSummary || {
        inboxCount: 0,
        unreadInboxCount: 0,
        outboxCount: 0,
        adminDocsCount: 0,
        ordersCount: 0,
        announcementsCount: 0,
        certificatesCount: 0,
        circularCount: 0,
        internalCount: 0,
        totalDocs: 0,
        workflowCount: 0,
        folderCount: 0,
        mode: coreDbStatus.mode,
        recentDocs: [],
      },
      surveysSummary: surveysSummary || {
        totalSurveys: 0,
        publishedSurveys: 0,
        draftSurveys: 0,
        totalResponses: 0,
        totalViews: 0,
        completionRate: 0,
        rsvpCount: 0,
        satisfactionCount: 0,
        mode: coreDbStatus.mode,
      },
      scheduleSummary: {
        todayEventsCount: scheduleInstalled ? todayEventsCount : 0,
        upcomingEventsCount: scheduleInstalled ? upcomingEventsCount : 0,
        totalEventsCount: scheduleInstalled ? activeEvents.length : 0,
        dutyActiveCount: scheduleInstalled ? activeDutyRecords.length : 0,
      },
      upcomingEventsPreview: scheduleInstalled ? upcomingEventsPreview : [],
      recentChangelogs,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  };

  router.get(['/core', '/edms-core'], requireAuth, renderEdmsCorePortal('desktop'));
  router.get('/m_core', requireAuth, renderEdmsCorePortal('mobile'));

  return router;
}
