import {
  PermissionKey,
  PermissionLayerType,
  PermissionRiskLevel,
  RolePermissionsMap,
  UserRole,
} from '../types.ts';

export type AnyPermissionKey = PermissionKey | (string & {});

export interface PermissionDefinition {
  key: PermissionKey;
  type: PermissionLayerType;
  label: string;
  description: string;
  category: string;
  categoryIcon: string;
  moduleId: string;
  routes?: string[];
  parentPageKeys?: PermissionKey[];
  scope?: string;
  riskLevel: PermissionRiskLevel;
  lockAdminTrue?: boolean;
  adminOnly?: boolean;
  sensitive?: boolean;
}

export interface ModulePermissionDefinition {
  key: string;
  type: PermissionLayerType;
  label: string;
  description: string;
  category: string;
  categoryIcon: string;
  moduleId: string;
  routes?: string[];
  parentPageKeys?: string[];
  scope?: string;
  riskLevel: PermissionRiskLevel;
  lockAdminTrue?: boolean;
  adminOnly?: boolean;
  sensitive?: boolean;
  defaults?: Partial<Record<UserRole, boolean>>;
}

export type AnyPermissionDefinition = PermissionDefinition | ModulePermissionDefinition;

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // 1. แดชบอร์ดและสถานะเซิร์ฟเวอร์ EDMS Core
  // ═══════════════════════════════════════════════════════════════
  {
    key: 'view_server_status',
    type: 'feature',
    moduleId: 'dashboard_reports',
    category: 'แดชบอร์ด รายงาน และสถิติ',
    categoryIcon: 'bi-speedometer2',
    label: 'ดูสถานะเซิร์ฟเวอร์และทรัพยากรระบบ',
    description: 'ดูข้อมูล CPU, RAM, พื้นที่จัดเก็บ, ฐานข้อมูล MySQL และสถานะบริการเรียลไทม์',
    parentPageKeys: ['view_dashboard'],
    scope: '/api/server-status',
    riskLevel: 'elevated',
  },
  {
    key: 'clear_system_cache',
    type: 'feature',
    moduleId: 'dashboard_reports',
    category: 'แดชบอร์ด รายงาน และสถิติ',
    categoryIcon: 'bi-speedometer2',
    label: 'ล้าง Cache ระบบและข้อมูลชั่วคราว',
    description: 'สั่งล้างแคชหน่วยความจำ เซสชันหมดอายุ และแคชมุมมองบนเซิร์ฟเวอร์',
    parentPageKeys: ['view_dashboard'],
    scope: '/api/cache-clear',
    riskLevel: 'elevated',
  },

  // ═══════════════════════════════════════════════════════════════
  // 2. บุคลากร ตำแหน่ง และหน่วยงานกลาง
  // ═══════════════════════════════════════════════════════════════
  {
    key: 'page_persons',
    type: 'page',
    moduleId: 'personnel_ops',
    category: 'บุคลากร ตำแหน่ง และสถานะปฏิบัติราชการ',
    categoryIcon: 'bi-person-badge-fill',
    label: 'เข้าดูหน้าข้อมูลบุคลากร',
    description: 'เปิดดูทะเบียนรายชื่อบุคลากร ตำแหน่ง กลุ่มงาน และข้อมูลติดต่อ',
    routes: ['/persons'],
    scope: '/persons',
    riskLevel: 'standard',
  },
  {
    key: 'manage_persons',
    type: 'feature',
    moduleId: 'personnel_ops',
    category: 'บุคลากร ตำแหน่ง และสถานะปฏิบัติราชการ',
    categoryIcon: 'bi-person-badge-fill',
    label: 'เพิ่ม แก้ไข ลบข้อมูลบุคลากรและรูปโปรไฟล์',
    description: 'บันทึก แก้ไข อัปโหลดรูปภาพ และลบบุคลากรออกจากทะเบียนในหน้า /persons',
    parentPageKeys: ['page_persons'],
    scope: 'CRUD /persons',
    riskLevel: 'elevated',
  },
  {
    key: 'page_positions',
    type: 'page',
    moduleId: 'personnel_ops',
    category: 'บุคลากร ตำแหน่ง และสถานะปฏิบัติราชการ',
    categoryIcon: 'bi-person-badge-fill',
    label: 'เข้าดูหน้าทำเนียบตำแหน่ง',
    description: 'เปิดดูรายการตำแหน่งข้าราชการและเจ้าหน้าที่ในระบบ',
    routes: ['/positions'],
    scope: '/positions',
    riskLevel: 'standard',
  },
  {
    key: 'manage_positions',
    type: 'feature',
    moduleId: 'personnel_ops',
    category: 'บุคลากร ตำแหน่ง และสถานะปฏิบัติราชการ',
    categoryIcon: 'bi-person-badge-fill',
    label: 'เพิ่ม แก้ไข ลบข้อมูลตำแหน่ง',
    description: 'สร้าง แก้ไข และลบชื่อตำแหน่งในหน้า /positions',
    parentPageKeys: ['page_positions'],
    scope: 'CRUD /positions',
    riskLevel: 'elevated',
  },
  {
    key: 'page_signatures',
    type: 'page',
    moduleId: 'personnel_ops',
    category: 'บุคลากร ตำแหน่ง และสถานะปฏิบัติราชการ',
    categoryIcon: 'bi-person-badge-fill',
    label: 'เข้าดูคลังลายเซ็นอิเล็กทรอนิกส์ (Core)',
    description: 'เปิดดูและค้นหาคลังลายเซ็นอิเล็กทรอนิกส์ของบุคลากรกลางสำหรับใช้งานข้ามโมดูล',
    routes: ['/signatures', '/m_signatures'],
    scope: '/signatures',
    riskLevel: 'standard',
  },
  {
    key: 'manage_signatures',
    type: 'feature',
    moduleId: 'personnel_ops',
    category: 'บุคลากร ตำแหน่ง และสถานะปฏิบัติราชการ',
    categoryIcon: 'bi-person-badge-fill',
    label: 'เพิ่ม แก้ไข ลบลายเซ็นอิเล็กทรอนิกส์',
    description: 'วาด อัปโหลด กำหนดค่าเริ่มต้น และลบลายเซ็นอิเล็กทรอนิกส์ของบุคลากรในคลังกลาง EDMS Core',
    parentPageKeys: ['page_signatures'],
    scope: 'CRUD /api/signatures',
    riskLevel: 'elevated',
    sensitive: true,
  },

  // ═══════════════════════════════════════════════════════════════
  // 3. ข้อมูลพื้นฐาน บันทึกพัฒนา และคู่มือระบบ
  // ═══════════════════════════════════════════════════════════════
  {
    key: 'page_departments',
    type: 'page',
    moduleId: 'master_docs',
    category: 'ข้อมูลพื้นฐานงานพิธี บันทึกพัฒนา และคู่มือ',
    categoryIcon: 'bi-database-fill-gear',
    label: 'เข้าดูหน้าข้อมูลหน่วยงาน / ฝ่าย',
    description: 'เปิดดูทะเบียนฝ่ายและหน่วยงานเจ้าของเรื่อง',
    routes: ['/departments'],
    scope: '/departments',
    riskLevel: 'standard',
  },
  {
    key: 'manage_master_options',
    type: 'feature',
    moduleId: 'master_docs',
    category: 'ข้อมูลพื้นฐานงานพิธี บันทึกพัฒนา และคู่มือ',
    categoryIcon: 'bi-database-fill-gear',
    label: 'เพิ่ม แก้ไข ลบข้อมูลพื้นฐานงานพิธี',
    description: 'จัดการตัวเลือกพื้นฐาน (หน่วยงาน, ประธาน, การแต่งกาย, ประเภทภารกิจ) ในหน้าที่ได้รับอนุญาต',
    parentPageKeys: ['page_departments', 'page_chairman', 'page_dress', 'page_categories'],
    scope: 'CRUD Master Options',
    riskLevel: 'elevated',
  },
  {
    key: 'page_changelogs',
    type: 'page',
    moduleId: 'master_docs',
    category: 'ข้อมูลพื้นฐานงานพิธี บันทึกพัฒนา และคู่มือ',
    categoryIcon: 'bi-database-fill-gear',
    label: 'เข้าดูหน้าบันทึกการเปลี่ยนแปลง (Changelog)',
    description: 'เปิดดูไทม์ไลน์ประวัติเวอร์ชันและการปรับปรุงระบบ',
    routes: ['/changelogs'],
    scope: '/changelogs',
    riskLevel: 'standard',
  },
  {
    key: 'manage_changelog',
    type: 'page',
    moduleId: 'master_docs',
    category: 'ข้อมูลพื้นฐานงานพิธี บันทึกพัฒนา และคู่มือ',
    categoryIcon: 'bi-database-fill-gear',
    label: 'เข้าหน้าและจัดการบันทึกการพัฒนาระบบ',
    description: 'เปิดหน้า /add_changelog เพื่อเพิ่ม แก้ไข ลบประกาศเวอร์ชันและอัปโหลดรูปภาพ',
    routes: ['/add_changelog'],
    scope: '/add_changelog',
    riskLevel: 'elevated',
  },
  {
    key: 'page_manual',
    type: 'page',
    moduleId: 'master_docs',
    category: 'ข้อมูลพื้นฐานงานพิธี บันทึกพัฒนา และคู่มือ',
    categoryIcon: 'bi-database-fill-gear',
    label: 'เข้าดูหน้าคู่มือการใช้งานระบบ',
    description: 'เปิดอ่านคู่มือการใช้งานระบบตามสิทธิ์ของบทบาท',
    routes: ['/manual', '/guide', '/help'],
    scope: '/manual',
    riskLevel: 'standard',
  },
  {
    key: 'manage_manual',
    type: 'feature',
    moduleId: 'master_docs',
    category: 'ข้อมูลพื้นฐานงานพิธี บันทึกพัฒนา และคู่มือ',
    categoryIcon: 'bi-database-fill-gear',
    label: 'แก้ไขคู่มือการใช้งานและภาพหน้าจอ (Manual Studio)',
    description: 'เพิ่ม แก้ไข จัดลำดับบทเรียน จับภาพหน้าจอ และสลับมุมมองทดลองใน /manual',
    parentPageKeys: ['page_manual'],
    scope: '/manual (Studio) & /api/manual/*',
    riskLevel: 'elevated',
  },

  // ═══════════════════════════════════════════════════════════════
  // 6. การเชื่อมต่อระบบ แจ้งเตือน และ API
  // ═══════════════════════════════════════════════════════════════
  {
    key: 'manage_integrations',
    type: 'page',
    moduleId: 'integrations_api',
    category: 'การเชื่อมต่อระบบ แจ้งเตือน และ API',
    categoryIcon: 'bi-broadcast-pin',
    label: 'เข้าใช้งานและตั้งค่า LINE OA, Google Calendar & Drive',
    description: 'ตั้งค่า Flex Message, ตอบกลับอัตโนมัติ, ซิงค์ Google Calendar, OAuth และ MySQL Sync',
    routes: ['/integrations', '/line_settings', '/google_calendar'],
    scope: '/integrations',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'send_test_notification',
    type: 'feature',
    moduleId: 'integrations_api',
    category: 'การเชื่อมต่อระบบ แจ้งเตือน และ API',
    categoryIcon: 'bi-broadcast-pin',
    label: 'ส่งการแจ้งเตือนทดสอบ (Web Push / Test Broadcast)',
    description: 'ส่งข้อความแจ้งเตือนทดสอบออกไปยังอุปกรณ์ที่รับข่าวสารผ่านเบราว์เซอร์',
    scope: 'Web Push Test',
    riskLevel: 'elevated',
  },
  {
    key: 'manage_api_keys',
    type: 'page',
    moduleId: 'integrations_api',
    category: 'การเชื่อมต่อระบบ แจ้งเตือน และ API',
    categoryIcon: 'bi-broadcast-pin',
    label: 'เข้าใช้งานหน้า API Management และจัดการ API Keys',
    description: 'สร้าง เปิดดู หมุนเวียน ระงับหรือลบ API Keys และตรวจสอบคู่มือ REST API v1',
    routes: ['/api-management', '/m_api_management'],
    scope: '/api-management',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_webhooks',
    type: 'feature',
    moduleId: 'integrations_api',
    category: 'การเชื่อมต่อระบบ แจ้งเตือน และ API',
    categoryIcon: 'bi-broadcast-pin',
    label: 'สร้าง เปิด/ปิด และลบ Webhooks',
    description: 'ลงทะเบียนปลายทาง Webhook สลับสถานะทำงาน และลบ Webhook ออกจากระบบ',
    parentPageKeys: ['manage_api_keys'],
    scope: '/api/admin/webhooks/*',
    riskLevel: 'critical',
    sensitive: true,
  },

  // ═══════════════════════════════════════════════════════════════
  // 7. บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC
  // ═══════════════════════════════════════════════════════════════
  {
    key: 'edit_own_profile',
    type: 'feature',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'แก้ไขโปรไฟล์ รูปประจำตัว และรหัสผ่านตนเอง',
    description: 'อัปเดตชื่อ-สกุล ชื่อเล่น รูปโปรไฟล์ และเปลี่ยนรหัสผ่านบัญชีของตนเอง',
    scope: 'Own Profile & Avatar',
    riskLevel: 'standard',
  },
  {
    key: 'use_totp_2fa',
    type: 'feature',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'ตั้งค่าและใช้งาน Google Authenticator (2FA) ส่วนตัว',
    description: 'ลงทะเบียน สแกน QR Code ดูรหัสสำรอง และเปิด/ปิด 2FA ของบัญชีตนเอง',
    scope: 'Personal 2FA',
    riskLevel: 'standard',
  },
  {
    key: 'page_users',
    type: 'page',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'เข้าดูหน้าจัดการผู้ใช้งานระบบ',
    description: 'เปิดดูทะเบียนบัญชีผู้ใช้งานทั้งหมด ค้นหา และกรองตามบทบาท',
    routes: ['/setting', '/m_setting'],
    scope: '/setting, /m_setting',
    riskLevel: 'elevated',
    sensitive: true,
  },
  {
    key: 'manage_users_permissions',
    type: 'feature',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'เพิ่ม แก้ไข ลบบัญชีผู้ใช้ และตั้งค่าโหมดรายงานผู้ใช้',
    description: 'สร้างบัญชี แก้ไขบทบาท รีเซ็ตรหัสผ่าน ลบผู้ใช้ และสลับโหมดรายงานเวอร์ชั่นย่อ',
    parentPageKeys: ['page_users'],
    scope: 'User CRUD (/setting)',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_users_totp',
    type: 'feature',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'จัดการและรีเซ็ต 2FA ของผู้ใช้งานคนอื่น',
    description: 'ตรวจสอบสถานะ 2FA และสั่งปิด/รีเซ็ต Google Authenticator ให้บัญชีอื่น',
    parentPageKeys: ['page_users'],
    scope: '/api/users/:id/totp-reset',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'page_permissions',
    type: 'page',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'เข้าดูหน้าตารางกำหนดสิทธิ์ผู้ใช้งาน (RBAC)',
    description: 'เปิดดูหน้ากำหนดสิทธิ์ระดับหน้าและระดับฟังก์ชัน (บังคับเปิดสำหรับ Admin)',
    routes: ['/permissions', '/m_permissions'],
    scope: '/permissions, /m_permissions',
    lockAdminTrue: true,
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_permissions',
    type: 'feature',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'บันทึก แก้ไข และคืนค่าตารางกำหนดสิทธิ์บทบาท',
    description: 'เปลี่ยนแปลงสิทธิ์ของ Editor / User (และ Admin เฉพาะผู้ดูแลระบบ · บังคับเปิดสำหรับ Admin)',
    parentPageKeys: ['page_permissions'],
    scope: 'Save / Reset Matrix',
    lockAdminTrue: true,
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'view_online_users',
    type: 'page',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'เข้าดูหน้าผู้ใช้งานออนไลน์เรียลไทม์',
    description: 'ตรวจสอบรายชื่อผู้ที่กำลังออนไลน์ หน้าเว็บที่เปิดอยู่ อุปกรณ์ และ IP แบบสตรีมสด',
    routes: ['/online-users'],
    scope: '/online-users',
    riskLevel: 'elevated',
  },
  {
    key: 'terminate_online_sessions',
    type: 'feature',
    moduleId: 'users_rbac',
    category: 'บัญชีผู้ใช้งาน โปรไฟล์ และสิทธิ์ RBAC',
    categoryIcon: 'bi-person-lock',
    label: 'ตัดการเชื่อมต่อ / บังคับออกจากระบบของเซสชันผู้อื่น',
    description: 'สั่งยุติเซสชันผู้ใช้ออนไลน์รายบุคคลหรือยุติเซสชันอื่นทั้งหมด',
    parentPageKeys: ['view_online_users'],
    scope: 'Session Terminate',
    riskLevel: 'critical',
    sensitive: true,
  },

  // ═══════════════════════════════════════════════════════════════
  // 8. ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบขั้นสูง
  // ═══════════════════════════════════════════════════════════════
  {
    key: 'view_audit_log',
    type: 'page',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'เข้าดูหน้าประวัติการใช้งานระบบ (Audit Log)',
    description: 'เปิดดูบันทึกการเข้าสู่ระบบและการเปลี่ยนแปลงข้อมูลย้อนหลัง Desktop / Mobile',
    routes: ['/audit', '/m_audit'],
    scope: '/audit, /m_audit',
    riskLevel: 'elevated',
  },
  {
    key: 'clear_audit_log',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'ล้างประวัติการใช้งานระบบ (Clear Audit Log)',
    description: 'ลบประวัติ Audit Trail ทั้งหมดในระบบพร้อมบันทึกผู้ดำเนินการ',
    parentPageKeys: ['view_audit_log'],
    scope: '/audit/clear, /m_audit/clear',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'backup_system',
    type: 'page',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'เข้าใช้งานศูนย์สำรองข้อมูล สร้าง และดาวน์โหลด (.tar / .json)',
    description: 'เปิดหน้า Backup Center สร้างไฟล์สำรอง ดาวน์โหลด และตั้งเวลาสำรองอัตโนมัติ',
    routes: ['/backup'],
    scope: '/backup, /api/backup',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'restore_backup',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'กู้คืนระบบจากไฟล์สำรอง / Google Drive และลบไฟล์สำรอง',
    description: 'สั่งกู้คืนไฟล์เว็บและฐานข้อมูลจากคลัง .tar / Google Drive หรือลบไฟล์สำรองและประวัติ',
    parentPageKeys: ['backup_system'],
    scope: 'Restore & Delete Backups',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'inspect_duplicate_files',
    type: 'page',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'เข้าดูหน้าตรวจสอบไฟล์ซ้ำในเซิร์ฟเวอร์',
    description: 'เปิดดูและสแกน SHA-256 เพื่อหาไฟล์ซ้ำและไฟล์อัปโหลดที่ไม่ได้อ้างอิง',
    routes: ['/duplicate-files'],
    scope: '/duplicate-files',
    riskLevel: 'elevated',
  },
  {
    key: 'cleanup_duplicate_files',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'ลบไฟล์ซ้ำ / ลบไฟล์ไม่ได้ใช้งาน และล้างประวัติสแกน',
    description: 'สั่งรวมไฟล์ซ้ำ (Deduplicate) ลบไฟล์ไม่ได้ใช้งาน และล้างประวัติการบำรุงรักษาไฟล์',
    parentPageKeys: ['inspect_duplicate_files'],
    scope: 'Cleanup Server Files',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'page_system_settings',
    type: 'page',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'เข้าใช้งานหน้าตั้งค่าระบบ (System Settings)',
    description: 'เปิดหน้าตั้งค่าระบบ Desktop / Mobile (ต้องเปิดสิทธิ์แท็บย่อยที่ต้องการอย่างน้อย 1 แท็บ)',
    routes: ['/system-settings', '/m_system_settings'],
    scope: '/system-settings, /m_system_settings',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_system_settings',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'ตั้งค่าระบบหลัก (แบรนด์, MySQL, Google/LINE/.env, SMTP & Reboot)',
    description: 'แก้ไขโลโก้ ชื่อระบบ MySQL, API Keys, SMTP, Session Timeout, สถิติแคช และสั่ง Reboot',
    parentPageKeys: ['page_system_settings'],
    scope: 'Tabs 1–4 & Server Reboot',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_legal_documents',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'แก้ไขนโยบายความเป็นส่วนตัว & ข้อกำหนดการใช้งาน (PDPA)',
    description: 'แก้ไขเนื้อหาและรีเซ็ตเอกสาร /privacy และ /terms',
    parentPageKeys: ['page_system_settings'],
    scope: 'Tab 5: PDPA & /privacy, /terms',
    riskLevel: 'elevated',
    sensitive: true,
  },
  {
    key: 'manage_fail2ban',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'จัดการความปลอดภัย Fail2Ban และรายการ IP ที่ถูกแบน',
    description: 'ตั้งค่านโยบายตรวจจับรหัสผ่านผิด Whitelist IP และสั่งแบน/ปลดแบน IP',
    parentPageKeys: ['page_system_settings'],
    scope: 'Tab 6: Fail2Ban',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_system_totp',
    type: 'feature',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'เปิด/ปิดและตั้งค่านโยบาย 2FA ทั้งระบบ',
    description: 'ควบคุมการบังคับใช้ Google Authenticator ตามบทบาทและนโยบายรหัสสำรอง',
    parentPageKeys: ['page_system_settings'],
    scope: 'Tab 7: Global 2FA Policy',
    riskLevel: 'critical',
    sensitive: true,
  },
  {
    key: 'manage_smart_updates',
    type: 'page',
    moduleId: 'system_security',
    category: 'ความปลอดภัย การสำรองข้อมูล และตั้งค่าระบบ',
    categoryIcon: 'bi-shield-lock-fill',
    label: 'จัดการ Smart Update Engine, GitHub Sync และแก้ไขโค้ด',
    description: 'ควบคุมระบบอัปเดตเวอร์ชัน อัปเดตจาก GitHub Rollback และแก้ไขไฟล์ซอร์สโค้ด (เฉพาะ Admin)',
    routes: ['/smart-updates', '/m_smart_updates'],
    scope: '/smart-updates (Admin Only)',
    lockAdminTrue: true,
    adminOnly: true,
    riskLevel: 'critical',
    sensitive: true,
  },
];

