import { Router, Request, Response } from 'express';
import { store } from '../db/store.ts';
import {
  getBangkokNow,
  formatYMD,
  formatThaiDate,
} from '../utils/thai.ts';
import { formatChangelogEntryContent } from '../utils/changelogHtml.ts';
import { formatLegalContentToHtml } from '../utils/legalDefaults.ts';
import {
  CAPTURABLE_APP_ROUTES,
  MANUAL_CATEGORY_META,
  ManualDeviceMode,
  ManualPreviewScope,
  adaptManualTextForDevice,
  filterManualChaptersForUser,
} from '../utils/manualDefaults.ts';
import { getAllPermissionDefinitions } from '../utils/permissions.ts';
import { enforceLoggedInPermission, hasPermission, isMobileOrTablet } from '../middleware/auth.ts';
import { ChangeType, LegalDocumentType } from '../types.ts';

const router = Router();

// SEO: robots.txt & sitemap.xml
router.get('/robots.txt', (_req: Request, res: Response) => {
  const origin = String(res.locals.requestOrigin || '').replace(/\/+$/, '');
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Allow: /core',
    'Allow: /schedule',
    'Allow: /desktop',
    'Allow: /m_schedule',
    'Allow: /calendar',
    'Allow: /cards',
    'Allow: /shows',
    'Allow: /manual',
    'Allow: /privacy',
    'Allow: /terms',
    'Disallow: /api/',
    'Disallow: /login',
    'Disallow: /logout',
    'Disallow: /dashboard',
    'Disallow: /m_dashboard',
    'Disallow: /manage',
    'Disallow: /m_manage',
    'Disallow: /setting',
    'Disallow: /m_setting',
    'Disallow: /permissions',
    'Disallow: /m_permissions',
    'Disallow: /system-settings',
    'Disallow: /m_system_settings',
    'Disallow: /audit',
    'Disallow: /m_audit',
    'Disallow: /trash',
    'Disallow: /backup',
    'Disallow: /integrations',
    'Disallow: /smart-updates',
    'Disallow: /online-users',
    'Disallow: /old_events',
    'Disallow: /m_old_events',
    ...(origin ? ['', `Sitemap: ${origin}/sitemap.xml`] : []),
  ];
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('text/plain; charset=utf-8').send(lines.join('\n') + '\n');
});

