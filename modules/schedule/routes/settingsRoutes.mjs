import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const FLEX_TEMPLATE_KEYS = [
  'agenda_today',
  'agenda_tomorrow',
  'agenda_week',
  'away_status',
  'source_id',
  'help_menu',
  'fallback',
  'single_event',
  'custom_text',
];

const VALID_REPLY_ACTIONS = [
  'agenda_today',
  'agenda_tomorrow',
  'agenda_week',
  'away_status',
  'source_id',
  'help_menu',
  'custom_text',
];

const VALID_HOLIDAY_TYPES = ['public', 'special', 'observance'];
const LINE_SCHEDULER_ONLY_MESSAGE =
  'ระบบอนุญาตให้แจ้งเตือนวาระงานผ่าน LINE เฉพาะระบบตั้งเวลาส่งสรุปงานอัตโนมัติ (24 ชั่วโมง) เท่านั้น ไม่รองรับการส่งแจ้งเอง';

function parseBool(val) {
  if (Array.isArray(val)) return val.some((item) => parseBool(item));
  return val === true || val === 'true' || val === 1 || val === '1' || val === 'on';
}

function sanitizeHttpUrl(rawUrl, maxLen = 500) {
  const s = String(rawUrl || '').trim().slice(0, maxLen);
  if (!s) return '';
  if (s.startsWith('/')) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, maxLen);
    }
    return '';
  } catch {
    return '';
  }
}

function validateCustomFlexJsonSyntax(rawJson, label) {
  if (!String(rawJson || '').trim()) {
    return `กรุณาระบุ Flex JSON สำหรับ ${label} เมื่อเปิดโหมดกำหนด JSON เอง`;
  }
  try {
    const testSub = String(rawJson).replace(/\{\{[a-z0-9_]+\}\}/gi, 'ตัวอย่าง');
    const parsed = JSON.parse(testSub);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return `รูปแบบ Flex JSON (${label}) ต้องเป็น Object ที่ถูกต้อง`;
    }
    return null;
  } catch {
    return `รูปแบบ Flex JSON (${label}) ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายปีกกาและเครื่องหมายคำพูด`;
  }
}