export const PERMISSION_DEFINITION_MAP: Record<PermissionKey, PermissionDefinition> =
  PERMISSION_DEFINITIONS.reduce((acc, def) => {
    acc[def.key] = def;
    return acc;
  }, {} as Record<PermissionKey, PermissionDefinition>);

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  admin: {
    page_home: true,
    page_calendar: true,
    export_calendar: true,
    page_cards: true,
    page_shows: true,
    view_private_live_board: true,
    view_dashboard: true,
    view_stats: true,
    view_server_status: true,
    clear_system_cache: true,
    view_report: true,
    view_report_compact: true,
    edit_compact_report: true,
    export_report: true,
    view_manage_events: true,
    create_event: true,
    edit_event: true,
    postpone_cancel_event: true,
    delete_event: true,
    send_line_event: true,
    view_old_events: true,
    manage_trash: true,
    restore_trash_event: true,
    purge_trash_event: true,
    page_persons: true,
    manage_persons: true,
    page_positions: true,
    manage_positions: true,
    page_signatures: true,
    manage_signatures: true,
    page_duty_status: true,
    manage_duty_status: true,
    page_ceremonial_teams: true,
    manage_ceremonial_teams: true,
    page_departments: true,
    page_chairman: true,
    page_dress: true,
    page_categories: true,
    manage_master_options: true,
    page_changelogs: true,
    manage_changelog: true,
    page_manual: true,
    manage_manual: true,
    manage_integrations: true,
    send_test_notification: true,
    manage_api_keys: true,
    manage_webhooks: true,
    edit_own_profile: true,
    use_totp_2fa: true,
    page_users: true,
    manage_users_permissions: true,
    manage_users_totp: true,
    page_permissions: true,
    manage_permissions: true,
    view_online_users: true,
    terminate_online_sessions: true,
    view_audit_log: true,
    clear_audit_log: true,
    backup_system: true,
    restore_backup: true,
    inspect_duplicate_files: true,
    cleanup_duplicate_files: true,
    page_system_settings: true,
    manage_system_settings: true,
    manage_legal_documents: true,
    manage_fail2ban: true,
    manage_system_totp: true,
    manage_smart_updates: true,
  },
  editor: {
    page_home: true,
    page_calendar: true,
    export_calendar: true,
    page_cards: true,
    page_shows: true,
    view_private_live_board: true,
    view_dashboard: true,
    view_stats: true,
    view_server_status: true,
    clear_system_cache: false,
    view_report: true,
    view_report_compact: true,
    edit_compact_report: true,
    export_report: true,
    view_manage_events: true,
    create_event: true,
    edit_event: true,
    postpone_cancel_event: true,
    delete_event: false,
    send_line_event: true,
    view_old_events: true,
    manage_trash: false,
    restore_trash_event: false,
    purge_trash_event: false,
    page_persons: false,
    manage_persons: false,
    page_positions: false,
    manage_positions: false,
    page_signatures: false,
    manage_signatures: false,
    page_duty_status: false,
    manage_duty_status: false,
    page_ceremonial_teams: false,
    manage_ceremonial_teams: false,
    page_departments: false,
    page_chairman: false,
    page_dress: false,
    page_categories: false,
    manage_master_options: false,
    page_changelogs: true,
    manage_changelog: false,
    page_manual: true,
    manage_manual: false,
    manage_integrations: false,
    send_test_notification: false,
    manage_api_keys: true,
    manage_webhooks: true,
    edit_own_profile: true,
    use_totp_2fa: true,
    page_users: false,
    manage_users_permissions: false,
    manage_users_totp: false,
    page_permissions: false,
    manage_permissions: false,
    view_online_users: false,
    terminate_online_sessions: false,
    view_audit_log: false,
    clear_audit_log: false,
    backup_system: false,
    restore_backup: false,
    inspect_duplicate_files: false,
    cleanup_duplicate_files: false,
    page_system_settings: false,
    manage_system_settings: false,
    manage_legal_documents: false,
    manage_fail2ban: false,
    manage_system_totp: false,
    manage_smart_updates: false,
  },
  user: {
    page_home: true,
    page_calendar: true,
    export_calendar: true,
    page_cards: true,
    page_shows: true,
    view_private_live_board: true,
    view_dashboard: true,
    view_stats: true,
    view_server_status: false,
    clear_system_cache: false,
    view_report: true,
    view_report_compact: true,
    edit_compact_report: false,
    export_report: true,
    view_manage_events: true,
    create_event: true,
    edit_event: false,
    postpone_cancel_event: false,
    delete_event: false,
    send_line_event: false,
    view_old_events: true,
    manage_trash: false,
    restore_trash_event: false,
    purge_trash_event: false,
    page_persons: false,
    manage_persons: false,
    page_positions: false,
    manage_positions: false,
    page_signatures: false,
    manage_signatures: false,
    page_duty_status: false,
    manage_duty_status: false,
    page_ceremonial_teams: false,
    manage_ceremonial_teams: false,
    page_departments: false,
    page_chairman: false,
    page_dress: false,
    page_categories: false,
    manage_master_options: false,
    page_changelogs: true,
    manage_changelog: false,
    page_manual: true,
    manage_manual: false,
    manage_integrations: false,
    send_test_notification: false,
    manage_api_keys: false,
    manage_webhooks: false,
    edit_own_profile: true,
    use_totp_2fa: true,
    page_users: false,
    manage_users_permissions: false,
    manage_users_totp: false,
    page_permissions: false,
    manage_permissions: false,
    view_online_users: false,
    terminate_online_sessions: false,
    view_audit_log: false,
    clear_audit_log: false,
    backup_system: false,
    restore_backup: false,
    inspect_duplicate_files: false,
    cleanup_duplicate_files: false,
    page_system_settings: false,
    manage_system_settings: false,
    manage_legal_documents: false,
    manage_fail2ban: false,
    manage_system_totp: false,
    manage_smart_updates: false,
  },
};

