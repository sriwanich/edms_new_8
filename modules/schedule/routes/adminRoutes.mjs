export function registerScheduleAdminRoutes(rootRouter, ctx) {
  const {
    store,
    auth,
    thai,
    uploads,
    imageProcessor,
    personnel,
    services,
    adminHelpers,
    renderModuleView,
  } = ctx;
  const {
    requireAuth,
    requirePermission,
    hasPermission,
    isEffectiveMobile,
    appendDeviceQuery,
    redirectIfWrongDevice,
    getCachedProfileContext,
  } = auth;
  const {
    getBangkokNow,
    formatYMD,
    formatHMS,
    formatDateTimeSQL,
    formatThaiDate,
    formatThaiShortDate,
    formatThaiDateTime,
    formatTimeHM,
    getFileIcon,
    getRealFileSize,
    getMobileCategoryColor,
    normalizeCategoryIconClass,
    normalizeCategoryColorHex,
    resolveMobileCategoryIcon,
  } = thai;
  const {
    getUploadUrl,
    getUploadDisplayName,
    getEventAttachments,
    getEventAttachmentSizes,
    removeUnreferencedUploadFile,
    toRelativeUploadPath,
  } = uploads;
  const { optimizeUploadedImages } = imageProcessor;
  const {
    classifyDutyCategory,
    isDutyStatusActiveNow,
    isDutyStatusCurrentOrUpcoming,
    LEAVE_TYPE_OPTIONS,
    TRAVEL_TYPE_OPTIONS,
    buildResponsibleOptionsForForm,
    enrichResponsiblePersons,
    getEffectivePersonPosition,
    getPersonHeadSortRank,
    isCollectivePersonName,
    isFreeChoicePersonOption,
    isHiddenCollectiveOrSummaryPerson,
    resolveCollectiveMembers,
    stripPostponeNoticeFromDescription,
    resolveAnyHeadRoleByTag,
    resolvePersonsForTag,
    createAssigneeTagResolver,
    resolvePersonFullName,
    resolvePersonProfileAvatar,
  } = personnel;
  const {
    computeEventFieldChanges,
    syncEventToGoogleCalendar,
    deleteEventFromGoogleCalendar,
    notifyEventViaWebPush,
    buildGoogleCalendarTemplateUrl,
    clearSystemCaches,
    formatBytesLabel,
  } = services;
  const {
    isUploadFileStillReferenced,
    collectMulterFieldFiles,
    upload,
    profileImageUpload,
    getSystemAndStats,
    handleProfileUpdate,
    parseInputDate,
    normalizeOptionText,
    analyzeOptionDuplicates,
    buildEventFieldUsageMap,
    parseDuplicateDeleteIds,
  } = adminHelpers;

  // Desktop Dashboard
  rootRouter.get(['/dashboard', '/dashboard.php'], requirePermission('view_dashboard'), async (req, res) => {
    if (redirectIfWrongDevice(req, res, 'desktop', '/m_dashboard')) return;
    const startMs = Date.now();
    await store.expireCompletedDutyStatuses();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowTime = formatHMS(now);
    const nowSQL = formatDateTimeSQL(now);
    const reqClientIp = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
    const info = getSystemAndStats(reqClientIp);

    const todayAgendaList = data.events
      .filter((ev) => !ev.is_deleted && ev.date === today)
      .sort((a, b) => (a.time_from || '').localeCompare(b.time_from || ''))
      .map((ev) => {
        let stateLabel = 'รอดำเนินการ';
        let stateClass = 'upcoming';
        if (ev.status === 'ยกเลิก') {
          stateLabel = 'ยกเลิก';
          stateClass = 'cancelled';
        } else if (ev.status === 'เลื่อน') {
          stateLabel = 'เลื่อน';
          stateClass = 'postponed';
        } else if (ev.time_to && ev.time_to < nowTime) {
          stateLabel = 'เสร็จสิ้น';
          stateClass = 'completed';
        } else if (ev.time_from && ev.time_from <= nowTime) {
          stateLabel = 'กำลังดำเนินการ';
          stateClass = 'ongoing';
        }
        return {
          ...ev,
          timeLabel: `${formatTimeHM(ev.time_from)} – ${formatTimeHM(ev.time_to)} น.`,
          stateLabel,
          stateClass,
        };
      });

    const activeDutyAwayList = store.getAwayRecords({ nowSQL }).map((p) => {
      const fullName = resolvePersonFullName(p, data.users || [], data.responsible_persons || []) || p.name;
      const resolvedAvatar = resolvePersonProfileAvatar(p, data.users || [], data.responsible_persons || []).avatar;
      return {
        ...p,
        name: fullName,
        avatar: resolvedAvatar,
        dutyCategory: p.status_category,
        startLabel: formatThaiShortDate((p.start_datetime || '').slice(0, 10)),
        endLabel: formatThaiShortDate((p.end_datetime || '').slice(0, 10)),
      };
    });
    const activeLeavesOnly = activeDutyAwayList.filter((p) => p.dutyCategory === 'leave');
    const activeTravelsOnly = activeDutyAwayList.filter((p) => p.dutyCategory === 'travel');

    const deptUsageMap = new Map();
    for (const ev of data.events) {
      if (!ev.is_deleted && ev.department) {
        deptUsageMap.set(ev.department, (deptUsageMap.get(ev.department) || 0) + 1);
      }
    }
    const topDepartments = data.department_options
      .map((d) => ({ ...d, eventCount: deptUsageMap.get(d.name) || 0 }))
      .sort((a, b) => b.eventCount - a.eventCount)
      .slice(0, 6);

    const canViewAuditLog = hasPermission(res.locals.currentUser?.role, 'view_audit_log');
    const masterCounts = {
      users: data.users.length,
      persons: data.responsible_persons.filter((p) => !p.is_transferred).length,
      activeLeaves: activeLeavesOnly.length,
      activeTravels: activeTravelsOnly.length,
      departments: data.department_options.length,
      chairmans: data.chairman_options.length,
      positions: data.position_options.length,
      dresses: data.dress_options.length,
      categories: data.event_categories.length,
      ceremonialTeams: (data.ceremonial_teams || []).length,
      changelogs: data.changelog.length,
      audits: canViewAuditLog ? (data.audit_logs || []).length : 0,
    };

    await renderModuleView(req, res, 'dashboard', {
      ...info,
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      todayAgendaList,
      activeLeavesList: activeDutyAwayList,
      activeLeavesOnly,
      activeTravelsOnly,
      masterCounts,
      topDepartments,
      departmentOptions: data.department_options,
      recentAuditLogs: canViewAuditLog ? (data.audit_logs || []).slice(0, 8) : [],
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/dashboard', '/dashboard.php'], requireAuth, profileImageUpload.single('profile_image'), optimizeUploadedImages('avatar'), async (req, res) => {
    if (req.body.action && String(req.body.action).startsWith('clear_')) {
      const actor = res.locals.currentUser;
      if (!actor || !hasPermission(actor.role, 'clear_system_cache')) {
        res.status(403).json({ success: false, message: 'ไม่มีสิทธิ์ล้าง Cache ระบบ' });
        return;
      }
      const actorName = `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username;
      const result = await clearSystemCaches({ username: actor.username, name: actorName });
      res.json({
        success: true,
        clearedTargets: result.clearedTargets,
        clearedBytes: result.clearedBytes,
        message: `ล้าง Cache ระบบเรียบร้อยแล้ว (${result.clearedTargets.length} ส่วน, ลดพื้นที่ ${formatBytesLabel(result.clearedBytes)})`,
      });
      return;
    }
    const result = await handleProfileUpdate(req);
    if (result.ok) req.session.success = result.msg;
    else req.session.error = result.msg;
    res.redirect(appendDeviceQuery(req, '/dashboard'));
  });

  // Mobile Dashboard
  rootRouter.get(['/m_dashboard', '/dashboard_mobile.php'], requirePermission('view_dashboard'), async (req, res) => {
    if (req.query.action === 'clear_cache') {
      const actor = res.locals.currentUser;
      if (actor && hasPermission(actor.role, 'clear_system_cache')) {
        const actorName = `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username;
        const result = await clearSystemCaches({ username: actor.username, name: actorName });
        req.session.success = `ล้าง Cache ระบบเรียบร้อยแล้ว (${result.clearedTargets.length} ส่วน, ลดพื้นที่ ${formatBytesLabel(result.clearedBytes)})`;
      } else {
        req.session.error = 'ไม่มีสิทธิ์ล้าง Cache ระบบ';
      }
      res.redirect(appendDeviceQuery(req, '/m_dashboard'));
      return;
    }
    if (redirectIfWrongDevice(req, res, 'mobile', '/dashboard')) return;
    const startMs = Date.now();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowTime = formatHMS(now);
    const reqClientIp = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
    const info = getSystemAndStats(reqClientIp);
    const todayEvents = store
      .getData()
      .events.filter((ev) => !ev.is_deleted && ev.date === today)
      .sort((a, b) => (a.time_from || '').localeCompare(b.time_from || ''))
      .map((ev) => {
        let statusText = 'รอดำเนินการ';
        let dotClass = 'dot-waiting';
        let badgeClass = 'badge-waiting';
        let statusIcon = 'clock';
        if (ev.status === 'ยกเลิก') {
          statusText = 'ยกเลิก';
          dotClass = 'dot-cancelled';
          badgeClass = 'badge-cancelled';
          statusIcon = 'x-circle';
        } else if (ev.status === 'เลื่อน') {
          statusText = 'เลื่อน';
          dotClass = 'dot-postponed';
          badgeClass = 'badge-postponed';
          statusIcon = 'arrow-right-circle';
        } else if (ev.time_to && ev.time_to < nowTime) {
          statusText = 'เสร็จสิ้น';
          dotClass = 'dot-completed';
          badgeClass = 'badge-completed';
          statusIcon = 'check-circle';
        } else if (ev.time_from && ev.time_from <= nowTime) {
          statusText = 'กำลังดำเนินการ';
          dotClass = 'dot-ongoing';
          badgeClass = 'badge-ongoing';
          statusIcon = 'play-circle';
        }
        return {
          ...ev,
          timeFromLabel: formatTimeHM(ev.time_from),
          timeToLabel: ev.time_to ? formatTimeHM(ev.time_to) : '',
          statusText,
          dotClass,
          badgeClass,
          statusIcon,
        };
      });

    const nowSQL = formatDateTimeSQL(now);
    const storeData = store.getData();
    const activeAwayList = store.getAwayRecords({ nowSQL });
    const activeLeavesCount = activeAwayList.filter((p) => p.status_category === 'leave').length;
    const activeTravelsCount = activeAwayList.filter((p) => p.status_category === 'travel').length;
    const totalPersonsCount = (storeData.responsible_persons || []).filter((p) => !p.is_transferred).length;
    const canViewAuditLog = hasPermission(res.locals.currentUser?.role, 'view_audit_log');
    const allAuditLogs = canViewAuditLog ? (storeData.audit_logs || []) : [];
    await renderModuleView(req, res, 'dashboard_mobile', {
      ...info,
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      todayEvents,
      activeLeavesCount,
      activeTravelsCount,
      totalPersonsCount,
      recentAuditLogs: allAuditLogs.slice(0, 4),
      totalAuditLogs: allAuditLogs.length,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/m_dashboard', '/dashboard_mobile.php'], requireAuth, profileImageUpload.single('profile_image'), optimizeUploadedImages('avatar'), async (req, res) => {
    const result = await handleProfileUpdate(req);
    if (result.ok) req.session.success = result.msg;
    else req.session.error = result.msg;
    res.redirect(appendDeviceQuery(req, '/m_dashboard'));
  });

  rootRouter.get('/api/dashboard/agenda-overview', requirePermission('view_dashboard'), (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    store.ensureSynced();
    const info = getSystemAndStats();
    res.json({
      success: true,
      statsData: info.statsData,
      dailyStats: info.dailyStats,
      completedEventsToday: info.completedEventsToday,
      completedTrend10Days: info.completedTrend10Days,
      monthlyLabels: info.monthlyLabels,
      monthlyCompletedValues: info.monthlyCompletedValues,
    });
  });

  // Manage Desktop
  rootRouter.get(['/manage', '/manage.php'], requirePermission('view_manage_events'), async (req, res) => {
    if (!req.query.delete && redirectIfWrongDevice(req, res, 'desktop', '/m_manage')) return;
    const startMs = Date.now();
    const data = store.getData();

    if (req.query.delete) {
      if (!hasPermission(res.locals.currentUser?.role, 'delete_event')) {
        req.session.error = 'ไม่มีสิทธิ์ลบวาระงานออกจากระบบตามที่ผู้ดูแลระบบกำหนด';
        res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_manage' : '/manage'));
        return;
      }
      const delId = Number(req.query.delete);
      const targetEv = data.events.find((e) => e.id === delId && !e.is_deleted);
      if (targetEv) {
        const nowSQL = formatDateTimeSQL(getBangkokNow());
        const prevGcalId = targetEv.google_calendar_event_id;
        targetEv.is_deleted = 1;
        targetEv.deleted_at = nowSQL;
        targetEv.google_calendar_event_id = null;
        targetEv.synced = 0;
        targetEv.updated = nowSQL;
        const actor = res.locals.currentUser;
        const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'เจ้าหน้าที่';
        await store.syncEventTrash(delId, targetEv.title, actorName);
        store.logAudit(actor?.username || 'user', actorName, 'TRASH_EVENT', 'event', delId, `ย้ายวาระงานลงถังขยะ: ${targetEv.title}`);
        void deleteEventFromGoogleCalendar(prevGcalId, { eventId: delId, title: targetEv.title, actorName });
        req.session.success = 'ย้ายวาระงานลงถังขยะเรียบร้อยแล้ว';
      }
      res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_manage' : '/manage'));
      return;
    }

    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowTime = formatHMS(now);
    const allEventsById = new Map();
    data.events.forEach((e) => allEventsById.set(Number(e.id), e));

    const { profileLookup: manageProfileLookup } = getCachedProfileContext();
    const manageTagResolver = createAssigneeTagResolver(data, {
      profileLookup: manageProfileLookup,
      includeConflicts: true,
    });

    const upcomingEvents = data.events
      .filter((ev) => {
        if (ev.is_deleted) return false;
        if (!ev.date) return true;
        if (ev.date > today) return true;
        if (ev.date === today) {
          if (ev.status === 'เลื่อน') return true;
          if (ev.status === 'ยกเลิก') {
            const cutoff = ev.time_to || ev.time_from;
            return !cutoff || cutoff >= nowTime;
          }
          return !ev.time_to || ev.time_to >= nowTime;
        }
        return false;
      })
      .sort((a, b) => {
        const da = a.date || '9999-12-31';
        const db = b.date || '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        return (a.time_from || '').localeCompare(b.time_from || '');
      })
      .map((ev) => {
        const attachments = getEventAttachments(ev).map((fp) => ({
          file_name: fp,
          url: getUploadUrl(fp),
          display_name: getUploadDisplayName(fp),
          icon: getFileIcon(fp),
        }));
        const origEv = ev.original_event_id ? allEventsById.get(Number(ev.original_event_id)) : null;
        const postponeFormattedFrom = ev.date
          ? `${formatThaiShortDate(ev.date)}${ev.time_from ? ' (' + formatTimeHM(ev.time_from) + ' น.)' : ''}`
          : '—';
        const postponeFormattedTo = ev.postpone_date
          ? `${formatThaiShortDate(ev.postpone_date)}${ev.postpone_time_from ? ' (' + formatTimeHM(ev.postpone_time_from) + ' น.)' : ''}`
          : 'รอกำหนดการใหม่';
        const postponeLocation = ev.postpone_location ? String(ev.postpone_location).trim() : '';
        const rescheduledFormattedFrom = origEv && origEv.date
          ? `${formatThaiShortDate(origEv.date)}${origEv.time_from ? ' (' + formatTimeHM(origEv.time_from) + ' น.)' : ''}`
          : '';
        const rescheduledFromLocation =
          origEv && origEv.location && String(origEv.location).trim() !== String(ev.location || '').trim()
            ? String(origEv.location).trim()
            : '';
        const tagInfo = manageTagResolver.buildEventTagItems(ev);
        const assigneeSearchText = [
          tagInfo.formattedAssignees,
          tagInfo.cleanDescription,
          ...tagInfo.tagItems.flatMap((t) => [t.tag, t.groupFullName || '', ...t.persons]),
        ]
          .filter(Boolean)
          .join(' ');

        return {
          ...ev,
          attachments,
          isPostponed: ev.status === 'เลื่อน',
          postponeFormattedFrom,
          postponeFormattedTo,
          postponeLocation,
          rescheduledFormattedFrom,
          rescheduledFromLocation,
          hasDirector: tagInfo.hasDirector,
          tagItems: tagInfo.tagItems,
          cleanDescription: tagInfo.cleanDescription,
          assigneeSearchText,
          formattedDateHtml: ev.date
            ? `${formatThaiShortDate(ev.date)}${ev.date === today ? '<br><span class="badge bg-primary">วันนี้</span>' : ''}`
            : '<span class="text-muted">ยังไม่มีกำหนด</span>',
          formattedTime: `${formatTimeHM(ev.time_from)} – ${formatTimeHM(ev.time_to)}`,
          gcalUrl: buildGoogleCalendarTemplateUrl(ev),
        };
      });

    const ongoingCount = data.events.filter(
      (ev) => !ev.is_deleted && ev.date === today && ev.status === 'ปกติ' && (!ev.time_to || ev.time_to >= nowTime)
    ).length;
    const completedTodayCount = data.events.filter(
      (ev) => !ev.is_deleted && ev.date === today && ev.status === 'ปกติ' && ev.time_to && ev.time_to < nowTime
    ).length;
    const trashedCount = data.events.filter((ev) => Boolean(ev.is_deleted)).length;

    await renderModuleView(req, res, 'manage', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      events: upcomingEvents,
      ongoingCount,
      completedTodayCount,
      trashedCount,
      formatThaiDate,
      formatThaiShortDate,
      formatTimeHM,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/manage', '/manage.php', '/m_manage', '/manage_mobile.php'], requireAuth, profileImageUpload.single('profile_image'), optimizeUploadedImages('avatar'), async (req, res) => {
    const result = await handleProfileUpdate(req);
    if (result.ok) req.session.success = result.msg;
    else req.session.error = result.msg;
    res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_manage' : '/manage'));
  });

  // Manage Mobile
  rootRouter.get(['/m_manage', '/manage_mobile.php'], requirePermission('view_manage_events'), async (req, res) => {
    if (!req.query.delete && redirectIfWrongDevice(req, res, 'mobile', '/manage')) return;
    const startMs = Date.now();
    const data = store.getData();
    if (req.query.delete) {
      if (!hasPermission(res.locals.currentUser?.role, 'delete_event')) {
        req.session.error = 'ไม่มีสิทธิ์ลบวาระงานออกจากระบบตามที่ผู้ดูแลระบบกำหนด';
        res.redirect(appendDeviceQuery(req, '/m_manage'));
        return;
      }
      const delId = Number(req.query.delete);
      const targetEv = data.events.find((e) => e.id === delId && !e.is_deleted);
      if (targetEv) {
        const nowSQL = formatDateTimeSQL(getBangkokNow());
        const prevGcalId = targetEv.google_calendar_event_id;
        targetEv.is_deleted = 1;
        targetEv.deleted_at = nowSQL;
        targetEv.google_calendar_event_id = null;
        targetEv.synced = 0;
        targetEv.updated = nowSQL;
        const actor = res.locals.currentUser;
        const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'เจ้าหน้าที่';
        await store.syncEventTrash(delId, targetEv.title, actorName);
        store.logAudit(actor?.username || 'user', actorName, 'TRASH_EVENT', 'event', delId, `ย้ายวาระงานลงถังขยะ (มือถือ): ${targetEv.title}`);
        void deleteEventFromGoogleCalendar(prevGcalId, { eventId: delId, title: targetEv.title, actorName });
        req.session.success = 'ย้ายวาระงานลงถังขยะเรียบร้อยแล้ว';
      }
      res.redirect(appendDeviceQuery(req, '/m_manage'));
      return;
    }

    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowTime = formatHMS(now);

    const upcomingEvents = data.events
      .filter((ev) => {
        if (ev.is_deleted) return false;
        if (!ev.date) return true;
        if (ev.date > today) return true;
        if (ev.date === today) {
          if (ev.status === 'เลื่อน') return true;
          if (ev.status === 'ยกเลิก') {
            const cutoff = ev.time_to || ev.time_from;
            return !cutoff || cutoff >= nowTime;
          }
          return !ev.time_to || ev.time_to >= nowTime;
        }
        return false;
      })
      .sort((a, b) => {
        const da = a.date || '9999-12-31';
        const db = b.date || '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        const ta = a.time_from || '';
        const tb = b.time_from || '';
        if (ta !== tb) return ta.localeCompare(tb);
        const ea = a.time_to || '';
        const eb = b.time_to || '';
        if (ea !== eb) return ea.localeCompare(eb);
        return Number(a.id) - Number(b.id);
      });

    const allEventsById = new Map();
    data.events.forEach((e) => allEventsById.set(Number(e.id), e));

    const groupMap = new Map();
    for (const ev of upcomingEvents) {
      const k = ev.date || 'no-date';
      if (!groupMap.has(k)) groupMap.set(k, []);
      groupMap.get(k).push(ev);
    }

    const { profileLookup: mobileManageProfileLookup } = getCachedProfileContext();
    const mobileManageTagResolver = createAssigneeTagResolver(data, {
      profileLookup: mobileManageProfileLookup,
      includeConflicts: true,
    });

    const catMap = new Map((data.event_categories || []).map((c) => [c.id, c]));
    const groups = Array.from(groupMap.entries()).map(([date, items]) => ({
      date,
      dateLabel: date === 'no-date' ? 'ยังไม่มีกำหนดการแน่นอน' : formatThaiDate(date, true, true),
      isToday: date === today,
      items: items.map((ev) => {
        const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
        const catName = cat?.name || 'อื่นๆ';
        const catColor = cat?.color || getMobileCategoryColor(catName);
        const catIcon = resolveMobileCategoryIcon(cat?.icon, catName);
        const tagInfo = mobileManageTagResolver.buildEventTagItems(ev);
        const attachmentPaths = getEventAttachments(ev);
        const attachments = attachmentPaths.map((fp) => {
          const disp = getUploadDisplayName(fp);
          return {
            file_name: fp,
            url: getUploadUrl(fp),
            display_name: disp,
            base_name: disp ? disp.replace(/\.[^/.]+$/, '') : fp,
          };
        });
        const displayFileName = attachments[0]?.display_name || getUploadDisplayName(ev.file_name);
        const fileBaseName = displayFileName ? displayFileName.replace(/\.[^/.]+$/, '') : '';
        const origEv = ev.original_event_id ? allEventsById.get(Number(ev.original_event_id)) : null;
        const postponeFormattedFrom = ev.date
          ? `${formatThaiShortDate(ev.date)}${ev.time_from ? ' (' + formatTimeHM(ev.time_from) + ' น.)' : ''}`
          : '—';
        const postponeFormattedTo = ev.postpone_date
          ? `${formatThaiShortDate(ev.postpone_date)}${ev.postpone_time_from ? ' (' + formatTimeHM(ev.postpone_time_from) + ' น.)' : ''}`
          : 'รอกำหนดการใหม่';
        const postponeLocation = ev.postpone_location ? String(ev.postpone_location).trim() : '';
        const rescheduledFormattedFrom = origEv && origEv.date
          ? `${formatThaiShortDate(origEv.date)}${origEv.time_from ? ' (' + formatTimeHM(origEv.time_from) + ' น.)' : ''}`
          : '';
        const rescheduledFromLocation =
          origEv && origEv.location && String(origEv.location).trim() !== String(ev.location || '').trim()
            ? String(origEv.location).trim()
            : '';

        const rawCreatedAt = ev.created_at || ev.created || '';
        const hasUpdater = Boolean(ev.updated_by && String(ev.updated_by).trim());
        const rawUpdatedAt = hasUpdater ? (ev.updated_at || ev.updated || '') : '';
        return {
          ...ev,
          attachments,
          isPostponed: ev.status === 'เลื่อน',
          postponeFormattedFrom,
          postponeFormattedTo,
          postponeLocation,
          rescheduledFormattedFrom,
          rescheduledFromLocation,
          created_at: formatThaiDateTime(rawCreatedAt) || rawCreatedAt,
          updated_at: hasUpdater ? (formatThaiDateTime(rawUpdatedAt) || rawUpdatedAt) : '',
          created_at_thai: formatThaiDateTime(rawCreatedAt),
          updated_at_thai: hasUpdater ? formatThaiDateTime(rawUpdatedAt) : '',
          raw_created_at: rawCreatedAt,
          raw_updated_at: rawUpdatedAt,
          updated_by: hasUpdater ? String(ev.updated_by).trim() : '',
          catName,
          catColor,
          catIcon,
          formattedTime: `${formatTimeHM(ev.time_from)}${ev.time_to ? ' – ' + formatTimeHM(ev.time_to) : ''} น.`,
          fmtTimeFrom: ev.time_from ? `${formatTimeHM(ev.time_from)} น.` : '—',
          fmtTimeTo: ev.time_to ? `${formatTimeHM(ev.time_to)} น.` : '',
          rawTimeFrom: formatTimeHM(ev.time_from),
          rawTimeTo: ev.time_to ? formatTimeHM(ev.time_to) : '',
          hasDirector: tagInfo.hasDirector,
          tagItems: tagInfo.tagItems,
          cleanDescription: tagInfo.cleanDescription,
          fileBaseName,
        };
      }),
    }));

    const totalEventsCount = upcomingEvents.length;
    const trashedCount = data.events.filter((ev) => Boolean(ev.is_deleted)).length;

    await renderModuleView(req, res, 'manage_mobile', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      groups,
      totalEventsCount,
      trashedCount,
      formatThaiDate,
      formatThaiShortDate,
      formatTimeHM,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  // Old Events (Desktop & Mobile)
  async function renderOldEvents(req, res, template) {
    const startMs = Date.now();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowTime = formatHMS(now);
    const user = res.locals.currentUser;

    if (template === 'm_old_events' && req.query.delete) {
      if (!hasPermission(user?.role, 'delete_event')) {
        req.session.error = 'ไม่มีสิทธิ์ลบวาระงานออกจากระบบตามที่ผู้ดูแลระบบกำหนด';
        res.redirect(appendDeviceQuery(req, '/m_old_events'));
        return;
      }
      const delId = Number(req.query.delete);
      const targetEv = data.events.find((e) => e.id === delId && !e.is_deleted);
      if (targetEv) {
        const actorName = user ? `${user.first_name} ${user.last_name}`.trim() : 'เจ้าหน้าที่';
        const nowSQL = formatDateTimeSQL(getBangkokNow());
        const prevGcalId = targetEv.google_calendar_event_id;
        targetEv.is_deleted = 1;
        targetEv.deleted_at = nowSQL;
        targetEv.google_calendar_event_id = null;
        targetEv.synced = 0;
        targetEv.updated = nowSQL;
        await store.syncEventTrash(delId, targetEv.title, actorName);
        store.logAudit(user?.username || 'user', actorName, 'TRASH_EVENT', 'event', delId, `ย้ายวาระงานย้อนหลังลงถังขยะ: ${targetEv.title}`);
        void deleteEventFromGoogleCalendar(prevGcalId, { eventId: delId, title: targetEv.title, actorName });
        req.session.success = 'ย้ายวาระงานลงถังขยะเรียบร้อยแล้ว';
      }
      res.redirect(appendDeviceQuery(req, '/m_old_events'));
      return;
    }

    const searchKeyword = String(req.query.search || '').trim();
    const filterStart = String(req.query.start_date || '').trim();
    const filterEnd = String(req.query.end_date || '').trim();
    const filterStatus = String(req.query.status || '').trim();

    const pastAll = data.events.filter((ev) => {
      if (ev.is_deleted) return false;
      if (ev.status === 'ยกเลิก' || ev.status === 'เลื่อน') return true;
      if (!ev.date) return false;
      if (ev.date < today) return true;
      if (ev.date === today && ev.time_to && ev.time_to < nowTime) return true;
      return false;
    });

    const totalCancelled = pastAll.filter((e) => e.status === 'ยกเลิก').length;
    const totalPostponed = pastAll.filter((e) => e.status === 'เลื่อน').length;

    const getMobileEventFileIcon = (fileName) => {
      if (!fileName) return 'file-earmark';
      const ext = fileName.split('.').pop()?.toLowerCase() || '';
      if (ext === 'pdf') return 'filetype-pdf';
      if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'file-image';
      if (['doc', 'docx'].includes(ext)) return 'filetype-doc';
      if (['xls', 'xlsx'].includes(ext)) return 'filetype-xlsx';
      return 'file-earmark';
    };

    const filtered = pastAll
      .filter((ev) => {
        if (searchKeyword) {
          const q = searchKeyword.toLowerCase();
          const match =
            ev.title.toLowerCase().includes(q) ||
            (ev.location || '').toLowerCase().includes(q) ||
            (ev.description || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        if (filterStart && (!ev.date || ev.date < filterStart)) return false;
        if (filterEnd && (!ev.date || ev.date > filterEnd)) return false;
        if (filterStatus) {
          const computed = ev.status === 'ยกเลิก' ? 'ยกเลิก' : ev.status === 'เลื่อน' ? 'เลื่อน' : 'เสร็จสิ้น';
          if (computed !== filterStatus) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.time_from || '').localeCompare(a.time_from || ''));

    const recordsPerPage = 15;
    let currentPage = parseInt(String(req.query.page || '1'), 10);
    if (isNaN(currentPage) || currentPage < 1) currentPage = 1;
    const totalRecords = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / recordsPerPage));
    if (currentPage > totalPages) currentPage = totalPages;
    const offset = (currentPage - 1) * recordsPerPage;

    const catMap = new Map((data.event_categories || []).map((c) => [c.id, c]));
    const groupMap = new Map((data.group_options || []).map((g) => [g.id, g.name]));
    const allUsers = data.users || [];
    const allPersons = data.responsible_persons || [];
    const personById = new Map();
    for (const p of allPersons) {
      if (p.id) personById.set(Number(p.id), p);
    }
    const ceremonialTeamsList = store.getCeremonialTeams().filter((t) => t.is_active !== false);
    const personsByTeam = new Map();
    for (const team of ceremonialTeamsList) {
      const members = (team.member_ids || [])
        .map((mid) => personById.get(Number(mid)))
        .filter((p) => Boolean(p && !p.is_transferred))
        .map((p) => {
          const displayName = resolvePersonFullName(p, allUsers, allPersons) || p.name;
          const avatar = resolvePersonProfileAvatar(p, allUsers, allPersons).avatar;
          return {
            name: displayName,
            avatar,
            position: getEffectivePersonPosition(p),
            initials: Array.from(displayName).slice(0, 1).join('').toUpperCase(),
          };
        })
        .sort((a, b) => {
          const ra = getPersonHeadSortRank({ name: '', position: a.position });
          const rb = getPersonHeadSortRank({ name: '', position: b.position });
          if (ra !== rb) return ra - rb;
          return a.name.localeCompare(b.name, 'th');
        });
      personsByTeam.set(team.name.trim(), members);
    }

    const resolveTagPersonObjects = (tag) => {
      const t = tag.trim();
      const directTeam = personsByTeam.get(t);
      if (directTeam && directTeam.length > 0) return directTeam;
      if (isCollectivePersonName(t)) {
        return resolveCollectiveMembers(t, allPersons, groupMap, ceremonialTeamsList).map((m) => {
          const matched = personById.get(Number(m.id)) || { id: m.id, name: m.name, email: m.email };
          const displayName = resolvePersonFullName(matched, allUsers, allPersons) || m.name;
          const avatar = resolvePersonProfileAvatar(matched, allUsers, allPersons).avatar;
          return {
            name: displayName,
            avatar: avatar || '',
            position: m.position || '',
            initials: Array.from(displayName).slice(0, 1).join('').toUpperCase(),
          };
        });
      }
      const actingMatches = resolvePersonsForTag(t, allPersons).filter((p) => !isCollectivePersonName(p.name));
      if (actingMatches.length > 0) {
        return actingMatches.map((single) => {
          const displayName = resolvePersonFullName(single, allUsers, allPersons) || single.name;
          const avatar = resolvePersonProfileAvatar(single, allUsers, allPersons).avatar;
          return {
            name: displayName,
            avatar: avatar || '',
            position: getEffectivePersonPosition(single),
            initials: Array.from(displayName).slice(0, 1).join('').toUpperCase(),
          };
        });
      }
      const tLower = t.toLowerCase();
      const single = allPersons.find((p) => {
        if (p.is_transferred || isCollectivePersonName(p.name)) return false;
        const pName = (p.name || '').trim().toLowerCase();
        const full = (resolvePersonFullName(p, allUsers, allPersons) || '').trim().toLowerCase();
        return pName === tLower || full === tLower || (pName && pName.startsWith(tLower));
      });
      if (single) {
        const displayName = resolvePersonFullName(single, allUsers, allPersons) || single.name;
        const avatar = resolvePersonProfileAvatar(single, allUsers, allPersons).avatar;
        return [{
          name: displayName,
          avatar: avatar || '',
          position: getEffectivePersonPosition(single),
          initials: Array.from(displayName).slice(0, 1).join('').toUpperCase(),
        }];
      }
      return [];
    };

    const rows = filtered.slice(offset, offset + recordsPerPage).map((ev) => {
      const isCancel = ev.status === 'ยกเลิก';
      const isPostpone = ev.status === 'เลื่อน';
      const cat = ev.category_id ? catMap.get(ev.category_id) : undefined;
      const catName = cat?.name || 'อื่นๆ';
      const catColor = cat?.color || getMobileCategoryColor(catName);
      const catIcon = resolveMobileCategoryIcon(cat?.icon, catName);

      const rawTags = stripPostponeNoticeFromDescription(ev.description)
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const directorTags = rawTags.filter((t) => t.toLowerCase().includes('หน.ปภ'));
      const otherTags = rawTags.filter((t) => !t.toLowerCase().includes('หน.ปภ'));
      const hasDirector = directorTags.length > 0;
      const excludedNamesLower = new Set();
      const excludedRolePositionsNorm = new Set();
      for (const rTag of rawTags) {
        if (isCollectivePersonName(rTag) || personsByTeam.has(rTag.trim())) continue;
        const headDef = resolveAnyHeadRoleByTag(rTag);
        if (headDef) {
          excludedRolePositionsNorm.add(headDef.position.replace(/\s+/g, '').toLowerCase());
        }
        for (const po of resolveTagPersonObjects(rTag)) {
          if (po.name) excludedNamesLower.add(po.name.trim().toLowerCase());
        }
      }
      const renderTags = hasDirector ? [...directorTags, ...otherTags] : otherTags;
      let firstOtherShown = false;
      const tagItems = renderTags.map((tag) => {
        let showWithPrefix = false;
        if (hasDirector && !firstOtherShown && otherTags.includes(tag)) {
          firstOtherShown = true;
          showWithPrefix = true;
        }
        let personObjects = resolveTagPersonObjects(tag);
        if (isCollectivePersonName(tag) && (excludedNamesLower.size > 0 || excludedRolePositionsNorm.size > 0)) {
          personObjects = personObjects.filter((po) => {
            const nLower = (po.name || '').trim().toLowerCase();
            const posNorm = (po.position || '').trim().replace(/\s+/g, '').toLowerCase();
            if (nLower && excludedNamesLower.has(nLower)) return false;
            for (const rolePosNorm of excludedRolePositionsNorm) {
              if (posNorm && (posNorm === rolePosNorm || posNorm === `รักษาการ${rolePosNorm}`)) {
                return false;
              }
            }
            return true;
          });
        }
        const persons = personObjects.map((p) => p.name);
        return {
          tag,
          showWithPrefix,
          persons,
          personsCsv: persons.join(','),
          personObjects,
        };
      });

      const activeFileName = ev.file_name || (isPostpone ? ev.postpone_file_name : null) || (isCancel ? ev.cancel_file_name : null) || null;
      const displayFileName = getUploadDisplayName(activeFileName);
      const fileExt = displayFileName && displayFileName.includes('.')
        ? (displayFileName.split('.').pop() || '').toUpperCase()
        : 'FILE';

      return {
        ...ev,
        rowClass: isCancel ? 'row-cancelled' : isPostpone ? 'row-postponed' : '',
        cardClass: isCancel ? 'cancelled' : isPostpone ? 'postponed' : '',
        dateMain: ev.date ? formatThaiShortDate(ev.date) : '',
        dateSub: ev.date ? formatThaiDate(ev.date, true, false).split(' ')[0] : '',
        timeDisplay: ev.time_from ? `${formatTimeHM(ev.time_from)} น.` : '—',
        fmtTimeFrom: ev.time_from ? `${formatTimeHM(ev.time_from)} น.` : '—',
        fmtTimeTo: ev.time_to ? `${formatTimeHM(ev.time_to)} น.` : '',
        file_name: activeFileName,
        fileExt,
        fileIcon: getFileIcon(activeFileName),
        mobileFileIcon: getMobileEventFileIcon(displayFileName),
        catName,
        catColor,
        catIcon,
        hasDirector,
        tagItems,
        statusClass: isCancel ? 'status-cancelled' : isPostpone ? 'status-postponed' : 'status-done',
        statusText: isCancel ? 'ยกเลิก' : isPostpone ? 'เลื่อน' : 'เสร็จสิ้น',
      };
    });

    const groupMapByDate = new Map();
    for (const r of rows) {
      const key = r.date || 'no-date';
      if (!groupMapByDate.has(key)) {
        groupMapByDate.set(key, {
          date: key,
          thaiDateFull: key === 'no-date' ? 'ยังไม่มีกำหนดการ' : formatThaiDate(key, true, false),
          isToday: key === today,
          events: [],
        });
      }
      groupMapByDate.get(key).events.push(r);
    }
    const eventGroups = Array.from(groupMapByDate.values());

    const basePath = template === 'm_old_events' ? '/m_old_events' : '/old_events';
    const buildPageUrl = (p) => {
      const params = new URLSearchParams();
      if (searchKeyword) params.set('search', searchKeyword);
      if (filterStart) params.set('start_date', filterStart);
      if (filterEnd) params.set('end_date', filterEnd);
      if (filterStatus) params.set('status', filterStatus);
      params.set('page', String(p));
      return `${basePath}?${params.toString()}`;
    };

    await renderModuleView(req, res, template, {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      firstName: user?.first_name || '',
      lastName: user?.last_name || '',
      role: user?.role || 'user',
      previousPage: appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_manage' : '/manage'),
      totalRecords,
      totalCancelled,
      totalPostponed,
      searchKeyword,
      filterStart,
      filterEnd,
      filterStatus,
      rows,
      eventGroups,
      offset,
      recordsPerPage,
      currentPage,
      totalPages,
      buildPageUrl,
      currentYear: now.getFullYear(),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
      successMsg: res.locals.flashSuccess,
      errorMsg: res.locals.flashError,
    });
  }

  rootRouter.get(['/old_events', '/old_events.php'], requirePermission('view_old_events'), (req, res) => {
    if (redirectIfWrongDevice(req, res, 'desktop', '/m_old_events')) return;
    return renderOldEvents(req, res, 'old_events');
  });
  rootRouter.post(['/old_events', '/old_events.php'], requirePermission('edit_own_profile'), profileImageUpload.single('profile_image'), optimizeUploadedImages('avatar'), async (req, res) => {
    const result = await handleProfileUpdate(req);
    if (result.ok) req.session.success = result.msg;
    else req.session.error = result.msg;
    res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_old_events' : '/old_events'));
  });

  rootRouter.get(['/m_old_events', '/m_old_events.php'], requirePermission('view_old_events'), (req, res) => {
    if (!req.query.delete && redirectIfWrongDevice(req, res, 'mobile', '/old_events')) return;
    return renderOldEvents(req, res, 'm_old_events');
  });
  rootRouter.post(['/m_old_events', '/m_old_events.php'], requirePermission('edit_own_profile'), profileImageUpload.single('profile_image'), optimizeUploadedImages('avatar'), async (req, res) => {
    const result = await handleProfileUpdate(req);
    if (result.ok) req.session.success = result.msg;
    else req.session.error = result.msg;
    res.redirect(appendDeviceQuery(req, '/m_old_events'));
  });

  // Event Trash / Recycle Bin
  function parseTrashIdList(raw) {
    if (Array.isArray(raw)) {
      return Array.from(
        new Set(
          raw
            .flatMap((v) => String(v || '').split(','))
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      );
    }
    if (raw === undefined || raw === null) return [];
    return Array.from(
      new Set(
        String(raw)
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n) && n > 0)
      )
    );
  }

  rootRouter.get(['/trash', '/trash.php'], requirePermission('manage_trash'), async (req, res) => {
    const startMs = Date.now();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const catMap = new Map((data.event_categories || []).map((c) => [Number(c.id), c]));

    const trashedEvents = (data.events || [])
      .filter((ev) => Boolean(ev.is_deleted))
      .sort((a, b) => {
        const da = String(a.deleted_at || a.updated || '');
        const db = String(b.deleted_at || b.updated || '');
        if (da !== db) return db.localeCompare(da);
        return Number(b.id) - Number(a.id);
      })
      .map((ev) => {
        const cat = ev.category_id ? catMap.get(Number(ev.category_id)) : undefined;
        const attachments = getEventAttachments(ev).map((fp) => ({
          file_name: fp,
          url: getUploadUrl(fp),
          display_name: getUploadDisplayName(fp),
          icon: getFileIcon(fp),
        }));
        const deletedRef = ev.deleted_at || ev.updated || '';
        return {
          ...ev,
          categoryName: cat?.name || 'ทั่วไป',
          categoryColor: cat?.color || '#1e6fd9',
          categoryIcon: cat?.icon || 'bi-calendar-event',
          attachments,
          formattedDate: ev.date ? formatThaiDate(ev.date, false, true) : 'ยังไม่ระบุวันที่',
          formattedShortDate: ev.date ? formatThaiShortDate(ev.date) : 'ไม่มีวันที่',
          formattedTime: ev.time_from ? `${formatTimeHM(ev.time_from)}${ev.time_to ? ' – ' + formatTimeHM(ev.time_to) : ''} น.` : 'ไม่ระบุเวลา',
          formattedDeletedAt: deletedRef ? formatThaiDateTime(deletedRef) : '-',
        };
      });

    await renderModuleView(req, res, 'trash', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      trashedEvents,
      totalTrashed: trashedEvents.length,
      searchQuery: String(req.query.search || '').trim(),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/trash/restore', '/trash/restore.php'], requirePermission('restore_trash_event'), async (req, res) => {
    const wantsJson =
      String(req.headers.accept || '').includes('application/json') ||
      req.headers['x-requested-with'] === 'XMLHttpRequest';
    const data = store.getData();
    const ids = parseTrashIdList(req.body.event_ids ?? req.body['event_ids[]'] ?? req.body.id);
    const idSet = new Set(ids);
    const targets = (data.events || []).filter((e) => Boolean(e.is_deleted) && idSet.has(e.id));

    if (!targets.length) {
      const msg = 'ไม่พบวาระงานในถังขยะที่ต้องการกู้คืน';
      if (wantsJson) {
        res.status(404).json({ success: false, message: msg });
        return;
      }
      req.session.error = msg;
      res.redirect(appendDeviceQuery(req, '/trash'));
      return;
    }

    const nowSQL = formatDateTimeSQL(getBangkokNow());
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'เจ้าหน้าที่';
    const restoredIds = [];

    for (const ev of targets) {
      ev.is_deleted = 0;
      ev.deleted_at = null;
      ev.updated = nowSQL;
      restoredIds.push(ev.id);
    }

    if (restoredIds.length === 1) {
      await store.syncEventRestore(restoredIds[0], targets[0].title, actorName);
    } else {
      await store.syncEventsRestore(restoredIds, actorName);
    }

    store.logAudit(
      actor?.username || 'user',
      actorName,
      restoredIds.length === 1 ? 'RESTORE_TRASH_EVENT' : 'RESTORE_TRASH_EVENTS',
      'event',
      restoredIds[0],
      restoredIds.length === 1
        ? `กู้คืนวาระงานจากถังขยะ: ${targets[0].title}`
        : `กู้คืนวาระงานจากถังขยะ ${restoredIds.length} รายการ`
    );

    for (const ev of targets) {
      if (ev.status !== 'ยกเลิก' && ev.status !== 'เลื่อน') {
        void syncEventToGoogleCalendar(ev, actorName);
      }
    }

    const msg = `กู้คืนวาระงานจากถังขยะเรียบร้อยแล้ว (${restoredIds.length} รายการ)`;
    if (wantsJson) {
      res.json({ success: true, restoredCount: restoredIds.length, message: msg });
      return;
    }
    req.session.success = msg;
    res.redirect(appendDeviceQuery(req, '/trash'));
  });

  rootRouter.post(['/trash/delete', '/trash/delete.php'], requirePermission('purge_trash_event'), async (req, res) => {
    const wantsJson =
      String(req.headers.accept || '').includes('application/json') ||
      req.headers['x-requested-with'] === 'XMLHttpRequest';
    const data = store.getData();
    const ids = parseTrashIdList(req.body.event_ids ?? req.body['event_ids[]'] ?? req.body.id);
    const idSet = new Set(ids);
    const targets = (data.events || []).filter((e) => Boolean(e.is_deleted) && idSet.has(e.id));

    if (!targets.length) {
      const msg = 'ไม่พบวาระงานในถังขยะที่เลือกสำหรับลบถาวร';
      if (wantsJson) {
        res.status(404).json({ success: false, message: msg });
        return;
      }
      req.session.error = msg;
      res.redirect(appendDeviceQuery(req, '/trash'));
      return;
    }

    const targetIdSet = new Set(targets.map((e) => e.id));
    data.events = (data.events || []).filter((e) => !targetIdSet.has(e.id));

    for (const removed of targets) {
      for (const fp of getEventAttachments(removed)) {
        removeUnreferencedUploadFile(fp, isUploadFileStillReferenced(data.events, fp));
      }
      removeUnreferencedUploadFile(removed.postpone_file_name, isUploadFileStillReferenced(data.events, removed.postpone_file_name));
      removeUnreferencedUploadFile(removed.cancel_file_name, isUploadFileStillReferenced(data.events, removed.cancel_file_name));
    }

    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'เจ้าหน้าที่';
    const deletedIds = targets.map((e) => e.id);

    if (deletedIds.length === 1) {
      await store.syncEventDelete(deletedIds[0], targets[0].title, actorName);
    } else {
      await store.syncEventsPermanentDelete(deletedIds, actorName);
    }

    store.logAudit(
      actor?.username || 'user',
      actorName,
      deletedIds.length === 1 ? 'PERMANENT_DELETE_EVENT' : 'PERMANENT_DELETE_EVENTS',
      'event',
      deletedIds[0],
      deletedIds.length === 1
        ? `ลบวาระงานถาวรจากถังขยะ: ${targets[0].title}`
        : `ลบวาระงานถาวรจากถังขยะ ${deletedIds.length} รายการ`
    );

    const msg = `ลบวาระงานถาวรเรียบร้อยแล้ว (${deletedIds.length} รายการ)`;
    if (wantsJson) {
      res.json({ success: true, deletedCount: deletedIds.length, message: msg });
      return;
    }
    req.session.success = msg;
    res.redirect(appendDeviceQuery(req, '/trash'));
  });

  rootRouter.post(['/trash/empty', '/trash/empty.php'], requirePermission('purge_trash_event'), async (req, res) => {
    const wantsJson =
      String(req.headers.accept || '').includes('application/json') ||
      req.headers['x-requested-with'] === 'XMLHttpRequest';
    const data = store.getData();
    const targets = (data.events || []).filter((e) => Boolean(e.is_deleted));

    if (!targets.length) {
      const msg = 'ไม่มีรายการวาระงานในถังขยะ';
      if (wantsJson) {
        res.json({ success: true, deletedCount: 0, message: msg });
        return;
      }
      req.session.success = msg;
      res.redirect(appendDeviceQuery(req, '/trash'));
      return;
    }

    data.events = (data.events || []).filter((e) => !e.is_deleted);

    for (const removed of targets) {
      for (const fp of getEventAttachments(removed)) {
        removeUnreferencedUploadFile(fp, isUploadFileStillReferenced(data.events, fp));
      }
      removeUnreferencedUploadFile(removed.postpone_file_name, isUploadFileStillReferenced(data.events, removed.postpone_file_name));
      removeUnreferencedUploadFile(removed.cancel_file_name, isUploadFileStillReferenced(data.events, removed.cancel_file_name));
    }

    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'เจ้าหน้าที่';
    await store.syncEmptyTrash(targets.length, actorName);

    store.logAudit(actor?.username || 'user', actorName, 'EMPTY_TRASH', 'event', null, `ล้างถังขยะวาระงานทั้งหมด (${targets.length} รายการ)`);

    const msg = `ลบวาระงานทั้งหมดในถังขยะเรียบร้อยแล้ว (${targets.length} รายการ)`;
    if (wantsJson) {
      res.json({ success: true, deletedCount: targets.length, message: msg });
      return;
    }
    req.session.success = msg;
    res.redirect(appendDeviceQuery(req, '/trash'));
  });

  function buildFormAutocompleteOptions(data) {
    const { profileLookup } = getCachedProfileContext();
    const nonDeletedEvents = (data.events || [])
      .filter((ev) => !ev.is_deleted)
      .slice()
      .sort((a, b) => {
        const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
        if (dateCmp !== 0) return dateCmp;
        const updCmp = String(a.updated || a.created_at || '').localeCompare(String(b.updated || b.created_at || ''));
        if (updCmp !== 0) return updCmp;
        return Number(a.id || 0) - Number(b.id || 0);
      });

    const locStats = new Map();
    const coordNameStats = new Map();
    const coordPhoneStats = new Map();
    const coordinatorPhoneMap = {};

    const recordStat = (map, rawVal, orderIdx, createExtra) => {
      const clean = String(rawVal || '').trim();
      if (!clean) return '';
      const key = clean.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (orderIdx >= existing.lastOrder) {
          existing.lastOrder = orderIdx;
          existing.label = clean;
        }
      } else {
        map.set(key, {
          label: clean,
          count: 1,
          lastOrder: orderIdx,
          ...createExtra(),
        });
      }
      return clean;
    };

    nonDeletedEvents.forEach((ev, idx) => {
      recordStat(locStats, ev.location, idx, () => ({}));
      if (ev.postpone_location) {
        recordStat(locStats, ev.postpone_location, idx, () => ({}));
      }
      const cName = recordStat(coordNameStats, ev.coordinator_name, idx, () => ({ isStaff: false }));
      const cPhone = recordStat(coordPhoneStats, ev.coordinator_phone, idx, () => ({ isStaff: false }));
      if (cName && cPhone) {
        coordinatorPhoneMap[cName] = cPhone;
        coordinatorPhoneMap[cName.toLowerCase()] = cPhone;
      }
    });

    const staffBaseOrder = nonDeletedEvents.length + 1;
    (data.responsible_persons || []).forEach((p, idx) => {
      if (
        p.is_transferred ||
        isFreeChoicePersonOption(p) ||
        isHiddenCollectiveOrSummaryPerson(p, data.ceremonial_teams) ||
        isCollectivePersonName(p.name)
      ) {
        return;
      }
      const shortName = String(p.name || '').trim();
      const fullName = String(profileLookup.resolvePersonName(p) || shortName).trim();
      const phone = String(p.phone || '').trim();
      if (fullName) {
        const existing = coordNameStats.get(fullName.toLowerCase());
        if (existing) {
          existing.isStaff = true;
        } else {
          coordNameStats.set(fullName.toLowerCase(), {
            label: fullName,
            count: 0,
            lastOrder: staffBaseOrder + idx,
            isStaff: true,
          });
        }
      }
      if (phone) {
        const existingPhone = coordPhoneStats.get(phone.toLowerCase());
        if (existingPhone) {
          existingPhone.isStaff = true;
        } else {
          coordPhoneStats.set(phone.toLowerCase(), {
            label: phone,
            count: 0,
            lastOrder: staffBaseOrder + idx,
            isStaff: true,
          });
        }
        if (fullName) {
          coordinatorPhoneMap[fullName] = phone;
          coordinatorPhoneMap[fullName.toLowerCase()] = phone;
        }
        if (shortName) {
          coordinatorPhoneMap[shortName] = phone;
          coordinatorPhoneMap[shortName.toLowerCase()] = phone;
        }
      }
    });

    const locationOptions = Array.from(locStats.values())
      .sort((a, b) => b.count - a.count || b.lastOrder - a.lastOrder || a.label.localeCompare(b.label, 'th'))
      .map((x) => x.label);

    const coordinatorNameOptions = Array.from(coordNameStats.values())
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if (a.isStaff !== b.isStaff) return a.isStaff ? -1 : 1;
        return a.label.localeCompare(b.label, 'th');
      })
      .map((x) => x.label);

    const coordinatorPhoneOptions = Array.from(coordPhoneStats.values())
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if (a.isStaff !== b.isStaff) return a.isStaff ? -1 : 1;
        return a.label.localeCompare(b.label, 'th');
      })
      .map((x) => x.label);

    return {
      locationOptions,
      coordinatorNameOptions,
      coordinatorPhoneOptions,
      coordinatorPhoneMap,
    };
  }

  // Add Event
  async function renderAddForm(req, res, opts = {}) {
    const startMs = Date.now();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const user = res.locals.currentUser;

    const catMap = new Map((data.event_categories || []).map((c) => [Number(c.id), c.name]));
    const upcomingCopyEvents = data.events
      .filter((ev) => !ev.is_deleted && Boolean(ev.date && ev.date >= today))
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time_from || '').localeCompare(b.time_from || ''));
    const pastCopyEvents = data.events
      .filter((ev) => !ev.is_deleted && (!ev.date || ev.date < today))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.time_from || '').localeCompare(a.time_from || ''));

    const eventsJs = [...upcomingCopyEvents.slice(0, 75), ...pastCopyEvents.slice(0, 75)].map((ev) => {
      const tf = formatTimeHM(ev.time_from);
      const tt = formatTimeHM(ev.time_to);
      return {
        id: ev.id,
        title: ev.title || '',
        date: formatThaiShortDate(ev.date),
        raw_date: ev.date || '',
        thai_date: ev.date ? formatThaiDate(ev.date, true, true) : 'ยังไม่ระบุวันที่',
        time_from: ev.time_from || '',
        time_to: ev.time_to || '',
        time_label: tf !== '--:--' ? `${tf}${tt !== '--:--' ? ` – ${tt}` : ''} น.` : 'ไม่ระบุเวลา',
        location: ev.location || '',
        category_id: ev.category_id || '',
        category_name: ev.category_id ? catMap.get(Number(ev.category_id)) || '' : '',
        Dress: ev.Dress || '',
        department: ev.department || '',
        chairman: ev.chairman || '',
        description: ev.description || '',
        attendees: ev.attendees || '',
        coordinator_name: ev.coordinator_name || '',
        coordinator_phone: ev.coordinator_phone || '',
        status: ev.status || 'ปกติ',
        file_name: ev.file_name || '',
        group: ev.date && ev.date >= today ? 'upcoming' : 'past',
      };
    });

    const {
      locationOptions,
      coordinatorNameOptions,
      coordinatorPhoneOptions,
      coordinatorPhoneMap,
    } = buildFormAutocompleteOptions(data);

    await renderModuleView(req, res, 'form', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      firstName: user?.first_name || '',
      lastName: user?.last_name || '',
      role: user?.role || 'user',
      status: opts.status || 'success',
      statusMsg: opts.statusMsg || null,
      postData: opts.postData || {},
      categories: data.event_categories,
      responsiblePersons: buildResponsibleOptionsForForm(
        data.responsible_persons,
        new Map((data.group_options || []).map((g) => [Number(g.id), g.name])),
        data.ceremonial_teams
      ),
      dressOptions: data.dress_options.map((d) => d.name),
      departmentOptions: data.department_options.map((d) => d.name),
      chairmanOptions: data.chairman_options.map((c) => c.name),
      locationOptions,
      coordinatorNameOptions,
      coordinatorPhoneOptions,
      coordinatorPhoneMap,
      eventsJs,
      currentYear: now.getFullYear(),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  }

  rootRouter.get(['/addEvent', '/form.php'], requirePermission('create_event'), (req, res) => {
    return renderAddForm(req, res, {
      status: 'success',
      statusMsg: res.locals.flashSuccess || undefined,
    });
  });

  rootRouter.post(
    ['/addEvent', '/form.php'],
    requirePermission('create_event'),
    upload.fields([
      { name: 'files', maxCount: 15 },
      { name: 'file', maxCount: 15 },
    ]),
    optimizeUploadedImages('attachment'),
    async (req, res) => {
      const data = store.getData();
      const now = getBangkokNow();
      const nowSQL = formatDateTimeSQL(now);
      const user = res.locals.currentUser;
      const uploadedFiles = collectMulterFieldFiles(req, ['files', 'file']).slice(0, 15);

      const pickFirstNonEmpty = (val) => {
        if (Array.isArray(val)) {
          for (const item of val) {
            const s = String(item ?? '').trim();
            if (s) return s;
          }
          return '';
        }
        return String(val ?? '').trim();
      };

      const rawDateInput = pickFirstNonEmpty(req.body.date);
      const rawEndDateInput = pickFirstNonEmpty(req.body.end_date);
      const durationMode = String(req.body.duration_mode || 'single').trim() === 'multi' ? 'multi' : 'single';

      const parseStrictYMD = (raw) => {
        const parsed = parseInputDate(raw != null ? String(raw) : undefined);
        if (!parsed || !/^\d{4}-\d{2}-\d{2}$/.test(parsed)) return null;
        const [y, m, d] = parsed.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return null;
        return parsed;
      };

      const title = String(req.body.title || '').trim();
      const dateParsed = parseStrictYMD(rawDateInput);
      const endDateParsed = durationMode === 'multi' ? parseStrictYMD(rawEndDateInput) : null;
      const timeFromRaw = pickFirstNonEmpty(req.body.time_from);
      const timeToRaw = pickFirstNonEmpty(req.body.time_to);
      const timeFrom = timeFromRaw.length === 5 ? `${timeFromRaw}:00` : timeFromRaw || '09:00:00';
      const timeTo = timeToRaw.length === 5 ? `${timeToRaw}:00` : timeToRaw || '12:00:00';
      const location = String(req.body.location || '').trim();
      const categoryId = Number(req.body.category_id) || 1;
      const rawRespPersons = req.body['responsible_persons[]'] ?? req.body['responsible_persons'];
      const fallbackRespList = Array.isArray(rawRespPersons)
        ? rawRespPersons.map((v) => String(v ?? '').trim()).filter(Boolean)
        : rawRespPersons
          ? [String(rawRespPersons).trim()].filter(Boolean)
          : [];
      let description = String(req.body.description || '').trim();
      if (!description && fallbackRespList.length > 0) {
        description = fallbackRespList.join(' ');
      }
      let dress = String(req.body.dress || '').trim();
      const additionalDress = String(req.body.additionalDressInfo || '').trim();
      if (dress === 'ผ้าไทย' && additionalDress) {
        dress = `ผ้าไทย (${additionalDress})`;
      }
      let department = String(req.body.department || '').trim();
      if ((department === 'อื่นๆ' || !department) && req.body.custom_department) {
        department = String(req.body.custom_department).trim();
      }
      let chairman = String(req.body.chairman || '').trim();
      if ((chairman === 'อื่นๆ' || !chairman) && req.body.custom_chairman) {
        chairman = String(req.body.custom_chairman).trim();
      }

      const cleanupUploadedAndRenderError = async (msg) => {
        for (const f of uploadedFiles) {
          removeUnreferencedUploadFile(toRelativeUploadPath(f.path), false);
        }
        await renderAddForm(req, res, {
          status: 'danger',
          statusMsg: msg,
          postData: req.body,
        });
      };

      if (!title || !dateParsed || !location || !dress || !department) {
        await cleanupUploadedAndRenderError('กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน');
        return;
      }

      const targetDates = [];
      if (durationMode === 'multi') {
        if (!endDateParsed) {
          await cleanupUploadedAndRenderError('กรุณาเลือกวันสิ้นสุดให้ครบถ้วน');
          return;
        }
        if (endDateParsed <= dateParsed) {
          await cleanupUploadedAndRenderError('กรณีมากกว่า 1 วัน กรุณาเลือกวันสิ้นสุดที่มากกว่าวันเริ่มต้น');
          return;
        }
        const [sy, sm, sd] = dateParsed.split('-').map(Number);
        const [ey, em, ed] = endDateParsed.split('-').map(Number);
        const startUtcMs = Date.UTC(sy, sm - 1, sd);
        const endUtcMs = Date.UTC(ey, em - 1, ed);
        const totalDays = Math.floor((endUtcMs - startUtcMs) / 86400000) + 1;
        if (totalDays > 60) {
          await cleanupUploadedAndRenderError('สามารถสร้างวาระงานต่อเนื่องได้สูงสุด 60 วันต่อครั้ง');
          return;
        }
        for (let ms = startUtcMs; ms <= endUtcMs; ms += 86400000) {
          const dt = new Date(ms);
          targetDates.push(
            `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
          );
        }
      } else {
        targetDates.push(dateParsed);
      }

      if (department && department !== 'อื่นๆ') {
        const existsDept = data.department_options.some(
          (d) => d.name.trim().toLowerCase() === department.toLowerCase()
        );
        if (!existsDept) {
          if (!data.nextIds.departments) data.nextIds.departments = 10;
          const newDept = { id: data.nextIds.departments++, name: department };
          data.department_options.push(newDept);
          await store.syncSimpleOptionWrite('department_options', newDept, true);
        }
      }
      if (chairman && chairman !== 'อื่นๆ') {
        const existsChair = data.chairman_options.some(
          (c) => c.name.trim().toLowerCase() === chairman.toLowerCase()
        );
        if (!existsChair) {
          if (!data.nextIds.chairmans) data.nextIds.chairmans = 10;
          const newChair = { id: data.nextIds.chairmans++, name: chairman };
          data.chairman_options.push(newChair);
          await store.syncSimpleOptionWrite('chairman_options', newChair, true);
        }
      }

      const selectedNames = (Array.isArray(req.body['responsible_persons[]'])
        ? req.body['responsible_persons[]']
        : req.body['responsible_persons[]']
          ? [req.body['responsible_persons[]']]
          : []
      ).map((v) => String(v ?? '').trim()).filter(Boolean);
      const attendeeEmails = [];
      for (const name of selectedNames) {
        const matchedPersons = resolvePersonsForTag(name, data.responsible_persons);
        for (const p of matchedPersons) {
          if (p.email && p.email.trim()) {
            for (const em of p.email.trim().split(/\s+/)) {
              if (em.includes('@')) attendeeEmails.push(em);
            }
          }
        }
      }
      const computedAttendees = Array.from(new Set(attendeeEmails)).join(' ');
      const explicitAttendees = String(req.body.attendees || '').trim();
      const finalAttendees = explicitAttendees || computedAttendees;

      const savedAttachmentPaths = [];
      const savedAttachmentSizes = [];
      for (const f of uploadedFiles) {
        const rel = toRelativeUploadPath(f.path);
        if (rel && !savedAttachmentPaths.includes(rel)) {
          savedAttachmentPaths.push(rel);
          savedAttachmentSizes.push(f.size);
        }
      }

      const actorName = user ? `${user.first_name} ${user.last_name}`.trim() : 'ผู้ดูแลระบบ';
      const coordinatorName = String(req.body.coordinator_name || '').trim();
      const coordinatorPhone = String(req.body.coordinator_phone || '').trim();
      const createdEvents = [];

      for (const eventDate of targetDates) {
        const newEvent = {
          id: data.nextIds.events++,
          title,
          date: eventDate,
          time_from: timeFrom,
          time_to: timeTo,
          location,
          description,
          Dress: dress,
          department,
          file_name: savedAttachmentPaths[0] || null,
          file_size: savedAttachmentSizes[0] ?? null,
          ...(savedAttachmentPaths.length > 0
            ? { file_names: [...savedAttachmentPaths], file_sizes: [...savedAttachmentSizes] }
            : {}),
          chairman,
          coordinator_name: coordinatorName,
          coordinator_phone: coordinatorPhone,
          attendees: finalAttendees,
          category_id: categoryId,
          status: 'ปกติ',
          created_by: actorName,
          updated_by: null,
          updated: nowSQL,
          created_at: nowSQL,
          notified: 0,
          notified_1hour: 0,
          notified_tomorrow: 0,
        };

        data.events.push(newEvent);
        const saved = await store.syncEventWrite(newEvent, true, { changedBy: newEvent.created_by });
        store.logAudit(
          user?.username || 'user',
          newEvent.created_by,
          'CREATE_EVENT',
          'event',
          newEvent.id,
          targetDates.length > 1
            ? `เพิ่มนัดหมายต่อเนื่อง (${targetDates.length} วัน): ${newEvent.title} (${newEvent.date})`
            : `เพิ่มนัดหมาย: ${newEvent.title} (${newEvent.date})`
        );
        void notifyEventViaWebPush(newEvent, 'create');
        void syncEventToGoogleCalendar(newEvent, newEvent.created_by);
        createdEvents.push({ ev: newEvent, mysqlSaved: saved });
      }

      const createdItems = createdEvents.map((c) => c.ev);
      const anyMysqlFailed = createdEvents.some((c) => !c.mysqlSaved);
      const createdIdSet = new Set(createdItems.map((ev) => Number(ev.id)));
      const autoTravelCount = (store.getData().person_travels || []).filter((t) =>
        createdIdSet.has(Number(t.source_event_id))
      ).length;

      if (anyMysqlFailed) {
        const mysqlErr = store.getMysqlStatus().lastError || 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้';
        req.session.error = `บันทึกนัดหมายในเครื่องแล้ว (${createdItems.length} รายการ) แต่ไม่สามารถบันทึกลงฐานข้อมูล MySQL ได้: ${mysqlErr}`;
      } else if (createdItems.length > 1) {
        const rangeLabel = `${formatThaiShortDate(targetDates[0])} – ${formatThaiShortDate(targetDates[targetDates.length - 1])}`;
        req.session.success =
          autoTravelCount > 0
            ? `เพิ่มนัดหมายต่อเนื่อง ${createdItems.length} วันเรียบร้อยแล้ว (${rangeLabel} · เพิ่มข้อมูลไปราชการต่างจังหวัดอัตโนมัติ ${autoTravelCount} รายการ)`
            : `เพิ่มนัดหมายต่อเนื่อง ${createdItems.length} วันเรียบร้อยแล้ว (${rangeLabel})`;
      } else {
        req.session.success =
          autoTravelCount > 0
            ? `เพิ่มนัดหมายเรียบร้อยแล้ว (เพิ่มข้อมูลไปราชการต่างจังหวัดอัตโนมัติ ${autoTravelCount} รายการ)`
            : 'เพิ่มนัดหมายเรียบร้อยแล้ว';
      }
      res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_manage' : '/manage'));
    }
  );

  // Edit Event
  async function renderEditForm(req, res, event, opts = {}) {
    const startMs = Date.now();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const user = res.locals.currentUser;

    let selectedDress = String(event.Dress || '').trim();
    let colorTone = '';
    const matchThai = selectedDress.match(/^ผ้าไทย\s*\((.+)\)$/);
    if (matchThai) {
      selectedDress = 'ผ้าไทย';
      colorTone = matchThai[1].trim();
    } else if (selectedDress.includes('ผ้าไทย')) {
      selectedDress = 'ผ้าไทย';
    }

    const attPaths = getEventAttachments(event);
    const attSizes = getEventAttachmentSizes(event);
    const eventAttachments = attPaths.map((fp, idx) => ({
      file_name: fp,
      url: getUploadUrl(fp),
      display_name: getUploadDisplayName(fp),
      size: getRealFileSize(fp) ?? attSizes[idx] ?? null,
      icon: getFileIcon(fp),
    }));

    const groupMap = new Map((data.group_options || []).map((g) => [Number(g.id), g.name]));
    const cleanEventDescription = stripPostponeNoticeFromDescription(event.description);
    const descTokenSet = new Set(cleanEventDescription.split(/\s+/).filter(Boolean));
    const responsiblePersonsForForm = buildResponsibleOptionsForForm(
      data.responsible_persons,
      groupMap,
      data.ceremonial_teams,
      { includeLegacyTags: descTokenSet }
    );
    const { profileLookup: editProfileLookup } = getCachedProfileContext();
    const nowSQL = formatDateTimeSQL(now);
    const activeAwayMap = new Map();
    for (const away of store.getAwayRecords({ nowSQL })) {
      const pid = Number(away.id || 0);
      if (pid > 0 && (away.status_category === 'leave' || away.status_category === 'travel')) {
        activeAwayMap.set(pid, away.status_category);
      }
    }
    const postponeIndividualOptions = responsiblePersonsForForm
      .filter((p) => !p.isCollective && !p.is_transferred && !p.isLegacyOption && !isHiddenCollectiveOrSummaryPerson(p, data.ceremonial_teams))
      .map((p) => {
        const displayName = p.isActingOption
          ? `${p.name}${p.actingHolderTags?.length ? ` (${p.actingHolderTags.join(', ')})` : ''}`
          : (editProfileLookup.resolvePersonName(p) || p.name);
        const primaryHolder = p.isActingOption ? resolvePersonsForTag(p.name, data.responsible_persons)[0] : p;
        const avatar = editProfileLookup.resolvePersonAvatar(primaryHolder || p).avatar || '';
        const targetId = Number(primaryHolder?.id ?? p.id);
        const activeDuty = activeAwayMap.get(targetId);
        const storedCat = (primaryHolder?.status_category === 'leave' || primaryHolder?.status_category === 'travel')
          ? (isDutyStatusActiveNow(primaryHolder, nowSQL) ? primaryHolder.status_category : 'normal')
          : 'normal';
        const dutyCategory = activeDuty || storedCat;
        const pos = String(p.position || '').trim();
        const isHead = Boolean(p.isActingOption) || Number(p.group ?? 0) === 0 || p.name.startsWith('หน.') || pos.startsWith('หัวหน้า');
        return {
          id: p.id,
          name: p.name,
          displayName,
          position: pos,
          avatar,
          initials: Array.from(displayName).slice(0, 1).join('').toUpperCase() || '?',
          dutyCategory,
          groupId: Number(p.group ?? 0),
          groupName: p.groupName || '',
          isHead,
        };
      });
    const {
      locationOptions,
      coordinatorNameOptions,
      coordinatorPhoneOptions,
      coordinatorPhoneMap,
    } = buildFormAutocompleteOptions(data);

    await renderModuleView(req, res, 'edit', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      firstName: user?.first_name || '',
      lastName: user?.last_name || '',
      role: user?.role || 'user',
      event,
      cleanEventDescription,
      eventAttachments,
      isDisabled: event.status === 'ยกเลิก',
      status: opts.status || 'success',
      statusMsg: opts.statusMsg || null,
      postponeDateThai: event.postpone_date ? formatThaiDate(event.postpone_date, true, true) : null,
      eventDateThai: event.date ? formatThaiDate(event.date, true, true) : '',
      categories: data.event_categories,
      responsiblePersons: responsiblePersonsForForm,
      postponeIndividualOptions,
      dressOptions: data.dress_options.map((d) => d.name),
      selectedDress,
      colorTone,
      departmentOptions: data.department_options.map((d) => d.name),
      chairmanOptions: data.chairman_options.map((c) => c.name),
      locationOptions,
      coordinatorNameOptions,
      coordinatorPhoneOptions,
      coordinatorPhoneMap,
      currentYear: now.getFullYear(),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  }

  rootRouter.get(['/editEvent', '/edit.php'], requirePermission('edit_event'), (req, res) => {
    const id = Number(req.query.id);
    const event = store.getData().events.find((e) => e.id === id && !e.is_deleted);
    if (!event) {
      req.session.error = 'ไม่พบข้อมูลนัดหมายที่ต้องการแก้ไข';
      res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_manage' : '/manage'));
      return;
    }
    return renderEditForm(req, res, event, { status: 'success', statusMsg: res.locals.flashSuccess || undefined });
  });

  rootRouter.post(
    ['/editEvent', '/edit.php'],
    requirePermission('edit_event'),
    upload.fields([
      { name: 'files', maxCount: 15 },
      { name: 'file', maxCount: 15 },
      { name: 'postpone_file', maxCount: 1 },
      { name: 'cancel_file', maxCount: 1 },
    ]),
    optimizeUploadedImages('attachment'),
    async (req, res) => {
      const id = Number(req.query.id || req.body.id);
      const data = store.getData();
      const event = data.events.find((e) => e.id === id && !e.is_deleted);
      const files = req.files || {};
      const uploadedMainFiles = collectMulterFieldFiles(req, ['files', 'file']);
      if (!event) {
        for (const f of [...uploadedMainFiles, ...(files.postpone_file || []), ...(files.cancel_file || [])]) {
          removeUnreferencedUploadFile(toRelativeUploadPath(f.path), false);
        }
        req.session.error = 'ไม่พบข้อมูลนัดหมาย';
        res.redirect(appendDeviceQuery(req, isEffectiveMobile(req) ? '/m_manage' : '/manage'));
        return;
      }

      const nowSQL = formatDateTimeSQL(getBangkokNow());
      const user = res.locals.currentUser;
      const actorName = user ? `${user.first_name} ${user.last_name}`.trim() : 'ผู้ดูแลระบบ';
      const previousStatus = event.status || 'ปกติ';
      const beforeSnapshot = {
        ...event,
        ...(Array.isArray(event.file_names) ? { file_names: [...event.file_names] } : {}),
        ...(Array.isArray(event.file_sizes) ? { file_sizes: [...event.file_sizes] } : {}),
      };

      if ((req.body.postpone || req.body.cancel || req.body.restore) && !hasPermission(user?.role, 'postpone_cancel_event')) {
        for (const f of [...uploadedMainFiles, ...(files.postpone_file || []), ...(files.cancel_file || [])]) {
          removeUnreferencedUploadFile(toRelativeUploadPath(f.path), false);
        }
        await renderEditForm(req, res, event, {
          status: 'danger',
          statusMsg: 'ไม่มีสิทธิ์เลื่อนหรือยกเลิกนัดหมายตามที่ผู้ดูแลระบบกำหนด',
        });
        return;
      }

      if (req.body.postpone) {
        const noDate = Boolean(req.body.no_date);
        const newDate = noDate ? null : parseInputDate(req.body.new_date);
        const newTimeFrom = req.body.new_time_from ? `${String(req.body.new_time_from).slice(0, 5)}:00` : event.time_from;
        const newTimeTo = req.body.new_time_to ? `${String(req.body.new_time_to).slice(0, 5)}:00` : event.time_to;
        const rawNewLocation = String(req.body.new_location ?? req.body.postpone_location ?? '').trim();
        const origLocation = String(event.location || '').trim();
        const postponeLocation = rawNewLocation && rawNewLocation !== origLocation ? rawNewLocation : null;
        const rawDescArray = req.body['new_description_persons[]'] ?? req.body.new_description_persons;
        const fallbackDescFromArray = Array.isArray(rawDescArray)
          ? rawDescArray.map((s) => String(s || '').trim()).filter(Boolean).join(' ')
          : rawDescArray
            ? String(rawDescArray).trim()
            : '';
        const rawNewDesc = String(req.body.new_description ?? req.body.new_operator ?? req.body.postpone_description ?? fallbackDescFromArray ?? '').trim();
        const origDesc = stripPostponeNoticeFromDescription(event.description);
        const postponeDescription = rawNewDesc && rawNewDesc !== origDesc ? rawNewDesc : null;
        const rawNewChairman = String(req.body.new_chairman ?? req.body.postpone_chairman ?? '').trim();
        const origChairman = String(event.chairman || '').trim();
        const postponeChairman = rawNewChairman && rawNewChairman !== origChairman ? rawNewChairman : null;
        const postponeFile = files.postpone_file?.[0];
        const postponeRelPath = postponeFile ? toRelativeUploadPath(postponeFile.path) : null;
        const oldPostponeFile = event.postpone_file_name;

        if (postponeChairman && postponeChairman !== 'อื่นๆ') {
          const existsChair = data.chairman_options.some(
            (c) => c.name.trim().toLowerCase() === postponeChairman.toLowerCase()
          );
          if (!existsChair) {
            if (!data.nextIds.chairmans) data.nextIds.chairmans = 10;
            const newChair = { id: data.nextIds.chairmans++, name: postponeChairman };
            data.chairman_options.push(newChair);
            await store.syncSimpleOptionWrite('chairman_options', newChair, true);
          }
        }

        event.status = 'เลื่อน';
        event.postpone_date = newDate;
        event.postpone_time_from = noDate ? null : newTimeFrom;
        event.postpone_time_to = noDate ? null : newTimeTo;
        event.postpone_location = postponeLocation;
        event.postpone_description = postponeDescription;
        event.postpone_chairman = postponeChairman;
        if (postponeRelPath) event.postpone_file_name = postponeRelPath;
        event.updated_by = actorName;
        event.updated = nowSQL;

        const postponeChanges = computeEventFieldChanges(beforeSnapshot, event, data.event_categories);
        let postponeMysqlSaved = await store.syncEventWrite(event, true, { previousStatus, changedBy: actorName, changes: postponeChanges });

        if (newDate) {
          const effectiveDesc = postponeDescription || origDesc;
          let clonedAttendees = event.attendees;
          if (postponeDescription) {
            const enrichedResp = enrichResponsiblePersons(
              data.responsible_persons,
              new Map((data.group_options || []).map((g) => [Number(g.id), g.name])),
              data.ceremonial_teams
            );
            const attendeeEmails = [];
            for (const token of postponeDescription.split(/\s+/).filter(Boolean)) {
              const tokLower = token.toLowerCase();
              const matchedPersons = resolvePersonsForTag(token, data.responsible_persons);
              const fallbackCollective = matchedPersons.length === 0
                ? enrichedResp.filter((item) => item.name.trim().toLowerCase() === tokLower)
                : [];
              for (const p of [...matchedPersons, ...fallbackCollective]) {
                if (p.email && p.email.trim()) {
                  for (const em of p.email.trim().split(/\s+/)) {
                    if (em.includes('@')) attendeeEmails.push(em);
                  }
                }
              }
            }
            clonedAttendees = Array.from(new Set(attendeeEmails)).join(' ');
          }

          const cloned = {
            ...event,
            id: data.nextIds.events++,
            date: newDate,
            time_from: newTimeFrom,
            time_to: newTimeTo,
            location: postponeLocation || event.location,
            chairman: postponeChairman || event.chairman,
            attendees: clonedAttendees,
            status: 'ปกติ',
            original_event_id: event.id,
            description: effectiveDesc,
            postpone_date: null,
            postpone_time_from: null,
            postpone_time_to: null,
            postpone_file_name: null,
            postpone_location: null,
            postpone_description: null,
            postpone_chairman: null,
            cancel_reason: null,
            cancel_file_name: null,
            cancelled_by: null,
            cancelled_at: null,
            google_calendar_event_id: null,
            synced: 0,
            notified: 0,
            notified_1hour: 0,
            notified_tomorrow: 0,
            created_by: actorName,
            updated_by: null,
            file_name: postponeRelPath || event.file_name,
            file_size: postponeFile ? postponeFile.size : event.file_size,
            file_names: postponeRelPath
              ? [postponeRelPath]
              : (Array.isArray(event.file_names) ? [...event.file_names] : undefined),
            file_sizes: postponeFile
              ? [postponeFile.size]
              : (Array.isArray(event.file_sizes) ? [...event.file_sizes] : undefined),
            created_at: nowSQL,
            updated: nowSQL,
          };
          data.events.push(cloned);
          const clonedSaved = await store.syncEventWrite(cloned, true, { changedBy: actorName });
          if (!clonedSaved) postponeMysqlSaved = false;
          void syncEventToGoogleCalendar(cloned, actorName);
        }

        if (postponeRelPath && oldPostponeFile && oldPostponeFile !== postponeRelPath) {
          removeUnreferencedUploadFile(oldPostponeFile, isUploadFileStillReferenced(data.events, oldPostponeFile));
        }

        const auditExtras = [
          postponeLocation ? `สถานที่ใหม่: ${postponeLocation}` : '',
          postponeDescription ? `ผู้ปฏิบัติใหม่: ${postponeDescription}` : '',
          postponeChairman ? `ประธานใหม่: ${postponeChairman}` : '',
        ].filter(Boolean);
        store.logAudit(
          user?.username || 'user',
          actorName,
          'POSTPONE_EVENT',
          'event',
          event.id,
          `เลื่อนนัดหมาย: ${event.title}${newDate ? ' -> ' + newDate : ' (ยังไม่ระบุวันใหม่)'}${auditExtras.length ? ` (${auditExtras.join(', ')})` : ''}`
        );
        void notifyEventViaWebPush(event, 'postpone');
        void syncEventToGoogleCalendar(event, actorName, postponeChanges);
        const postponedClonedAutoCount = newDate
          ? (store.getData().person_travels || []).filter((t) => Number(t.source_event_id) && Number(t.source_event_id) === (data.events.find((e) => e.original_event_id === event.id)?.id || -1)).length
          : 0;
        const postponeTravelNote = postponedClonedAutoCount > 0
          ? ` และอัปเดตไปราชการต่างจังหวัดอัตโนมัติ ${postponedClonedAutoCount} รายการ`
          : '';
        if (!postponeMysqlSaved) {
          const mysqlErr = store.getMysqlStatus().lastError || 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้';
          await renderEditForm(req, res, event, {
            status: 'warning',
            statusMsg: `บันทึกการเลื่อนนัดหมายในเครื่องแล้ว แต่ไม่สามารถบันทึกลงฐานข้อมูล MySQL ได้: ${mysqlErr}`,
          });
          return;
        }
        await renderEditForm(req, res, event, { status: 'warning', statusMsg: `บันทึกการเลื่อนนัดหมายเรียบร้อยแล้ว${postponeTravelNote}` });
        return;
      }

      if (req.body.cancel) {
        const cancelFile = files.cancel_file?.[0];
        const cancelRelPath = cancelFile ? toRelativeUploadPath(cancelFile.path) : null;
        const oldCancelFile = event.cancel_file_name;
        event.status = 'ยกเลิก';
        event.cancel_reason = String(req.body.cancel_reason || '').trim();
        if (cancelRelPath) event.cancel_file_name = cancelRelPath;
        event.cancelled_by = actorName;
        event.cancelled_at = nowSQL;
        event.updated_by = actorName;
        event.updated = nowSQL;
        if (cancelRelPath && oldCancelFile && oldCancelFile !== cancelRelPath) {
          removeUnreferencedUploadFile(oldCancelFile, isUploadFileStillReferenced(data.events, oldCancelFile));
        }
        const cancelChanges = computeEventFieldChanges(beforeSnapshot, event, data.event_categories);
        const cancelMysqlSaved = await store.syncEventWrite(event, true, {
          previousStatus,
          changedBy: actorName,
          reason: event.cancel_reason || undefined,
          changes: cancelChanges,
        });
        store.logAudit(user?.username || 'user', actorName, 'CANCEL_EVENT', 'event', event.id, `ยกเลิกนัดหมาย: ${event.title}`);
        void notifyEventViaWebPush(event, 'cancel');
        void syncEventToGoogleCalendar(event, actorName, cancelChanges);
        if (!cancelMysqlSaved) {
          const mysqlErr = store.getMysqlStatus().lastError || 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้';
          await renderEditForm(req, res, event, {
            status: 'warning',
            statusMsg: `ยกเลิกนัดหมายในเครื่องแล้ว แต่ไม่สามารถบันทึกลงฐานข้อมูล MySQL ได้: ${mysqlErr}`,
          });
          return;
        }
        await renderEditForm(req, res, event, { status: 'danger', statusMsg: 'ยกเลิกนัดหมายเรียบร้อยแล้ว' });
        return;
      }

      if (req.body.restore) {
        const oldPostponeFile = event.postpone_file_name;
        const oldCancelFile = event.cancel_file_name;
        event.status = 'ปกติ';
        event.postpone_date = null;
        event.postpone_time_from = null;
        event.postpone_time_to = null;
        event.postpone_file_name = null;
        event.postpone_location = null;
        event.postpone_description = null;
        event.postpone_chairman = null;
        event.cancel_reason = null;
        event.cancel_file_name = null;
        event.cancelled_by = null;
        event.cancelled_at = null;
        event.updated_by = actorName;
        event.updated = nowSQL;
        const removedClones = data.events.filter((e) => e.original_event_id === event.id);
        data.events = data.events.filter((e) => e.original_event_id !== event.id);
        for (const rc of removedClones) {
          void deleteEventFromGoogleCalendar(rc.google_calendar_event_id, {
            eventId: rc.id,
            title: rc.title,
            actorName,
          });
        }
        removeUnreferencedUploadFile(oldPostponeFile, isUploadFileStillReferenced(data.events, oldPostponeFile));
        removeUnreferencedUploadFile(oldCancelFile, isUploadFileStillReferenced(data.events, oldCancelFile));
        const restoreChanges = computeEventFieldChanges(beforeSnapshot, event, data.event_categories);
        const restoreMysqlSaved = await store.syncEventWrite(event, true, { previousStatus, changedBy: actorName, changes: restoreChanges });
        await store.syncEventsDeleteByOriginal(event.id);
        store.logAudit(user?.username || 'user', actorName, 'RESTORE_EVENT', 'event', event.id, `คืนสถานะปกตินัดหมาย: ${event.title}`);
        void syncEventToGoogleCalendar(event, actorName, restoreChanges);
        if (!restoreMysqlSaved) {
          const mysqlErr = store.getMysqlStatus().lastError || 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้';
          await renderEditForm(req, res, event, {
            status: 'warning',
            statusMsg: `คืนสถานะปกติในเครื่องแล้ว แต่ไม่สามารถบันทึกลงฐานข้อมูล MySQL ได้: ${mysqlErr}`,
          });
          return;
        }
        await renderEditForm(req, res, event, { status: 'success', statusMsg: 'คืนสถานะปกติเรียบร้อยแล้ว' });
        return;
      }

      // Normal update
      const pickFirstNonEmpty = (val) => {
        if (Array.isArray(val)) {
          for (const item of val) {
            const s = String(item ?? '').trim();
            if (s) return s;
          }
          return '';
        }
        return String(val ?? '').trim();
      };
      const parseStrictYMD = (raw) => {
        const parsed = parseInputDate(raw != null ? String(raw) : undefined);
        if (!parsed || !/^\d{4}-\d{2}-\d{2}$/.test(parsed)) return null;
        const [y, m, d] = parsed.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return null;
        return parsed;
      };
      const cleanupUploadedMainAndRenderError = async (msg) => {
        for (const f of uploadedMainFiles) {
          removeUnreferencedUploadFile(toRelativeUploadPath(f.path), false);
        }
        await renderEditForm(req, res, event, {
          status: 'danger',
          statusMsg: msg,
        });
      };

      const durationMode = String(req.body.duration_mode || 'single').trim() === 'multi' ? 'multi' : 'single';
      const rawDateInput = pickFirstNonEmpty(req.body.date);
      const rawEndDateInput = pickFirstNonEmpty(req.body.end_date);
      const dateParsed = parseStrictYMD(rawDateInput) || beforeSnapshot.date;
      const endDateParsed = durationMode === 'multi' ? parseStrictYMD(rawEndDateInput) : null;
      const timeFromRaw = pickFirstNonEmpty(req.body.time_from);
      const timeToRaw = pickFirstNonEmpty(req.body.time_to);

      const extraDates = [];
      if (durationMode === 'multi') {
        if (!dateParsed) {
          await cleanupUploadedMainAndRenderError('กรุณาเลือกวันที่เริ่มต้นให้ครบถ้วน');
          return;
        }
        if (!endDateParsed) {
          await cleanupUploadedMainAndRenderError('กรุณาเลือกวันสิ้นสุดให้ครบถ้วน');
          return;
        }
        if (endDateParsed <= dateParsed) {
          await cleanupUploadedMainAndRenderError('กรณีมากกว่า 1 วัน กรุณาเลือกวันสิ้นสุดที่มากกว่าวันเริ่มต้น');
          return;
        }
        const [sy, sm, sd] = dateParsed.split('-').map(Number);
        const [ey, em, ed] = endDateParsed.split('-').map(Number);
        const startUtcMs = Date.UTC(sy, sm - 1, sd);
        const endUtcMs = Date.UTC(ey, em - 1, ed);
        const totalDays = Math.floor((endUtcMs - startUtcMs) / 86400000) + 1;
        if (totalDays > 60) {
          await cleanupUploadedMainAndRenderError('สามารถสร้างวาระงานต่อเนื่องได้สูงสุด 60 วันต่อครั้ง');
          return;
        }
        for (let ms = startUtcMs + 86400000; ms <= endUtcMs; ms += 86400000) {
          const dt = new Date(ms);
          extraDates.push(
            `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
          );
        }
      }

      const candidate = { ...beforeSnapshot };
      candidate.title = String(req.body.title || candidate.title).trim();
      candidate.category_id = Number(req.body.category_id) || candidate.category_id;
      candidate.date = dateParsed || candidate.date;
      if (timeFromRaw) candidate.time_from = timeFromRaw.length === 5 ? `${timeFromRaw}:00` : timeFromRaw;
      if (timeToRaw) candidate.time_to = timeToRaw.length === 5 ? `${timeToRaw}:00` : timeToRaw;
      candidate.location = String(req.body.location || '').trim();

      const rawRespPersons = req.body['responsible_persons[]'] ?? req.body['responsible_persons'];
      const selectedNames = Array.isArray(rawRespPersons)
        ? rawRespPersons.map((v) => String(v ?? '').trim()).filter(Boolean)
        : rawRespPersons
          ? [String(rawRespPersons).trim()].filter(Boolean)
          : [];
      let descValue = String(req.body.description || '').trim();
      if (!descValue && selectedNames.length > 0) {
        descValue = selectedNames.join(' ');
      }
      candidate.description = descValue;

      let dress = String(req.body.dress ?? candidate.Dress ?? '').trim();
      const additionalDress = String(req.body.additionalDressInfo || '').trim();
      if (dress === 'ผ้าไทย' && additionalDress) {
        dress = `ผ้าไทย (${additionalDress})`;
      } else if (dress.startsWith('ผ้าไทย (') && Object.prototype.hasOwnProperty.call(req.body, 'additionalDressInfo')) {
        dress = additionalDress ? `ผ้าไทย (${additionalDress})` : 'ผ้าไทย';
      }
      candidate.Dress = dress;

      let dept = String(req.body.department || '').trim();
      if ((dept === 'อื่นๆ' || !dept) && req.body.custom_department) dept = String(req.body.custom_department).trim();
      candidate.department = dept;

      let chair = String(req.body.chairman || '').trim();
      if ((chair === 'อื่นๆ' || !chair) && req.body.custom_chairman) chair = String(req.body.custom_chairman).trim();
      candidate.chairman = chair;

      candidate.coordinator_name = String(req.body.coordinator_name || '').trim();
      candidate.coordinator_phone = String(req.body.coordinator_phone || '').trim();

      if (!candidate.title || !candidate.date || !candidate.location || !candidate.Dress || !candidate.department) {
        await cleanupUploadedMainAndRenderError('กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน');
        return;
      }

      const attendeeEmails = [];
      for (const name of selectedNames) {
        const matchedPersons = resolvePersonsForTag(name, data.responsible_persons);
        for (const p of matchedPersons) {
          if (p.email && p.email.trim()) {
            for (const em of p.email.trim().split(/\s+/)) {
              if (em.includes('@')) attendeeEmails.push(em);
            }
          }
        }
      }
      const computedAttendees = Array.from(new Set(attendeeEmails)).join(' ');
      const explicitAttendees = String(req.body.attendees || '').trim();
      const normDescBefore = String(beforeSnapshot.description || '').replace(/\s+/g, ' ').trim();
      const normDescAfter = String(candidate.description || '').replace(/\s+/g, ' ').trim();
      candidate.attendees =
        explicitAttendees ||
        (normDescAfter === normDescBefore && beforeSnapshot.attendees !== undefined
          ? String(beforeSnapshot.attendees || '').trim()
          : computedAttendees);

      const prevFiles = getEventAttachments(beforeSnapshot);
      const prevSizes = getEventAttachmentSizes(beforeSnapshot);
      const removeSet = new Set();
      const rawRemoveFiles = req.body['remove_files[]'] ?? req.body.remove_files;
      if (Array.isArray(rawRemoveFiles)) {
        for (const item of rawRemoveFiles) {
          const s = String(item || '').trim();
          if (s) removeSet.add(s);
        }
      } else if (typeof rawRemoveFiles === 'string' && rawRemoveFiles.trim()) {
        removeSet.add(rawRemoveFiles.trim());
      }
      if (req.body.remove_file === '1') {
        prevFiles.forEach((fp) => removeSet.add(fp));
      }

      const keptFiles = [];
      const keptSizes = [];
      const removedPaths = [];
      prevFiles.forEach((fp, idx) => {
        if (removeSet.has(fp)) {
          removedPaths.push(fp);
        } else {
          keptFiles.push(fp);
          keptSizes.push(prevSizes[idx] ?? getRealFileSize(fp));
        }
      });

      const newFiles = [];
      const newSizes = [];
      for (const f of uploadedMainFiles) {
        const rel = toRelativeUploadPath(f.path);
        if (!rel) continue;
        if (keptFiles.length + newFiles.length >= 15) {
          removeUnreferencedUploadFile(rel, false);
          continue;
        }
        if (!keptFiles.includes(rel) && !newFiles.includes(rel)) {
          newFiles.push(rel);
          newSizes.push(f.size);
        }
      }

      const finalFiles = [...keptFiles, ...newFiles];
      const finalSizes = [...keptSizes, ...newSizes].map((sz) =>
        typeof sz === 'number' && Number.isFinite(sz) ? sz : 0
      );

      if (finalFiles.length > 0) {
        candidate.file_names = finalFiles;
        candidate.file_sizes = finalSizes;
        candidate.file_name = finalFiles[0];
        candidate.file_size = keptFiles.length > 0 ? (keptSizes[0] ?? null) : (newSizes[0] ?? null);
      } else {
        delete candidate.file_names;
        delete candidate.file_sizes;
        candidate.file_name = null;
        candidate.file_size = null;
      }

      if (candidate.date !== beforeSnapshot.date) {
        candidate.notified_1hour = 0;
        candidate.notified_tomorrow = 0;
      }

      const editChanges = computeEventFieldChanges(beforeSnapshot, candidate, data.event_categories);
      if (editChanges.length === 0 && extraDates.length === 0) {
        for (const fp of newFiles) {
          removeUnreferencedUploadFile(fp, false);
        }
        await renderEditForm(req, res, event, {
          status: 'info',
          statusMsg: 'ไม่มีข้อมูลที่มีการแก้ไข จึงไม่มีการบันทึกข้อมูลซ้ำลงในฐานข้อมูล MySQL',
        });
        return;
      }

      let mysqlSaved = true;

      if (editChanges.length > 0) {
        Object.assign(event, candidate);
        if (finalFiles.length === 0) {
          delete event.file_names;
          delete event.file_sizes;
        }

        if (dept && dept !== 'อื่นๆ') {
          const existsDept = data.department_options.some(
            (d) => d.name.trim().toLowerCase() === dept.toLowerCase()
          );
          if (!existsDept) {
            if (!data.nextIds.departments) data.nextIds.departments = 10;
            const newDept = { id: data.nextIds.departments++, name: dept };
            data.department_options.push(newDept);
            await store.syncSimpleOptionWrite('department_options', newDept, true);
          }
        }
        if (chair && chair !== 'อื่นๆ') {
          const existsChair = data.chairman_options.some(
            (c) => c.name.trim().toLowerCase() === chair.toLowerCase()
          );
          if (!existsChair) {
            if (!data.nextIds.chairmans) data.nextIds.chairmans = 10;
            const newChair = { id: data.nextIds.chairmans++, name: chair };
            data.chairman_options.push(newChair);
            await store.syncSimpleOptionWrite('chairman_options', newChair, true);
          }
        }

        for (const oldFp of removedPaths) {
          if (!finalFiles.includes(oldFp)) {
            removeUnreferencedUploadFile(oldFp, isUploadFileStillReferenced(data.events, oldFp));
          }
        }

        event.updated_by = actorName;
        event.updated = nowSQL;

        mysqlSaved = await store.syncEventWrite(event, true, { changedBy: actorName, changes: editChanges });
        store.logAudit(user?.username || 'user', actorName, 'UPDATE_EVENT', 'event', event.id, `แก้ไขนัดหมาย: ${event.title}`);
        void notifyEventViaWebPush(event, 'update');
        void syncEventToGoogleCalendar(event, actorName, editChanges);
      }

      const createdExtraEvents = [];
      if (extraDates.length > 0) {
        const totalDaysCount = extraDates.length + 1;
        for (const extraDate of extraDates) {
          const extraEv = {
            id: data.nextIds.events++,
            title: event.title,
            date: extraDate,
            time_from: event.time_from,
            time_to: event.time_to,
            location: event.location,
            description: event.description,
            Dress: event.Dress,
            department: event.department,
            file_name: finalFiles[0] || null,
            file_size: finalFiles.length > 0 ? (finalSizes[0] ?? null) : null,
            ...(finalFiles.length > 0
              ? { file_names: [...finalFiles], file_sizes: [...finalSizes] }
              : {}),
            chairman: event.chairman,
            coordinator_name: event.coordinator_name,
            coordinator_phone: event.coordinator_phone,
            attendees: event.attendees,
            category_id: event.category_id,
            status: 'ปกติ',
            created_by: actorName,
            updated_by: null,
            updated: nowSQL,
            created_at: nowSQL,
            notified: 0,
            notified_1hour: 0,
            notified_tomorrow: 0,
          };
          data.events.push(extraEv);
          const savedExtra = await store.syncEventWrite(extraEv, true, { changedBy: actorName });
          if (!savedExtra) mysqlSaved = false;
          store.logAudit(
            user?.username || 'user',
            actorName,
            'CREATE_EVENT',
            'event',
            extraEv.id,
            `เพิ่มนัดหมายต่อเนื่องจากการแก้ไข (${totalDaysCount} วัน): ${extraEv.title} (${extraEv.date})`
          );
          void notifyEventViaWebPush(extraEv, 'create');
          void syncEventToGoogleCalendar(extraEv, actorName);
          createdExtraEvents.push(extraEv);
        }
      }

      const affectedIdSet = new Set([
        Number(event.id),
        ...createdExtraEvents.map((ev) => Number(ev.id)),
      ]);
      const updatedAutoTravelCount = (store.getData().person_travels || []).filter((t) =>
        affectedIdSet.has(Number(t.source_event_id))
      ).length;
      if (!mysqlSaved) {
        const mysqlErr = store.getMysqlStatus().lastError || 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้';
        await renderEditForm(req, res, event, {
          status: 'warning',
          statusMsg: `บันทึกข้อมูลในเครื่องแล้ว แต่ไม่สามารถบันทึกลงฐานข้อมูล MySQL ได้: ${mysqlErr}`,
        });
        return;
      }
      let updateMsg = 'บันทึกข้อมูลเรียบร้อยแล้ว';
      if (createdExtraEvents.length > 0) {
        const rangeLabel = `${formatThaiShortDate(event.date)} – ${formatThaiShortDate(extraDates[extraDates.length - 1])}`;
        updateMsg =
          updatedAutoTravelCount > 0
            ? `บันทึกข้อมูลเรียบร้อยแล้ว (สร้างวาระงานต่อเนื่องรวม ${createdExtraEvents.length + 1} วัน · ${rangeLabel} · ซิงค์ไปราชการต่างจังหวัดอัตโนมัติ ${updatedAutoTravelCount} รายการ)`
            : `บันทึกข้อมูลเรียบร้อยแล้ว (สร้างวาระงานต่อเนื่องรวม ${createdExtraEvents.length + 1} วัน · ${rangeLabel})`;
      } else if (updatedAutoTravelCount > 0) {
        updateMsg = `บันทึกข้อมูลเรียบร้อยแล้ว (ซิงค์ไปราชการต่างจังหวัดอัตโนมัติ ${updatedAutoTravelCount} รายการ)`;
      }
      await renderEditForm(req, res, event, { status: 'success', statusMsg: updateMsg });
    }
  );

  // Chairman CRUD
  rootRouter.get(['/chairman', '/chairman.php'], requirePermission('page_chairman'), async (req, res) => {
    const startMs = Date.now();
    const data = store.getData();
    const today = formatYMD(getBangkokNow());
    const searchQuery = String(req.query.search || '').trim();
    const showDuplicatesOnly = String(req.query.dup || '') === '1';

    const usageByExactName = buildEventFieldUsageMap((data.events || []).filter((e) => !e.is_deleted), 'chairman');
    const dupAnalysis = analyzeOptionDuplicates(data.chairman_options || [], usageByExactName);

    let filtered = data.chairman_options || [];
    if (searchQuery) {
      const qLower = searchQuery.toLowerCase();
      filtered = filtered.filter((c) => c.name.toLowerCase().includes(qLower));
    }
    if (showDuplicatesOnly) {
      filtered = filtered.filter((c) => Boolean(dupAnalysis.byId[c.id]));
    }

    await renderModuleView(req, res, 'chairman', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      totalChairmans: (data.chairman_options || []).length,
      searchQuery,
      showDuplicatesOnly,
      chairmanList: filtered,
      allChairmans: (data.chairman_options || []).map((c) => ({ id: c.id, name: c.name })),
      duplicateSummary: dupAnalysis,
      actionMessage: res.locals.flashSuccess || res.locals.flashError || null,
      actionType: res.locals.flashError ? 'error' : 'success',
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/chairman', '/chairman.php'], requirePermission('page_chairman'), async (req, res) => {
    const data = store.getData();
    const action = String(req.body.action || '');
    const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
    const id = Number(req.body.id);
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    const wantsJson =
      String(req.headers.accept || '').includes('application/json') ||
      req.headers['x-requested-with'] === 'XMLHttpRequest' ||
      req.is('application/json');

    if (action === 'check_duplicates') {
      const usageByExactName = buildEventFieldUsageMap((data.events || []).filter((e) => !e.is_deleted), 'chairman');
      const dupAnalysis = analyzeOptionDuplicates(data.chairman_options || [], usageByExactName);
      res.json({
        success: true,
        total: dupAnalysis.total,
        duplicateGroupCount: dupAnalysis.duplicateGroupCount,
        duplicateExtraCount: dupAnalysis.duplicateExtraCount,
        duplicateTotalItemsCount: dupAnalysis.duplicateTotalItemsCount,
        groups: dupAnalysis.groups,
      });
      return;
    }

    if (!hasPermission(actor?.role, 'manage_master_options')) {
      const errMsg = 'ไม่มีสิทธิ์เพิ่ม แก้ไข หรือลบรายชื่อประธานในระบบ';
      if (wantsJson) {
        res.status(403).json({ success: false, message: errMsg });
        return;
      }
      req.session.error = errMsg;
      res.redirect('/chairman');
      return;
    }

    if (action === 'delete_duplicates') {
      const usageByExactName = buildEventFieldUsageMap((data.events || []).filter((e) => !e.is_deleted), 'chairman');
      const dupAnalysis = analyzeOptionDuplicates(data.chairman_options || [], usageByExactName);
      if (dupAnalysis.duplicateExtraCount === 0) {
        const msg = 'ไม่พบรายชื่อประธานที่ซ้ำกันในระบบ';
        if (wantsJson) {
          res.json({ success: true, deletedCount: 0, message: msg });
          return;
        }
        req.session.success = msg;
        res.redirect('/chairman');
        return;
      }

      const mode = String(req.body.mode || 'auto');
      const requestedIds = parseDuplicateDeleteIds(req.body.ids ?? req.body['ids[]']);
      const allowedExtraIds = new Set(dupAnalysis.groups.flatMap((g) => g.extraIds));
      const allDupIds = new Set(Object.keys(dupAnalysis.byId).map(Number));

      let idsToDelete = [];
      if (mode === 'selected' && requestedIds.length > 0) {
        const requestedSet = new Set(requestedIds.filter((x) => allDupIds.has(x)));
        for (const g of dupAnalysis.groups) {
          const groupSelected = g.items.filter((it) => requestedSet.has(it.id));
          if (groupSelected.length >= g.items.length) {
            idsToDelete.push(...groupSelected.filter((it) => !it.isPrimary).map((it) => it.id));
          } else {
            idsToDelete.push(...groupSelected.map((it) => it.id));
          }
        }
      } else {
        idsToDelete = [...allowedExtraIds];
      }

      const deleteSet = new Set(idsToDelete);
      const removedItems = (data.chairman_options || []).filter((c) => deleteSet.has(c.id));
      if (removedItems.length === 0) {
        const msg = 'ไม่พบรายการซ้ำที่เลือกสำหรับลบ';
        if (wantsJson) {
          res.json({ success: false, deletedCount: 0, message: msg });
          return;
        }
        req.session.error = msg;
        res.redirect('/chairman');
        return;
      }

      data.chairman_options = (data.chairman_options || []).filter((c) => !deleteSet.has(c.id));
      for (const item of removedItems) {
        await store.syncSimpleOptionDelete('chairman_options', item.id);
      }
      store.save();
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'DELETE_DUPLICATE_CHAIRMAN',
        'chairman',
        removedItems[0].id,
        `ลบรายชื่อประธานที่ซ้ำจำนวน ${removedItems.length} รายการ: ${removedItems.map((i) => `#${i.id} ${i.name}`).slice(0, 5).join(', ')}`
      );
      const msg = `ลบรายชื่อประธานที่ซ้ำเรียบร้อยแล้ว (${removedItems.length} รายการ)`;
      if (wantsJson) {
        res.json({ success: true, deletedCount: removedItems.length, message: msg });
        return;
      }
      req.session.success = msg;
      res.redirect('/chairman');
      return;
    }

    if (action === 'add' && name) {
      const norm = normalizeOptionText(name);
      const dup = (data.chairman_options || []).find((c) => normalizeOptionText(c.name) === norm);
      if (dup) {
        req.session.error = `มีรายชื่อประธาน "${name}" อยู่ในระบบแล้ว (ซ้ำกับรหัส #${dup.id})`;
      } else {
        const newItem = { id: data.nextIds.chairmans++, name };
        data.chairman_options.push(newItem);
        await store.syncSimpleOptionWrite('chairman_options', newItem, true);
        store.logAudit(actor?.username || 'admin', actorName, 'CREATE_CHAIRMAN', 'chairman', newItem.id, `เพิ่มประธาน: ${name}`);
        req.session.success = 'เพิ่มข้อมูลประธานเรียบร้อยแล้ว';
      }
    } else if (action === 'edit' && id && name) {
      const item = data.chairman_options.find((c) => c.id === id);
      if (!item) {
        req.session.error = 'ไม่พบข้อมูลประธานที่ต้องการแก้ไข';
      } else {
        const norm = normalizeOptionText(name);
        const dup = (data.chairman_options || []).find((c) => c.id !== id && normalizeOptionText(c.name) === norm);
        if (dup) {
          req.session.error = `มีรายชื่อประธาน "${name}" อยู่ในระบบแล้ว (ซ้ำกับรหัส #${dup.id})`;
        } else {
          item.name = name;
          await store.syncSimpleOptionWrite('chairman_options', item, false);
          store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_CHAIRMAN', 'chairman', id, `แก้ไขประธาน: ${name}`);
          req.session.success = 'แก้ไขข้อมูลประธานเรียบร้อยแล้ว';
        }
      }
    } else if (action === 'delete' && id) {
      const item = data.chairman_options.find((c) => c.id === id);
      data.chairman_options = data.chairman_options.filter((c) => c.id !== id);
      await store.syncSimpleOptionDelete('chairman_options', id);
      store.save();
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_CHAIRMAN', 'chairman', id, `ลบประธาน: ${item?.name || id}`);
      req.session.success = 'ลบข้อมูลประธานเรียบร้อยแล้ว';
    }
    res.redirect('/chairman');
  });

  // Dress CRUD
  rootRouter.get(['/dress', '/dress.php'], requirePermission('page_dress'), async (req, res) => {
    const startMs = Date.now();
    const today = formatYMD(getBangkokNow());
    const data = store.getData();
    const dressList = data.dress_options || [];
    const activeEvents = (data.events || []).filter((e) => !e.is_deleted);
    const dressUsageCounts = {};
    let totalUsedEvents = 0;
    for (const ev of activeEvents) {
      const dName = String(ev.Dress || '').trim();
      if (dName) {
        totalUsedEvents++;
        dressUsageCounts[dName] = (dressUsageCounts[dName] || 0) + 1;
      }
    }
    const usedTypesCount = dressList.filter((d) => (dressUsageCounts[String(d.name || '').trim()] || 0) > 0).length;
    await renderModuleView(req, res, 'dress', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      dressOptions: dressList,
      dressUsageCounts,
      dressUsageStats: {
        usedTypesCount,
        unusedTypesCount: Math.max(0, dressList.length - usedTypesCount),
        totalUsedEvents,
        totalActiveEvents: activeEvents.length,
      },
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/dress', '/dress.php'], requirePermission('page_dress'), async (req, res) => {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const data = store.getData();
    const action = String(req.body.action || '');
    const id = Number(req.body.id);
    const name = String(req.body.name || '').trim();

    if (action === 'get' && id) {
      const item = data.dress_options.find((d) => d.id === id);
      res.json(item ? { success: true, data: item } : { success: false, message: 'ไม่พบข้อมูล' });
      return;
    }
    if (!hasPermission(res.locals.currentUser?.role, 'manage_master_options')) {
      res.status(403).json({ success: false, message: 'ไม่มีสิทธิ์เพิ่ม แก้ไข หรือลบข้อมูลการแต่งกาย' });
      return;
    }
    if (action === 'add' && name) {
      const newItem = { id: data.nextIds.dresses++, name };
      data.dress_options.push(newItem);
      await store.syncSimpleOptionWrite('dress_options', newItem, true);
      store.logAudit(actor?.username || 'admin', actorName, 'CREATE_DRESS', 'dress', newItem.id, `เพิ่มการแต่งกาย: ${name}`);
      res.json({ success: true, message: 'เพิ่มการแต่งกายเรียบร้อยแล้ว' });
      return;
    }
    if (action === 'edit' && id && name) {
      const item = data.dress_options.find((d) => d.id === id);
      if (!item) {
        res.json({ success: false, message: 'ไม่พบข้อมูล' });
        return;
      }
      const prevName = item.name;
      item.name = name;
      await store.syncSimpleOptionWrite('dress_options', item, false);
      store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_DRESS', 'dress', id, `แก้ไขการแต่งกาย: ${prevName} -> ${name}`);
      res.json({ success: true, message: 'แก้ไขการแต่งกายเรียบร้อยแล้ว' });
      return;
    }
    if (action === 'delete' && id) {
      const target = data.dress_options.find((d) => d.id === id);
      data.dress_options = data.dress_options.filter((d) => d.id !== id);
      await store.syncSimpleOptionDelete('dress_options', id);
      store.save();
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_DRESS', 'dress', id, `ลบการแต่งกาย: ${target?.name || id}`);
      res.json({ success: true, message: 'ลบการแต่งกายเรียบร้อยแล้ว' });
      return;
    }
    res.json({ success: false, message: 'ข้อมูลไม่ถูกต้อง' });
  });

  // Duty Status Management
  rootRouter.get(['/duty-status', '/duty_status', '/leaves'], requirePermission('page_duty_status'), async (req, res) => {
    const startMs = Date.now();
    await store.expireCompletedDutyStatuses();
    const lookups = await store.refreshPersonnelLookupsFromMysql();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowSQL = formatDateTimeSQL(now);
    const rawTab = String(req.query.tab || 'all').trim();
    const activeTab = ['all', 'leave', 'travel', 'normal'].includes(rawTab) ? rawTab : 'all';
    const search = String(req.query.search || '').trim();
    const subType = String(req.query.sub_type || '').trim();
    const filterGroup = String(req.query.group ?? '-1');

    const groupMap = new Map();
    for (const g of lookups.group_options) {
      groupMap.set(Number(g.id), g.name);
    }

    const allUsersForDuty = data.users || [];
    const allPersonsForDuty = (data.responsible_persons || []).filter(
      (p) => !p.is_transferred && !isHiddenCollectiveOrSummaryPerson(p, data.ceremonial_teams)
    );
    const enriched = allPersonsForDuty.map((p) => {
      const rawCat = classifyDutyCategory(p);
      const isActive = isDutyStatusCurrentOrUpcoming(p, nowSQL);
      const effectiveCat = rawCat === 'normal' ? 'normal' : (isActive ? rawCat : 'normal');
      const grpId = Number(p.group ?? 0);
      const displayName = resolvePersonFullName(p, allUsersForDuty, allPersonsForDuty) || p.name;
      const avatar = resolvePersonProfileAvatar(p, allUsersForDuty, allPersonsForDuty).avatar;
      return {
        ...p,
        name: displayName,
        rawName: p.name,
        avatar,
        group: grpId,
        groupName: groupMap.get(grpId) || `กลุ่ม ${grpId}`,
        rawCategory: rawCat,
        dutyCategory: effectiveCat,
        isCurrentOrUpcoming: isActive,
        startLabel: p.start_datetime ? formatThaiShortDate(p.start_datetime.slice(0, 10)) : '',
        endLabel: p.end_datetime ? formatThaiShortDate(p.end_datetime.slice(0, 10)) : '',
        startTimeLabel: p.start_datetime ? p.start_datetime.slice(11, 16) : '',
        endTimeLabel: p.end_datetime ? p.end_datetime.slice(11, 16) : '',
      };
    });

    const personMap = new Map();
    for (const p of enriched) {
      personMap.set(p.id, p);
    }

    const allPersonLeaves = store.getPersonLeaves();
    const allPersonTravels = store.getPersonTravels();
    const handledLeavePersonIds = new Set();
    const handledTravelPersonIds = new Set();

    const leaveRecordsRaw = allPersonLeaves
      .filter((l) => personMap.has(l.person_id) && isDutyStatusCurrentOrUpcoming(l, nowSQL))
      .map((l) => {
        const p = personMap.get(l.person_id);
        const grpId = Number(p?.group ?? 0);
        handledLeavePersonIds.add(l.person_id);
        return {
          id: l.id,
          leaveId: l.id,
          person_id: l.person_id,
          name: p?.name || `บุคลากร #${l.person_id}`,
          avatar: p?.avatar || '',
          position: p?.position || '',
          group: grpId,
          groupName: p?.groupName || groupMap.get(grpId) || `กลุ่ม ${grpId}`,
          dutyCategory: 'leave',
          leave_type: l.leave_type,
          location: l.location || '',
          start_datetime: l.start_datetime,
          end_datetime: l.end_datetime,
          details: l.details || '',
          startLabel: l.start_datetime ? formatThaiShortDate(l.start_datetime.slice(0, 10)) : '',
          endLabel: l.end_datetime ? formatThaiShortDate(l.end_datetime.slice(0, 10)) : '',
          startTimeLabel: l.start_datetime ? l.start_datetime.slice(11, 16) : '',
          endTimeLabel: l.end_datetime ? l.end_datetime.slice(11, 16) : '',
          isCurrentOrUpcoming: true,
        };
      });

    for (const p of enriched) {
      if (p.dutyCategory === 'leave' && !handledLeavePersonIds.has(p.id)) {
        handledLeavePersonIds.add(p.id);
        leaveRecordsRaw.push({
          id: p.id,
          leaveId: p.id,
          person_id: p.id,
          name: p.name,
          avatar: p.avatar || '',
          position: p.position || '',
          group: p.group,
          groupName: p.groupName,
          dutyCategory: 'leave',
          leave_type: p.leave_type || 'ลาพักผ่อน',
          location: p.location || '',
          start_datetime: p.start_datetime || '',
          end_datetime: p.end_datetime || '',
          details: p.details || '',
          startLabel: p.startLabel,
          endLabel: p.endLabel,
          startTimeLabel: p.startTimeLabel,
          endTimeLabel: p.endTimeLabel,
          isCurrentOrUpcoming: true,
        });
      }
    }

    const travelRecordsRaw = allPersonTravels
      .filter((t) => personMap.has(t.person_id) && isDutyStatusCurrentOrUpcoming(t, nowSQL))
      .map((t) => {
        const p = personMap.get(t.person_id);
        const grpId = Number(p?.group ?? 0);
        handledTravelPersonIds.add(t.person_id);
        return {
          id: t.id,
          travelId: t.id,
          person_id: t.person_id,
          name: p?.name || `บุคลากร #${t.person_id}`,
          avatar: p?.avatar || '',
          position: p?.position || '',
          group: grpId,
          groupName: p?.groupName || groupMap.get(grpId) || `กลุ่ม ${grpId}`,
          dutyCategory: 'travel',
          leave_type: t.leave_type,
          location: t.location || '',
          start_datetime: t.start_datetime,
          end_datetime: t.end_datetime,
          details: t.details || '',
          startLabel: t.start_datetime ? formatThaiShortDate(t.start_datetime.slice(0, 10)) : '',
          endLabel: t.end_datetime ? formatThaiShortDate(t.end_datetime.slice(0, 10)) : '',
          startTimeLabel: t.start_datetime ? t.start_datetime.slice(11, 16) : '',
          endTimeLabel: t.end_datetime ? t.end_datetime.slice(11, 16) : '',
          source_event_id: t.source_event_id || null,
          isCurrentOrUpcoming: true,
        };
      });

    for (const p of enriched) {
      if (p.dutyCategory === 'travel' && !handledTravelPersonIds.has(p.id)) {
        handledTravelPersonIds.add(p.id);
        travelRecordsRaw.push({
          id: p.id,
          travelId: p.id,
          person_id: p.id,
          name: p.name,
          avatar: p.avatar || '',
          position: p.position || '',
          group: p.group,
          groupName: p.groupName,
          dutyCategory: 'travel',
          leave_type: p.leave_type || 'ไปราชการ',
          location: p.location || '',
          start_datetime: p.start_datetime || '',
          end_datetime: p.end_datetime || '',
          details: p.details || '',
          startLabel: p.startLabel,
          endLabel: p.endLabel,
          startTimeLabel: p.startTimeLabel,
          endTimeLabel: p.endTimeLabel,
          source_event_id: null,
          isCurrentOrUpcoming: true,
        });
      }
    }

    const leaveCountByPerson = new Map();
    for (const r of leaveRecordsRaw) {
      leaveCountByPerson.set(r.person_id, (leaveCountByPerson.get(r.person_id) || 0) + 1);
    }
    const travelCountByPerson = new Map();
    for (const r of travelRecordsRaw) {
      travelCountByPerson.set(r.person_id, (travelCountByPerson.get(r.person_id) || 0) + 1);
    }

    const allPersonsWithCounts = enriched.map((p) => ({
      ...p,
      leaveRecordCount: leaveCountByPerson.get(p.id) || 0,
      travelRecordCount: travelCountByPerson.get(p.id) || 0,
    }));

    const matchCommon = (item) => {
      if (search) {
        const q = search.toLowerCase();
        const hit =
          item.name.toLowerCase().includes(q) ||
          (item.position || '').toLowerCase().includes(q) ||
          (item.groupName || '').toLowerCase().includes(q) ||
          (item.leave_type || '').toLowerCase().includes(q) ||
          (item.location || '').toLowerCase().includes(q) ||
          (item.details || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (filterGroup !== '-1' && String(item.group ?? 0) !== filterGroup) return false;
      if (subType && (item.leave_type || '') !== subType) return false;
      return true;
    };

    const leaveRecords = leaveRecordsRaw
      .map((r) => ({ ...r, personRecordCount: leaveCountByPerson.get(r.person_id) || 1 }))
      .filter(matchCommon)
      .sort((a, b) => (b.start_datetime || '').localeCompare(a.start_datetime || ''));

    const travelRecords = travelRecordsRaw
      .map((r) => ({ ...r, personRecordCount: travelCountByPerson.get(r.person_id) || 1 }))
      .filter(matchCommon)
      .sort((a, b) => (b.start_datetime || '').localeCompare(a.start_datetime || ''));

    const allNormalPersons = allPersonsWithCounts.filter(
      (p) => !handledLeavePersonIds.has(p.id) && !handledTravelPersonIds.has(p.id) && p.dutyCategory === 'normal'
    );
    const normalRecords = allNormalPersons.filter(matchCommon);

    const stats = {
      total: allPersonsWithCounts.length,
      normalCount: allNormalPersons.length,
      leaveCount: leaveRecordsRaw.length,
      travelCount: travelRecordsRaw.length,
    };

    await renderModuleView(req, res, 'duty_status', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      activeTab,
      search,
      subType,
      filterGroup,
      stats,
      leaveRecords,
      travelRecords,
      normalRecords,
      allPersons: allPersonsWithCounts,
      groupOptions: lookups.group_options,
      leaveTypeOptions: LEAVE_TYPE_OPTIONS,
      travelTypeOptions: TRAVEL_TYPE_OPTIONS,
      today,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/duty-status', '/duty_status'], requirePermission('manage_duty_status'), async (req, res) => {
    const data = store.getData();
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    const action = String(req.body.action || '');
    const returnTab = String(req.body.return_tab || 'all').trim();
    const redirectUrl = returnTab && returnTab !== 'all' ? `/duty-status?tab=${encodeURIComponent(returnTab)}` : '/duty-status';

    const normalizeDt = (raw) => {
      const val = String(raw || '').trim();
      if (!val) return null;
      if (val.length === 16) return `${val.replace('T', ' ')}:00`;
      return val.replace('T', ' ');
    };

    if (action === 'clear_status') {
      const personId = Number(req.body.person_id);
      const person = data.responsible_persons.find((p) => p.id === personId);
      if (!person) {
        req.session.error = 'ไม่พบข้อมูลบุคลากรที่เลือก';
        res.redirect(redirectUrl);
        return;
      }
      const allLeaves = store.getPersonLeaves(personId);
      for (const l of allLeaves) await store.deleteLeaveRecord(l.id, actor?.username || actorName);
      const allTravels = store.getPersonTravels(personId);
      for (const t of allTravels) await store.deleteTravelRecord(t.id, actor?.username || actorName);
      person.status_category = 'normal';
      person.leave_type = null;
      person.location = null;
      person.start_datetime = null;
      person.end_datetime = null;
      person.details = null;
      await store.syncPersonDutyClear(personId, formatYMD(getBangkokNow()));
      store.logAudit(actor?.username || 'admin', actorName, 'CLEAR_PERSON_DUTY_STATUS', 'person', personId, `คืนสถานะปฏิบัติราชการปกติ: ${person.name}`);
      req.session.success = `อัปเดตสถานะของ ${person.name} เป็นปฏิบัติราชการปกติแล้ว`;
      res.redirect(redirectUrl);
      return;
    }

    if (action === 'delete_leave') {
      const leaveId = Number(req.body.leave_id);
      const leaves = store.getPersonLeaves();
      const targetLeave = leaves.find((l) => l.id === leaveId);
      if (!targetLeave) {
        const person = data.responsible_persons.find((p) => p.id === leaveId);
        if (person && person.status_category === 'leave') {
          person.status_category = 'normal';
          person.leave_type = null;
          person.location = null;
          person.start_datetime = null;
          person.end_datetime = null;
          person.details = null;
          await store.syncPersonDutyClear(person.id, formatYMD(getBangkokNow()));
          req.session.success = `ลบรายการการลาของ ${person.name} เรียบร้อยแล้ว`;
        } else {
          req.session.error = 'ไม่พบรายการข้อมูลการลาที่ต้องการลบ';
        }
        res.redirect(redirectUrl);
        return;
      }
      const person = data.responsible_persons.find((p) => p.id === targetLeave.person_id);
      const personName = person?.name || `บุคลากร #${targetLeave.person_id}`;
      await store.deleteLeaveRecord(leaveId, actor?.username || actorName);
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_PERSON_LEAVE', 'person', targetLeave.person_id, `ลบรายการการลา: ${personName} (${targetLeave.leave_type})`);
      req.session.success = `ลบรายการการลาของ ${personName} เรียบร้อยแล้ว`;
      res.redirect(redirectUrl);
      return;
    }

    if (action === 'delete_travel') {
      const travelId = Number(req.body.travel_id);
      const travels = store.getPersonTravels();
      const targetTravel = travels.find((t) => t.id === travelId);
      if (!targetTravel) {
        const person = data.responsible_persons.find((p) => p.id === travelId);
        if (person && person.status_category === 'travel') {
          person.status_category = 'normal';
          person.leave_type = null;
          person.location = null;
          person.start_datetime = null;
          person.end_datetime = null;
          person.details = null;
          await store.syncPersonDutyClear(person.id, formatYMD(getBangkokNow()));
          req.session.success = `ลบรายการไปราชการของ ${person.name} เรียบร้อยแล้ว`;
        } else {
          req.session.error = 'ไม่พบรายการข้อมูลไปราชการที่ต้องการลบ';
        }
        res.redirect(redirectUrl);
        return;
      }
      const person = data.responsible_persons.find((p) => p.id === targetTravel.person_id);
      const personName = person?.name || `บุคลากร #${targetTravel.person_id}`;
      await store.deleteTravelRecord(travelId, actor?.username || actorName);
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_PERSON_TRAVEL', 'person', targetTravel.person_id, `ลบรายการไปราชการ: ${personName} (${targetTravel.leave_type})`);
      req.session.success = `ลบรายการไปราชการของ ${personName} เรียบร้อยแล้ว`;
      res.redirect(redirectUrl);
      return;
    }

    if (action === 'save_leave') {
      const rawLeaveId = req.body.leave_id ? Number(req.body.leave_id) : undefined;
      const leaveId = rawLeaveId && !Number.isNaN(rawLeaveId) ? rawLeaveId : undefined;
      const subType = String(req.body.leave_type || '').trim();
      const startDt = normalizeDt(req.body.start_datetime);
      const endDt = normalizeDt(req.body.end_datetime);
      const location = String(req.body.location || '').trim() || null;
      const details = String(req.body.details || '').trim() || null;

      if (!subType || !startDt || !endDt) {
        req.session.error = 'กรุณาระบุประเภทการลา และวันเวลาเริ่มต้น-สิ้นสุดให้ครบถ้วน';
        res.redirect(redirectUrl);
        return;
      }

      if (leaveId) {
        const personId = Number(req.body.person_id);
        const person = data.responsible_persons.find((p) => p.id === personId);
        if (!person) {
          req.session.error = 'ไม่พบข้อมูลบุคลากรที่เลือก';
          res.redirect(redirectUrl);
          return;
        }
        await store.saveLeaveRecord(
          { id: leaveId, person_id: personId, leave_type: subType, location, start_datetime: startDt, end_datetime: endDt, details },
          actor?.username || actorName
        );
        store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_PERSON_LEAVE', 'person', personId, `แก้ไขการลา: ${person.name} (${subType})`);
        req.session.success = `แก้ไขข้อมูลการลาของ ${person.name} เรียบร้อยแล้ว`;
        res.redirect(redirectUrl);
        return;
      }

      const rawSelection = req.body.person_ids ?? req.body['person_ids[]'] ?? req.body.person_id;
      const rawList = Array.isArray(rawSelection) ? rawSelection : rawSelection ? [rawSelection] : [];
      const selectedIds = Array.from(new Set(rawList.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)));
      const targetPersons = data.responsible_persons.filter((p) => selectedIds.includes(p.id));
      if (targetPersons.length === 0) {
        req.session.error = 'กรุณาเลือกบุคลากรอย่างน้อย 1 คน';
        res.redirect(redirectUrl);
        return;
      }

      await store.saveLeaveRecordsBatch(
        targetPersons.map((p) => p.id),
        { leave_type: subType, location, start_datetime: startDt, end_datetime: endDt, details },
        actor?.username || actorName
      );

      const namesSummary = targetPersons.map((p) => p.name).join(', ');
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'ADD_PERSON_LEAVE',
        'person',
        targetPersons.length === 1 ? targetPersons[0].id : null,
        `บันทึกการลา (${targetPersons.length} ราย): ${namesSummary} (${subType})`
      );
      req.session.success =
        targetPersons.length === 1
          ? `บันทึกข้อมูลการลาของ ${targetPersons[0].name} เรียบร้อยแล้ว`
          : `บันทึกข้อมูลการลาของบุคลากร ${targetPersons.length} ราย เรียบร้อยแล้ว`;
      res.redirect(redirectUrl);
      return;
    }

    if (action === 'save_travel') {
      const rawTravelId = req.body.travel_id ? Number(req.body.travel_id) : undefined;
      const travelId = rawTravelId && !Number.isNaN(rawTravelId) ? rawTravelId : undefined;
      const subType = String(req.body.leave_type || '').trim();
      const startDt = normalizeDt(req.body.start_datetime);
      const endDt = normalizeDt(req.body.end_datetime);
      const location = String(req.body.location || '').trim() || null;
      const details = String(req.body.details || '').trim() || null;

      if (!subType || !startDt || !endDt) {
        req.session.error = 'กรุณาระบุประเภทการไปราชการ และวันเวลาเริ่มต้น-สิ้นสุดให้ครบถ้วน';
        res.redirect(redirectUrl);
        return;
      }

      if (travelId) {
        const personId = Number(req.body.person_id);
        const person = data.responsible_persons.find((p) => p.id === personId);
        if (!person) {
          req.session.error = 'ไม่พบข้อมูลบุคลากรที่เลือก';
          res.redirect(redirectUrl);
          return;
        }
        await store.saveTravelRecord(
          { id: travelId, person_id: personId, leave_type: subType, location, start_datetime: startDt, end_datetime: endDt, details },
          actor?.username || actorName
        );
        store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_PERSON_TRAVEL', 'person', personId, `แก้ไขไปราชการ: ${person.name} (${subType})`);
        req.session.success = `แก้ไขข้อมูลไปราชการของ ${person.name} เรียบร้อยแล้ว`;
        res.redirect(redirectUrl);
        return;
      }

      const rawSelection = req.body.person_ids ?? req.body['person_ids[]'] ?? req.body.person_id;
      const rawList = Array.isArray(rawSelection) ? rawSelection : rawSelection ? [rawSelection] : [];
      const selectedIds = Array.from(new Set(rawList.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)));
      const targetPersons = data.responsible_persons.filter((p) => selectedIds.includes(p.id));
      if (targetPersons.length === 0) {
        req.session.error = 'กรุณาเลือกบุคลากรอย่างน้อย 1 คน';
        res.redirect(redirectUrl);
        return;
      }

      await store.saveTravelRecordsBatch(
        targetPersons,
        { travel_type: subType, location, start_datetime: startDt, end_datetime: endDt, details },
        actor?.username || actorName
      );

      const namesSummary = targetPersons.map((p) => p.name).join(', ');
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'ADD_PERSON_TRAVEL',
        'person',
        targetPersons.length === 1 ? targetPersons[0].id : null,
        `บันทึกไปราชการ (${targetPersons.length} ราย): ${namesSummary} (${subType})`
      );
      req.session.success =
        targetPersons.length === 1
          ? `บันทึกข้อมูลไปราชการของ ${targetPersons[0].name} เรียบร้อยแล้ว`
          : `บันทึกข้อมูลไปราชการของบุคลากร ${targetPersons.length} ราย เรียบร้อยแล้ว`;
      res.redirect(redirectUrl);
      return;
    }

    res.redirect(redirectUrl);
  });

  // Event Categories CRUD
  rootRouter.get(['/categories', '/categories.php'], requirePermission('page_categories'), async (req, res) => {
    const startMs = Date.now();
    const data = store.getData();
    const today = formatYMD(getBangkokNow());
    const categoryUsageMap = {};
    for (const ev of data.events || []) {
      if (ev.is_deleted) continue;
      const cid = Number(ev.category_id || 0);
      if (cid > 0) {
        categoryUsageMap[cid] = (categoryUsageMap[cid] || 0) + 1;
      }
    }
    await renderModuleView(req, res, 'categories', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      categories: data.event_categories,
      categoryUsageMap,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/categories', '/categories.php'], requirePermission('manage_master_options'), async (req, res) => {
    const data = store.getData();
    const action = String(req.body.action || 'add').trim().toLowerCase();
    const id = Number(req.body.id);
    const name = String(req.body.name || '').trim();
    const color = normalizeCategoryColorHex(req.body.color, '#1e6fd9');
    const icon = normalizeCategoryIconClass(req.body.icon, 'bi-calendar-event');
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';

    if (action === 'add') {
      if (!name) {
        req.session.error = 'กรุณาระบุชื่อประเภทภารกิจ';
        res.redirect('/categories');
        return;
      }
      const maxExistingId = (data.event_categories || []).reduce((m, c) => Math.max(m, Number(c.id) || 0), 0);
      const nextId = Math.max(Number(data.nextIds.categories) || 1, maxExistingId + 1);
      data.nextIds.categories = nextId + 1;
      const newCat = { id: nextId, name, color, icon };
      data.event_categories.push(newCat);
      await store.syncCategoryWrite(newCat, true);
      store.logAudit(actor?.username || 'admin', actorName, 'CREATE_CATEGORY', 'category', newCat.id, `เพิ่มประเภทงาน: ${name}`);
      req.session.success = `เพิ่มประเภทงาน "${name}" เรียบร้อยแล้ว`;
    } else if (action === 'edit') {
      if (!Number.isInteger(id) || id <= 0 || !name) {
        req.session.error = 'ข้อมูลสำหรับแก้ไขประเภทภารกิจไม่ครบถ้วน';
        res.redirect('/categories');
        return;
      }
      const cat = data.event_categories.find((c) => Number(c.id) === id);
      if (!cat) {
        req.session.error = 'ไม่พบประเภทภารกิจที่ต้องการแก้ไข';
        res.redirect('/categories');
        return;
      }
      cat.name = name;
      cat.color = color;
      cat.icon = icon;
      await store.syncCategoryWrite(cat, false);
      store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_CATEGORY', 'category', id, `แก้ไขประเภทงาน: ${name}`);
      req.session.success = `แก้ไขประเภทงาน "${name}" เรียบร้อยแล้ว`;
    } else if (action === 'delete') {
      if (!Number.isInteger(id) || id <= 0) {
        req.session.error = 'ไม่พบรหัสประเภทภารกิจที่ต้องการลบ';
        res.redirect('/categories');
        return;
      }
      const cat = data.event_categories.find((c) => Number(c.id) === id);
      if (!cat) {
        req.session.error = 'ไม่พบประเภทภารกิจที่ต้องการลบ';
        res.redirect('/categories');
        return;
      }
      data.event_categories = data.event_categories.filter((c) => Number(c.id) !== id);
      await store.syncCategoryDelete(id);
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_CATEGORY', 'category', id, `ลบประเภทงาน: ${cat.name || id}`);
      req.session.success = `ลบประเภทงาน "${cat.name || id}" เรียบร้อยแล้ว`;
    } else {
      req.session.error = 'คำสั่งจัดการประเภทภารกิจไม่ถูกต้อง';
    }
    res.redirect('/categories');
  });

  // Ceremonial Duty Teams CRUD
  rootRouter.get(['/ceremonial-teams', '/ceremonial_teams', '/ceremonial-teams.php'], requirePermission('page_ceremonial_teams'), async (req, res) => {
    const startMs = Date.now();
    await store.expireCompletedDutyStatuses();
    const lookups = await store.refreshPersonnelLookupsFromMysql();
    const data = store.getData();
    const now = getBangkokNow();
    const today = formatYMD(now);
    const nowSQL = formatDateTimeSQL(now);
    const search = String(req.query.search || '').trim();

    const groupMap = new Map();
    for (const g of lookups.group_options) {
      groupMap.set(Number(g.id), g.name);
    }

    const allUsersForTeams = data.users || [];
    const allPersonsForTeams = data.responsible_persons || [];
    const individualPersons = allPersonsForTeams
      .filter((p) => !p.is_transferred && !isCollectivePersonName(p.name))
      .map((p) => {
        const cat = classifyDutyCategory(p);
        const isActiveAway = cat !== 'normal' && isDutyStatusActiveNow(p, nowSQL);
        const grpId = Number(p.group ?? 0);
        const displayName = resolvePersonFullName(p, allUsersForTeams, allPersonsForTeams) || p.name;
        const avatar = resolvePersonProfileAvatar(p, allUsersForTeams, allPersonsForTeams).avatar;
        return {
          ...p,
          name: displayName,
          avatar,
          group: grpId,
          groupName: groupMap.get(grpId) || (grpId === 0 ? 'ผู้บริหาร' : `กลุ่ม ${grpId}`),
          dutyCategory: isActiveAway ? cat : 'normal',
        };
      });

    const personById = new Map();
    for (const p of individualPersons) {
      personById.set(p.id, p);
    }

    const allTeams = store.getCeremonialTeams().map((t) => {
      const members = (t.member_ids || [])
        .map((mid) => personById.get(Number(mid)))
        .filter(Boolean);
      const leader = t.leader_id ? personById.get(Number(t.leader_id)) || null : null;
      const awayCount = members.filter((m) => m.dutyCategory !== 'normal').length;
      const emailList = Array.from(
        new Set(members.flatMap((m) => (m.email || '').split(/\s+/).filter((e) => e.includes('@'))))
      );
      return {
        ...t,
        leader,
        members,
        memberCount: members.length,
        awayCount,
        availableCount: members.length - awayCount,
        emailCount: emailList.length,
      };
    });

    const filteredTeams = search
      ? allTeams.filter((t) => {
          const q = search.toLowerCase();
          return (
            t.name.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            (t.leader?.name || '').toLowerCase().includes(q) ||
            t.members.some((m) => m.name.toLowerCase().includes(q) || (m.position || '').toLowerCase().includes(q))
          );
        })
      : allTeams;

    const uniqueAssignedIds = new Set();
    for (const t of allTeams) {
      for (const mid of t.member_ids || []) uniqueAssignedIds.add(Number(mid));
    }

    const stats = {
      totalTeams: allTeams.length,
      activeTeams: allTeams.filter((t) => t.is_active !== false).length,
      totalAssignedMembers: uniqueAssignedIds.size,
    };

    await renderModuleView(req, res, 'ceremonial_teams', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      search,
      stats,
      teams: filteredTeams,
      allTeams,
      individualPersons,
      groupOptions: lookups.group_options,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  });

  rootRouter.post(['/ceremonial-teams', '/ceremonial_teams', '/ceremonial-teams.php'], requirePermission('manage_ceremonial_teams'), async (req, res) => {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    const action = String(req.body.action || 'save');

    if (action === 'delete') {
      const id = Number(req.body.team_id || req.body.id);
      if (!id) {
        req.session.error = 'ไม่พบรหัสชุดเวรพิธีการที่ต้องการลบ';
        res.redirect('/ceremonial-teams');
        return;
      }
      const removed = await store.deleteCeremonialTeam(id);
      if (removed) {
        store.logAudit(actor?.username || 'admin', actorName, 'DELETE_CEREMONIAL_TEAM', 'ceremonial_team', id, `ลบชุดเวรพิธีการ: ${removed.name}`);
        req.session.success = `ลบชุดเวรพิธีการ "${removed.name}" เรียบร้อยแล้ว`;
      } else {
        req.session.error = 'ไม่พบชุดเวรพิธีการที่ต้องการลบ';
      }
      res.redirect('/ceremonial-teams');
      return;
    }

    const id = req.body.team_id ? Number(req.body.team_id) : undefined;
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const leaderId = req.body.leader_id ? Number(req.body.leader_id) : null;
    const sortOrder = req.body.sort_order !== undefined && req.body.sort_order !== '' ? Number(req.body.sort_order) : undefined;
    const rawActive = Array.isArray(req.body.is_active)
      ? req.body.is_active[req.body.is_active.length - 1]
      : req.body.is_active;
    const isActive = rawActive !== undefined ? rawActive === '1' || rawActive === 'on' || rawActive === 'true' : true;

    const rawMembers = req.body.member_ids ?? req.body['member_ids[]'] ?? [];
    const rawList = Array.isArray(rawMembers) ? rawMembers : rawMembers ? [rawMembers] : [];
    const memberIds = Array.from(new Set(rawList.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)));

    if (!name) {
      req.session.error = 'กรุณาระบุชื่อชุดเวรพิธีการ';
      res.redirect('/ceremonial-teams');
      return;
    }

    const saved = await store.saveCeremonialTeam({
      id: id && !Number.isNaN(id) ? id : undefined,
      name,
      description,
      leader_id: leaderId && !Number.isNaN(leaderId) ? leaderId : null,
      member_ids: memberIds,
      is_active: isActive,
      sort_order: sortOrder,
    });

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      id ? 'UPDATE_CEREMONIAL_TEAM' : 'CREATE_CEREMONIAL_TEAM',
      'ceremonial_team',
      saved.id,
      `${id ? 'แก้ไข' : 'เพิ่ม'}ชุดเวรพิธีการ: ${saved.name} (${saved.member_ids.length} ท่าน)`
    );
    req.session.success = `บันทึกชุดเวรพิธีการ "${saved.name}" เรียบร้อยแล้ว`;
    res.redirect('/ceremonial-teams');
  });
}
