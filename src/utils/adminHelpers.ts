import { verifyPassword, hashPassword, needsPasswordRehash } from './argon2Helper.ts';
import type { Request } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { store, getPersistPath } from '../db/store.ts';
import { hasPermission } from '../middleware/auth.ts';
import {
  THAI_MONTHS_SHORT,
  getBangkokNow,
  formatYMD,
  formatHMS,
  formatThaiShortDate,
} from './thai.ts';
import { EventItem } from '../types.ts';
import { getLineConfigStatus } from '../services/lineService.ts';
import { getGoogleCalendarSyncStatus } from '../services/googleCalendarService.ts';
import { getGoogleDriveConfigStatus } from '../services/googleDriveService.ts';
import { getPushStats, getVapidPublicKey } from '../services/notificationService.ts';
import { getSmtpConfigStatus, sendPasswordChangeStatusEmail } from '../services/emailService.ts';
import { formatBytesLabel, getSystemCacheStats, getUploadsSummary } from './systemCache.ts';
import { getSystemResourceMetrics } from './systemMetrics.ts';
import { findMatchedPersonForUser } from './personProfile.ts';
import {
  ensureEventAttachmentDir,
  ensureProfileAvatarDir,
  isAvatarFileStillReferenced,
  sanitizeUploadFilename,
  decodeUploadedFilename,
  toRelativeUploadPath,
  getUploadUrl,
  getEventAttachments,
  removeUnreferencedUploadFile,
} from './uploads.ts';
import { CONVERTIBLE_IMAGE_EXTS, saveBase64ImageAsWebp } from './imageProcessor.ts';

export const ALLOWED_IMAGE_UPLOAD_EXTS: readonly string[] = CONVERTIBLE_IMAGE_EXTS;

export const ALLOWED_EVENT_ATTACHMENT_EXTS = [
  '.pdf',
  ...CONVERTIBLE_IMAGE_EXTS,
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
];

export function isUploadFileStillReferenced(events: EventItem[], filePath: string | null | undefined): boolean {
  if (!filePath) return false;
  return events.some(
    (ev) =>
      getEventAttachments(ev).includes(filePath) ||
      ev.postpone_file_name === filePath ||
      ev.cancel_file_name === filePath
  );
}

export function collectMulterFieldFiles(req: Request, fieldNames: string[]): Express.Multer.File[] {
  const collected: Express.Multer.File[] = [];
  if (req.file && fieldNames.includes(req.file.fieldname)) {
    collected.push(req.file);
  }
  if (req.files) {
    if (Array.isArray(req.files)) {
      for (const f of req.files) {
        if (fieldNames.includes(f.fieldname)) collected.push(f);
      }
    } else {
      const map = req.files as Record<string, Express.Multer.File[]>;
      for (const name of fieldNames) {
        if (Array.isArray(map[name])) {
          collected.push(...map[name]);
        }
      }
    }
  }
  return collected;
}

const eventAttachmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const targetDate = String(req.body?.new_date || req.body?.date || '').trim();
    cb(null, ensureEventAttachmentDir(file.fieldname, targetDate));
  },
  filename: (_req, file, cb) => {
    cb(null, sanitizeUploadFilename(file.originalname));
  },
});

export const upload = multer({
  storage: eventAttachmentStorage,
  limits: { fileSize: 15 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (
      ALLOWED_EVENT_ATTACHMENT_EXTS.includes(ext) ||
      (mime.startsWith('image/') && !mime.includes('svg'))
    ) {
      cb(null, true);
    } else {
      cb(new Error('รองรับเฉพาะไฟล์ PDF, รูปภาพ (JPG, PNG, WEBP, GIF, HEIC, AVIF), Word, Excel, PowerPoint เท่านั้น'));
    }
  },
});

export const profileImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureProfileAvatarDir()),
    filename: (_req, file, cb) => cb(null, sanitizeUploadFilename(file.originalname, 'avatar_')),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_UPLOAD_EXTS.includes(ext)) cb(null, true);
    else cb(new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, JPEG, PNG, WEBP, GIF, HEIC, AVIF เท่านั้น'));
  },
});