const modulePermissionsRegistry = new Map<string, ModulePermissionDefinition[]>();

export function registerModulePermissions(
  moduleId: string,
  defs: ModulePermissionDefinition[]
): void {
  const cleanId = String(moduleId || '').trim().toLowerCase();
  if (!cleanId) return;
  const sanitized: ModulePermissionDefinition[] = [];
  const coreKeys = new Set<string>(PERMISSION_DEFINITIONS.map((d) => d.key));
  const seen = new Set<string>();
  for (const raw of defs || []) {
    const key = String(raw?.key || '').trim();
    if (!key || coreKeys.has(key) || seen.has(key)) continue;
    if (!/^[a-z][a-z0-9_]{2,63}$/.test(key)) continue;
    seen.add(key);
    sanitized.push({
      ...raw,
      key,
      moduleId: String(raw.moduleId || cleanId).trim() || cleanId,
      type: raw.type === 'page' ? 'page' : 'feature',
      riskLevel:
        raw.riskLevel === 'critical' || raw.riskLevel === 'elevated' ? raw.riskLevel : 'standard',
      parentPageKeys: Array.isArray(raw.parentPageKeys)
        ? raw.parentPageKeys.map((k) => String(k || '').trim()).filter(Boolean)
        : undefined,
      routes: Array.isArray(raw.routes)
        ? raw.routes.map((r) => String(r || '').trim()).filter(Boolean)
        : undefined,
    });
  }
  if (sanitized.length > 0) {
    modulePermissionsRegistry.set(cleanId, sanitized);
  } else {
    modulePermissionsRegistry.delete(cleanId);
  }
}