export function registerScheduleSettingsRoutes(rootRouter, ctx, helpers) {
  const { store, auth, thai, services, personnel, db, appCache, CACHE_TAGS, renderModuleView } = ctx;
  const { requireAnyPermission, requirePermission, isEffectiveMobile, hasPermission } = auth;
  const { formatThaiDate, formatDateTimeSQL, getBangkokNow, formatYMD } = thai;
  const {
    isCollectivePersonName,
  } = personnel;
  const {
    getGoogleCalendarSyncStatus,
    syncAllEventsToGoogleCalendar,
    restoreDeletedGoogleCalendarEvents,
    testGoogleCalendarApiConnection,
    emitSyncStatusChange,
    getLineConfigStatus,
    getLineReplyConfig,
    verifyLineSignature,
    replyLineMessage,
    buildLineReplyForText,
    fetchLineSourceDisplayName,
    fetchLineBotProfileAndQuota,
    previewScheduledLineQueue,
    buildFlexPreviewByKey,
    classifyLineTargetType,
    getAppBaseUrl,
    createDefaultFlexConfig,
    createDefaultReplyConfig,
    mergeLineFlexConfig,
  } = services;
  const { getScheduleSettings, saveScheduleSettings } = helpers;

  const moduleDir = ctx.moduleDir || path.join(ctx.appRoot || process.cwd(), 'modules', 'schedule');
  const bundledHolidaysDir = path.join(moduleDir, 'data', 'holidays');

  const canManageScheduleSettings = requireAnyPermission('schedule_manage_settings', 'manage_integrations');

  function getActor(res) {
    const actor = res.locals.currentUser;
    return {
      username: actor?.username || 'admin',
      name: actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username || 'admin' : 'admin',
    };
  }

  async function getCachedLineBotDiagnostics(forceRefresh = false) {
    const token = String(store.getEffectiveEnvConfig().lineChannelAccessToken || '').trim();
    if (!token) {
      return {
        configured: false,
        ok: false,
        message: 'ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ในหน้าตั้งค่าระบบกลาง (MySQL) หรือ Environment',
      };
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex').slice(0, 12);
    const cacheKey = `line:bot_diagnostics:${tokenHash}`;
    if (!forceRefresh) {
      const cached = await appCache.get(cacheKey);
      if (cached && cached.ok) return cached;
    }
    try {
      const diagnostics = forceRefresh
        ? await fetchLineBotProfileAndQuota()
        : await Promise.race([
            fetchLineBotProfileAndQuota(),
            new Promise((resolve) =>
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

  function sanitizeLineFlexConfig(rawBody) {
    const body = rawBody && typeof rawBody === 'object' ? rawBody : {};
    const def = createDefaultFlexConfig();
    const hexOr = (val, fallback) => {
      const s = String(val ?? '').trim();
      return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
    };
    const optionalHex = (val) => {
      if (val === undefined || val === null || val === '') return undefined;
      const s = String(val).trim();
      return /^#[0-9a-fA-F]{6}$/.test(s) ? s : undefined;
    };
    const optBool = (val) => (typeof val === 'boolean' ? val : undefined);
    const optStr = (val, maxLen = 500) => {
      if (val === undefined || val === null) return undefined;
      return String(val).slice(0, maxLen);
    };
    const clampInt = (val, min, max) => {
      if (val === undefined || val === null || val === '') return undefined;
      const n = Number(val);
      if (!Number.isFinite(n)) return undefined;
      return Math.min(max, Math.max(min, Math.round(n)));
    };
    const enumOr = (val, allowed, fallback) => {
      const s = String(val ?? '');
      return allowed.includes(s) ? s : fallback;
    };
    const optEnum = (val, allowed) => {
      if (val === undefined || val === null || val === '') return undefined;
      const s = String(val);
      return allowed.includes(s) ? s : undefined;
    };

    const useCustomJson = Boolean(body.use_custom_json);
    const customJson = String(body.custom_json || '');
    if (useCustomJson) {
      const err = validateCustomFlexJsonSyntax(customJson, 'การ์ดวาระงานหลัก');
      if (err) return { error: err };
    }

    const rawTemplates = body.templates && typeof body.templates === 'object' ? body.templates : {};
    const sanitizedTemplates = {};

    for (const key of FLEX_TEMPLATE_KEYS) {
      const defTpl = def.templates?.[key] || {};
      const rawTpl = rawTemplates[key] && typeof rawTemplates[key] === 'object' ? rawTemplates[key] : {};

      const tplUseCustomJson = Boolean(rawTpl.use_custom_json ?? defTpl.use_custom_json);
      const tplCustomJson = String(rawTpl.custom_json ?? defTpl.custom_json ?? '');
      if (tplUseCustomJson) {
        const err = validateCustomFlexJsonSyntax(tplCustomJson, key);
        if (err) return { error: err };
      }

      sanitizedTemplates[key] = {
        ...defTpl,
        use_custom_colors: Boolean(rawTpl.use_custom_colors ?? defTpl.use_custom_colors),
        header_bg: optionalHex(rawTpl.header_bg) ?? defTpl.header_bg,
        header_text_color: optionalHex(rawTpl.header_text_color) ?? defTpl.header_text_color,
        section_title_color: optionalHex(rawTpl.section_title_color) ?? defTpl.section_title_color,
        time_color: optionalHex(rawTpl.time_color) ?? defTpl.time_color,
        body_text_color: optionalHex(rawTpl.body_text_color) ?? defTpl.body_text_color,
        title_text_color: optionalHex(rawTpl.title_text_color) ?? defTpl.title_text_color,
        card_bg_color: optionalHex(rawTpl.card_bg_color) ?? defTpl.card_bg_color,
        separator_color: optionalHex(rawTpl.separator_color) ?? defTpl.separator_color,
        button_bg: optionalHex(rawTpl.button_bg) ?? defTpl.button_bg,
        button_text_color: optionalHex(rawTpl.button_text_color) ?? defTpl.button_text_color,
        bubble_size: optEnum(rawTpl.bubble_size, ['kilo', 'mega', 'giga']) ?? defTpl.bubble_size,
        header_align: optEnum(rawTpl.header_align, ['center', 'start', 'end']) ?? defTpl.header_align,
        header_padding: optEnum(rawTpl.header_padding, ['compact', 'normal', 'spacious']) ?? defTpl.header_padding,
        body_spacing: optEnum(rawTpl.body_spacing, ['xs', 'sm', 'md']) ?? defTpl.body_spacing,
        show_separator: optBool(rawTpl.show_separator) ?? defTpl.show_separator,
        button_style: optEnum(rawTpl.button_style, ['primary', 'secondary', 'link']) ?? defTpl.button_style,
        show_footer_button: rawTpl.show_footer_button !== undefined ? Boolean(rawTpl.show_footer_button) : defTpl.show_footer_button,

        header_title: optStr(rawTpl.header_title, 200) ?? defTpl.header_title,
        header_subtitle: optStr(rawTpl.header_subtitle, 200) ?? defTpl.header_subtitle,
        section_heading: optStr(rawTpl.section_heading, 200) ?? defTpl.section_heading,
        item_prefix: optStr(rawTpl.item_prefix, 120) ?? defTpl.item_prefix,
        empty_message: optStr(rawTpl.empty_message, 300) ?? defTpl.empty_message,
        body_intro: optStr(rawTpl.body_intro, 1000) ?? defTpl.body_intro,
        button_label: optStr(rawTpl.button_label, 120) ?? defTpl.button_label,
        button_url: rawTpl.button_url !== undefined ? sanitizeHttpUrl(rawTpl.button_url, 500) : defTpl.button_url,
        footer_note: optStr(rawTpl.footer_note, 300) ?? defTpl.footer_note,

        max_events: clampInt(rawTpl.max_events, 1, 20) ?? defTpl.max_events,
        show_time: optBool(rawTpl.show_time) ?? defTpl.show_time,
        show_location: optBool(rawTpl.show_location) ?? defTpl.show_location,
        show_chairman: optBool(rawTpl.show_chairman) ?? defTpl.show_chairman,
        show_dress: optBool(rawTpl.show_dress) ?? defTpl.show_dress,
        show_description: optBool(rawTpl.show_description) ?? defTpl.show_description,
        show_creator: optBool(rawTpl.show_creator) ?? defTpl.show_creator,
        show_department: optBool(rawTpl.show_department) ?? defTpl.show_department,
        show_coordinator: optBool(rawTpl.show_coordinator) ?? defTpl.show_coordinator,

        show_summary_boxes: optBool(rawTpl.show_summary_boxes) ?? defTpl.show_summary_boxes,
        show_leave_section: optBool(rawTpl.show_leave_section) ?? defTpl.show_leave_section,
        show_travel_section: optBool(rawTpl.show_travel_section) ?? defTpl.show_travel_section,
        show_away_position: optBool(rawTpl.show_away_position) ?? defTpl.show_away_position,
        show_away_location: optBool(rawTpl.show_away_location) ?? defTpl.show_away_location,
        show_away_details: optBool(rawTpl.show_away_details) ?? defTpl.show_away_details,
        show_away_upcoming: optBool(rawTpl.show_away_upcoming) ?? defTpl.show_away_upcoming,
        leave_accent_color: optionalHex(rawTpl.leave_accent_color) ?? defTpl.leave_accent_color,
        travel_accent_color: optionalHex(rawTpl.travel_accent_color) ?? defTpl.travel_accent_color,

        show_id_box: optBool(rawTpl.show_id_box) ?? defTpl.show_id_box,
        show_usage_guide: optBool(rawTpl.show_usage_guide) ?? defTpl.show_usage_guide,
        guide_text: optStr(rawTpl.guide_text, 1200) ?? defTpl.guide_text,

        show_rule_cards: optBool(rawTpl.show_rule_cards) ?? defTpl.show_rule_cards,
        show_quick_buttons: optBool(rawTpl.show_quick_buttons) ?? defTpl.show_quick_buttons,
        max_quick_buttons: clampInt(rawTpl.max_quick_buttons, 1, 8) ?? defTpl.max_quick_buttons,
        quick_section_title: optStr(rawTpl.quick_section_title, 200) ?? defTpl.quick_section_title,
        quick_keywords: optStr(rawTpl.quick_keywords, 300) ?? defTpl.quick_keywords,
        always_use_flex: rawTpl.always_use_flex !== undefined ? Boolean(rawTpl.always_use_flex) : defTpl.always_use_flex,

        use_custom_json: tplUseCustomJson,
        custom_json: tplCustomJson,
      };
    }

    const config = {
      header_bg: hexOr(body.header_bg, def.header_bg),
      header_text_color: hexOr(body.header_text_color, def.header_text_color),
      section_title_color: hexOr(body.section_title_color, def.section_title_color),
      time_color: hexOr(body.time_color, def.time_color),
      body_text_color: hexOr(body.body_text_color, def.body_text_color),
      title_text_color: hexOr(body.title_text_color, def.title_text_color || '#0f172a'),
      card_bg_color: hexOr(body.card_bg_color, def.card_bg_color || '#ffffff'),
      separator_color: hexOr(body.separator_color, def.separator_color || '#e2e8f0'),
      button_bg: hexOr(body.button_bg, def.button_bg),
      button_text_color: hexOr(body.button_text_color, def.button_text_color),
      header_title_prefix: String(body.header_title_prefix ?? def.header_title_prefix).trim() || def.header_title_prefix,
      section_heading: String(body.section_heading ?? def.section_heading).trim() || def.section_heading,
      mission_prefix: String(body.mission_prefix ?? def.mission_prefix).trim() || def.mission_prefix,
      button_label: String(body.button_label ?? def.button_label).trim() || def.button_label,
      button_url: sanitizeHttpUrl(body.button_url, 500),
      footer_note: String(body.footer_note || '').trim().slice(0, 300),
      bubble_size: enumOr(body.bubble_size, ['kilo', 'mega', 'giga'], def.bubble_size),
      header_align: enumOr(body.header_align, ['center', 'start', 'end'], def.header_align || 'center'),
      header_padding: enumOr(body.header_padding, ['compact', 'normal', 'spacious'], def.header_padding || 'normal'),
      body_spacing: enumOr(body.body_spacing, ['xs', 'sm', 'md'], def.body_spacing || 'sm'),
      show_separator: body.show_separator !== false,
      button_style: enumOr(body.button_style, ['primary', 'secondary', 'link'], def.button_style || 'primary'),
      show_footer_button: body.show_footer_button !== false,
      max_events: clampInt(body.max_events, 1, 20) ?? (def.max_events || 8),
      show_time: body.show_time !== false,
      show_location: body.show_location !== false,
      show_chairman: body.show_chairman !== false,
      show_dress: body.show_dress !== false,
      show_description: body.show_description !== false,
      show_creator: body.show_creator !== false,
      show_department: body.show_department === true,
      show_coordinator: body.show_coordinator === true,
      use_custom_json: useCustomJson,
      custom_json: customJson,
      templates: sanitizedTemplates,
    };

    return { config: mergeLineFlexConfig(config) };
  }

  function sanitizeLineReplyConfig(raw, fallback) {
    const base = fallback || createDefaultReplyConfig();
    const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled;
    const reply_format = String(raw.reply_format || base.reply_format) === 'flex' ? 'flex' : 'text';

    const rawRules = Array.isArray(raw.rules) ? raw.rules : base.rules;
    const rules = rawRules
      .map((item, idx) => {
        const r = item && typeof item === 'object' ? item : {};
        const id = String(r.id || `rule_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `rule_${idx + 1}`;
        const label = String(r.label || '').trim().slice(0, 120);
        const actionRaw = String(r.action || 'custom_text');
        const action = VALID_REPLY_ACTIONS.includes(actionRaw) ? actionRaw : 'custom_text';
        const keywordsRaw = Array.isArray(r.keywords)
          ? r.keywords.map((k) => String(k || '').trim())
          : String(r.keywords || '').split(/[\n,]+/).map((k) => k.trim());
        const keywords = Array.from(new Set(keywordsRaw.filter(Boolean))).slice(0, 20);
        const custom_response = String(r.custom_response || '').trim().slice(0, 1500);
        return {
          id,
          label: label || `คำสั่ง #${idx + 1}`,
          enabled: r.enabled !== false,
          keywords,
          action,
          ...(custom_response ? { custom_response } : {}),
        };
      })
      .filter((r) => r.keywords.length > 0 || r.enabled === false)
      .slice(0, 30);

    return {
      enabled,
      reply_in_private: raw.reply_in_private !== false,
      reply_in_groups: raw.reply_in_groups !== false,
      reply_format,
      header_prefix: String(raw.header_prefix ?? '').trim().slice(0, 300),
      footer_note: String(raw.footer_note ?? '').trim().slice(0, 300),
      fallback_enabled: Boolean(raw.fallback_enabled),
      fallback_message: String(raw.fallback_message ?? base.fallback_message).trim().slice(0, 600),
      rules: Array.isArray(raw.rules) ? rules : base.rules,
    };
  }

  function listHolidaysArray(yearFilter) {
    const raw = store.getData().thai_holidays || {};
    const rows = [];
    for (const [dateKey, val] of Object.entries(raw)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      if (yearFilter && !dateKey.startsWith(`${yearFilter}-`)) continue;
      const name = typeof val === 'string' ? val : String(val?.name || val?.holiday_name || '').trim();
      const type = typeof val === 'object' && val?.type ? String(val.type) : 'public';
      if (!name) continue;
      rows.push({
        date: dateKey,
        year: dateKey.slice(0, 4),
        thaiDate: formatThaiDate(dateKey, false, true),
        name,
        type: VALID_HOLIDAY_TYPES.includes(type) ? type : 'public',
      });
    }
    return rows.sort((a, b) => a.date.localeCompare(b.date));
  }

  async function saveHolidayToMysql(date, name, type) {
    if (!db?.isMysqlConfigured?.() || typeof db.openMysqlConnection !== 'function') return;
    let conn = null;
    try {
      conn = await db.openMysqlConnection();
      await conn.query(
        'INSERT INTO `thai_holidays` (`holiday_date`, `holiday_name`, `holiday_type`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `holiday_name` = VALUES(`holiday_name`), `holiday_type` = VALUES(`holiday_type`)',
        [date, name, type]
      );
    } catch (err) {
      console.warn('[ScheduleHolidays] MySQL save warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  async function deleteHolidayFromMysql(date) {
    if (!db?.isMysqlConfigured?.() || typeof db.openMysqlConnection !== 'function') return;
    let conn = null;
    try {
      conn = await db.openMysqlConnection();
      await conn.query('DELETE FROM `thai_holidays` WHERE `holiday_date` = ?', [date]);
    } catch (err) {
      console.warn('[ScheduleHolidays] MySQL delete warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // Dedicated Schedule Settings Page (/schedule-settings & mobile)
  // ═══════════════════════════════════════════════════════════════════
  rootRouter.get(['/schedule-settings', '/m_schedule_settings'], canManageScheduleSettings, async (req, res) => {
    const startMs = Date.now();
    await store.ensureSynced();
    const data = store.getData();
    const today = formatYMD(getBangkokNow());
    const baseUrl = getAppBaseUrl(req);
    const isMobile = req.path === '/m_schedule_settings' || isEffectiveMobile(req);
    const actorRole = res.locals.currentUser?.role;

    const lineBotDiagnostics = await getCachedLineBotDiagnostics(false);
    const lineStatus = getLineConfigStatus();
    const gcalSyncStatus = getGoogleCalendarSyncStatus();
    const scheduleSettings = getScheduleSettings();
    const holidays = listHolidaysArray('');
    const holidayYears = Array.from(new Set(holidays.map((h) => h.year))).sort();
    const availableBundleYears = ['2026', '2027'].filter((y) =>
      fs.existsSync(path.join(bundledHolidaysDir, `thai_holidays_${y}.json`))
    );

    const groupMap = new Map();
    for (const g of data.group_options || []) {
      groupMap.set(Number(g.id), g.name);
    }
    const allPersons = data.responsible_persons || [];
    const personnelLineList = allPersons
      .filter((p) => !isCollectivePersonName(p.name) || Boolean(String(p.line_target_id || '').trim()))
      .map((p) => {
        const targetId = String(p.line_target_id || '').trim();
        return {
          id: p.id,
          name: p.name,
          position: p.position || '',
          groupName: groupMap.get(Number(p.group ?? 0)) || 'ไม่ระบุฝ่าย',
          line_target_id: targetId,
          targetType: classifyLineTargetType(targetId),
        };
      })
      .sort((a, b) => (b.line_target_id ? 1 : 0) - (a.line_target_id ? 1 : 0) || a.name.localeCompare(b.name, 'th'));

    const rawTab = String(req.query.tab || 'general').trim().toLowerCase();
    const validTabs = ['general', 'calendar', 'line', 'holidays', 'master'];
    const initialTab = validTabs.includes(rawTab) ? rawTab : 'general';

    const masterCounts = {
      categories: (data.event_categories || []).length,
      chairmans: (data.chairman_options || []).length,
      dresses: (data.dress_options || []).length,
      ceremonialTeams: (data.ceremonial_teams || []).length,
      leaves: (data.person_leaves || []).length,
      travels: (data.person_travels || []).length,
      trashedEvents: (data.events || []).filter((e) => e.is_deleted).length,
      activeEvents: (data.events || []).filter((e) => !e.is_deleted).length,
    };

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    await renderModuleView(req, res, 'schedule_settings', {
      activeNav: 'schedule_settings',
      activeSubsystem: 'schedule',
      isMobile,
      initialTab,
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      scheduleSettings,
      settings: data.integration_settings || {},
      gcalSyncStatus,
      lineStatus,
      lineBotDiagnostics,
      lineSchedules: data.line_schedules || [],
      flexConfig: mergeLineFlexConfig(data.line_flex_config),
      replyConfig: getLineReplyConfig(),
      lineLogs: (data.line_logs || []).slice(0, 50),
      discoveredTargets: data.line_discovered_targets || [],
      personnelLineList,
      holidays,
      holidayYears,
      availableBundleYears,
      masterCounts,
      canManageIntegrations: hasPermission(actorRole, 'manage_integrations'),
      webhookUrl: `${baseUrl}/api/line/webhook`,
      icsFeedUrl: `${baseUrl}/api/calendar-feed.ics`,
      flashSuccess: req.session?.success || undefined,
      flashError: req.session?.error || undefined,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
    if (req.session) {
      delete req.session.success;
      delete req.session.error;
    }
  });

  // ═══════════════════════════════════════════════════════════════════
  // Tab 1: General & Report Settings
  // ═══════════════════════════════════════════════════════════════════
  rootRouter.get('/api/schedule/settings/general', canManageScheduleSettings, (_req, res) => {
    res.json({ success: true, settings: getScheduleSettings() });
  });

  rootRouter.post('/api/schedule/settings/general', canManageScheduleSettings, async (req, res) => {
    const actor = getActor(res);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const patch = {
      default_executive_name: body.default_executive_name,
      default_compact_days: body.default_compact_days,
      default_report_format: body.default_report_format,
      ics_feed_enabled: parseBool(body.ics_feed_enabled),
      ics_calendar_title: body.ics_calendar_title,
      conflict_check_enabled: parseBool(body.conflict_check_enabled),
      default_event_duration_minutes: body.default_event_duration_minutes,
      live_board_refresh_seconds: body.live_board_refresh_seconds,
      public_show_holidays: parseBool(body.public_show_holidays),
      timezone: body.timezone || 'Asia/Bangkok',
    };
    const saved = await saveScheduleSettings(patch, actor.username);
    appCache.invalidateTag?.(CACHE_TAGS.EVENTS);
    appCache.invalidateTag?.(CACHE_TAGS.SETTINGS);
    store.logAudit(
      actor.username,
      actor.name,
      'UPDATE_SCHEDULE_GENERAL_SETTINGS',
      'schedule',
      null,
      `อัปเดตตั้งค่าทั่วไปโมดูลปฏิทินและรายงาน (ผู้บริหารเริ่มต้น: ${saved.default_executive_name}, รายงานย่อ: ${saved.default_compact_days} วัน)`
    );
    res.json({
      success: true,
      settings: saved,
      message: 'บันทึกการตั้งค่าทั่วไปและรายงานเรียบร้อยแล้ว',
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // Tab 2: Google Calendar Settings & Sync
  // ═══════════════════════════════════════════════════════════════════
  rootRouter.post('/api/schedule/settings/calendar', canManageScheduleSettings, async (req, res) => {
    const data = store.getData();
    const s = data.integration_settings;
    s.gcal_feed_enabled = parseBool(req.body?.gcal_feed_enabled);
    s.gcal_mandatory_attendee = String(req.body?.gcal_mandatory_attendee || '').trim().slice(0, 200);
    if ('gcal_calendar_id' in (req.body || {})) {
      s.gcal_calendar_id = String(req.body.gcal_calendar_id || 'primary').trim().slice(0, 255) || 'primary';
    }
    store.save();
    await store.syncIntegrationSettingsWrite(s);

    const actor = getActor(res);
    if (s.gcal_feed_enabled) {
      void syncAllEventsToGoogleCalendar({ trigger: 'settings', actorName: actor.name });
    }
    emitSyncStatusChange('settings');
    store.logAudit(actor.username, actor.name, 'UPDATE_SCHEDULE_GCAL_SETTINGS', 'schedule', null, 'บันทึกการตั้งค่า Google Calendar');
    res.json({
      success: true,
      message: 'บันทึกการตั้งค่า Google Calendar เรียบร้อยแล้ว',
      settings: s,
      gcalSyncStatus: getGoogleCalendarSyncStatus(),
    });
  });

  rootRouter.post('/api/google-calendar/test', canManageScheduleSettings, async (_req, res) => {
    const result = await testGoogleCalendarApiConnection();
    res.json({
      success: result.ok,
      message: result.message,
      status: getGoogleCalendarSyncStatus(),
    });
  });

  rootRouter.post('/api/google-calendar/sync-all', canManageScheduleSettings, async (req, res) => {
    const actor = getActor(res);
    const dryRun = Boolean(req.body?.dryRun || req.query?.dryRun === '1' || req.query?.dryRun === 'true');
    const result = await syncAllEventsToGoogleCalendar({
      trigger: 'manual',
      forceReconcile: true,
      actorName: actor.name,
      dryRun,
    });
    const status = getGoogleCalendarSyncStatus();
    if (!dryRun) {
      store.logAudit(
        actor.username,
        actor.name,
        'GOOGLE_CALENDAR_SYNC_ALL',
        'schedule',
        null,
        `ซิงค์วาระงานทั้งหมดขึ้น Google Calendar - ${result.message}`
      );
      await store.flushMysqlAuxWrites();
    }
    res.json({
      success: result.ok,
      message: result.message,
      result,
      status,
      syncSummary: store.getSyncActivitySummary(),
    });
  });

  rootRouter.post('/api/google-calendar/restore-deleted', canManageScheduleSettings, async (_req, res) => {
    const actor = getActor(res);
    const result = await restoreDeletedGoogleCalendarEvents({ actorName: actor.name });
    const status = getGoogleCalendarSyncStatus();
    store.logAudit(
      actor.username,
      actor.name,
      'GOOGLE_CALENDAR_RESTORE_DELETED',
      'schedule',
      null,
      `เรียกคืนวาระงานที่ถูกลบใน Google Calendar - ${result.message}`
    );
    await store.flushMysqlAuxWrites();
    res.json({
      success: result.ok,
      message: result.message,
      result,
      status,
      syncSummary: store.getSyncActivitySummary(),
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  // Tab 3: LINE Notification, Schedules, Auto-Reply & Flex Template
  // ═══════════════════════════════════════════════════════════════════
  rootRouter.post('/api/schedule/settings/line', canManageScheduleSettings, async (req, res) => {
    const data = store.getData();
    const s = data.integration_settings;
    s.line_auto_notify = false;
    s.line_notify_on_create = false;
    s.line_notify_on_update = false;
    s.line_notify_on_cancel = false;

    if (req.body?.line_reply_form_present === '1' || 'line_reply_enabled' in (req.body || {})) {
      const replyOn = parseBool(req.body.line_reply_enabled);
      s.line_reply_enabled = replyOn;
      if (!data.line_reply_config) data.line_reply_config = createDefaultReplyConfig();
      data.line_reply_config.enabled = replyOn;
    }
    if ('line_default_target' in (req.body || {})) {
      s.line_default_target = String(req.body.line_default_target || '').replace(/\s+/g, '').slice(0, 120);
    }
    if ('line_scheduled_time' in (req.body || {})) {
      const rawTime = String(req.body.line_scheduled_time || '08:00').trim();
      s.line_scheduled_time = /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawTime) ? rawTime : '08:00';
    }
    s.line_scheduled_notify_enabled = parseBool(req.body?.line_scheduled_notify_enabled);
    s.line_notify_today = parseBool(req.body?.line_notify_today);
    s.line_notify_tomorrow = parseBool(req.body?.line_notify_tomorrow);

    store.save();
    await store.syncIntegrationSettingsWrite(s);
    if (data.line_reply_config) {
      await store.syncLineReplyConfigWrite(data.line_reply_config);
    }
    emitSyncStatusChange('settings');

    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'UPDATE_SCHEDULE_LINE_SETTINGS', 'line', null, 'บันทึกการตั้งค่าการแจ้งเตือน LINE');
    res.json({
      success: true,
      message: 'บันทึกการตั้งค่าการแจ้งเตือน LINE เรียบร้อยแล้ว',
      settings: s,
    });
  });

  rootRouter.get('/api/line/bot-info', canManageScheduleSettings, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const diagnostics = await getCachedLineBotDiagnostics(true);
    res.json({
      success: diagnostics.ok,
      ...diagnostics,
      status: getLineConfigStatus(),
    });
  });

  rootRouter.get('/api/line/preview', canManageScheduleSettings, (req, res) => {
    const scopeRaw = String(req.query.scope || 'today').trim();
    const validScopes = ['today', 'tomorrow', 'both', 'week'];
    const scope = validScopes.includes(scopeRaw) ? scopeRaw : 'today';
    const targetId = String(req.query.target_id || '').trim();
    res.json({ success: true, preview: previewScheduledLineQueue({ scope, target_id: targetId }) });
  });

  rootRouter.get('/api/line/schedules/:id/preview', canManageScheduleSettings, (req, res) => {
    const id = Number(req.params.id);
    const item = (store.getData().line_schedules || []).find((s) => s.id === id);
    if (!item) {
      res.status(404).json({ success: false, message: 'ไม่พบคิวตั้งเวลาที่ต้องการจำลองดูข้อความ' });
      return;
    }
    res.json({
      success: true,
      schedule: item,
      preview: previewScheduledLineQueue({ scope: item.scope, target_id: item.target_id }),
    });
  });

  rootRouter.post('/api/line/schedules/daemon', canManageScheduleSettings, async (req, res) => {
    const data = store.getData();
    const enabled = parseBool(req.body?.enabled);
    data.integration_settings.line_scheduled_notify_enabled = enabled;
    store.save();
    await store.syncIntegrationSettingsWrite(data.integration_settings);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'LINE_SCHEDULER_DAEMON', 'line', null, `${enabled ? 'เปิด' : 'ปิด'}ระบบ Daemon ตั้งเวลาส่งสรุปงาน LINE`);
    res.json({
      success: true,
      enabled,
      message: enabled ? 'เปิดใช้งานตัวตั้งเวลาหลัก (Daemon 24 ชม.) เรียบร้อยแล้ว' : 'พักการทำงานตัวตั้งเวลาหลักชั่วคราวแล้ว',
    });
  });

  rootRouter.post('/api/line/schedules', canManageScheduleSettings, async (req, res) => {
    const data = store.getData();
    if (!Array.isArray(data.line_schedules)) data.line_schedules = [];
    const name = String(req.body?.name || '').trim().slice(0, 200);
    const scopeRaw = String(req.body?.scope || 'today').trim();
    const freqRaw = String(req.body?.frequency || 'daily').trim();
    const time = String(req.body?.time || '').trim();
    const targetId = String(req.body?.target_id || '').trim().slice(0, 120);
    const description = String(req.body?.description || '').trim().slice(0, 500);
    const enabled = req.body?.enabled !== false && req.body?.enabled !== '0';

    if (!name) return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อรายการตั้งเวลา' });
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(time)) {
      return res.status(400).json({ success: false, message: 'รูปแบบเวลา 24 ชั่วโมงไม่ถูกต้อง (HH:mm)' });
    }

    const item = {
      id: data.nextIds.line_schedule++,
      name,
      scope: ['today', 'tomorrow', 'both', 'week'].includes(scopeRaw) ? scopeRaw : 'today',
      frequency: ['daily', 'weekdays', 'weekends'].includes(freqRaw) ? freqRaw : 'daily',
      time,
      target_id: targetId,
      description,
      enabled,
      last_run_at: null,
      last_run_status: null,
      created_at: formatDateTimeSQL(getBangkokNow()),
    };
    data.line_schedules.push(item);
    await store.syncLineScheduleWrite(item, true);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'CREATE_LINE_SCHEDULE', 'line', item.id, `เพิ่มคิวตั้งเวลา LINE: ${item.name} (${item.time} น.)`);
    res.json({ success: true, schedule: item, message: 'เพิ่มคิวตั้งเวลาส่งสรุปงานอัตโนมัติแล้ว' });
  });

  rootRouter.put('/api/line/schedules/:id', canManageScheduleSettings, async (req, res) => {
    const id = Number(req.params.id);
    const item = (store.getData().line_schedules || []).find((s) => s.id === id);
    if (!item) return res.status(404).json({ success: false, message: 'ไม่พบคิวตั้งเวลาที่ต้องการแก้ไข' });
    const name = String(req.body?.name || '').trim().slice(0, 200);
    const time = String(req.body?.time || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อรายการตั้งเวลา' });
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(time)) {
      return res.status(400).json({ success: false, message: 'รูปแบบเวลา 24 ชั่วโมงไม่ถูกต้อง (HH:mm)' });
    }
    const scopeRaw = String(req.body?.scope || item.scope).trim();
    const freqRaw = String(req.body?.frequency || item.frequency).trim();
    item.name = name;
    item.scope = ['today', 'tomorrow', 'both', 'week'].includes(scopeRaw) ? scopeRaw : item.scope;
    item.frequency = ['daily', 'weekdays', 'weekends'].includes(freqRaw) ? freqRaw : item.frequency;
    item.time = time;
    item.target_id = String(req.body?.target_id || '').trim().slice(0, 120);
    item.description = String(req.body?.description || '').trim().slice(0, 500);
    item.enabled = req.body?.enabled !== false && req.body?.enabled !== '0';
    await store.syncLineScheduleWrite(item, false);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'UPDATE_LINE_SCHEDULE', 'line', item.id, `แก้ไขคิวตั้งเวลา LINE: ${item.name} (${item.time} น.)`);
    res.json({ success: true, schedule: item, message: 'บันทึกการแก้ไขคิวตั้งเวลาเรียบร้อยแล้ว' });
  });

  rootRouter.patch('/api/line/schedules/:id/toggle', canManageScheduleSettings, async (req, res) => {
    const id = Number(req.params.id);
    const item = (store.getData().line_schedules || []).find((s) => s.id === id);
    if (!item) return res.status(404).json({ success: false, message: 'ไม่พบคิวตั้งเวลา' });
    item.enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !item.enabled;
    await store.syncLineScheduleWrite(item, false);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'TOGGLE_LINE_SCHEDULE', 'line', item.id, `${item.enabled ? 'เปิด' : 'ปิด'}คิวตั้งเวลา LINE: ${item.name}`);
    res.json({ success: true, schedule: item, message: item.enabled ? 'เปิดใช้งานคิวตั้งเวลาแล้ว' : 'พักการทำงานคิวตั้งเวลาแล้ว' });
  });

  rootRouter.delete('/api/line/schedules/:id', canManageScheduleSettings, async (req, res) => {
    const id = Number(req.params.id);
    const data = store.getData();
    const idx = (data.line_schedules || []).findIndex((s) => s.id === id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'ไม่พบคิวตั้งเวลาที่ต้องการลบ' });
    const removed = data.line_schedules.splice(idx, 1)[0];
    await store.syncLineScheduleDelete(id);
    store.save();
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'DELETE_LINE_SCHEDULE', 'line', id, `ลบคิวตั้งเวลา LINE: ${removed.name}`);
    res.json({ success: true, message: 'ลบคิวตั้งเวลาเรียบร้อยแล้ว' });
  });

  rootRouter.post('/api/line/flex-config', canManageScheduleSettings, async (req, res) => {
    const result = sanitizeLineFlexConfig(req.body);
    if (!result.config || result.error) {
      return res.status(400).json({ success: false, message: result.error || 'ข้อมูลตั้งค่า LINE Flex Message ไม่ถูกต้อง' });
    }
    const data = store.getData();
    data.line_flex_config = result.config;
    await store.syncLineFlexConfigWrite(data.line_flex_config);
    store.save();
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'UPDATE_LINE_FLEX_TEMPLATE', 'line', null, 'บันทึกรูปแบบ LINE Flex Message');
    res.json({ success: true, flexConfig: data.line_flex_config, message: 'บันทึกรูปแบบ LINE Flex Message เรียบร้อยแล้ว' });
  });

  rootRouter.post('/api/line/flex-config/preview', canManageScheduleSettings, (req, res) => {
    const keyRaw = String(req.body?.template_key || 'agenda_today');
    const templateKey = FLEX_TEMPLATE_KEYS.includes(keyRaw) ? keyRaw : 'agenda_today';
    const useSampleData = req.body?.use_sample_data !== false;
    let flexConfigOverride;
    if (req.body?.config && typeof req.body.config === 'object') {
      const sanitized = sanitizeLineFlexConfig(req.body.config);
      if (sanitized.error || !sanitized.config) {
        return res.status(400).json({ success: false, message: sanitized.error || 'รูปแบบ JSON ไม่ถูกต้อง' });
      }
      flexConfigOverride = sanitized.config;
    }
    const preview = buildFlexPreviewByKey({ templateKey, flexConfigOverride, useSampleData });
    res.json({ success: true, templateKey, flex: preview.flex, usedLiveCount: preview.usedLiveCount });
  });

  rootRouter.post('/api/line/flex-config/reset', canManageScheduleSettings, async (_req, res) => {
    const data = store.getData();
    data.line_flex_config = createDefaultFlexConfig();
    await store.syncLineFlexConfigWrite(data.line_flex_config);
    store.save();
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'RESET_LINE_FLEX_TEMPLATE', 'line', null, 'คืนค่ารูปแบบ LINE Flex Message เป็นค่าเริ่มต้น');
    res.json({ success: true, flexConfig: data.line_flex_config, message: 'คืนค่ารูปแบบ Flex Message ทั้งหมดเป็นค่าเริ่มต้นแล้ว' });
  });

  rootRouter.post('/api/line/reply-config/toggle', canManageScheduleSettings, async (req, res) => {
    const data = store.getData();
    const current = getLineReplyConfig();
    const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !current.enabled;
    data.line_reply_config = { ...current, enabled };
    data.integration_settings.line_reply_enabled = enabled;
    store.save();
    await store.syncLineReplyConfigWrite(data.line_reply_config);
    await store.syncIntegrationSettingsWrite(data.integration_settings);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'LINE_REPLY_TOGGLE', 'line', null, `${enabled ? 'เปิด' : 'ปิด'}ระบบตอบกลับอัตโนมัติ LINE`);
    res.json({
      success: true,
      enabled,
      replyConfig: data.line_reply_config,
      message: enabled ? 'เปิดใช้งาน LINE Reply อัตโนมัติแล้ว' : 'ปิดใช้งาน LINE Reply แล้ว',
    });
  });

  rootRouter.post('/api/line/reply-config', canManageScheduleSettings, async (req, res) => {
    const data = store.getData();
    const current = getLineReplyConfig();
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const nextConfig = sanitizeLineReplyConfig(body, current);
    data.line_reply_config = nextConfig;
    data.integration_settings.line_reply_enabled = nextConfig.enabled;
    store.save();
    await store.syncLineReplyConfigWrite(nextConfig);
    await store.syncIntegrationSettingsWrite(data.integration_settings);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'UPDATE_LINE_REPLY_CONFIG', 'line', null, 'อัปเดตการตั้งค่า LINE Reply');
    res.json({
      success: true,
      replyConfig: nextConfig,
      message: 'บันทึกการตั้งค่าและการปรับแต่ง LINE Reply เรียบร้อยแล้ว',
    });
  });

  rootRouter.post('/api/line/reply-config/reset', canManageScheduleSettings, async (_req, res) => {
    const data = store.getData();
    const def = createDefaultReplyConfig();
    data.line_reply_config = def;
    data.integration_settings.line_reply_enabled = false;
    store.save();
    await store.syncLineReplyConfigWrite(def);
    await store.syncIntegrationSettingsWrite(data.integration_settings);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'RESET_LINE_REPLY_CONFIG', 'line', null, 'คืนค่า LINE Reply เป็นค่าเริ่มต้น');
    res.json({ success: true, replyConfig: def, message: 'คืนค่าการตั้งค่า LINE Reply เป็นค่าเริ่มต้นเรียบร้อยแล้ว' });
  });

  rootRouter.post('/api/line/reply-config/simulate', canManageScheduleSettings, async (req, res) => {
    const text = String(req.body?.text || '').trim();
    const rawType = String(req.body?.source_type || 'user');
    const sourceType = rawType === 'group' ? 'group' : rawType === 'room' ? 'room' : 'user';
    const current = getLineReplyConfig();
    const configOverride =
      req.body?.config && typeof req.body.config === 'object'
        ? sanitizeLineReplyConfig(req.body.config, current)
        : current;
    const result = await buildLineReplyForText({
      text,
      sourceId: sourceType === 'group' ? 'C0123456789abcdef0123456789abcdef' : 'U0123456789abcdef0123456789abcdef',
      sourceType,
      ignoreDisabled: Boolean(req.body?.ignore_disabled ?? true),
      configOverride,
    });
    res.json({ success: true, replyEnabled: configOverride.enabled, result });
  });

  rootRouter.post('/api/line/discovered-targets/use-default', canManageScheduleSettings, async (req, res) => {
    const targetId = String(req.body?.target_id || '').replace(/\s+/g, '').slice(0, 120);
    if (!targetId) return res.status(400).json({ success: false, message: 'ไม่พบรหัส Target ID ที่ต้องการตั้งค่า' });
    const data = store.getData();
    data.integration_settings.line_default_target = targetId;
    store.save();
    await store.syncIntegrationSettingsWrite(data.integration_settings);
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'SET_LINE_DEFAULT_TARGET', 'line', null, `ตั้งค่า Target ID หลักของ LINE OA เป็น ${targetId}`);
    await store.flushMysqlAuxWrites();
    res.json({ success: true, target_id: targetId, message: `ตั้งค่ารหัสปลายทางหลักเป็น ${targetId} เรียบร้อยแล้ว` });
  });

  rootRouter.delete('/api/line/discovered-targets', canManageScheduleSettings, async (_req, res) => {
    const cleared = store.clearLineDiscoveredTargets();
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'CLEAR_LINE_DISCOVERED_TARGETS', 'line', null, `ล้าง Target ID ที่ตรวจพบ (${cleared} รายการ)`);
    await store.flushMysqlAuxWrites();
    res.json({ success: true, cleared, message: 'ล้างรายการ Target ID ที่ตรวจพบแล้ว' });
  });

  rootRouter.delete('/api/line/logs', canManageScheduleSettings, async (_req, res) => {
    const cleared = store.clearLineLogs();
    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'CLEAR_LINE_LOGS', 'line', null, `ล้างประวัติการส่ง LINE (${cleared} รายการ)`);
    await store.flushMysqlAuxWrites();
    res.json({ success: true, cleared, message: 'ล้างประวัติการส่ง LINE เรียบร้อยแล้ว' });
  });

  rootRouter.post('/api/line/send-today-digest', canManageScheduleSettings, (_req, res) => {
    res.status(403).json({ success: false, message: LINE_SCHEDULER_ONLY_MESSAGE });
  });
  rootRouter.post('/api/line/send-tomorrow-digest', canManageScheduleSettings, (_req, res) => {
    res.status(403).json({ success: false, message: LINE_SCHEDULER_ONLY_MESSAGE });
  });
  rootRouter.post('/api/line/send-event/:id', requirePermission('send_line_event'), (_req, res) => {
    res.status(403).json({ success: false, message: LINE_SCHEDULER_ONLY_MESSAGE });
  });
  rootRouter.post('/api/line/send-daily', canManageScheduleSettings, (_req, res) => {
    res.status(403).json({ success: false, message: LINE_SCHEDULER_ONLY_MESSAGE });
  });
  rootRouter.post('/api/line/test', canManageScheduleSettings, (_req, res) => {
    res.status(403).json({ success: false, message: LINE_SCHEDULER_ONLY_MESSAGE });
  });

  // Public LINE Webhook (strict HMAC signature verification)
  rootRouter.post('/api/line/webhook', async (req, res) => {
    const secret = store.getEffectiveEnvConfig().lineChannelSecret;
    if (!secret) {
      return res.status(503).json({ error: 'LINE_CHANNEL_SECRET is not configured on server' });
    }
    const signature = String(req.headers['x-line-signature'] || '');
    const rawBody = req.rawBody;
    if (!verifyLineSignature(rawBody, signature)) {
      return res.status(401).json({ error: 'Invalid LINE signature' });
    }

    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    const existingTargets = new Map((store.getData().line_discovered_targets || []).map((t) => [t.target_id, t]));
    const replyCfg = getLineReplyConfig();
    let captured = 0;
    let replied = 0;

    for (const event of events) {
      const source = event?.source;
      const sourceId = String(source?.groupId || source?.roomId || source?.userId || '').trim();
      const sourceType = source?.groupId ? 'group' : source?.roomId ? 'room' : 'user';

      if (sourceId) {
        const prev = existingTargets.get(sourceId);
        let displayName = prev?.display_name || '';
        if (!displayName) {
          displayName = await fetchLineSourceDisplayName(sourceType, sourceId);
        }
        const recorded = store.recordLineDiscoveredTarget({
          target_id: sourceId,
          source_type: sourceType,
          display_name: displayName,
          last_event_type: String(event?.type || 'webhook'),
        });
        if (recorded) {
          existingTargets.set(sourceId, recorded);
          captured++;
        }
      }

      if (replyCfg.enabled && event?.type === 'message' && event?.message?.type === 'text' && event?.replyToken) {
        const text = String(event.message.text || '').trim();
        const replyToken = String(event.replyToken || '').trim();
        const resolution = await buildLineReplyForText({
          text,
          sourceId,
          sourceType,
          configOverride: replyCfg,
        });
        if (resolution.shouldReply && resolution.messages.length > 0) {
          const replyRes = await replyLineMessage(replyToken, resolution.messages);
          if (replyRes.ok) replied++;
          store.logLineDelivery({
            event_id: null,
            event_title: `ตอบกลับ (${resolution.ruleLabel}): ${text}`,
            mode: 'reply',
            target_id: sourceId || 'webhook',
            status: replyRes.ok
              ? 'sent'
              : store.getEffectiveEnvConfig().lineChannelAccessToken
                ? 'failed'
                : 'unconfigured',
            message_preview: resolution.previewText,
            detail: replyRes.detail || `ตอบกลับข้อความ LINE (${text})`,
          });
        }
      }
    }

    await store.flushMysqlAuxWrites();
    res.status(200).json({ ok: true, replyEnabled: replyCfg.enabled, captured, replied });
  });

  // ═══════════════════════════════════════════════════════════════════
  // Tab 4: Thai Holidays CRUD & Default Import
  // ═══════════════════════════════════════════════════════════════════
  rootRouter.get('/api/schedule/holidays', canManageScheduleSettings, (req, res) => {
    const year = String(req.query.year || '').trim();
    const safeYear = /^\d{4}$/.test(year) ? year : '';
    const holidays = listHolidaysArray(safeYear);
    res.json({ success: true, holidays, total: holidays.length });
  });

  rootRouter.post('/api/schedule/holidays', canManageScheduleSettings, async (req, res) => {
    const date = String(req.body?.date || '').trim();
    const name = String(req.body?.name || '').trim().slice(0, 200);
    const typeRaw = String(req.body?.type || 'public').trim();
    const type = VALID_HOLIDAY_TYPES.includes(typeRaw) ? typeRaw : 'public';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)' });
    }
    if (!name) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุชื่อวันหยุด' });
    }

    const data = store.getData();
    if (!data.thai_holidays || typeof data.thai_holidays !== 'object') {
      data.thai_holidays = {};
    }
    data.thai_holidays[date] = { name, type };
    store.save();
    await saveHolidayToMysql(date, name, type);
    appCache.invalidateTag?.(CACHE_TAGS.EVENTS);

    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'UPSERT_THAI_HOLIDAY', 'schedule', null, `บันทึกวันหยุด ${date}: ${name}`);
    res.json({
      success: true,
      holiday: { date, year: date.slice(0, 4), thaiDate: formatThaiDate(date, false, true), name, type },
      holidays: listHolidaysArray(''),
      message: `บันทึกวันหยุด "${name}" เรียบร้อยแล้ว`,
    });
  });

  rootRouter.delete('/api/schedule/holidays/:date', canManageScheduleSettings, async (req, res) => {
    const date = String(req.params.date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'รูปแบบวันที่ไม่ถูกต้อง' });
    }
    const data = store.getData();
    if (!data.thai_holidays || !(date in data.thai_holidays)) {
      return res.status(404).json({ success: false, message: 'ไม่พบวันหยุดในวันที่ระบุ' });
    }
    delete data.thai_holidays[date];
    store.save();
    await deleteHolidayFromMysql(date);
    appCache.invalidateTag?.(CACHE_TAGS.EVENTS);

    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'DELETE_THAI_HOLIDAY', 'schedule', null, `ลบวันหยุด ${date}`);
    res.json({
      success: true,
      holidays: listHolidaysArray(''),
      message: `ลบวันหยุดวันที่ ${formatThaiDate(date, false, true)} เรียบร้อยแล้ว`,
    });
  });

  rootRouter.post('/api/schedule/holidays/import-defaults', canManageScheduleSettings, async (req, res) => {
    const year = String(req.body?.year || '').trim();
    if (!/^\d{4}$/.test(year)) {
      return res.status(400).json({ success: false, message: 'กรุณาระบุปี ค.ศ. ที่ถูกต้อง (เช่น 2026 หรือ 2027)' });
    }
    const filename = `thai_holidays_${year}.json`;
    const candidates = [
      path.join(bundledHolidaysDir, filename),
      path.join(ctx.appRoot || process.cwd(), 'data', 'holidays', filename),
    ];
    const targetFile = candidates.find((p) => fs.existsSync(p));
    if (!targetFile) {
      return res.status(404).json({ success: false, message: `ไม่พบชุดข้อมูลวันหยุดมาตรฐานสำหรับปี ${year}` });
    }

    let parsed = {};
    try {
      parsed = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
    } catch {
      return res.status(500).json({ success: false, message: 'ไฟล์ข้อมูลวันหยุดไม่สามารถอ่านได้' });
    }

    const data = store.getData();
    if (!data.thai_holidays || typeof data.thai_holidays !== 'object') {
      data.thai_holidays = {};
    }
    let imported = 0;
    for (const [dateKey, val] of Object.entries(parsed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
      const name = typeof val === 'string' ? val.trim() : String(val?.name || '').trim();
      if (!name) continue;
      const type = typeof val === 'object' && VALID_HOLIDAY_TYPES.includes(val?.type) ? val.type : 'public';
      data.thai_holidays[dateKey] = { name, type };
      await saveHolidayToMysql(dateKey, name, type);
      imported++;
    }
    store.save();
    appCache.invalidateTag?.(CACHE_TAGS.EVENTS);

    const actor = getActor(res);
    store.logAudit(actor.username, actor.name, 'IMPORT_THAI_HOLIDAYS', 'schedule', null, `นำเข้าวันหยุดมาตรฐานปี ${year} (${imported} วัน)`);
    res.json({
      success: true,
      imported,
      holidays: listHolidaysArray(''),
      message: `นำเข้าวันหยุดมาตรฐานปี ${year} สำเร็จ (${imported} รายการ)`,
    });
  });
}
