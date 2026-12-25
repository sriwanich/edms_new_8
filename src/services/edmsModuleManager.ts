import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import AdmZip from 'adm-zip';
import ejs from 'ejs';
import multer from 'multer';
import { NextFunction, Request, Response, Router } from 'express';
import { getMysqlConfigFromEnv, isMysqlConfigured, mysqlUpgradeSchema, openMysqlConnection } from '../db/mysqlSync.ts';
import { store } from '../db/store.ts';
import { appCache, CACHE_TAGS } from '../cache/index.ts';
import { applyModulePreloadToHtml } from '../middleware/modulePreload.ts';
import * as authUtils from '../middleware/auth.ts';
import { getActiveLoggedInUsersCount } from '../middleware/session.ts';
import {
  computeBufferSha256,
  getOrCreateUpdateCsrfToken,
  resolveConfinedPath,
  verifyUpdateCsrf,
} from '../smartUpdate/security.ts';
import * as thaiUtils from '../utils/thai.ts';
import * as uploadUtils from '../utils/uploads.ts';
import * as imageProcessorUtils from '../utils/imageProcessor.ts';
import * as dutyStatusUtils from '../utils/dutyStatus.ts';
import * as personnelGroupsUtils from '../utils/personnelGroups.ts';
import * as actingRolesUtils from '../utils/actingRoles.ts';
import { createAssigneeTagResolver } from '../utils/assigneeTags.ts';
import * as personProfileUtils from '../utils/personProfile.ts';
import * as adminHelpersUtils from '../utils/adminHelpers.ts';
import { isOutOfRayongLocation } from '../utils/locationProvince.ts';
import { computeEventFieldChanges, enrichSyncActivityLogs } from '../utils/syncActivityMeta.ts';
import { emitSyncStatusChange, subscribeSyncRealtime } from '../utils/syncRealtimeBus.ts';
import { electronicSignatureService } from './electronicSignatureService.ts';
import {
  clearGoogleCalendarCaches,
  deleteEventFromGoogleCalendar,
  getGoogleCalendarSyncStatus,
  restoreDeletedGoogleCalendarEvents,
  runGoogleOAuthAutoRenew,
  syncAllEventsToGoogleCalendar,
  syncEventToGoogleCalendar,
  testGoogleCalendarApiConnection,
} from '../services/googleCalendarService.ts';
import { buildNotificationsFeed, notifyEventViaWebPush } from '../services/notificationService.ts';
import {
  buildFlexPreviewByKey,
  buildGoogleCalendarTemplateUrl,
  buildLineReplyForText,
  classifyLineTargetType,
  fetchLineBotProfileAndQuota,
  fetchLineSourceDisplayName,
  getAppBaseUrl,
  getLineConfigStatus,
  getLineReplyConfig,
  previewScheduledLineQueue,
  replyLineMessage,
  verifyLineSignature,
} from '../services/lineService.ts';
import { createDefaultFlexConfig, createDefaultReplyConfig, mergeLineFlexConfig } from '../db/store.ts';
import { clearSystemCaches, formatBytesLabel } from '../utils/systemCache.ts';
import { getSystemResourceMetrics } from '../utils/systemMetrics.ts';
import {
  clearModuleInstalledState,
  isModuleInstalledSync,
  setModuleInstalledState,
} from './moduleState.ts';
import {
  generateStructuredJson as aiHubGenerateStructuredJson,
  generateTextWithAiHub as aiHubGenerateText,
  getAiHubPublicState,
  isAiHubReady,
} from './aiHubService.ts';
import {
  ModulePermissionDefinition,
  registerModulePermissions,
  unregisterModulePermissions,
} from '../utils/permissions.ts';
import {
  SCHEDULE_MANUAL_CHAPTERS,
  SARABAN_MANUAL_CHAPTERS,
  SURVEYS_MANUAL_CHAPTERS,
} from '../utils/manualDefaults.ts';

const { formatDateTimeSQL, getBangkokNow } = thaiUtils;

export const MODULES_DIR = path.resolve(process.cwd(), 'modules');
export const MODULE_PACKAGES_DIR = path.resolve(process.cwd(), 'module-packages');
const MODULE_REGISTRY_FILE = path.resolve(process.cwd(), 'data', 'edms_modules.json');
const UNIFIED_MYSQL_SQL_PATH = path.resolve(process.cwd(), 'data', 'edms_unified_mysql.sql');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export type EdmsModuleSourceType = 'builtin' | 'zip';
export type EdmsSubsystemType = 'saraban' | 'schedule' | 'surveys';

export interface EdmsModuleQuickLink {
  label: string;
  path: string;
  icon: string;
  requiredPermission?: string;
}

export interface EdmsModuleDatabaseSpec {
  engine?: 'unified_mysql_and_json';
  schemaFile?: string;
  migrationsSqlFile?: string;
  seedSqlFile?: string;
  dropSqlFile?: string;
  storeDataFile?: string;
  storeTarget?: EdmsSubsystemType;
  tables?: string[];
  attachmentsDir?: string;
}

export interface EdmsModuleManifest {
  id: string;
  name: string;
  shortName: string;
  version: string;
  description: string;
  author: string;
  icon: string;
  category: string;
  subsystem?: EdmsSubsystemType;
  entryUrl?: string;
  mobileEntryUrl?: string;
  apiPrefix?: string;
  uiEntry?: string;
  backendEntry?: string;
  requiresAuth: boolean;
  quickLinks: EdmsModuleQuickLink[];
  permissions?: ModulePermissionDefinition[];
  database?: EdmsModuleDatabaseSpec;
}

export interface EdmsModuleRecord {
  id: string;
  name: string;
  shortName: string;
  version: string;
  description: string;
  author: string;
  icon: string;
  category: string;
  sourceType: EdmsModuleSourceType;
  subsystem: EdmsSubsystemType | null;
  installed: boolean;
  removable: boolean;
  entryUrl: string;
  mobileEntryUrl: string;
  apiPrefix: string;
  uiEntry: string | null;
  backendEntry: string | null;
  requiresAuth: boolean;
  quickLinks: EdmsModuleQuickLink[];
  permissions?: ModulePermissionDefinition[];
  packageSha256: string | null;
  installedAt: string | null;
  installedBy: string | null;
  updatedAt: string | null;
  runtimeStatus: 'active' | 'inactive' | 'error';
  runtimeError: string | null;
  hasDatabasePackage?: boolean;
  databaseSummary?: Record<string, number> | null;
}

export interface SavedModulePackageInfo {
  moduleId: string;
  filename: string;
  sizeBytes: number;
  name: string;
  shortName: string;
  version: string;
  description: string;
  icon: string;
  category: string;
  subsystem: EdmsSubsystemType | null;
  tablesCount: number;
  recordsCount: number;
  attachmentsCount: number;
  dbStats: Record<string, number>;
  updatedAt: string;
  sha256: string;
}

export interface ModuleDatabaseHooks {
  ensureSchema?: () => Promise<void> | void;
  exportSnapshot?: () =>
    | Promise<{ data: Record<string, unknown>; stats: Record<string, number> }>
    | { data: Record<string, unknown>; stats: Record<string, number> };
  restoreDatabase?: (
    payload: Record<string, unknown>,
    opts?: { setupMysql?: boolean }
  ) => Promise<Record<string, number>> | Record<string, number>;
  purgeDatabase?: () => Promise<void> | void;
}

export interface LoadedEdmsModuleRuntime {
  router: Router;
  rootRouter?: Router;
  getCoreSummary?: () => Promise<Record<string, unknown>> | Record<string, unknown>;
  databaseHooks?: ModuleDatabaseHooks;
  handleWsUpgrade?: (
    req: import('http').IncomingMessage,
    socket: import('stream').Duplex,
    head: Buffer,
    resolveSessionUser: (cookieHeader?: string) => unknown
  ) => boolean | Promise<boolean>;
  healthCheck?: () => Promise<{ ok: boolean; detail?: string }> | { ok: boolean; detail?: string };
  dispose?: () => Promise<void> | void;
}

interface ActiveZipModuleSlot {
  moduleId: string;
  moduleDir: string;
  manifest: EdmsModuleManifest;
  router: Router | null;
  rootRouter: Router | null;
  getCoreSummary?: LoadedEdmsModuleRuntime['getCoreSummary'];
  databaseHooks?: ModuleDatabaseHooks;
  handleWsUpgrade?: LoadedEdmsModuleRuntime['handleWsUpgrade'];
  healthCheck?: LoadedEdmsModuleRuntime['healthCheck'];
  dispose?: LoadedEdmsModuleRuntime['dispose'];
  activeRequests: number;
  loadedAt: string;
  status: 'active' | 'error';
  lastError: string | null;
}

const RESERVED_MODULE_IDS = new Set([
  'core',
  'm_core',
  'edms-core',
  'api',
  'modules',
  'm_modules',
  'plugins',
  'admin',
  'auth',
  'login',
  'logout',
  'forgot_password',
  'uploads',
  'public',
  'assets',
  'system',
  'edms',
  'm_edms',
  'saraban-system',
  'm_surveys',
  'desktop',
  'mobile',
  'dashboard',
  'm_dashboard',
  'manage',
  'm_manage',
  'calendar',
  'cards',
  'shows',
  'report',
  'trash',
  'setting',
  'settings',
  'm_setting',
  'permissions',
  'm_permissions',
  'system-settings',
  'm_system_settings',
  'smart-updates',
  'm_smart_updates',
  'audit',
  'm_audit',
  'backup',
  'integrations',
  'api-management',
  'persons',
  'positions',
  'departments',
  'manual',
  'changelogs',
]);

export const SARABAN_MODULE_PERMISSIONS: ModulePermissionDefinition[] = [
  {
    key: 'page_saraban',
    type: 'page',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'เข้าใช้งานระบบสารบรรณอิเล็กทรอนิกส์',
    description: 'เปิดดูภาพรวม ทะเบียนหนังสือรับ-ส่ง บันทึกข้อความ คำสั่ง ประกาศ หนังสือรับรอง แฟ้มเอกสาร จองเลขหนังสือ และเส้นทาง/SLA',
    routes: ['/edms', '/m_edms', '/saraban-system'],
    scope: '/edms, /m_edms, /saraban-system, GET /saraban/api/workspace',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: true },
  },
  {
    key: 'saraban_view_secret',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'เข้าถึงและจัดการเอกสารชั้นความลับ',
    description: 'เปิดดู ลงทะเบียน แก้ไข ลบ กู้คืน ปักหมุด ส่งออก และเดินเรื่องเอกสารที่มีชั้นความลับ (ลับ / ลับมาก / ลับที่สุด)',
    parentPageKeys: ['page_saraban'],
    scope: 'secrecy != ปกติ ทุกทะเบียนและ API',
    riskLevel: 'elevated',
    sensitive: true,
    defaults: { admin: true, editor: true, user: false },
  },
  {
    key: 'saraban_create_doc',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'ลงทะเบียนเอกสารและแนบไฟล์ใหม่',
    description: 'ออกเลขหนังสืออัตโนมัติตามกฎประจำทะเบียน บันทึกเอกสารใหม่ และอัปโหลดไฟล์แนบ',
    parentPageKeys: ['page_saraban'],
    scope: 'POST /saraban/api/docs/*, upload',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: true },
  },
  {
    key: 'saraban_edit_doc',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'แก้ไขข้อมูลเอกสารและไฟล์แนบ',
    description: 'แก้ไขรายละเอียด สถานะ ชั้นความเร็ว/ความลับ และเพิ่มหรือลบไฟล์แนบในเอกสารที่มีอยู่',
    parentPageKeys: ['page_saraban'],
    scope: 'PUT /saraban/api/docs/*',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: false },
  },
  {
    key: 'saraban_delete_doc',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'ลบเอกสาร (ย้ายลงคลังกู้คืน)',
    description: 'ย้ายเอกสารจากทะเบียนต่าง ๆ ลงสู่คลังกู้คืนเอกสาร',
    parentPageKeys: ['page_saraban'],
    scope: 'DELETE /saraban/api/docs/*',
    riskLevel: 'elevated',
    defaults: { admin: true, editor: false, user: false },
  },
  {
    key: 'saraban_manage_recycle',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'เข้าถึงและจัดการคลังกู้คืนเอกสาร',
    description: 'เปิดดูแท็บคลังกู้คืน กู้คืนเอกสารกลับเข้าสู่ทะเบียน หรือลบเอกสารออกจากระบบอย่างถาวร',
    parentPageKeys: ['page_saraban'],
    scope: 'recycle_bin, POST /recycle/:id/restore, DELETE /recycle/:id',
    riskLevel: 'elevated',
    sensitive: true,
    defaults: { admin: true, editor: false, user: false },
  },
  {
    key: 'saraban_manage_folders',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'จัดการแฟ้มเอกสารดิจิทัล',
    description: 'สร้างและลบแฟ้มจัดเก็บเอกสารภายในระบบสารบรรณ',
    parentPageKeys: ['page_saraban'],
    scope: 'POST/DELETE /saraban/api/folders',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: false },
  },
  {
    key: 'saraban_export_csv',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'ส่งออกทะเบียนเอกสารเป็นไฟล์ CSV',
    description: 'อนุญาตให้ดาวน์โหลดรายการทะเบียนหนังสือรับ-ส่ง คำสั่ง ประกาศ และเอกสารอื่น ๆ เป็นไฟล์ CSV',
    parentPageKeys: ['page_saraban'],
    scope: 'ส่งออก CSV ในหน้าทะเบียนเอกสาร',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: true },
  },
  {
    key: 'saraban_reserve_numbers',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'จองเลขหนังสือและจัดการรายการจองของตนเอง',
    description: 'จองเลขหนังสือแบบเดี่ยวหรือแบบชุด แก้ไขรายละเอียด และยกเลิกคืนเลขในรายการจองของตนเอง',
    parentPageKeys: ['page_saraban'],
    scope: 'POST/PUT/cancel /saraban/api/reservations',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: true },
  },
  {
    key: 'saraban_manage_reservations',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'จัดการรายการจองเลขหนังสือของผู้อื่นและลบประวัติ',
    description: 'แก้ไข ยกเลิกคืนเลขรายการจองของผู้ใช้อื่น และลบประวัติการจองเลขออกจากระบบ',
    parentPageKeys: ['page_saraban'],
    scope: 'override PUT/cancel, DELETE /saraban/api/reservations/:id',
    riskLevel: 'elevated',
    defaults: { admin: true, editor: false, user: false },
  },
  {
    key: 'saraban_manage_workflow',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'ดำเนินการผังการเดินเอกสาร & SLA',
    description: 'ส่งเอกสารเข้าผัง ส่งต่อขั้นถัดไป ส่งกลับแก้ไข ปิดจบงาน ยกเลิกเส้นทาง และบันทึกการเร่งรัด SLA',
    parentPageKeys: ['page_saraban'],
    scope: 'POST /saraban/api/workflows/start, /:id/action, /:id/escalate',
    riskLevel: 'standard',
    defaults: { admin: true, editor: true, user: true },
  },
  {
    key: 'saraban_delete_workflow',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'ลบรายการติดตามผังการเดินเอกสาร',
    description: 'ลบรายการเดินเอกสารออกจากหน้าติดตามผังการเดินเอกสาร & SLA',
    parentPageKeys: ['page_saraban'],
    scope: 'DELETE /saraban/api/workflows/:id',
    riskLevel: 'elevated',
    defaults: { admin: true, editor: false, user: false },
  },
  {
    key: 'saraban_manage_workflow_rules',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'กำหนดกฎผังการเดินเอกสาร & SLA มาตรฐาน',
    description: 'เพิ่ม แก้ไข ลบ และโหลดชุดกฎมาตรฐานผังการเดินเอกสาร & กรอบเวลา SLA',
    parentPageKeys: ['page_saraban'],
    scope: 'POST/PUT/DELETE /saraban/api/workflow-templates/*',
    riskLevel: 'elevated',
    sensitive: true,
    defaults: { admin: true, editor: false, user: false },
  },
  {
    key: 'saraban_manage_settings',
    type: 'feature',
    moduleId: 'saraban',
    category: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    categoryIcon: 'bi-journal-text',
    label: 'ตั้งค่าระบบสารบรรณและกฎการรันเลขหนังสือ',
    description: 'เข้าถึงแท็บตั้งค่า เพิ่ม แก้ไข ลบ และโหลดกฎการรันเลขหนังสืออัตโนมัติ',
    parentPageKeys: ['page_saraban'],
    scope: 'settings, POST/PUT/DELETE /saraban/api/numbering-rules/*',
    riskLevel: 'elevated',
    sensitive: true,
    defaults: { admin: true, editor: false, user: false },
  },
];

// Official subsystems that may be installed from verified .zip module packages using their native IDs
const DETACHABLE_SUBSYSTEM_SPECS: Record<
  EdmsSubsystemType,
  {
    id: EdmsSubsystemType;
    name: string;
    shortName: string;
    version: string;
    description: string;
    author: string;
    icon: string;
    category: string;
    entryUrl: string;
    mobileEntryUrl: string;
    apiPrefix: string;
    requiresAuth: boolean;
    quickLinks: EdmsModuleQuickLink[];
    permissions?: ModulePermissionDefinition[];
    mysqlTables: string[];
  }