export function unregisterModulePermissions(moduleId: string): void {
  const cleanId = String(moduleId || '').trim().toLowerCase();
  if (!cleanId) return;
  modulePermissionsRegistry.delete(cleanId);
}

export function getRegisteredModulePermissionDefs(): ModulePermissionDefinition[] {
  const out: ModulePermissionDefinition[] = [];
  for (const list of modulePermissionsRegistry.values()) {
    for (const def of list) out.push(def);
  }
  return out;
}

export function getAllPermissionDefinitions(): AnyPermissionDefinition[] {
  return [...PERMISSION_DEFINITIONS, ...getRegisteredModulePermissionDefs()];
}

export function getPermissionDefinitionByKey(key: string): AnyPermissionDefinition | undefined {
  const core = (PERMISSION_DEFINITION_MAP as Record<string, PermissionDefinition | undefined>)[key];
  if (core) return core;
  for (const list of modulePermissionsRegistry.values()) {
    const found = list.find((d) => d.key === key);
    if (found) return found;
  }
  return undefined;
}

export function cloneDefaultRolePermissions(): RolePermissionsMap {
  const out: RolePermissionsMap = {
    admin: { ...DEFAULT_ROLE_PERMISSIONS.admin },
    editor: { ...DEFAULT_ROLE_PERMISSIONS.editor },
    user: { ...DEFAULT_ROLE_PERMISSIONS.user },
  };
  const roles: UserRole[] = ['admin', 'editor', 'user'];
  for (const def of getRegisteredModulePermissionDefs()) {
    for (const role of roles) {
      const target = out[role] as unknown as Record<string, boolean>;
      if (typeof def.defaults?.[role] === 'boolean') {
        target[def.key] = Boolean(def.defaults[role]);
      } else {
        target[def.key] = role === 'admin';
      }
    }
  }
  return out;
}