router.get('/sitemap.xml', (_req: Request, res: Response) => {
  const origin = String(res.locals.requestOrigin || '').replace(/\/+$/, '');
  const today = formatYMD(getBangkokNow());
  const urls: Array<{ path: string; changefreq: string; priority: string }> = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/core', changefreq: 'daily', priority: '1.0' },
    { path: '/schedule', changefreq: 'hourly', priority: '0.9' },
    { path: '/desktop', changefreq: 'hourly', priority: '0.9' },
    { path: '/m_schedule', changefreq: 'hourly', priority: '0.9' },
    { path: '/calendar', changefreq: 'daily', priority: '0.8' },
    { path: '/cards', changefreq: 'daily', priority: '0.8' },
    { path: '/shows', changefreq: 'hourly', priority: '0.8' },
    { path: '/manual', changefreq: 'weekly', priority: '0.6' },
    { path: '/privacy', changefreq: 'monthly', priority: '0.4' },
    { path: '/terms', changefreq: 'monthly', priority: '0.4' },
  ];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => {
      const loc = `${origin}${u.path}`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `  <url><loc>${loc}</loc><lastmod>${today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
    }),
    '</urlset>',
  ].join('\n');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('application/xml; charset=utf-8').send(xml + '\n');
});

// Splash / entry router (routes into EDMS Core portal)
router.get(['/', '/index', '/index.php'], (req: Request, res: Response) => {
  res.render('index', {
    versionText: 'v' + store.getLatestVersion(),
    isMobile: isMobileOrTablet(req),
  });
});

// Public changelog timeline
router.get(['/changelogs', '/changelog.php'], enforceLoggedInPermission('page_changelogs'), (req: Request, res: Response) => {
  const startMs = Date.now();
  const data = store.getData();
  const now = getBangkokNow();
  const today = formatYMD(now);
  const search = String(req.query.search || '').trim();
  const filterType = String(req.query.type || '').trim();
  const filterSeries = String(req.query.series || '').trim();
  const onlyMedia = String(req.query.media || '').trim() === '1';
  const showAll = String(req.query.all || '').trim() === '1';
  const perPage = showAll ? 100 : 12;
  let page = parseInt(String(req.query.page || '1'), 10);
  if (isNaN(page) || page < 1) page = 1;

  const typeConfig: Record<ChangeType, { label: string; icon: string; color: string; hex: string }> = {
    added: { label: 'ฟีเจอร์ใหม่', icon: 'plus-circle-fill', color: '#10b981', hex: '16,185,129' },
    improved: { label: 'ปรับปรุง', icon: 'lightning-charge-fill', color: '#0ea5e9', hex: '14,165,233' },
    fixed: { label: 'แก้ไขบั๊ก', icon: 'wrench-adjustable-circle-fill', color: '#f59e0b', hex: '245,158,11' },
    security: { label: 'ความปลอดภัย', icon: 'shield-check', color: '#8b5cf6', hex: '139,92,246' },
    deprecated: { label: 'เลิกใช้งาน', icon: 'exclamation-triangle-fill', color: '#f97316', hex: '249,115,22' },
    removed: { label: 'นำออก', icon: 'trash-fill', color: '#ef4444', hex: '239,68,68' },
  };

  const getVersionSeries = (ver: string): string => {
    const clean = String(ver || '').trim().replace(/^v/i, '');
    const major = clean.split('.')[0];
    if (major === '3' || major === '2' || major === '1') return major;
    return 'other';
  };

  const sortedAll = [...data.changelog]
    .sort((a, b) => {
      if (b.release_date !== a.release_date) return b.release_date.localeCompare(a.release_date);
      return b.id - a.id;
    })
    .map((log) => {
      const formatted = formatChangelogEntryContent(log.changes);
      return {
        ...log,
        changesHtml: formatted.textHtml,
        images: formatted.images,
        plainText: formatted.plainText,
        series: getVersionSeries(log.version),
        releaseDateThai: formatThaiDate(log.release_date, false, true),
        releaseDateShort: formatThaiDate(log.release_date, false, false),
        timeHM: log.created_at && log.created_at.length >= 16 ? log.created_at.slice(11, 16) : '09:00',
        source: log.source || 'database',
      };
    });

  const statsByType: Record<string, number> = {};
  const seriesCounts: Record<string, number> = { '3': 0, '2': 0, '1': 0 };
  const versionsSet = new Set<string>();
  let mediaEntryCount = 0;
  let totalImagesCount = 0;

  for (const log of sortedAll) {
    versionsSet.add(log.version);
    statsByType[log.change_type] = (statsByType[log.change_type] || 0) + 1;
    if (log.series === '3' || log.series === '2' || log.series === '1') {
      seriesCounts[log.series] = (seriesCounts[log.series] || 0) + 1;
    }
    if (log.images.length > 0) {
      mediaEntryCount++;
      totalImagesCount += log.images.length;
    }
  }

  const filtered = sortedAll.filter((log) => {
    if (filterType && log.change_type !== filterType) return false;
    if (filterSeries && log.series !== filterSeries) return false;
    if (onlyMedia && log.images.length === 0) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        log.version.toLowerCase().includes(q) ||
        log.plainText.toLowerCase().includes(q) ||
        (log.author || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalRows = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / perPage));
  if (page > totalPages) page = totalPages;
  const offset = (page - 1) * perPage;
  const pageLogs = filtered.slice(offset, offset + perPage);

  const buildPageUrl = (p: number): string => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (filterType) params.set('type', filterType);
    if (filterSeries) params.set('series', filterSeries);
    if (onlyMedia) params.set('media', '1');
    if (showAll) params.set('all', '1');
    params.set('page', String(p));
    return `/changelogs?${params.toString()}`;
  };

  const versionIndex = sortedAll.map((log, idx) => ({
    id: log.id,
    version: log.version,
    releaseDateShort: log.releaseDateShort,
    change_type: log.change_type,
    hasImages: log.images.length > 0,
    pageNum: Math.floor(idx / perPage) + 1,
    source: log.source,
  }));

  res.render('changelog', {
    currentVersion: store.getLatestVersion(),
    todayThai: formatThaiDate(today, true, true),
    totalChanges: sortedAll.length,
    uniqueVersionCount: versionsSet.size,
    mediaEntryCount,
    totalImagesCount,
    seriesCounts,
    typeConfig,
    statsByType,
    latestRelease: sortedAll[0] ? sortedAll[0].releaseDateThai : '—',
    latestAuthor: sortedAll[0]?.author || 'ทีมพัฒนา สนง.ปภ.จ.ระยอง',
    search,
    filterType,
    filterSeries,
    onlyMedia,
    showAll,
    totalRows,
    changelogs: pageLogs,
    versionIndex,
    isFirstPage: page === 1,
    totalPages,
    page,
    buildPageUrl,
    currentYearBE: now.getFullYear() + 543,
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

async function renderPublicLegalPage(req: Request, res: Response, docType: LegalDocumentType): Promise<void> {
  const startMs = Date.now();
  await store.ensureSynced();
  const now = getBangkokNow();
  const today = formatYMD(now);
  const doc = store.getLegalDocument(docType);
  const allDocs = store.getLegalDocuments();
  const mysqlSt = store.getMysqlStatus();

  const renderedSections = (doc.sections || []).map((sec, idx) => ({
    id: sec.id || `section-${idx + 1}`,
    heading: sec.heading,
    contentHtml: formatLegalContentToHtml(sec.content),
  }));

  const effectiveDateThai = /^\d{4}-\d{2}-\d{2}/.test(doc.effective_date || '')
    ? formatThaiDate(doc.effective_date.slice(0, 10), false, true)
    : (doc.effective_date || formatThaiDate(today, false, true));

  const updatedYmd = /^\d{4}-\d{2}-\d{2}/.test(doc.updated_at || '')
    ? doc.updated_at.slice(0, 10)
    : today;
  const updatedTimeHM = (doc.updated_at || '').length >= 16 ? doc.updated_at.slice(11, 16) : '';
  const updatedAtThai = formatThaiDate(updatedYmd, false, true) + (updatedTimeHM ? ` เวลา ${updatedTimeHM} น.` : '');

  const canEditLegal = Boolean(
    res.locals.currentUser && hasPermission(res.locals.currentUser.role, 'manage_legal_documents')
  );

  res.render('legal_document', {
    docType,
    doc,
    allDocs,
    renderedSections,
    effectiveDateThai,
    updatedAtThai,
    canEditLegal,
    mysqlConnected: Boolean(mysqlSt.connected),
    currentVersion: store.getLatestVersion(),
    todayThai: formatThaiDate(today, true, true),
    currentYearBE: now.getFullYear() + 543,
    isMobile: isMobileOrTablet(req),
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
}

// Public Privacy Policy
router.get(['/privacy', '/privacy-policy', '/privacy.html', '/privacy.php'], async (req: Request, res: Response) => {
  await renderPublicLegalPage(req, res, 'privacy');
});

// Public Terms of Service
router.get(['/terms', '/terms-of-service', '/terms.html', '/terms.php'], async (req: Request, res: Response) => {
  await renderPublicLegalPage(req, res, 'terms');
});

// Public Cookie Policy
router.get(['/cookie', '/cookies', '/cookie-policy', '/cookie.html', '/cookie.php'], async (req: Request, res: Response) => {
  await renderPublicLegalPage(req, res, 'cookie');
});

// Public JSON endpoint for legal documents
router.get('/api/legal/:type', async (req: Request, res: Response) => {
  const rawType = String(req.params.type || '').trim().toLowerCase();
  if (rawType !== 'privacy' && rawType !== 'terms' && rawType !== 'cookie') {
    res.status(404).json({ ok: false, error: 'ไม่พบประเภทเอกสารที่ระบุ (รองรับ privacy, terms หรือ cookie)' });
    return;
  }
  await store.ensureSynced();
  const doc = store.getLegalDocument(rawType as LegalDocumentType);
  res.json({ ok: true, document: doc });
});

function resolveManualPreviewScope(raw: unknown): ManualPreviewScope {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'public' || s === 'user' || s === 'editor' || s === 'admin' || s === 'all') {
    return s;
  }
  return 'actual';
}

function resolveManualDeviceMode(req: Request): {
  deviceMode: ManualDeviceMode;
  hasExplicitDevice: boolean;
} {
  const rawDevice = String(req.query.device || req.query.capture_vp || req.query.vp || '').trim().toLowerCase();
  if (rawDevice === 'mobile') {
    return { deviceMode: 'mobile', hasExplicitDevice: true };
  }
  if (rawDevice === 'desktop' || rawDevice === 'pc') {
    return { deviceMode: 'desktop', hasExplicitDevice: true };
  }
  return {
    deviceMode: isMobileOrTablet(req) ? 'mobile' : 'desktop',
    hasExplicitDevice: false,
  };
}

// Role & Permission-aware Interactive User Manual
router.get(['/manual', '/guide', '/help', '/manual.php'], enforceLoggedInPermission('page_manual'), async (req: Request, res: Response) => {
  const startMs = Date.now();
  await store.ensureSynced();
  const now = getBangkokNow();
  const today = formatYMD(now);
  const currentUser = res.locals.currentUser || null;
  const canEditManual = Boolean(
    currentUser && hasPermission(currentUser.role, 'manage_manual')
  );
  const requestedPreview = resolveManualPreviewScope(req.query.preview);
  const previewScope: ManualPreviewScope = canEditManual ? requestedPreview : 'actual';
  const { deviceMode, hasExplicitDevice } = resolveManualDeviceMode(req);

  const manualConfig = store.getUserManualConfig();
  const rolePermissions = store.getRolePermissions();
  const filtered = filterManualChaptersForUser(manualConfig, currentUser, rolePermissions, {
    previewScope,
    allowPreview: canEditManual,
    includeDisabledForAdmin: canEditManual,
    deviceMode,
  });

  const mysqlSt = store.getMysqlStatus();
  const isMob = deviceMode === 'mobile';
  const manualSubtitleText = adaptManualTextForDevice(manualConfig.subtitle, deviceMode);
  const manualIntroText = adaptManualTextForDevice(manualConfig.intro, deviceMode);

  const updatedYmd = /^\d{4}-\d{2}-\d{2}/.test(manualConfig.updated_at || '')
    ? manualConfig.updated_at.slice(0, 10)
    : today;
  const updatedHM = (manualConfig.updated_at || '').length >= 16 ? manualConfig.updated_at.slice(11, 16) : '';
  const updatedAtThai = formatThaiDate(updatedYmd, false, true) + (updatedHM ? ` เวลา ${updatedHM} น.` : '');

  res.render('manual', {
    pageTitle: 'คู่มือการใช้งานระบบ',
    pageIcon: 'bi-book-half',
    activeNav: 'manual',
    manualConfig,
    manualSubtitleText,
    manualIntroText,
    manualChapters: filtered.chapters,
    totalChaptersCount: filtered.totalChaptersCount,
    effectiveScopeLabel: filtered.effectiveScopeLabel,
    effectiveRole: filtered.effectiveRole,
    grantedPermissionKeys: filtered.grantedPermissionKeys,
    deviceMode,
    deviceModeLabel: filtered.deviceLabel,
    hasExplicitDevice,
    previewScope,
    canEditManual,
    updatedAtThai,
    categoryMeta: MANUAL_CATEGORY_META,
    allPermissionDefs: getAllPermissionDefinitions(),
    capturableRoutes: CAPTURABLE_APP_ROUTES,
    mysqlConnected: Boolean(mysqlSt.connected),
    currentVersion: store.getLatestVersion(),
    todayThai: formatThaiDate(today, true, true),
    currentDateThai: formatThaiDate(today, true, true),
    currentYearBE: now.getFullYear() + 543,
    isMobile: isMob,
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

// Permission-filtered User Manual JSON API
router.get('/api/manual', enforceLoggedInPermission('page_manual'), async (req: Request, res: Response) => {
  await store.ensureSynced();
  const currentUser = res.locals.currentUser || null;
  const canEditManual = Boolean(
    currentUser && hasPermission(currentUser.role, 'manage_manual')
  );
  const requestedPreview = resolveManualPreviewScope(req.query.preview);
  const previewScope: ManualPreviewScope = canEditManual ? requestedPreview : 'actual';
  const rawDeviceQuery = String(req.query.device || '').trim().toLowerCase();
  const deviceModeParam: ManualDeviceMode | 'all' =
    rawDeviceQuery === 'all' ? 'all' : resolveManualDeviceMode(req).deviceMode;

  const manualConfig = store.getUserManualConfig();
  const rolePermissions = store.getRolePermissions();
  const filtered = filterManualChaptersForUser(manualConfig, currentUser, rolePermissions, {
    previewScope,
    allowPreview: canEditManual,
    includeDisabledForAdmin: canEditManual,
    deviceMode: deviceModeParam,
  });

  const payload: Record<string, unknown> = {
    ok: true,
    title: manualConfig.title,
    subtitle: adaptManualTextForDevice(manualConfig.subtitle, deviceModeParam),
    version: manualConfig.version,
    intro: adaptManualTextForDevice(manualConfig.intro, deviceModeParam),
    updated_at: manualConfig.updated_at,
    updated_by: manualConfig.updated_by,
    deviceMode: filtered.deviceMode,
    deviceLabel: filtered.deviceLabel,
    effectiveRole: filtered.effectiveRole,
    effectiveScopeLabel: filtered.effectiveScopeLabel,
    totalChaptersCount: filtered.totalChaptersCount,
    chapters: filtered.chapters,
  };

  if (canEditManual && String(req.query.raw || '') === '1') {
    payload.fullManual = manualConfig;
  }

  res.json(payload);
});

export default router;