> = {
  saraban: {
    id: 'saraban',
    name: 'ระบบสารบรรณอิเล็กทรอนิกส์',
    shortName: 'สารบรรณ',
    version: '3.6.0',
    description: 'รับ-ส่งหนังสือราชการ คำสั่ง/ประกาศ หนังสือเวียน บันทึกภายใน แนบไฟล์หลายรายการ ชั้นความลับ กฎรันเลขหนังสืออัตโนมัติ แฟ้มดิจิทัล ผูกสิทธิ์ RBAC และใช้การเข้าสู่ระบบรวมศูนย์ผ่าน EDMS Core (SSO)',
    author: 'EDMS Core',
    icon: 'bi-journal-text',
    category: 'สารบรรณและเอกสาร',
    entryUrl: '/edms',
    mobileEntryUrl: '/m_edms',
    apiPrefix: '/saraban/api',
    requiresAuth: true,
    quickLinks: [
      { label: 'ทะเบียนหนังสือรับ', path: '/edms?tab=inbox', icon: 'bi-inbox' },
      { label: 'ทะเบียนหนังสือส่ง', path: '/edms?tab=outbox', icon: 'bi-send' },
      { label: 'คำสั่ง', path: '/edms?tab=orders', icon: 'bi-file-earmark-ruled' },
      { label: 'ประกาศ', path: '/edms?tab=announcements', icon: 'bi-megaphone' },
      { label: 'หนังสือรับรอง', path: '/edms?tab=certificates', icon: 'bi-patch-check' },
      { label: 'แฟ้มเอกสารดิจิทัล', path: '/edms?tab=folders', icon: 'bi-folder2-open' },
    ],
    permissions: SARABAN_MODULE_PERMISSIONS,
    mysqlTables: [
      'saraban_users',
      'folders',
      'inbox_documents',
      'circular_documents',
      'outbox_documents',
      'internal_documents',
      'admin_documents',
      'numbering_rules',
      'custom_numbering',
      'file_codes',
      'reserved_numbers',
      'scheduled_reservations',
      'department_receives',
      'document_tracking',
      'document_versions',
      'custom_doc_numbers',
      'organizations',
      'recycle_bin',
      'user_favorites',
      'document_reads',
      'project_summaries',
      'infographics',
      'announcements',
      'workflow_templates',
      'workflow_instances',
      'saraban_settings',
    ],
  },
  schedule: {
    id: 'schedule',
    name: 'ระบบปฏิทินและนัดหมายงาน',
    shortName: 'ปฏิทินนัดหมาย',
    version: '3.2.0',
    description: 'ตารางวาระงานผู้บริหาร (เปิดเป็น Public ที่ /schedule และ /m_schedule) การ์ดภารกิจ จอ Live Board รายงานราชการ สถานะปฏิบัติราชการ วันหยุด ตั้งค่าโมดูลแบบแบ่งแท็บหมวดหมู่ Google Calendar และแจ้งเตือน LINE พร้อมฐานข้อมูลและ RBAC ในโมดูล',
    author: 'EDMS Core',
    icon: 'bi-calendar3',
    category: 'ปฏิทินและนัดหมาย',
    entryUrl: '/schedule',
    mobileEntryUrl: '/m_schedule',
    apiPrefix: '/api',
    requiresAuth: false,
    quickLinks: [
      { label: 'ตารางวาระงาน', path: '/schedule', icon: 'bi-calendar-week' },
      { label: 'แดชบอร์ดสถิติ', path: '/dashboard', icon: 'bi-speedometer2' },
      { label: 'จัดการนัดหมาย', path: '/manage', icon: 'bi-calendar-plus' },
      { label: 'ปฏิทินรายเดือน', path: '/calendar', icon: 'bi-calendar3' },
      { label: 'การ์ดภารกิจ', path: '/cards', icon: 'bi-grid-3x3-gap' },
      { label: 'จอ Live Board', path: '/shows', icon: 'bi-tv' },
      { label: 'ตั้งค่าระบบปฏิทิน', path: '/schedule-settings', icon: 'bi-gear-fill' },
    ],
    mysqlTables: [
      'event_categories',
      'events',
      'dress_options',
      'chairman_options',
      'person_leaves',
      'official_travels',
      'official_travel_members',
      'ceremonial_teams',
      'thai_holidays',
      'line_schedules',
      'line_flex_config',
      'line_reply_config',
      'line_logs',
      'line_discovered_targets',
      'compact_custom_tasks',
      'compact_event_additions',
      'user_notification_states',
      'schedule_settings',
    ],
  },
  surveys: {
    id: 'surveys',
    name: 'ระบบแบบฟอร์มออนไลน์',
    shortName: 'แบบฟอร์ม',
    version: '1.6.7',
    description: 'สร้างแบบฟอร์ม แบบตอบรับ & ยืนยันการรับทราบ แบบประเมินความพึงพอใจ (ก.พ.ร.) คลังคำถาม และลิงก์แชร์สาธารณะ พร้อมรองรับ Subdomain เฉพาะทาง (forms.dpmpry.online)',
    author: 'EDMS Core',
    icon: 'bi-clipboard2-check',
    category: 'แบบฟอร์มออนไลน์',
    entryUrl: '/surveys',
    mobileEntryUrl: '/m_surveys',
    apiPrefix: '/saraban/api/surveys',
    requiresAuth: true,
    quickLinks: [
      { label: 'แบบฟอร์ม & ข้อสอบ', path: '/surveys', icon: 'bi-clipboard2-check' },
      { label: 'คลังข้อสอบกลาง', path: '/surveys?view=bank', icon: 'bi-journal-bookmark' },
      { label: 'สร้างแบบฟอร์มออนไลน์', path: '/surveys?action=create', icon: 'bi-plus-circle' },
      { label: 'แบบตอบรับ & ยืนยัน', path: '/surveys?cat=rsvp_acknowledgment', icon: 'bi-check2-square' },
      { label: 'ความพึงพอใจ (ก.พ.ร.)', path: '/surveys?cat=satisfaction', icon: 'bi-bar-chart-line' },
      { label: 'ตั้งค่า', path: '/surveys?view=settings', icon: 'bi-gear', requiredPermission: 'surveys_manage_settings' },
      { label: 'ตกแต่ง E-Certificate', path: '/surveys?view=settings&stab=certificate', icon: 'bi-award', requiredPermission: 'surveys_manage_settings' },
    ],
    mysqlTables: [
      'surveys',
      'survey_responses',
      'survey_question_bank',
      'survey_settings',
    ],
  },
};

const BANNED_ZIP_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.vbs',
  '.dll',
  '.so',
  '.dylib',
  '.php',
  '.phtml',
  '.cgi',
  '.pl',
  '.py',
  '.rb',
  '.env',
  '.pem',
  '.key',
]);

const ALLOWED_UPLOAD_ASSET_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.svg',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
]);

const MAX_ZIP_COMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_ZIP_UNCOMPRESSED_BYTES = 120 * 1024 * 1024; // 120 MB
const MAX_ZIP_ENTRIES = 1500;

function createBuiltinCatalogDefaults(): EdmsModuleRecord[] {
  return [];
}

const BUILTIN_MODULE_IDS = new Set<string>([]);

const moduleRegistry = new Map<string, EdmsModuleRecord>();
const activeZipSlots = new Map<string, ActiveZipModuleSlot>();
let initialized = false;

function ensureDirs(): void {
  const dataDir = path.dirname(MODULE_REGISTRY_FILE);
  for (const dir of [dataDir, MODULES_DIR, MODULE_PACKAGES_DIR]) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    } catch (err: any) {
      console.warn(
        `[EdmsModules] Cannot create directory (${dir}): ${err?.code || err?.message || err}. Check ownership/permissions for the Node.js user.`
      );
    }
  }
}

function sanitizeIconClass(raw: unknown, fallback = 'bi-box-seam'): string {
  const s = String(raw || '').trim();
  if (/^bi-[a-z0-9-]+$/i.test(s)) return s;
  return fallback;
}

function sanitizeInternalRoute(raw: unknown, fallback: string): string {
  const s = String(raw || '').trim();
  if (!s || /^javascript:/i.test(s) || /^data:/i.test(s) || /^https?:\/\//i.test(s) || s.startsWith('//') || s.includes('..')) {
    return fallback;
  }
  return s.startsWith('/') ? s : `/${s}`;
}

function sanitizeQuickLinks(raw: unknown, moduleId: string): EdmsModuleQuickLink[] {
  if (!Array.isArray(raw)) return [];
  const out: EdmsModuleQuickLink[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = String(obj.label || '').trim().slice(0, 80);
    if (!label) continue;
    let linkPath = String(obj.path || '').trim().slice(0, 200);
    if (!linkPath || /^javascript:/i.test(linkPath) || /^data:/i.test(linkPath) || /^https?:\/\//i.test(linkPath) || linkPath.startsWith('//')) {
      linkPath = '';
    }
    if (linkPath && !linkPath.startsWith('/') && !linkPath.startsWith('?') && !linkPath.startsWith('#')) {
      linkPath = `/${linkPath}`;
    }
    const resolvedHref = linkPath.startsWith('?') || linkPath.startsWith('#')
      ? `/modules/${moduleId}${linkPath}`
      : (linkPath || `/modules/${moduleId}`);
    const rawPerm = String(obj.requiredPermission || '').trim();
    const requiredPermission = /^[a-zA-Z0-9_:-]{1,80}$/.test(rawPerm) ? rawPerm : undefined;
    out.push({
      label,
      path: resolvedHref,
      icon: sanitizeIconClass(obj.icon, 'bi-arrow-right-circle'),
      ...(requiredPermission ? { requiredPermission } : {}),
    });
  }
  return out;
}

function sanitizeModulePermissions(raw: unknown, moduleId: string): ModulePermissionDefinition[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: ModulePermissionDefinition[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const key = String(obj.key || '').trim();
    const label = String(obj.label || '').trim().slice(0, 160);
    if (!key || !label || seen.has(key) || !/^[a-z][a-z0-9_]{2,63}$/.test(key)) continue;
    seen.add(key);
    const rawDefaults = obj.defaults && typeof obj.defaults === 'object' && !Array.isArray(obj.defaults)
      ? (obj.defaults as Record<string, unknown>)
      : undefined;
    const defaults = rawDefaults
      ? {
          ...(typeof rawDefaults.admin === 'boolean' ? { admin: rawDefaults.admin } : {}),
          ...(typeof rawDefaults.editor === 'boolean' ? { editor: rawDefaults.editor } : {}),
          ...(typeof rawDefaults.user === 'boolean' ? { user: rawDefaults.user } : {}),
        }
      : undefined;
    out.push({
      key,
      type: obj.type === 'page' ? 'page' : 'feature',
      moduleId: String(obj.moduleId || moduleId).trim() || moduleId,
      category: String(obj.category || moduleId).trim().slice(0, 120),
      categoryIcon: sanitizeIconClass(obj.categoryIcon, 'bi-shield-check'),
      label,
      description: String(obj.description || '').trim().slice(0, 300),
      routes: Array.isArray(obj.routes) ? obj.routes.map((r) => String(r).trim()).filter(Boolean) : undefined,
      parentPageKeys: Array.isArray(obj.parentPageKeys)
        ? obj.parentPageKeys.map((k) => String(k).trim()).filter(Boolean)
        : undefined,
      scope: typeof obj.scope === 'string' ? obj.scope.trim().slice(0, 120) : undefined,
      riskLevel:
        obj.riskLevel === 'critical' || obj.riskLevel === 'elevated' ? obj.riskLevel : 'standard',
      lockAdminTrue: Boolean(obj.lockAdminTrue),
      adminOnly: Boolean(obj.adminOnly),
      sensitive: Boolean(obj.sensitive),
      defaults,
    });
  }
  return out.length > 0 ? out : undefined;
}

function syncRegisteredPermissionsForModule(rec: EdmsModuleRecord): void {
  if (!rec.installed) {
    unregisterModulePermissions(rec.id);
    return;
  }
  if (Array.isArray(rec.permissions) && rec.permissions.length > 0) {
    registerModulePermissions(rec.id, rec.permissions);
    return;
  }
  if (rec.id === 'saraban' || rec.subsystem === 'saraban') {
    registerModulePermissions(rec.id, SARABAN_MODULE_PERMISSIONS);
  }
}

function syncRuntimeModuleStates(): void {
  setModuleInstalledState('saraban', Boolean(moduleRegistry.get('saraban')?.installed));
  setModuleInstalledState('schedule', Boolean(moduleRegistry.get('schedule')?.installed));
  setModuleInstalledState('surveys', Boolean(moduleRegistry.get('surveys')?.installed));
  for (const rec of moduleRegistry.values()) {
    setModuleInstalledState(rec.id, Boolean(rec.installed));
  }
}

function writeRegistryJsonFallback(): void {
  ensureDirs();
  const payload = {
    updatedAt: formatDateTimeSQL(getBangkokNow()),
    modules: Array.from(moduleRegistry.values()),
  };
  const tmpPath = `${MODULE_REGISTRY_FILE}.tmp_${process.pid}_${Date.now()}`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, MODULE_REGISTRY_FILE);
  } catch (err: any) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    const code = err?.code || '';
    console.warn(
      `[EdmsModules] Cannot write ${MODULE_REGISTRY_FILE} (${code || err?.message || err}); continuing with in-memory/MySQL state. ` +
      `Fix on server: chown -R <node_user>:<node_group> data modules module-packages && chmod -R u+rwX data modules module-packages`
    );
  } finally {
    syncRuntimeModuleStates();
  }
}