export function normalizeRolePermissions(
  raw?: Partial<Record<UserRole, Partial<Record<string, boolean>>>> | null
): RolePermissionsMap {
  const base = cloneDefaultRolePermissions();
  const roles: UserRole[] = ['admin', 'editor', 'user'];
  const allDefs = getAllPermissionDefinitions();
  for (const role of roles) {
    const incoming = raw?.[role] as Record<string, boolean | undefined> | undefined;
    const target = base[role] as unknown as Record<string, boolean>;
    if (incoming && typeof incoming === 'object') {
      for (const def of allDefs) {
        if (typeof incoming[def.key] === 'boolean') {
          target[def.key] = Boolean(incoming[def.key]);
        } else if (def.key === 'view_report_compact' && typeof incoming.view_report === 'boolean') {
          base[role].view_report_compact = Boolean(incoming.view_report);
        } else if (def.key === 'manage_api_keys') {
          base[role].manage_api_keys = role === 'admin' || role === 'editor';
        } else if (def.key === 'manage_webhooks' && typeof incoming.manage_api_keys === 'boolean') {
          base[role].manage_webhooks = Boolean(incoming.manage_api_keys);
        } else if (def.key === 'inspect_duplicate_files' && typeof incoming.backup_system === 'boolean') {
          base[role].inspect_duplicate_files = Boolean(incoming.backup_system);
        } else if (def.key === 'cleanup_duplicate_files' && typeof incoming.inspect_duplicate_files === 'boolean') {
          base[role].cleanup_duplicate_files = Boolean(incoming.inspect_duplicate_files);
        } else if (def.key === 'clear_system_cache' && typeof incoming.backup_system === 'boolean') {
          base[role].clear_system_cache = Boolean(incoming.backup_system);
        } else if (def.key === 'restore_backup' && typeof incoming.backup_system === 'boolean') {
          base[role].restore_backup = Boolean(incoming.backup_system);
        } else if (def.key === 'restore_trash_event' && typeof incoming.manage_trash === 'boolean') {
          base[role].restore_trash_event = Boolean(incoming.manage_trash);
        } else if (def.key === 'purge_trash_event' && typeof incoming.manage_trash === 'boolean') {
          base[role].purge_trash_event = Boolean(incoming.manage_trash);
        } else if (def.key === 'edit_compact_report' && typeof incoming.edit_event === 'boolean') {
          base[role].edit_compact_report = Boolean(incoming.edit_event);
        } else if (def.key === 'send_line_event' && typeof incoming.manage_integrations === 'boolean') {
          base[role].send_line_event =
            role === 'editor'
              ? Boolean(incoming.manage_integrations) || DEFAULT_ROLE_PERMISSIONS.editor.send_line_event
              : Boolean(incoming.manage_integrations);
        } else if (def.key === 'terminate_online_sessions' && typeof incoming.manage_users_permissions === 'boolean') {
          base[role].terminate_online_sessions = Boolean(incoming.manage_users_permissions);
        } else if (
          (def.key === 'manage_manual' || def.key === 'manage_legal_documents' || def.key === 'manage_fail2ban') &&
          typeof incoming.manage_system_settings === 'boolean'
        ) {
          base[role][def.key] = Boolean(incoming.manage_system_settings);
        } else if (
          (def.key === 'page_persons' || def.key === 'page_positions' || def.key === 'manage_positions') &&
          typeof incoming.manage_persons === 'boolean'
        ) {
          base[role][def.key] = Boolean(incoming.manage_persons);
        } else if (def.key === 'page_duty_status' && typeof incoming.manage_duty_status === 'boolean') {
          base[role].page_duty_status = Boolean(incoming.manage_duty_status);
        } else if (def.key === 'page_ceremonial_teams' && typeof incoming.manage_ceremonial_teams === 'boolean') {
          base[role].page_ceremonial_teams = Boolean(incoming.manage_ceremonial_teams);
        } else if (
          (def.key === 'page_departments' ||
            def.key === 'page_chairman' ||
            def.key === 'page_dress' ||
            def.key === 'page_categories') &&
          typeof incoming.manage_master_options === 'boolean'
        ) {
          base[role][def.key] = Boolean(incoming.manage_master_options);
        } else if (
          (def.key === 'page_users' || def.key === 'page_permissions' || def.key === 'manage_permissions') &&
          typeof incoming.manage_users_permissions === 'boolean'
        ) {
          base[role][def.key] = Boolean(incoming.manage_users_permissions);
        } else if (def.key === 'page_system_settings') {
          base[role].page_system_settings = Boolean(
            incoming.manage_system_settings ||
              incoming.manage_legal_documents ||
              incoming.manage_fail2ban ||
              incoming.manage_system_totp
          );
        } else if (def.key === 'saraban_view_secret' && typeof incoming.saraban_edit_doc === 'boolean') {
          target.saraban_view_secret = Boolean(incoming.saraban_edit_doc);
        } else if (def.key === 'saraban_manage_recycle' && typeof incoming.saraban_delete_doc === 'boolean') {
          target.saraban_manage_recycle = Boolean(incoming.saraban_delete_doc);
        } else if (def.key === 'saraban_export_csv' && typeof incoming.page_saraban === 'boolean') {
          target.saraban_export_csv = Boolean(incoming.page_saraban);
        } else if (def.key === 'saraban_reserve_numbers' && typeof incoming.saraban_create_doc === 'boolean') {
          target.saraban_reserve_numbers = Boolean(incoming.saraban_create_doc);
        } else if (def.key === 'saraban_manage_reservations' && typeof incoming.saraban_manage_settings === 'boolean') {
          target.saraban_manage_reservations = Boolean(incoming.saraban_manage_settings);
        } else if (
          def.key === 'saraban_manage_workflow' &&
          (typeof incoming.saraban_create_doc === 'boolean' || typeof incoming.saraban_edit_doc === 'boolean')
        ) {
          target.saraban_manage_workflow = Boolean(incoming.saraban_create_doc || incoming.saraban_edit_doc);
        } else if (def.key === 'saraban_delete_workflow' && typeof incoming.saraban_delete_doc === 'boolean') {
          target.saraban_delete_workflow = Boolean(incoming.saraban_delete_doc);
        } else if (def.key === 'saraban_manage_workflow_rules' && typeof incoming.saraban_manage_settings === 'boolean') {
          target.saraban_manage_workflow_rules = Boolean(incoming.saraban_manage_settings);
        } else if (
          def.key === 'page_home' ||
          def.key === 'page_calendar' ||
          def.key === 'page_cards' ||
          def.key === 'page_shows' ||
          def.key === 'page_changelogs' ||
          def.key === 'page_manual'
        ) {
          base[role][def.key] = true;
        }
      }
    }
  }

  // Enforce Admin lock (prevent self-lockout from permission console) and Admin-only locks
  for (const def of allDefs) {
    if (def.lockAdminTrue) {
      (base.admin as unknown as Record<string, boolean>)[def.key] = true;
    }
    if (def.adminOnly) {
      (base.admin as unknown as Record<string, boolean>)[def.key] = true;
      (base.editor as unknown as Record<string, boolean>)[def.key] = false;
      (base.user as unknown as Record<string, boolean>)[def.key] = false;
    }
  }
  return base;
}

