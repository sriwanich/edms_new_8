export const MOBILE_THAI_HOLIDAYS_FALLBACK = {
  '2025-01-01': 'วันปีใหม่',
  '2025-02-12': 'วันมาฆบูชา',
  '2025-04-06': 'วันจักรี',
  '2025-04-13': 'วันสงกรานต์',
  '2025-04-14': 'วันสงกรานต์',
  '2025-04-15': 'วันสงกรานต์',
  '2025-05-01': 'วันแรงงาน',
  '2025-05-05': 'วันฉัตรมงคล',
  '2025-05-11': 'วันวิสาขบูชา',
  '2025-06-03': 'วันเฉลิมพระชนมพรรษา ส.ก.',
  '2025-07-10': 'วันอาสาฬหบูชา',
  '2025-07-11': 'วันเข้าพรรษา',
  '2025-07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '2025-08-12': 'วันแม่แห่งชาติ',
  '2025-10-13': 'วันสวรรคต ร.9',
  '2025-10-23': 'วันปิยมหาราช',
  '2025-12-05': 'วันพ่อแห่งชาติ',
  '2025-12-10': 'วันรัฐธรรมนูญ',
  '2025-12-31': 'วันสิ้นปี',
  '2026-01-01': 'วันปีใหม่',
  '2026-03-03': 'วันมาฆบูชา',
  '2026-04-06': 'วันจักรี',
  '2026-04-13': 'วันสงกรานต์',
  '2026-04-14': 'วันสงกรานต์',
  '2026-04-15': 'วันสงกรานต์',
  '2026-05-01': 'วันแรงงาน',
  '2026-05-05': 'วันฉัตรมงคล',
  '2026-05-31': 'วันวิสาขบูชา',
  '2026-06-03': 'วันเฉลิมพระชนมพรรษา ส.ก.',
  '2026-07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '2026-07-29': 'วันอาสาฬหบูชา',
  '2026-07-30': 'วันเข้าพรรษา',
  '2026-08-12': 'วันแม่แห่งชาติ',
  '2026-10-13': 'วันสวรรคต ร.9',
  '2026-10-23': 'วันปิยมหาราช',
  '2026-12-05': 'วันพ่อแห่งชาติ',
  '2026-12-10': 'วันรัฐธรรมนูญ',
  '2026-12-31': 'วันสิ้นปี',
};