async function ensureMysqlTableIfConfigured(): Promise<void> {
  if (!isMysqlConfigured()) return;
  let conn: Awaited<ReturnType<typeof openMysqlConnection>> | null = null;
  try {
    conn = await openMysqlConnection();
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS edms_modules (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        short_name VARCHAR(120) NOT NULL,
        version VARCHAR(64) NOT NULL,
        description TEXT NULL,
        author VARCHAR(160) NULL,
        icon VARCHAR(100) NULL,
        category VARCHAR(80) NULL,
        source_type VARCHAR(32) NOT NULL DEFAULT 'zip',
        installed TINYINT(1) NOT NULL DEFAULT 1,
        entry_url VARCHAR(255) NULL,
        mobile_entry_url VARCHAR(255) NULL,
        api_prefix VARCHAR(255) NULL,
        manifest_json LONGTEXT NULL,
        package_sha256 VARCHAR(64) NULL,
        installed_at VARCHAR(32) NULL,
        installed_by VARCHAR(120) NULL,
        updated_at VARCHAR(32) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (err) {
    console.warn('[EdmsModules] MySQL table ensure skipped:', err instanceof Error ? err.message : String(err));
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}

async function upsertModuleToMysql(rec: EdmsModuleRecord): Promise<void> {
  if (!isMysqlConfigured()) return;
  let conn: Awaited<ReturnType<typeof openMysqlConnection>> | null = null;
  try {
    conn = await openMysqlConnection();
    const manifestJson = JSON.stringify({
      uiEntry: rec.uiEntry,
      backendEntry: rec.backendEntry,
      requiresAuth: rec.requiresAuth,
      quickLinks: rec.quickLinks,
      permissions: rec.permissions || null,
      removable: rec.removable,
      subsystem: rec.subsystem || null,
      hasDatabasePackage: Boolean(rec.hasDatabasePackage),
      databaseSummary: rec.databaseSummary || null,
    });
    await conn.execute(
      `INSERT INTO edms_modules
        (id, name, short_name, version, description, author, icon, category, source_type, installed,
         entry_url, mobile_entry_url, api_prefix, manifest_json, package_sha256, installed_at, installed_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         short_name = VALUES(short_name),
         version = VALUES(version),
         description = VALUES(description),
         author = VALUES(author),
         icon = VALUES(icon),
         category = VALUES(category),
         source_type = VALUES(source_type),
         installed = VALUES(installed),
         entry_url = VALUES(entry_url),
         mobile_entry_url = VALUES(mobile_entry_url),
         api_prefix = VALUES(api_prefix),
         manifest_json = VALUES(manifest_json),
         package_sha256 = VALUES(package_sha256),
         installed_at = VALUES(installed_at),
         installed_by = VALUES(installed_by),
         updated_at = VALUES(updated_at)`,
      [
        rec.id,
        rec.name,
        rec.shortName,
        rec.version,
        rec.description,
        rec.author,
        rec.icon,
        rec.category,
        rec.sourceType,
        rec.installed ? 1 : 0,
        rec.entryUrl,
        rec.mobileEntryUrl,
        rec.apiPrefix,
        manifestJson,
        rec.packageSha256,
        rec.installedAt,
        rec.installedBy,
        rec.updatedAt,
      ]
    );
  } catch (err) {
    console.warn('[EdmsModules] MySQL upsert warning:', err instanceof Error ? err.message : String(err));
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}

async function deleteModuleFromMysql(id: string): Promise<void> {
  if (!isMysqlConfigured()) return;
  let conn: Awaited<ReturnType<typeof openMysqlConnection>> | null = null;
  try {
    conn = await openMysqlConnection();
    await conn.execute('DELETE FROM edms_modules WHERE id = ?', [id]);
  } catch (err) {
    console.warn('[EdmsModules] MySQL delete warning:', err instanceof Error ? err.message : String(err));
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}

async function loadPersistedRecords(): Promise<EdmsModuleRecord[]> {
  const loaded = new Map<string, EdmsModuleRecord>();
  try {
    if (fs.existsSync(MODULE_REGISTRY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MODULE_REGISTRY_FILE, 'utf8'));
      const list = Array.isArray(parsed?.modules) ? parsed.modules : [];
      for (const item of list) {
        if (item && typeof item.id === 'string' && item.id.trim()) {
          loaded.set(item.id, item as EdmsModuleRecord);
        }
      }
    }
  } catch (err) {
    console.warn('[EdmsModules] Failed to parse local JSON registry:', err instanceof Error ? err.message : String(err));
  }

  if (isMysqlConfigured()) {
    let conn: Awaited<ReturnType<typeof openMysqlConnection>> | null = null;
    try {
      conn = await openMysqlConnection();
      const [rows] = await conn.query('SELECT * FROM edms_modules');
      if (Array.isArray(rows) && rows.length > 0) {
        for (const r of rows as Array<Record<string, any>>) {
          const id = String(r.id || '').trim();
          if (!id) continue;
          let extra: Record<string, any> = {};
          try {
            if (typeof r.manifest_json === 'string' && r.manifest_json.trim()) {
              extra = JSON.parse(r.manifest_json);
            }
          } catch {}
          const sourceType: EdmsModuleSourceType = r.source_type === 'builtin' ? 'builtin' : 'zip';
          const subsystem: EdmsSubsystemType | null =
            extra.subsystem === 'saraban' || extra.subsystem === 'schedule' || extra.subsystem === 'surveys'
              ? extra.subsystem
              : (sourceType === 'zip' && (id === 'saraban' || id === 'schedule' || id === 'surveys') ? id : null);
          loaded.set(id, {
            id,
            name: String(r.name || id),
            shortName: String(r.short_name || r.name || id),
            version: String(r.version || '1.0.0'),
            description: String(r.description || ''),
            author: String(r.author || 'EDMS'),
            icon: sanitizeIconClass(r.icon, sourceType === 'builtin' ? 'bi-grid' : 'bi-box-seam'),
            category: String(r.category || 'โมดูลเสริม'),
            sourceType,
            subsystem,
            installed: Number(r.installed) === 1,
            removable: extra.removable !== undefined ? Boolean(extra.removable) : true,
            entryUrl: String(r.entry_url || `/modules/${id}`),
            mobileEntryUrl: String(r.mobile_entry_url || `/modules/${id}`),
            apiPrefix: String(r.api_prefix || `/api/modules/ext/${id}`),
            uiEntry: typeof extra.uiEntry === 'string' ? extra.uiEntry : null,
            backendEntry: typeof extra.backendEntry === 'string' ? extra.backendEntry : null,
            requiresAuth: extra.requiresAuth !== undefined ? Boolean(extra.requiresAuth) : true,
            quickLinks: Array.isArray(extra.quickLinks) ? extra.quickLinks : [],
            permissions: sanitizeModulePermissions(extra.permissions, id),
            packageSha256: r.package_sha256 ? String(r.package_sha256) : null,
            installedAt: r.installed_at ? String(r.installed_at) : null,
            installedBy: r.installed_by ? String(r.installed_by) : null,
            updatedAt: r.updated_at ? String(r.updated_at) : null,
            runtimeStatus: Number(r.installed) === 1 ? 'active' : 'inactive',
            runtimeError: null,
            hasDatabasePackage: Boolean(extra.hasDatabasePackage),
            databaseSummary: extra.databaseSummary && typeof extra.databaseSummary === 'object' ? extra.databaseSummary : null,
          });
        }
      }
    } catch (err) {
      console.warn('[EdmsModules] MySQL load skipped:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  return Array.from(loaded.values());
}

function validateAndParseManifest(raw: unknown, expectedId?: string): EdmsModuleManifest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('ไฟล์ manifest ต้องเป็น JSON object ที่ถูกต้อง');
  }
  const m = raw as Record<string, unknown>;
  const id = String(m.id || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{1,47}$/.test(id)) {
    throw new Error('module id ต้องเป็นตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข - หรือ _ ความยาว 2–48 ตัวอักษร');
  }

  const rawSubsystem = String(m.subsystem || '').trim().toLowerCase();
  const subsystem: EdmsSubsystemType | undefined =
    rawSubsystem === 'saraban' || rawSubsystem === 'schedule' || rawSubsystem === 'surveys'
      ? rawSubsystem
      : undefined;

  const isAuthorizedSubsystemId =
    (id === 'saraban' && subsystem === 'saraban') ||
    (id === 'schedule' && subsystem === 'schedule') ||
    (id === 'surveys' && subsystem === 'surveys');

  if (RESERVED_MODULE_IDS.has(id) || ((id === 'saraban' || id === 'schedule' || id === 'surveys') && !isAuthorizedSubsystemId)) {
    throw new Error(`module id "${id}" เป็นชื่อสงวนของระบบ EDMS Core`);
  }
  if (expectedId && expectedId !== id) {
    throw new Error(`module id ใน manifest ("${id}") ไม่ตรงกับที่คาดหวัง ("${expectedId}")`);
  }
  const name = String(m.name || '').trim().slice(0, 160);
  if (!name) {
    throw new Error('manifest ต้องระบุชื่อโมดูล (name)');
  }
  const shortName = String(m.shortName || name).trim().slice(0, 60) || name.slice(0, 60);
  const rawVer = String(m.version || '1.0.0').trim().replace(/^v/i, '');
  if (!/^\d+\.\d+(\.\d+)?(-[a-zA-Z0-9._-]+)?$/.test(rawVer)) {
    throw new Error(`รูปแบบเวอร์ชัน "${rawVer}" ไม่ถูกต้อง (ตัวอย่าง: 1.0.0)`);
  }
  const version = /^\d+\.\d+$/.test(rawVer) ? `${rawVer}.0` : rawVer;

  let uiEntry: string | undefined;
  const rawUi = String(m.uiEntry || '').trim();
  if (rawUi) {
    const cleanUi = rawUi.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]+\.(html|htm)$/i.test(cleanUi) || cleanUi.includes('..')) {
      throw new Error('uiEntry ต้องเป็นไฟล์ .html/.htm ที่ปลอดภัยภายในแพ็กเกจเท่านั้น');
    }
    uiEntry = cleanUi;
  }

  let backendEntry: string | undefined;
  const rawBackend = String(m.backendEntry || m.entry || '').trim();
  if (rawBackend) {
    const cleanBe = rawBackend.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]+\.(mjs|js)$/i.test(cleanBe) || cleanBe.includes('..')) {
      throw new Error('backendEntry ต้องเป็นไฟล์ .mjs หรือ .js ที่ปลอดภัยภายในแพ็กเกจเท่านั้น');
    }
    backendEntry = cleanBe;
  }

  let database: EdmsModuleDatabaseSpec | undefined;
  if (m.database && typeof m.database === 'object' && !Array.isArray(m.database)) {
    const dbObj = m.database as Record<string, unknown>;
    const sanitizeRel = (val: unknown): string | undefined => {
      const s = String(val || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
      if (!s || s.includes('..') || /^[A-Za-z]:/.test(s)) return undefined;
      return s;
    };
    const rawTarget = String(dbObj.storeTarget || '').trim().toLowerCase();
    database = {
      engine: 'unified_mysql_and_json',
      schemaFile: sanitizeRel(dbObj.schemaFile),
      migrationsSqlFile: sanitizeRel(dbObj.migrationsSqlFile),
      seedSqlFile: sanitizeRel(dbObj.seedSqlFile),
      dropSqlFile: sanitizeRel(dbObj.dropSqlFile),
      storeDataFile: sanitizeRel(dbObj.storeDataFile),
      storeTarget:
        rawTarget === 'saraban' || rawTarget === 'schedule' || rawTarget === 'surveys' ? rawTarget : subsystem,
      tables: Array.isArray(dbObj.tables) ? dbObj.tables.map((t) => String(t).trim()).filter(Boolean) : undefined,
      attachmentsDir: sanitizeRel(dbObj.attachmentsDir),
    };
  }

  const requiresAuth =
    m.requiresAuth === false || String(m.access || '').toLowerCase() === 'public' ? false : true;

  const subsystemDefault = subsystem ? DETACHABLE_SUBSYSTEM_SPECS[subsystem] : null;
  const entryUrl = sanitizeInternalRoute(m.entryUrl, subsystemDefault ? subsystemDefault.entryUrl : `/modules/${id}`);
  const mobileEntryUrl = sanitizeInternalRoute(m.mobileEntryUrl, subsystemDefault ? subsystemDefault.mobileEntryUrl : `/modules/${id}`);
  const apiPrefix = sanitizeInternalRoute(m.apiPrefix, subsystemDefault ? subsystemDefault.apiPrefix : `/api/modules/ext/${id}`);

  return {
    id,
    name,
    shortName,
    version,
    description: String(m.description || '').trim().slice(0, 500),
    author: String(m.author || 'EDMS Module').trim().slice(0, 120) || 'EDMS Module',
    icon: sanitizeIconClass(m.icon, 'bi-box-seam'),
    category: String(m.category || 'ระบบเพิ่มเติม (.zip)').trim().slice(0, 80) || 'ระบบเพิ่มเติม (.zip)',
    subsystem,
    entryUrl,
    mobileEntryUrl,
    apiPrefix,
    uiEntry,
    backendEntry,
    requiresAuth,
    quickLinks: sanitizeQuickLinks(m.quickLinks, id),
    permissions: sanitizeModulePermissions(m.permissions, id) || subsystemDefault?.permissions,
    database,
  };
}

function buildModuleRuntimeContext(moduleId: string, moduleDir: string) {
  const appRoot = process.cwd();
  const moduleViewsDir = path.join(moduleDir, 'views');
  const coreViewsDir = path.join(appRoot, 'views');

  const renderModuleView = async (
    req: Request,
    res: Response,
    viewName: string,
    locals: Record<string, unknown> = {},
    statusCode = 200
  ): Promise<void> => {
    const cleanView = String(viewName || '')
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/\.ejs$/i, '');
    if (!cleanView || cleanView.includes('..') || cleanView.includes('\0')) {
      throw new Error('Invalid module view name');
    }
    const candidates = [
      path.join(moduleViewsDir, `${cleanView}.ejs`),
      path.join(coreViewsDir, `${cleanView}.ejs`),
    ];
    const viewFile = candidates.find((p) => fs.existsSync(p));
    if (!viewFile) {
      throw new Error(`View "${cleanView}.ejs" not found for module "${moduleId}"`);
    }
    const mergedLocals = {
      ...(req.app?.locals || {}),
      ...(res.locals || {}),
      ...(locals || {}),
      settings: req.app?.locals?.settings,
    };
    const renderedHtml = await ejs.renderFile(viewFile, mergedLocals, {
      views: [moduleViewsDir, coreViewsDir],
    });
    const html = applyModulePreloadToHtml(res, renderedHtml, appRoot, false);
    res.status(statusCode).type('text/html; charset=utf-8').send(html);
  };

  return {
    appRoot,
    moduleId,
    moduleDir,
    renderModuleView,
    getAppVersion: () => store.getLatestVersion(),
    getBangkokNow: thaiUtils.getBangkokNow,
    getEventsSummary: () => {
      const events = (store.getData().events || []).filter((e) => !e.is_deleted);
      const todayYmd = thaiUtils.formatDateTimeSQL(thaiUtils.getBangkokNow()).slice(0, 10);
      return {
        total: events.length,
        active: events.filter((e) => e.status === 'ปกติ').length,
        today: events.filter((e) => e.date === todayYmd).length,
      };
    },
    isModuleInstalled,
    getSavedModulePackageFile,
    store,
    appCache,
    CACHE_TAGS,
    multer,
    db: {
      isMysqlConfigured,
      getMysqlConfigFromEnv,
      openMysqlConnection,
      mysqlUpgradeSchema,
    },
    auth: authUtils,
    session: {
      getActiveLoggedInUsersCount,
    },
    security: {
      getOrCreateUpdateCsrfToken,
      verifyUpdateCsrf,
      resolveConfinedPath,
    },
    uploads: uploadUtils,
    imageProcessor: imageProcessorUtils,
    thai: thaiUtils,
    personnel: {
      ...dutyStatusUtils,
      ...personnelGroupsUtils,
      ...actingRolesUtils,
      createAssigneeTagResolver,
      ...personProfileUtils,
    },
    signatures: electronicSignatureService,
    services: {
      isOutOfRayongLocation,
      computeEventFieldChanges,
      enrichSyncActivityLogs,
      emitSyncStatusChange,
      subscribeSyncRealtime,
      syncEventToGoogleCalendar,
      syncAllEventsToGoogleCalendar,
      restoreDeletedGoogleCalendarEvents,
      deleteEventFromGoogleCalendar,
      getGoogleCalendarSyncStatus,
      testGoogleCalendarApiConnection,
      clearGoogleCalendarCaches,
      runGoogleOAuthAutoRenew,
      buildNotificationsFeed,
      notifyEventViaWebPush,
      buildGoogleCalendarTemplateUrl,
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
      getSystemResourceMetrics,
      clearSystemCaches,
      formatBytesLabel,
    },
    aiHub: {
      isReady: isAiHubReady,
      getPublicState: getAiHubPublicState,
      generateText: aiHubGenerateText,
      generateStructuredJson: aiHubGenerateStructuredJson,
    },
    adminHelpers: adminHelpersUtils,
  };
}

async function loadZipModuleSlot(moduleDir: string, manifest: EdmsModuleManifest): Promise<ActiveZipModuleSlot> {
  let router: Router | null = null;
  let rootRouter: Router | null = null;
  let getCoreSummary: LoadedEdmsModuleRuntime['getCoreSummary'];
  let databaseHooks: ModuleDatabaseHooks | undefined;
  let healthCheck: LoadedEdmsModuleRuntime['healthCheck'];
  let dispose: LoadedEdmsModuleRuntime['dispose'];

  let resolvedUi = manifest.uiEntry;
  if (!resolvedUi) {
    if (fs.existsSync(resolveConfinedPath(moduleDir, 'public/index.html'))) {
      resolvedUi = 'public/index.html';
    } else if (fs.existsSync(resolveConfinedPath(moduleDir, 'index.html'))) {
      resolvedUi = 'index.html';
    }
  } else {
    const uiAbs = resolveConfinedPath(moduleDir, resolvedUi);
    if (!fs.existsSync(uiAbs)) {
      if (manifest.subsystem) {
        resolvedUi = undefined;
      } else {
        throw new Error(`ไม่พบไฟล์ UI ที่ระบุใน manifest (${resolvedUi})`);
      }
    }
  }

  let resolvedBackend = manifest.backendEntry;
  if (!resolvedBackend) {
    if (fs.existsSync(resolveConfinedPath(moduleDir, 'index.mjs'))) {
      resolvedBackend = 'index.mjs';
    }
  } else {
    const beAbs = resolveConfinedPath(moduleDir, resolvedBackend);
    if (!fs.existsSync(beAbs)) {
      if (manifest.subsystem) {
        resolvedBackend = undefined;
      } else {
        throw new Error(`ไม่พบไฟล์ Backend ที่ระบุใน manifest (${resolvedBackend})`);
      }
    }
  }

  if (!resolvedUi && !resolvedBackend && !manifest.subsystem) {
    throw new Error('แพ็กเกจ .zip ต้องมีอย่างน้อยไฟล์ UI (public/index.html หรือ index.html) หรือไฟล์ Backend (index.mjs)');
  }

  let handleWsUpgrade: LoadedEdmsModuleRuntime['handleWsUpgrade'];
  if (resolvedBackend) {
    const entryPath = resolveConfinedPath(moduleDir, resolvedBackend);
    const loadNonce = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const cacheBustUrl = `${pathToFileURL(entryPath).href}?v=${encodeURIComponent(manifest.version)}_${loadNonce}`;
    const mod = await import(cacheBustUrl);
    const factory = mod.createModule || mod.createPlugin || mod.default;
    if (typeof factory !== 'function') {
      throw new Error(`ไฟล์ "${resolvedBackend}" ต้อง export ฟังก์ชัน createModule หรือ default`);
    }
    const runtime = (await factory(buildModuleRuntimeContext(manifest.id, moduleDir), { Router })) as LoadedEdmsModuleRuntime;
    if (!runtime || typeof runtime.router !== 'function') {
      throw new Error(`ไฟล์ "${resolvedBackend}" ไม่ได้คืนค่า Express Router ที่ถูกต้อง`);
    }
    if (typeof runtime.healthCheck === 'function') {
      const hc = await runtime.healthCheck();
      if (!hc || hc.ok !== true) {
        throw new Error(`Module healthCheck ไม่ผ่าน: ${hc?.detail || 'unknown error'}`);
      }
      healthCheck = runtime.healthCheck;
    }
    router = runtime.router;
    rootRouter = typeof runtime.rootRouter === 'function' ? runtime.rootRouter : null;
    getCoreSummary = typeof runtime.getCoreSummary === 'function' ? runtime.getCoreSummary : undefined;
    databaseHooks = runtime.databaseHooks && typeof runtime.databaseHooks === 'object' ? runtime.databaseHooks : undefined;
    handleWsUpgrade = typeof runtime.handleWsUpgrade === 'function' ? runtime.handleWsUpgrade : undefined;
    dispose = runtime.dispose;
  }

  manifest.uiEntry = resolvedUi;
  manifest.backendEntry = resolvedBackend;

  return {
    moduleId: manifest.id,
    moduleDir,
    manifest,
    router,
    rootRouter,
    getCoreSummary,
    databaseHooks,
    handleWsUpgrade,
    healthCheck,
    dispose,
    activeRequests: 0,
    loadedAt: thaiUtils.formatDateTimeSQL(thaiUtils.getBangkokNow()),
    status: 'active',
    lastError: null,
  };
}

export async function handleModuleWebSocketUpgrade(
  req: import('http').IncomingMessage,
  socket: import('stream').Duplex,
  head: Buffer,
  resolveSessionUser: (cookieHeader?: string) => unknown
): Promise<boolean> {
  for (const slot of activeZipSlots.values()) {
    if (slot.status !== 'active' || typeof slot.handleWsUpgrade !== 'function') continue;
    try {
      const handled = await slot.handleWsUpgrade(req, socket, head, resolveSessionUser);
      if (handled) return true;
    } catch {
      // Continue checking remaining slots or reject cleanly in caller
    }
  }
  return false;
}

async function waitForSlotDrain(slot: ActiveZipModuleSlot, timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  while (slot.activeRequests > 0 && Date.now() - started < timeoutMs) {
    await new Promise((r) => setTimeout(r, 25));
  }
}

/**
 * Quote-aware SQL statement splitter supporting single/double/backtick quotes and SQL comments.
 */
export function splitSqlStatements(sqlText: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i];
    const next = i + 1 < sqlText.length ? sqlText[i + 1] : '';

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (!inSingle && !inDouble && !inBacktick) {
      if (ch === '-' && next === '-') {
        const prev = i > 0 ? sqlText[i - 1] : '\n';
        const afterDash = i + 2 < sqlText.length ? sqlText[i + 2] : ' ';
        if ((prev === '\n' || prev === '\r' || prev === ' ' || prev === '\t' || i === 0) && (afterDash === ' ' || afterDash === '\t' || afterDash === '-' || afterDash === '\n')) {
          inLineComment = true;
          i++;
          continue;
        }
      }
      if (ch === '#') {
        inLineComment = true;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
    }

    if (ch === "'" && !inDouble && !inBacktick) {
      if (inSingle && next === "'") {
        current += "''";
        i++;
        continue;
      }
      const prevSlash = i > 0 && sqlText[i - 1] === '\\';
      if (!prevSlash) inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle && !inBacktick) {
      const prevSlash = i > 0 && sqlText[i - 1] === '\\';
      if (!prevSlash) inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (ch === '`' && !inSingle && !inDouble) {
      inBacktick = !inBacktick;
      current += ch;
      continue;
    }

    if (ch === ';' && !inSingle && !inDouble && !inBacktick) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function executeSqlTextInMysql(sqlText: string): Promise<{ executed: number; skipped: number }> {
  if (!isMysqlConfigured()) return { executed: 0, skipped: 0 };
  const statements = splitSqlStatements(sqlText);
  if (statements.length === 0) return { executed: 0, skipped: 0 };

  let conn: Awaited<ReturnType<typeof openMysqlConnection>> | null = null;
  let executed = 0;
  let skipped = 0;
  try {
    conn = await openMysqlConnection();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
    for (const stmt of statements) {
      const upper = stmt.toUpperCase();
      if (upper.startsWith('SET NAMES') || upper.startsWith('SET FOREIGN_KEY_CHECKS')) continue;
      try {
        await conn.query(stmt);
        executed++;
      } catch (err: any) {
        skipped++;
        const msg = String(err?.message || err);
        if (!msg.includes('already exists') && !msg.includes('Duplicate')) {
          console.warn('[EdmsModules] SQL statement note:', msg.slice(0, 180));
        }
      }
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
  } catch (err) {
    console.warn('[EdmsModules] MySQL SQL execution skipped:', err instanceof Error ? err.message : String(err));
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
  return { executed, skipped };
}

function escapeSqlValue(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'object') {
    return escapeSqlValue(JSON.stringify(val));
  }
  const str = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/\u0000/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z')
    .replace(/'/g, "\\'");
  return `'${str}'`;
}

function extractCreateTablesFromUnifiedSql(targetTables: string[]): string {
  if (!fs.existsSync(UNIFIED_MYSQL_SQL_PATH)) return '';
  const raw = fs.readFileSync(UNIFIED_MYSQL_SQL_PATH, 'utf8');
  const targetSet = new Set(targetTables.map((t) => t.toLowerCase()));
  const stmts = splitSqlStatements(raw);
  const picked: string[] = [];
  const found = new Set<string>();

  for (const s of stmts) {
    const m = s.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"]?([a-zA-Z0-9_]+)[`"]?/i);
    if (!m) continue;
    const tbl = m[1].toLowerCase();
    if (targetSet.has(tbl)) {
      picked.push(`${s};`);
      found.add(tbl);
    }
  }

  // Supplement runtime tables not listed explicitly in edms_unified_mysql.sql
  const extraDdl: Record<string, string> = {
    custom_numbering: `CREATE TABLE IF NOT EXISTS \`custom_numbering\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`ruleName\` VARCHAR(255),
  \`department\` VARCHAR(255),
  \`divisionCode\` VARCHAR(50),
  \`docType\` VARCHAR(100),
  \`prefixPattern\` VARCHAR(100),
  \`suffixPattern\` VARCHAR(100),
  \`numberFormat\` VARCHAR(100),
  \`runningScope\` VARCHAR(50),
  \`currentSeq\` INT DEFAULT 0,
  \`startSeq\` INT DEFAULT 1,
  \`year\` VARCHAR(20),
  \`resetFrequency\` VARCHAR(50),
  \`isActive\` TINYINT(1) DEFAULT 1,
  \`description\` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    saraban_settings: `CREATE TABLE IF NOT EXISTS \`saraban_settings\` (
  \`settingKey\` VARCHAR(100) PRIMARY KEY,
  \`settingValue\` LONGTEXT,
  \`updatedBy\` VARCHAR(255),
  \`updatedAt\` VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    surveys: `CREATE TABLE IF NOT EXISTS \`surveys\` (
  \`id\` VARCHAR(100) PRIMARY KEY,
  \`title\` VARCHAR(255) NOT NULL,
  \`description\` TEXT DEFAULT NULL,
  \`category\` VARCHAR(100) DEFAULT 'satisfaction',
  \`category_label\` VARCHAR(100) DEFAULT 'ความพึงพอใจ',
  \`department\` VARCHAR(255) DEFAULT '',
  \`creator_id\` VARCHAR(100) DEFAULT 'admin',
  \`creator_name\` VARCHAR(255) DEFAULT 'ผู้ดูแลระบบ',
  \`status\` VARCHAR(50) DEFAULT 'published',
  \`settings\` LONGTEXT,
  \`questions\` LONGTEXT,
  \`view_count\` INT DEFAULT 0,
  \`response_count\` INT DEFAULT 0,
  \`created_at\` VARCHAR(50),
  \`updated_at\` VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    survey_responses: `CREATE TABLE IF NOT EXISTS \`survey_responses\` (
  \`id\` VARCHAR(100) PRIMARY KEY,
  \`survey_id\` VARCHAR(100) NOT NULL,
  \`survey_title\` VARCHAR(255) DEFAULT NULL,
  \`respondent_name\` VARCHAR(255) DEFAULT NULL,
  \`respondent_department\` VARCHAR(255) DEFAULT NULL,
  \`respondent_position\` VARCHAR(255) DEFAULT NULL,
  \`respondent_phone\` VARCHAR(50) DEFAULT NULL,
  \`respondent_email\` VARCHAR(255) DEFAULT NULL,
  \`respondent_ip\` VARCHAR(100) DEFAULT NULL,
  \`device_info\` VARCHAR(255) DEFAULT NULL,
  \`time_spent_seconds\` INT DEFAULT 0,
  \`total_score\` DECIMAL(10,2) DEFAULT NULL,
  \`answers\` LONGTEXT,
  \`exam_result\` LONGTEXT,
  \`review_status\` VARCHAR(50) DEFAULT 'pending',
  \`reviewer_note\` TEXT DEFAULT NULL,
  \`reviewed_by\` VARCHAR(255) DEFAULT NULL,
  \`reviewed_at\` VARCHAR(50) DEFAULT NULL,
  \`screen_switch_count\` INT DEFAULT 0,
  \`is_disqualified\` TINYINT(1) DEFAULT 0,
  \`disqualification_reason\` VARCHAR(500) DEFAULT NULL,
  \`submitted_at\` VARCHAR(50),
  INDEX idx_survey_id (survey_id),
  INDEX idx_submitted_at (submitted_at),
  INDEX idx_review_status (review_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    survey_question_bank: `CREATE TABLE IF NOT EXISTS \`survey_question_bank\` (
  \`id\` VARCHAR(100) PRIMARY KEY,
  \`title\` TEXT NOT NULL,
  \`description\` TEXT DEFAULT NULL,
  \`category\` VARCHAR(100) DEFAULT 'general',
  \`tags\` LONGTEXT,
  \`type\` VARCHAR(64) NOT NULL DEFAULT 'single_choice',
  \`difficulty\` VARCHAR(32) DEFAULT 'medium',
  \`required\` TINYINT(1) DEFAULT 1,
  \`options\` LONGTEXT,
  \`matrix_rows\` LONGTEXT,
  \`matrix_cols\` LONGTEXT,
  \`rating_max\` INT DEFAULT 5,
  \`max_score\` INT DEFAULT NULL,
  \`min_score\` INT DEFAULT NULL,
  \`correct_answer\` LONGTEXT,
  \`points\` DECIMAL(10,2) DEFAULT NULL,
  \`explanation\` TEXT DEFAULT NULL,
  \`meta\` LONGTEXT,
  \`usage_count\` INT DEFAULT 0,
  \`created_by\` VARCHAR(255) DEFAULT 'ระบบกลาง',
  \`created_at\` VARCHAR(50),
  \`updated_at\` VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    survey_settings: `CREATE TABLE IF NOT EXISTS \`survey_settings\` (
  \`k\` VARCHAR(64) PRIMARY KEY,
  \`v\` TEXT NULL,
  \`updatedAt\` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
    schedule_settings: `CREATE TABLE IF NOT EXISTS \`schedule_settings\` (
  \`setting_key\` VARCHAR(100) NOT NULL,
  \`setting_value\` LONGTEXT NULL,
  \`updated_by\` VARCHAR(150) NULL DEFAULT NULL,
  \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`setting_key\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
  };
  for (const tbl of targetTables) {
    if (!found.has(tbl.toLowerCase()) && extraDdl[tbl]) {
      picked.push(extraDdl[tbl]);
    }
  }

  return [
    '-- ============================================================================',
    '-- EDMS Module MySQL Schema (Idempotent)',
    '-- ============================================================================',
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
    ...picked,
    '',
    'SET FOREIGN_KEY_CHECKS = 1;',
    '',
  ].join('\n');
}

function buildSeedSqlForSubsystem(subsystem: EdmsSubsystemType, snapshotData: Record<string, unknown>): string {
  const lines: string[] = [
    '-- ============================================================================',
    `-- EDMS Module Data Seed SQL (${subsystem})`,
    '-- Safe to re-run (uses INSERT IGNORE)',
    '-- ============================================================================',
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
  ];

  const appendRowsInsert = (tableName: string, rows: unknown[], transform?: (r: Record<string, unknown>) => Record<string, unknown>) => {
    if (!Array.isArray(rows) || rows.length === 0) return;
    lines.push(`-- Table: ${tableName} (${rows.length} rows)`);
    for (const rawRow of rows) {
      if (!rawRow || typeof rawRow !== 'object') continue;
      const row = transform ? transform(rawRow as Record<string, unknown>) : (rawRow as Record<string, unknown>);
      const cols = Object.keys(row).filter((k) => row[k] !== undefined);
      if (cols.length === 0) continue;
      const colList = cols.map((c) => `\`${c}\``).join(', ');
      const valList = cols.map((c) => escapeSqlValue(row[c])).join(', ');
      lines.push(`INSERT IGNORE INTO \`${tableName}\` (${colList}) VALUES (${valList});`);
    }
    lines.push('');
  };

  if (subsystem === 'saraban') {
    const allowedTables = new Set(DETACHABLE_SUBSYSTEM_SPECS.saraban.mysqlTables);
    for (const [key, val] of Object.entries(snapshotData)) {
      if (!allowedTables.has(key) || !Array.isArray(val) || val.length === 0) continue;
      appendRowsInsert(key, val, (row) => {
        if (key === 'workflow_templates' && Array.isArray(row.steps)) {
          return { ...row, steps: JSON.stringify(row.steps) };
        }
        if (key === 'document_versions' && typeof row.attachments === 'object' && row.attachments !== null) {
          return { ...row, attachments: JSON.stringify(row.attachments) };
        }
        return row;
      });
    }
  } else if (subsystem === 'surveys') {
    appendRowsInsert('surveys', (snapshotData.surveys as unknown[]) || [], (s) => {
      const settingsObj = s.settings && typeof s.settings === 'object' ? (s.settings as Record<string, unknown>) : {};
      const statusVal = String(s.status || settingsObj.status || 'published');
      return {
        id: s.id,
        title: s.title ?? '',
        description: s.description ?? null,
        category: s.category ?? 'satisfaction',
        category_label: s.category_label ?? s.categoryLabel ?? 'ความพึงพอใจ',
        department: s.department ?? '',
        creator_id: s.creator_id ?? s.creatorId ?? 'admin',
        creator_name: s.creator_name ?? s.creatorName ?? 'ผู้ดูแลระบบ',
        status: statusVal,
        settings: typeof s.settings === 'object' && s.settings !== null ? JSON.stringify(s.settings) : s.settings,
        questions: typeof s.questions === 'object' && s.questions !== null ? JSON.stringify(s.questions) : s.questions,
        view_count: Number(s.view_count ?? s.viewCount ?? 0) || 0,
        response_count: Number(s.response_count ?? s.responseCount ?? 0) || 0,
        created_at: s.created_at ?? s.createdAt ?? null,
        updated_at: s.updated_at ?? s.updatedAt ?? null,
      };
    });
    appendRowsInsert('survey_responses', (snapshotData.survey_responses as unknown[]) || [], (r) => ({
      id: r.id,
      survey_id: r.survey_id ?? r.surveyId ?? '',
      survey_title: r.survey_title ?? r.surveyTitle ?? null,
      respondent_name: r.respondent_name ?? r.respondentName ?? null,
      respondent_department: r.respondent_department ?? r.respondentDepartment ?? null,
      respondent_position: r.respondent_position ?? r.respondentPosition ?? null,
      respondent_phone: r.respondent_phone ?? r.respondentPhone ?? null,
      respondent_email: r.respondent_email ?? r.respondentEmail ?? null,
      respondent_ip: r.respondent_ip ?? r.respondentIp ?? null,
      device_info: r.device_info ?? r.deviceInfo ?? null,
      time_spent_seconds: Number(r.time_spent_seconds ?? r.timeSpentSeconds ?? 0) || 0,
      total_score: r.total_score ?? r.score ?? null,
      answers: typeof r.answers === 'object' && r.answers !== null ? JSON.stringify(r.answers) : r.answers,
      exam_result: typeof r.exam_result === 'object' && r.exam_result !== null ? JSON.stringify(r.exam_result) : (r.exam_result ?? null),
      review_status: r.review_status ?? r.reviewStatus ?? 'pending',
      reviewer_note: r.reviewer_note ?? r.reviewerNote ?? null,
      reviewed_by: r.reviewed_by ?? r.reviewedBy ?? null,
      reviewed_at: r.reviewed_at ?? r.reviewedAt ?? null,
      screen_switch_count: Number(r.screen_switch_count ?? r.screenSwitchCount ?? 0) || 0,
      is_disqualified: r.is_disqualified || r.isDisqualified ? 1 : 0,
      disqualification_reason: r.disqualification_reason ?? r.disqualificationReason ?? null,
      submitted_at: r.submitted_at ?? r.submittedAt ?? null,
    }));
    appendRowsInsert('survey_question_bank', (snapshotData.survey_question_bank as unknown[]) || [], (q) => ({
      ...q,
      tags: typeof q.tags === 'object' && q.tags !== null ? JSON.stringify(q.tags) : q.tags,
      options: typeof q.options === 'object' && q.options !== null ? JSON.stringify(q.options) : q.options,
      matrix_rows: typeof q.matrix_rows === 'object' && q.matrix_rows !== null ? JSON.stringify(q.matrix_rows) : q.matrix_rows,
      matrix_cols: typeof q.matrix_cols === 'object' && q.matrix_cols !== null ? JSON.stringify(q.matrix_cols) : q.matrix_cols,
      correct_answer: typeof q.correct_answer === 'object' && q.correct_answer !== null ? JSON.stringify(q.correct_answer) : q.correct_answer,
      meta: typeof q.meta === 'object' && q.meta !== null ? JSON.stringify(q.meta) : (q.meta ?? null),
    }));
    const rawSettings = snapshotData.survey_settings;
    const settingsRows = Array.isArray(rawSettings)
      ? rawSettings
      : (rawSettings && typeof rawSettings === 'object'
        ? Object.entries(rawSettings as Record<string, unknown>)
          .filter(([k]) => k !== 'updatedAt')
          .map(([k, v]) => ({
            k,
            v: typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v ?? ''),
            updatedAt: String((rawSettings as Record<string, unknown>).updatedAt || new Date().toISOString()),
          }))
        : []);
    appendRowsInsert('survey_settings', settingsRows, (row) => ({
      k: String(row.k || ''),
      v: typeof row.v === 'boolean' ? (row.v ? 'true' : 'false') : String(row.v ?? ''),
      updatedAt: String(row.updatedAt || new Date().toISOString()),
    }));
  } else {
    appendRowsInsert('event_categories', (snapshotData.event_categories as unknown[]) || []);
    appendRowsInsert('dress_options', (snapshotData.dress_options as unknown[]) || []);
    appendRowsInsert('chairman_options', (snapshotData.chairman_options as unknown[]) || []);
    appendRowsInsert('events', (snapshotData.events as unknown[]) || [], (e) => ({
      id: e.id,
      title: e.title ?? '',
      date: e.date ?? '',
      time_from: e.time_from ?? null,
      time_to: e.time_to ?? null,
      location: e.location ?? '',
      description: e.description ?? '',
      Dress: e.Dress ?? '',
      department: e.department ?? '',
      file_name: e.file_name ?? null,
      file_names: Array.isArray(e.file_names) ? JSON.stringify(e.file_names) : (e.file_names ?? null),
      file_size: e.file_size ?? null,
      file_sizes: Array.isArray(e.file_sizes) ? JSON.stringify(e.file_sizes) : (e.file_sizes ?? null),
      chairman: e.chairman ?? '',
      coordinator_name: e.coordinator_name ?? '',
      coordinator_phone: e.coordinator_phone ?? '',
      attendees: e.attendees ?? '',
      category_id: e.category_id ?? null,
      status: e.status ?? 'ปกติ',
      original_event_id: e.original_event_id ?? null,
      cancel_reason: e.cancel_reason ?? null,
      cancel_file_name: e.cancel_file_name ?? null,
      cancelled_by: e.cancelled_by ?? null,
      cancelled_at: e.cancelled_at ?? null,
      postpone_date: e.postpone_date ?? null,
      postpone_time_from: e.postpone_time_from ?? null,
      postpone_time_to: e.postpone_time_to ?? null,
      postpone_reason: e.postpone_reason ?? null,
      postpone_file_name: e.postpone_file_name ?? null,
      postpone_location: e.postpone_location ?? null,
      postpone_description: e.postpone_description ?? null,
      postpone_chairman: e.postpone_chairman ?? null,
      is_private: e.is_private ? 1 : 0,
      created_by: e.created_by ?? '',
      updated_by: e.updated_by ?? null,
      notified: e.notified ? 1 : 0,
      notified_1hour: e.notified_1hour ? 1 : 0,
      notified_tomorrow: e.notified_tomorrow ? 1 : 0,
      google_calendar_event_id: e.google_calendar_event_id ?? null,
      synced: e.synced ? 1 : 0,
      is_deleted: e.is_deleted ? 1 : 0,
      deleted_at: e.deleted_at ?? null,
    }));
    appendRowsInsert('person_leaves', (snapshotData.person_leaves as unknown[]) || [], (l) => ({
      id: l.id,
      person_id: l.person_id,
      leave_type: l.leave_type ?? '',
      location: l.location ?? null,
      start_datetime: l.start_datetime,
      end_datetime: l.end_datetime,
      details: l.details ?? null,
      created_by: l.created_by ?? null,
      created_at: l.created_at ?? null,
    }));
    appendRowsInsert('ceremonial_teams', (snapshotData.ceremonial_teams as unknown[]) || [], (t) => ({
      id: t.id,
      name: t.name ?? '',
      description: t.description ?? null,
      leader_id: t.leader_id ?? null,
      member_ids: Array.isArray(t.member_ids) ? JSON.stringify(t.member_ids) : (t.member_ids ?? null),
      is_active: t.is_active !== false && t.is_active !== 0 ? 1 : 0,
      sort_order: Number(t.sort_order) || 0,
    }));
    if (snapshotData.thai_holidays && typeof snapshotData.thai_holidays === 'object') {
      const holidayRows = Object.entries(snapshotData.thai_holidays as Record<string, any>).map(([dateKey, val]) => ({
        holiday_date: dateKey,
        holiday_name: typeof val === 'string' ? val : String(val?.name || val?.holiday_name || ''),
        holiday_type: typeof val === 'object' && val?.type ? String(val.type) : 'public',
      })).filter((h) => h.holiday_date && h.holiday_name);
      appendRowsInsert('thai_holidays', holidayRows);
    }
    appendRowsInsert('line_schedules', (snapshotData.line_schedules as unknown[]) || []);
    appendRowsInsert('line_logs', (snapshotData.line_logs as unknown[]) || []);
    appendRowsInsert('line_discovered_targets', (snapshotData.line_discovered_targets as unknown[]) || []);
    if (snapshotData.line_flex_config) {
      lines.push(
        `INSERT INTO \`line_flex_config\` (\`id\`, \`config_json\`) VALUES (1, ${escapeSqlValue(snapshotData.line_flex_config)}) ON DUPLICATE KEY UPDATE \`config_json\` = VALUES(\`config_json\`);`
      );
    }
    if (snapshotData.line_reply_config) {
      lines.push(
        `INSERT INTO \`line_reply_config\` (\`id\`, \`config_json\`) VALUES (1, ${escapeSqlValue(snapshotData.line_reply_config)}) ON DUPLICATE KEY UPDATE \`config_json\` = VALUES(\`config_json\`);`
      );
    }
    appendRowsInsert('compact_custom_tasks', (snapshotData.compact_custom_tasks as unknown[]) || []);
    if (snapshotData.compact_event_additions && typeof snapshotData.compact_event_additions === 'object') {
      const addRows = Object.entries(snapshotData.compact_event_additions as Record<string, any>).map(([eid, item]) => ({
        event_id: Number(eid),
        sub_items_json: JSON.stringify(item?.sub_items || []),
        operator_override: item?.operator_override ?? null,
        note_override: item?.note_override ?? null,
        updated_by: item?.updated_by ?? null,
      })).filter((r) => Number.isFinite(r.event_id));
      appendRowsInsert('compact_event_additions', addRows);
    }
    if (snapshotData.user_notification_states && typeof snapshotData.user_notification_states === 'object') {
      const stateRows = Object.entries(snapshotData.user_notification_states as Record<string, any>).map(([uname, st]) => ({
        username: uname,
        read_ids_json: JSON.stringify(st?.read_ids || []),
        dismissed_ids_json: JSON.stringify(st?.dismissed_ids || []),
        prefs_json: st?.prefs ? JSON.stringify(st.prefs) : null,
      }));
      appendRowsInsert('user_notification_states', stateRows);
    }
    if (snapshotData.schedule_settings && typeof snapshotData.schedule_settings === 'object') {
      const settingRows = Object.entries(snapshotData.schedule_settings as Record<string, unknown>).map(([k, v]) => ({
        setting_key: k,
        setting_value: typeof v === 'string' ? v : JSON.stringify(v),
      })).filter((r) => Boolean(r.setting_key));
      appendRowsInsert('schedule_settings', settingRows);
    }
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;', '');
  return lines.join('\n');
}

function buildDropSqlForTables(tables: string[]): string {
  return [
    '-- Drop module-owned MySQL tables',
    'SET FOREIGN_KEY_CHECKS = 0;',
    ...tables.map((t) => `DROP TABLE IF EXISTS \`${t}\`;`),
    'SET FOREIGN_KEY_CHECKS = 1;',
    '',
  ].join('\n');
}

function collectFilesRecursively(dirAbs: string, prefixRel = ''): Array<{ relPath: string; absPath: string }> {
  const out: Array<{ relPath: string; absPath: string }> = [];
  if (!fs.existsSync(dirAbs)) return out;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const childAbs = path.join(dirAbs, entry.name);
    const childRel = prefixRel ? `${prefixRel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...collectFilesRecursively(childAbs, childRel));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_UPLOAD_ASSET_EXTENSIONS.has(ext)) {
        out.push({ relPath: childRel.replace(/\\/g, '/'), absPath: childAbs });
      }
    }
  }
  return out;
}

async function purgeScheduleMysqlTablesIfOnline(): Promise<void> {
  if (!isMysqlConfigured()) return;
  let conn: Awaited<ReturnType<typeof openMysqlConnection>> | null = null;
  try {
    conn = await openMysqlConnection();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
    for (const tbl of DETACHABLE_SUBSYSTEM_SPECS.schedule.mysqlTables) {
      await conn.query(`DROP TABLE IF EXISTS \`${tbl}\``).catch(() => {});
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
  } catch (err) {
    console.warn('[EdmsModules] Schedule MySQL table drop skipped:', err instanceof Error ? err.message : String(err));
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}

export async function initEdmsModuleManager(): Promise<void> {
  if (initialized) return;
  ensureDirs();
  await ensureMysqlTableIfConfigured();

  const defaults = createBuiltinCatalogDefaults();
  for (const def of defaults) {
    moduleRegistry.set(def.id, def);
  }

  const persisted = await loadPersistedRecords();
  for (const rec of persisted) {
    if (rec.sourceType === 'builtin') {
      const def = moduleRegistry.get(rec.id);
      if (def) {
        moduleRegistry.set(rec.id, {
          ...def,
          installed: Boolean(rec.installed),
          installedAt: rec.installedAt || def.installedAt,
          installedBy: rec.installedBy || def.installedBy,
          updatedAt: rec.updatedAt || def.updatedAt,
          runtimeStatus: rec.installed ? 'active' : 'inactive',
          runtimeError: null,
        });
      }
    } else if (rec.sourceType === 'zip') {
      const sub = rec.subsystem || (rec.id === 'saraban' || rec.id === 'schedule' || rec.id === 'surveys' ? rec.id : null);
      const spec = sub ? DETACHABLE_SUBSYSTEM_SPECS[sub] : null;
      moduleRegistry.set(rec.id, {
        ...rec,
        subsystem: sub,
        entryUrl: spec ? (rec.entryUrl || spec.entryUrl) : (rec.entryUrl || `/modules/${rec.id}`),
        mobileEntryUrl: spec ? (rec.mobileEntryUrl || spec.mobileEntryUrl) : (rec.mobileEntryUrl || `/modules/${rec.id}`),
        apiPrefix: spec ? (rec.apiPrefix || spec.apiPrefix) : (rec.apiPrefix || `/api/modules/ext/${rec.id}`),
        runtimeStatus: rec.installed ? 'active' : 'inactive',
      });
    }
  }

  for (const def of defaults) {
    const cur = moduleRegistry.get(def.id);
    if (cur) {
      await upsertModuleToMysql(cur);
    }
  }

  // Load runtime slots for installed .zip modules
  for (const rec of moduleRegistry.values()) {
    if (rec.sourceType !== 'zip' || !rec.installed) continue;
    const modDir = resolveConfinedPath(MODULES_DIR, rec.id);
    if (!fs.existsSync(modDir)) {
      if (rec.subsystem) {
        rec.runtimeStatus = 'active';
        rec.runtimeError = null;
        continue;
      }
      rec.runtimeStatus = 'error';
      rec.runtimeError = 'ไม่พบโฟลเดอร์ไฟล์ของโมดูลบนดิสก์';
      continue;
    }
    try {
      let parsedManifest: EdmsModuleManifest | null = null;
      for (const mfName of ['module.manifest.json', 'edms.module.json', 'plugin.manifest.json']) {
        const mfPath = path.join(modDir, mfName);
        if (fs.existsSync(mfPath)) {
          try {
            parsedManifest = validateAndParseManifest(JSON.parse(fs.readFileSync(mfPath, 'utf8')), rec.id);
            break;
          } catch {}
        }
      }
      const fallbackManifest: EdmsModuleManifest = parsedManifest || {
        id: rec.id,
        name: rec.name,
        shortName: rec.shortName,
        version: rec.version,
        description: rec.description,
        author: rec.author,
        icon: rec.icon,
        category: rec.category,
        subsystem: rec.subsystem || undefined,
        entryUrl: rec.entryUrl,
        mobileEntryUrl: rec.mobileEntryUrl,
        apiPrefix: rec.apiPrefix,
        uiEntry: rec.uiEntry || undefined,
        backendEntry: rec.backendEntry || undefined,
        requiresAuth: rec.requiresAuth,
        quickLinks: rec.quickLinks,
        permissions: rec.permissions,
      };
      const slot = await loadZipModuleSlot(modDir, fallbackManifest);
      activeZipSlots.set(rec.id, slot);
      rec.name = slot.manifest.name;
      rec.shortName = slot.manifest.shortName;
      rec.version = slot.manifest.version;
      rec.description = slot.manifest.description;
      rec.entryUrl = slot.manifest.entryUrl || rec.entryUrl;
      rec.mobileEntryUrl = slot.manifest.mobileEntryUrl || rec.mobileEntryUrl;
      rec.apiPrefix = slot.manifest.apiPrefix || rec.apiPrefix;
      if (slot.manifest.quickLinks && slot.manifest.quickLinks.length > 0) {
        rec.quickLinks = slot.manifest.quickLinks;
      }
      rec.uiEntry = slot.manifest.uiEntry || null;
      rec.backendEntry = slot.manifest.backendEntry || null;
      if (slot.manifest.permissions && slot.manifest.permissions.length > 0) {
        rec.permissions = slot.manifest.permissions;
      }
      rec.runtimeStatus = 'active';
      rec.runtimeError = null;
    } catch (err) {
      rec.runtimeStatus = 'error';
      rec.runtimeError = err instanceof Error ? err.message : String(err);
      console.error(`[EdmsModules] Failed to load module "${rec.id}":`, rec.runtimeError);
    }
  }

  for (const rec of moduleRegistry.values()) {
    syncRegisteredPermissionsForModule(rec);
  }
  writeRegistryJsonFallback();
  initialized = true;

  // Ensure MySQL schema & column migrations for active modules on startup (non-blocking)
  if (isMysqlConfigured()) {
    for (const [modId, slot] of activeZipSlots.entries()) {
      const rec = moduleRegistry.get(modId);
      if (!rec?.installed || slot.status !== 'active') continue;
      if (typeof slot.databaseHooks?.ensureSchema === 'function') {
        void Promise.resolve(slot.databaseHooks.ensureSchema()).catch((err) => {
          console.warn(`[EdmsModules] Startup schema check skipped for "${modId}":`, err instanceof Error ? err.message : String(err));
        });
      }
    }
  }
}

export function isModuleInstalled(moduleId: string): boolean {
  if (!initialized) {
    return isModuleInstalledSync(moduleId);
  }
  const rec = moduleRegistry.get(moduleId);
  if (!rec) return false;
  return Boolean(rec.installed);
}

export function getModuleRecord(moduleId: string): EdmsModuleRecord | null {
  const rec = moduleRegistry.get(moduleId);
  return rec ? { ...rec } : null;
}

export function listAllModules(): EdmsModuleRecord[] {
  const orderMap: Record<string, number> = { saraban: 0, schedule: 1, surveys: 2 };
  const list = Array.from(moduleRegistry.values()).map((rec) => ({ ...rec }));
  return list.sort((a, b) => {
    const oa = orderMap[a.id] ?? (a.sourceType === 'builtin' ? 10 : 50);
    const ob = orderMap[b.id] ?? (b.sourceType === 'builtin' ? 10 : 50);
    if (oa !== ob) return oa - ob;
    return a.name.localeCompare(b.name, 'th');
  });
}

export function listInstalledModules(): EdmsModuleRecord[] {
  return listAllModules().filter((m) => m.installed);
}

export async function installBuiltinModule(moduleId: string, actor = 'admin'): Promise<EdmsModuleRecord> {
  if (!BUILTIN_MODULE_IDS.has(moduleId)) {
    throw new Error('ระบุรหัสโมดูลมาตรฐานไม่ถูกต้อง (โมดูลสารบรรณและปฏิทินต้องติดตั้งจากแพ็กเกจ .zip)');
  }
  const existing = moduleRegistry.get(moduleId);
  const base = existing || createBuiltinCatalogDefaults().find((d) => d.id === moduleId)!;
  const nowSql = formatDateTimeSQL(getBangkokNow());
  const updated: EdmsModuleRecord = {
    ...base,
    installed: true,
    installedAt: nowSql,
    installedBy: actor,
    updatedAt: nowSql,
    runtimeStatus: 'active',
    runtimeError: null,
  };
  moduleRegistry.set(moduleId, updated);
  await upsertModuleToMysql(updated);
  writeRegistryJsonFallback();
  return { ...updated };
}

export async function uninstallBuiltinModule(moduleId: string, actor = 'admin'): Promise<EdmsModuleRecord> {
  if (!BUILTIN_MODULE_IDS.has(moduleId)) {
    throw new Error('ระบุรหัสโมดูลมาตรฐานไม่ถูกต้อง');
  }
  const existing = moduleRegistry.get(moduleId);
  const base = existing || createBuiltinCatalogDefaults().find((d) => d.id === moduleId)!;
  const nowSql = formatDateTimeSQL(getBangkokNow());
  const updated: EdmsModuleRecord = {
    ...base,
    installed: false,
    updatedAt: nowSql,
    installedBy: actor,
    runtimeStatus: 'inactive',
    runtimeError: null,
  };
  moduleRegistry.set(moduleId, updated);
  await upsertModuleToMysql(updated);
  writeRegistryJsonFallback();
  return { ...updated };
}

export async function installModuleFromZipBuffer(
  zipBuffer: Buffer,
  originalFilename = 'module.zip',
  actor = 'admin'
): Promise<{
  record: EdmsModuleRecord;
  replacedExisting: boolean;
  fileCount: number;
  databaseRestored: boolean;
  databaseStats: Record<string, number>;
}> {
  ensureDirs();
  if (!Buffer.isBuffer(zipBuffer) || zipBuffer.length === 0) {
    throw new Error('ไม่พบข้อมูลไฟล์ .zip ที่อัปโหลด');
  }
  if (zipBuffer.length > MAX_ZIP_COMPRESSED_BYTES) {
    throw new Error('ไฟล์ .zip มีขนาดใหญ่เกิน 50 MB');
  }

  const packageSha256 = computeBufferSha256(zipBuffer);
  let zip: AdmZip;
  try {
    zip = new AdmZip(zipBuffer);
  } catch {
    throw new Error(`ไฟล์ "${originalFilename}" ไม่ใช่ไฟล์ .zip ที่ถูกต้อง`);
  }

  const rawEntries = zip.getEntries();
  if (!rawEntries || rawEntries.length === 0) {
    throw new Error('ไฟล์ .zip ว่างเปล่า ไม่มีไฟล์ภายใน');
  }
  if (rawEntries.length > MAX_ZIP_ENTRIES) {
    throw new Error(`ไฟล์ .zip มีจำนวนรายการเกินกำหนด (${MAX_ZIP_ENTRIES} รายการ)`);
  }

  const fileEntries: Array<{ entry: AdmZip.IZipEntry; normName: string }> = [];
  let totalUncompressed = 0;

  for (const entry of rawEntries) {
    const rawName = String(entry.entryName || '');
    if (rawName.includes('\0')) {
      throw new Error('ปฏิเสธไฟล์ .zip: พบอักขระต้องห้ามในชื่อไฟล์');
    }
    const unixMode = (Number(entry.header?.attr || 0) >>> 16) & 0o170000;
    if (unixMode === 0o120000) {
      throw new Error(`ปฏิเสธไฟล์ .zip: ไม่อนุญาตให้มี symlink (${rawName})`);
    }
    const clean = rawName.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || clean === './') continue;
    if (clean.startsWith('__MACOSX/') || path.posix.basename(clean) === '.DS_Store') continue;
    const cleanSegs = clean.split('/');
    if (/^[A-Za-z]:/.test(clean) || cleanSegs.includes('..')) {
      throw new Error(`ปฏิเสธไฟล์ .zip: ตรวจพบ Path Traversal (${rawName})`);
    }
    if (entry.isDirectory) continue;

    if (entry.header?.flags && (entry.header.flags & 1) !== 0) {
      throw new Error(`ปฏิเสธไฟล์ .zip: ไม่รองรับไฟล์ .zip ที่เข้ารหัสด้วยรหัสผ่าน (${rawName})`);
    }

    const declaredSize = Number(entry.header?.size || 0);
    totalUncompressed += Math.max(0, declaredSize);
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      throw new Error('ขนาดไฟล์หลังแตกเกินขีดจำกัด 120 MB');
    }

    const ext = path.posix.extname(clean).toLowerCase();
    const baseLower = path.posix.basename(clean).toLowerCase();
    if (BANNED_ZIP_EXTENSIONS.has(ext) || baseLower === '.env' || baseLower.startsWith('.env.')) {
      throw new Error(`ปฏิเสธไฟล์ .zip: ไม่อนุญาตไฟล์ประเภท "${ext || baseLower}" (${rawName})`);
    }

    fileEntries.push({ entry, normName: clean });
  }

  if (fileEntries.length === 0) {
    throw new Error('ไม่พบไฟล์ที่ใช้งานได้ภายใน .zip');
  }

  const manifestCandidates = ['module.manifest.json', 'edms.module.json', 'plugin.manifest.json'];
  let stripPrefix = '';
  const hasRootManifest = fileEntries.some((f) => manifestCandidates.includes(f.normName));
  if (!hasRootManifest) {
    const firstSegs = new Set(fileEntries.map((f) => f.normName.split('/')[0]).filter(Boolean));
    if (firstSegs.size === 1) {
      const onlyTop = Array.from(firstSegs)[0];
      const hasWrappedManifest = fileEntries.some((f) =>
        manifestCandidates.some((mc) => f.normName === `${onlyTop}/${mc}`)
      );
      if (hasWrappedManifest) {
        stripPrefix = `${onlyTop}/`;
      }
    }
  }

  const normalizedFiles = fileEntries
    .map((item) => ({
      entry: item.entry,
      relPath: stripPrefix && item.normName.startsWith(stripPrefix)
        ? item.normName.slice(stripPrefix.length)
        : item.normName,
    }))
    .filter((f) => Boolean(f.relPath) && !f.relPath.startsWith('..') && !f.relPath.includes('/../'));

  const manifestItem = normalizedFiles.find((f) => manifestCandidates.includes(f.relPath));
  if (!manifestItem) {
    throw new Error('ไม่พบไฟล์ module.manifest.json (หรือ plugin.manifest.json) ภายในแพ็กเกจ .zip');
  }

  let rawManifestJson: unknown;
  try {
    rawManifestJson = JSON.parse(manifestItem.entry.getData().toString('utf8'));
  } catch {
    throw new Error('ไฟล์ module.manifest.json มีรูปแบบ JSON ไม่ถูกต้อง');
  }

  const manifest = validateAndParseManifest(rawManifestJson);

  const stagingDir = resolveConfinedPath(MODULES_DIR, `.staging_${manifest.id}_${Date.now()}`);
  const targetDir = resolveConfinedPath(MODULES_DIR, manifest.id);

  try {
    fs.mkdirSync(stagingDir, { recursive: true });
    let actualTotalBytes = 0;

    for (const item of normalizedFiles) {
      const dataBuf = item.entry.getData();
      actualTotalBytes += dataBuf.length;
      if (actualTotalBytes > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('ขนาดไฟล์จริงหลังแตกเกินขีดจำกัด 120 MB');
      }
      const dstAbs = resolveConfinedPath(stagingDir, item.relPath);
      fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
      fs.writeFileSync(dstAbs, dataBuf);
    }

    const stagedSlot = await loadZipModuleSlot(stagingDir, manifest);

    const prevSlot = activeZipSlots.get(manifest.id);
    if (prevSlot) {
      await waitForSlotDrain(prevSlot);
      try {
        await prevSlot.dispose?.();
      } catch {}
      activeZipSlots.delete(manifest.id);
    }

    try {
      await stagedSlot.dispose?.();
    } catch {}

    const replacedExisting = fs.existsSync(targetDir) || moduleRegistry.has(manifest.id);
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    fs.renameSync(stagingDir, targetDir);

    const liveSlot = await loadZipModuleSlot(targetDir, manifest);
    activeZipSlots.set(manifest.id, liveSlot);

    // Restore uploads/* assets bundled in the package (e.g. uploads/events/*.pdf for Schedule)
    const stagedUploadsDir = path.join(targetDir, 'uploads');
    if (fs.existsSync(stagedUploadsDir) && fs.statSync(stagedUploadsDir).isDirectory()) {
      const uploadAssets = collectFilesRecursively(stagedUploadsDir);
      for (const asset of uploadAssets) {
        const destAbs = resolveConfinedPath(UPLOADS_DIR, asset.relPath);
        fs.mkdirSync(path.dirname(destAbs), { recursive: true });
        fs.copyFileSync(asset.absPath, destAbs);
      }
    }

    // Restore module database (JSON store + MySQL schema/migrations/seed) if packaged
    let databaseRestored = false;
    let databaseStats: Record<string, number> = {};
    const dbSpec = manifest.database;
    const storeTarget = dbSpec?.storeTarget || manifest.subsystem;
    const dataFileRel = dbSpec?.storeDataFile || (fs.existsSync(path.join(targetDir, 'database/data.json')) ? 'database/data.json' : undefined);
    const schemaFileRel = dbSpec?.schemaFile || (fs.existsSync(path.join(targetDir, 'database/schema.sql')) ? 'database/schema.sql' : undefined);
    const migrationsFileRel = dbSpec?.migrationsSqlFile || (fs.existsSync(path.join(targetDir, 'database/migrations.sql')) ? 'database/migrations.sql' : undefined);
    const seedSqlRel = dbSpec?.seedSqlFile || (fs.existsSync(path.join(targetDir, 'database/seed.sql')) ? 'database/seed.sql' : undefined);

    if (manifest.subsystem) {
      setModuleInstalledState(manifest.subsystem, true);
    }

    if (schemaFileRel) {
      const schemaAbs = resolveConfinedPath(targetDir, schemaFileRel);
      if (fs.existsSync(schemaAbs)) {
        await executeSqlTextInMysql(fs.readFileSync(schemaAbs, 'utf8'));
      }
    }
    if (migrationsFileRel) {
      const migrationsAbs = resolveConfinedPath(targetDir, migrationsFileRel);
      if (fs.existsSync(migrationsAbs)) {
        await executeSqlTextInMysql(fs.readFileSync(migrationsAbs, 'utf8'));
      }
    }
    if (typeof liveSlot.databaseHooks?.ensureSchema === 'function') {
      await liveSlot.databaseHooks.ensureSchema();
    } else if (storeTarget === 'schedule' || manifest.subsystem === 'schedule') {
      if (isMysqlConfigured()) {
        await mysqlUpgradeSchema(undefined, { includeScheduleTables: true }).catch(() => undefined);
      }
    }
    if (seedSqlRel) {
      const seedAbs = resolveConfinedPath(targetDir, seedSqlRel);
      if (fs.existsSync(seedAbs)) {
        await executeSqlTextInMysql(fs.readFileSync(seedAbs, 'utf8'));
      }
    }

    if (dataFileRel) {
      const dataAbs = resolveConfinedPath(targetDir, dataFileRel);
      if (fs.existsSync(dataAbs)) {
        const parsedDb = JSON.parse(fs.readFileSync(dataAbs, 'utf8'));
        const payload = (parsedDb && typeof parsedDb === 'object' && parsedDb.data && typeof parsedDb.data === 'object')
          ? parsedDb.data
          : parsedDb;

        if (typeof liveSlot.databaseHooks?.restoreDatabase === 'function') {
          databaseStats = await liveSlot.databaseHooks.restoreDatabase(payload as Record<string, unknown>, { setupMysql: true });
          databaseRestored = true;
        } else if (storeTarget === 'schedule') {
          databaseStats = store.restoreScheduleModuleData(payload as Record<string, unknown>);
          if (isMysqlConfigured()) {
            await mysqlUpgradeSchema(undefined, { includeScheduleTables: true }).catch(() => undefined);
          }
          databaseRestored = true;
        }
      }
    } else if (storeTarget === 'schedule' && isMysqlConfigured()) {
      await mysqlUpgradeSchema(undefined, { includeScheduleTables: true }).catch(() => undefined);
    }

    const nowSql = formatDateTimeSQL(getBangkokNow());
    const prevRecord = moduleRegistry.get(manifest.id);
    const subsystemSpec = manifest.subsystem ? DETACHABLE_SUBSYSTEM_SPECS[manifest.subsystem] : null;
    const record: EdmsModuleRecord = {
      id: manifest.id,
      name: manifest.name,
      shortName: manifest.shortName,
      version: manifest.version,
      description: manifest.description,
      author: manifest.author,
      icon: manifest.icon,
      category: manifest.category,
      sourceType: 'zip',
      subsystem: manifest.subsystem || null,
      installed: true,
      removable: true,
      entryUrl: manifest.entryUrl || (subsystemSpec ? subsystemSpec.entryUrl : `/modules/${manifest.id}`),
      mobileEntryUrl: manifest.mobileEntryUrl || (subsystemSpec ? subsystemSpec.mobileEntryUrl : `/modules/${manifest.id}`),
      apiPrefix: manifest.apiPrefix || (subsystemSpec ? subsystemSpec.apiPrefix : `/api/modules/ext/${manifest.id}`),
      uiEntry: liveSlot.manifest.uiEntry || null,
      backendEntry: liveSlot.manifest.backendEntry || null,
      requiresAuth: manifest.requiresAuth,
      quickLinks: manifest.quickLinks,
      permissions: manifest.permissions || subsystemSpec?.permissions,
      packageSha256,
      installedAt: prevRecord?.installedAt || nowSql,
      installedBy: actor,
      updatedAt: nowSql,
      runtimeStatus: 'active',
      runtimeError: null,
      hasDatabasePackage: Boolean(databaseRestored || schemaFileRel || migrationsFileRel || seedSqlRel || dataFileRel),
      databaseSummary: Object.keys(databaseStats).length > 0 ? databaseStats : null,
    };

    moduleRegistry.set(manifest.id, record);
    syncRegisteredPermissionsForModule(record);
    await upsertModuleToMysql(record);
    writeRegistryJsonFallback();

    return {
      record: { ...record },
      replacedExisting,
      fileCount: normalizedFiles.length,
      databaseRestored,
      databaseStats,
    };
  } catch (err) {
    try {
      if (fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true });
    } catch {}
    throw err;
  }
}