/**
 * Evaluates effective permission for a single key on a role,
 * enforcing dual-layer dependency: page-scoped features require at least
 * one parent Page Permission to be enabled for that role.
 */
export function evaluateEffectivePermission(
  rolePerms: Record<string, boolean> | undefined | null,
  permKey: AnyPermissionKey
): boolean {
  if (!rolePerms) return false;
  if (!rolePerms[permKey]) return false;
  const def = getPermissionDefinitionByKey(permKey);
  if (def && def.type === 'feature' && Array.isArray(def.parentPageKeys) && def.parentPageKeys.length > 0) {
    return def.parentPageKeys.some((parentKey) => Boolean(rolePerms[parentKey]));
  }
  return true;
}

export function resolveEffectiveRolePermissions(
  rolePerms: Record<string, boolean> | undefined | null
): Record<PermissionKey, boolean> {
  const out: Record<string, boolean> = {};
  for (const def of getAllPermissionDefinitions()) {
    out[def.key] = evaluateEffectivePermission(rolePerms, def.key);
  }
  return out as Record<PermissionKey, boolean>;
}

export interface PermissionModuleGroup {
  moduleId: string;
  category: string;
  categoryIcon: string;
  pages: AnyPermissionDefinition[];
  features: AnyPermissionDefinition[];
  allItems: AnyPermissionDefinition[];
}

export function getGroupedPermissionModules(): PermissionModuleGroup[] {
  const map = new Map<string, PermissionModuleGroup>();
  for (const def of getAllPermissionDefinitions()) {
    let group = map.get(def.moduleId);
    if (!group) {
      group = {
        moduleId: def.moduleId,
        category: def.category,
        categoryIcon: def.categoryIcon,
        pages: [],
        features: [],
        allItems: [],
      };
      map.set(def.moduleId, group);
    }
    group.allItems.push(def);
    if (def.type === 'page') group.pages.push(def);
    else group.features.push(def);
  }
  return Array.from(map.values());
}
