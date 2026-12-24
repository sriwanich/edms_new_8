import { MOBILE_THAI_HOLIDAYS_FALLBACK } from '../helpers.mjs';

export function registerSchedulePublicRoutes(rootRouter, ctx, helpers) {
  const { store, auth, thai, uploads, personnel, services, appCache, CACHE_TAGS, renderModuleView } = ctx;
  const {
    appendDeviceQuery,
    enforceLoggedInPermission,
    getCachedProfileContext,
    hasPermission,
    isEffectiveMobile,
    redirectIfWrongDevice,
    requireAnyPermission,
  } = auth;
  const {
    THAI_MONTHS_FULL,
    THAI_MONTHS_SHORT,
    getBangkokNow,
    formatYMD,
    formatHMS,
    formatThaiDate,
    formatThaiShortDate,
    formatTimeHM,
    getFileIcon,
    getRealFileSize,
    resolveMobileCategoryIcon,
  } = thai;
  const { getUploadDisplayName, getUploadUrl } = uploads;
  const {
    getEffectivePersonPosition,
    getPersonHeadSortRank,
    isCollectivePersonName,
    stripPostponeNoticeFromDescription,
    createAssigneeTagResolver,
    createCompactOperatorResolver,
  } = personnel;
  const { buildNotificationsFeed, getGoogleCalendarSyncStatus, getSystemResourceMetrics } = services;
  const {
    getMobileCategoryColor,
    getMobileFileIcon,
    getGcalSyncedIdsPublicSet,
    buildEventAttachmentItems,
    countWorkdays,
    formatLeaveDateRange,
    hmsToSeconds,
    getActiveLeaves,
    getScheduleSettings,
    isPublicEventPrivate,
    getActiveUpcomingEvents,
    getCompletedTodayCount,
  } = helpers;

  // Desktop public schedule view (Public - remains accessible without login; enforces page_home when logged in)
  rootRouter.get(['/schedule', '/desktop', '/index_desktop.php'], enforceLoggedInPermission('page_home'), async (req, res) => {
    if (redirectIfWrongDevice(req, res, 'desktop', '/m_schedule')) return;
    await store.ensureSynced();
    const startMs = Date.now();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const canViewPrivate = Boolean(
      res.locals.currentUser && hasPermission(res.locals.currentUser.role, 'view_private_live_board')
    );
    const bucket30s = Math.floor(Date.now() / 30_000);
    const cacheKey = `vm:desktop:v${store.getContentVersion()}:${canViewPrivate ? 'priv' : 'pub'}:${today}:b${bucket30s}`;

    const vm = appCache.getOrSetSync(
      cacheKey,
      30_000,
      () => {
        const tomorrowDate = new Date(now.getTime() + 86400000);
        const tomorrowYmd = formatYMD(tomorrowDate);
        const nowTime = formatHMS(now);
        const currentDateThai = formatThaiDate(today, true, true);
        const currentVersion = store.getLatestVersion();

        const allData = store.getData();
        const { profileLookup } = getCachedProfileContext();
        const catMap = new Map(allData.event_categories.map((c) => [c.id, c]));
        const gcalSyncedIds = getGcalSyncedIdsPublicSet();
        const compactAdditionsMap = store.getCompactEventAdditions();

        const upcomingEvents = getActiveUpcomingEvents(today, nowTime, canViewPrivate).map((ev) => {
          const actor = profileLookup.resolveActor(ev.created_by);
          const rawUpdatedBy = String(ev.updated_by || '').trim();
          const updater = rawUpdatedBy ? profileLookup.resolveActor(rawUpdatedBy) : { fullName: '', avatar: '' };
          const isGcalSynced = Boolean(ev.google_calendar_event_id || ev.synced === 1 || gcalSyncedIds.has(ev.id));
          const attachments = buildEventAttachmentItems(ev);
          const primaryFile = attachments[0] || null;
          const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
          const categoryName = cat?.name || 'ทั่วไป';
          const categoryColor = cat?.color || getMobileCategoryColor(categoryName);
          const tf = formatTimeHM(ev.time_from);
          const tt = formatTimeHM(ev.time_to);
          const timeStr = tf ? (tt && tt !== tf ? `${tf} – ${tt} น.` : `${tf} น.`) : '—';
          const compactAdd = compactAdditionsMap[String(ev.id)];
          const compactSubItems = Array.isArray(compactAdd?.sub_items) ? compactAdd.sub_items : [];
          return {
            ...ev,
            coordinator_name: canViewPrivate ? (ev.coordinator_name || '') : '',
            coordinator_phone: canViewPrivate ? (ev.coordinator_phone || '') : '',
            description: stripPostponeNoticeFromDescription(ev.description),
            attachments,
            file_url: primaryFile ? primaryFile.file_url : getUploadUrl(ev.file_name),
            created_by_name: actor.fullName || ev.created_by || '',
            created_by_avatar: actor.avatar || '',
            updated_by_name: rawUpdatedBy ? (updater.fullName || rawUpdatedBy) : '',
            updated_by_avatar: rawUpdatedBy ? (updater.avatar || '') : '',
            gcal_synced: isGcalSynced,
            category_name: categoryName,
            category_color: categoryColor,
            timeFromShort: tf || '—',
            timeToShort: tt || '',
            timeStr,
            compact_sub_items: compactSubItems,
            compact_operator_override: (compactAdd?.operator_override || '').trim(),
            compact_note_override: (compactAdd?.note_override || '').trim(),
          };
        });
        const totalEvents = upcomingEvents.filter((ev) => ev.date === today).length;
        const completedEvents = getCompletedTodayCount(today, nowTime, canViewPrivate);
        const ongoingEventsCount = upcomingEvents.filter(
          (ev) => ev.date === today && Boolean(ev.time_from && ev.time_from <= nowTime) && (!ev.time_to || ev.time_to >= nowTime)
        ).length;

        const thaiHolidays = { ...MOBILE_THAI_HOLIDAYS_FALLBACK };
        for (const [d, info] of Object.entries(allData.thai_holidays || {})) {
          if (info && info.holiday_name) thaiHolidays[d] = info.holiday_name;
        }

        const groupedMap = new Map();
        for (const ev of upcomingEvents) {
          const key = ev.date || 'no-date';
          if (!groupedMap.has(key)) groupedMap.set(key, []);
          groupedMap.get(key).push(ev);
        }

        const groupedEvents = Array.from(groupedMap.entries()).map(([date, evs]) => {
          const dateParts = date.split('-').map(Number);
          const hasValidParts = dateParts.length === 3 && !Number.isNaN(dateParts[0]) && !Number.isNaN(dateParts[1]) && !Number.isNaN(dateParts[2]);
          return {
            date,
            formattedDate: formatThaiDate(date, true, true),
            dayNum: hasValidParts ? dateParts[2] : null,
            shortMonth: hasValidParts ? (THAI_MONTHS_SHORT[dateParts[1] - 1] || '') : '',
            isToday: date === today,
            isTomorrow: date === tomorrowYmd,
            holidayName: thaiHolidays[date] || '',
            events: evs.map((ev) => {
              const primaryAtt = ev.attachments[0] || null;
              const realSize = primaryAtt ? primaryAtt.file_size : getRealFileSize(ev.file_name);
              const effectiveSize = realSize ?? ev.file_size;
              return {
                ...ev,
                real_file_size: effectiveSize,
                isPast: date === today && Boolean(ev.time_from && ev.time_from <= nowTime),
                fileIcon: primaryAtt ? primaryAtt.file_icon : getFileIcon(ev.file_name),
                formattedFileSize: primaryAtt ? primaryAtt.formatted_size : thai.formatFileSize(effectiveSize),
                gcal_synced: Boolean(ev.gcal_synced || ev.google_calendar_event_id || ev.synced === 1 || gcalSyncedIds.has(ev.id)),
              };
            }),
          };
        });

        const calYear = now.getFullYear();
        const calMonth = now.getMonth() + 1;
        const calPrefix = `${calYear}-${String(calMonth).padStart(2, '0')}`;
        const calTotalDays = new Date(calYear, calMonth, 0).getDate();
        const calFirstDow = new Date(calYear, calMonth - 1, 1).getDay();
        const upcomingCountByDate = new Map();
        for (const ev of upcomingEvents) {
          if (ev.date) {
            upcomingCountByDate.set(ev.date, (upcomingCountByDate.get(ev.date) || 0) + 1);
          }
        }
        const calDays = Array.from({ length: calTotalDays }, (_, idx) => {
          const day = idx + 1;
          const dateStr = `${calPrefix}-${String(day).padStart(2, '0')}`;
          const dow = new Date(calYear, calMonth - 1, day).getDay();
          return {
            day,
            date: dateStr,
            dow,
            isToday: dateStr === today,
            isPast: dateStr < today,
            holidayName: thaiHolidays[dateStr] || '',
            eventCount: upcomingCountByDate.get(dateStr) || 0,
          };
        });
        const miniCalendar = {
          year: calYear,
          yearBE: calYear + 543,
          month: calMonth,
          thaiMonthName: THAI_MONTHS_FULL[calMonth - 1] || '',
          firstDayOfWeek: calFirstDow,
          days: calDays,
        };

        const leaves = getActiveLeaves(today)
          .filter((lv) => canViewPrivate || lv.status_category === 'travel')
          .map((lv) => ({
            ...lv,
            dateRangeLabel: formatLeaveDateRange(lv.start_datetime, lv.end_datetime),
          }));
        const leaveOnlyCount = canViewPrivate ? leaves.filter((l) => l.status_category === 'leave').length : 0;
        const travelOnlyCount = leaves.filter((l) => l.status_category === 'travel').length;

        return {
          currentDateThai,
          currentVersion,
          totalEvents,
          completedEvents,
          ongoingEventsCount,
          todayYmd: today,
          tomorrowYmd,
          groupedEvents,
          upcomingEvents,
          categories: allData.event_categories,
          miniCalendar,
          leaveCount: leaves.length,
          leaveOnlyCount,
          travelOnlyCount,
          initialLeaves: leaves,
          currentYear: now.getFullYear(),
          nodeVersion: process.version,
        };
      },
      { tags: [CACHE_TAGS.PUBLIC_VIEWS, CACHE_TAGS.EVENTS, CACHE_TAGS.PERSONNEL] }
    );

    const generationTime = ((Date.now() - startMs) / 1000).toFixed(3);
    await renderModuleView(req, res, 'index_desktop', {
      ...vm,
      currentUser: res.locals.currentUser,
      generationTime,
    });
  });

  // Official A4 Government Briefing & 7-Day Compact Report
  rootRouter.get(['/report', '/report.php'], requireAnyPermission('view_report', 'view_report_compact'), async (req, res) => {
    const startMs = Date.now();
    const currentUser = res.locals.currentUser;
    const compactOnlyUser = Boolean(currentUser && currentUser.report_compact_only);
    const roleCanStandard = Boolean(currentUser && hasPermission(currentUser.role, 'view_report'));
    const roleCanCompact = Boolean(currentUser && hasPermission(currentUser.role, 'view_report_compact'));
    const canViewStandardReport = roleCanStandard && !compactOnlyUser;
    const canViewCompactReport = roleCanCompact;
    if (!canViewStandardReport && !canViewCompactReport) {
      req.session.error = 'บัญชีของคุณไม่มีสิทธิ์เข้าถึงรูปแบบรายงานที่เปิดใช้งานในขณะนี้';
      const fallback = hasPermission(currentUser?.role, 'view_dashboard')
        ? appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_dashboard' : '/dashboard')
        : isEffectiveMobile(req)
          ? '/m_schedule'
          : '/schedule';
      res.redirect(fallback);
      return;
    }
    const canViewPrivate = Boolean(currentUser && hasPermission(currentUser.role, 'view_private_live_board'));
    await store.ensureSynced();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowTime = formatHMS(now);
    const range = String(req.query.range || 'upcoming');
    const schedCfg = typeof getScheduleSettings === 'function' ? getScheduleSettings() : {};
    const defaultReportFmt = schedCfg.default_report_format === 'compact' ? 'compact' : 'standard';
    const requestedCompact = String(req.query.format || defaultReportFmt).toLowerCase() === 'compact';
    const reportFormat =
      canViewStandardReport && canViewCompactReport
        ? (requestedCompact ? 'compact' : 'standard')
        : canViewCompactReport
          ? 'compact'
          : 'standard';
    const defaultExec = String(schedCfg.default_executive_name || 'นายวิชิต สุทธโส').trim() || 'นายวิชิต สุทธโส';
    const executiveName = String(req.query.executive || defaultExec).trim() || defaultExec;
    const fromQuery = String(req.query.from || '').trim();
    const toQuery = String(req.query.to || '').trim();
    const deptFilter = String(req.query.department || '').trim();
    const catFilter = req.query.category_id ? Number(req.query.category_id) : 0;
    const statusFilter = String(req.query.status || '').trim();

    const plusDays = (days) => {
      const d = new Date(now.getTime() + days * 86400000);
      return formatYMD(d);
    };

    const addDaysYmd = (baseYmd, offsetDays) => {
      const m = baseYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return baseYmd;
      const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offsetDays));
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    };

    const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const dowToday = todayUtc.getUTCDay();
    const diffToMon = dowToday === 0 ? -6 : 1 - dowToday;
    const currentWeekMonday = addDaysYmd(today, diffToMon);

    let fromDate = '';
    let toDate = '';
    let rangeTitle = 'กำหนดการปฏิบัติงานทั้งหมดที่กำลังจะมาถึง';
    let compactDayCount = 7;

    if (reportFormat === 'compact') {
      const defCompactDays = Math.min(30, Math.max(1, Number(schedCfg.default_compact_days) || 7));
      fromDate = /^\d{4}-\d{2}-\d{2}$/.test(fromQuery) ? fromQuery : today;
      const defaultCompactTo = addDaysYmd(fromDate, defCompactDays - 1);
      const rawTo = /^\d{4}-\d{2}-\d{2}$/.test(toQuery) ? toQuery : defaultCompactTo;
      const parseUtcMs = (ymd) => {
        const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : 0;
      };
      const rawDiffDays = Math.round((parseUtcMs(rawTo) - parseUtcMs(fromDate)) / 86400000);
      compactDayCount = rawDiffDays >= 0 ? Math.min(90, rawDiffDays + 1) : 1;
      toDate = addDaysYmd(fromDate, compactDayCount - 1);
      rangeTitle = `เวอร์ชั่นย่อ ${compactDayCount} วัน (${formatThaiDate(fromDate, false, false)} – ${formatThaiDate(toDate, false, true)})`;
    } else if (range === 'today') {
      fromDate = today;
      toDate = today;
      rangeTitle = `วาระงานประจำวันที่ ${formatThaiDate(today, true, true)}`;
    } else if (range === 'week') {
      fromDate = today;
      toDate = plusDays(7);
      rangeTitle = `วาระงานรายสัปดาห์ (${formatThaiDate(fromDate, false, false)} – ${formatThaiDate(toDate, false, true)})`;
    } else if (range === 'month') {
      fromDate = `${today.slice(0, 7)}-01`;
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      toDate = `${today.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;
      rangeTitle = `แผนปฏิบัติงานประจำเดือน ${THAI_MONTHS_FULL[now.getMonth()]} พ.ศ. ${now.getFullYear() + 543}`;
    } else if (range === 'custom') {
      fromDate = fromQuery || today;
      toDate = toQuery || plusDays(30);
      rangeTitle = `รายงานวาระงานระหว่างวันที่ ${formatThaiDate(fromDate, false, false)} ถึง ${formatThaiDate(toDate, false, true)}`;
    } else if (range === 'upcoming') {
      fromDate = today;
    }

    const catMap = new Map(data.event_categories.map((c) => [c.id, c]));
    const reportEvents = data.events
      .filter((ev) => {
        if (ev.is_deleted) return false;
        if (!canViewPrivate && isPublicEventPrivate(ev)) return false;
        if (fromDate && (!ev.date || ev.date < fromDate)) return false;
        if (toDate && (!ev.date || ev.date > toDate)) return false;
        if (reportFormat === 'compact') {
          if (!ev.date) return false;
          const cutoffTime = ev.time_to || ev.time_from;
          if (!fromQuery && !toQuery && ev.date === today && cutoffTime && cutoffTime < nowTime) return false;
        }
        if (deptFilter && ev.department !== deptFilter) return false;
        if (catFilter && ev.category_id !== catFilter) return false;
        if (statusFilter && ev.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time_from || '').localeCompare(b.time_from || ''))
      .map((ev) => {
        const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
        return {
          ...ev,
          coordinator_name: canViewPrivate ? (ev.coordinator_name || '') : '',
          coordinator_phone: canViewPrivate ? (ev.coordinator_phone || '') : '',
          thaiDate: ev.date ? formatThaiDate(ev.date, false, true) : 'ยังไม่กำหนด',
          timeLabel: `${formatTimeHM(ev.time_from)} – ${formatTimeHM(ev.time_to)} น.`,
          categoryName: cat?.name || 'ทั่วไป',
        };
      });

    const DAY_BANNER_COLORS = {
      0: '#fca5a5',
      1: '#fff200',
      2: '#ff9ec6',
      3: '#78f078',
      4: '#f5b07e',
      5: '#cbe6ff',
      6: '#d8b4fe',
    };

    const resolveCompactOperators = createCompactOperatorResolver(data);
    const compactStart = /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : today;
    const additionsMap = store.getCompactEventAdditions();
    const compactDays = Array.from({ length: compactDayCount }, (_, offset) => {
      const ymd = addDaysYmd(compactStart, offset);
      const [yy, mm, dd] = ymd.split('-').map(Number);
      const dow = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
      const isWeekend = dow === 0 || dow === 6;
      const isPublicHoliday = Boolean(data.thai_holidays?.[ymd] || MOBILE_THAI_HOLIDAYS_FALLBACK[ymd]);
      const isHoliday = isWeekend || isPublicHoliday;
      const dayEvents = reportEvents
        .filter((ev) => ev.date === ymd)
        .map((ev) => {
          const tf = ev.time_from ? formatTimeHM(ev.time_from) : '';
          const timeCompact = tf && tf !== '--:--' ? `${tf.replace(':', '.')} น.` : '-';
          const defaultOperatorDisplay = resolveCompactOperators(ev.description);
          let defaultNoteDisplay = '-';
          if (ev.status === 'ยกเลิก') {
            defaultNoteDisplay = ev.cancel_reason ? `ยกเลิก (${ev.cancel_reason})` : 'ยกเลิก';
          } else if (ev.status === 'เลื่อน') {
            const extraNotes = [
              ev.postpone_location ? `สถานที่: ${ev.postpone_location}` : '',
              ev.postpone_description ? `ผู้ปฏิบัติ: ${ev.postpone_description}` : '',
              ev.postpone_chairman ? `ประธาน: ${ev.postpone_chairman}` : '',
            ].filter(Boolean);
            const extraSuffix = extraNotes.length ? (ev.postpone_date ? ` / ${extraNotes.join(' / ')}` : extraNotes.join(' / ')) : '';
            defaultNoteDisplay = ev.postpone_date
              ? `เลื่อน (${formatThaiShortDate(ev.postpone_date)}${extraSuffix})`
              : extraSuffix
                ? `เลื่อน (${extraSuffix})`
                : 'เลื่อน';
          }
          const rawAction = String(ev.Dress || '').trim();
          const actionDisplay = rawAction
            ? rawAction
                .replace(/\s*(\([^)]+\))/g, '\n$1')
                .replace(/^\n+/, '')
                .trim()
            : '-';

          const addition = additionsMap[String(ev.id)];
          const subItems = Array.isArray(addition?.sub_items) ? addition.sub_items : [];
          const beforeLines = subItems
            .filter((s) => s.placement !== 'after')
            .map((s) => ({
              time_display: s.time_display || '-',
              title: s.title,
              isMain: false,
            }));
          const afterLines = subItems
            .filter((s) => s.placement === 'after')
            .map((s) => ({
              time_display: s.time_display || '-',
              title: s.title,
              isMain: false,
            }));
          const compactLines = [
            ...beforeLines,
            { time_display: timeCompact, title: ev.title, isMain: true },
            ...afterLines,
          ];
          const operatorDisplay = (addition?.operator_override || '').trim() || defaultOperatorDisplay;
          const noteDisplay = (addition?.note_override || '').trim() || defaultNoteDisplay;

          return {
            ...ev,
            timeCompact,
            defaultOperatorDisplay,
            defaultNoteDisplay,
            operatorDisplay,
            actionDisplay,
            noteDisplay,
            compactLines,
            hasAdditions: subItems.length > 0 || Boolean((addition?.operator_override || '').trim()) || Boolean((addition?.note_override || '').trim()),
            additionCount: subItems.length,
          };
        });
      const customTasksForDay = store.getCompactCustomTasks().filter((t) => t.date === ymd);
      const customEventItems = customTasksForDay.map((ct) => ({
        id: 900000 + Number(ct.id),
        title: ct.title,
        timeCompact: ct.time_display || '09.30 น.',
        defaultOperatorDisplay: ct.operator || 'ฝ่ายป้องกันฯ',
        defaultNoteDisplay: ct.note || '-',
        operatorDisplay: ct.operator || 'ฝ่ายป้องกันฯ',
        location: ct.location || '-',
        actionDisplay: ct.action || '-',
        noteDisplay: ct.note || '-',
        compactLines: [{ time_display: ct.time_display || '09.30 น.', title: ct.title, isMain: true }],
        hasAdditions: false,
        additionCount: 0,
        isCustomCompactTask: true,
        customTaskId: ct.id,
      }));

      const combinedDayEvents = [...dayEvents, ...customEventItems];
      if (isHoliday && combinedDayEvents.length === 0) {
        return null;
      }
      return {
        date: ymd,
        thaiDateFull: formatThaiDate(ymd, true, false),
        bannerBg: DAY_BANNER_COLORS[dow] || '#e2e8f0',
        events: combinedDayEvents,
      };
    }).filter(Boolean);

    const activeLeaves = getActiveLeaves(today)
      .filter((lv) => canViewPrivate || lv.status_category === 'travel')
      .map((lv) => ({
        ...lv,
        startLabel: formatThaiDate((lv.start_datetime || '').slice(0, 10), false, false),
        endLabel: formatThaiDate((lv.end_datetime || '').slice(0, 10), false, true),
      }));
    const activeLeaveRecords = canViewPrivate ? activeLeaves.filter((lv) => lv.status_category === 'leave') : [];
    const activeTravelRecords = activeLeaves.filter((lv) => lv.status_category === 'travel');

    await renderModuleView(req, res, 'report', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      currentYear: now.getFullYear(),
      currentYearBE: now.getFullYear() + 543,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
      today,
      currentWeekMonday,
      reportFormat,
      compactOnlyUser,
      canViewStandardReport,
      canViewCompactReport,
      compactDayCount,
      executiveName,
      compactDays,
      compactCustomTasks: store.getCompactCustomTasks(),
      compactEventAdditions: additionsMap,
      mysqlConnected: store.getMysqlStatus().connected,
      range,
      fromDate,
      toDate,
      deptFilter,
      catFilter,
      statusFilter,
      rangeTitle,
      reportEvents,
      activeLeaves,
      activeLeaveRecords,
      activeTravelRecords,
      departments: data.department_options,
      categories: data.event_categories,
    });
  });

  // Legacy /mobile redirect -> /m_schedule
  rootRouter.get('/mobile', (req, res) => {
    const qsIndex = req.originalUrl.indexOf('?');
    const qs = qsIndex !== -1 ? req.originalUrl.slice(qsIndex) : '';
    const targetBase = isEffectiveMobile(req) ? '/m_schedule' : '/schedule';
    res.redirect(301, `${targetBase}${qs}`);
  });

  // Mobile public schedule view (Public - remains accessible without login; enforces page_home when logged in)
  rootRouter.get(['/m_schedule', '/index_mobile.php'], enforceLoggedInPermission('page_home'), async (req, res) => {
    if (redirectIfWrongDevice(req, res, 'mobile', '/schedule')) return;
    await store.ensureSynced();
    const startMs = Date.now();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const bucket30s = Math.floor(Date.now() / 30_000);

    const reqCurrentUser = res.locals.currentUser || null;
    const reqIsLoggedIn = Boolean(reqCurrentUser);
    const reqUserRole = reqCurrentUser?.role;
    const reqCanViewStats = !reqIsLoggedIn || hasPermission(reqUserRole, 'view_stats');
    const reqCanViewOldEvents = reqIsLoggedIn && hasPermission(reqUserRole, 'view_old_events');
    const reqCanViewPrivateStats = reqIsLoggedIn && hasPermission(reqUserRole, 'view_private_live_board');
    const reqCanViewServerStatus = reqIsLoggedIn && hasPermission(reqUserRole, 'view_server_status');
    const reqCanManageDuty = reqIsLoggedIn && hasPermission(reqUserRole, 'manage_duty_status');
    const reqCanViewDashboard = reqIsLoggedIn && hasPermission(reqUserRole, 'view_dashboard');
    const accessScopeKey = `${!reqIsLoggedIn ? 'public' : (reqUserRole || 'user')}:${Number(reqCanViewStats)}:${Number(reqCanViewOldEvents)}:${Number(reqCanViewPrivateStats)}:${Number(reqCanViewServerStatus)}:${Number(reqCanManageDuty)}:${Number(reqCanViewDashboard)}`;
    const mobileCacheKey = `vm:mobile:v${store.getContentVersion()}:${today}:b${bucket30s}:${accessScopeKey}`;

    const cachedMobileVm = appCache.getOrSetSync(
      mobileCacheKey,
      30_000,
      () => {
        const data = store.getData();
        const nowTime = formatHMS(now);
        const nowSec = hmsToSeconds(nowTime) ?? 0;

        const currentDateThai = formatThaiDate(today, true, false);
        const currentVersion = store.getLatestVersion();
        const catMap = new Map(data.event_categories.map((c) => [c.id, c]));

        const categoriesList = data.event_categories.map((c) => ({
          id: c.id,
          name: c.name,
          color: c.color || getMobileCategoryColor(c.name),
          icon: resolveMobileCategoryIcon(c.icon, c.name),
        }));

        const calJsonData = {};
        const calEventItems = {};
        const validFutureOrTodayEvents = data.events
          .filter((ev) => {
            if (ev.is_deleted) return false;
            if (!reqCanViewPrivateStats && isPublicEventPrivate(ev)) return false;
            if (!ev.date || ev.date < today) return false;
            if (ev.status === 'ยกเลิก' || ev.status === 'เลื่อน') return false;
            return true;
          })
          .sort((a, b) => {
            const da = a.date || '';
            const db = b.date || '';
            if (da !== db) return da.localeCompare(db);
            return (a.time_from || '').localeCompare(b.time_from || '');
          });

        for (const ev of validFutureOrTodayEvents) {
          if (!ev.date) continue;
          if (ev.date === today) {
            const fromSec = hmsToSeconds(ev.time_from);
            const endSec = hmsToSeconds(ev.time_to);
            const isOvernight = fromSec !== null && endSec !== null && endSec < fromSec;
            if (!isOvernight && endSec !== null && nowSec > endSec) {
              continue;
            }
          }
          const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
          const catName = cat?.name || 'อื่นๆ';
          const color = cat?.color || getMobileCategoryColor(catName);
          if (!calJsonData[ev.date]) calJsonData[ev.date] = [];
          calJsonData[ev.date].push(color);
          if (!calEventItems[ev.date]) calEventItems[ev.date] = [];
          calEventItems[ev.date].push({
            color,
            timeFrom: ev.time_from || '',
            timeTo: ev.time_to || '',
          });
        }

        const upcomingEventsRaw = validFutureOrTodayEvents.filter((ev) => {
          if (ev.date !== today) return true;
          const endSec = hmsToSeconds(ev.time_to);
          if (endSec === null) return true;
          return nowSec <= endSec + 600;
        });

        const totalEvents = validFutureOrTodayEvents.filter((ev) => {
          if (ev.date !== today) return false;
          const endSec = hmsToSeconds(ev.time_to);
          return endSec === null || endSec > nowSec;
        }).length;
        const completedEvents = getCompletedTodayCount(today, nowTime, reqCanViewPrivateStats);

        const todayEventsCount = upcomingEventsRaw.filter((e) => e.date === today).length;
        const futureEventsCount = upcomingEventsRaw.filter((e) => (e.date || '') > today).length;
        const upcomingCnt = futureEventsCount;

        const allPersons = data.responsible_persons || [];
        const { profileLookup: mobileProfileLookup, personById } = getCachedProfileContext();

        const ceremonialTeamsList = store.getCeremonialTeams().filter((t) => t.is_active !== false);
        const observanceGroups = ceremonialTeamsList.map((team, idx) => {
          const memberItems = (team.member_ids || [])
            .map((mid) => personById.get(Number(mid)))
            .filter((p) => Boolean(p && !p.is_transferred))
            .map((p) => {
              const displayName = mobileProfileLookup.resolvePersonName(p) || p.name;
              const avatar = mobileProfileLookup.resolvePersonAvatar(p).avatar;
              return {
                name: displayName,
                shortName: p.name,
                initials: Array.from(displayName).slice(0, 1).join('').toUpperCase(),
                avatar,
                position: getEffectivePersonPosition(p),
              };
            })
            .sort((a, b) => {
              const ra = getPersonHeadSortRank({ name: a.shortName, position: a.position });
              const rb = getPersonHeadSortRank({ name: b.shortName, position: b.position });
              if (ra !== rb) return ra - rb;
              return a.name.localeCompare(b.name, 'th');
            });

          return {
            id: team.id || idx + 1,
            uid: `obs-team-${team.id || idx + 1}`,
            name: team.name,
            persons: memberItems,
          };
        });

        const compactAdditionsMap = store.getCompactEventAdditions();
        const mobileTagResolver = createAssigneeTagResolver(data, {
          ceremonialTeams: ceremonialTeamsList,
          profileLookup: mobileProfileLookup,
          includeConflicts: true,
        });

        const groupMapByDate = new Map();
        for (const ev of upcomingEventsRaw) {
          const evDate = ev.date || '';
          const isToday = evDate === today;
          const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
          const catName = cat?.name || 'อื่นๆ';
          const catColor = cat?.color || getMobileCategoryColor(catName);
          const catIcon = resolveMobileCategoryIcon(cat?.icon, catName);

          const tFrom = ev.time_from || '';
          const tTo = ev.time_to || '';
          const fromSec = hmsToSeconds(tFrom);
          const toSec = hmsToSeconds(tTo);

          let statusState = '';
          let countdownLabel = '';
          let fireLevel = 0;
          if (isToday && fromSec !== null) {
            if (nowSec < fromSec) {
              const diffSec = fromSec - nowSec;
              const diffMin = diffSec / 60;
              const hrs = Math.floor(diffSec / 3600);
              const mins = Math.floor((diffSec % 3600) / 60);
              countdownLabel = hrs > 0 ? `จะเริ่มในอีก ${hrs} ชม. ${mins} นาที` : `จะเริ่มในอีก ${mins} นาที`;
              statusState = 'upcoming';
              if (diffMin <= 5) fireLevel = 5;
              else if (diffMin <= 20) fireLevel = 4;
              else if (diffMin <= 45) fireLevel = 3;
              else if (diffMin <= 90) fireLevel = 2;
              else if (diffMin <= 180) fireLevel = 1;
              else fireLevel = 0;
            } else if (toSec !== null && nowSec >= fromSec && nowSec <= toSec) {
              statusState = 'ongoing';
            } else if (toSec !== null && nowSec > toSec) {
              statusState = 'done';
            }
          }

          const { hasDirector, tagItems } = mobileTagResolver.buildEventTagItems(ev);
          const compactAdd = compactAdditionsMap[String(ev.id)];
          const compactSubItems = Array.isArray(compactAdd?.sub_items) ? compactAdd.sub_items : [];

          const attachments = buildEventAttachmentItems(ev);
          const primaryAtt = attachments[0] || null;
          const displayFileName = primaryAtt ? primaryAtt.file_display_name : getUploadDisplayName(ev.file_name);
          const ext = primaryAtt
            ? primaryAtt.file_ext
            : displayFileName && displayFileName.includes('.')
              ? (displayFileName.split('.').pop() || '').toUpperCase()
              : '';

          if (!groupMapByDate.has(evDate)) {
            groupMapByDate.set(evDate, {
              date: evDate,
              thaiDateFull: formatThaiDate(evDate, true, false),
              isToday,
              events: [],
            });
          }
          groupMapByDate.get(evDate).events.push({
            id: ev.id,
            title: ev.title,
            date: evDate,
            thaiDateFull: formatThaiDate(evDate, true, true),
            status: ev.status || 'ปกติ',
            description: stripPostponeNoticeFromDescription(ev.description),
            timeFromShort: tFrom ? formatTimeHM(tFrom) : '00:00',
            timeToShort: tTo ? formatTimeHM(tTo) : '',
            fmtTimeFrom: tFrom ? `${formatTimeHM(tFrom)} น.` : '—',
            fmtTimeTo: tTo ? `${formatTimeHM(tTo)} น.` : '',
            location: ev.location || '',
            Dress: ev.Dress || '',
            department: ev.department || '',
            chairman: ev.chairman || '',
            coordinator_name: reqCanViewPrivateStats ? (ev.coordinator_name || '') : '',
            coordinator_phone: reqCanViewPrivateStats ? (ev.coordinator_phone || '') : '',
            file_name: primaryAtt ? primaryAtt.file_name : ev.file_name,
            fileExt: ext || 'FILE',
            fileIcon: getMobileFileIcon(displayFileName),
            attachments,
            catName,
            catColor,
            catIcon,
            statusState,
            countdownLabel,
            fireLevel,
            hasDirector,
            tagItems,
            compact_sub_items: compactSubItems,
            compact_operator_override: (compactAdd?.operator_override || '').trim(),
            compact_note_override: (compactAdd?.note_override || '').trim(),
          });
        }

        const eventGroups = Array.from(groupMapByDate.values());
        const currentUser = res.locals.currentUser || null;
        const isLoggedIn = Boolean(currentUser);
        const userRole = currentUser?.role;
        const canViewStats = !isLoggedIn || hasPermission(userRole, 'view_stats');
        const canViewOldEvents = isLoggedIn && hasPermission(userRole, 'view_old_events');
        const canViewPrivateStats = isLoggedIn && hasPermission(userRole, 'view_private_live_board');
        const canViewServerStatus = isLoggedIn && hasPermission(userRole, 'view_server_status');
        const canManageDuty = isLoggedIn && hasPermission(userRole, 'manage_duty_status');
        const canViewDashboard = isLoggedIn && hasPermission(userRole, 'view_dashboard');

        const isPrivateEv = (ev) => {
          if (ev.is_private === true || ev.is_private === 1) return true;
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
        };

        const leaveData = getActiveLeaves(today)
          .filter((lv) => canViewPrivateStats || lv.status_category === 'travel')
          .map((lv) => {
            const startYmd = (lv.start_datetime || '').slice(0, 10);
            const endYmd = (lv.end_datetime || '').slice(0, 10);
            return {
              ...lv,
              leaveDays: countWorkdays(startYmd, endYmd),
              dateRangeLabel: formatLeaveDateRange(lv.start_datetime, lv.end_datetime),
            };
          });

        const thaiHolidays = { ...MOBILE_THAI_HOLIDAYS_FALLBACK };
        for (const [d, info] of Object.entries(data.thai_holidays)) {
          thaiHolidays[d] = info.holiday_name;
        }

        const canIncludeCompletedHistory = !isLoggedIn || canViewOldEvents;
        const isCompletedEv = (ev) => {
          if (ev.is_deleted || !ev.date) return false;
          if (ev.status === 'เลื่อน' || ev.status === 'ยกเลิก') return false;
          if (ev.date < today) return true;
          if (ev.date === today && ev.time_to && ev.time_to < nowTime) return true;
          return false;
        };

        const statsUpcomingEvents = upcomingEventsRaw.filter((ev) => canViewPrivateStats || !isPrivateEv(ev));
        const statsTodayEventsCount = statsUpcomingEvents.filter((ev) => ev.date === today).length;
        const statsFutureEventsCount = statsUpcomingEvents.filter((ev) => (ev.date || '') > today).length;
        const statsOngoingNowCount = statsUpcomingEvents.filter((ev) => {
          if (ev.date !== today) return false;
          const fromSec = hmsToSeconds(ev.time_from);
          const toSec = hmsToSeconds(ev.time_to);
          return fromSec !== null && nowSec >= fromSec && (toSec === null || nowSec <= toSec);
        }).length;
        const statsUpcomingLaterTodayCount = Math.max(0, statsTodayEventsCount - statsOngoingNowCount);
        const statsCompletedTodayCount = data.events.filter((ev) => {
          if (ev.is_deleted) return false;
          if (!canViewPrivateStats && isPrivateEv(ev)) return false;
          if (ev.date !== today) return false;
          if (ev.status === 'เลื่อน' || ev.status === 'ยกเลิก') return false;
          return Boolean(ev.time_to && ev.time_to < nowTime);
        }).length;

        const thisMonthPrefix = today.slice(0, 7);
        const thisYearPrefix = today.slice(0, 4);

        const completedAllEvents = canIncludeCompletedHistory
          ? data.events.filter((ev) => (canViewPrivateStats || !isPrivateEv(ev)) && isCompletedEv(ev))
          : [];
        const completedPastEventsCount = completedAllEvents.filter((ev) => (ev.date || '') < today).length;
        const completedAllCount = canIncludeCompletedHistory ? completedAllEvents.length : statsCompletedTodayCount;
        const completedThisMonthCount = canIncludeCompletedHistory
          ? completedAllEvents.filter((ev) => (ev.date || '').startsWith(thisMonthPrefix)).length
          : statsCompletedTodayCount;
        const completedThisYearCount = canIncludeCompletedHistory
          ? completedAllEvents.filter((ev) => (ev.date || '').startsWith(thisYearPrefix)).length
          : statsCompletedTodayCount;

        const combinedStatsMap = new Map();
        for (const ev of completedAllEvents) combinedStatsMap.set(ev.id, ev);
        for (const ev of statsUpcomingEvents) combinedStatsMap.set(ev.id, ev);
        const combinedStatsEvents = Array.from(combinedStatsMap.values());

        const buildCatBreakdown = (list) => {
          const m = new Map();
          for (const ev of list) {
            const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
            const name = cat?.name || 'อื่นๆ';
            const color = cat?.color || getMobileCategoryColor(name);
            const existing = m.get(name);
            if (existing) existing.count += 1;
            else m.set(name, { count: 1, color });
          }
          const total = list.length;
          return Array.from(m.entries())
            .sort((a, b) => b[1].count - a[1].count)
            .map(([name, info]) => ({
              name,
              count: info.count,
              color: info.color,
              pct: total > 0 ? Math.round((info.count / total) * 100) : 0,
            }));
        };

        const catBreakdownUpcoming = buildCatBreakdown(statsUpcomingEvents);
        const catBreakdownCompleted = buildCatBreakdown(completedAllEvents);
        const catBreakdownAll = buildCatBreakdown(combinedStatsEvents);
        const catBreakdown = canIncludeCompletedHistory && catBreakdownAll.length > 0 ? catBreakdownAll : catBreakdownUpcoming;
        const totalStatsEvCount = statsUpcomingEvents.length;

        const completedMonthMap = new Map();
        for (const ev of completedAllEvents) {
          if (!ev.date || ev.date.length < 7) continue;
          const ym = ev.date.slice(0, 7);
          completedMonthMap.set(ym, (completedMonthMap.get(ym) || 0) + 1);
        }
        const completedMonthlyRaw = Array.from(completedMonthMap.entries())
          .sort((a, b) => b[0].localeCompare(a[0]))
          .slice(0, 6);
        const maxCompletedMonth = Math.max(1, ...completedMonthlyRaw.map(([, c]) => c));
        const completedMonthlyRecent = completedMonthlyRaw.map(([ym, count]) => {
          const [yr, mo] = ym.split('-').map(Number);
          const mLabel = THAI_MONTHS_SHORT[(mo || 1) - 1] || '';
          const yrShort = yr ? String((yr + 543) % 100) : '';
          return {
            ym,
            label: `${mLabel} ${yrShort}`.trim(),
            count,
            pct: Math.round((count / maxCompletedMonth) * 100),
          };
        });

        const weekdayShortTh = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
        const next7End = formatYMD(new Date(now.getTime() + 6 * 86400000));
        const weekEventsCount = statsUpcomingEvents.filter((ev) => {
          const d = ev.date || '';
          return d >= today && d <= next7End;
        }).length;
        const monthUpcomingCount = statsUpcomingEvents.filter((ev) => (ev.date || '').startsWith(thisMonthPrefix)).length;

        const next7Days = Array.from({ length: 7 }, (_, idx) => {
          const dt = new Date(now.getTime() + idx * 86400000);
          const ymd = formatYMD(dt);
          const count = statsUpcomingEvents.filter((ev) => ev.date === ymd).length;
          const hName = thaiHolidays[ymd] || '';
          return {
            date: ymd,
            dayLabel: idx === 0 ? 'วันนี้' : weekdayShortTh[dt.getDay()],
            dayNum: dt.getDate(),
            isToday: idx === 0,
            isHoliday: Boolean(hName) || dt.getDay() === 0,
            holidayName: hName,
            count,
          };
        });

        let workforceStats = null;
        let periodStats = null;
        let historyStats = null;
        let systemHealthStats = null;

        if (isLoggedIn && canViewStats) {
          const individualStaff = allPersons.filter((p) => !isCollectivePersonName(p.name));
          const totalStaff = individualStaff.length;
          const awayNowIds = new Set();
          for (const lv of leaveData) {
            if (!lv.is_upcoming) {
              awayNowIds.add(Number(lv.id));
            }
          }
          const awayTotalNow = awayNowIds.size;
          const readyCount = Math.max(0, totalStaff - Math.min(totalStaff, awayTotalNow));
          workforceStats = {
            totalStaff,
            readyCount,
            awayTotal: leaveData.length,
            leaveCount: leaveData.filter((l) => l.status_category === 'leave').length,
            travelCount: leaveData.filter((l) => l.status_category === 'travel').length,
            readinessPct: totalStaff > 0 ? Math.round((readyCount / totalStaff) * 100) : 100,
          };

          const scopedEvents = data.events.filter((ev) => {
            if (ev.is_deleted) return false;
            if (!canViewPrivateStats && isPrivateEv(ev)) return false;
            if (!canViewOldEvents && (!ev.date || ev.date < today)) return false;
            return true;
          });

          const activeMonthEvents = scopedEvents.filter((ev) => (ev.date || '').startsWith(thisMonthPrefix));
          const activeYearEvents = scopedEvents.filter((ev) => (ev.date || '').startsWith(thisYearPrefix));
          let postponedCount = 0;
          let cancelledCount = 0;
          let completedTotal = 0;
          let ongoingOrUpcomingTotal = 0;
          for (const ev of scopedEvents) {
            if (ev.status === 'เลื่อน') postponedCount++;
            else if (ev.status === 'ยกเลิก') cancelledCount++;
            else if (ev.date && (ev.date < today || (ev.date === today && ev.time_to && ev.time_to < nowTime))) completedTotal++;
            else ongoingOrUpcomingTotal++;
          }

          const buildTopList = (getter) => {
            const mCount = new Map();
            const sourceList = canViewOldEvents ? scopedEvents : statsUpcomingEvents;
            for (const ev of sourceList) {
              if (ev.status === 'ยกเลิก') continue;
              const val = (getter(ev) || '').trim();
              if (!val || val === '-' || val === 'ไม่ระบุ') continue;
              mCount.set(val, (mCount.get(val) || 0) + 1);
            }
            const denom = Math.max(1, Array.from(mCount.values()).reduce((s, v) => s + v, 0));
            return Array.from(mCount.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5)
              .map(([name, count]) => ({
                name,
                count,
                pct: Math.round((count / denom) * 100),
              }));
          };

          periodStats = {
            thisMonthTotal: activeMonthEvents.length,
            thisYearTotal: activeYearEvents.length,
            allTotal: scopedEvents.length,
            completedTotal,
            ongoingOrUpcomingTotal,
            postponedCount,
            cancelledCount,
            privateUpcomingCount: canViewPrivateStats
              ? statsUpcomingEvents.filter((ev) => isPrivateEv(ev)).length
              : 0,
            topDepartments: buildTopList((ev) => ev.department || ''),
            topLocations: buildTopList((ev) => ev.location || ''),
            topChairmans: buildTopList((ev) => ev.chairman || ''),
          };

          if (canViewOldEvents) {
            const monthly6m = [];
            for (let i = 5; i >= 0; i--) {
              const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
              const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
              const label = `${THAI_MONTHS_SHORT[dt.getMonth()]}`;
              const monthEvs = scopedEvents.filter((ev) => (ev.date || '').startsWith(prefix));
              let mComp = 0;
              let mChg = 0;
              for (const ev of monthEvs) {
                if (ev.status === 'ยกเลิก' || ev.status === 'เลื่อน') mChg++;
                else if (ev.date && (ev.date < today || (ev.date === today && ev.time_to && ev.time_to < nowTime))) mComp++;
              }
              monthly6m.push({ label, total: monthEvs.length, completed: mComp, changed: mChg });
            }

            const wdCounts = [0, 0, 0, 0, 0, 0, 0];
            for (const ev of scopedEvents) {
              if (!ev.date || ev.status === 'ยกเลิก') continue;
              const pts = ev.date.split('-').map(Number);
              if (pts.length !== 3) continue;
              const dObj = new Date(pts[0], pts[1] - 1, pts[2]);
              if (!isNaN(dObj.getTime())) wdCounts[dObj.getDay()] += 1;
            }
            const weekdayDist = weekdayShortTh.map((label, idx) => ({ label, count: wdCounts[idx] }));
            const eligible = completedTotal + ongoingOrUpcomingTotal;
            historyStats = {
              monthly6m,
              weekdayDist,
              completionRatePct: eligible > 0 ? Math.round((completedTotal / eligible) * 100) : 0,
            };
          }

          if (canViewServerStatus) {
            const sysMetrics = getSystemResourceMetrics();
            const mysqlStatus = store.getMysqlStatus();
            const gcalStatus = getGoogleCalendarSyncStatus();
            const gcalTotal = gcalStatus.totalEvents || 0;
            const gcalSynced = gcalStatus.syncedEventsCount || 0;
            systemHealthStats = {
              serverMs: Math.max(1, Math.round(Date.now() - startMs)),
              cpuPercent: sysMetrics.cpuUsagePercent ?? sysMetrics.cpuLoad1 ?? 0,
              memPercent: sysMetrics.memPercent ?? 0,
              memUsed: sysMetrics.memUsedLabel || '',
              memTotal: sysMetrics.memTotalLabel || '',
              mysqlConnected: Boolean(mysqlStatus.connected),
              mysqlDatabase: mysqlStatus.database || 'Local Store',
              gcalConfigured: Boolean(gcalStatus.configured),
              gcalSynced,
              gcalTotal,
              gcalPending: gcalStatus.pendingEventsCount || 0,
              gcalSyncPct: gcalTotal > 0 ? Math.round((gcalSynced / gcalTotal) * 100) : 0,
              lineAutoNotify: Boolean(data.integration_settings?.line_auto_notify),
            };
          }
        }

        const thaiMonthsFull = Array.from({ length: 12 }, (_, idx) => THAI_MONTHS_FULL[idx] || '');
        const serverMs = Math.max(1, Math.round(Date.now() - startMs));
        if (systemHealthStats) {
          systemHealthStats.serverMs = serverMs;
        }

        const mobileStats = {
          accessTier: !isLoggedIn ? 'public' : (currentUser?.role || 'user'),
          permissions: {
            isLoggedIn,
            canViewStats,
            canViewOldEvents,
            canIncludeCompletedHistory,
            canViewPrivateStats,
            canViewServerStatus,
            canManageDuty,
            canViewDashboard,
          },
          publicSummary: {
            todayCount: statsTodayEventsCount,
            ongoingNowCount: statsOngoingNowCount,
            upcomingLaterTodayCount: statsUpcomingLaterTodayCount,
            completedTodayCount: statsCompletedTodayCount,
            completedPastCount: completedPastEventsCount,
            completedAllCount,
            completedThisMonthCount,
            completedThisYearCount,
            completedMonthlyRecent,
            futureCount: statsFutureEventsCount,
            weekCount: weekEventsCount,
            monthUpcomingCount,
            totalUpcomingCount: totalStatsEvCount,
            totalCombinedCount: combinedStatsEvents.length,
            ceremonialTeamsCount: ceremonialTeamsList.length,
            ceremonialMembersCount: observanceGroups.reduce((s, g) => s + g.persons.length, 0),
            next7Days,
          },
          catScopes: {
            all: { total: combinedStatsEvents.length, items: catBreakdownAll },
            completed: { total: completedAllEvents.length, items: catBreakdownCompleted },
            upcoming: { total: statsUpcomingEvents.length, items: catBreakdownUpcoming },
          },
          workforce: workforceStats,
          period: periodStats,
          history: historyStats,
          systemHealth: systemHealthStats,
        };

        return {
          currentVersion,
          currentDateThai,
          currentYear: now.getFullYear(),
          currentYearBE: now.getFullYear() + 543,
          totalEvents,
          completedEvents,
          upcomingCnt,
          todayEventsCount,
          futureEventsCount,
          upcomingEvents: upcomingEventsRaw,
          eventGroups,
          observanceGroups,
          catBreakdown,
          leaveData,
          calJsonData,
          calEventItems,
          categoriesList,
          thaiMonthsFull,
          thaiHolidays,
          mobileStats,
        };
      },
      { tags: [CACHE_TAGS.PUBLIC_VIEWS, CACHE_TAGS.EVENTS, CACHE_TAGS.PERSONNEL] }
    );

    const smartNotifCount = buildNotificationsFeed(null, { includePrivate: reqCanViewPrivateStats }).alerts.length;
    const elapsedMs = Math.max(1, Date.now() - startMs);
    const generationTime = (elapsedMs / 1000).toFixed(3);

    await renderModuleView(req, res, 'index_mobile', {
      ...cachedMobileVm,
      smartNotifCount,
      serverMs: reqCanViewServerStatus ? elapsedMs : null,
      generationTime,
    });
  });

  // Calendar view
  rootRouter.get(['/calendar', '/calendar.php'], enforceLoggedInPermission('page_calendar'), async (req, res) => {
    const startMs = Date.now();
    const now = getBangkokNow();
    const todayStr = formatYMD(now);
    const todayMonth = now.getMonth() + 1;
    const todayYear = now.getFullYear();
    const canViewPrivate = Boolean(
      res.locals.currentUser && hasPermission(res.locals.currentUser.role, 'view_private_live_board')
    );

    let month = parseInt(String(req.query.month || todayMonth), 10);
    let year = parseInt(String(req.query.year || todayYear), 10);
    if (isNaN(month) || month < 1 || month > 12) month = todayMonth;
    if (isNaN(year) || year < 1970 || year > 2100) year = todayYear;

    const bucket60s = Math.floor(Date.now() / 60_000);
    const calKey = `vm:calendar:v${store.getContentVersion()}:${canViewPrivate ? 'priv' : 'pub'}:${year}-${month}:${todayStr}:b${bucket60s}`;

    const calVm = appCache.getOrSetSync(
      calKey,
      60_000,
      () => {
        const data = store.getData();
        let prevMonth = month - 1;
        let prevYear = year;
        if (prevMonth < 1) {
          prevMonth = 12;
          prevYear -= 1;
        }
        let nextMonth = month + 1;
        let nextYear = year;
        if (nextMonth > 12) {
          nextMonth = 1;
          nextYear += 1;
        }

        const totalDays = new Date(year, month, 0).getDate();
        const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
        const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
        const catMap = new Map(data.event_categories.map((c) => [c.id, c]));

        const eventsByDate = {};
        for (const ev of data.events) {
          if (ev.is_deleted) continue;
          if (!canViewPrivate && isPublicEventPrivate(ev)) continue;
          if (!ev.date || !ev.date.startsWith(monthPrefix)) continue;
          if (ev.status === 'ยกเลิก' || ev.status === 'เลื่อน') continue;
          const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
          if (!eventsByDate[ev.date]) eventsByDate[ev.date] = [];
          eventsByDate[ev.date].push({
            ...ev,
            coordinator_name: canViewPrivate ? (ev.coordinator_name || '') : '',
            coordinator_phone: canViewPrivate ? (ev.coordinator_phone || '') : '',
            category_name: cat?.name || 'ทั่วไป',
            category_color: cat?.color || '#1e6fd9',
          });
        }

        const monthHolidays = {};
        for (const [d, info] of Object.entries(data.thai_holidays)) {
          if (d.startsWith(monthPrefix)) {
            monthHolidays[d] = { name: info.holiday_name };
          }
        }

        const cells = [];
        for (let day = 1; day <= totalDays; day++) {
          const dateStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
          const dow = new Date(year, month - 1, day).getDay();
          const holiday = monthHolidays[dateStr] || null;
          const dayEvents = eventsByDate[dateStr] || [];
          const clickable = dayEvents.length > 0 || Boolean(holiday);
          const classes = ['cal-cell'];
          if (dateStr === todayStr) classes.push('today');
          else if (dateStr < todayStr) classes.push('past');
          if (dow === 0) classes.push('sunday');
          if (dow === 6) classes.push('saturday');
          if (holiday) classes.push('holiday');
          if (clickable) classes.push('clickable');
          cells.push({ day, date: dateStr, classes, clickable, holiday, events: dayEvents });
        }

        const totalEventsMonth = Object.values(eventsByDate).reduce((sum, arr) => sum + arr.length, 0);
        const daysWithEvents = Object.keys(eventsByDate).length;
        const holidaysThisMonth = Object.keys(monthHolidays).length;

        const upcomingSlice = getActiveUpcomingEvents(todayStr, formatHMS(now), canViewPrivate)
          .slice(0, 5)
          .map((ev) => {
            const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
            const parts = (ev.date || '').split('-');
            const mIdx = Number(parts[1] || 1) - 1;
            return {
              ...ev,
              coordinator_name: canViewPrivate ? (ev.coordinator_name || '') : '',
              coordinator_phone: canViewPrivate ? (ev.coordinator_phone || '') : '',
              category_color: cat?.color || '#1e6fd9',
              dayNum: Number(parts[2] || 1),
              shortMon: THAI_MONTHS_SHORT[mIdx] || '',
              timeStr: ev.time_from ? `${formatTimeHM(ev.time_from)} น.` : '',
            };
          });

        return {
          currentVersion: store.getLatestVersion(),
          prevMonth,
          prevYear,
          nextMonth,
          nextYear,
          thaiMonthName: THAI_MONTHS_FULL[month - 1] || '',
          currentYear: year,
          todayMonth,
          todayYear,
          totalEventsMonth,
          daysWithEvents,
          holidaysThisMonth,
          totalDays,
          categories: data.event_categories,
          upcomingSlice,
          firstDayOfWeek,
          cells,
          eventsByDate,
          monthHolidays,
          nodeVersion: process.version,
        };
      },
      { tags: [CACHE_TAGS.PUBLIC_VIEWS, CACHE_TAGS.EVENTS] }
    );

    const generationTime = ((Date.now() - startMs) / 1000).toFixed(3);
    await renderModuleView(req, res, 'calendar', {
      ...calVm,
      generationTime,
    });
  });

  // Card view
  rootRouter.get(['/cards', '/cardview.php'], enforceLoggedInPermission('page_cards'), async (req, res) => {
    const now = getBangkokNow();
    const today = formatYMD(now);
    const canViewPrivate = Boolean(
      res.locals.currentUser && hasPermission(res.locals.currentUser.role, 'view_private_live_board')
    );
    const bucket30s = Math.floor(Date.now() / 30_000);
    const cardsKey = `vm:cards:v${store.getContentVersion()}:${canViewPrivate ? 'priv' : 'pub'}:${today}:b${bucket30s}`;
    const cardsVm = appCache.getOrSetSync(
      cardsKey,
      30_000,
      () => {
        const nowTime = formatHMS(now);
        const todayThai = formatThaiDate(today, true, true);
        const upcomingEvents = getActiveUpcomingEvents(today, nowTime, canViewPrivate);
        const todayEventsCount = upcomingEvents.filter((ev) => ev.date === today).length;
        const completedEvents = getCompletedTodayCount(today, nowTime, canViewPrivate);

        const groupedMap = new Map();
        for (const ev of upcomingEvents) {
          const key = ev.date || 'no-date';
          if (!groupedMap.has(key)) groupedMap.set(key, []);
          groupedMap.get(key).push(ev);
        }

        const groupedEvents = Array.from(groupedMap.entries()).map(([date, evs]) => ({
          formattedDate: formatThaiDate(date, true, true),
          events: evs.map((ev) => {
            const attachments = buildEventAttachmentItems(ev);
            return {
              ...ev,
              coordinator_name: canViewPrivate ? (ev.coordinator_name || '') : '',
              coordinator_phone: canViewPrivate ? (ev.coordinator_phone || '') : '',
              attachments,
              timeStr: `${formatTimeHM(ev.time_from)} - ${formatTimeHM(ev.time_to)} น.`,
              persons: (ev.description || '')
                .split(/[\n\s]+/)
                .map((s) => s.trim())
                .filter(Boolean),
              fileIcon: attachments[0]?.file_icon || getFileIcon(ev.file_name),
            };
          }),
        }));

        return {
          todayThai,
          todayEventsCount,
          completedEvents,
          groupedEvents,
          currentYear: now.getFullYear(),
        };
      },
      { tags: [CACHE_TAGS.PUBLIC_VIEWS, CACHE_TAGS.EVENTS] }
    );

    await renderModuleView(req, res, 'cardview', cardsVm);
  });

  // Live Display Board (/shows)
  rootRouter.get(['/shows', '/previews', '/preview.php'], enforceLoggedInPermission('page_shows'), async (req, res) => {
    const startMs = Date.now();
    const isEmbed = String(req.query.embed || '') === '1' || String(req.query.embed || '').toLowerCase() === 'true';
    const embedShowKpi = String(req.query.kpi ?? '1') !== '0';
    const rawTheme = String(req.query.theme || '').toLowerCase();
    const embedTheme = rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : 'auto';

    const currentUser = res.locals.currentUser;
    const isLoggedIn = Boolean(currentUser);

    const now = getBangkokNow();
    const today = formatYMD(now);
    const bucket30s = Math.floor(Date.now() / 30_000);
    const showsKey = `vm:shows:v${store.getContentVersion()}:${today}:b${bucket30s}`;

    const showsVm = appCache.getOrSetSync(
      showsKey,
      30_000,
      () => {
        const data = store.getData();
        const nowTime = formatHMS(now);
        const catMap = new Map(data.event_categories.map((c) => [c.id, c]));

        const isEventPrivate = (ev) => {
          if (ev.is_private === true || ev.is_private === 1) return true;
          const title = (ev.title || '').trim().toLowerCase();
          const desc = (ev.description || '').trim().toLowerCase();
          if (title.startsWith('[ลับ]') || title.startsWith('[ภายใน]') || title.startsWith('[private]')) return true;
          if (desc.includes('#private') || desc.includes('#ลับ') || desc.includes('#ภายใน')) return true;
          return false;
        };

        const todayValid = data.events.filter((ev) => {
          if (ev.is_deleted) return false;
          if (ev.date !== today || ev.status === 'ยกเลิก' || ev.status === 'เลื่อน') return false;
          if (isEventPrivate(ev)) return false;
          return true;
        });

        let completedCount = 0;
        let ongoingCount = 0;
        let upcomingCount = 0;
        for (const ev of todayValid) {
          if (ev.time_to && ev.time_to < nowTime) completedCount++;
          else if (ev.time_from && ev.time_from <= nowTime && (!ev.time_to || ev.time_to >= nowTime)) ongoingCount++;
          else upcomingCount++;
        }
        const todayTotal = Math.max(1, completedCount + ongoingCount + upcomingCount);
        const pctCompleted = Math.round((completedCount / todayTotal) * 100);
        const pctOngoing = Math.round((ongoingCount / todayTotal) * 100);
        const pctUpcoming = Math.round((upcomingCount / todayTotal) * 100);

        const upcomingEvents = getActiveUpcomingEvents(today, nowTime).filter(
          (ev) => !isEventPrivate(ev)
        );

        const groupedMap = new Map();
        for (const ev of upcomingEvents) {
          const key = ev.date || 'no-date';
          if (!groupedMap.has(key)) groupedMap.set(key, []);
          groupedMap.get(key).push(ev);
        }

        const groupedEvents = Array.from(groupedMap.entries()).map(([date, evs]) => ({
          formattedDate: formatThaiDate(date, true, true),
          isToday: date === today,
          events: evs.map((ev) => {
            const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
            let state = 'upcoming';
            if (date === today) {
              if (ev.time_to && ev.time_to < nowTime) state = 'completed';
              else if (ev.time_from && ev.time_from <= nowTime) state = 'ongoing';
            }
            const tf = ev.time_from ? formatTimeHM(ev.time_from) : '';
            const startTimeHM = tf && tf !== '--:--' ? tf : '';
            const timeStr = startTimeHM ? `${startTimeHM} น.` : 'ไม่ระบุเวลา';
            const rawTags = (ev.description || '')
              .split(/\s+/)
              .map((s) => s.trim())
              .filter(Boolean);
            const directorTags = rawTags.filter((t) => t.toLowerCase().includes('หน.ปภ'));
            const otherTags = rawTags.filter((t) => !t.toLowerCase().includes('หน.ปภ'));
            const hasDirector = directorTags.length > 0;
            const renderTags = hasDirector ? [...directorTags, ...otherTags] : otherTags;
            let firstOtherShown = false;
            const personTags = renderTags.map((tag) => {
              let showWithPrefix = false;
              if (hasDirector && !firstOtherShown && otherTags.includes(tag)) {
                firstOtherShown = true;
                showWithPrefix = true;
              }
              return { tag, showWithPrefix };
            });

            return {
              id: ev.id,
              title: ev.title,
              date: ev.date,
              time_from: ev.time_from,
              time_to: ev.time_to,
              location: ev.location || '',
              department: ev.department || '',
              chairman: ev.chairman || '',
              Dress: ev.Dress || '',
              status: ev.status,
              category_id: ev.category_id,
              startTimeHM,
              timeStr,
              state,
              category_name: cat?.name || 'ทั่วไป',
              category_color: cat?.color || '#0a9396',
              hasDirector,
              personTags,
              persons: renderTags,
            };
          }),
        }));

        const todayThai = formatThaiDate(today, true, true);
        const allLeaves = getActiveLeaves(today);
        const leaves = allLeaves.filter((l) => l.status_category === 'travel');
        const travelOnlyCount = leaves.length;

        return {
          currentVersion: store.getLatestVersion(),
          completedCount,
          ongoingCount,
          upcomingCount,
          pctCompleted,
          pctOngoing,
          pctUpcoming,
          groupedEvents,
          todayThai,
          leaves,
          allLeavesCount: leaves.length,
          travelOnlyCount,
        };
      },
      { tags: [CACHE_TAGS.PUBLIC_VIEWS, CACHE_TAGS.EVENTS, CACHE_TAGS.PERSONNEL] }
    );

    await renderModuleView(req, res, 'preview', {
      ...showsVm,
      renderMs: Math.max(1, Date.now() - startMs),
      isEmbed,
      embedShowKpi,
      embedTheme,
      isLoggedIn,
    });
  });
}