export function getSystemAndStats(clientIp?: string) {
  const data = store.getData();
  const now = getBangkokNow();
  const today = formatYMD(now);
  const nowTime = formatHMS(now);
  const thisMonthPrefix = today.slice(0, 7);
  const thisYearPrefix = today.slice(0, 4);

  let ongoing = 0;
  let completed = 0;
  let upcoming = 0;
  let cancelled = 0;
  let postponed = 0;
  let completedEventsToday = 0;
  let dailyToday = 0;
  let dailyMonth = 0;
  let dailyYear = 0;

  const activeEventsList = (data.events || []).filter((e) => !e.is_deleted);
  const trashedEventsCount = (data.events || []).length - activeEventsList.length;

  const completedByDate = new Map<string, number>();
  const totalByDate = new Map<string, number>();
  for (const ev of activeEventsList) {
    if (ev.date === today) dailyToday++;
    if (ev.date?.startsWith(thisMonthPrefix)) dailyMonth++;
    if (ev.date?.startsWith(thisYearPrefix)) dailyYear++;

    if (ev.status === 'ยกเลิก') {
      cancelled++;
      continue;
    }
    if (ev.status === 'เลื่อน') {
      postponed++;
      continue;
    }
    if (!ev.date) {
      upcoming++;
      continue;
    }
    totalByDate.set(ev.date, (totalByDate.get(ev.date) || 0) + 1);
    if (ev.date < today) {
      completed++;
      completedByDate.set(ev.date, (completedByDate.get(ev.date) || 0) + 1);
    } else if (ev.date > today) {
      upcoming++;
    } else {
      if (ev.time_to && ev.time_to < nowTime) {
        completed++;
        completedEventsToday++;
        completedByDate.set(ev.date, (completedByDate.get(ev.date) || 0) + 1);
      } else {
        ongoing++;
      }
    }
  }

  const completedTrend10Days: Array<{
    date: string;
    label: string;
    shortLabel: string;
    count: number;
    total: number;
    isToday: boolean;
  }> = [];
  for (let offset = 9; offset >= 0; offset--) {
    const dt = new Date(now.getTime());
    dt.setDate(dt.getDate() - offset);
    const ymd = formatYMD(dt);
    const shortThai = `${dt.getDate()} ${THAI_MONTHS_SHORT[dt.getMonth()]}`;
    const fullThai = formatThaiShortDate(ymd);
    completedTrend10Days.push({
      date: ymd,
      label: offset === 0 ? `วันนี้ (${fullThai})` : fullThai,
      shortLabel: offset === 0 ? 'วันนี้' : shortThai,
      count: completedByDate.get(ymd) || 0,
      total: totalByDate.get(ymd) || 0,
      isToday: offset === 0,
    });
  }

  const sysMetrics = getSystemResourceMetrics(clientIp);
  const memPercent = sysMetrics.memPercent;
  const cpuCount = sysMetrics.cpuCount;
  const cpuLoad = sysMetrics.cpuLoad1;
  const cpuLoad5 = sysMetrics.cpuLoad5;
  const cpuLoad15 = sysMetrics.cpuLoad15;
  const cpuModel = sysMetrics.cpuModel;
  const platform = sysMetrics.platform;
  const uptimeFormatted = sysMetrics.osUptimeFormatted;
  const heapUsed = sysMetrics.heapUsedLabel;
  const rssUsed = sysMetrics.rssLabel;

  let storeBytes = 0;
  try {
    const persistPath = getPersistPath();
    if (fs.existsSync(persistPath)) {
      storeBytes = fs.statSync(persistPath).size;
    }
  } catch {
    storeBytes = 0;
  }
  const uploadsSummary = getUploadsSummary();
  const totalAppDataBytes = storeBytes + uploadsSummary.bytes;
  const cacheStats = getSystemCacheStats();
  const mysqlStatus = store.getMysqlStatus();
  const gcalStatus = getGoogleCalendarSyncStatus();
  const gdriveStatus = getGoogleDriveConfigStatus();
  const lineStatus = getLineConfigStatus();
  const pushStats = getPushStats();
  const smtpStatus = getSmtpConfigStatus();
  const backupSettings = store.getBackupSettings();
  const lastBackupLog = store.getBackupLogs(1)[0] || null;
  const githubSync = store.getGithubSyncConfig();
  const githubConfigured = Boolean(githubSync && (githubSync.enabled || githubSync.repo || githubSync.encryptedToken));
  const githubRepo = githubSync?.repo || '-';
  const githubBranch = githubSync?.branch || 'main';
  const githubLastSyncedAt = githubSync?.lastSyncedAt || null;
  const githubLastCommitSha = githubSync?.lastSyncedCommitSha
    ? githubSync.lastSyncedCommitSha.slice(0, 7)
    : (githubSync?.lastRemoteCommitSha ? githubSync.lastRemoteCommitSha.slice(0, 7) : null);
  const githubVisibility = githubSync?.lastRepoVisibility || 'unknown';

  const healthScore = Math.max(
    40,
    Math.min(100, Math.round(100 - sysMetrics.cpuUsagePercent * 0.25 - memPercent * 0.2))
  );
  const healthStatus = healthScore >= 75 ? 'healthy' : healthScore >= 50 ? 'warning' : 'critical';
  const healthLabel = healthScore >= 75 ? 'ระบบทำงานปกติ' : healthScore >= 50 ? 'โหลดปานกลาง' : 'โหลดสูง';

  const countTop = (getter: (ev: EventItem) => string) => {
    const map = new Map<string, number>();
    for (const ev of activeEventsList) {
      const k = (getter(ev) || 'ไม่ระบุ').trim();
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  };

  const monthlyLabels: string[] = [];
  const monthlyValues: number[] = [];
  const monthlyCompletedValues: number[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${THAI_MONTHS_SHORT[d.getMonth()]} ${(d.getFullYear() + 543) % 100}`;
    const monthEvents = activeEventsList.filter((ev) => ev.date?.startsWith(prefix));
    const completedInMonth = monthEvents.filter((ev) => {
      if (ev.status === 'ยกเลิก' || ev.status === 'เลื่อน' || !ev.date) return false;
      if (ev.date < today) return true;
      if (ev.date === today && ev.time_to && ev.time_to < nowTime) return true;
      return false;
    }).length;
    monthlyLabels.push(label);
    monthlyValues.push(monthEvents.length);
    monthlyCompletedValues.push(completedInMonth);
  }

  const deptStatusMap = new Map<string, { completed: number; active: number; changed: number }>();
  for (const ev of activeEventsList) {
    const dept = (ev.department || 'ไม่ระบุหน่วยงาน').trim();
    if (!deptStatusMap.has(dept)) deptStatusMap.set(dept, { completed: 0, active: 0, changed: 0 });
    const entry = deptStatusMap.get(dept)!;
    if (ev.status === 'ยกเลิก' || ev.status === 'เลื่อน') {
      entry.changed++;
    } else if (ev.date && (ev.date < today || (ev.date === today && ev.time_to && ev.time_to < nowTime))) {
      entry.completed++;
    } else {
      entry.active++;
    }
  }
  const departmentStatusStats = Array.from(deptStatusMap.entries())
    .map(([label, v]) => ({ label, ...v, total: v.completed + v.active + v.changed }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const catNameMap = new Map<number, { name: string; color: string }>();
  for (const c of data.event_categories || []) {
    catNameMap.set(Number(c.id), { name: c.name, color: c.color || '#1e6fd9' });
  }
  const catCountMap = new Map<string, { label: string; count: number; color: string }>();
  for (const ev of activeEventsList) {
    const cat = ev.category_id ? catNameMap.get(Number(ev.category_id)) : undefined;
    const key = cat ? cat.name : 'ไม่ระบุหมวดหมู่';
    if (!catCountMap.has(key)) {
      catCountMap.set(key, { label: key, count: 0, color: cat?.color || '#64748b' });
    }
    catCountMap.get(key)!.count++;
  }
  const categoryStats = Array.from(catCountMap.values()).sort((a, b) => b.count - a.count);

  const THAI_DAY_SHORT = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
  const bubbleBucketMap = new Map<string, { dayIdx: number; hour: number; count: number }>();
  const weekdayTotals = Array.from({ length: 7 }, (_, idx) => ({
    label: THAI_DAY_SHORT[idx],
    total: 0,
    completed: 0,
  }));

  for (const ev of activeEventsList) {
    if (!ev.date || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) continue;
    const d = new Date(`${ev.date}T12:00:00`);
    if (isNaN(d.getTime())) continue;
    const dayIdx = (d.getDay() + 6) % 7;
    weekdayTotals[dayIdx].total++;
    const isCompleted =
      ev.status !== 'ยกเลิก' &&
      ev.status !== 'เลื่อน' &&
      (ev.date < today || (ev.date === today && Boolean(ev.time_to && ev.time_to < nowTime)));
    if (isCompleted) weekdayTotals[dayIdx].completed++;

    const hm = (ev.time_from || '09:00').split(':');
    const rawHour = Number(hm[0]);
    const hour = Number.isFinite(rawHour) ? Math.min(20, Math.max(6, rawHour)) : 9;
    const bKey = `${dayIdx}_${hour}`;
    if (!bubbleBucketMap.has(bKey)) {
      bubbleBucketMap.set(bKey, { dayIdx, hour, count: 0 });
    }
    bubbleBucketMap.get(bKey)!.count++;
  }

  const bubbleOfficePoints: Array<{ x: number; y: number; r: number; count: number; dayLabel: string; timeLabel: string }> = [];
  const bubbleOffPoints: Array<{ x: number; y: number; r: number; count: number; dayLabel: string; timeLabel: string }> = [];
  for (const b of bubbleBucketMap.values()) {
    const pt = {
      x: b.dayIdx + 1,
      y: b.hour,
      r: Math.min(20, 5 + b.count * 3.2),
      count: b.count,
      dayLabel: THAI_DAY_SHORT[b.dayIdx],
      timeLabel: `${String(b.hour).padStart(2, '0')}:00 น.`,
    };
    const isOffice = b.dayIdx < 5 && b.hour >= 8 && b.hour <= 16;
    if (isOffice) bubbleOfficePoints.push(pt);
    else bubbleOffPoints.push(pt);
  }

  const districtDefs = [
    { key: 'mueang', name: 'อ.เมืองระยอง', re: /เมืองระยอง|ศูนย์ราชการจังหวัดระยอง|ศาลากลางจังหวัดระยอง|มาบตาพุด|เชิงเนิน|ท่าประดู่|ปากน้ำระยอง|ตำบลเพ|บ้านเพ|ตะพง|กะเฉด|ทับมา|น้ำคอก|ห้วยโป่ง|เนินพระ|สำนักทอง|ระยอง/i },
    { key: 'banchang', name: 'อ.บ้านฉาง', re: /บ้านฉาง|พลา|สำนักท้อน|อู่ตะเภา/i },
    { key: 'nikhom', name: 'อ.นิคมพัฒนา', re: /นิคมพัฒนา|มาบข่า|พนานิคม|มะขามคู่/i },
    { key: 'pluakdaeng', name: 'อ.ปลวกแดง', re: /ปลวกแดง|ตาสิทธิ์|แม่น้ำคู้|ละหาร|มาบยางพร/i },
    { key: 'bankhai', name: 'อ.บ้านค่าย', re: /บ้านค่าย|หนองละลอก|หนองตะพาน|ตาขัน|บางบุตร|ชากบก/i },
    { key: 'wangchan', name: 'อ.วังจันทร์', re: /วังจันทร์|ชุมแสง|ป่ายุบใน|พลงตาเอี่ยม/i },
    { key: 'klaeng', name: 'อ.แกลง', re: /อำเภอแกลง|อ\.แกลง|เมืองแกลง|ทางเกวียน|วังหว้า|ชากโดน|ทุ่งควายกิน|ประแส|กองดิน/i },
    { key: 'khaochamao', name: 'อ.เขาชะเมา', re: /เขาชะเมา|น้ำเป็น|ห้วยทับมอญ|เขาน้อย|ชำฆ้อ/i },
  ];
  const districtCountMap: Record<string, number> = {
    mueang: 0,
    banchang: 0,
    nikhom: 0,
    pluakdaeng: 0,
    bankhai: 0,
    wangchan: 0,
    klaeng: 0,
    khaochamao: 0,
  };
  let outsideProvinceCount = 0;

  const rayongByMonth = new Map<string, number>();
  const outsideByMonth = new Map<string, number>();

  for (const ev of activeEventsList) {
    const loc = (ev.location || '').trim();
    if (!loc) continue;
    const orderedKeys = ['banchang', 'nikhom', 'pluakdaeng', 'bankhai', 'wangchan', 'klaeng', 'khaochamao', 'mueang'];
    let matched = false;
    const otherProv =
      /กรุงเทพ|นนทบุรี|ปทุมธานี|ชลบุรี|จันทบุรี|ตราด|สระแก้ว|ปราจีนบุรี|ฉะเชิงเทรา|สมุทรปราการ|เชียงใหม่|ขอนแก่น|นครราชสีมา|ภูเก็ต/i.test(loc) &&
      !/ระยอง/i.test(loc);
    if (!otherProv) {
      for (const dk of orderedKeys) {
        const def = districtDefs.find((x) => x.key === dk);
        if (def && def.re.test(loc)) {
          districtCountMap[dk]++;
          matched = true;
          break;
        }
      }
    }
    const ym = ev.date ? ev.date.slice(0, 7) : '';
    if (matched) {
      if (ym) rayongByMonth.set(ym, (rayongByMonth.get(ym) || 0) + 1);
    } else {
      outsideProvinceCount++;
      if (ym) outsideByMonth.set(ym, (outsideByMonth.get(ym) || 0) + 1);
    }
  }

  const rayongMonthlyTrend6: Array<{
    ym: string;
    label: string;
    inRayong: number;
    outside: number;
    isCurrent: boolean;
  }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    rayongMonthlyTrend6.push({
      ym,
      label: THAI_MONTHS_SHORT[d.getMonth()],
      inRayong: rayongByMonth.get(ym) || 0,
      outside: outsideByMonth.get(ym) || 0,
      isCurrent: i === 0,
    });
  }

  const districtStats = {
    districts: districtDefs.map((d) => ({ key: d.key, name: d.name, count: districtCountMap[d.key] || 0 })),
    outsideProvinceCount,
    monthlyTrend6: rayongMonthlyTrend6,
  };

  return {
    statsData: { ongoing, completed, upcoming, cancelled, postponed },
    completedEventsToday,
    completedTrend10Days,
    trashedEventsCount,
    dailyStats: { today: dailyToday, thisMonth: dailyMonth, thisYear: dailyYear, total: activeEventsList.length },
    systemInfo: {
      cpuLoad,
      cpuLoad5,
      cpuLoad15,
      cpuUsagePercent: sysMetrics.cpuUsagePercent,
      processCpuPercent: sysMetrics.processCpuPercent,
      cpuCores: cpuCount,
      cpuModel,
      memPercent,
      memUsed: sysMetrics.memUsedLabel,
      memTotal: sysMetrics.memTotalLabel,
      memFree: sysMetrics.memFreeLabel,
      processMemPercent: sysMetrics.processMemPercent,
      heapUsed,
      rssUsed,
      diskPercent:
        sysMetrics.disk.totalBytes > 0
          ? sysMetrics.disk.percent
          : Math.min(95, Math.max(1, Math.round((totalAppDataBytes / (100 * 1024 * 1024)) * 100))),
      diskUsed: sysMetrics.disk.usedLabel,
      diskTotal: sysMetrics.disk.totalLabel,
      diskFree: sysMetrics.disk.freeLabel,
      dataSize: formatBytesLabel(storeBytes),
      uploadsSize: uploadsSummary.sizeLabel,
      uploadsFiles: uploadsSummary.files,
      totalStorageSize: formatBytesLabel(totalAppDataBytes),
      nodeVersion: sysMetrics.nodeVersion,
      platform,
      osName: sysMetrics.osName,
      uptimeFormatted,
      processUptimeFormatted: sysMetrics.processUptimeFormatted,
      databaseStatus: mysqlStatus.configured
        ? (mysqlStatus.connected ? 'MySQL Connected' : 'MySQL Configured')
        : 'JSON Store Active',
      mysqlConfigured: mysqlStatus.configured,
      mysqlConnected: mysqlStatus.connected,
      mysqlDatabase: mysqlStatus.database || '-',
      mysqlHost: mysqlStatus.host || '-',
      mysqlLastSync: mysqlStatus.lastWriteAt || mysqlStatus.lastSyncedAt || null,
      mysqlCounts: mysqlStatus.counts,
      gcalConfigured: gcalStatus.configured,
      gcalSynced: gcalStatus.syncedEventsCount,
      gcalTotal: gcalStatus.totalEvents,
      gcalPending: gcalStatus.pendingEventsCount,
      gcalCalendarId: gcalStatus.calendarId,
      lineConfigured: lineStatus.hasAccessToken && lineStatus.hasChannelSecret,
      lineHasTarget: Boolean(lineStatus.targetId),
      lineReplyEnabled: lineStatus.replyEnabled,
      pushSubscriberCount: pushStats.active,
      pushVapidReady: Boolean(getVapidPublicKey()),
      gdriveConfigured: gdriveStatus.configured,
      gdriveHasDedicatedToken: gdriveStatus.hasDedicatedDriveToken,
      gdriveTokenMode: gdriveStatus.tokenMode,
      gdriveAutoUpload: gdriveStatus.autoUploadDrive,
      gdriveRetentionCount: gdriveStatus.driveRetentionCount,
      gdriveFolderId: gdriveStatus.folderId,
      gdriveFolderName: gdriveStatus.folderName,
      gdriveLiveOk: gdriveStatus.liveOk,
      gdriveNeedsReauth: gdriveStatus.needsReauth,
      gdriveUserEmail: gdriveStatus.userEmail,
      gdriveUserName: gdriveStatus.userName,
      gdriveQuotaUsedLabel: gdriveStatus.quotaUsed !== null ? formatBytesLabel(gdriveStatus.quotaUsed) : null,
      gdriveQuotaLimitLabel: gdriveStatus.quotaLimit ? formatBytesLabel(gdriveStatus.quotaLimit) : null,
      gdriveFilesCount: gdriveStatus.driveFilesCount,
      gdriveLastCheckedAt: gdriveStatus.lastCheckedAt,
      gdriveLastUploadAt: gdriveStatus.lastUploadAt,
      gdriveLastArchiveName: gdriveStatus.lastArchiveName,
      gdriveLastError: gdriveStatus.lastError,
      smtpConfigured: smtpStatus.configured,
      smtpHost: smtpStatus.host || '',
      smtpPort: smtpStatus.port,
      smtpSecureMode: smtpStatus.secureMode,
      smtpFromEmail: smtpStatus.fromEmail || '',
      backupAutoEnabled: Boolean(backupSettings.auto_backup_enabled),
      backupLastAt: lastBackupLog ? lastBackupLog.created_at : null,
      backupLastArchive: lastBackupLog ? lastBackupLog.archive_name : null,
      backupLastStatus: lastBackupLog ? lastBackupLog.status : null,
      githubConfigured,
      githubRepo,
      githubBranch,
      githubLastSyncedAt,
      githubLastCommitSha,
      githubVisibility,
      network: sysMetrics.network,
    },
    healthScore,
    healthStatus,
    healthLabel,
    cacheStats,
    descriptionStats: countTop((e) => e.description.split('\n')[0] || 'ไม่ระบุ'),
    departmentStats: countTop((e) => e.department),
    chairmanStats: countTop((e) => e.chairman),
    locationStats: countTop((e) => e.location),
    monthlyLabels,
    monthlyValues,
    monthlyCompletedValues,
    departmentStatusStats,
    categoryStats,
    bubbleSchedulePoints: { office: bubbleOfficePoints, off: bubbleOffPoints },
    weekdayDistribution: weekdayTotals,
    districtStats,
  };
}

export async function handleProfileUpdate(req: Request): Promise<{ ok: boolean; msg: string }> {
  const actorUser = req.res?.locals?.currentUser || store.getData().users.find((u) => u.username === req.session.username);
  if (!actorUser || !hasPermission(actorUser.role, 'edit_own_profile')) {
    return { ok: false, msg: 'ไม่มีสิทธิ์แก้ไขข้อมูลส่วนตัวตามที่ผู้ดูแลระบบกำหนด' };
  }
  const user = actorUser;

  const firstName = String(req.body.first_name || '').trim();
  const lastName = String(req.body.last_name || '').trim();
  const hasNicknameInput = req.body.nickname !== undefined;
  const rawNickname = hasNicknameInput ? String(req.body.nickname || '').trim().slice(0, 120) : '';
  const nextNickname = hasNicknameInput ? (rawNickname || null) : undefined;
  const department = String(req.body.department || '').trim();
  const ceremonialTeam = String(req.body.ceremonial_team || '').trim();
  const oldPassword = String(req.body.old_password || '');
  const newPassword = String(req.body.new_password || '');
  const confirmPassword = String(req.body.confirm_password || '');

  const attemptingPasswordChange = Boolean(newPassword || confirmPassword);
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();

  if (!oldPassword.trim()) {
    if (attemptingPasswordChange) {
      void sendPasswordChangeStatusEmail({
        user,
        success: false,
        reason: 'กรุณากรอกรหัสผ่านปัจจุบันก่อนยืนยันการแก้ไขข้อมูล',
        channel: 'หน้าแก้ไขข้อมูลส่วนตัว',
        ipAddress: clientIp,
      });
    }
    return { ok: false, msg: 'กรุณากรอกรหัสผ่านปัจจุบันก่อนยืนยันการแก้ไขข้อมูล' };
  }
  if (!(await verifyPassword(oldPassword, user.password))) {
    if (attemptingPasswordChange) {
      void sendPasswordChangeStatusEmail({
        user,
        success: false,
        reason: 'รหัสผ่านปัจจุบันไม่ถูกต้อง',
        channel: 'หน้าแก้ไขข้อมูลส่วนตัว',
        ipAddress: clientIp,
      });
    }
    return { ok: false, msg: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' };
  }
  if (attemptingPasswordChange && newPassword.length < 6) {
    void sendPasswordChangeStatusEmail({
      user,
      success: false,
      reason: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร',
      channel: 'หน้าแก้ไขข้อมูลส่วนตัว',
      ipAddress: clientIp,
    });
    return { ok: false, msg: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' };
  }
  if (newPassword && newPassword !== confirmPassword) {
    void sendPasswordChangeStatusEmail({
      user,
      success: false,
      reason: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน',
      channel: 'หน้าแก้ไขข้อมูลส่วนตัว',
      ipAddress: clientIp,
    });
    return { ok: false, msg: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน' };
  }
  const personsList = store.getData().responsible_persons || [];
  const linkedPerson = findMatchedPersonForUser(user, personsList);

  if (firstName) user.first_name = firstName;
  if (lastName) user.last_name = lastName;
  if (hasNicknameInput) user.nickname = nextNickname ?? null;
  if (req.body.department !== undefined) user.department = department;
  if (req.body.ceremonial_team !== undefined) user.ceremonial_team = ceremonialTeam;

  const oldUserImg = user.profile_image || user.avatar || null;
  let avatarChanged = false;
  if (req.file) {
    const avatarUrl = getUploadUrl(toRelativeUploadPath(req.file.path));
    user.avatar = avatarUrl;
    user.profile_image = avatarUrl;
    avatarChanged = true;
  } else if (req.body.remove_profile_image === '1') {
    user.avatar = null;
    user.profile_image = null;
    avatarChanged = true;
  } else if (req.body.avatar !== undefined && req.body.avatar !== '') {
    let avatarVal = String(req.body.avatar).trim();
    if (avatarVal.startsWith('data:image/')) {
      try {
        const saved = await saveBase64ImageAsWebp(
          avatarVal,
          ensureProfileAvatarDir(),
          `avatar_${user.id}_${Date.now()}`,
          'avatar'
        );
        if (saved) {
          avatarVal = getUploadUrl(toRelativeUploadPath(saved.filePath));
        }
      } catch (err) {
        console.error('Failed to save base64 avatar in handleProfileUpdate:', err);
      }
    }
    user.avatar = avatarVal;
    user.profile_image = avatarVal;
    avatarChanged = true;
  }

  let passwordChanged = false;
  let passwordUpgraded = false;
  if (newPassword) {
    user.password = await hashPassword(newPassword);
    user.remember_token = null;
    user.remember_token_expires = null;
    passwordChanged = true;
  } else if (needsPasswordRehash(user.password)) {
    user.password = await hashPassword(oldPassword);
    passwordUpgraded = true;
  }
  await store.syncUserWrite(user, false);
  const actorName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
  if (passwordChanged) {
    store.logAudit(user.username, actorName, 'CHANGE_PASSWORD', 'auth', user.id, 'เปลี่ยนรหัสผ่านผ่านหน้าแก้ไขข้อมูลส่วนตัว (เข้ารหัส Argon2id)');
  } else if (passwordUpgraded) {
    store.logAudit(user.username, actorName, 'UPGRADE_PASSWORD_HASH', 'auth', user.id, 'อัปเกรดการเข้ารหัสรหัสผ่านเป็น Argon2id อัตโนมัติ');
  }
  if (newPassword) {
    void sendPasswordChangeStatusEmail({
      user,
      success: true,
      channel: 'หน้าแก้ไขข้อมูลส่วนตัว',
      ipAddress: clientIp,
    });
  }
  const currentPersonNickname = linkedPerson?.nickname ? String(linkedPerson.nickname).trim() : null;
  const nicknameChanged = Boolean(
    linkedPerson &&
    hasNicknameInput &&
    currentPersonNickname !== nextNickname
  );
  if (nicknameChanged && linkedPerson) {
    linkedPerson.nickname = nextNickname ?? null;
    store.logAudit(
      user.username,
      actorName,
      'UPDATE_PROFILE',
      'auth',
      user.id,
      `อัปเดตชื่อเล่นเป็น "${nextNickname || '-'}" ผ่านหน้าแก้ไขข้อมูลส่วนตัว`
    );
  }
  if (avatarChanged || nicknameChanged) {
    const allUsers = store.getData().users || [];
    const oldPersonImg = linkedPerson ? (linkedPerson.profile_image || linkedPerson.avatar || null) : null;
    if (linkedPerson) {
      if (avatarChanged) {
        linkedPerson.profile_image = user.profile_image || null;
        linkedPerson.avatar = user.profile_image || null;
      }
      await store.syncPersonProfileWrite(linkedPerson, false);
    }
    if (avatarChanged) {
      if (oldUserImg && oldUserImg !== user.profile_image) {
        removeUnreferencedUploadFile(oldUserImg, isAvatarFileStillReferenced(allUsers, personsList, oldUserImg));
      }
      if (oldPersonImg && oldPersonImg !== user.profile_image && oldPersonImg !== oldUserImg) {
        removeUnreferencedUploadFile(oldPersonImg, isAvatarFileStillReferenced(allUsers, personsList, oldPersonImg));
      }
    }
  }
  return { ok: true, msg: 'บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว' };
}

export function parseInputDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    let year = Number(slashMatch[3]);
    if (year > 2400) year -= 543;
    return `${year}-${slashMatch[2].padStart(2, '0')}-${slashMatch[1].padStart(2, '0')}`;
  }
  return trimmed;
}

export function normalizeOptionText(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export interface DuplicateOptionItemInfo {
  id: number;
  name: string;
  usageCount: number;
  isPrimary: boolean;
}

export interface DuplicateOptionGroup {
  normalized: string;
  displayName: string;
  keepId: number;
  items: DuplicateOptionItemInfo[];
  extraIds: number[];
}

export interface DuplicateOptionAnalysis {
  total: number;
  duplicateGroupCount: number;
  duplicateExtraCount: number;
  duplicateTotalItemsCount: number;
  groups: DuplicateOptionGroup[];
  byId: Record<number, { groupSize: number; isPrimary: boolean; keepId: number }>;
  usageById: Record<number, number>;
}

export function analyzeOptionDuplicates(
  items: Array<{ id: number; name: string }>,
  usageByExactName: Record<string, number>
): DuplicateOptionAnalysis {
  const buckets = new Map<string, Array<{ id: number; name: string }>>();
  const usageById: Record<number, number> = {};

  for (const item of items) {
    const exact = String(item.name || '').trim();
    usageById[item.id] = Number(usageByExactName[exact] || usageByExactName[item.name] || 0);
    const key = normalizeOptionText(item.name);
    if (!key) continue;
    const list = buckets.get(key) || [];
    list.push(item);
    buckets.set(key, list);
  }

  const groups: DuplicateOptionGroup[] = [];
  const byId: Record<number, { groupSize: number; isPrimary: boolean; keepId: number }> = {};
  let duplicateExtraCount = 0;
  let duplicateTotalItemsCount = 0;

  for (const [normalized, bucket] of buckets.entries()) {
    if (bucket.length <= 1) continue;
    const sorted = [...bucket].sort((a, b) => {
      const usageDiff = (usageById[b.id] || 0) - (usageById[a.id] || 0);
      if (usageDiff !== 0) return usageDiff;
      return a.id - b.id;
    });
    const keepId = sorted[0].id;
    const mappedItems: DuplicateOptionItemInfo[] = sorted.map((it) => ({
      id: it.id,
      name: it.name,
      usageCount: usageById[it.id] || 0,
      isPrimary: it.id === keepId,
    }));
    const extraIds = sorted.slice(1).map((it) => it.id);
    for (const it of mappedItems) {
      byId[it.id] = {
        groupSize: mappedItems.length,
        isPrimary: it.isPrimary,
        keepId,
      };
    }
    duplicateExtraCount += extraIds.length;
    duplicateTotalItemsCount += mappedItems.length;
    groups.push({
      normalized,
      displayName: sorted[0].name.trim().replace(/\s+/g, ' '),
      keepId,
      items: mappedItems,
      extraIds,
    });
  }

  return {
    total: items.length,
    duplicateGroupCount: groups.length,
    duplicateExtraCount,
    duplicateTotalItemsCount,
    groups,
    byId,
    usageById,
  };
}

export function buildEventFieldUsageMap(
  events: Array<{ department?: string | null; chairman?: string | null }>,
  field: 'department' | 'chairman'
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ev of events) {
    const val = String(ev[field] || '').trim();
    if (val) counts[val] = (counts[val] || 0) + 1;
  }
  return counts;
}

export function parseDuplicateDeleteIds(rawIds: unknown): number[] {
  const arr = Array.isArray(rawIds)
    ? rawIds
    : typeof rawIds === 'string' && rawIds.trim()
      ? rawIds.split(',')
      : [];
  const unique = new Set<number>();
  for (const raw of arr) {
    const n = Number(String(raw).trim());
    if (Number.isInteger(n) && n > 0) unique.add(n);
  }
  return [...unique];
}