export async function uninstallModule(
  moduleId: string,
  actor = 'admin',
  opts?: { removeDatabase?: boolean }
): Promise<{ record: EdmsModuleRecord; deletedFiles: boolean; removedDatabase: boolean }> {
  const cleanId = String(moduleId || '').trim().toLowerCase();
  if (!cleanId) {
    throw new Error('กรุณาระบุรหัสโมดูล');
  }
  if (BUILTIN_MODULE_IDS.has(cleanId)) {
    const rec = await uninstallBuiltinModule(cleanId, actor);
    return { record: rec, deletedFiles: false, removedDatabase: false };
  }

  const existing = moduleRegistry.get(cleanId);
  if (!existing) {
    throw new Error(`ไม่พบโมดูล "${cleanId}" ที่ติดตั้งอยู่`);
  }

  const slot = activeZipSlots.get(cleanId);
  if (slot) {
    await waitForSlotDrain(slot);
    try {
      await slot.dispose?.();
    } catch {}
    activeZipSlots.delete(cleanId);
  }

  const modDir = resolveConfinedPath(MODULES_DIR, cleanId);
  let dropSqlText: string | null = null;
  try {
    const manifestPath = path.join(modDir, 'module.manifest.json');
    let dropRel = 'database/drop.sql';
    if (fs.existsSync(manifestPath)) {
      const mf = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (mf?.database?.dropSqlFile) dropRel = String(mf.database.dropSqlFile);
    }
    const dropAbs = resolveConfinedPath(modDir, dropRel);
    if (fs.existsSync(dropAbs)) {
      dropSqlText = fs.readFileSync(dropAbs, 'utf8');
    }
  } catch {}

  let deletedFiles = false;
  if (fs.existsSync(modDir)) {
    fs.rmSync(modDir, { recursive: true, force: true });
    deletedFiles = true;
  }

  let removedDatabase = false;
  const shouldRemoveDb = opts?.removeDatabase !== false;
  if (shouldRemoveDb) {
    if (typeof slot?.databaseHooks?.purgeDatabase === 'function') {
      await slot.databaseHooks.purgeDatabase();
      removedDatabase = true;
    } else if (dropSqlText) {
      await executeSqlTextInMysql(dropSqlText);
      removedDatabase = true;
    } else if (cleanId === 'schedule' || existing.subsystem === 'schedule') {
      store.purgeScheduleModuleData();
      await purgeScheduleMysqlTablesIfOnline();
      removedDatabase = true;
    }
    if (cleanId === 'saraban' || existing.subsystem === 'saraban') {
      if (!slot?.databaseHooks?.purgeDatabase) {
        const srbDbStorePath = path.join(UPLOADS_DIR, 'db_store.json');
        if (fs.existsSync(srbDbStorePath)) {
          try {
            const parsedStore = JSON.parse(fs.readFileSync(srbDbStorePath, 'utf8'));
            if (parsedStore && typeof parsedStore === 'object') {
              const srbKeys = [
                ...DETACHABLE_SUBSYSTEM_SPECS.saraban.mysqlTables,
                'recycle_bin',
                'user_favorites',
              ];
              for (const k of srbKeys) {
                delete parsedStore[k];
              }
              const tmpStorePath = `${srbDbStorePath}.tmp.${process.pid}`;
              fs.writeFileSync(tmpStorePath, JSON.stringify(parsedStore), 'utf8');
              fs.renameSync(tmpStorePath, srbDbStorePath);
              removedDatabase = true;
            }
          } catch {}
        }
        if (isMysqlConfigured()) {
          await executeSqlTextInMysql(buildDropSqlForTables(DETACHABLE_SUBSYSTEM_SPECS.saraban.mysqlTables));
          removedDatabase = true;
        }
      }
      const srbUploadsDir = path.join(UPLOADS_DIR, 'attachments', 'saraban');
      if (fs.existsSync(srbUploadsDir)) {
        fs.rmSync(srbUploadsDir, { recursive: true, force: true });
      }
    } else if (cleanId === 'schedule' || existing.subsystem === 'schedule') {
      const schedEventsUploadsDir = path.join(UPLOADS_DIR, 'events');
      if (fs.existsSync(schedEventsUploadsDir)) {
        fs.rmSync(schedEventsUploadsDir, { recursive: true, force: true });
      }
    }
  }

  unregisterModulePermissions(cleanId);
  moduleRegistry.delete(cleanId);
  clearModuleInstalledState(cleanId);
  await deleteModuleFromMysql(cleanId);
  writeRegistryJsonFallback();

  return {
    record: { ...existing, installed: false, runtimeStatus: 'inactive' },
    deletedFiles,
    removedDatabase,
  };
}