export function createScheduleHelpers(ctx) {
  const { store, auth, thai, uploads, appCache, CACHE_TAGS } = ctx;
  const {
    THAI_MONTHS_SHORT,
    getBangkokNow,
    formatYMD,
    formatDateTimeSQL,
    getFileIcon,
    formatFileSize,
    getRealFileSize,
  } = thai;
  const {
    getEventAttachments,
    getEventAttachmentSizes,
    getUploadDisplayName,
    getUploadUrl,
  } = uploads;

  function getMobileCategoryColor(name) {
    const map = [
      ['ประชุม', '#1e6fa8'],
      ['ตรวจราชการ', '#0d7a5a'],
      ['อบรม', '#c07b00'],
      ['สัมมนา', '#c0392b'],
      ['กิจกรรม', '#1a7a8a'],
      ['ปฏิบัติการ', '#4a5568'],
      ['ฉุกเฉิน', '#9b2c2c'],
      ['รับรอง', '#553c7b'],
      ['เดินทาง', '#2c5f8a'],
    ];
    for (const [k, color] of map) {
      if (String(name || '').includes(k)) return color;
    }
    return '#3a5a7a';
  }

  function getMobileFileIcon(fileName) {
    if (!fileName) return 'file-earmark';
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf') return 'filetype-pdf';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'file-image';
    if (['doc', 'docx'].includes(ext)) return 'filetype-doc';
    if (['xls', 'xlsx'].includes(ext)) return 'filetype-xlsx';
    return 'file-earmark';
  }

  function getGcalSyncedIdsPublicSet() {
    const data = store.getData();
    const cv = store.getContentVersion();
    const logLen = (data.sync_activity_logs || []).length;
    return appCache.getOrSetSync(
      `idx:pubGcalSynced:v${cv}:${logLen}`,
      60_000,
      () => {
        const gcalSyncedIds = new Set();
        for (const log of data.sync_activity_logs || []) {
          if (log.channel === 'google_calendar' && log.status === 'success' && log.entity_type === 'event' && log.entity_id) {
            gcalSyncedIds.add(Number(log.entity_id));
          }
        }
        return gcalSyncedIds;
      },
      { tags: [CACHE_TAGS.EVENTS] }
    );
  }

  function buildEventAttachmentItems(ev) {
    const files = getEventAttachments(ev);
    const sizes = getEventAttachmentSizes(ev);
    return files.map((fp, idx) => {
      const displayName = getUploadDisplayName(fp);
      const realSize = getRealFileSize(fp);
      const effectiveSize = realSize ?? sizes[idx] ?? null;
      const ext =
        displayName && displayName.includes('.')
          ? (displayName.split('.').pop() || '').toUpperCase()
          : 'FILE';
      return {
        file_name: fp,
        file_url: getUploadUrl(fp),
        file_display_name: displayName,
        file_icon: getFileIcon(fp),
        mobile_file_icon: getMobileFileIcon(displayName),
        file_ext: ext || 'FILE',
        file_size: effectiveSize,
        formatted_size: formatFileSize(effectiveSize),
      };
    });
  }

  function countWorkdays(startYmd, endYmd) {
    if (!startYmd || !endYmd) return 0;
    const sp = startYmd.split('-').map(Number);
    const ep = endYmd.split('-').map(Number);
    if (sp.length !== 3 || ep.length !== 3) return 0;
    const cur = new Date(sp[0], sp[1] - 1, sp[2]);
    const end = new Date(ep[0], ep[1] - 1, ep[2]);
    if (isNaN(cur.getTime()) || isNaN(end.getTime())) return 0;
    let days = 0;
    while (cur <= end && days < 3660) {
      const dow = cur.getDay();
      if (dow >= 1 && dow <= 5) days++;
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }

  function formatLeaveDateRange(startDt, endDt) {
    const fmtPart = (dt) => {
      if (!dt) return { ymd: '', label: '—' };
      const clean = dt.trim().replace('T', ' ');
      const ymd = clean.slice(0, 10);
      const parts = ymd.split('-').map(Number);
      if (parts.length !== 3) return { ymd, label: dt };
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      if (isNaN(d.getTime())) return { ymd, label: dt };
      const mShort = THAI_MONTHS_SHORT[d.getMonth()] || '';
      const dateLabel = `${d.getDate()} ${mShort} ${d.getFullYear() + 543}`;
      return { ymd, label: dateLabel };
    };
    const s = fmtPart(startDt);
    const e = fmtPart(endDt);
    if (!endDt || s.ymd === e.ymd) return s.label;
    return `${s.label} – ${e.label}`;
  }

  function hmsToSeconds(hms) {
    if (!hms) return null;
    const parts = hms.split(':').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
    return parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0);
  }

  let lastDutyExpireCheckMs = 0;
  function getActiveLeaves(_today) {
    const nowMs = Date.now();
    if (nowMs - lastDutyExpireCheckMs > 30000) {
      lastDutyExpireCheckMs = nowMs;
      if (store.expireCompletedDutyStatusesSync() > 0) {
        void store.expireCompletedDutyStatusesMySql();
      }
    }
    const nowSQL = formatDateTimeSQL(getBangkokNow());
    const records = store.getAwayRecords({ nowSQL, alertMode: true });
    const { profileLookup: lookup } = auth.getCachedProfileContext();
    return records.map((rec) => {
      const fullName = lookup.resolvePersonName(rec) || rec.name;
      const avatar = lookup.resolvePersonAvatar(rec).avatar;
      const startNorm = String(rec.start_datetime || '').trim().replace('T', ' ').slice(0, 19);
      const is_upcoming = Boolean(startNorm && startNorm > nowSQL);
      return { ...rec, name: fullName, avatar, is_upcoming };
    });
  }

  function isPublicEventPrivate(ev) {
    if (ev.is_private === true || Number(ev.is_private) === 1) return true;
    const t = String(ev.title || '').trim().toLowerCase();
    const d = String(ev.description || '').trim().toLowerCase();
    return (
      t.startsWith('[ลับ]') ||
      t.startsWith('[ภายใน]') ||
      t.startsWith('[private]') ||
      d.includes('#private') ||
      d.includes('#ลับ') ||
      d.includes('#ภายใน')
    );
  }

  function getActiveUpcomingEvents(today, nowTime, includePrivate = false) {
    const data = store.getData();
    return data.events
      .filter((ev) => {
        if (ev.is_deleted) return false;
        if (!ev.date) return false;
        if (ev.status === 'เลื่อน' || ev.status === 'ยกเลิก') return false;
        if (!includePrivate && isPublicEventPrivate(ev)) return false;
        if (ev.date > today) return true;
        if (ev.date === today) {
          return !ev.time_to || ev.time_to >= nowTime;
        }
        return false;
      })
      .sort((a, b) => {
        const da = a.date || '';
        const db = b.date || '';
        if (da !== db) return da.localeCompare(db);
        return (a.time_from || '').localeCompare(b.time_from || '');
      });
  }

  function getCompletedTodayCount(today, nowTime, includePrivate = false) {
    const data = store.getData();
    return data.events.filter((ev) => {
      if (ev.is_deleted) return false;
      if (!includePrivate && isPublicEventPrivate(ev)) return false;
      if (ev.date !== today) return false;
      if (ev.status === 'เลื่อน' || ev.status === 'ยกเลิก') return false;
      return Boolean(ev.time_to && ev.time_to < nowTime);
    }).length;
  }

  function escapeIcsText(val) {
    return String(val || '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  function formatIcsDateTime(dateYmd, timeStr, fallbackTime) {
    const cleanDate = dateYmd.replace(/-/g, '');
    const rawTime = String(timeStr || fallbackTime || '09:00:00').trim();
    const parts = rawTime.split(':');
    const hh = String(parts[0] || '09').padStart(2, '0');
    const mm = String(parts[1] || '00').padStart(2, '0');
    const ss = String(parts[2] || '00').padStart(2, '0');
    return `${cleanDate}T${hh}${mm}${ss}`;
  }

  function escapeCsvCell(val) {
    const s = String(val ?? '');
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function timeToMinutes(t) {
    const s = String(t || '').trim();
    const m = s.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function enumerateDateRangeYMD(startYmd, endYmd, maxDays = 31) {
    const out = [];
    const startParts = startYmd.split('-').map(Number);
    const endParts = endYmd.split('-').map(Number);
    if (startParts.length !== 3 || endParts.length !== 3) return [startYmd];
    const startDate = new Date(startParts[0], startParts[1] - 1, startParts[2]);
    const endDate = new Date(endParts[0], endParts[1] - 1, endParts[2]);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) {
      return [startYmd];
    }
    let cur = startDate;
    while (cur <= endDate && out.length < maxDays) {
      out.push(formatYMD(cur));
      const next = new Date(cur);
      next.setDate(next.getDate() + 1);
      cur = next;
    }
    return out;
  }

  const DEFAULT_SCHEDULE_SETTINGS = {
    default_executive_name: 'นายวิชิต สุทธโส',
    default_compact_days: 7,
    default_report_format: 'standard',
    ics_feed_enabled: true,
    ics_calendar_title: 'ปฏิทินวาระงานผู้บริหาร',
    conflict_check_enabled: true,
    default_event_duration_minutes: 60,
    live_board_refresh_seconds: 60,
    public_show_holidays: true,
    timezone: 'Asia/Bangkok',
  };

  function normalizeScheduleSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const clampInt = (v, min, max, fallback) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, Math.round(n)));
    };
    const toBool = (v, fallback) => {
      if (typeof v === 'boolean') return v;
      if (v === 'true' || v === '1' || v === 1 || v === 'on') return true;
      if (v === 'false' || v === '0' || v === 0 || v === 'off') return false;
      return fallback;
    };
    const reportFmt = String(src.default_report_format || DEFAULT_SCHEDULE_SETTINGS.default_report_format).toLowerCase();
    return {
      default_executive_name:
        String(src.default_executive_name ?? DEFAULT_SCHEDULE_SETTINGS.default_executive_name).trim().slice(0, 120) ||
        DEFAULT_SCHEDULE_SETTINGS.default_executive_name,
      default_compact_days: clampInt(src.default_compact_days, 1, 30, DEFAULT_SCHEDULE_SETTINGS.default_compact_days),
      default_report_format: reportFmt === 'compact' ? 'compact' : 'standard',
      ics_feed_enabled: toBool(src.ics_feed_enabled, DEFAULT_SCHEDULE_SETTINGS.ics_feed_enabled),
      ics_calendar_title:
        String(src.ics_calendar_title ?? DEFAULT_SCHEDULE_SETTINGS.ics_calendar_title).trim().slice(0, 120) ||
        DEFAULT_SCHEDULE_SETTINGS.ics_calendar_title,
      conflict_check_enabled: toBool(src.conflict_check_enabled, DEFAULT_SCHEDULE_SETTINGS.conflict_check_enabled),
      default_event_duration_minutes: clampInt(
        src.default_event_duration_minutes,
        15,
        480,
        DEFAULT_SCHEDULE_SETTINGS.default_event_duration_minutes
      ),
      live_board_refresh_seconds: clampInt(
        src.live_board_refresh_seconds,
        10,
        600,
        DEFAULT_SCHEDULE_SETTINGS.live_board_refresh_seconds
      ),
      public_show_holidays: toBool(src.public_show_holidays, DEFAULT_SCHEDULE_SETTINGS.public_show_holidays),
      timezone: String(src.timezone || DEFAULT_SCHEDULE_SETTINGS.timezone).trim().slice(0, 64) || 'Asia/Bangkok',
    };
  }

  function getScheduleSettings() {
    const raw = typeof store.get === 'function' ? store.get('schedule_settings') : store.getData()?.schedule_settings;
    return normalizeScheduleSettings(raw);
  }

  async function saveScheduleSettings(patch, actorUsername = 'admin') {
    const merged = normalizeScheduleSettings({ ...getScheduleSettings(), ...(patch || {}) });
    if (typeof store.set === 'function') {
      store.set('schedule_settings', merged);
    } else if (store.getData()) {
      store.getData().schedule_settings = merged;
      store.save?.();
    }
    if (ctx.db?.isMysqlConfigured?.() && typeof ctx.db.openMysqlConnection === 'function') {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        for (const [k, v] of Object.entries(merged)) {
          const valStr = typeof v === 'string' ? v : JSON.stringify(v);
          await conn.query(
            'INSERT INTO `schedule_settings` (`setting_key`, `setting_value`, `updated_by`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `setting_value` = VALUES(`setting_value`), `updated_by` = VALUES(`updated_by`)',
            [k, valStr, String(actorUsername || 'admin').slice(0, 150)]
          );
        }
      } catch (err) {
        console.warn('[ScheduleSettings] MySQL save warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    return merged;
  }

  return {
    getMobileCategoryColor,
    getMobileFileIcon,
    getGcalSyncedIdsPublicSet,
    buildEventAttachmentItems,
    countWorkdays,
    formatLeaveDateRange,
    hmsToSeconds,
    getActiveLeaves,
    isPublicEventPrivate,
    getActiveUpcomingEvents,
    getCompletedTodayCount,
    escapeIcsText,
    formatIcsDateTime,
    escapeCsvCell,
    timeToMinutes,
    enumerateDateRangeYMD,
    DEFAULT_SCHEDULE_SETTINGS,
    normalizeScheduleSettings,
    getScheduleSettings,
    saveScheduleSettings,
  };
}
