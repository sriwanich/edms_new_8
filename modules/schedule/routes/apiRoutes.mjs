export function registerScheduleApiRoutes(rootRouter, ctx, helpers) {
  const { store, auth, thai, personnel, services } = ctx;
  const { requirePermission, hasPermission } = auth;
  const { getBangkokNow, formatYMD, formatThaiDate, formatTimeHM, formatDateTimeSQL } = thai;
  const { resolvePersonFullName, resolvePersonProfileAvatar } = personnel;
  const { isOutOfRayongLocation } = services;
  const {
    escapeIcsText,
    formatIcsDateTime,
    escapeCsvCell,
    timeToMinutes,
    enumerateDateRangeYMD,
  } = helpers;

  function isPrivateOrRestrictedEvent(ev) {
    if (ev.is_private === true || Number(ev.is_private) === 1) return true;
    const t = String(ev.title || '');
    return t.includes('[ลับ]') || t.includes('[ภายใน]');
  }

  // Compact custom tasks API for Report (Compact View)
  rootRouter.post('/api/compact-tasks/add', requirePermission('edit_compact_report'), async (req, res) => {
    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'ผู้ใช้งานระบบ';
    const dateStr = String(req.body?.date || '').trim();
    const timeDisplay = String(req.body?.time_display || '').trim();
    const title = String(req.body?.title || '').trim();
    const operator = String(req.body?.operator || '').trim();
    const location = String(req.body?.location || '').trim();
    const action = String(req.body?.action || '').trim();
    const note = String(req.body?.note || '').trim();

    if (!dateStr || !title) {
      res.status(400).json({ success: false, message: 'กรุณาระบุวันที่และชื่อภารกิจให้ครบถ้วน' });
      return;
    }

    const newItem = {
      date: dateStr,
      time_display: timeDisplay || '09.30 น.',
      title,
      operator: operator || 'ฝ่ายป้องกันฯ',
      location: location || '-',
      action: action || '-',
      note: note || '-',
      created_by: actorName,
    };

    try {
      const result = await store.addCompactCustomTask(newItem);
      store.logAudit(
        actor?.username || 'user',
        actorName,
        'ADD_COMPACT_CUSTOM_TASK',
        'compact_tasks',
        result.task.id,
        `เพิ่มภารกิจในรายงานเวอร์ชันย่อ (${dateStr}): ${title}`
      );
      res.json({
        success: true,
        task: result.task,
        mysqlSaved: result.mysqlSaved,
        mysqlError: result.mysqlError,
        message: 'บันทึกข้อมูลเรียบร้อยแล้ว',
      });
    } catch (err) {
      console.error('Failed to add compact custom task:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถบันทึกข้อมูลภารกิจได้' });
    }
  });

  rootRouter.post('/api/compact-tasks/save', requirePermission('edit_compact_report'), async (req, res) => {
    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'ผู้ใช้งานระบบ';
    const rawTasks = Array.isArray(req.body?.tasks) ? req.body.tasks : null;

    if (!rawTasks) {
      res.status(400).json({ success: false, message: 'รูปแบบข้อมูลภารกิจไม่ถูกต้อง' });
      return;
    }

    for (let i = 0; i < rawTasks.length; i++) {
      const row = rawTasks[i] || {};
      const d = String(row.date || '').trim();
      const t = String(row.title || '').trim();
      if (!d || !t) {
        res.status(400).json({
          success: false,
          message: `ภารกิจลำดับที่ ${i + 1} กรุณาระบุวันที่และชื่อภารกิจให้ครบถ้วน`,
        });
        return;
      }
    }

    try {
      const normalizedInput = rawTasks.map((row) => ({
        id: Number(row.id) || undefined,
        date: String(row.date || '').trim(),
        time_display: String(row.time_display || '').trim() || '09.30 น.',
        title: String(row.title || '').trim(),
        operator: String(row.operator || '').trim() || 'ฝ่ายป้องกันฯ',
        location: String(row.location || '').trim() || '-',
        action: String(row.action || '').trim() || '-',
        note: String(row.note || '').trim() || '-',
      }));

      const result = await store.saveCompactCustomTasksBatch(normalizedInput, actorName);
      store.logAudit(
        actor?.username || 'user',
        actorName,
        'SAVE_COMPACT_CUSTOM_TASKS',
        'compact_tasks',
        null,
        `บันทึกรายการภารกิจเพิ่มเติมรายงานเวอร์ชันย่อ (${result.tasks.length} รายการ)`
      );
      res.json({
        success: true,
        tasks: result.tasks,
        mysqlSaved: result.mysqlSaved,
        mysqlError: result.mysqlError,
        message: 'บันทึกข้อมูลเรียบร้อยแล้ว',
      });
    } catch (err) {
      console.error('Failed to batch save compact custom tasks:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถบันทึกข้อมูลภารกิจเพิ่มเติมได้' });
    }
  });

  rootRouter.post('/api/compact-tasks/delete', requirePermission('edit_compact_report'), async (req, res) => {
    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'ผู้ใช้งานระบบ';
    const taskId = Number(req.body?.id);
    if (!taskId || taskId <= 0) {
      res.status(400).json({ success: false, message: 'รหัสภารกิจไม่ถูกต้อง' });
      return;
    }
    try {
      const result = await store.deleteCompactCustomTask(taskId);
      store.logAudit(
        actor?.username || 'user',
        actorName,
        'DELETE_COMPACT_CUSTOM_TASK',
        'compact_tasks',
        taskId,
        `ลบภารกิจเพิ่มเติมในรายงานเวอร์ชันย่อ ID: ${taskId}`
      );
      res.json({
        success: true,
        mysqlSaved: result.mysqlSaved,
        mysqlError: result.mysqlError,
        message: 'ลบภารกิจเรียบร้อยแล้ว',
      });
    } catch (err) {
      console.error('Failed to delete compact custom task:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถลบภารกิจได้' });
    }
  });

  rootRouter.post('/api/compact-event-additions/save', requirePermission('edit_compact_report'), async (req, res) => {
    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'ผู้ใช้งานระบบ';
    const eventId = Number(req.body?.event_id);
    if (!Number.isFinite(eventId) || eventId <= 0) {
      res.status(400).json({ success: false, message: 'รหัสภารกิจไม่ถูกต้อง' });
      return;
    }

    const rawItems = Array.isArray(req.body?.sub_items) ? req.body.sub_items : [];
    for (let i = 0; i < rawItems.length; i++) {
      const title = String(rawItems[i]?.title || '').trim();
      if (!title) {
        res.status(400).json({
          success: false,
          message: `รายการที่ ${i + 1} กรุณาระบุข้อมูลภารกิจ`,
        });
        return;
      }
    }

    const subItems = rawItems.map((r) => ({
      time_display: String(r?.time_display || '').trim(),
      title: String(r?.title || '').trim(),
      placement: r?.placement === 'after' ? 'after' : 'before',
    }));
    const operatorOverride = String(req.body?.operator_override || '').trim();
    const noteOverride = String(req.body?.note_override || '').trim();

    try {
      const result = await store.saveCompactEventAddition(
        eventId,
        {
          sub_items: subItems,
          operator_override: operatorOverride,
          note_override: noteOverride,
        },
        actorName
      );
      store.logAudit(
        actor?.username || 'user',
        actorName,
        'SAVE_COMPACT_EVENT_ADDITION',
        'compact_event_additions',
        eventId,
        `อัปเดตเวลา/ภารกิจย่อยในรายงานเวอร์ชั่นย่อ (Event #${eventId}, ${subItems.length} รายการ)`
      );
      res.json({
        success: true,
        addition: result.addition,
        mysqlSaved: result.mysqlSaved,
        mysqlError: result.mysqlError,
        message: 'บันทึกข้อมูลเรียบร้อยแล้ว',
      });
    } catch (err) {
      console.error('Failed to save compact event addition:', err);
      res.status(500).json({ success: false, message: 'ไม่สามารถบันทึกข้อมูลเพิ่มเติมได้' });
    }
  });

  // Leaves & out-of-province travels list
  rootRouter.get('/api/leaves', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    try {
      await store.expireCompletedDutyStatuses();
      const data = store.getData();
      const user = res.locals.currentUser;
      const canSeePrivate = Boolean(user && hasPermission(user.role, 'view_private_live_board'));
      const scope = String(req.query.scope || '').trim().toLowerCase();
      const isBoard = String(req.query.board || '') === '1';
      const includePrivate =
        scope === 'private'
          ? canSeePrivate
          : scope === 'public'
            ? false
            : isBoard
              ? false
              : canSeePrivate;

      const nowSQL = formatDateTimeSQL(getBangkokNow());
      const away = store.getAwayRecords({ nowSQL, includeUpcoming: true });
      const users = data.users || [];
      const persons = data.responsible_persons || [];

      const filtered = away
        .filter((item) => includePrivate || item.status_category === 'travel')
        .map((item) => {
          const displayName = resolvePersonFullName(item, users, persons) || item.name;
          const avatarInfo = resolvePersonProfileAvatar(item, users, persons);
          return {
            ...item,
            name: displayName,
            avatar: avatarInfo.avatar || item.avatar || '',
          };
        });

      res.json(filtered);
    } catch (err) {
      res.status(500).json({
        success: false,
        message: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลการลาและไปราชการได้',
      });
    }
  });

  // Single event detail API (for copy/preview in form)
  rootRouter.get('/api/events/:id', (req, res) => {
    const id = Number(req.params.id);
    const data = store.getData();
    const ev = (data.events || []).find((e) => Number(e.id) === id && !e.is_deleted);
    if (!ev) {
      res.status(404).json({ success: false, message: 'ไม่พบข้อมูลกิจกรรม' });
      return;
    }

    const user = res.locals.currentUser;
    const canSeePrivate = Boolean(user && hasPermission(user.role, 'view_private_live_board'));
    if (isPrivateOrRestrictedEvent(ev) && !canSeePrivate) {
      res.status(403).json({ success: false, message: 'ไม่มีสิทธิ์เข้าถึงกิจกรรมภายใน' });
      return;
    }

    const cat = (data.event_categories || []).find((c) => Number(c.id) === Number(ev.category_id));
    const tf = formatTimeHM(ev.time_from);
    const tt = formatTimeHM(ev.time_to);
    const timeLabel = ev.time_from ? `${tf}${ev.time_to ? ` – ${tt}` : ''} น.` : 'ไม่ระบุเวลา';
    const compactAdd = store.getCompactEventAdditions()[String(ev.id)];
    const compactSubItems = Array.isArray(compactAdd?.sub_items) ? compactAdd.sub_items : [];

    res.json({
      ...ev,
      coordinator_name: canSeePrivate ? (ev.coordinator_name || '') : '',
      coordinator_phone: canSeePrivate ? (ev.coordinator_phone || '') : '',
      category_name: cat?.name || 'ภารกิจราชการ',
      thai_date: ev.date ? formatThaiDate(ev.date, true, true) : 'ไม่ระบุวันที่',
      time_label: timeLabel,
      compact_sub_items: compactSubItems,
      compact_operator_override: (compactAdd?.operator_override || '').trim(),
      compact_note_override: (compactAdd?.note_override || '').trim(),
    });
  });

  // Schedule conflict & Thai holiday check
  rootRouter.get('/api/check-conflict', (req, res) => {
    const normalizeConflictYMD = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return '';
      const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (ymd) {
        let y = Number(ymd[1]);
        if (y > 2400) y -= 543;
        return `${y}-${ymd[2]}-${ymd[3]}`;
      }
      const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (dmy) {
        let y = Number(dmy[3]);
        if (y > 2400) y -= 543;
        return `${y}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
      }
      return s;
    };
    const date = normalizeConflictYMD(req.query.date);
    const endDate = normalizeConflictYMD(req.query.end_date);
    const timeFrom = String(req.query.time_from || '').trim();
    const timeTo = String(req.query.time_to || '').trim();
    const excludeId = Number(req.query.exclude_id || 0);

    if (!date) {
      res.json({ holiday: null, overlaps: [] });
      return;
    }

    const data = store.getData();
    const holidays = data.thai_holidays || {};
    const user = res.locals.currentUser;
    const canSeePrivate = Boolean(user && hasPermission(user.role, 'view_private_live_board'));
    const activeEvents = (data.events || []).filter(
      (e) =>
        !e.is_deleted &&
        e.status !== 'ยกเลิก' &&
        e.status !== 'เลื่อน' &&
        Number(e.id) !== excludeId &&
        (canSeePrivate || !isPrivateOrRestrictedEvent(e))
    );

    const schedCfg = typeof helpers.getScheduleSettings === 'function' ? helpers.getScheduleSettings() : {};
    if (schedCfg.conflict_check_enabled === false) {
      res.json({ holiday: (store.getData().thai_holidays || {})[date] || null, overlaps: [], conflict_check_disabled: true });
      return;
    }

    const reqStartMin = timeToMinutes(timeFrom);
    const defaultDur = Math.min(480, Math.max(15, Number(schedCfg.default_event_duration_minutes) || 60));
    const reqEndMin = timeToMinutes(timeTo) ?? (reqStartMin !== null ? reqStartMin + defaultDur : null);

    const checkDay = (dayYmd) => {
      const holiday = holidays[dayYmd] || null;
      const overlaps = activeEvents
        .filter((ev) => ev.date === dayYmd)
        .filter((ev) => {
          if (reqStartMin === null || reqEndMin === null) return true;
          const evStart = timeToMinutes(ev.time_from);
          const evEnd = timeToMinutes(ev.time_to) ?? (evStart !== null ? evStart + 60 : null);
          if (evStart === null || evEnd === null) return true;
          return reqStartMin < evEnd && evStart < reqEndMin;
        })
        .map((ev) => ({
          id: ev.id,
          title: ev.title,
          time_from: formatTimeHM(ev.time_from),
          time_to: formatTimeHM(ev.time_to),
          location: ev.location || '',
        }));
      return {
        date: dayYmd,
        thai_date: formatThaiDate(dayYmd, true, true),
        holiday,
        overlaps,
      };
    };

    if (endDate && endDate > date) {
      const days = enumerateDateRangeYMD(date, endDate, 31).map(checkDay);
      res.json({ multi_day: true, days });
      return;
    }

    const single = checkDay(date);
    res.json({ holiday: single.holiday, overlaps: single.overlaps });
  });

  // Check out-of-Rayong location
  rootRouter.get('/api/check-location-province', (req, res) => {
    const loc = String(req.query.location || '');
    res.json(isOutOfRayongLocation(loc));
  });

  // iCalendar feed & export
  function buildIcsResponse(_req, res, asDownload) {
    const data = store.getData();
    const brand = store.getResolvedBranding();
    const user = res.locals.currentUser;
    const canSeePrivate = Boolean(user && hasPermission(user.role, 'view_private_live_board'));

    const events = (data.events || []).filter(
      (e) =>
        !e.is_deleted &&
        e.status !== 'ยกเลิก' &&
        Boolean(e.date) &&
        (canSeePrivate || !isPrivateOrRestrictedEvent(e))
    );

    const schedCfg = typeof helpers.getScheduleSettings === 'function' ? helpers.getScheduleSettings() : {};
    const calName = String(schedCfg.ics_calendar_title || brand.title || 'ปฏิทินวาระงานผู้บริหาร').trim();
    const calTz = String(schedCfg.timezone || 'Asia/Bangkok').trim() || 'Asia/Bangkok';
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//DPMPRY//Schedule System//TH',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${escapeIcsText(calName)}`,
      `X-WR-TIMEZONE:${escapeIcsText(calTz)}`,
    ];

    for (const ev of events) {
      if (!ev.date) continue;
      const dtStart = formatIcsDateTime(ev.date, ev.time_from, '09:00:00');
      const dtEnd = formatIcsDateTime(ev.date, ev.time_to || ev.time_from, '16:30:00');
      const summaryPrefix = ev.status === 'เลื่อน' ? '[เลื่อน] ' : '';
      const descParts = [
        ev.department ? `หน่วยงาน: ${ev.department}` : '',
        ev.chairman ? `ประธาน: ${ev.chairman}` : '',
        ev.description ? `ผู้ปฏิบัติ: ${ev.description}` : '',
        ev.Dress ? `การแต่งกาย: ${ev.Dress}` : '',
      ].filter(Boolean);

      lines.push(
        'BEGIN:VEVENT',
        `UID:dpmpry-event-${ev.id}@dpmpry.online`,
        `DTSTART;TZID=Asia/Bangkok:${dtStart}`,
        `DTEND;TZID=Asia/Bangkok:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summaryPrefix + ev.title)}`,
        `LOCATION:${escapeIcsText(ev.location || '')}`,
        `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    if (asDownload) {
      res.setHeader('Content-Disposition', 'attachment; filename="dpmpry-schedule.ics"');
    }
    res.send(lines.join('\r\n'));
  }

  rootRouter.get('/api/calendar-feed.ics', (req, res) => {
    const schedCfg = typeof helpers.getScheduleSettings === 'function' ? helpers.getScheduleSettings() : {};
    if (schedCfg.ics_feed_enabled === false) {
      res.status(403).json({ success: false, message: 'ผู้ดูแลระบบปิดการเปิดเผย iCal Feed (.ics) ชั่วคราว' });
      return;
    }
    if (res.locals.currentUser && !hasPermission(res.locals.currentUser.role, 'export_calendar')) {
      res.status(403).json({ success: false, message: 'บทบาทของคุณไม่มีสิทธิ์ส่งออกปฏิทิน (.ics)' });
      return;
    }
    buildIcsResponse(req, res, false);
  });

  rootRouter.get('/api/export-events', (req, res) => {
    if (res.locals.currentUser && !hasPermission(res.locals.currentUser.role, 'export_calendar')) {
      res.status(403).json({ success: false, message: 'บทบาทของคุณไม่มีสิทธิ์ส่งออกปฏิทิน (.ics)' });
      return;
    }
    buildIcsResponse(req, res, true);
  });

  // CSV export
  rootRouter.get('/api/export-csv', (_req, res) => {
    const data = store.getData();
    const user = res.locals.currentUser;
    if (user && !hasPermission(user.role, 'export_calendar')) {
      res.status(403).json({ success: false, message: 'บทบาทของคุณไม่มีสิทธิ์ส่งออกตารางข้อมูล (.csv)' });
      return;
    }
    const canSeePrivate = Boolean(user && hasPermission(user.role, 'view_private_live_board'));
    const catMap = new Map((data.event_categories || []).map((c) => [Number(c.id), c.name]));

    const events = (data.events || [])
      .filter((e) => !e.is_deleted && (canSeePrivate || !isPrivateOrRestrictedEvent(e)))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const header = [
      'ID',
      'วันที่',
      'เวลาเริ่ม',
      'เวลาสิ้นสุด',
      'เรื่อง/ภารกิจ',
      'ประเภท',
      'สถานที่',
      'ประธาน',
      'หน่วยงาน',
      'ผู้รับผิดชอบ',
      'การแต่งกาย',
      'สถานะ',
    ];

    const rows = [header.map(escapeCsvCell).join(',')];
    for (const ev of events) {
      rows.push(
        [
          ev.id,
          ev.date || '',
          formatTimeHM(ev.time_from),
          formatTimeHM(ev.time_to),
          ev.title || '',
          catMap.get(Number(ev.category_id)) || '',
          ev.location || '',
          ev.chairman || '',
          ev.department || '',
          ev.description || '',
          ev.Dress || '',
          ev.status || 'ปกติ',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dpmpry-schedule.csv"');
    res.send('\uFEFF' + rows.join('\r\n'));
  });
}