function buildSubsystemWrapperBackendCode(subsystem: EdmsSubsystemType): string {
  const spec = DETACHABLE_SUBSYSTEM_SPECS[subsystem];
  return `export function createModule(ctx, { Router }) {
  const router = Router();
  router.get('/health', (_req, res) => {
    const summary = typeof ctx.getEventsSummary === 'function' ? ctx.getEventsSummary() : null;
    res.json({
      ok: true,
      moduleId: '${spec.id}',
      subsystem: '${subsystem}',
      version: '${spec.version}',
      entryUrl: '${spec.entryUrl}',
      eventsSummary: summary,
    });
  });
  return {
    router,
    healthCheck: () => ({ ok: true, detail: '${spec.name} active (${spec.entryUrl})' }),
  };
}
`;
}

function buildSubsystemWrapperHtml(
  subsystem: EdmsSubsystemType,
  stats: Record<string, number>,
  attachmentsCount: number
): string {
  const spec = DETACHABLE_SUBSYSTEM_SPECS[subsystem];
  const statRows = Object.entries(stats)
    .filter(([, count]) => count > 0)
    .map(([k, v]) => `<li><code>${k}</code>: <strong>${v}</strong></li>`)
    .join('\n');
  return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${spec.name}</title>
<style>
  body { font-family: 'Anuphan', system-ui, sans-serif; margin: 24px; color: #0f172a; background: #fafafa; }
  .card { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; }
  h1 { margin: 0 0 8px; font-size: 1.25rem; }
  p { margin: 0 0 16px; color: #475569; font-size: 0.92rem; }
  a.btn { display: inline-block; padding: 10px 18px; border-radius: 8px; background: #0f172a; color: #fff; text-decoration: none; font-weight: 600; font-size: 0.9rem; }
  ul { margin: 12px 0 0; padding-left: 20px; font-size: 0.86rem; color: #334155; }
</style>
</head>
<body>
  <div class="card">
    <h1>${spec.name} (v${spec.version})</h1>
    <p>${spec.description}</p>
    <a class="btn" href="${spec.entryUrl}" target="_top">เข้าสู่ระบบ${spec.shortName}</a>
    <ul>
      <li>ไฟล์แนบที่บรรจุในแพ็กเกจ: <strong>${attachmentsCount}</strong> ไฟล์</li>
      ${statRows || '<li>ข้อมูลพร้อมใช้งานภายใต้ EDMS Core</li>'}
    </ul>
  </div>
</body>
</html>
`;
}

function collectModuleCodeFilesRecursively(dirAbs: string, prefixRel = ''): Array<{ relPath: string; absPath: string }> {
  const out: Array<{ relPath: string; absPath: string }> = [];
  if (!fs.existsSync(dirAbs)) return out;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const childAbs = path.join(dirAbs, entry.name);
    const childRel = prefixRel ? `${prefixRel}/${entry.name}` : entry.name;
    const normRel = childRel.replace(/\\/g, '/');
    if (normRel === 'database' || normRel.startsWith('database/') || normRel === 'uploads' || normRel.startsWith('uploads/')) {
      continue;
    }
    if (entry.isDirectory()) {
      out.push(...collectModuleCodeFilesRecursively(childAbs, normRel));
    } else if (entry.isFile()) {
      out.push({ relPath: normRel, absPath: childAbs });
    }
  }
  return out;
}

export async function buildAndDetachModulePackage(
  moduleId: EdmsSubsystemType,
  opts?: { detach?: boolean; savePackageFile?: boolean; actor?: string }
): Promise<{
  zipBuffer: Buffer;
  filename: string;
  packagePath: string | null;
  sha256: string;
  stats: Record<string, number>;
  attachmentsCount: number;
  detached: boolean;
}> {
  ensureDirs();
  const spec = DETACHABLE_SUBSYSTEM_SPECS[moduleId];
  if (!spec) {
    throw new Error(`ไม่รองรับการแพ็กเกจ .zip สำหรับโมดูล "${moduleId}"`);
  }

  const modDir = resolveConfinedPath(MODULES_DIR, moduleId);
  let activeSlot = activeZipSlots.get(moduleId) || null;
  if (!activeSlot && fs.existsSync(path.join(modDir, 'module.manifest.json'))) {
    try {
      const diskManifest = validateAndParseManifest(
        JSON.parse(fs.readFileSync(path.join(modDir, 'module.manifest.json'), 'utf8')),
        moduleId
      );
      activeSlot = await loadZipModuleSlot(modDir, diskManifest);
    } catch {}
  }

  let snapshotData: Record<string, unknown> = {};
  let stats: Record<string, number> = {};
  const attachmentFiles: Array<{ relPath: string; absPath: string }> = [];

  if (typeof activeSlot?.databaseHooks?.exportSnapshot === 'function') {
    const snap = await activeSlot.databaseHooks.exportSnapshot();
    snapshotData = snap.data || {};
    stats = snap.stats || {};
  } else if (moduleId === 'schedule') {
    const snap = store.exportScheduleModuleSnapshot();
    snapshotData = snap.data;
    stats = snap.stats;
  }

  if (moduleId === 'saraban') {
    const srbUploadsDir = path.join(UPLOADS_DIR, 'attachments', 'saraban');
    if (fs.existsSync(srbUploadsDir)) {
      for (const item of collectFilesRecursively(srbUploadsDir, 'uploads/attachments/saraban')) {
        attachmentFiles.push(item);
      }
    }
  } else if (moduleId === 'schedule') {
    const eventsUploadsDir = path.join(UPLOADS_DIR, 'events');
    if (fs.existsSync(eventsUploadsDir)) {
      for (const item of collectFilesRecursively(eventsUploadsDir, 'uploads/events')) {
        attachmentFiles.push(item);
      }
    }
  }

  // Fallback to existing module/database/uploads when packaging offline without live uploads/DB rows
  const liveTotalRecords = Object.values(stats).reduce((sum, n) => sum + (Number(n) || 0), 0);
  const existingDataPath = path.join(modDir, 'database', 'data.json');
  if (fs.existsSync(existingDataPath)) {
    try {
      const existingParsed = JSON.parse(fs.readFileSync(existingDataPath, 'utf8'));
      const existingStats = (existingParsed?.stats || {}) as Record<string, number>;
      const existingTotal = Object.values(existingStats).reduce((sum, n) => sum + (Number(n) || 0), 0);
      if (liveTotalRecords === 0 && existingTotal > 0 && existingParsed?.data && typeof existingParsed.data === 'object') {
        snapshotData = existingParsed.data as Record<string, unknown>;
        stats = existingStats;
      } else if (moduleId === 'surveys' && existingParsed?.data && typeof existingParsed.data === 'object') {
        // Default survey_settings rows must not mask empty primary survey tables during offline packaging
        const existingData = existingParsed.data as Record<string, unknown>;
        const livePrimaryCount =
          (Array.isArray(snapshotData.surveys) ? snapshotData.surveys.length : 0) +
          (Array.isArray(snapshotData.survey_responses) ? snapshotData.survey_responses.length : 0) +
          (Array.isArray(snapshotData.survey_question_bank) ? snapshotData.survey_question_bank.length : 0);
        const existingPrimaryCount =
          (Array.isArray(existingData.surveys) ? existingData.surveys.length : 0) +
          (Array.isArray(existingData.survey_responses) ? existingData.survey_responses.length : 0) +
          (Array.isArray(existingData.survey_question_bank) ? existingData.survey_question_bank.length : 0);
        if (livePrimaryCount === 0 && existingPrimaryCount > 0) {
          snapshotData = {
            ...existingData,
            ...(snapshotData.survey_settings !== undefined ? { survey_settings: snapshotData.survey_settings } : {}),
          };
          stats = {
            ...existingStats,
            ...(stats.survey_settings !== undefined ? { survey_settings: stats.survey_settings } : {}),
          };
        }
      }
    } catch {}
  }

  if (attachmentFiles.length === 0) {
    const existingModUploads = path.join(modDir, 'uploads');
    if (fs.existsSync(existingModUploads)) {
      for (const item of collectFilesRecursively(existingModUploads, 'uploads')) {
        attachmentFiles.push(item);
      }
    }
  }

  const diskSchemaPath = path.join(modDir, 'database', 'schema.sql');
  let schemaSql = extractCreateTablesFromUnifiedSql(spec.mysqlTables);
  if (moduleId === 'surveys' && fs.existsSync(diskSchemaPath)) {
    const diskSchema = fs.readFileSync(diskSchemaPath, 'utf8');
    const hasAllTables = spec.mysqlTables.every((tbl) => new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?\`?${tbl}\`?\\b`, 'i').test(diskSchema));
    if (hasAllTables) {
      schemaSql = diskSchema;
    }
  }
  const seedSql = buildSeedSqlForSubsystem(moduleId, snapshotData);
  const dropSql = buildDropSqlForTables(spec.mysqlTables);

  // Merge manifest from module directory if available (e.g., Schedule module-owned permissions)
  let diskManifestObj: Partial<EdmsModuleManifest> = {};
  const diskManifestPath = path.join(modDir, 'module.manifest.json');
  if (fs.existsSync(diskManifestPath)) {
    try {
      diskManifestObj = JSON.parse(fs.readFileSync(diskManifestPath, 'utf8')) as Partial<EdmsModuleManifest>;
    } catch {}
  }

  const resolvedPermissions =
    sanitizeModulePermissions(diskManifestObj.permissions, moduleId) ||
    spec.permissions;

  const migrationsAbs = path.join(modDir, 'database', 'migrations.sql');
  const hasMigrationsSql = fs.existsSync(migrationsAbs);

  const manifest: EdmsModuleManifest = {
    id: spec.id,
    name: String(diskManifestObj.name || spec.name),
    shortName: String(diskManifestObj.shortName || spec.shortName),
    version: String(diskManifestObj.version || spec.version),
    description: String(diskManifestObj.description || spec.description),
    author: String(diskManifestObj.author || spec.author),
    icon: String(diskManifestObj.icon || spec.icon),
    category: String(diskManifestObj.category || spec.category),
    subsystem: moduleId,
    entryUrl: spec.entryUrl,
    mobileEntryUrl: spec.mobileEntryUrl,
    apiPrefix: spec.apiPrefix,
    uiEntry: 'public/index.html',
    backendEntry: 'index.mjs',
    requiresAuth: typeof diskManifestObj.requiresAuth === 'boolean' ? diskManifestObj.requiresAuth : spec.requiresAuth,
    quickLinks: Array.isArray(diskManifestObj.quickLinks) && diskManifestObj.quickLinks.length > 0
      ? diskManifestObj.quickLinks
      : spec.quickLinks,
    ...(resolvedPermissions && resolvedPermissions.length > 0 ? { permissions: resolvedPermissions } : {}),
    database: {
      engine: 'unified_mysql_and_json',
      schemaFile: 'database/schema.sql',
      ...(hasMigrationsSql ? { migrationsSqlFile: 'database/migrations.sql' } : {}),
      seedSqlFile: 'database/seed.sql',
      dropSqlFile: 'database/drop.sql',
      storeDataFile: 'database/data.json',
      storeTarget: moduleId,
      tables: spec.mysqlTables,
      ...(moduleId === 'schedule' ? { attachmentsDir: 'uploads/events' } : {}),
      ...(moduleId === 'saraban' ? { attachmentsDir: 'uploads/attachments/saraban' } : {}),
    },
  };

  const dataPayload = {
    format: 'edms-module-database-v1',
    moduleId,
    subsystem: moduleId,
    version: manifest.version,
    exportedAt: new Date().toISOString(),
    stats,
    attachmentsCount: attachmentFiles.length,
    data: snapshotData,
  };

  const attDirLabel = moduleId === 'saraban' ? 'uploads/attachments/saraban/' : 'uploads/events/';
  const readmeContent = [
    `# ${manifest.name} (${manifest.id} v${manifest.version})`,
    '',
    manifest.description,
    '',
    '## โครงสร้างแพ็กเกจ (.zip) แบบ Self-Contained',
    '- `module.manifest.json` — ข้อมูลโมดูล เส้นทาง สิทธิ์การใช้งาน (RBAC) และสเปกฐานข้อมูล',
    '- `index.mjs` / `routes/` / `db.mjs` / `helpers.mjs` — ซอร์สโค้ด Route และ Backend ของโมดูลทั้งหมด',
    '- `views/` — เทมเพลตหน้าจอ `.ejs` ทั้งหมดของโมดูล',
    '- `database/schema.sql` — คำสั่ง MySQL CREATE TABLE IF NOT EXISTS สำหรับตารางของโมดูล',
    ...(hasMigrationsSql ? ['- `database/migrations.sql` — คำสั่ง Migration ปรับปรุงคอลัมน์/ดัชนีตารางอัตโนมัติอย่างปลอดภัย'] : []),
    '- `database/seed.sql` — ข้อมูลทั้งหมดในรูปแบบ SQL INSERT IGNORE',
    '- `database/drop.sql` — คำสั่งลบตารางของโมดูลเมื่อถอดออก',
    '- `database/data.json` — ฐานข้อมูล JSON Snapshot สำหรับกู้คืนอัตโนมัติใน EDMS Core',
    ...(attachmentFiles.length > 0 ? [`- \`${attDirLabel}\` — ไฟล์แนบเอกสาร (${attachmentFiles.length} ไฟล์)`] : []),
    ...(resolvedPermissions && resolvedPermissions.length > 0
      ? [`- สิทธิ์ RBAC (${resolvedPermissions.length} รายการ) — ลงทะเบียนเข้าหน้า \`/permissions\` ของ EDMS Core อัตโนมัติเมื่อติดตั้ง และถอดออกเมื่อถอนการติดตั้ง`]
      : []),
    '- `public/index.html` — หน้าสรุปและปุ่มเข้าใช้งานโมดูล',
    '',
    '## วิธีติดตั้งกลับเข้าสู่ระบบ',
    '1. เข้าสู่หน้า `/modules` (จัดการโมดูล) ในฐานะผู้ดูแลระบบ (Admin)',
    `2. อัปโหลดไฟล์ \`edms-module-${moduleId}.zip\` หรือกดปุ่มติดตั้งจากรายการแพ็กเกจ`,
    '3. ระบบจะติดตั้งโค้ด หน้าจอ Views ฐานข้อมูล ลงทะเบียนสิทธิ์การใช้งาน และกู้คืนข้อมูลทั้งหมดกลับเข้าสู่ระบบโดยอัตโนมัติ',
    '',
  ].join('\n');

  const zip = new AdmZip();
  zip.addFile('module.manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));

  // Package all real module source files, routes, views, public assets if present on disk
  const packedPaths = new Set<string>(['module.manifest.json']);
  const moduleCodeFiles = collectModuleCodeFilesRecursively(modDir);
  for (const mf of moduleCodeFiles) {
    if (mf.relPath === 'module.manifest.json') continue;
    zip.addFile(mf.relPath, fs.readFileSync(mf.absPath));
    packedPaths.add(mf.relPath);
  }
  if (!packedPaths.has('index.mjs')) {
    zip.addFile('index.mjs', Buffer.from(buildSubsystemWrapperBackendCode(moduleId), 'utf8'));
  }
  if (!packedPaths.has('public/index.html')) {
    zip.addFile('public/index.html', Buffer.from(buildSubsystemWrapperHtml(moduleId, stats, attachmentFiles.length), 'utf8'));
  }
  if (!packedPaths.has('README.md')) {
    zip.addFile('README.md', Buffer.from(readmeContent, 'utf8'));
  }

  zip.addFile('database/schema.sql', Buffer.from(schemaSql, 'utf8'));
  if (hasMigrationsSql) {
    zip.addFile('database/migrations.sql', fs.readFileSync(migrationsAbs));
  }
  zip.addFile('database/seed.sql', Buffer.from(seedSql, 'utf8'));
  zip.addFile('database/drop.sql', Buffer.from(dropSql, 'utf8'));
  zip.addFile('database/data.json', Buffer.from(JSON.stringify(dataPayload, null, 2), 'utf8'));
  const modManualChapters =
    moduleId === 'schedule' ? SCHEDULE_MANUAL_CHAPTERS :
    moduleId === 'saraban' ? SARABAN_MANUAL_CHAPTERS :
    moduleId === 'surveys' ? SURVEYS_MANUAL_CHAPTERS : [];
  zip.addFile('database/manual_chapters.json', Buffer.from(JSON.stringify(modManualChapters, null, 2), 'utf8'));

  for (const att of attachmentFiles) {
    zip.addFile(att.relPath, fs.readFileSync(att.absPath));
  }

  const zipBuffer = zip.toBuffer();
  const sha256 = computeBufferSha256(zipBuffer);
  const filename = `edms-module-${moduleId}.zip`;
  let packagePath: string | null = null;

  if (opts?.savePackageFile !== false) {
    packagePath = resolveConfinedPath(MODULE_PACKAGES_DIR, filename);
    const tmpPath = `${packagePath}.tmp_${process.pid}`;
    fs.writeFileSync(tmpPath, zipBuffer);
    fs.renameSync(tmpPath, packagePath);
  }

  let detached = false;
  if (opts?.detach) {
    const slot = activeZipSlots.get(moduleId);
    if (slot) {
      await waitForSlotDrain(slot);
      try {
        await slot.dispose?.();
      } catch {}
      activeZipSlots.delete(moduleId);
    }
    if (typeof slot?.databaseHooks?.purgeDatabase === 'function') {
      await slot.databaseHooks.purgeDatabase();
    } else if (moduleId === 'schedule') {
      store.purgeScheduleModuleData();
      await purgeScheduleMysqlTablesIfOnline();
    }
    if (fs.existsSync(modDir)) {
      fs.rmSync(modDir, { recursive: true, force: true });
    }
    if (moduleId === 'saraban') {
      const srbUploadsDir = path.join(UPLOADS_DIR, 'attachments', 'saraban');
      if (fs.existsSync(srbUploadsDir)) {
        fs.rmSync(srbUploadsDir, { recursive: true, force: true });
      }
    } else if (moduleId === 'schedule') {
      const eventsUploadsDir = path.join(UPLOADS_DIR, 'events');
      if (fs.existsSync(eventsUploadsDir)) {
        fs.rmSync(eventsUploadsDir, { recursive: true, force: true });
      }
    }
    unregisterModulePermissions(moduleId);
    moduleRegistry.delete(moduleId);
    clearModuleInstalledState(moduleId);
    await deleteModuleFromMysql(moduleId);
    writeRegistryJsonFallback();
    detached = true;
  }

  return {
    zipBuffer,
    filename,
    packagePath,
    sha256,
    stats,
    attachmentsCount: attachmentFiles.length,
    detached,
  };
}

export function listSavedModulePackages(): SavedModulePackageInfo[] {
  ensureDirs();
  const out: SavedModulePackageInfo[] = [];
  if (!fs.existsSync(MODULE_PACKAGES_DIR)) return out;

  const files = fs.readdirSync(MODULE_PACKAGES_DIR).filter((f) => f.toLowerCase().endsWith('.zip')).sort();
  for (const filename of files) {
    try {
      const absPath = resolveConfinedPath(MODULE_PACKAGES_DIR, filename);
      const stat = fs.statSync(absPath);
      const buf = fs.readFileSync(absPath);
      const sha256 = computeBufferSha256(buf);
      const zip = new AdmZip(buf);
      const manifestEntry = zip.getEntry('module.manifest.json') || zip.getEntry('edms.module.json');
      if (!manifestEntry) continue;
      const manifest = JSON.parse(manifestEntry.getData().toString('utf8')) as EdmsModuleManifest;

      let dbStats: Record<string, number> = {};
      let attachmentsCount = 0;
      const dataEntry = zip.getEntry(manifest.database?.storeDataFile || 'database/data.json');
      if (dataEntry) {
        try {
          const parsedData = JSON.parse(dataEntry.getData().toString('utf8'));
          if (parsedData?.stats && typeof parsedData.stats === 'object') {
            dbStats = parsedData.stats as Record<string, number>;
          }
          if (typeof parsedData?.attachmentsCount === 'number') {
            attachmentsCount = parsedData.attachmentsCount;
          }
        } catch {}
      }
      if (attachmentsCount === 0) {
        attachmentsCount = zip.getEntries().filter((e) => !e.isDirectory && e.entryName.startsWith('uploads/')).length;
      }
      const recordsCount = Object.values(dbStats).reduce((sum, n) => sum + (Number(n) || 0), 0);

      out.push({
        moduleId: String(manifest.id || '').trim().toLowerCase(),
        filename,
        sizeBytes: stat.size,
        name: String(manifest.name || filename),
        shortName: String(manifest.shortName || manifest.name || filename),
        version: String(manifest.version || '1.0.0'),
        description: String(manifest.description || ''),
        icon: sanitizeIconClass(manifest.icon, 'bi-box-seam'),
        category: String(manifest.category || 'แพ็กเกจโมดูล (.zip)'),
        subsystem: manifest.subsystem || null,
        tablesCount: Array.isArray(manifest.database?.tables) ? manifest.database!.tables!.length : 0,
        recordsCount,
        attachmentsCount,
        dbStats,
        updatedAt: formatDateTimeSQL(stat.mtime),
        sha256,
      });
    } catch {
      // Skip invalid zip file
    }
  }
  return out;
}

export function getSavedModulePackageFile(moduleId: string): { absPath: string; filename: string } | null {
  const cleanId = String(moduleId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!cleanId) return null;
  const packages = listSavedModulePackages();
  const matched = packages.find((p) => p.moduleId === cleanId || p.filename.toLowerCase() === `${cleanId}.zip`);
  if (!matched) return null;
  const absPath = resolveConfinedPath(MODULE_PACKAGES_DIR, matched.filename);
  if (!fs.existsSync(absPath)) return null;
  return { absPath, filename: matched.filename };
}

export async function installModuleFromSavedPackage(
  moduleId: string,
  actor = 'admin'
): Promise<{
  record: EdmsModuleRecord;
  replacedExisting: boolean;
  fileCount: number;
  databaseRestored: boolean;
  databaseStats: Record<string, number>;
  packageFilename: string;
}> {
  const pkgFile = getSavedModulePackageFile(moduleId);
  if (!pkgFile) {
    throw new Error(`ไม่พบไฟล์แพ็กเกจ .zip ของโมดูล "${moduleId}" ในคลังแพ็กเกจ (กรุณาอัปโหลดไฟล์ .zip โดยตรง)`);
  }
  const buf = fs.readFileSync(pkgFile.absPath);
  const res = await installModuleFromZipBuffer(buf, pkgFile.filename, actor);
  return { ...res, packageFilename: pkgFile.filename };
}

export function getActiveZipModuleSlot(moduleId: string): ActiveZipModuleSlot | null {
  return activeZipSlots.get(String(moduleId || '').trim().toLowerCase()) || null;
}

export function createDynamicSubsystemRouter(): Router {
  const router = Router();
  router.use((req: Request, res: Response, next: NextFunction) => {
    const slots = Array.from(activeZipSlots.values()).filter(
      (s) => s.status === 'active' && Boolean(s.rootRouter) && isModuleInstalled(s.moduleId)
    );
    if (slots.length === 0) {
      next();
      return;
    }
    let idx = 0;
    const step = (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      if (res.headersSent) return;
      if (idx >= slots.length) {
        next();
        return;
      }
      const slot = slots[idx++];
      const subRouter = slot.rootRouter;
      if (!subRouter) {
        step();
        return;
      }
      slot.activeRequests += 1;
      let released = false;
      const releaseSlot = () => {
        if (released) return;
        released = true;
        slot.activeRequests = Math.max(0, slot.activeRequests - 1);
      };
      res.once('finish', releaseSlot);
      res.once('close', releaseSlot);
      try {
        subRouter(req, res, (subErr?: unknown) => {
          releaseSlot();
          step(subErr);
        });
      } catch (catchErr) {
        releaseSlot();
        next(catchErr);
      }
    };
    step();
  });
  return router;
}

export function createDynamicModuleApiProxyRouter(): Router {
  const router = Router();
  router.use('/:moduleId', (req: Request, res: Response, next: NextFunction) => {
    const modId = String(req.params.moduleId || '').trim().toLowerCase();
    const rec = moduleRegistry.get(modId);
    const slot = activeZipSlots.get(modId);
    if (!rec || !rec.installed) {
      res.status(404).json({
        ok: false,
        success: false,
        error: `โมดูล "${modId}" ยังไม่ได้ติดตั้งในระบบ EDMS`,
      });
      return;
    }
    if (rec.requiresAuth && !res.locals.currentUser) {
      res.status(401).json({
        ok: false,
        success: false,
        error: 'กรุณาเข้าสู่ระบบ EDMS ก่อนเรียกใช้งานโมดูลนี้',
      });
      return;
    }
    if (!slot || !slot.router) {
      res.status(404).json({
        ok: false,
        success: false,
        error: `โมดูล "${modId}" ไม่มี Backend API Endpoint`,
      });
      return;
    }
    slot.activeRequests += 1;
    let released = false;
    const releaseSlot = () => {
      if (released) return;
      released = true;
      slot.activeRequests = Math.max(0, slot.activeRequests - 1);
    };
    res.once('finish', releaseSlot);
    res.once('close', releaseSlot);
    slot.router(req, res, next);
  });
  return router;
}

export function handleModuleStaticAssetRequest(req: Request, res: Response, next: NextFunction): void {
  const modId = String(req.params.moduleId || '').trim().toLowerCase();
  const rec = moduleRegistry.get(modId);
  const slot = activeZipSlots.get(modId);
  if (!rec || !rec.installed || !slot) {
    res.status(404).send('Module asset not found');
    return;
  }
  if (rec.requiresAuth && !res.locals.currentUser) {
    res.status(401).send('Authentication required');
    return;
  }
  const rawSplat = (req.params as Record<string, unknown>).splat;
  const splatPath = Array.isArray(rawSplat) ? rawSplat.join('/') : (typeof rawSplat === 'string' ? rawSplat : '');
  const relRaw = String(splatPath || (req.params as Record<string, unknown>)[0] || req.params.assetPath || '').replace(/^\/+/, '');
  if (!relRaw) {
    res.status(404).send('Asset path missing');
    return;
  }
  const relLower = relRaw.replace(/\\/g, '/').toLowerCase();
  if (
    relLower.startsWith('views/') ||
    relLower.startsWith('database/') ||
    relLower.startsWith('routes/') ||
    relLower.startsWith('uploads/')
  ) {
    res.status(403).send('Forbidden');
    return;
  }
  const staticRoot = fs.existsSync(path.join(slot.moduleDir, 'public'))
    ? path.join(slot.moduleDir, 'public')
    : slot.moduleDir;
  let absPath: string;
  try {
    absPath = resolveConfinedPath(staticRoot, relRaw);
  } catch {
    res.status(403).send('Forbidden asset path');
    return;
  }
  const baseName = path.basename(absPath).toLowerCase();
  if (
    baseName === 'module.manifest.json' ||
    baseName === 'edms.module.json' ||
    baseName === 'plugin.manifest.json' ||
    baseName.endsWith('.mjs') ||
    baseName.endsWith('.ejs') ||
    baseName.endsWith('.sql') ||
    baseName.endsWith('.ts') ||
    baseName === 'index.js'
  ) {
    res.status(403).send('Forbidden');
    return;
  }
  if (!fs.existsSync(absPath) || fs.statSync(absPath).isDirectory()) {
    next();
    return;
  }
  res.sendFile(absPath);
}

export function buildSampleModuleZipBuffer(): Buffer {
  const zip = new AdmZip();

  const manifest = {
    id: 'quick-memo',
    name: 'สมุดบันทึกช่วยจำองค์กร (ตัวอย่างโมดูล)',
    shortName: 'บันทึกช่วยจำ',
    version: '1.0.0',
    description: 'ตัวอย่างโมดูลเสริมแบบไฟล์ .zip สำหรับ EDMS Core พร้อม API และหน้าจอใช้งานที่ถอด/ติดตั้งได้',
    author: 'EDMS Core Starter Kit',
    icon: 'bi-sticky',
    category: 'เครื่องมือสำนักงาน',
    uiEntry: 'public/index.html',
    backendEntry: 'index.mjs',
    requiresAuth: true,
    quickLinks: [
      { label: 'เปิดกระดานบันทึก', path: '/modules/quick-memo', icon: 'bi-sticky' },
    ],
  };

  const backendCode = `export function createModule(ctx, { Router }) {
  const router = Router();
  const notes = [
    {
      id: 1,
      title: 'ยินดีต้อนรับสู่ระบบโมดูล EDMS Core (.zip)',
      detail: 'โมดูลนี้ติดตั้งจากไฟล์ .zip สามารถใช้งานร่วมกับบัญชี SSO กลางและถอนการติดตั้งได้ตลอดเวลา',
      createdAt: new Date().toISOString()
    }
  ];

  router.get('/health', (_req, res) => {
    res.json({ ok: true, moduleId: ctx.moduleId, count: notes.length });
  });

  router.get('/notes', (_req, res) => {
    res.json({ ok: true, notes });
  });

  router.post('/notes', (req, res) => {
    const title = String(req.body?.title || '').trim();
    const detail = String(req.body?.detail || '').trim();
    if (!title) {
      res.status(400).json({ ok: false, error: 'กรุณาระบุหัวข้อบันทึก' });
      return;
    }
    const item = {
      id: Date.now(),
      title: title.slice(0, 120),
      detail: detail.slice(0, 500),
      createdAt: new Date().toISOString()
    };
    notes.unshift(item);
    res.json({ ok: true, item, notes });
  });

  router.delete('/notes/:id', (req, res) => {
    const id = Number(req.params.id);
    const idx = notes.findIndex((n) => n.id === id);
    if (idx !== -1) notes.splice(idx, 1);
    res.json({ ok: true, notes });
  });

  return {
    router,
    healthCheck: () => ({ ok: true, detail: 'Quick Memo ready' }),
    dispose: () => { notes.length = 0; }
  };
}
`;

  const htmlCode = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>สมุดบันทึกช่วยจำองค์กร</title>
<link href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px;
    font-family: 'Anuphan', system-ui, sans-serif;
    background: transparent;
    color: #0a0a0a;
  }
  @media (prefers-color-scheme: dark) {
    body { color: #ededed; }
  }
  html.dark body { color: #ededed; }
  .box {
    background: rgba(127,127,127,0.06);
    border: 1px solid rgba(127,127,127,0.22);
    border-radius: 12px;
    padding: 18px;
    margin-bottom: 16px;
  }
  h2 { margin: 0 0 6px; font-size: 1.05rem; }
  p.sub { margin: 0 0 14px; font-size: 0.85rem; opacity: 0.72; }
  input, textarea {
    width: 100%;
    padding: 9px 12px;
    border-radius: 8px;
    border: 1px solid rgba(127,127,127,0.3);
    background: transparent;
    color: inherit;
    font-family: inherit;
    font-size: 0.88rem;
  }
  button {
    padding: 8px 16px;
    border-radius: 8px;
    border: 1px solid #0a0a0a;
    background: #0a0a0a;
    color: #ffffff;
    font-family: inherit;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
  }
  html.dark button {
    background: #ededed;
    color: #0a0a0a;
    border-color: #ededed;
  }
  .note {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    padding: 12px 14px;
    border-bottom: 1px solid rgba(127,127,127,0.18);
  }
  .note:last-child { border-bottom: none; }
  .del {
    background: transparent;
    color: #ef4444;
    border-color: rgba(239,68,68,0.35);
    padding: 4px 10px;
    font-size: 0.78rem;
  }
</style>
</head>
<body>
  <div class="box">
    <h2>เพิ่มบันทึกช่วยจำใหม่</h2>
    <p class="sub">ทำงานผ่าน API ของโมดูล /api/modules/ext/quick-memo/notes</p>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <input id="t" type="text" placeholder="หัวข้อบันทึก...">
      <textarea id="d" rows="2" placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)..."></textarea>
      <div><button type="button" id="addBtn">บันทึกข้อความ</button></div>
    </div>
  </div>
  <div class="box" style="padding:0;" id="list">กำลังโหลด...</div>
<script>
  try {
    if (window.parent && window.parent.document.documentElement.getAttribute('data-theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}

  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  async function loadNotes() {
    const res = await fetch('/api/modules/ext/quick-memo/notes');
    const data = await res.json();
    const list = document.getElementById('list');
    if (!data.notes || !data.notes.length) {
      list.innerHTML = '<div style="padding:18px;text-align:center;opacity:.65;font-size:.86rem;">ยังไม่มีบันทึกช่วยจำ</div>';
      return;
    }
    list.innerHTML = data.notes.map(n =>
      '<div class="note">' +
        '<div><strong>' + esc(n.title) + '</strong>' +
        (n.detail ? '<div style="font-size:.82rem;opacity:.78;margin-top:3px;">' + esc(n.detail) + '</div>' : '') +
        '</div>' +
        '<button class="del" onclick="delNote(' + Number(n.id) + ')">ลบ</button>' +
      '</div>'
    ).join('');
  }

  window.delNote = async function(id) {
    await fetch('/api/modules/ext/quick-memo/notes/' + id, { method: 'DELETE' });
    loadNotes();
  };

  document.getElementById('addBtn').addEventListener('click', async function() {
    const t = document.getElementById('t');
    const d = document.getElementById('d');
    if (!t.value.trim()) return;
    await fetch('/api/modules/ext/quick-memo/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: t.value.trim(), detail: d.value.trim() })
    });
    t.value = '';
    d.value = '';
    loadNotes();
  });

  loadNotes();
</script>
</body>
</html>
`;

  zip.addFile('module.manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));
  zip.addFile('index.mjs', Buffer.from(backendCode, 'utf8'));
  zip.addFile('public/index.html', Buffer.from(htmlCode, 'utf8'));
  return zip.toBuffer();
}
