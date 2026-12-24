import fs from 'fs';
import path from 'path';

export const SARABAN_ONLY_COLLECTIONS = [
  'workflow_templates',
  'workflow_instances',
  'folders',
  'numbering_rules',
  'custom_numbering',
  'file_codes',
  'reserved_numbers',
  'scheduled_reservations',
  'inbox_documents',
  'outbox_documents',
  'circular_documents',
  'internal_documents',
  'admin_documents',
  'department_receives',
  'document_tracking',
  'document_versions',
  'organizations',
  'recycle_bin',
  'user_favorites',
  'document_reads',
  'project_summaries',
  'infographics',
  'announcements',
  'saraban_settings',
];

export const SARABAN_ONLY_MYSQL_TABLES = [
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
];

const SARABAN_TABLE_MAP = {
  inbox: 'inbox_documents',
  outbox: 'outbox_documents',
  admin_docs: 'admin_documents',
  circular: 'circular_documents',
  internal: 'internal_documents',
};

const SARABAN_COLUMN_MIGRATIONS = [
  { table: 'numbering_rules', column: 'year', sql: 'ALTER TABLE `numbering_rules` ADD COLUMN `year` VARCHAR(20) NULL' },
  { table: 'numbering_rules', column: 'startSeq', sql: 'ALTER TABLE `numbering_rules` ADD COLUMN `startSeq` INT DEFAULT 1' },
  { table: 'custom_numbering', column: 'startSeq', sql: 'ALTER TABLE `custom_numbering` ADD COLUMN `startSeq` INT DEFAULT 1' },
  { table: 'document_versions', column: 'id', op: 'modify', sql: 'ALTER TABLE `document_versions` MODIFY COLUMN `id` VARCHAR(255) NOT NULL' },
  { table: 'document_versions', column: 'docType', sql: 'ALTER TABLE `document_versions` ADD COLUMN `docType` VARCHAR(100) NULL' },
  { table: 'document_versions', column: 'title', sql: 'ALTER TABLE `document_versions` ADD COLUMN `title` TEXT NULL' },
  { table: 'document_versions', column: 'docNumber', sql: 'ALTER TABLE `document_versions` ADD COLUMN `docNumber` VARCHAR(255) NULL' },
  { table: 'document_versions', column: 'from', sql: 'ALTER TABLE `document_versions` ADD COLUMN `from` TEXT NULL' },
  { table: 'document_versions', column: 'to', sql: 'ALTER TABLE `document_versions` ADD COLUMN `to` TEXT NULL' },
  { table: 'document_versions', column: 'department', sql: 'ALTER TABLE `document_versions` ADD COLUMN `department` VARCHAR(255) NULL' },
  { table: 'document_versions', column: 'assignee', sql: 'ALTER TABLE `document_versions` ADD COLUMN `assignee` VARCHAR(255) NULL' },
  { table: 'document_versions', column: 'priority', sql: 'ALTER TABLE `document_versions` ADD COLUMN `priority` VARCHAR(50) NULL' },
  { table: 'document_versions', column: 'secrecy', sql: 'ALTER TABLE `document_versions` ADD COLUMN `secrecy` VARCHAR(50) NULL' },
  { table: 'document_versions', column: 'note', sql: 'ALTER TABLE `document_versions` ADD COLUMN `note` LONGTEXT NULL' },
  { table: 'document_versions', column: 'attachments', sql: 'ALTER TABLE `document_versions` ADD COLUMN `attachments` LONGTEXT NULL' },
  { table: 'inbox_documents', column: 'secrecy', sql: "ALTER TABLE `inbox_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ'" },
  { table: 'outbox_documents', column: 'secrecy', sql: "ALTER TABLE `outbox_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ'" },
  { table: 'circular_documents', column: 'secrecy', sql: "ALTER TABLE `circular_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ'" },
  { table: 'internal_documents', column: 'secrecy', sql: "ALTER TABLE `internal_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ'" },
  { table: 'admin_documents', column: 'secrecy', sql: "ALTER TABLE `admin_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ'" },
  { table: 'outbox_documents', column: 'category', sql: 'ALTER TABLE `outbox_documents` ADD COLUMN `category` VARCHAR(50) NULL' },
  { table: 'outbox_documents', column: 'isCircular', sql: 'ALTER TABLE `outbox_documents` ADD COLUMN `isCircular` TINYINT(1) DEFAULT 0' },
  { table: 'internal_documents', column: 'category', sql: 'ALTER TABLE `internal_documents` ADD COLUMN `category` VARCHAR(50) NULL' },
  { table: 'internal_documents', column: 'isCircular', sql: 'ALTER TABLE `internal_documents` ADD COLUMN `isCircular` TINYINT(1) DEFAULT 0' },
  { table: 'inbox_documents', column: 'createdBy', sql: 'ALTER TABLE `inbox_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL' },
  { table: 'inbox_documents', column: 'updatedBy', sql: 'ALTER TABLE `inbox_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL' },
  { table: 'inbox_documents', column: 'updatedAt', sql: 'ALTER TABLE `inbox_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL' },
  { table: 'outbox_documents', column: 'createdBy', sql: 'ALTER TABLE `outbox_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL' },
  { table: 'outbox_documents', column: 'updatedBy', sql: 'ALTER TABLE `outbox_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL' },
  { table: 'outbox_documents', column: 'updatedAt', sql: 'ALTER TABLE `outbox_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL' },
  { table: 'internal_documents', column: 'createdBy', sql: 'ALTER TABLE `internal_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL' },
  { table: 'internal_documents', column: 'updatedBy', sql: 'ALTER TABLE `internal_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL' },
  { table: 'internal_documents', column: 'updatedAt', sql: 'ALTER TABLE `internal_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL' },
  { table: 'admin_documents', column: 'createdBy', sql: 'ALTER TABLE `admin_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL' },
  { table: 'admin_documents', column: 'updatedBy', sql: 'ALTER TABLE `admin_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL' },
  { table: 'admin_documents', column: 'updatedAt', sql: 'ALTER TABLE `admin_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL' },
  { table: 'circular_documents', column: 'createdBy', sql: 'ALTER TABLE `circular_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL' },
  { table: 'circular_documents', column: 'updatedBy', sql: 'ALTER TABLE `circular_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL' },
  { table: 'circular_documents', column: 'updatedAt', sql: 'ALTER TABLE `circular_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL' },
];

const SARABAN_INDEX_MIGRATIONS = [
  { table: 'document_versions', index: 'idx_dv_docId', sql: 'CREATE INDEX `idx_dv_docId` ON `document_versions` (`docId`)' },
  { table: 'recycle_bin', index: 'idx_recycle_doc_id', sql: 'CREATE INDEX `idx_recycle_doc_id` ON `recycle_bin` (`docId`)' },
  { table: 'user_favorites', index: 'idx_fav_user', sql: 'CREATE INDEX `idx_fav_user` ON `user_favorites` (`username`)' },
  { table: 'workflow_instances', index: 'idx_wf_status', sql: 'CREATE INDEX `idx_wf_status` ON `workflow_instances` (`status`)' },
  { table: 'workflow_instances', index: 'idx_wf_docId', sql: 'CREATE INDEX `idx_wf_docId` ON `workflow_instances` (`docId`)' },
  { table: 'workflow_instances', index: 'idx_wf_dept', sql: 'CREATE INDEX `idx_wf_dept` ON `workflow_instances` (`department`)' },
];

export function isValidSarabanDocTab(v) {
  return Object.prototype.hasOwnProperty.call(SARABAN_TABLE_MAP, String(v || '').trim());
}

export function isSecretSecrecy(val) {
  const s = String(val || 'ปกติ').trim();
  return s !== '' && s !== 'ปกติ';
}

export function getDefaultThaiYear() {
  return String(new Date().getFullYear() + 543);
}

export function normalizeThaiYear(val, fallback) {
  const raw = String(val ?? '').trim();
  const num = Number(raw);
  if (/^\d{4}$/.test(raw) && Number.isInteger(num) && num >= 2500 && num <= 2700) {
    return raw;
  }
  return fallback !== undefined ? String(fallback) : getDefaultThaiYear();
}

const SARABAN_SETTINGS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS \`saraban_settings\` (
  \`settingKey\` VARCHAR(100) PRIMARY KEY,
  \`settingValue\` LONGTEXT,
  \`updatedBy\` VARCHAR(255),
  \`updatedAt\` VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

function safeJsonParse(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  try {
    return JSON.parse(trimmed);
  } catch {
    return fallback;
  }
}

function makeShortId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const WORKFLOW_CAT_ALIAS_MAP = {
  inbox: ['inbox', 'หนังสือรับ', 'ทะเบียนหนังสือรับ'],
  outbox: ['outbox', 'หนังสือส่ง', 'หนังสือภายนอก', 'ทะเบียนหนังสือส่ง'],
  internal: ['internal', 'memo', 'บันทึกข้อความ', 'หนังสือภายใน', 'ทะเบียนบันทึกข้อความ'],
  order: ['order', 'orders', 'คำสั่ง', 'ทะเบียนคำสั่ง', 'admin_docs'],
  announcement: ['announcement', 'announcements', 'ประกาศ', 'ทะเบียนประกาศ', 'admin_docs'],
  certificate: ['certificate', 'certificates', 'หนังสือรับรอง', 'ทะเบียนหนังสือรับรอง', 'admin_docs'],
  circular: ['circular', 'หนังสือเวียน', 'outbox'],
  admin_docs: ['admin_docs', 'order', 'announcement', 'certificate', 'คำสั่ง', 'ประกาศ', 'หนังสือรับรอง'],
};

const WORKFLOW_DONE_STATUSES = new Set(['completed', 'archived', 'done', 'ดำเนินการแล้ว', 'เสร็จสิ้น', 'จัดเก็บแล้ว']);

const STANDARD_THAI_SARABAN_WF_TEMPLATES = [
  {
    id: 'std_wf_inbox_normal',
    name: 'หนังสือรับทั่วไป (ชั้นความเร็วปกติ)',
    category: 'inbox',
    defaultPriority: 'ปกติ',
    description: 'ตามระเบียบสำนักนายกรัฐมนตรี ว่าด้วยงานสารบรรณฯ ข้อ 38–42 (ลงรับ คัดแยก เกษียณหนังสือ เสนอสั่งการ ปฏิบัติและจัดเก็บ)',
    steps: [
      { name: 'ลงทะเบียนรับและประทับตรารับหนังสือ', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 4 },
      { name: 'คัดแยกและส่งเรื่องให้กลุ่ม/ฝ่ายที่รับผิดชอบ', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 4 },
      { name: 'ตรวจสอบและเสนอความเห็น (เกษียณหนังสือ)', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 16 },
      { name: 'เสนอหัวหน้าส่วนราชการพิจารณา/สั่งการ', role: 'ผู้บริหาร', department: '', slaHours: 24 },
      { name: 'ปฏิบัติตามคำสั่งการและรายงานผล', role: 'ผู้รับผิดชอบ', department: '', slaHours: 48 },
      { name: 'จัดเก็บเข้าแฟ้มเรื่องและลงบันทึกปิดเรื่อง', role: 'เจ้าหน้าที่สารบรรณ/ผู้รับผิดชอบ', department: '', slaHours: 8 },
    ],
  },
  {
    id: 'std_wf_inbox_urgent',
    name: 'หนังสือรับ — ด่วน (เร่งรัดกว่าปกติ)',
    category: 'inbox',
    defaultPriority: 'ด่วน',
    description: 'ตามระเบียบฯ ข้อ 27(3) และ 38–42 สำหรับหนังสือที่ต้องปฏิบัติโดยเร็วกว่าปกติ',
    steps: [
      { name: 'ลงทะเบียนรับและคัดแยกเร่งด่วน', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 2 },
      { name: 'เสนอหัวหน้ากลุ่ม/ฝ่ายพิจารณา', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 6 },
      { name: 'เสนอผู้บริหารสั่งการ', role: 'ผู้บริหาร', department: '', slaHours: 12 },
      { name: 'ดำเนินการ รายงานผล และจัดเก็บ', role: 'ผู้รับผิดชอบ', department: '', slaHours: 16 },
    ],
  },
  {
    id: 'std_wf_inbox_very_urgent',
    name: 'หนังสือรับ — ด่วนมาก (ปฏิบัติโดยเร็ว)',
    category: 'inbox',
    defaultPriority: 'ด่วนมาก',
    description: 'ตามระเบียบฯ ข้อ 27(2) และ 38–42 สำหรับหนังสือที่ต้องปฏิบัติโดยเร็ว',
    steps: [
      { name: 'ลงทะเบียนรับและแจ้งผู้เกี่ยวข้องทันที', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 1 },
      { name: 'เสนอหัวหน้าฝ่าย/ผู้บริหารพิจารณา', role: 'ผู้บริหาร', department: '', slaHours: 6 },
      { name: 'ดำเนินการตามสั่งการและรายงานผล', role: 'ผู้รับผิดชอบ', department: '', slaHours: 12 },
      { name: 'จัดเก็บเข้าแฟ้มและปิดเรื่อง', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 5 },
    ],
  },
  {
    id: 'std_wf_inbox_most_urgent',
    name: 'หนังสือรับ — ด่วนที่สุด (ปฏิบัติในทันที)',
    category: 'inbox',
    defaultPriority: 'ด่วนที่สุด',
    description: 'ตามระเบียบฯ ข้อ 27(1) และ 38–42 สำหรับหนังสือที่ต้องปฏิบัติในทันทีที่ได้รับหนังสือนั้น',
    steps: [
      { name: 'ลงทะเบียนรับทันทีและประสานงานด่วน', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 1 },
      { name: 'เสนอผู้บริหารสั่งการทันที', role: 'ผู้บริหาร', department: '', slaHours: 2 },
      { name: 'ปฏิบัติตามคำสั่งการและรายงานผลด่วน', role: 'ผู้รับผิดชอบ', department: '', slaHours: 4 },
      { name: 'บันทึกปิดเรื่องและจัดเก็บสำเนา', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 1 },
    ],
  },
  {
    id: 'std_wf_outbox_normal',
    name: 'หนังสือส่ง / หนังสือภายนอก (มาตรฐาน)',
    category: 'outbox',
    defaultPriority: 'all',
    description: 'ตามระเบียบฯ ข้อ 11, 20 และ 44–50 (ยกร่าง ตรวจทาน ลงนาม ลงเลขส่ง ส่งออก และเก็บสำเนาคู่ฉบับ)',
    steps: [
      { name: 'ยกร่างและพิมพ์หนังสือภายนอก', role: 'ผู้รับผิดชอบ', department: '', slaHours: 8 },
      { name: 'ตรวจทานความถูกต้องและรูปแบบหนังสือ', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 12 },
      { name: 'เสนอผู้มีอำนาจลงนาม', role: 'ผู้บริหาร', department: '', slaHours: 24 },
      { name: 'ลงเลขทะเบียนส่ง ประทับตรา และส่งออก', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 4 },
      { name: 'เก็บสำเนาคู่ฉบับเข้าแฟ้มหนังสือส่ง', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 4 },
    ],
  },
  {
    id: 'std_wf_outbox_most_urgent',
    name: 'หนังสือส่งเร่งด่วน — ด่วนที่สุด',
    category: 'outbox',
    defaultPriority: 'ด่วนที่สุด',
    description: 'ตามระเบียบฯ ข้อ 27(1), 44–50 และฉบับที่ 4 พ.ศ. 2564 (ออกเลขและส่งทันทีทางระบบสารบรรณอิเล็กทรอนิกส์)',
    steps: [
      { name: 'ยกร่างและตรวจทานเร่งด่วน', role: 'ผู้รับผิดชอบ / หัวหน้าฝ่าย', department: '', slaHours: 2 },
      { name: 'เสนอผู้มีอำนาจลงนามทันที', role: 'ผู้บริหาร', department: '', slaHours: 2 },
      { name: 'ออกเลขทะเบียนส่งและส่งทางระบบอิเล็กทรอนิกส์ทันที', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 1 },
      { name: 'ยืนยันการรับปลายทางและเก็บสำเนาคู่ฉบับ', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 1 },
    ],
  },
  {
    id: 'std_wf_internal_normal',
    name: 'บันทึกข้อความ / หนังสือภายใน',
    category: 'internal',
    defaultPriority: 'all',
    description: 'ตามระเบียบฯ ข้อ 12 สำหรับการติดต่อราชการภายในส่วนราชการเดียวกัน',
    steps: [
      { name: 'จัดทำบันทึกข้อความและแนบเอกสารประกอบ', role: 'ผู้รับผิดชอบ', department: '', slaHours: 4 },
      { name: 'หัวหน้ากลุ่ม/ฝ่ายกลั่นกรองและเสนอความเห็น', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 8 },
      { name: 'ผู้บริหารพิจารณาอนุมัติ/สั่งการ', role: 'ผู้บริหาร', department: '', slaHours: 16 },
      { name: 'แจ้งเวียนผู้เกี่ยวข้องและจัดเก็บ', role: 'เจ้าหน้าที่สารบรรณ/ผู้รับผิดชอบ', department: '', slaHours: 4 },
    ],
  },
  {
    id: 'std_wf_order_std',
    name: 'คำสั่ง (มาตรฐานงานสารบรรณ)',
    category: 'order',
    defaultPriority: 'all',
    description: 'ตามระเบียบฯ ข้อ 17–18 และ 22 สำหรับการออกคำสั่ง ลงทะเบียน และแจ้งเวียนปฏิบัติ',
    steps: [
      { name: 'ยกร่างคำสั่งและตรวจสอบข้อระเบียบ/กฎหมาย', role: 'ผู้รับผิดชอบ', department: '', slaHours: 12 },
      { name: 'กลั่นกรองร่างคำสั่งโดยหัวหน้ากลุ่ม/ฝ่าย', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 12 },
      { name: 'เสนอผู้มีอำนาจลงนามคำสั่ง', role: 'ผู้บริหาร', department: '', slaHours: 24 },
      { name: 'ออกเลขทะเบียนคำสั่ง แจ้งเวียนผู้มีรายชื่อ และจัดเก็บต้นฉบับ', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 8 },
    ],
  },
  {
    id: 'std_wf_announcement_std',
    name: 'ประกาศ (มาตรฐานงานสารบรรณ)',
    category: 'announcement',
    defaultPriority: 'all',
    description: 'ตามระเบียบฯ ข้อ 19 และ 23 สำหรับการออกประกาศ เผยแพร่ และจัดเก็บต้นฉบับ',
    steps: [
      { name: 'ยกร่างประกาศและตรวจสอบความถูกต้อง', role: 'ผู้รับผิดชอบ', department: '', slaHours: 8 },
      { name: 'หัวหน้ากลุ่ม/ฝ่ายตรวจทานเนื้อหา', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 8 },
      { name: 'เสนอผู้มีอำนาจลงนามประกาศ', role: 'ผู้บริหาร', department: '', slaHours: 16 },
      { name: 'ออกเลขทะเบียนประกาศ เผยแพร่/ปิดประกาศ และจัดเก็บต้นฉบับ', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 8 },
    ],
  },
  {
    id: 'std_wf_certificate_std',
    name: 'หนังสือรับรอง (มาตรฐานงานสารบรรณ)',
    category: 'certificate',
    defaultPriority: 'all',
    description: 'ตามระเบียบฯ ข้อ 20 สำหรับการออกหนังสือรับรองและเก็บสำเนาคู่ฉบับ',
    steps: [
      { name: 'รับคำร้องและตรวจสอบข้อมูล/หลักฐานอ้างอิง', role: 'เจ้าหน้าที่ผู้รับผิดชอบ', department: '', slaHours: 4 },
      { name: 'ยกร่างหนังสือรับรองและตรวจทาน', role: 'หัวหน้ากลุ่ม/ฝ่าย', department: '', slaHours: 8 },
      { name: 'เสนอผู้มีอำนาจลงนาม', role: 'ผู้บริหาร', department: '', slaHours: 16 },
      { name: 'ลงเลขทะเบียน ส่งมอบหนังสือรับรอง และเก็บสำเนาคู่ฉบับ', role: 'เจ้าหน้าที่สารบรรณกลาง', department: '', slaHours: 4 },
    ],
  },
];

export function buildStandardSarabanNumberingRules(thaiYearOverride) {
  const thaiYear = String(thaiYearOverride || (new Date().getFullYear() + 543)).trim();
  return [
    {
      id: 1,
      ruleName: 'หนังสือรับ',
      department: '',
      divisionCode: '',
      docType: 'หนังสือรับ',
      prefixPattern: '',
      suffixPattern: '{seq}',
      numberFormat: '{seq}',
      runningScope: 'global',
      currentSeq: 0,
      startSeq: 1,
      year: thaiYear,
      resetFrequency: 'yearly',
      isActive: true,
      description: 'เลขทะเบียนรับหนังสือมาตรฐาน ({seq})',
    },
    {
      id: 2,
      ruleName: 'หนังสือส่ง',
      department: '',
      divisionCode: '0021',
      docType: 'หนังสือส่ง',
      prefixPattern: 'รย 0021',
      suffixPattern: '/{seq}',
      numberFormat: '{prefix}/{seq}',
      runningScope: 'global',
      currentSeq: 0,
      startSeq: 1,
      year: thaiYear,
      resetFrequency: 'yearly',
      isActive: true,
      description: 'เลขทะเบียนหนังสือส่งภายนอกมาตรฐาน (รย 0021/{seq})',
    },
    {
      id: 3,
      ruleName: 'หนังสือภายใน-บันทึกข้อความ',
      department: '',
      divisionCode: '0021.06',
      docType: 'หนังสือภายใน',
      prefixPattern: 'รย 0021.06',
      suffixPattern: '/{seq}',
      numberFormat: '{prefix}/{seq}',
      runningScope: 'global',
      currentSeq: 0,
      startSeq: 1,
      year: thaiYear,
      resetFrequency: 'yearly',
      isActive: true,
      description: 'เลขทะเบียนหนังสือภายใน / บันทึกข้อความมาตรฐาน (รย 0021.06/{seq})',
    },
    {
      id: 4,
      ruleName: 'คำสั่ง สนง.ปภ.รย',
      department: '',
      divisionCode: 'สนง.ปภ.รย',
      docType: 'คำสั่ง',
      prefixPattern: 'สนง.ปภ.รย',
      suffixPattern: ' ที่ {seq}/{year}',
      numberFormat: '{prefix} ที่ {seq}/{year}',
      runningScope: 'global',
      currentSeq: 0,
      startSeq: 1,
      year: thaiYear,
      resetFrequency: 'yearly',
      isActive: true,
      description: 'เลขทะเบียนคำสั่งมาตรฐาน (สนง.ปภ.รย ที่ {seq}/{year})',
    },
    {
      id: 5,
      ruleName: 'หนังสือรับรอง',
      department: '',
      divisionCode: '',
      docType: 'หนังสือรับรอง',
      prefixPattern: 'หนังสือรับรอง',
      suffixPattern: ' ที่ {seq}/{year}',
      numberFormat: '{prefix} ที่ {seq}/{year}',
      runningScope: 'global',
      currentSeq: 0,
      startSeq: 1,
      year: thaiYear,
      resetFrequency: 'yearly',
      isActive: true,
      description: 'เลขทะเบียนหนังสือรับรองมาตรฐาน (หนังสือรับรอง ที่ {seq}/{year})',
    },
    {
      id: 6,
      ruleName: 'ประกาศ สนง.ปภ.รย',
      department: '',
      divisionCode: 'สนง.ปภ.รย',
      docType: 'ประกาศ',
      prefixPattern: 'ประกาศ สนง.ปภ.รย',
      suffixPattern: ' ที่{seq}/{year}',
      numberFormat: '{prefix} ที่{seq}/{year}',
      runningScope: 'global',
      currentSeq: 0,
      startSeq: 1,
      year: thaiYear,
      resetFrequency: 'yearly',
      isActive: true,
      description: 'เลขทะเบียนประกาศมาตรฐาน (ประกาศ สนง.ปภ.รย ที่{seq}/{year})',
    },
  ];
}

function sanitizeWorkflowSteps(raw) {
  const arr = Array.isArray(raw) ? raw : safeJsonParse(raw, []);
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s, idx) => {
      if (!s || typeof s !== 'object') return null;
      const name = String(s.name || s.title || s.label || '').trim();
      if (!name) return null;
      const slaRaw = Number(s.slaHours ?? s.sla_hours ?? s.hours ?? 24);
      const slaHours = Number.isFinite(slaRaw) && slaRaw > 0 ? Math.min(8760, Math.round(slaRaw)) : 24;
      return {
        name: name.slice(0, 200),
        role: String(s.role || s.position || '').trim().slice(0, 160),
        department: String(s.department || '').trim().slice(0, 160),
        slaHours,
        order: idx + 1,
      };
    })
    .filter(Boolean);
}

function normalizeWorkflowTemplate(row) {
  return {
    id: String(row?.id || ''),
    name: String(row?.name || '').trim(),
    description: String(row?.description || '').trim(),
    category: String(row?.category || 'all').trim() || 'all',
    defaultPriority: String(row?.defaultPriority || 'all').trim() || 'all',
    steps: sanitizeWorkflowSteps(row?.steps),
    createdAt: String(row?.createdAt || ''),
  };
}

function computeWorkflowSlaStatus(wf, nowMs = Date.now()) {
  const st = String(wf?.status || 'active').toLowerCase();
  if (st === 'completed' || st === 'done') return 'COMPLETED';
  if (st === 'cancelled' || st === 'canceled') return 'CANCELLED';

  const steps = Array.isArray(wf?.steps) ? wf.steps : [];
  const curIdx = Math.max(0, Number(wf?.currentStepIndex || 0));
  const curStep = steps[curIdx] || null;
  const dueStr = String((curStep && curStep.dueAt) || wf?.dueAt || '');
  const dueMs = dueStr ? Date.parse(dueStr) : NaN;
  const overallDueMs = wf?.dueAt ? Date.parse(String(wf.dueAt)) : NaN;

  if (Number.isFinite(overallDueMs) && nowMs > overallDueMs) return 'OVERDUE';
  if (Number.isFinite(dueMs) && nowMs > dueMs) return 'OVERDUE';

  const effectiveDue = (Number.isFinite(dueMs) && Number.isFinite(overallDueMs))
    ? Math.min(dueMs, overallDueMs)
    : (Number.isFinite(dueMs) ? dueMs : overallDueMs);
  if (Number.isFinite(effectiveDue)) {
    const startStr = String((curStep && curStep.startedAt) || wf?.startedAt || '');
    const startMs = startStr ? Date.parse(startStr) : NaN;
    const totalMs = Number.isFinite(startMs) && effectiveDue > startMs ? effectiveDue - startMs : 24 * 3600000;
    const remainingMs = effectiveDue - nowMs;
    const warnThreshold = Math.max(2 * 3600000, Math.min(24 * 3600000, totalMs * 0.25));
    if (remainingMs <= warnThreshold) return 'WARNING';
  }
  return 'NORMAL';
}

function normalizeWorkflowInstance(row) {
  const stepsRaw = safeJsonParse(row?.steps, []);
  const steps = Array.isArray(stepsRaw) ? stepsRaw : [];
  const base = {
    id: String(row?.id || ''),
    docId: String(row?.docId || ''),
    docTitle: String(row?.docTitle || ''),
    docNumber: String(row?.docNumber || ''),
    docType: String(row?.docType || 'inbox'),
    templateId: String(row?.templateId || ''),
    templateName: String(row?.templateName || ''),
    currentStepIndex: Math.max(0, Number(row?.currentStepIndex || 0)),
    status: String(row?.status || 'active'),
    startedAt: String(row?.startedAt || ''),
    dueAt: String(row?.dueAt || ''),
    completedAt: String(row?.completedAt || ''),
    department: String(row?.department || ''),
    assignee: String(row?.assignee || ''),
    priority: String(row?.priority || 'ปกติ'),
    steps,
    lastEscalatedAt: String(row?.lastEscalatedAt || ''),
    escalationsCount: Math.max(0, Number(row?.escalationsCount || 0)),
  };
  return {
    ...base,
    slaStatus: computeWorkflowSlaStatus(base),
  };
}

function resolveDocWorkflowKey(docType, category) {
  if (docType === 'admin_docs') return String(category || 'order').toLowerCase();
  return String(docType || 'inbox').toLowerCase();
}

function matchWorkflowTemplateForDoc(templates, docType, doc) {
  const list = Array.isArray(templates) ? templates.map(normalizeWorkflowTemplate).filter((t) => t.name && t.steps.length > 0) : [];
  if (list.length === 0) return null;
  const docKey = resolveDocWorkflowKey(docType, doc?.category);
  const docPriority = String(doc?.priority || 'ปกติ').trim();
  const docDept = String(doc?.department || '').trim().toLowerCase();

  let best = null;
  let bestScore = -1;
  for (const tpl of list) {
    const cat = String(tpl.category || 'all').trim().toLowerCase();
    let score = 0;
    if (cat === docKey) {
      score += 50;
    } else if (WORKFLOW_CAT_ALIAS_MAP[docKey] && WORKFLOW_CAT_ALIAS_MAP[docKey].some((a) => a.toLowerCase() === cat)) {
      score += cat === 'admin_docs' ? 30 : 45;
    } else if (cat === 'all' || cat === '' || cat === 'ทั้งหมด') {
      score += 10;
    } else {
      continue;
    }

    const p = String(tpl.defaultPriority || 'all').trim().toLowerCase();
    if (p === docPriority.toLowerCase()) score += 25;
    else if (p === 'all' || p === '' || p === 'ทั้งหมด') score += 5;
    else continue;

    if (docDept && tpl.steps.some((s) => String(s.department || '').trim().toLowerCase() === docDept)) {
      score += 10;
    }

    if (score > bestScore) {
      bestScore = score;
      best = tpl;
    }
  }
  return best;
}

function buildWorkflowInstanceRecord(doc, docType, tpl, opts = {}) {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const tplSteps = sanitizeWorkflowSteps(tpl?.steps);
  if (tplSteps.length === 0) return null;
  const totalSlaHours = tplSteps.reduce((sum, s) => sum + (Number(s.slaHours) || 24), 0);
  const overallDueIso = new Date(nowMs + totalSlaHours * 3600000).toISOString();
  const firstStep = tplSteps[0];
  const note = String(opts.note || '').trim();
  const runtimeSteps = tplSteps.map((s, idx) => ({
    name: s.name,
    role: s.role,
    department: s.department,
    slaHours: s.slaHours,
    status: idx === 0 ? 'active' : 'pending',
    startedAt: idx === 0 ? nowIso : '',
    dueAt: idx === 0 ? new Date(nowMs + s.slaHours * 3600000).toISOString() : '',
    completedAt: '',
    completedBy: '',
    note: idx === 0 ? note : '',
  }));
  const instance = {
    id: makeShortId('wf'),
    docId: String(doc.id || ''),
    docTitle: String(doc.title || 'ไม่ระบุเรื่อง'),
    docNumber: String(doc.docNumber || doc.receiveNumber || ''),
    docType: String(docType || doc.docType || 'inbox'),
    templateId: String(tpl.id || ''),
    templateName: String(tpl.name || ''),
    currentStepIndex: 0,
    status: 'active',
    startedAt: nowIso,
    dueAt: overallDueIso,
    completedAt: '',
    department: String(doc.department || firstStep.department || ''),
    assignee: String(doc.assignee || opts.actor || ''),
    priority: String(doc.priority || 'ปกติ'),
    steps: runtimeSteps,
    slaStatus: 'NORMAL',
    lastEscalatedAt: '',
    escalationsCount: 0,
  };
  instance.slaStatus = computeWorkflowSlaStatus(instance, nowMs);
  return instance;
}

export function decodeMojibakeFilename(raw) {
  const str = String(raw || '').replace(/[\r\n\0]/g, '').trim();
  if (!str) return '';
  if (!/[\u0E00-\u0E7F]/.test(str) && /[\u0080-\u00FF]/.test(str) && !/[^\u0000-\u00FF]/.test(str)) {
    try {
      const candidate = Buffer.from(str, 'latin1').toString('utf8');
      if (candidate && !candidate.includes('\uFFFD') && Buffer.from(candidate, 'utf8').toString('latin1') === str) {
        return candidate;
      }
    } catch (_err) {
      return str;
    }
  }
  return str;
}

export function sanitizeSarabanAttachments(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (out.length >= 30) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rawUrl = String(item.url || item.path || '').trim().replace(/\\/g, '/');
    if (!rawUrl || rawUrl.includes('..') || rawUrl.includes('\0')) continue;
    const lowerUrl = rawUrl.toLowerCase();
    if (lowerUrl.startsWith('javascript:') || lowerUrl.startsWith('data:') || lowerUrl.startsWith('vbscript:')) {
      continue;
    }
    const safeUrl = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : (rawUrl.startsWith('/uploads/') ? rawUrl : `/uploads/${rawUrl.replace(/^\/+/, '').replace(/^uploads\//, '')}`);
    const rawPath = String(item.path || '').trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/^uploads\//, '');
    const safePath = rawPath && !rawPath.includes('..') && !rawPath.includes('\0')
      ? rawPath
      : safeUrl.replace(/^\/uploads\//, '');
    const name = decodeMojibakeFilename(item.name || item.originalName || safePath.split('/').pop() || 'attachment')
      .slice(0, 200);
    const sizeRaw = Number(item.size || 0);
    const size = Number.isFinite(sizeRaw) && sizeRaw >= 0 ? Math.floor(sizeRaw) : 0;
    const type = String(item.type || 'application/octet-stream').trim().slice(0, 120);
    const uploadedAt = String(item.uploadedAt || new Date().toISOString()).trim().slice(0, 40);
    out.push({ name, path: safePath, url: safeUrl, size, type, uploadedAt });
  }
  return out;
}

function normalizeSarabanDoc(row, docType) {
  const attachmentsRaw = safeJsonParse(row?.attachments, []);
  const attachments = Array.isArray(attachmentsRaw)
    ? attachmentsRaw.map((att) => (att && typeof att === 'object'
      ? { ...att, name: decodeMojibakeFilename(att.name || att.originalName || '') || String(att.name || 'attachment') }
      : att))
    : [];
  return {
    id: String(row?.id || ''),
    docType,
    receiveNumber: String(row?.receiveNumber || row?.receive_number || ''),
    docNumber: String(row?.docNumber || row?.doc_number || ''),
    year: String(row?.year || String(new Date().getFullYear() + 543)),
    date: String(row?.date || row?.registerDate || '').slice(0, 10),
    registerDate: String(row?.registerDate || row?.date || '').slice(0, 10),
    priority: String(row?.priority || 'ปกติ'),
    secrecy: String(row?.secrecy || 'ปกติ'),
    category: String(row?.category || ''),
    isCircular: Boolean(row?.isCircular === true || row?.isCircular === 1 || row?.isCircular === '1'),
    title: String(row?.title || 'ไม่ระบุเรื่อง'),
    fromDept: String(row?.fromDept || row?.from || ''),
    toDept: String(row?.toDept || row?.to || ''),
    department: String(row?.department || ''),
    assignee: String(row?.assignee || ''),
    note: String(row?.note || ''),
    content: String(row?.content || ''),
    folderId: row?.folderId != null && row?.folderId !== '' ? Number(row.folderId) : null,
    status: String(row?.status || 'ลงทะเบียน'),
    attachments,
    forwardedTo: String(row?.forwardedTo || ''),
    forwardedBy: String(row?.forwardedBy || ''),
    forwardedAt: String(row?.forwardedAt || ''),
    forwardNote: String(row?.forwardNote || ''),
    createdBy: String(row?.createdBy || '').trim(),
    createdAt: (row?.createdAt instanceof Date && !Number.isNaN(row.createdAt.getTime()))
      ? row.createdAt.toISOString()
      : String(row?.createdAt || row?.registerDate || row?.date || '').trim(),
    updatedBy: String(row?.updatedBy || '').trim(),
    updatedAt: (row?.updatedAt instanceof Date && !Number.isNaN(row.updatedAt.getTime()))
      ? row.updatedAt.toISOString()
      : String(row?.updatedAt || '').trim(),
  };
}

function isAdminDocsTable(docType) {
  return docType === 'admin_docs';
}

export function isNumberingRuleActive(rule) {
  if (!rule) return false;
  return rule.isActive === true || rule.isActive === 1 || rule.isActive === '1' || rule.isActive === undefined;
}

export function getCandidateRuleDocTypes(docTab, category, opts = {}) {
  const cat = String(category || '').trim().toLowerCase();
  const isCircOpt = Boolean(opts?.isCircular === true || opts?.isCircular === 1 || opts?.isCircular === '1' || opts?.isCircular === 'true');
  if (docTab === 'inbox') return { candidates: ['หนังสือรับ', 'inbox'], isCircular: false };
  if (docTab === 'outbox') {
    if (isCircOpt || cat === 'circular' || cat === 'หนังสือเวียน') {
      return { candidates: ['หนังสือเวียน', 'หนังสือเวียนภายนอก', 'circular', 'หนังสือส่ง', 'outbox'], isCircular: true };
    }
    if (cat === 'stamp' || cat === 'ประทับตรา' || cat === 'หนังสือประทับตรา') {
      return { candidates: ['หนังสือประทับตรา', 'ประทับตรา', 'stamp', 'หนังสือส่ง', 'outbox'], isCircular: false };
    }
    return { candidates: ['หนังสือภายนอก', 'หนังสือส่ง', 'outbox'], isCircular: false };
  }
  if (docTab === 'circular') return { candidates: ['หนังสือเวียน', 'หนังสือส่ง', 'circular'], isCircular: true };
  if (docTab === 'internal') {
    if (isCircOpt || cat === 'circular' || cat === 'internal_circular' || cat === 'memo_circular') {
      return {
        candidates: [
          'หนังสือเวียน (บันทึกข้อความ)',
          'บันทึกข้อความเวียน',
          'หนังสือเวียนภายใน',
          'internal_circular',
          'memo_circular',
          'หนังสือภายใน',
          'บันทึกข้อความ',
          'บันทึกภายใน',
          'internal',
          'memo',
        ],
        isCircular: true,
      };
    }
    return { candidates: ['หนังสือภายใน', 'บันทึกข้อความ', 'บันทึกภายใน', 'internal', 'memo'], isCircular: false };
  }
  if (cat === 'announcement' || cat === 'ประกาศ') return { candidates: ['ประกาศ', 'announcement'], isCircular: false };
  if (cat === 'certificate' || cat === 'หนังสือรับรอง') return { candidates: ['หนังสือรับรอง', 'certificate'], isCircular: false };
  if (cat === 'circular' || cat === 'หนังสือเวียน') return { candidates: ['หนังสือเวียน', 'หนังสือส่ง', 'circular'], isCircular: true };
  if (cat === 'memo' || cat === 'บันทึกข้อความ') return { candidates: ['หนังสือภายใน', 'บันทึกข้อความ', 'memo'], isCircular: false };
  return { candidates: ['คำสั่ง', 'order'], isCircular: false };
}

export function getNumberingTargetField(docTab) {
  return docTab === 'inbox' ? 'receiveNumber' : 'docNumber';
}

export function formatDocumentNumberFromRule(rule, opts = {}) {
  if (!rule) return '';
  const thaiYear = String(opts.year || rule.year || (new Date().getFullYear() + 543)).trim();
  const yearShort = thaiYear.length >= 2 ? thaiYear.slice(-2) : thaiYear;
  const month = String(opts.month || String(new Date().getMonth() + 1).padStart(2, '0')).padStart(2, '0');
  const seqNum = Math.max(0, Number(opts.seq) || 0);
  const prefix = String(rule.prefixPattern || rule.divisionCode || '').trim();
  const divCode = String(rule.divisionCode || '').trim();
  const dept = String(rule.department || '').trim();
  const ruleDocType = String(rule.docType || '').trim();
  const isRuleCircular = ruleDocType.includes('เวียน') || ruleDocType.toLowerCase().includes('circular');
  const isCircular = Boolean(opts.isCircular || isRuleCircular);

  let pattern = String(rule.numberFormat || '').trim();
  if (!pattern) {
    pattern = prefix
      ? (isCircular ? '{prefix}/ว {seq}' : '{prefix}/{seq}')
      : '{seq}';
  }

  const hasCircularTernary = /\{isCircular\s*\?/.test(pattern);
  if (isCircular && !hasCircularTernary && !isRuleCircular && !/\/ว\s*/.test(pattern)) {
    if (/\/\{seq/.test(pattern)) {
      pattern = pattern.replace(/\/(\{seq)/, '/ว $1');
    } else if (!pattern.startsWith('ว ')) {
      pattern = `ว ${pattern}`;
    }
  }

  pattern = pattern.replace(/\{isCircular\s*\?\s*["']([^"']*)["']\s*:\s*["']([^"']*)["']\s*\}/g, (_m, tVal, fVal) =>
    isCircular ? String(tVal) : String(fVal)
  );
  pattern = pattern.replace(/\{seq:(\d+)\}/g, (_m, width) => String(seqNum).padStart(Number(width) || 1, '0'));
  pattern = pattern.replace(/\{prefix\}/g, prefix);
  pattern = pattern.replace(/\{divisionCode\}/g, divCode);
  pattern = pattern.replace(/\{department\}/g, dept);
  pattern = pattern.replace(/\{dept\}/g, dept);
  pattern = pattern.replace(/\{yearShort\}/g, yearShort);
  pattern = pattern.replace(/\{yy\}/g, yearShort);
  pattern = pattern.replace(/\{year\}/g, thaiYear);
  pattern = pattern.replace(/\{month\}/g, month);
  pattern = pattern.replace(/\{seq\}/g, String(seqNum));

  return pattern.replace(/\s{2,}/g, ' ').trim();
}

function isWildcardDepartment(dept) {
  const d = String(dept || '').trim();
  return !d || d === 'ทุกฝ่ายงาน' || d === 'ทุกหน่วยงาน' || d === 'ส่วนกลาง' || d === 'all' || d === '*';
}

export function matchAndRankNumberingRules(rules, docTab, opts = {}) {
  const { candidates, isCircular } = getCandidateRuleDocTypes(docTab, opts?.category, { isCircular: opts?.isCircular });
  const candLower = candidates.map((c) => c.toLowerCase());
  const targetDept = String(opts?.department || '').trim().toLowerCase();
  const targetYear = String(opts?.year || (new Date().getFullYear() + 543)).trim();

  const scored = [];
  for (const r of rules || []) {
    if (!isNumberingRuleActive(r)) continue;
    const rType = String(r?.docType || '').trim().toLowerCase();
    const typeIdx = candLower.indexOf(rType);
    if (typeIdx < 0) continue;

    let score = (10 - typeIdx) * 1000;
    const rYear = String(r?.year || '').trim();
    if (rYear && rYear === targetYear) score += 200;
    else if (!rYear) score += 100;

    const rDept = String(r?.department || '').trim().toLowerCase();
    if (targetDept && rDept && rDept === targetDept) score += 80;
    else if (isWildcardDepartment(rDept)) score += 40;

    const scope = String(r?.runningScope || '').trim().toLowerCase();
    if (targetDept && rDept === targetDept && scope === 'department') score += 20;
    else if (scope === 'global' || scope === 'central' || scope === 'doc_type' || scope === 'doctype') score += 10;

    scored.push({ rule: r, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return Number(a.rule?.id || 0) - Number(b.rule?.id || 0);
  });

  return { matched: scored.map((s) => s.rule), isCircular };
}

function escapeRegExpLiteral(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractSequenceFromFormattedNumber(rule, rawNumber) {
  if (!rule || !rawNumber) return null;
  const candidate = String(rawNumber).replace(/\s{2,}/g, ' ').trim();
  if (!candidate) return null;

  const prefix = String(rule.prefixPattern || rule.divisionCode || '').trim();
  const divCode = String(rule.divisionCode || '').trim();
  const dept = String(rule.department || '').trim();
  const ruleDocType = String(rule.docType || '').trim();
  const isRuleCircular = ruleDocType.includes('เวียน') || ruleDocType.toLowerCase().includes('circular');
  const basePattern = String(rule.numberFormat || '').trim() || (prefix ? (isRuleCircular ? '{prefix}/ว {seq}' : '{prefix}/{seq}') : '{seq}');

  const patternsToTry = [basePattern];
  if (!/\{isCircular\s*\?/.test(basePattern) && !/\/ว\s*/.test(basePattern)) {
    if (/\/\{seq/.test(basePattern)) {
      patternsToTry.push(basePattern.replace(/\/(\{seq)/, '/ว $1'));
    } else if (!basePattern.startsWith('ว ')) {
      patternsToTry.push(`ว ${basePattern}`);
    }
  }

  for (const pat of patternsToTry) {
    let seqSeen = false;
    const tokens = [];
    let working = pat;
    working = working.replace(/\{isCircular\s*\?\s*["']([^"']*)["']\s*:\s*["']([^"']*)["']\s*\}/g, (_m, tVal, fVal) => {
      const idx = tokens.length;
      tokens.push(`(?:${escapeRegExpLiteral(tVal)}|${escapeRegExpLiteral(fVal)})`);
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{seq(?::\d+)?\}/g, () => {
      const idx = tokens.length;
      if (!seqSeen) {
        tokens.push('(\\d+)');
        seqSeen = true;
      } else {
        tokens.push('\\d+');
      }
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{prefix\}/g, () => {
      const idx = tokens.length;
      tokens.push(escapeRegExpLiteral(prefix));
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{divisionCode\}/g, () => {
      const idx = tokens.length;
      tokens.push(escapeRegExpLiteral(divCode));
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{department\}|\{dept\}/g, () => {
      const idx = tokens.length;
      tokens.push(escapeRegExpLiteral(dept));
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{yearShort\}|\{yy\}/g, () => {
      const idx = tokens.length;
      tokens.push('\\d{2}');
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{year\}/g, () => {
      const idx = tokens.length;
      tokens.push('\\d{4}');
      return `__SRB_TOK_${idx}__`;
    });
    working = working.replace(/\{month\}/g, () => {
      const idx = tokens.length;
      tokens.push('\\d{1,2}');
      return `__SRB_TOK_${idx}__`;
    });

    if (!seqSeen) continue;
    let regexBody = escapeRegExpLiteral(working).replace(/\s+/g, '\\s+');
    regexBody = regexBody.replace(/__SRB_TOK_(\d+)__/g, (_m, iStr) => tokens[Number(iStr)] || '');
    try {
      const rx = new RegExp(`^${regexBody}$`);
      const match = rx.exec(candidate);
      if (match && match[1]) {
        const seqNum = Number(match[1]);
        if (Number.isInteger(seqNum) && seqNum > 0) return seqNum;
      }
    } catch {}
  }
  return null;
}

export function normalizeReservedNumber(row, nowMs = Date.now()) {
  const rawStatus = String(row?.status || 'reserved').trim().toLowerCase();
  let status = rawStatus === 'active' ? 'reserved' : rawStatus;
  if (!['reserved', 'used', 'cancelled', 'expired'].includes(status)) {
    status = 'reserved';
  }
  const expiresAt = String(row?.expiresAt || '').trim();
  if (status === 'reserved' && expiresAt) {
    const expMs = Date.parse(expiresAt);
    if (Number.isFinite(expMs) && expMs < nowMs) {
      status = 'expired';
    }
  }
  return {
    id: Number(row?.id || 0),
    ruleId: row?.ruleId != null && row?.ruleId !== '' ? Number(row.ruleId) : null,
    docType: String(row?.docType || '').trim(),
    department: String(row?.department || '').trim(),
    numberString: String(row?.numberString || '').trim(),
    seqNumber: Math.max(0, Number(row?.seqNumber || 0) || 0),
    year: String(row?.year || '').trim(),
    type: String(row?.type || 'manual').trim(),
    status,
    reservedBy: String(row?.reservedBy || '').trim(),
    reservedFor: String(row?.reservedFor || '').trim(),
    expiresAt,
    usedAt: String(row?.usedAt || '').trim(),
    usedForDocId: String(row?.usedForDocId || '').trim(),
    createdAt: String(row?.createdAt || '').trim(),
  };
}

export const MAX_RESERVATION_COUNT = 500;
export const RESERVATION_SCHEDULE_TYPES = ['daily', 'weekdays', 'weekends', 'weekly'];
const WEEKDAY_SHORT_TO_NUM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function normalizeReservationScheduleType(val) {
  const s = String(val || 'daily').trim().toLowerCase();
  return RESERVATION_SCHEDULE_TYPES.includes(s) ? s : 'daily';
}

export function normalizeReservationScheduleTime(val) {
  const m = String(val || '').trim().match(/^(\d{1,2}):(\d{1,2})$/);
  if (!m) return '18:00';
  const hh = Math.max(0, Math.min(23, Number(m[1])));
  const mm = Math.max(0, Math.min(59, Number(m[2])));
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function normalizeReservationScheduleWeekday(val, scheduleType = 'daily') {
  if (normalizeReservationScheduleType(scheduleType) !== 'weekly') return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(6, Math.floor(n)));
}

export function getBangkokDateParts(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(safeDate);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hourRaw = Number(map.hour || '0');
  const hour = hourRaw === 24 ? 0 : Math.max(0, Math.min(23, hourRaw));
  const minute = Math.max(0, Math.min(59, Number(map.minute || '0')));
  const year = String(map.year || '2026').padStart(4, '0');
  const month = String(map.month || '01').padStart(2, '0');
  const day = String(map.day || '01').padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return {
    year: Number(year),
    month: Number(month),
    day: Number(day),
    hour,
    minute,
    dow: WEEKDAY_SHORT_TO_NUM[map.weekday] ?? 0,
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hh}:${mm}`,
    slot: `${year}-${month}-${day} ${hh}:${mm}`,
  };
}

export function doesWeekdayMatchSchedule(dow, scheduleType, weekday) {
  const freq = normalizeReservationScheduleType(scheduleType);
  if (freq === 'weekdays') return dow >= 1 && dow <= 5;
  if (freq === 'weekends') return dow === 0 || dow === 6;
  if (freq === 'weekly') return dow === normalizeReservationScheduleWeekday(weekday, 'weekly');
  return true;
}

export function computeNextReservationRunIso(sched, nowDate = new Date()) {
  if (!sched || !sched.isActive) return '';
  const freq = normalizeReservationScheduleType(sched.scheduleType);
  const timeStr = normalizeReservationScheduleTime(sched.scheduledTime);
  const weekday = normalizeReservationScheduleWeekday(sched.weekday, freq);
  const [targetH, targetM] = timeStr.split(':').map(Number);
  const nowMs = (nowDate instanceof Date ? nowDate : new Date(nowDate)).getTime();
  const base = getBangkokDateParts(nowDate);
  // Start from Bangkok local calendar midnight as UTC epoch math (+07:00 offset)
  const baseMidnightUtc = Date.UTC(base.year, base.month - 1, base.day) - 7 * 3600 * 1000;
  for (let dayOffset = 0; dayOffset <= 14; dayOffset++) {
    const candidateMs = baseMidnightUtc + dayOffset * 86400 * 1000 + (targetH * 60 + targetM) * 60 * 1000;
    if (candidateMs <= nowMs) continue;
    const candParts = getBangkokDateParts(new Date(candidateMs));
    if (doesWeekdayMatchSchedule(candParts.dow, freq, weekday)) {
      return new Date(candidateMs).toISOString();
    }
  }
  return '';
}

export function isReservationScheduleDue(sched, nowDate = new Date()) {
  const nowParts = getBangkokDateParts(nowDate);
  if (!sched || !sched.isActive) return { due: false, slot: nowParts.slot };
  const freq = normalizeReservationScheduleType(sched.scheduleType);
  const timeStr = normalizeReservationScheduleTime(sched.scheduledTime);
  const weekday = normalizeReservationScheduleWeekday(sched.weekday, freq);
  if (!doesWeekdayMatchSchedule(nowParts.dow, freq, weekday)) {
    return { due: false, slot: nowParts.slot };
  }
  if (nowParts.timeStr !== timeStr) {
    return { due: false, slot: nowParts.slot };
  }
  if (String(sched.lastRunSlot || '').trim() === nowParts.slot) {
    return { due: false, slot: nowParts.slot };
  }
  return { due: true, slot: nowParts.slot };
}

export function normalizeScheduledReservation(row) {
  const scheduleType = normalizeReservationScheduleType(row?.scheduleType);
  const scheduledTime = normalizeReservationScheduleTime(row?.scheduledTime);
  const weekday = normalizeReservationScheduleWeekday(row?.weekday, scheduleType);
  const isActive = Boolean(
    row?.isActive === undefined || row?.isActive === null
      ? true
      : row.isActive === true || row.isActive === 1 || row.isActive === '1' || row.isActive === 'true'
  );
  const rawCount = Number(row?.count ?? 1);
  const count = Math.max(1, Math.min(MAX_RESERVATION_COUNT, Number.isFinite(rawCount) ? Math.floor(rawCount) : 1));
  const rawExpDays = row?.expiresInDays;
  const expiresInDays =
    rawExpDays !== null && rawExpDays !== undefined && rawExpDays !== '' && Number.isFinite(Number(rawExpDays)) && Number(rawExpDays) > 0
      ? Math.min(3650, Math.floor(Number(rawExpDays)))
      : null;
  const norm = {
    id: Number(row?.id || 0),
    name: String(row?.name || '').trim(),
    ruleId: row?.ruleId != null && row?.ruleId !== '' ? Number(row.ruleId) : null,
    department: String(row?.department || '').trim(),
    docType: String(row?.docType || '').trim(),
    prefix: String(row?.prefix || '').trim(),
    count,
    isCircular: Boolean(row?.isCircular === true || row?.isCircular === 1 || row?.isCircular === '1' || row?.isCircular === 'true'),
    scheduleType,
    weekday,
    scheduledTime,
    expiresInDays,
    description: String(row?.description || '').trim(),
    reservedFor: String(row?.reservedFor || '').trim(),
    reservedBy: String(row?.reservedBy || '').trim(),
    isActive,
    lastRunAt: String(row?.lastRunAt || '').trim(),
    lastRunStatus: String(row?.lastRunStatus || '').trim(),
    lastRunSlot: String(row?.lastRunSlot || '').trim(),
    nextRunAt: String(row?.nextRunAt || '').trim(),
    createdAt: String(row?.createdAt || '').trim(),
  };
  if (norm.isActive && !norm.nextRunAt) {
    norm.nextRunAt = computeNextReservationRunIso(norm);
  }
  return norm;
}

export function reservationMatchesRule(resv, rule) {
  if (!resv || !rule) return false;
  if (resv.ruleId != null && Number(resv.ruleId) > 0 && Number(rule.id) > 0) {
    return Number(resv.ruleId) === Number(rule.id);
  }
  const rType = String(rule.docType || '').trim().toLowerCase();
  const resType = String(resv.docType || '').trim().toLowerCase();
  const rYear = String(rule.year || '').trim();
  const resYear = String(resv.year || '').trim();
  if (rType && resType && rType !== resType) return false;
  if (rYear && resYear && rYear !== resYear) return false;
  return Boolean(resv.seqNumber > 0);
}

function getRelevantDocTabsForRule(rule) {
  const dt = String(rule?.docType || '').trim().toLowerCase();
  if (dt === 'หนังสือรับ' || dt === 'inbox') return ['inbox'];
  if (dt === 'คำสั่ง' || dt === 'order' || dt === 'ประกาศ' || dt === 'announcement' || dt === 'หนังสือรับรอง' || dt === 'certificate') {
    return ['admin_docs'];
  }
  if (dt.includes('บันทึกข้อความ') || dt.includes('หนังสือภายใน') || dt === 'internal' || dt === 'memo') {
    return ['internal'];
  }
  if (dt.includes('เวียน') || dt === 'circular') {
    return ['outbox', 'circular', 'internal'];
  }
  return ['outbox', 'circular'];
}

function docMatchesRuleScope(doc, docTab, rule) {
  if (!doc || !rule) return false;
  const rYear = String(rule.year || '').trim();
  const dYear = String(doc.year || '').trim();
  if (rYear && dYear && rYear !== dYear) return false;
  const targetField = getNumberingTargetField(docTab);
  const rawNum = String(doc[targetField] || '').trim();
  if (!rawNum) return false;
  const { candidates } = getCandidateRuleDocTypes(docTab, doc.category, { isCircular: doc.isCircular });
  const rType = String(rule.docType || '').trim().toLowerCase();
  if (rType && !candidates.some((c) => c.toLowerCase() === rType)) return false;
  const seq = extractSequenceFromFormattedNumber(rule, rawNum);
  return seq !== null && seq > 0 ? seq : null;
}

function collectOccupiedSeqsForRule(rule, docsByTab, reservations, excludeDoc = null) {
  const occupiedSeqs = new Set();
  const activeReservedSeqs = new Set();
  const tabs = getRelevantDocTabsForRule(rule);

  for (const tab of tabs) {
    const arr = Array.isArray(docsByTab?.[tab]) ? docsByTab[tab] : [];
    for (const d of arr) {
      if (excludeDoc && String(d?.id || '') === String(excludeDoc.id || '') && tab === excludeDoc.docType) {
        continue;
      }
      const seq = docMatchesRuleScope(d, tab, rule);
      if (seq && seq > 0) occupiedSeqs.add(seq);
    }
  }

  for (const rawR of reservations || []) {
    const r = rawR && typeof rawR === 'object' && rawR.status !== undefined && ['reserved', 'used', 'cancelled', 'expired'].includes(rawR.status)
      ? rawR
      : normalizeReservedNumber(rawR);
    if (!reservationMatchesRule(r, rule) || r.seqNumber <= 0) continue;
    if (r.status === 'reserved') {
      activeReservedSeqs.add(r.seqNumber);
    } else if (r.status === 'used') {
      occupiedSeqs.add(r.seqNumber);
    }
  }

  return { occupiedSeqs, activeReservedSeqs };
}

export function findNextAvailableSequence(rule, opts = {}) {
  if (!rule) {
    return { nextSeq: 0, formattedNumber: '', skippedReservedSeqs: [], skippedOccupiedSeqs: [], activeReservedCount: 0 };
  }
  const effectiveYear = String(opts.year || rule.year || (new Date().getFullYear() + 543)).trim();
  const reservations = Array.isArray(opts.reservations) ? opts.reservations : [];
  const docsByTab = opts.docsByTab || {};
  const extraBlocked = opts.extraBlockedSeqs instanceof Set ? opts.extraBlockedSeqs : new Set();

  const { occupiedSeqs, activeReservedSeqs } = collectOccupiedSeqsForRule(rule, docsByTab, reservations, opts.excludeDoc || null);
  let candidate = Math.max(0, Number(opts.startFromSeq ?? rule.currentSeq) || 0) + 1;
  const skippedReservedSeqs = [];
  const skippedOccupiedSeqs = [];

  for (let i = 0; i < 10000; i++) {
    if (activeReservedSeqs.has(candidate)) {
      skippedReservedSeqs.push(candidate);
      candidate += 1;
      continue;
    }
    if (occupiedSeqs.has(candidate) || extraBlocked.has(candidate)) {
      skippedOccupiedSeqs.push(candidate);
      candidate += 1;
      continue;
    }
    break;
  }

  const formattedNumber = formatDocumentNumberFromRule(rule, {
    seq: candidate,
    year: effectiveYear,
    month: opts.month,
    isCircular: opts.isCircular,
  });

  return {
    nextSeq: candidate,
    formattedNumber,
    skippedReservedSeqs,
    skippedOccupiedSeqs,
    activeReservedCount: activeReservedSeqs.size,
  };
}

function computeRollbackSeqForDeletedDoc(rule, deletedDoc, deletedDocType, docsByTab, reservations) {
  const targetField = getNumberingTargetField(deletedDocType);
  const rawNum = String(deletedDoc?.[targetField] || '').trim();
  const deletedSeq = extractSequenceFromFormattedNumber(rule, rawNum);
  const curSeq = Math.max(0, Number(rule?.currentSeq) || 0);
  if (!deletedSeq || deletedSeq <= 0) {
    return { decremented: false, ruleId: Number(rule?.id || 0), ruleName: String(rule?.ruleName || ''), previousSeq: curSeq, newSeq: curSeq, deletedSeq: null, reason: 'ไม่สามารถดึงลำดับเลขจากเอกสารได้' };
  }
  if (deletedSeq > curSeq) {
    return { decremented: false, ruleId: Number(rule?.id || 0), ruleName: String(rule?.ruleName || ''), previousSeq: curSeq, newSeq: curSeq, deletedSeq, reason: 'ลำดับเอกสารสูงกว่าลำดับปัจจุบันของกฎ' };
  }
  if (deletedSeq < curSeq) {
    return {
      decremented: false,
      ruleId: Number(rule?.id || 0),
      ruleName: String(rule?.ruleName || ''),
      previousSeq: curSeq,
      newSeq: curSeq,
      deletedSeq,
      reason: `ไม่ลดลำดับเลขเนื่องจากมีหนังสือเลขที่สูงกว่าอยู่ (ลำดับปัจจุบัน ${curSeq})`,
    };
  }
  const { occupiedSeqs } = collectOccupiedSeqsForRule(rule, docsByTab, reservations, { id: deletedDoc.id, docType: deletedDocType });
  let newSeq = curSeq - 1;
  while (newSeq > 0 && !occupiedSeqs.has(newSeq)) {
    newSeq -= 1;
  }
  return {
    decremented: newSeq !== curSeq,
    ruleId: Number(rule?.id || 0),
    ruleName: String(rule?.ruleName || ''),
    previousSeq: curSeq,
    newSeq,
    deletedSeq,
    reason: `ปรับลดลำดับเลข "${rule.ruleName}" จาก ${curSeq} เป็น ${newSeq}`,
  };
}

export function createSarabanDb(ctx) {
  const appRoot = ctx.appRoot || process.cwd();
  const moduleDir = ctx.moduleDir || path.join(appRoot, 'modules', 'saraban');
  const DB_STORE_PATH = path.resolve(appRoot, 'uploads', 'db_store.json');
  const UNIFIED_MYSQL_SQL_PATH = path.resolve(appRoot, 'data', 'edms_unified_mysql.sql');
  const MODULE_SCHEMA_SQL_PATH = path.resolve(moduleDir, 'database', 'schema.sql');
  const ensuredSecrecyTables = new Set();

  function readLocalDbStore() {
    try {
      if (fs.existsSync(DB_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(DB_STORE_PATH, 'utf8'));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    try {
      const bakPath = `${DB_STORE_PATH}.bak`;
      if (fs.existsSync(bakPath)) {
        const parsed = JSON.parse(fs.readFileSync(bakPath, 'utf8'));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  }

  function writeLocalDbStore(data) {
    const uploadsDir = path.dirname(DB_STORE_PATH);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const tmpPath = `${DB_STORE_PATH}.tmp.${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
    fs.renameSync(tmpPath, DB_STORE_PATH);
    try {
      fs.copyFileSync(DB_STORE_PATH, `${DB_STORE_PATH}.bak`);
    } catch {}
  }

  function extractCreateTablesFromSql(tables) {
    const sqlSource = fs.existsSync(MODULE_SCHEMA_SQL_PATH)
      ? MODULE_SCHEMA_SQL_PATH
      : (fs.existsSync(UNIFIED_MYSQL_SQL_PATH) ? UNIFIED_MYSQL_SQL_PATH : null);
    if (!sqlSource) return [];
    const rawSql = fs.readFileSync(sqlSource, 'utf8');
    const out = [];
    for (const tbl of tables) {
      const re = new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?\\\`?${tbl}\\\`?[\\s\\S]*?;`, 'i');
      const m = rawSql.match(re);
      if (m && m[0]) out.push(m[0]);
    }
    return out;
  }

  const ensuredExtraCols = new Set();
  const ensuredAuditTables = new Set();

  async function ensureDocAuditColumns(conn, tbl) {
    if (ensuredAuditTables.has(tbl)) return;
    for (const colSql of [
      `ALTER TABLE \`${tbl}\` ADD COLUMN \`createdBy\` VARCHAR(150) NULL`,
      `ALTER TABLE \`${tbl}\` ADD COLUMN \`updatedBy\` VARCHAR(150) NULL`,
      `ALTER TABLE \`${tbl}\` ADD COLUMN \`updatedAt\` VARCHAR(40) NULL`,
    ]) {
      try {
        await conn.query(colSql);
      } catch (err) {
        if (err?.errno !== 1060 && !String(err?.message || '').includes('Duplicate column')) {
          return;
        }
      }
    }
    ensuredAuditTables.add(tbl);
  }

  async function ensureDocSecrecyColumn(conn, tbl) {
    if (!ensuredSecrecyTables.has(tbl)) {
      try {
        await conn.query(`ALTER TABLE \`${tbl}\` ADD COLUMN \`secrecy\` VARCHAR(50) DEFAULT 'ปกติ'`);
      } catch (err) {
        if (err?.errno !== 1060 && !String(err?.message || '').includes('Duplicate column')) {
          return;
        }
      }
      ensuredSecrecyTables.add(tbl);
    }
    if ((tbl === 'outbox_documents' || tbl === 'internal_documents') && !ensuredExtraCols.has(tbl)) {
      for (const colSql of [
        `ALTER TABLE \`${tbl}\` ADD COLUMN \`category\` VARCHAR(50) NULL`,
        `ALTER TABLE \`${tbl}\` ADD COLUMN \`isCircular\` TINYINT(1) DEFAULT 0`,
      ]) {
        try {
          await conn.query(colSql);
        } catch (err) {
          if (err?.errno !== 1060 && !String(err?.message || '').includes('Duplicate column')) {
            // ignore optional column failure
          }
        }
      }
      ensuredExtraCols.add(tbl);
    }
  }

  async function ensureTablesInMysql(tables = SARABAN_ONLY_MYSQL_TABLES) {
    if (!ctx.db.isMysqlConfigured()) return;
    const targetTables = Array.isArray(tables) && tables.length > 0 ? tables : SARABAN_ONLY_MYSQL_TABLES;
    const statements = extractCreateTablesFromSql(targetTables);
    if (targetTables.includes('saraban_settings') && !statements.some((s) => /saraban_settings/i.test(s))) {
      statements.push(SARABAN_SETTINGS_TABLE_SQL);
    }
    if (statements.length === 0) return;

    let conn = null;
    try {
      conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
      await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
      for (const stmt of statements) {
        await conn.query(stmt);
      }

      const tblList = Array.from(new Set(targetTables));
      const placeholders = tblList.map(() => '?').join(', ');

      // Idempotent missing-column migrations via INFORMATION_SCHEMA.COLUMNS
      const existingCols = new Map();
      try {
        const [colRows] = await conn.query(
          `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS colName
           FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
          tblList
        );
        for (const r of Array.isArray(colRows) ? colRows : []) {
          const tn = String(r?.tableName || r?.TABLE_NAME || '').trim();
          const cn = String(r?.colName || r?.COLUMN_NAME || '').trim();
          if (!tn || !cn) continue;
          if (!existingCols.has(tn)) existingCols.set(tn, new Set());
          existingCols.get(tn).add(cn.toLowerCase());
        }
      } catch {}

      for (const mig of SARABAN_COLUMN_MIGRATIONS) {
        if (!tblList.includes(mig.table)) continue;
        if (mig.op === 'modify') {
          try {
            await conn.query(mig.sql);
          } catch {}
          continue;
        }
        const cols = existingCols.get(mig.table);
        if (cols && cols.has(String(mig.column).toLowerCase())) continue;
        try {
          await conn.query(mig.sql);
          if (cols) cols.add(String(mig.column).toLowerCase());
        } catch (err) {
          if (err?.errno !== 1060 && !String(err?.message || '').includes('Duplicate column')) {
            console.warn('[SarabanDb] Column migration warning:', mig.table, mig.column, err instanceof Error ? err.message : String(err));
          }
        }
      }

      // Idempotent missing-index migrations via INFORMATION_SCHEMA.STATISTICS
      const existingIdx = new Map();
      try {
        const [idxRows] = await conn.query(
          `SELECT TABLE_NAME AS tableName, INDEX_NAME AS indexName
           FROM INFORMATION_SCHEMA.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})`,
          tblList
        );
        for (const r of Array.isArray(idxRows) ? idxRows : []) {
          const tn = String(r?.tableName || r?.TABLE_NAME || '').trim();
          const idxn = String(r?.indexName || r?.INDEX_NAME || '').trim();
          if (!tn || !idxn) continue;
          if (!existingIdx.has(tn)) existingIdx.set(tn, new Set());
          existingIdx.get(tn).add(idxn.toLowerCase());
        }
      } catch {}

      for (const mig of SARABAN_INDEX_MIGRATIONS) {
        if (!tblList.includes(mig.table)) continue;
        const idxs = existingIdx.get(mig.table);
        if (idxs && idxs.has(String(mig.index).toLowerCase())) continue;
        try {
          await conn.query(mig.sql);
        } catch (err) {
          if (err?.errno !== 1061 && !String(err?.message || '').includes('Duplicate key')) {
            console.warn('[SarabanDb] Index migration warning:', mig.table, mig.index, err instanceof Error ? err.message : String(err));
          }
        }
      }

      await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    } catch (err) {
      console.warn('[SarabanDb] Ensure MySQL tables warning:', err instanceof Error ? err.message : String(err));
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  function getSarabanDbStatus() {
    const mysql = ctx.store.getMysqlStatus();
    const cfg = ctx.db.getMysqlConfigFromEnv();
    return {
      configured: mysql.configured || ctx.db.isMysqlConfigured(),
      online: mysql.connected,
      databaseEnvPrefix: 'MYSQL_*',
      usersOverlayTable: 'saraban_users',
      host: mysql.host || cfg.host || null,
      port: cfg.port || 3306,
      database: mysql.database || cfg.database || 'local_store',
      user: cfg.user || null,
      lastError: mysql.lastError || null,
      mode: mysql.connected ? 'unified_mysql' : 'local_json',
    };
  }

  async function getSarabanCoreSummary(opts = {}) {
    const includeSecret = opts?.includeSecret !== false;
    const status = getSarabanDbStatus();
    const empty = {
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
      mode: status.mode,
      recentDocs: [],
    };
    if (typeof ctx.isModuleInstalled === 'function' && !ctx.isModuleInstalled('saraban')) {
      return empty;
    }

    if (status.online && ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const safeCount = async (sql, fallbackSql = null) => {
          try {
            const [rows] = await conn.query(sql);
            const first = Array.isArray(rows) ? rows[0] : null;
            return Number(first?.cnt ?? first?.count ?? 0) || 0;
          } catch {
            if (fallbackSql) {
              try {
                const [rows] = await conn.query(fallbackSql);
                const first = Array.isArray(rows) ? rows[0] : null;
                return Number(first?.cnt ?? first?.count ?? 0) || 0;
              } catch {
                return 0;
              }
            }
            return 0;
          }
        };
        const safeDocCount = (table, extraWhere = '') => {
          const base = `SELECT COUNT(*) AS cnt FROM \`${table}\``;
          const clauses = [];
          if (!includeSecret) clauses.push("COALESCE(NULLIF(TRIM(secrecy), ''), 'ปกติ') = 'ปกติ'");
          if (extraWhere) clauses.push(extraWhere);
          const sql = clauses.length ? `${base} WHERE ${clauses.join(' AND ')}` : base;
          const fbSql = extraWhere ? `${base} WHERE ${extraWhere}` : base;
          return safeCount(sql, includeSecret ? null : fbSql);
        };
        const safeRecent = async (table, cols, tab, tabLabel, limitNum) => {
          const whereSql = includeSecret ? '' : " WHERE COALESCE(NULLIF(TRIM(secrecy), ''), 'ปกติ') = 'ปกติ'";
          const mapRows = (rows) => rows
            .filter((r) => includeSecret || !isSecretSecrecy(r?.secrecy))
            .map((r) => ({
              id: String(r?.id || ''),
              tab,
              tabLabel,
              docNumber: String(r?.docNumber || r?.receiveNumber || '—'),
              title: String(r?.title || 'ไม่ระบุเรื่อง'),
              department: String(r?.department || '—'),
              date: String(r?.date || r?.registerDate || '').slice(0, 10),
              status: String(r?.status || 'ลงทะเบียน'),
              sortTs: String(r?.createdAt || r?.registerDate || r?.date || ''),
            }));
          try {
            const [rows] = await conn.query(`SELECT ${cols}, secrecy FROM \`${table}\`${whereSql} ORDER BY createdAt DESC LIMIT ?`, [limitNum]);
            return Array.isArray(rows) ? mapRows(rows) : [];
          } catch {
            try {
              const [rows] = await conn.query(`SELECT ${cols} FROM \`${table}\` ORDER BY createdAt DESC LIMIT ?`, [limitNum]);
              return Array.isArray(rows) ? mapRows(rows) : [];
            } catch {
              return [];
            }
          }
        };

        const unreadClause = "LOWER(COALESCE(status, '')) NOT IN ('completed', 'archived', 'done', 'ดำเนินการแล้ว', 'เสร็จสิ้น', 'จัดเก็บแล้ว')";

        const [
          inboxCount,
          unreadInboxCount,
          outboxCount,
          adminDocsCount,
          ordersCount,
          announcementsCount,
          certificatesCount,
          circularCount,
          internalCount,
          workflowCount,
          folderCount,
          recentInbox,
          recentOutbox,
          recentAdminRaw,
        ] = await Promise.all([
          safeDocCount('inbox_documents'),
          safeDocCount('inbox_documents', unreadClause),
          safeDocCount('outbox_documents'),
          safeDocCount('admin_documents'),
          safeDocCount('admin_documents', "COALESCE(NULLIF(TRIM(category), ''), 'order') = 'order'"),
          safeDocCount('admin_documents', "TRIM(category) = 'announcement'"),
          safeDocCount('admin_documents', "TRIM(category) = 'certificate'"),
          safeDocCount('circular_documents'),
          safeDocCount('internal_documents'),
          safeCount('SELECT COUNT(*) AS cnt FROM workflow_instances'),
          safeCount('SELECT COUNT(*) AS cnt FROM folders'),
          safeRecent('inbox_documents', 'id, receiveNumber, docNumber, title, department, date, registerDate, status, createdAt', 'inbox', 'หนังสือรับ', 5),
          safeRecent('outbox_documents', 'id, receiveNumber, docNumber, title, department, date, registerDate, status, createdAt', 'outbox', 'หนังสือส่ง', 5),
          (async () => {
            const whereSql = includeSecret ? '' : " WHERE COALESCE(NULLIF(TRIM(secrecy), ''), 'ปกติ') = 'ปกติ'";
            const mapAdmin = (rows) => rows
              .filter((r) => includeSecret || !isSecretSecrecy(r?.secrecy))
              .map((r) => {
                const cat = String(r?.category || 'order').trim().toLowerCase();
                const tab = cat === 'announcement' ? 'announcements' : (cat === 'certificate' ? 'certificates' : 'orders');
                const tabLabel = cat === 'announcement' ? 'ประกาศ' : (cat === 'certificate' ? 'หนังสือรับรอง' : 'คำสั่ง');
                return {
                  id: String(r?.id || ''),
                  tab,
                  tabLabel,
                  docNumber: String(r?.docNumber || r?.receiveNumber || '—'),
                  title: String(r?.title || 'ไม่ระบุเรื่อง'),
                  department: String(r?.department || '—'),
                  date: String(r?.date || r?.registerDate || '').slice(0, 10),
                  status: String(r?.status || 'ลงทะเบียน'),
                  sortTs: String(r?.createdAt || r?.registerDate || r?.date || ''),
                };
              });
            try {
              const [rows] = await conn.query(`SELECT id, docNumber, title, department, date, registerDate, status, category, createdAt, secrecy FROM \`admin_documents\`${whereSql} ORDER BY createdAt DESC LIMIT 6`);
              return Array.isArray(rows) ? mapAdmin(rows) : [];
            } catch {
              try {
                const [rows] = await conn.query(`SELECT id, docNumber, title, department, date, registerDate, status, category, createdAt FROM \`admin_documents\` ORDER BY createdAt DESC LIMIT 6`);
                return Array.isArray(rows) ? mapAdmin(rows) : [];
              } catch {
                return [];
              }
            }
          })(),
        ]);

        let visibleWorkflowCount = workflowCount;
        if (!includeSecret && workflowCount > 0) {
          try {
            const secretIds = new Set();
            for (const tbl of ['inbox_documents', 'outbox_documents', 'admin_documents', 'circular_documents', 'internal_documents']) {
              try {
                const [sRows] = await conn.query(`SELECT id FROM \`${tbl}\` WHERE COALESCE(NULLIF(TRIM(secrecy), ''), 'ปกติ') != 'ปกติ'`);
                if (Array.isArray(sRows)) {
                  for (const sr of sRows) secretIds.add(String(sr?.id || ''));
                }
              } catch {}
            }
            if (secretIds.size > 0) {
              const [wfRows] = await conn.query('SELECT docId FROM workflow_instances');
              if (Array.isArray(wfRows)) {
                visibleWorkflowCount = wfRows.filter((w) => !secretIds.has(String(w?.docId || ''))).length;
              }
            }
          } catch {}
        }

        const recentDocs = [...recentInbox, ...recentOutbox, ...recentAdminRaw]
          .sort((a, b) => String(b.sortTs).localeCompare(String(a.sortTs)))
          .slice(0, 8)
          .map(({ sortTs: _ignored, ...doc }) => doc);

        return {
          inboxCount,
          unreadInboxCount,
          outboxCount,
          adminDocsCount,
          ordersCount,
          announcementsCount,
          certificatesCount,
          circularCount,
          internalCount,
          totalDocs: inboxCount + outboxCount + adminDocsCount + circularCount + internalCount,
          workflowCount: visibleWorkflowCount,
          folderCount,
          mode: 'unified_mysql',
          recentDocs,
        };
      } catch {
        // fall through to local JSON
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const db = readLocalDbStore();
    const filterVisible = (arr) => (Array.isArray(arr) ? arr : []).filter((d) => includeSecret || !isSecretSecrecy(d?.secrecy));
    const rawInbox = Array.isArray(db.inbox_documents) ? db.inbox_documents : [];
    const rawOutbox = Array.isArray(db.outbox_documents) ? db.outbox_documents : [];
    const rawAdmin = Array.isArray(db.admin_documents) ? db.admin_documents : [];
    const rawCircular = Array.isArray(db.circular_documents) ? db.circular_documents : [];
    const rawInternal = Array.isArray(db.internal_documents) ? db.internal_documents : [];
    const inboxArr = filterVisible(rawInbox);
    const outboxArr = filterVisible(rawOutbox);
    const adminArr = filterVisible(rawAdmin);
    const circularArr = filterVisible(rawCircular);
    const internalArr = filterVisible(rawInternal);
    const hiddenIds = new Set();
    if (!includeSecret) {
      [...rawInbox, ...rawOutbox, ...rawAdmin, ...rawCircular, ...rawInternal].forEach((d) => {
        if (isSecretSecrecy(d?.secrecy) && d?.id != null) hiddenIds.add(String(d.id));
      });
    }
    const wfArr = (Array.isArray(db.workflow_instances) ? db.workflow_instances : [])
      .filter((w) => includeSecret || !hiddenIds.has(String(w?.docId || '')));
    const folderArr = Array.isArray(db.folders) ? db.folders : [];
    const doneSet = new Set(['completed', 'archived', 'done', 'ดำเนินการแล้ว', 'เสร็จสิ้น', 'จัดเก็บแล้ว']);
    const unreadInboxCount = inboxArr.filter((d) => !doneSet.has(String(d?.status || '').trim().toLowerCase())).length;
    const mapLocalDoc = (d, tab, tabLabel) => ({
      id: String(d?.id || ''),
      tab,
      tabLabel,
      docNumber: String(d?.docNumber || d?.receiveNumber || '—'),
      title: String(d?.title || 'ไม่ระบุเรื่อง'),
      department: String(d?.department || '—'),
      date: String(d?.date || d?.registerDate || '').slice(0, 10),
      status: String(d?.status || 'ลงทะเบียน'),
      sortTs: String(d?.createdAt || d?.registerDate || d?.date || ''),
    });
    const ordersCount = adminArr.filter((d) => !d?.category || String(d.category).trim().toLowerCase() === 'order').length;
    const announcementsCount = adminArr.filter((d) => String(d?.category || '').trim().toLowerCase() === 'announcement').length;
    const certificatesCount = adminArr.filter((d) => String(d?.category || '').trim().toLowerCase() === 'certificate').length;
    const recentDocs = [
      ...inboxArr.slice(0, 6).map((d) => mapLocalDoc(d, 'inbox', 'หนังสือรับ')),
      ...outboxArr.slice(0, 6).map((d) => mapLocalDoc(d, 'outbox', 'หนังสือส่ง')),
      ...adminArr.slice(0, 6).map((d) => {
        const cat = String(d?.category || 'order').trim().toLowerCase();
        const tab = cat === 'announcement' ? 'announcements' : (cat === 'certificate' ? 'certificates' : 'orders');
        const tabLabel = cat === 'announcement' ? 'ประกาศ' : (cat === 'certificate' ? 'หนังสือรับรอง' : 'คำสั่ง');
        return mapLocalDoc(d, tab, tabLabel);
      }),
    ]
      .sort((a, b) => String(b.sortTs).localeCompare(String(a.sortTs)))
      .slice(0, 8)
      .map(({ sortTs: _ignored, ...doc }) => doc);

    return {
      inboxCount: inboxArr.length,
      unreadInboxCount,
      outboxCount: outboxArr.length,
      adminDocsCount: adminArr.length,
      ordersCount,
      announcementsCount,
      certificatesCount,
      circularCount: circularArr.length,
      internalCount: internalArr.length,
      totalDocs: inboxArr.length + outboxArr.length + adminArr.length + circularArr.length + internalArr.length,
      workflowCount: wfArr.length,
      folderCount: folderArr.length,
      mode: 'local_json',
      recentDocs,
    };
  }

  async function exportSarabanDatabaseSnapshot() {
    const data = {};
    const stats = {};
    const localDb = readLocalDbStore();

    if (ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        for (const table of SARABAN_ONLY_MYSQL_TABLES) {
          try {
            const [rows] = await conn.query(`SELECT * FROM \`${table}\``);
            const arr = Array.isArray(rows) ? rows : [];
            data[table] = arr;
            stats[table] = arr.length;
          } catch {
            data[table] = [];
            stats[table] = 0;
          }
        }
        for (const col of SARABAN_ONLY_COLLECTIONS) {
          if (!(col in data) || (data[col].length === 0 && Array.isArray(localDb[col]) && localDb[col].length > 0)) {
            const arr = Array.isArray(localDb[col]) ? JSON.parse(JSON.stringify(localDb[col])) : [];
            data[col] = arr;
            stats[col] = arr.length;
          }
        }
        return { data, stats };
      } catch {
        // fallback below
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    for (const col of SARABAN_ONLY_COLLECTIONS) {
      const arr = Array.isArray(localDb[col]) ? JSON.parse(JSON.stringify(localDb[col])) : [];
      data[col] = arr;
      stats[col] = arr.length;
    }
    return { data, stats };
  }

  async function purgeSarabanDatabase() {
    if (fs.existsSync(DB_STORE_PATH)) {
      const localDb = readLocalDbStore();
      for (const col of SARABAN_ONLY_COLLECTIONS) {
        delete localDb[col];
      }
      writeLocalDbStore(localDb);
    }

    if (ctx.db.isMysqlConfigured()) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
        for (const table of SARABAN_ONLY_MYSQL_TABLES) {
          try {
            await conn.query(`DROP TABLE IF EXISTS \`${table}\``);
          } catch {}
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[SarabanDb] MySQL purge warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
  }

  function serializeSarabanMysqlVal(val) {
    if (val === undefined) return null;
    if (val === null) return null;
    if (typeof val === 'boolean') return val ? 1 : 0;
    if (typeof val === 'object') {
      try {
        return JSON.stringify(val);
      } catch {
        return null;
      }
    }
    return val;
  }

  async function restoreSarabanDatabase(snapshot, opts = {}) {
    if (!snapshot || typeof snapshot !== 'object') {
      throw new Error('ข้อมูลฐานข้อมูลของโมดูลสารบรรณไม่ถูกต้อง');
    }
    const localDb = readLocalDbStore();
    const stats = {};
    for (const col of SARABAN_ONLY_COLLECTIONS) {
      const rawArr = snapshot[col];
      if (Array.isArray(rawArr)) {
        localDb[col] = JSON.parse(JSON.stringify(rawArr));
        stats[col] = localDb[col].length;
      } else if (!Array.isArray(localDb[col])) {
        localDb[col] = [];
        stats[col] = 0;
      } else {
        stats[col] = localDb[col].length;
      }
    }
    writeLocalDbStore(localDb);
    const shouldForceMysql = opts?.setupMysql !== false;
    if (shouldForceMysql && ctx.db.isMysqlConfigured()) {
      await ensureTablesInMysql(SARABAN_ONLY_MYSQL_TABLES);
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: true });
        await conn.query('SET FOREIGN_KEY_CHECKS = 0').catch(() => {});
        const tblList = SARABAN_ONLY_COLLECTIONS.filter((c) => SARABAN_ONLY_MYSQL_TABLES.includes(c));
        const colMap = new Map();
        if (tblList.length > 0) {
          const ph = tblList.map(() => '?').join(', ');
          const [colRows] = await conn.query(
            `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS colName
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${ph})`,
            tblList
          );
          for (const r of Array.isArray(colRows) ? colRows : []) {
            const tn = String(r?.tableName || r?.TABLE_NAME || '').trim();
            const cn = String(r?.colName || r?.COLUMN_NAME || '').trim();
            if (!tn || !cn) continue;
            if (!colMap.has(tn)) colMap.set(tn, []);
            colMap.get(tn).push(cn);
          }
        }
        for (const col of tblList) {
          const rows = Array.isArray(snapshot[col]) ? snapshot[col] : [];
          if (rows.length === 0) continue;
          const allowedCols = colMap.get(col) || [];
          const allowedSet = new Set(allowedCols);
          for (const row of rows) {
            if (!row || typeof row !== 'object') continue;
            const keys = Object.keys(row).filter((k) => allowedSet.size === 0 || allowedSet.has(k));
            if (keys.length === 0) continue;
            const colsSql = keys.map((k) => `\`${k}\``).join(', ');
            const valsSql = keys.map(() => '?').join(', ');
            const params = keys.map((k) => serializeSarabanMysqlVal(row[k]));
            if (col === 'saraban_settings') {
              await conn.query(
                `INSERT INTO \`saraban_settings\` (${colsSql}) VALUES (${valsSql})
                 ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)`,
                params
              );
            } else {
              await conn.query(`INSERT IGNORE INTO \`${col}\` (${colsSql}) VALUES (${valsSql})`, params);
            }
          }
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      } catch (err) {
        console.warn('[SarabanDb] Snapshot MySQL sync warning:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    try {
      const wfRes = await seedStandardWorkflowTemplates({ onlyIfEmpty: false, forceMysql: shouldForceMysql });
      if (wfRes && typeof wfRes.totalCount === 'number') {
        stats.workflow_templates = wfRes.totalCount;
      }
    } catch (err) {
      console.warn('[SarabanDb] Standard workflow template seed on restore skipped:', err instanceof Error ? err.message : String(err));
    }
    try {
      const nrRes = await seedStandardNumberingRules({ onlyIfEmpty: false, forceMysql: shouldForceMysql });
      if (nrRes && typeof nrRes.totalCount === 'number') {
        stats.numbering_rules = nrRes.totalCount;
      }
    } catch (err) {
      console.warn('[SarabanDb] Standard numbering rules seed on restore skipped:', err instanceof Error ? err.message : String(err));
    }
    return stats;
  }

  async function ensureSarabanSchemaAfterInstall() {
    await ensureTablesInMysql(SARABAN_ONLY_MYSQL_TABLES);
    try {
      await seedStandardWorkflowTemplates({ onlyIfEmpty: false, forceMysql: true });
    } catch (err) {
      console.warn('[SarabanDb] Standard workflow template seed on install skipped:', err instanceof Error ? err.message : String(err));
    }
    try {
      await seedStandardNumberingRules({ onlyIfEmpty: false, forceMysql: true });
    } catch (err) {
      console.warn('[SarabanDb] Standard numbering rules seed on install skipped:', err instanceof Error ? err.message : String(err));
    }
  }

  async function ensureSarabanSettingsTable(conn) {
    try {
      await conn.query(SARABAN_SETTINGS_TABLE_SQL);
    } catch {}
  }

  function buildSettingsFromRows(rows) {
    const arr = Array.isArray(rows) ? rows : [];
    const map = new Map();
    let latestUpdatedBy = '';
    let latestUpdatedAt = '';
    for (const row of arr) {
      const k = String(row?.settingKey || '').trim();
      if (!k) continue;
      map.set(k, row?.settingValue ?? '');
      const uAt = String(row?.updatedAt || '').trim();
      if (uAt && (!latestUpdatedAt || uAt.localeCompare(latestUpdatedAt) > 0)) {
        latestUpdatedAt = uAt;
        latestUpdatedBy = String(row?.updatedBy || '').trim();
      }
    }
    const rawYear = map.get('active_year');
    const hasConfiguredYear = /^\d{4}$/.test(String(rawYear || '').trim()) &&
      Number(rawYear) >= 2500 && Number(rawYear) <= 2700;
    return {
      activeYear: hasConfiguredYear ? String(rawYear).trim() : getDefaultThaiYear(),
      note: String(map.get('active_year_note') || '').trim(),
      isConfigured: hasConfiguredYear,
      updatedBy: latestUpdatedBy,
      updatedAt: latestUpdatedAt,
    };
  }

  function readLocalSettingsRows(localDb) {
    if (Array.isArray(localDb?.saraban_settings)) {
      return localDb.saraban_settings;
    }
    if (localDb?.saraban_settings && typeof localDb.saraban_settings === 'object') {
      const obj = localDb.saraban_settings;
      const out = [];
      if (obj.activeYear) {
        out.push({ settingKey: 'active_year', settingValue: String(obj.activeYear), updatedBy: obj.updatedBy || '', updatedAt: obj.updatedAt || '' });
      }
      if (obj.note !== undefined) {
        out.push({ settingKey: 'active_year_note', settingValue: String(obj.note || ''), updatedBy: obj.updatedBy || '', updatedAt: obj.updatedAt || '' });
      }
      return out;
    }
    return [];
  }

  async function getSarabanSettings() {
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureSarabanSettingsTable(conn);
        const [rows] = await conn.query('SELECT settingKey, settingValue, updatedBy, updatedAt FROM saraban_settings');
        if (Array.isArray(rows) && rows.length > 0) {
          return buildSettingsFromRows(rows);
        }
      } catch (err) {
        console.warn('[SarabanDb] MySQL saraban_settings read fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    return buildSettingsFromRows(readLocalSettingsRows(localDb));
  }

  async function updateSarabanSettings(input = {}) {
    const rawYear = String(input.activeYear ?? '').trim();
    const numYear = Number(rawYear);
    if (!/^\d{4}$/.test(rawYear) || !Number.isInteger(numYear) || numYear < 2500 || numYear > 2700) {
      throw new Error('กรุณาระบุปี พ.ศ. เป็นตัวเลข 4 หลัก ระหว่าง 2500 ถึง 2700');
    }
    const activeYear = rawYear;
    const note = String(input.note ?? '').trim().slice(0, 500);
    const updatedBy = String(input.updatedBy || '').trim().slice(0, 200);
    const resetRuleSeqs = Boolean(input.resetRuleSeqs === true || input.resetRuleSeqs === 'true' || input.resetRuleSeqs === 1 || input.resetRuleSeqs === '1');
    const nowIso = new Date().toISOString();

    const rowsToSave = [
      { settingKey: 'active_year', settingValue: activeYear, updatedBy, updatedAt: nowIso },
      { settingKey: 'active_year_note', settingValue: note, updatedBy, updatedAt: nowIso },
    ];

    let updatedRulesCount = 0;

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      let inTx = false;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureSarabanSettingsTable(conn);
        await conn.beginTransaction();
        inTx = true;
        for (const r of rowsToSave) {
          await conn.query(
            `INSERT INTO saraban_settings (settingKey, settingValue, updatedBy, updatedAt)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE settingValue = VALUES(settingValue), updatedBy = VALUES(updatedBy), updatedAt = VALUES(updatedAt)`,
            [r.settingKey, r.settingValue, r.updatedBy, r.updatedAt]
          );
        }
        if (resetRuleSeqs) {
          const [uRes] = await conn.query(
            'UPDATE numbering_rules SET year = ?, currentSeq = GREATEST(COALESCE(startSeq, 1) - 1, 0)',
            [activeYear]
          );
          updatedRulesCount = Number(uRes?.affectedRows ?? 0);
        } else {
          const [uRes] = await conn.query('UPDATE numbering_rules SET year = ?', [activeYear]);
          updatedRulesCount = Number(uRes?.affectedRows ?? 0);
        }
        await conn.commit();
        inTx = false;
      } catch (err) {
        if (inTx && conn) await conn.rollback().catch(() => {});
        console.warn('[SarabanDb] MySQL saraban_settings update fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    // Always mirror into local JSON store as well
    try {
      const localDb = readLocalDbStore();
      const existingRows = readLocalSettingsRows(localDb).filter(
        (r) => r?.settingKey !== 'active_year' && r?.settingKey !== 'active_year_note'
      );
      localDb.saraban_settings = [...existingRows, ...rowsToSave];
      if (Array.isArray(localDb.numbering_rules)) {
        let localUpdated = 0;
        localDb.numbering_rules = localDb.numbering_rules.map((r) => {
          localUpdated += 1;
          if (resetRuleSeqs) {
            const baseSeq = Math.max(0, (Number(r?.startSeq) || 1) - 1);
            return { ...r, year: activeYear, currentSeq: baseSeq };
          }
          return { ...r, year: activeYear };
        });
        if (updatedRulesCount === 0) updatedRulesCount = localUpdated;
      }
      writeLocalDbStore(localDb);
    } catch (err) {
      console.warn('[SarabanDb] Local JSON saraban_settings mirror warning:', err instanceof Error ? err.message : String(err));
    }

    return {
      settings: buildSettingsFromRows(rowsToSave),
      updatedRulesCount,
      resetSeqs: resetRuleSeqs,
    };
  }

  async function getSarabanWorkspaceSnapshot(username, opts = {}) {
    const includeSecret = opts?.includeSecret !== false;
    const status = getSarabanDbStatus();
    const useMysql = Boolean(status.online && ctx.db.isMysqlConfigured());
    const localDb = readLocalDbStore();

    const docs = { inbox: [], outbox: [], admin_docs: [], circular: [], internal: [] };
    let folders = [];
    let workflows = [];
    let workflowTemplates = [];
    let numberingRules = [];
    let reservedNumbers = [];
    let scheduledReservations = [];
    let fileCodes = [];
    let recycleBin = [];
    let favorites = [];
    let settings = buildSettingsFromRows(readLocalSettingsRows(localDb));
    let mode = useMysql ? 'unified_mysql' : 'local_json';

    if (useMysql) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const safeSelect = async (sql, params = []) => {
          try {
            const [rows] = await conn.query(sql, params);
            return Array.isArray(rows) ? rows : [];
          } catch {
            return null;
          }
        };

        const tabs = ['inbox', 'outbox', 'admin_docs', 'circular', 'internal'];
        for (const tab of tabs) {
          const tbl = SARABAN_TABLE_MAP[tab];
          const rows = await safeSelect(`SELECT * FROM \`${tbl}\` ORDER BY createdAt DESC LIMIT 300`);
          if (rows !== null) {
            docs[tab] = rows.map((r) => normalizeSarabanDoc(r, tab));
          } else {
            const arr = Array.isArray(localDb[tbl]) ? localDb[tbl] : [];
            docs[tab] = arr.map((r) => normalizeSarabanDoc(r, tab));
          }
        }

        const fRows = await safeSelect('SELECT * FROM folders ORDER BY id ASC');
        folders = fRows !== null ? fRows : (Array.isArray(localDb.folders) ? localDb.folders : []);

        const wfRows = await safeSelect('SELECT * FROM workflow_instances ORDER BY startedAt DESC LIMIT 200');
        workflows = (wfRows !== null ? wfRows : (Array.isArray(localDb.workflow_instances) ? localDb.workflow_instances : []))
          .map((w) => normalizeWorkflowInstance(w));

        const wtRows = await safeSelect('SELECT * FROM workflow_templates ORDER BY createdAt DESC');
        workflowTemplates = (wtRows !== null ? wtRows : (Array.isArray(localDb.workflow_templates) ? localDb.workflow_templates : []))
          .map((t) => normalizeWorkflowTemplate(t));

        const nrRows = await safeSelect('SELECT * FROM numbering_rules ORDER BY id ASC');
        numberingRules = nrRows !== null ? nrRows : (Array.isArray(localDb.numbering_rules) ? localDb.numbering_rules : []);

        await expireOverdueReservationsMysql(conn);
        const resvRows = await safeSelect('SELECT * FROM reserved_numbers ORDER BY id DESC LIMIT 500');
        reservedNumbers = (resvRows !== null ? resvRows : (Array.isArray(localDb.reserved_numbers) ? localDb.reserved_numbers : []))
          .map((r) => normalizeReservedNumber(r));

        await ensureScheduledReservationsSchemaMysql(conn);
        const srRows = await safeSelect('SELECT * FROM scheduled_reservations ORDER BY id DESC LIMIT 200');
        scheduledReservations = (srRows !== null ? srRows : (Array.isArray(localDb.scheduled_reservations) ? localDb.scheduled_reservations : []))
          .map((r) => normalizeScheduledReservation(r));

        const fcRows = await safeSelect('SELECT * FROM file_codes ORDER BY id ASC');
        fileCodes = fcRows !== null ? fcRows : (Array.isArray(localDb.file_codes) ? localDb.file_codes : []);

        await ensureSarabanSettingsTable(conn);
        const stRows = await safeSelect('SELECT settingKey, settingValue, updatedBy, updatedAt FROM saraban_settings');
        if (stRows !== null && stRows.length > 0) {
          settings = buildSettingsFromRows(stRows);
        }

        const rbRows = await safeSelect('SELECT id, docId, docType, title, docNumber, deletedAt, deletedBy, originalData FROM recycle_bin ORDER BY deletedAt DESC LIMIT 150');
        recycleBin = rbRows !== null ? rbRows : (Array.isArray(localDb.recycle_bin) ? localDb.recycle_bin : []);

        if (username) {
          const favRows = await safeSelect('SELECT docId, docType FROM user_favorites WHERE username = ?', [username]);
          if (favRows !== null) {
            favorites = favRows.map((f) => ({ docId: String(f.docId || ''), docType: String(f.docType || '') }));
          } else {
            const arr = Array.isArray(localDb.user_favorites) ? localDb.user_favorites : [];
            favorites = arr
              .filter((f) => String(f?.username || '') === username)
              .map((f) => ({ docId: String(f.docId || ''), docType: String(f.docType || '') }));
          }
        }
      } catch {
        mode = 'local_json';
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    if (mode === 'local_json') {
      const tabs = ['inbox', 'outbox', 'admin_docs', 'circular', 'internal'];
      for (const tab of tabs) {
        const tbl = SARABAN_TABLE_MAP[tab];
        const arr = Array.isArray(localDb[tbl]) ? localDb[tbl] : [];
        docs[tab] = arr
          .map((r) => normalizeSarabanDoc(r, tab))
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      }
      folders = Array.isArray(localDb.folders) ? localDb.folders : [];
      workflows = (Array.isArray(localDb.workflow_instances) ? localDb.workflow_instances : [])
        .map((w) => normalizeWorkflowInstance(w))
        .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
      workflowTemplates = (Array.isArray(localDb.workflow_templates) ? localDb.workflow_templates : [])
        .map((t) => normalizeWorkflowTemplate(t))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      numberingRules = Array.isArray(localDb.numbering_rules) ? localDb.numbering_rules : [];
      if (expireOverdueReservationsJson(localDb)) {
        writeLocalDbStore(localDb);
      }
      reservedNumbers = (Array.isArray(localDb.reserved_numbers) ? localDb.reserved_numbers : [])
        .map((r) => normalizeReservedNumber(r))
        .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
      scheduledReservations = (Array.isArray(localDb.scheduled_reservations) ? localDb.scheduled_reservations : [])
        .map((r) => normalizeScheduledReservation(r))
        .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
      fileCodes = Array.isArray(localDb.file_codes) ? localDb.file_codes : [];
      recycleBin = Array.isArray(localDb.recycle_bin) ? localDb.recycle_bin : [];
      if (username) {
        const arr = Array.isArray(localDb.user_favorites) ? localDb.user_favorites : [];
        favorites = arr
          .filter((f) => String(f?.username || '') === username)
          .map((f) => ({ docId: String(f.docId || ''), docType: String(f.docType || '') }));
      }
    }

    // Compute numbering previews against ALL docs (including secret docs) to avoid sequence collisions
    const activeThaiYear = settings.activeYear || getDefaultThaiYear();
    const enrichedNumberingRules = numberingRules.map((rule) => {
      const ruleWithActiveYear = { ...rule, year: activeThaiYear };
      const nextInfo = findNextAvailableSequence(ruleWithActiveYear, {
        reservations: reservedNumbers,
        docsByTab: docs,
        year: activeThaiYear,
        isCircular: String(rule.docType || '').includes('เวียน'),
      });
      return {
        ...ruleWithActiveYear,
        nextAvailableSeq: nextInfo.nextSeq,
        nextSampleNumber: nextInfo.formattedNumber,
        skippedReservedSeqs: nextInfo.skippedReservedSeqs,
        activeReservedCount: nextInfo.activeReservedCount,
      };
    });

    // Apply secret document filtering after sequence calculation when user lacks saraban_view_secret
    const hiddenDocIds = new Set();
    const visibleDocs = { inbox: [], outbox: [], admin_docs: [], circular: [], internal: [] };
    ['inbox', 'outbox', 'admin_docs', 'circular', 'internal'].forEach((tab) => {
      visibleDocs[tab] = docs[tab].filter((d) => {
        if (!includeSecret && isSecretSecrecy(d.secrecy)) {
          hiddenDocIds.add(String(d.id));
          return false;
        }
        return true;
      });
    });

    const visibleWorkflows = includeSecret
      ? workflows
      : workflows.filter((w) => !hiddenDocIds.has(String(w.docId || '')));

    const visibleRecycleBin = recycleBin
      .filter((r) => {
        if (includeSecret) return true;
        const orig = safeJsonParse(r?.originalData, {});
        return !isSecretSecrecy(orig?.secrecy);
      })
      .map((r) => ({
        id: String(r?.id ?? r?.docId ?? ''),
        docId: String(r?.docId || ''),
        docType: String(r?.docType || 'inbox'),
        title: String(r?.title || 'ไม่ระบุเรื่อง'),
        docNumber: String(r?.docNumber || ''),
        deletedAt: String(r?.deletedAt || ''),
        deletedBy: String(r?.deletedBy || ''),
      }));

    const existingDocIds = new Set(
      ['inbox', 'outbox', 'admin_docs', 'circular', 'internal'].flatMap((t) => visibleDocs[t].map((d) => String(d.id)))
    );
    const visibleFavorites = favorites.filter((f) => !hiddenDocIds.has(String(f.docId)));
    const validFavoritesCount = visibleFavorites.filter((f) => existingDocIds.has(String(f.docId))).length;

    const activeReservedCount = reservedNumbers.filter((r) => r.status === 'reserved').length;
    const usedReservedCount = reservedNumbers.filter((r) => r.status === 'used').length;
    const activeScheduledResvCount = scheduledReservations.filter((s) => s.isActive).length;

    const ordersCount = visibleDocs.admin_docs.filter((d) => !d.category || d.category === 'order').length;
    const announcementsCount = visibleDocs.admin_docs.filter((d) => d.category === 'announcement').length;
    const certificatesCount = visibleDocs.admin_docs.filter((d) => d.category === 'certificate').length;

    const doneSet = WORKFLOW_DONE_STATUSES;
    const unreadInboxCount = visibleDocs.inbox.filter((d) => !doneSet.has(d.status.trim().toLowerCase())).length;
    const activeWorkflowCount = visibleWorkflows.filter((w) => w.status === 'active').length;
    const overdueWorkflowCount = visibleWorkflows.filter((w) => w.status === 'active' && w.slaStatus === 'OVERDUE').length;
    const warningWorkflowCount = visibleWorkflows.filter((w) => w.status === 'active' && w.slaStatus === 'WARNING').length;
    const completedWorkflowCount = visibleWorkflows.filter((w) => w.status === 'completed').length;

    return {
      mode,
      summary: {
        inboxCount: visibleDocs.inbox.length,
        unreadInboxCount,
        outboxCount: visibleDocs.outbox.length,
        adminDocsCount: visibleDocs.admin_docs.length,
        ordersCount,
        announcementsCount,
        certificatesCount,
        circularCount: visibleDocs.circular.length,
        internalCount: visibleDocs.internal.length,
        totalDocs: visibleDocs.inbox.length + visibleDocs.outbox.length + visibleDocs.admin_docs.length + visibleDocs.circular.length + visibleDocs.internal.length,
        workflowCount: visibleWorkflows.length,
        activeWorkflowCount,
        overdueWorkflowCount,
        warningWorkflowCount,
        completedWorkflowCount,
        folderCount: folders.length,
        recycleCount: visibleRecycleBin.length,
        favoritesCount: validFavoritesCount,
        templatesCount: workflowTemplates.length,
        numberingRulesCount: enrichedNumberingRules.length,
        fileCodesCount: fileCodes.length,
        activeReservedCount,
        usedReservedCount,
        totalReservedCount: reservedNumbers.length,
        scheduledResvCount: scheduledReservations.length,
        activeScheduledResvCount,
        activeYear: activeThaiYear,
      },
      settings,
      docs: visibleDocs,
      folders: folders.map((f) => ({
        id: Number(f?.id || 0),
        name: String(f?.name || ''),
        description: String(f?.description || ''),
        createdAt: String(f?.createdAt || ''),
      })),
      workflows: visibleWorkflows,
      workflowTemplates,
      numberingRules: enrichedNumberingRules,
      reservedNumbers,
      scheduledReservations,
      fileCodes,
      recycleBin: visibleRecycleBin,
      favorites: visibleFavorites,
    };
  }

  async function expireOverdueReservationsMysql(conn) {
    try {
      const [rows] = await conn.query("SELECT id, expiresAt FROM reserved_numbers WHERE status IN ('reserved', 'active') AND expiresAt IS NOT NULL AND expiresAt != ''");
      if (!Array.isArray(rows) || rows.length === 0) return 0;
      const nowMs = Date.now();
      let changed = 0;
      for (const r of rows) {
        const expMs = Date.parse(String(r.expiresAt || ''));
        if (Number.isFinite(expMs) && expMs < nowMs) {
          await conn.query("UPDATE reserved_numbers SET status = 'expired' WHERE id = ?", [r.id]);
          changed += 1;
        }
      }
      return changed;
    } catch {
      return 0;
    }
  }

  function expireOverdueReservationsJson(localDb) {
    if (!Array.isArray(localDb?.reserved_numbers)) return false;
    const nowMs = Date.now();
    let changed = false;
    for (let i = 0; i < localDb.reserved_numbers.length; i++) {
      const r = localDb.reserved_numbers[i];
      if (!r) continue;
      const st = String(r.status || 'reserved').trim().toLowerCase();
      if ((st === 'reserved' || st === 'active') && r.expiresAt) {
        const expMs = Date.parse(String(r.expiresAt));
        if (Number.isFinite(expMs) && expMs < nowMs) {
          localDb.reserved_numbers[i] = { ...r, status: 'expired' };
          changed = true;
        }
      }
    }
    return changed;
  }

  async function loadMinimalDocsByTabMysql(conn, tabs) {
    const out = {};
    for (const tab of tabs) {
      const tbl = SARABAN_TABLE_MAP[tab];
      if (!tbl) continue;
      try {
        const extraCols = (tbl === 'outbox_documents' || tbl === 'internal_documents') ? ', category, isCircular' : (tbl === 'admin_documents' ? ', category' : '');
        const recvCol = tbl === 'admin_documents' ? '' : ', receiveNumber';
        const [rows] = await conn.query(`SELECT id, docNumber, year${recvCol}${extraCols} FROM \`${tbl}\``);
        out[tab] = Array.isArray(rows) ? rows : [];
      } catch {
        out[tab] = [];
      }
    }
    return out;
  }

  function loadDocsByTabJson(localDb, tabs) {
    const out = {};
    for (const tab of tabs) {
      const tbl = SARABAN_TABLE_MAP[tab];
      if (!tbl) continue;
      out[tab] = Array.isArray(localDb?.[tbl]) ? localDb[tbl] : [];
    }
    return out;
  }

  async function listNumberingRules() {
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM numbering_rules ORDER BY id ASC');
        return Array.isArray(rows) ? rows : [];
      } catch {
        // fallback to JSON
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    return Array.isArray(localDb.numbering_rules) ? localDb.numbering_rules : [];
  }

  async function listReservedNumbers(filters = {}) {
    let rows = [];
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await expireOverdueReservationsMysql(conn);
        const [resRows] = await conn.query('SELECT * FROM reserved_numbers ORDER BY id DESC LIMIT 1000');
        rows = Array.isArray(resRows) ? resRows.map((r) => normalizeReservedNumber(r)) : [];
      } catch {
        const localDb = readLocalDbStore();
        if (expireOverdueReservationsJson(localDb)) writeLocalDbStore(localDb);
        rows = (Array.isArray(localDb.reserved_numbers) ? localDb.reserved_numbers : []).map((r) => normalizeReservedNumber(r));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    } else {
      const localDb = readLocalDbStore();
      if (expireOverdueReservationsJson(localDb)) writeLocalDbStore(localDb);
      rows = (Array.isArray(localDb.reserved_numbers) ? localDb.reserved_numbers : []).map((r) => normalizeReservedNumber(r));
    }

    const statusFilter = String(filters?.status || '').trim().toLowerCase();
    const ruleIdFilter = Number(filters?.ruleId || 0);
    const docTypeFilter = String(filters?.docType || '').trim().toLowerCase();
    const q = String(filters?.q || '').trim().toLowerCase();
    return rows
      .filter((r) => {
        if (statusFilter && statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (Number.isFinite(ruleIdFilter) && ruleIdFilter > 0 && Number(r.ruleId) !== ruleIdFilter) return false;
        if (docTypeFilter && r.docType.toLowerCase() !== docTypeFilter) return false;
        if (q) {
          const hay = `${r.numberString} ${r.docType} ${r.department} ${r.reservedBy} ${r.reservedFor}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  }

  async function previewNextDocumentNumber(docTab, opts = {}) {
    const settings = await getSarabanSettings();
    const activeYear = settings.activeYear || getDefaultThaiYear();
    const rules = (await listNumberingRules()).map((r) => ({ ...r, year: activeYear }));
    const reservations = await listReservedNumbers({});
    const targetField = getNumberingTargetField(docTab);
    const { matched, isCircular } = matchAndRankNumberingRules(rules, docTab, { ...opts, year: activeYear });
    const requestedId = Number(opts?.ruleId || 0);
    let selectedRule = null;
    if (Number.isFinite(requestedId) && requestedId > 0) {
      selectedRule = rules.find((r) => Number(r?.id) === requestedId && isNumberingRuleActive(r)) || null;
    }
    if (!selectedRule && matched.length > 0) {
      selectedRule = matched[0];
    }

    let docsByTab = {};
    if (selectedRule) {
      const tabs = getRelevantDocTabsForRule(selectedRule);
      if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
        let conn = null;
        try {
          conn = await ctx.db.openMysqlConnection();
          docsByTab = await loadMinimalDocsByTabMysql(conn, tabs);
        } catch {
          docsByTab = loadDocsByTabJson(readLocalDbStore(), tabs);
        } finally {
          if (conn) await conn.end().catch(() => {});
        }
      } else {
        docsByTab = loadDocsByTabJson(readLocalDbStore(), tabs);
      }
    }

    const effectiveYear = activeYear;
    const nextInfo = selectedRule
      ? findNextAvailableSequence(selectedRule, {
          reservations,
          docsByTab,
          year: effectiveYear,
          month: opts?.month,
          isCircular,
        })
      : { nextSeq: 0, formattedNumber: '', skippedReservedSeqs: [], skippedOccupiedSeqs: [], activeReservedCount: 0 };
    const activeReservations = selectedRule
      ? reservations.filter((r) => r.status === 'reserved' && reservationMatchesRule(r, selectedRule)).sort((a, b) => a.seqNumber - b.seqNumber)
      : [];
    return {
      targetField,
      isCircular,
      activeYear: effectiveYear,
      matchedRules: matched,
      selectedRule,
      nextSeq: nextInfo.nextSeq,
      formattedNumber: nextInfo.formattedNumber,
      skippedReservedSeqs: nextInfo.skippedReservedSeqs,
      activeReservedCount: nextInfo.activeReservedCount,
      activeReservations,
    };
  }

  async function createSarabanDoc(docType, input = {}) {
    const tbl = SARABAN_TABLE_MAP[docType];
    const nowIso = new Date().toISOString();
    const dateInput = String(input.date || nowIso.slice(0, 10)).slice(0, 10);
    const settings = await getSarabanSettings();
    const configuredActiveYear = settings.activeYear || getDefaultThaiYear();
    const derivedMonth = (() => {
      const m = /^(\d{4})-(\d{2})/.exec(dateInput);
      return m ? m[2] : String(new Date().getMonth() + 1).padStart(2, '0');
    })();
    const thaiYear = configuredActiveYear;
    const todayStr = nowIso.slice(0, 10);
    const id = makeShortId(docType === 'admin_docs' ? 'adm' : docType.slice(0, 3));
    const category = String(input.category || (docType === 'admin_docs' ? 'order' : (docType === 'outbox' ? 'external' : ''))).trim();
    const isCircularFlag = Boolean(
      docType === 'circular' ||
      input.isCircular === true ||
      input.isCircular === 1 ||
      input.isCircular === '1' ||
      input.isCircular === 'true'
    );
    const department = String(input.department || '').trim();
    const targetField = getNumberingTargetField(docType);
    const { candidates: ruleCandidates, isCircular } = getCandidateRuleDocTypes(docType, category, { isCircular: isCircularFlag });
    const candLower = ruleCandidates.map((c) => c.toLowerCase());

    const requestedRuleId = Number(input.ruleId || 0);
    const requestedReservationId = Number(input.reservationId || 0);
    const explicitDisableAuto = input.useAutoNumber === false || input.useAutoNumber === 'false' || input.useAutoNumber === 0;
    const explicitEnableAuto = input.useAutoNumber === true || input.useAutoNumber === 'true' || input.useAutoNumber === 1;
    const rawTargetValue = String(input[targetField] || '').trim();
    const shouldUseReservation = Number.isFinite(requestedReservationId) && requestedReservationId > 0;
    const shouldAutoNumber = !shouldUseReservation && !explicitDisableAuto && (explicitEnableAuto || !rawTargetValue);

    let appliedRule = null;
    let usedReservation = null;

    const doc = {
      id,
      receiveNumber: String(input.receiveNumber || '').trim(),
      docNumber: String(input.docNumber || '').trim(),
      year: thaiYear,
      date: dateInput,
      registerDate: String(input.registerDate || todayStr).slice(0, 10),
      priority: String(input.priority || 'ปกติ').trim(),
      secrecy: String(input.secrecy || 'ปกติ').trim(),
      category,
      isCircular: isCircularFlag ? 1 : 0,
      title: String(input.title || '').trim(),
      fromDept: String(input.fromDept || '').trim(),
      toDept: String(input.toDept || '').trim(),
      department,
      assignee: String(input.assignee || '').trim(),
      note: String(input.note || '').trim(),
      content: String(input.content || '').trim(),
      folderId: input.folderId !== undefined && input.folderId !== null && input.folderId !== '' ? Number(input.folderId) : null,
      status: String(input.status || 'ลงทะเบียน').trim(),
      attachments: sanitizeSarabanAttachments(input.attachments),
      forwardedTo: String(input.forwardedTo || '').trim(),
      forwardedBy: String(input.forwardedBy || '').trim(),
      forwardedAt: String(input.forwardedAt || '').trim(),
      forwardNote: String(input.forwardNote || '').trim(),
      isCentral: 1,
      createdBy: String(input.createdBy || '').trim(),
      createdAt: nowIso,
      updatedBy: '',
      updatedAt: '',
    };

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      let inTx = false;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.beginTransaction();
        inTx = true;
        await expireOverdueReservationsMysql(conn);

        if (shouldUseReservation) {
          const [resvRows] = await conn.query('SELECT * FROM reserved_numbers WHERE id = ? LIMIT 1 FOR UPDATE', [requestedReservationId]);
          const rawResv = Array.isArray(resvRows) && resvRows.length > 0 ? resvRows[0] : null;
          if (!rawResv) throw new Error('ไม่พบรายการจองเลขหนังสือที่เลือก');
          const resv = normalizeReservedNumber(rawResv);
          if (resv.status !== 'reserved') {
            throw new Error(resv.status === 'used' ? 'เลขจองนี้ถูกใช้งานไปแล้ว' : (resv.status === 'expired' ? 'เลขจองนี้หมดอายุแล้ว' : 'เลขจองนี้ถูกยกเลิกแล้ว'));
          }
          if (resv.docType && !candLower.includes(resv.docType.toLowerCase())) {
            throw new Error(`เลขจอง "${resv.numberString}" ไม่ตรงกับประเภททะเบียนเอกสารนี้`);
          }
          doc[targetField] = resv.numberString;
          await conn.query(
            "UPDATE reserved_numbers SET status = 'used', usedAt = ?, usedForDocId = ? WHERE id = ?",
            [nowIso, doc.id, resv.id]
          );
          if (resv.ruleId && resv.seqNumber > 0) {
            const [rRows] = await conn.query('SELECT id, ruleName, currentSeq FROM numbering_rules WHERE id = ? LIMIT 1 FOR UPDATE', [resv.ruleId]);
            const ruleRow = Array.isArray(rRows) && rRows.length > 0 ? rRows[0] : null;
            if (ruleRow) {
              const curSeq = Math.max(0, Number(ruleRow.currentSeq) || 0);
              if (resv.seqNumber > curSeq) {
                await conn.query('UPDATE numbering_rules SET currentSeq = ? WHERE id = ?', [resv.seqNumber, ruleRow.id]);
              }
              appliedRule = {
                id: Number(ruleRow.id),
                ruleName: String(ruleRow.ruleName || ''),
                seq: resv.seqNumber,
                formattedNumber: resv.numberString,
                targetField,
                fromReservation: true,
              };
            }
          }
          usedReservation = { ...resv, status: 'used', usedAt: nowIso, usedForDocId: doc.id };
        } else if (shouldAutoNumber) {
          let ruleRow = null;
          if (Number.isFinite(requestedRuleId) && requestedRuleId > 0) {
            const [rRows] = await conn.query('SELECT * FROM numbering_rules WHERE id = ? LIMIT 1 FOR UPDATE', [requestedRuleId]);
            const found = Array.isArray(rRows) && rRows.length > 0 ? rRows[0] : null;
            if (found && isNumberingRuleActive(found) && candLower.includes(String(found.docType || '').trim().toLowerCase())) {
              ruleRow = found;
            }
          }
          if (!ruleRow) {
            const [allRows] = await conn.query('SELECT * FROM numbering_rules ORDER BY id ASC FOR UPDATE');
            const { matched } = matchAndRankNumberingRules(
              Array.isArray(allRows) ? allRows : [],
              docType,
              { category, department, year: thaiYear, isCircular: isCircularFlag }
            );
            if (matched.length > 0) ruleRow = matched[0];
          }
          if (ruleRow) {
            const [allResv] = await conn.query('SELECT * FROM reserved_numbers FOR UPDATE');
            const ruleForActiveYear = { ...ruleRow, year: thaiYear };
            const docsByTab = await loadMinimalDocsByTabMysql(conn, getRelevantDocTabsForRule(ruleForActiveYear));
            const nextInfo = findNextAvailableSequence(ruleForActiveYear, {
              reservations: Array.isArray(allResv) ? allResv : [],
              docsByTab,
              year: thaiYear,
              month: derivedMonth,
              isCircular,
            });
            await conn.query('UPDATE numbering_rules SET currentSeq = ? WHERE id = ?', [nextInfo.nextSeq, ruleRow.id]);
            doc[targetField] = nextInfo.formattedNumber;
            appliedRule = {
              id: Number(ruleRow.id),
              ruleName: String(ruleRow.ruleName || ''),
              seq: nextInfo.nextSeq,
              formattedNumber: nextInfo.formattedNumber,
              targetField,
              skippedReservedSeqs: nextInfo.skippedReservedSeqs,
            };
          }
        }

        await ensureDocSecrecyColumn(conn, tbl);
        await ensureDocAuditColumns(conn, tbl);
        if (isAdminDocsTable(docType)) {
          await conn.query(
            `INSERT INTO \`${tbl}\` (id, category, docNumber, year, date, secrecy, title, department, assignee, note, content, registerDate, folderId, status, attachments, forwardedTo, forwardedBy, forwardedAt, forwardNote, isCentral, createdBy, updatedBy, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [doc.id, doc.category || 'order', doc.docNumber, doc.year, doc.date, doc.secrecy, doc.title, doc.department, doc.assignee, doc.note, doc.content, doc.registerDate, doc.folderId, doc.status, JSON.stringify(doc.attachments), doc.forwardedTo, doc.forwardedBy, doc.forwardedAt, doc.forwardNote, 1, doc.createdBy, '', '']
          );
        } else if (tbl === 'outbox_documents' || tbl === 'internal_documents') {
          await conn.query(
            `INSERT INTO \`${tbl}\` (id, receiveNumber, year, docNumber, date, priority, secrecy, category, isCircular, title, fromDept, toDept, department, assignee, note, content, registerDate, folderId, status, attachments, forwardedTo, forwardedBy, forwardedAt, forwardNote, isCentral, createdBy, updatedBy, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [doc.id, doc.receiveNumber, doc.year, doc.docNumber, doc.date, doc.priority, doc.secrecy, doc.category, doc.isCircular, doc.title, doc.fromDept, doc.toDept, doc.department, doc.assignee, doc.note, doc.content, doc.registerDate, doc.folderId, doc.status, JSON.stringify(doc.attachments), doc.forwardedTo, doc.forwardedBy, doc.forwardedAt, doc.forwardNote, 1, doc.createdBy, '', '']
          );
        } else {
          await conn.query(
            `INSERT INTO \`${tbl}\` (id, receiveNumber, year, docNumber, date, priority, secrecy, title, fromDept, toDept, department, assignee, note, content, registerDate, folderId, status, attachments, forwardedTo, forwardedBy, forwardedAt, forwardNote, isCentral, createdBy, updatedBy, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [doc.id, doc.receiveNumber, doc.year, doc.docNumber, doc.date, doc.priority, doc.secrecy, doc.title, doc.fromDept, doc.toDept, doc.department, doc.assignee, doc.note, doc.content, doc.registerDate, doc.folderId, doc.status, JSON.stringify(doc.attachments), doc.forwardedTo, doc.forwardedBy, doc.forwardedAt, doc.forwardNote, 1, doc.createdBy, '', '']
          );
        }

        let startedWorkflow = null;
        const wfReq = String(input.workflowTemplateId || '').trim();
        if (wfReq !== 'none' && wfReq !== 'off') {
          try {
            const [wtRows] = await conn.query('SELECT * FROM workflow_templates ORDER BY createdAt DESC');
            const wtList = Array.isArray(wtRows) ? wtRows.map(normalizeWorkflowTemplate) : [];
            const chosenTpl = wfReq && wfReq !== 'auto'
              ? wtList.find((t) => t.id === wfReq)
              : (wfReq === 'auto' ? matchWorkflowTemplateForDoc(wtList, docType, doc) : null);
            if (chosenTpl) {
              const inst = buildWorkflowInstanceRecord(doc, docType, chosenTpl, { actor: input.assignee || '' });
              if (inst) {
                await conn.query(
                  `INSERT INTO workflow_instances (id, docId, docTitle, docNumber, docType, templateId, templateName, currentStepIndex, status, startedAt, dueAt, completedAt, department, assignee, priority, steps, slaStatus, lastEscalatedAt, escalationsCount)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [inst.id, inst.docId, inst.docTitle, inst.docNumber, inst.docType, inst.templateId, inst.templateName, inst.currentStepIndex, inst.status, inst.startedAt, inst.dueAt, inst.completedAt, inst.department, inst.assignee, inst.priority, JSON.stringify(inst.steps), inst.slaStatus, inst.lastEscalatedAt, inst.escalationsCount]
                );
                startedWorkflow = inst;
              }
            }
          } catch (_wfErr) {
            // Do not block document creation if workflow_templates is not ready yet
          }
        }

        await conn.commit();
        inTx = false;
        return { ...normalizeSarabanDoc(doc, docType), appliedRule, usedReservation, startedWorkflow };
      } catch (err) {
        if (inTx && conn) await conn.rollback().catch(() => {});
        if (shouldUseReservation && err instanceof Error && /เลขจอง|จองเลข/.test(err.message)) {
          throw err;
        }
        console.warn('[SarabanDb] MySQL insert fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    expireOverdueReservationsJson(localDb);
    if (!Array.isArray(localDb.reserved_numbers)) localDb.reserved_numbers = [];

    if (shouldUseReservation) {
      const rIdx = localDb.reserved_numbers.findIndex((r) => Number(r?.id) === requestedReservationId);
      if (rIdx < 0) throw new Error('ไม่พบรายการจองเลขหนังสือที่เลือก');
      const resv = normalizeReservedNumber(localDb.reserved_numbers[rIdx]);
      if (resv.status !== 'reserved') {
        throw new Error(resv.status === 'used' ? 'เลขจองนี้ถูกใช้งานไปแล้ว' : (resv.status === 'expired' ? 'เลขจองนี้หมดอายุแล้ว' : 'เลขจองนี้ถูกยกเลิกแล้ว'));
      }
      if (resv.docType && !candLower.includes(resv.docType.toLowerCase())) {
        throw new Error(`เลขจอง "${resv.numberString}" ไม่ตรงกับประเภททะเบียนเอกสารนี้`);
      }
      doc[targetField] = resv.numberString;
      localDb.reserved_numbers[rIdx] = { ...localDb.reserved_numbers[rIdx], status: 'used', usedAt: nowIso, usedForDocId: doc.id };
      if (resv.ruleId && Array.isArray(localDb.numbering_rules)) {
        const ruleIdx = localDb.numbering_rules.findIndex((r) => Number(r?.id) === Number(resv.ruleId));
        if (ruleIdx >= 0) {
          const ruleObj = localDb.numbering_rules[ruleIdx];
          const curSeq = Math.max(0, Number(ruleObj.currentSeq) || 0);
          if (resv.seqNumber > curSeq) {
            localDb.numbering_rules[ruleIdx] = { ...ruleObj, currentSeq: resv.seqNumber };
          }
          appliedRule = {
            id: Number(ruleObj.id),
            ruleName: String(ruleObj.ruleName || ''),
            seq: resv.seqNumber,
            formattedNumber: resv.numberString,
            targetField,
            fromReservation: true,
          };
        }
      }
      usedReservation = { ...resv, status: 'used', usedAt: nowIso, usedForDocId: doc.id };
    } else if (shouldAutoNumber && Array.isArray(localDb.numbering_rules)) {
      let ruleIdx = -1;
      if (Number.isFinite(requestedRuleId) && requestedRuleId > 0) {
        ruleIdx = localDb.numbering_rules.findIndex(
          (r) =>
            Number(r?.id) === requestedRuleId &&
            isNumberingRuleActive(r) &&
            candLower.includes(String(r?.docType || '').trim().toLowerCase())
        );
      }
      if (ruleIdx < 0) {
        const { matched } = matchAndRankNumberingRules(localDb.numbering_rules, docType, { category, department, year: thaiYear, isCircular: isCircularFlag });
        if (matched.length > 0) {
          ruleIdx = localDb.numbering_rules.findIndex((r) => Number(r?.id) === Number(matched[0]?.id));
        }
      }
      if (ruleIdx >= 0) {
        const ruleObj = { ...localDb.numbering_rules[ruleIdx], year: thaiYear };
        const docsByTab = loadDocsByTabJson(localDb, getRelevantDocTabsForRule(ruleObj));
        const nextInfo = findNextAvailableSequence(ruleObj, {
          reservations: localDb.reserved_numbers,
          docsByTab,
          year: thaiYear,
          month: derivedMonth,
          isCircular,
        });
        localDb.numbering_rules[ruleIdx] = { ...localDb.numbering_rules[ruleIdx], currentSeq: nextInfo.nextSeq };
        doc[targetField] = nextInfo.formattedNumber;
        appliedRule = {
          id: Number(ruleObj.id),
          ruleName: String(ruleObj.ruleName || ''),
          seq: nextInfo.nextSeq,
          formattedNumber: nextInfo.formattedNumber,
          targetField,
          skippedReservedSeqs: nextInfo.skippedReservedSeqs,
        };
      }
    }
    let startedWorkflowJson = null;
    const wfReqJson = String(input.workflowTemplateId || '').trim();
    if (wfReqJson !== 'none' && wfReqJson !== 'off' && Array.isArray(localDb.workflow_templates)) {
      const wtList = localDb.workflow_templates.map(normalizeWorkflowTemplate);
      const chosenTpl = wfReqJson && wfReqJson !== 'auto'
        ? wtList.find((t) => t.id === wfReqJson)
        : (wfReqJson === 'auto' ? matchWorkflowTemplateForDoc(wtList, docType, doc) : null);
      if (chosenTpl) {
        const inst = buildWorkflowInstanceRecord(doc, docType, chosenTpl, { actor: input.assignee || '' });
        if (inst) {
          if (!Array.isArray(localDb.workflow_instances)) localDb.workflow_instances = [];
          localDb.workflow_instances.unshift(inst);
          startedWorkflowJson = inst;
        }
      }
    }
    if (!Array.isArray(localDb[tbl])) localDb[tbl] = [];
    localDb[tbl].unshift(doc);
    writeLocalDbStore(localDb);
    return { ...normalizeSarabanDoc(doc, docType), appliedRule, usedReservation, startedWorkflow: startedWorkflowJson };
  }

  async function updateSarabanDoc(docType, id, input = {}) {
    const tbl = SARABAN_TABLE_MAP[docType];
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query(`SELECT * FROM \`${tbl}\` WHERE id = ? LIMIT 1`, [cleanId]);
        const existing = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (existing) {
          const mergedAttachments = input.attachments !== undefined
            ? sanitizeSarabanAttachments(input.attachments)
            : sanitizeSarabanAttachments(safeJsonParse(existing.attachments, []));
          const merged = {
            ...existing,
            docNumber: input.docNumber !== undefined ? String(input.docNumber).trim() : existing.docNumber,
            receiveNumber: input.receiveNumber !== undefined ? String(input.receiveNumber).trim() : existing.receiveNumber,
            date: input.date !== undefined ? String(input.date).slice(0, 10) : existing.date,
            title: input.title !== undefined ? String(input.title).trim() : existing.title,
            priority: input.priority !== undefined ? String(input.priority).trim() : existing.priority,
            secrecy: input.secrecy !== undefined ? String(input.secrecy).trim() : (existing.secrecy || 'ปกติ'),
            category: input.category !== undefined ? String(input.category).trim() : existing.category,
            isCircular: input.isCircular !== undefined
              ? (input.isCircular === true || input.isCircular === 1 || input.isCircular === '1' || input.isCircular === 'true' ? 1 : 0)
              : (existing.isCircular ? 1 : 0),
            fromDept: input.fromDept !== undefined ? String(input.fromDept).trim() : existing.fromDept,
            toDept: input.toDept !== undefined ? String(input.toDept).trim() : existing.toDept,
            department: input.department !== undefined ? String(input.department).trim() : existing.department,
            assignee: input.assignee !== undefined ? String(input.assignee).trim() : existing.assignee,
            note: input.note !== undefined ? String(input.note).trim() : existing.note,
            content: input.content !== undefined ? String(input.content).trim() : existing.content,
            status: input.status !== undefined ? String(input.status).trim() : existing.status,
            folderId: input.folderId !== undefined ? (input.folderId === null || input.folderId === '' ? null : Number(input.folderId)) : existing.folderId,
            attachments: mergedAttachments,
            updatedBy: String(input.updatedBy || '').trim() || String(existing.updatedBy || '').trim(),
            updatedAt: new Date().toISOString(),
          };
          await ensureDocSecrecyColumn(conn, tbl);
          await ensureDocAuditColumns(conn, tbl);
          if (isAdminDocsTable(docType)) {
            await conn.query(
              `UPDATE \`${tbl}\` SET category=?, docNumber=?, date=?, secrecy=?, title=?, department=?, assignee=?, note=?, content=?, folderId=?, status=?, attachments=?, updatedBy=?, updatedAt=? WHERE id=?`,
              [merged.category, merged.docNumber, merged.date, merged.secrecy, merged.title, merged.department, merged.assignee, merged.note, merged.content, merged.folderId, merged.status, JSON.stringify(merged.attachments), merged.updatedBy, merged.updatedAt, cleanId]
            );
          } else if (tbl === 'outbox_documents' || tbl === 'internal_documents') {
            await conn.query(
              `UPDATE \`${tbl}\` SET receiveNumber=?, docNumber=?, date=?, priority=?, secrecy=?, category=?, isCircular=?, title=?, fromDept=?, toDept=?, department=?, assignee=?, note=?, content=?, folderId=?, status=?, attachments=?, updatedBy=?, updatedAt=? WHERE id=?`,
              [merged.receiveNumber, merged.docNumber, merged.date, merged.priority, merged.secrecy, merged.category, merged.isCircular, merged.title, merged.fromDept, merged.toDept, merged.department, merged.assignee, merged.note, merged.content, merged.folderId, merged.status, JSON.stringify(merged.attachments), merged.updatedBy, merged.updatedAt, cleanId]
            );
          } else {
            await conn.query(
              `UPDATE \`${tbl}\` SET receiveNumber=?, docNumber=?, date=?, priority=?, secrecy=?, title=?, fromDept=?, toDept=?, department=?, assignee=?, note=?, content=?, folderId=?, status=?, attachments=?, updatedBy=?, updatedAt=? WHERE id=?`,
              [merged.receiveNumber, merged.docNumber, merged.date, merged.priority, merged.secrecy, merged.title, merged.fromDept, merged.toDept, merged.department, merged.assignee, merged.note, merged.content, merged.folderId, merged.status, JSON.stringify(merged.attachments), merged.updatedBy, merged.updatedAt, cleanId]
            );
          }
          // Sync active workflow metadata (and auto-complete if doc marked done)
          try {
            const isDocDone = WORKFLOW_DONE_STATUSES.has(String(merged.status || '').trim().toLowerCase());
            if (isDocDone) {
              const nowIsoDone = new Date().toISOString();
              const [wfRows] = await conn.query('SELECT * FROM workflow_instances WHERE docId = ? AND docType = ? AND status = ?', [cleanId, docType, 'active']);
              if (Array.isArray(wfRows)) {
                for (const wfRow of wfRows) {
                  const steps = safeJsonParse(wfRow.steps, []).map((s) =>
                    s.status === 'completed' ? s : { ...s, status: 'completed', completedAt: nowIsoDone }
                  );
                  await conn.query(
                    `UPDATE workflow_instances SET docTitle=?, docNumber=?, priority=?, department=?, assignee=?, status='completed', completedAt=?, slaStatus='COMPLETED', steps=? WHERE id=?`,
                    [merged.title, merged.docNumber || merged.receiveNumber || '', merged.priority || 'ปกติ', merged.department || '', merged.assignee || '', nowIsoDone, JSON.stringify(steps), wfRow.id]
                  );
                }
              }
            } else {
              await conn.query(
                `UPDATE workflow_instances SET docTitle=?, docNumber=?, priority=?, department=?, assignee=? WHERE docId=? AND docType=? AND status='active'`,
                [merged.title, merged.docNumber || merged.receiveNumber || '', merged.priority || 'ปกติ', merged.department || '', merged.assignee || '', cleanId, docType]
              );
            }
          } catch (_wfSyncErr) {}
          return normalizeSarabanDoc(merged, docType);
        }
      } catch (err) {
        console.warn('[SarabanDb] MySQL update fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    const arr = Array.isArray(localDb[tbl]) ? localDb[tbl] : [];
    const idx = arr.findIndex((r) => String(r?.id || '') === cleanId);
    if (idx < 0) return null;
    const ex = arr[idx];
    const updated = {
      ...ex,
      ...(input.docNumber !== undefined ? { docNumber: String(input.docNumber).trim() } : {}),
      ...(input.receiveNumber !== undefined ? { receiveNumber: String(input.receiveNumber).trim() } : {}),
      ...(input.date !== undefined ? { date: String(input.date).slice(0, 10) } : {}),
      ...(input.title !== undefined ? { title: String(input.title).trim() } : {}),
      ...(input.priority !== undefined ? { priority: String(input.priority).trim() } : {}),
      ...(input.secrecy !== undefined ? { secrecy: String(input.secrecy).trim() } : {}),
      ...(input.category !== undefined ? { category: String(input.category).trim() } : {}),
      ...(input.isCircular !== undefined ? { isCircular: (input.isCircular === true || input.isCircular === 1 || input.isCircular === '1' || input.isCircular === 'true') ? 1 : 0 } : {}),
      ...(input.fromDept !== undefined ? { fromDept: String(input.fromDept).trim() } : {}),
      ...(input.toDept !== undefined ? { toDept: String(input.toDept).trim() } : {}),
      ...(input.department !== undefined ? { department: String(input.department).trim() } : {}),
      ...(input.assignee !== undefined ? { assignee: String(input.assignee).trim() } : {}),
      ...(input.note !== undefined ? { note: String(input.note).trim() } : {}),
      ...(input.content !== undefined ? { content: String(input.content).trim() } : {}),
      ...(input.status !== undefined ? { status: String(input.status).trim() } : {}),
      ...(input.folderId !== undefined ? { folderId: input.folderId === null || input.folderId === '' ? null : Number(input.folderId) } : {}),
      ...(input.attachments !== undefined ? { attachments: sanitizeSarabanAttachments(input.attachments) } : {}),
      updatedBy: String(input.updatedBy || '').trim() || String(ex.updatedBy || '').trim(),
      updatedAt: new Date().toISOString(),
    };
    arr[idx] = updated;
    localDb[tbl] = arr;
    if (Array.isArray(localDb.workflow_instances)) {
      const isDocDone = WORKFLOW_DONE_STATUSES.has(String(updated.status || '').trim().toLowerCase());
      const nowIsoDone = new Date().toISOString();
      localDb.workflow_instances = localDb.workflow_instances.map((w) => {
        if (String(w?.docId || '') !== cleanId || String(w?.docType || '') !== docType || String(w?.status || '') !== 'active') return w;
        const base = {
          ...w,
          docTitle: updated.title || w.docTitle,
          docNumber: updated.docNumber || updated.receiveNumber || w.docNumber || '',
          priority: updated.priority || w.priority || 'ปกติ',
          department: updated.department || w.department || '',
          assignee: updated.assignee || w.assignee || '',
        };
        if (isDocDone) {
          const steps = safeJsonParse(w.steps, []).map((s) =>
            s.status === 'completed' ? s : { ...s, status: 'completed', completedAt: nowIsoDone }
          );
          return { ...base, status: 'completed', completedAt: nowIsoDone, slaStatus: 'COMPLETED', steps };
        }
        return base;
      });
    }
    writeLocalDbStore(localDb);
    return normalizeSarabanDoc(updated, docType);
  }

  async function deleteSarabanDoc(docType, id, deletedBy) {
    const tbl = SARABAN_TABLE_MAP[docType];
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      let inTx = false;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.beginTransaction();
        inTx = true;
        const [rows] = await conn.query(`SELECT * FROM \`${tbl}\` WHERE id = ? LIMIT 1 FOR UPDATE`, [cleanId]);
        const existing = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (existing) {
          await conn.query(
            `INSERT INTO recycle_bin (docId, docType, title, docNumber, deletedBy, originalData) VALUES (?, ?, ?, ?, ?, ?)`,
            [cleanId, docType, String(existing.title || 'ไม่ระบุเรื่อง').slice(0, 490), String(existing.docNumber || existing.receiveNumber || ''), deletedBy || 'system', JSON.stringify(existing)]
          );
          await conn.query(`DELETE FROM \`${tbl}\` WHERE id = ?`, [cleanId]);
          try {
            await conn.query(
              `UPDATE workflow_instances SET status='cancelled', completedAt=?, slaStatus='CANCELLED' WHERE docId=? AND docType=? AND status='active'`,
              [new Date().toISOString(), cleanId, docType]
            );
          } catch (_wfDelErr) {}

          let numberingAdjustment = null;
          try {
            const [allRules] = await conn.query('SELECT * FROM numbering_rules ORDER BY id ASC FOR UPDATE');
            const { matched } = matchAndRankNumberingRules(Array.isArray(allRules) ? allRules : [], docType, {
              category: existing.category,
              department: existing.department,
              year: existing.year,
              isCircular: Boolean(existing.isCircular),
            });
            const targetField = getNumberingTargetField(docType);
            const rawNum = String(existing[targetField] || '').trim();
            const matchedRule = matched.find((r) => extractSequenceFromFormattedNumber(r, rawNum) !== null) || null;
            if (matchedRule) {
              const [allResv] = await conn.query('SELECT * FROM reserved_numbers FOR UPDATE');
              const docsByTab = await loadMinimalDocsByTabMysql(conn, getRelevantDocTabsForRule(matchedRule));
              numberingAdjustment = computeRollbackSeqForDeletedDoc(matchedRule, existing, docType, docsByTab, Array.isArray(allResv) ? allResv : []);
              if (numberingAdjustment.decremented) {
                await conn.query('UPDATE numbering_rules SET currentSeq = ? WHERE id = ?', [numberingAdjustment.newSeq, matchedRule.id]);
              }
            }
          } catch (_numErr) {}

          await conn.commit();
          inTx = false;
          return { ok: true, numberingAdjustment };
        }
        await conn.commit();
        inTx = false;
      } catch (err) {
        if (inTx && conn) await conn.rollback().catch(() => {});
        console.warn('[SarabanDb] MySQL delete fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    const arr = Array.isArray(localDb[tbl]) ? localDb[tbl] : [];
    const idx = arr.findIndex((r) => String(r?.id || '') === cleanId);
    if (idx < 0) return null;
    const [removed] = arr.splice(idx, 1);
    localDb[tbl] = arr;
    if (!Array.isArray(localDb.recycle_bin)) localDb.recycle_bin = [];
    localDb.recycle_bin.unshift({
      id: Date.now(),
      docId: cleanId,
      docType,
      title: String(removed?.title || 'ไม่ระบุเรื่อง'),
      docNumber: String(removed?.docNumber || removed?.receiveNumber || ''),
      deletedAt: new Date().toISOString(),
      deletedBy: deletedBy || 'system',
      originalData: removed,
    });
    if (Array.isArray(localDb.workflow_instances)) {
      const nowIsoCancel = new Date().toISOString();
      localDb.workflow_instances = localDb.workflow_instances.map((w) =>
        (String(w?.docId || '') === cleanId && String(w?.docType || '') === docType && String(w?.status || '') === 'active')
          ? { ...w, status: 'cancelled', completedAt: nowIsoCancel, slaStatus: 'CANCELLED' }
          : w
      );
    }

    let numberingAdjustment = null;
    if (Array.isArray(localDb.numbering_rules) && removed) {
      const { matched } = matchAndRankNumberingRules(localDb.numbering_rules, docType, {
        category: removed.category,
        department: removed.department,
        year: removed.year,
        isCircular: Boolean(removed.isCircular),
      });
      const targetField = getNumberingTargetField(docType);
      const rawNum = String(removed[targetField] || '').trim();
      const matchedRule = matched.find((r) => extractSequenceFromFormattedNumber(r, rawNum) !== null) || null;
      if (matchedRule) {
        const docsByTab = loadDocsByTabJson(localDb, getRelevantDocTabsForRule(matchedRule));
        numberingAdjustment = computeRollbackSeqForDeletedDoc(matchedRule, removed, docType, docsByTab, Array.isArray(localDb.reserved_numbers) ? localDb.reserved_numbers : []);
        if (numberingAdjustment.decremented) {
          const rIdx = localDb.numbering_rules.findIndex((r) => Number(r?.id) === Number(matchedRule.id));
          if (rIdx >= 0) {
            localDb.numbering_rules[rIdx] = { ...localDb.numbering_rules[rIdx], currentSeq: numberingAdjustment.newSeq };
          }
        }
      }
    }

    writeLocalDbStore(localDb);
    return { ok: true, numberingAdjustment };
  }

  async function restoreSarabanDoc(recycleId) {
    const cleanId = String(recycleId || '').trim();
    if (!cleanId) return false;

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM recycle_bin WHERE id = ? OR docId = ? LIMIT 1', [cleanId, cleanId]);
        const rec = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (rec) {
          const docTypeRaw = String(rec.docType || 'inbox');
          const docType = isValidSarabanDocTab(docTypeRaw) ? docTypeRaw : 'inbox';
          const orig = safeJsonParse(rec.originalData, {});
          await createSarabanDoc(docType, { ...orig, useAutoNumber: false });
          // Bump rule currentSeq if restored doc has a higher sequence number
          try {
            const [allRules] = await conn.query('SELECT * FROM numbering_rules ORDER BY id ASC');
            const { matched } = matchAndRankNumberingRules(Array.isArray(allRules) ? allRules : [], docType, {
              category: orig.category,
              department: orig.department,
              year: orig.year,
              isCircular: Boolean(orig.isCircular),
            });
            const targetField = getNumberingTargetField(docType);
            const rawNum = String(orig[targetField] || '').trim();
            const matchedRule = matched.find((r) => extractSequenceFromFormattedNumber(r, rawNum) !== null) || null;
            if (matchedRule) {
              const restoredSeq = extractSequenceFromFormattedNumber(matchedRule, rawNum);
              if (restoredSeq && restoredSeq > Math.max(0, Number(matchedRule.currentSeq) || 0)) {
                await conn.query('UPDATE numbering_rules SET currentSeq = ? WHERE id = ?', [restoredSeq, matchedRule.id]);
              }
            }
          } catch {}
          await conn.query('DELETE FROM recycle_bin WHERE id = ?', [rec.id]);
          return true;
        }
      } catch (err) {
        console.warn('[SarabanDb] MySQL restore fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    const rb = Array.isArray(localDb.recycle_bin) ? localDb.recycle_bin : [];
    const idx = rb.findIndex((r) => String(r?.id) === cleanId || String(r?.docId) === cleanId);
    if (idx < 0) return false;
    const [rec] = rb.splice(idx, 1);
    const docTypeRaw = String(rec?.docType || 'inbox');
    const docType = isValidSarabanDocTab(docTypeRaw) ? docTypeRaw : 'inbox';
    const tbl = SARABAN_TABLE_MAP[docType];
    if (!Array.isArray(localDb[tbl])) localDb[tbl] = [];
    const orig = safeJsonParse(rec?.originalData, {});
    if (orig && orig.id) {
      localDb[tbl].unshift(orig);
      if (Array.isArray(localDb.numbering_rules)) {
        const { matched } = matchAndRankNumberingRules(localDb.numbering_rules, docType, {
          category: orig.category,
          department: orig.department,
          year: orig.year,
          isCircular: Boolean(orig.isCircular),
        });
        const targetField = getNumberingTargetField(docType);
        const rawNum = String(orig[targetField] || '').trim();
        const matchedRule = matched.find((r) => extractSequenceFromFormattedNumber(r, rawNum) !== null) || null;
        if (matchedRule) {
          const restoredSeq = extractSequenceFromFormattedNumber(matchedRule, rawNum);
          if (restoredSeq && restoredSeq > Math.max(0, Number(matchedRule.currentSeq) || 0)) {
            const rIdx = localDb.numbering_rules.findIndex((r) => Number(r?.id) === Number(matchedRule.id));
            if (rIdx >= 0) {
              localDb.numbering_rules[rIdx] = { ...localDb.numbering_rules[rIdx], currentSeq: restoredSeq };
            }
          }
        }
      }
    }
    localDb.recycle_bin = rb;
    writeLocalDbStore(localDb);
    return true;
  }

  async function purgeRecycleItem(recycleId) {
    const cleanId = String(recycleId || '').trim();
    if (!cleanId) return false;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM recycle_bin WHERE id = ? OR docId = ?', [cleanId, cleanId]);
        return true;
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    const rb = Array.isArray(localDb.recycle_bin) ? localDb.recycle_bin : [];
    localDb.recycle_bin = rb.filter((r) => String(r?.id) !== cleanId && String(r?.docId) !== cleanId);
    writeLocalDbStore(localDb);
    return true;
  }

  async function createSarabanFolder(name, description) {
    const cleanName = String(name || '').trim();
    const cleanDesc = String(description || '').trim();
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [res] = await conn.query('INSERT INTO folders (name, description) VALUES (?, ?)', [cleanName, cleanDesc]);
        return { id: Number(res?.insertId || Date.now()), name: cleanName, description: cleanDesc, createdAt: new Date().toISOString() };
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.folders)) localDb.folders = [];
    const nextId = localDb.folders.reduce((m, f) => Math.max(m, Number(f?.id || 0)), 0) + 1;
    const folder = { id: nextId, name: cleanName, description: cleanDesc, createdAt: new Date().toISOString() };
    localDb.folders.push(folder);
    writeLocalDbStore(localDb);
    return folder;
  }

  async function deleteSarabanFolder(id) {
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM folders WHERE id = ?', [id]);
        return true;
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.folders)) return false;
    localDb.folders = localDb.folders.filter((f) => Number(f?.id) !== id);
    writeLocalDbStore(localDb);
    return true;
  }

  async function toggleSarabanFavorite(username, docId, docType) {
    const user = String(username || '').trim();
    const id = String(docId || '').trim();
    if (!user || !id) return false;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT id FROM user_favorites WHERE username = ? AND docId = ? LIMIT 1', [user, id]);
        if (Array.isArray(rows) && rows.length > 0) {
          await conn.query('DELETE FROM user_favorites WHERE username = ? AND docId = ?', [user, id]);
          return false;
        }
        await conn.query('INSERT INTO user_favorites (username, docId, docType) VALUES (?, ?, ?)', [user, id, docType || 'inbox']);
        return true;
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.user_favorites)) localDb.user_favorites = [];
    const idx = localDb.user_favorites.findIndex((f) => String(f?.username) === user && String(f?.docId) === id);
    if (idx >= 0) {
      localDb.user_favorites.splice(idx, 1);
      writeLocalDbStore(localDb);
      return false;
    }
    localDb.user_favorites.push({ id: Date.now(), username: user, docId: id, docType: docType || 'inbox', createdAt: new Date().toISOString() });
    writeLocalDbStore(localDb);
    return true;
  }

  async function createNumberingRule(input = {}) {
    const settings = await getSarabanSettings();
    const activeYear = settings.activeYear || getDefaultThaiYear();
    const rule = {
      ruleName: String(input.ruleName || '').trim(),
      department: String(input.department || '').trim(),
      divisionCode: String(input.divisionCode || '').trim(),
      docType: String(input.docType || 'หนังสือส่ง').trim(),
      prefixPattern: String(input.prefixPattern || '').trim(),
      suffixPattern: String(input.suffixPattern || '/{seq}').trim(),
      numberFormat: String(input.numberFormat || '{prefix}/{seq}').trim(),
      runningScope: String(input.runningScope || 'department').trim(),
      currentSeq: Math.max(0, Number(input.currentSeq ?? 0) || 0),
      year: activeYear,
      resetFrequency: String(input.resetFrequency || 'yearly').trim(),
      isActive: input.isActive === false || input.isActive === 0 || input.isActive === '0' ? 0 : 1,
      description: String(input.description || '').trim(),
    };

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [res] = await conn.query(
          `INSERT INTO numbering_rules (ruleName, department, divisionCode, docType, prefixPattern, suffixPattern, numberFormat, runningScope, currentSeq, year, resetFrequency, isActive, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [rule.ruleName, rule.department, rule.divisionCode, rule.docType, rule.prefixPattern, rule.suffixPattern, rule.numberFormat, rule.runningScope, rule.currentSeq, rule.year, rule.resetFrequency, rule.isActive, rule.description]
        );
        return { id: Number(res?.insertId || Date.now()), ...rule, isActive: rule.isActive === 1 };
      } catch (err) {
        console.warn('[SarabanDb] MySQL numbering_rules insert fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.numbering_rules)) localDb.numbering_rules = [];
    const nextId = localDb.numbering_rules.reduce((m, r) => Math.max(m, Number(r?.id || 0)), 0) + 1;
    const saved = { id: nextId, ...rule, isActive: rule.isActive === 1 };
    localDb.numbering_rules.push(saved);
    writeLocalDbStore(localDb);
    return saved;
  }

  async function updateNumberingRule(id, input = {}) {
    if (!Number.isFinite(id) || id <= 0) return null;
    const settings = await getSarabanSettings();
    const activeYear = settings.activeYear || getDefaultThaiYear();
    const fields = {
      ruleName: input.ruleName !== undefined ? String(input.ruleName).trim() : undefined,
      department: input.department !== undefined ? String(input.department).trim() : undefined,
      divisionCode: input.divisionCode !== undefined ? String(input.divisionCode).trim() : undefined,
      docType: input.docType !== undefined ? String(input.docType).trim() : undefined,
      prefixPattern: input.prefixPattern !== undefined ? String(input.prefixPattern).trim() : undefined,
      suffixPattern: input.suffixPattern !== undefined ? String(input.suffixPattern).trim() : undefined,
      numberFormat: input.numberFormat !== undefined ? String(input.numberFormat).trim() : undefined,
      runningScope: input.runningScope !== undefined ? String(input.runningScope).trim() : undefined,
      currentSeq: input.currentSeq !== undefined ? Math.max(0, Number(input.currentSeq) || 0) : undefined,
      year: activeYear,
      resetFrequency: input.resetFrequency !== undefined ? String(input.resetFrequency).trim() : undefined,
      isActive: input.isActive !== undefined ? (input.isActive === false || input.isActive === 0 || input.isActive === '0' ? 0 : 1) : undefined,
      description: input.description !== undefined ? String(input.description).trim() : undefined,
    };

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM numbering_rules WHERE id = ? LIMIT 1', [id]);
        const existing = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (existing) {
          const merged = {
            ruleName: fields.ruleName ?? existing.ruleName,
            department: fields.department ?? existing.department,
            divisionCode: fields.divisionCode ?? existing.divisionCode,
            docType: fields.docType ?? existing.docType,
            prefixPattern: fields.prefixPattern ?? existing.prefixPattern,
            suffixPattern: fields.suffixPattern ?? existing.suffixPattern,
            numberFormat: fields.numberFormat ?? existing.numberFormat,
            runningScope: fields.runningScope ?? existing.runningScope,
            currentSeq: fields.currentSeq ?? existing.currentSeq,
            year: fields.year ?? existing.year,
            resetFrequency: fields.resetFrequency ?? existing.resetFrequency,
            isActive: fields.isActive ?? (existing.isActive ? 1 : 0),
            description: fields.description ?? existing.description,
          };
          await conn.query(
            `UPDATE numbering_rules SET ruleName=?, department=?, divisionCode=?, docType=?, prefixPattern=?, suffixPattern=?, numberFormat=?, runningScope=?, currentSeq=?, year=?, resetFrequency=?, isActive=?, description=? WHERE id=?`,
            [merged.ruleName, merged.department, merged.divisionCode, merged.docType, merged.prefixPattern, merged.suffixPattern, merged.numberFormat, merged.runningScope, merged.currentSeq, merged.year, merged.resetFrequency, merged.isActive, merged.description, id]
          );
          return { id, ...merged, isActive: merged.isActive === 1 };
        }
      } catch (err) {
        console.warn('[SarabanDb] MySQL numbering_rules update fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.numbering_rules)) return null;
    const idx = localDb.numbering_rules.findIndex((r) => Number(r?.id) === id);
    if (idx < 0) return null;
    const ex = localDb.numbering_rules[idx];
    const updated = {
      ...ex,
      ...(fields.ruleName !== undefined ? { ruleName: fields.ruleName } : {}),
      ...(fields.department !== undefined ? { department: fields.department } : {}),
      ...(fields.divisionCode !== undefined ? { divisionCode: fields.divisionCode } : {}),
      ...(fields.docType !== undefined ? { docType: fields.docType } : {}),
      ...(fields.prefixPattern !== undefined ? { prefixPattern: fields.prefixPattern } : {}),
      ...(fields.suffixPattern !== undefined ? { suffixPattern: fields.suffixPattern } : {}),
      ...(fields.numberFormat !== undefined ? { numberFormat: fields.numberFormat } : {}),
      ...(fields.runningScope !== undefined ? { runningScope: fields.runningScope } : {}),
      ...(fields.currentSeq !== undefined ? { currentSeq: fields.currentSeq } : {}),
      ...(fields.year !== undefined ? { year: fields.year } : {}),
      ...(fields.resetFrequency !== undefined ? { resetFrequency: fields.resetFrequency } : {}),
      ...(fields.isActive !== undefined ? { isActive: fields.isActive === 1 } : {}),
      ...(fields.description !== undefined ? { description: fields.description } : {}),
    };
    localDb.numbering_rules[idx] = updated;
    writeLocalDbStore(localDb);
    return updated;
  }

  async function deleteNumberingRule(id) {
    if (!Number.isFinite(id) || id <= 0) return false;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM numbering_rules WHERE id = ?', [id]);
        return true;
      } catch (err) {
        console.warn('[SarabanDb] MySQL numbering_rules delete fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.numbering_rules)) return false;
    localDb.numbering_rules = localDb.numbering_rules.filter((r) => Number(r?.id) !== id);
    writeLocalDbStore(localDb);
    return true;
  }

  async function createWorkflowTemplate(input = {}) {
    const name = String(input.name || '').trim();
    if (!name) throw new Error('กรุณาระบุชื่อกฎผังการเดินเอกสาร & SLA');
    const steps = sanitizeWorkflowSteps(input.steps);
    if (steps.length === 0) throw new Error('กรุณาเพิ่มอย่างน้อย 1 ขั้นตอน');
    const tpl = {
      id: makeShortId('wft'),
      name: name.slice(0, 250),
      description: String(input.description || '').trim(),
      category: String(input.category || 'all').trim() || 'all',
      defaultPriority: String(input.defaultPriority || 'all').trim() || 'all',
      steps,
      createdAt: new Date().toISOString(),
    };

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query(
          `INSERT INTO workflow_templates (id, name, description, category, defaultPriority, steps, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [tpl.id, tpl.name, tpl.description, tpl.category, tpl.defaultPriority, JSON.stringify(tpl.steps), tpl.createdAt]
        );
        return normalizeWorkflowTemplate(tpl);
      } catch (err) {
        console.warn('[SarabanDb] MySQL workflow_templates insert fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.workflow_templates)) localDb.workflow_templates = [];
    localDb.workflow_templates.unshift(tpl);
    writeLocalDbStore(localDb);
    return normalizeWorkflowTemplate(tpl);
  }

  async function updateWorkflowTemplate(id, input = {}) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return null;
    const nextSteps = input.steps !== undefined ? sanitizeWorkflowSteps(input.steps) : undefined;
    if (nextSteps !== undefined && nextSteps.length === 0) {
      throw new Error('กรุณาเพิ่มอย่างน้อย 1 ขั้นตอน');
    }

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM workflow_templates WHERE id = ? LIMIT 1', [cleanId]);
        const existing = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        if (existing) {
          const merged = {
            id: cleanId,
            name: input.name !== undefined ? String(input.name).trim().slice(0, 250) : existing.name,
            description: input.description !== undefined ? String(input.description).trim() : (existing.description || ''),
            category: input.category !== undefined ? (String(input.category).trim() || 'all') : (existing.category || 'all'),
            defaultPriority: input.defaultPriority !== undefined ? (String(input.defaultPriority).trim() || 'all') : (existing.defaultPriority || 'all'),
            steps: nextSteps !== undefined ? nextSteps : sanitizeWorkflowSteps(existing.steps),
            createdAt: String(existing.createdAt || ''),
          };
          await conn.query(
            `UPDATE workflow_templates SET name=?, description=?, category=?, defaultPriority=?, steps=? WHERE id=?`,
            [merged.name, merged.description, merged.category, merged.defaultPriority, JSON.stringify(merged.steps), cleanId]
          );
          return normalizeWorkflowTemplate(merged);
        }
      } catch (err) {
        console.warn('[SarabanDb] MySQL workflow_templates update fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.workflow_templates)) return null;
    const idx = localDb.workflow_templates.findIndex((t) => String(t?.id || '') === cleanId);
    if (idx < 0) return null;
    const ex = localDb.workflow_templates[idx];
    const updated = {
      ...ex,
      ...(input.name !== undefined ? { name: String(input.name).trim().slice(0, 250) } : {}),
      ...(input.description !== undefined ? { description: String(input.description).trim() } : {}),
      ...(input.category !== undefined ? { category: String(input.category).trim() || 'all' } : {}),
      ...(input.defaultPriority !== undefined ? { defaultPriority: String(input.defaultPriority).trim() || 'all' } : {}),
      ...(nextSteps !== undefined ? { steps: nextSteps } : {}),
    };
    localDb.workflow_templates[idx] = updated;
    writeLocalDbStore(localDb);
    return normalizeWorkflowTemplate(updated);
  }

  async function deleteWorkflowTemplate(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return false;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM workflow_templates WHERE id = ?', [cleanId]);
        return true;
      } catch (err) {
        console.warn('[SarabanDb] MySQL workflow_templates delete fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.workflow_templates)) return false;
    localDb.workflow_templates = localDb.workflow_templates.filter((t) => String(t?.id || '') !== cleanId);
    writeLocalDbStore(localDb);
    return true;
  }

  async function startWorkflowForDoc(input = {}) {
    const docType = String(input.docType || 'inbox').trim().toLowerCase();
    const docId = String(input.docId || '').trim();
    const tplId = String(input.templateId || '').trim();
    const note = String(input.note || '').trim();
    const actor = String(input.actor || '').trim();
    if (!isValidSarabanDocTab(docType) || !docId) {
      throw new Error('ข้อมูลเอกสารไม่ถูกต้อง');
    }
    const tbl = SARABAN_TABLE_MAP[docType];

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [dRows] = await conn.query(`SELECT * FROM \`${tbl}\` WHERE id = ? LIMIT 1`, [docId]);
        const docRow = Array.isArray(dRows) && dRows.length > 0 ? normalizeSarabanDoc(dRows[0], docType) : null;
        if (!docRow) throw new Error('ไม่พบเอกสารที่ต้องการส่งเข้าผังการเดินเอกสาร');

        const [dupRows] = await conn.query(
          'SELECT id FROM workflow_instances WHERE docId = ? AND docType = ? AND status = ? LIMIT 1',
          [docId, docType, 'active']
        );
        if (Array.isArray(dupRows) && dupRows.length > 0) {
          throw new Error('เอกสารนี้กำลังเดินเรื่องอยู่ในผังการเดินเอกสารแล้ว');
        }

        const [wtRows] = await conn.query('SELECT * FROM workflow_templates ORDER BY createdAt DESC');
        const wtList = Array.isArray(wtRows) ? wtRows.map(normalizeWorkflowTemplate) : [];
        const tpl = tplId && tplId !== 'auto'
          ? wtList.find((t) => t.id === tplId)
          : matchWorkflowTemplateForDoc(wtList, docType, docRow);
        if (!tpl) throw new Error('ไม่พบกฎผังการเดินเอกสาร & SLA ที่ตรงกับเอกสารนี้');

        const inst = buildWorkflowInstanceRecord(docRow, docType, tpl, { note, actor });
        await conn.query(
          `INSERT INTO workflow_instances (id, docId, docTitle, docNumber, docType, templateId, templateName, currentStepIndex, status, startedAt, dueAt, completedAt, department, assignee, priority, steps, slaStatus, lastEscalatedAt, escalationsCount)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [inst.id, inst.docId, inst.docTitle, inst.docNumber, inst.docType, inst.templateId, inst.templateName, inst.currentStepIndex, inst.status, inst.startedAt, inst.dueAt, inst.completedAt, inst.department, inst.assignee, inst.priority, JSON.stringify(inst.steps), inst.slaStatus, inst.lastEscalatedAt, inst.escalationsCount]
        );
        if (!docRow.status || docRow.status === 'ลงทะเบียน') {
          await conn.query(`UPDATE \`${tbl}\` SET status = 'กำลังดำเนินการ' WHERE id = ?`, [docId]);
        }
        return normalizeWorkflowInstance(inst);
      } catch (err) {
        if (err instanceof Error && (err.message.includes('ไม่พบ') || err.message.includes('กำลังเดินเรื่อง'))) {
          throw err;
        }
        console.warn('[SarabanDb] MySQL workflow start fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    const docArr = Array.isArray(localDb[tbl]) ? localDb[tbl] : [];
    const docIdx = docArr.findIndex((r) => String(r?.id || '') === docId);
    if (docIdx < 0) throw new Error('ไม่พบเอกสารที่ต้องการส่งเข้าผังการเดินเอกสาร');
    const docRow = normalizeSarabanDoc(docArr[docIdx], docType);
    if (!Array.isArray(localDb.workflow_instances)) localDb.workflow_instances = [];
    if (localDb.workflow_instances.some((w) => String(w?.docId || '') === docId && String(w?.docType || '') === docType && w.status === 'active')) {
      throw new Error('เอกสารนี้กำลังเดินเรื่องอยู่ในผังการเดินเอกสารแล้ว');
    }
    const wtList = (Array.isArray(localDb.workflow_templates) ? localDb.workflow_templates : []).map(normalizeWorkflowTemplate);
    const tpl = tplId && tplId !== 'auto'
      ? wtList.find((t) => t.id === tplId)
      : matchWorkflowTemplateForDoc(wtList, docType, docRow);
    if (!tpl) throw new Error('ไม่พบกฎผังการเดินเอกสาร & SLA ที่ตรงกับเอกสารนี้');
    const inst = buildWorkflowInstanceRecord(docRow, docType, tpl, { note, actor });
    localDb.workflow_instances.unshift(inst);
    if (!docArr[docIdx].status || docArr[docIdx].status === 'ลงทะเบียน') {
      docArr[docIdx] = { ...docArr[docIdx], status: 'กำลังดำเนินการ' };
      localDb[tbl] = docArr;
    }
    writeLocalDbStore(localDb);
    return normalizeWorkflowInstance(inst);
  }

  function applyWorkflowAction(wf, input = {}) {
    const action = String(input.action || 'advance').toLowerCase();
    const note = String(input.note || '').trim();
    const actor = String(input.actor || '').trim();
    const nextAssignee = input.nextAssignee !== undefined ? String(input.nextAssignee).trim() : '';
    const nextDepartment = input.nextDepartment !== undefined ? String(input.nextDepartment).trim() : '';
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const steps = Array.isArray(wf.steps) ? wf.steps.map((s) => ({ ...s })) : [];
    let curIdx = Math.max(0, Math.min(Math.max(0, steps.length - 1), Number(wf.currentStepIndex || 0)));
    let status = wf.status || 'active';
    let completedAt = wf.completedAt || '';
    let department = wf.department || '';
    let assignee = wf.assignee || '';
    let escalationsCount = Number(wf.escalationsCount || 0);
    let lastEscalatedAt = wf.lastEscalatedAt || '';

    if (action === 'cancel') {
      status = 'cancelled';
      completedAt = nowIso;
      if (steps[curIdx] && note) {
        steps[curIdx].note = note;
        steps[curIdx].completedBy = actor;
      }
    } else if (action === 'complete') {
      steps.forEach((s, i) => {
        if (s.status !== 'completed') {
          steps[i] = { ...s, status: 'completed', completedAt: nowIso, completedBy: actor || s.completedBy || '', note: i === curIdx && note ? note : (s.note || '') };
        }
      });
      curIdx = Math.max(0, steps.length - 1);
      status = 'completed';
      completedAt = nowIso;
    } else if (action === 'return') {
      if (steps[curIdx]) {
        steps[curIdx] = { ...steps[curIdx], status: 'returned', completedAt: nowIso, completedBy: actor, note };
      }
      if (curIdx > 0) {
        curIdx -= 1;
        const prev = steps[curIdx];
        const prevSla = Math.max(1, Number(prev.slaHours || 24));
        steps[curIdx] = {
          ...prev,
          status: 'active',
          startedAt: nowIso,
          dueAt: new Date(nowMs + prevSla * 3600000).toISOString(),
          completedAt: '',
        };
        department = nextDepartment || prev.department || department;
        assignee = nextAssignee || assignee;
      } else if (steps[curIdx]) {
        const curSla = Math.max(1, Number(steps[curIdx].slaHours || 24));
        steps[curIdx].status = 'active';
        steps[curIdx].startedAt = nowIso;
        steps[curIdx].dueAt = new Date(nowMs + curSla * 3600000).toISOString();
      }
      escalationsCount += 1;
      lastEscalatedAt = nowIso;
    } else if (action === 'escalate') {
      escalationsCount += 1;
      lastEscalatedAt = nowIso;
      if (steps[curIdx] && note) {
        steps[curIdx].note = note;
      }
      if (nextDepartment) department = nextDepartment;
      if (nextAssignee) assignee = nextAssignee;
    } else {
      // advance
      if (steps[curIdx]) {
        steps[curIdx] = { ...steps[curIdx], status: 'completed', completedAt: nowIso, completedBy: actor, note: note || steps[curIdx].note || '' };
      }
      if (curIdx + 1 < steps.length) {
        curIdx += 1;
        const nxt = steps[curIdx];
        const nxtSla = Math.max(1, Number(nxt.slaHours || 24));
        steps[curIdx] = {
          ...nxt,
          status: 'active',
          startedAt: nowIso,
          dueAt: new Date(nowMs + nxtSla * 3600000).toISOString(),
          completedAt: '',
        };
        department = nextDepartment || nxt.department || department;
        if (nextAssignee) assignee = nextAssignee;
      } else {
        status = 'completed';
        completedAt = nowIso;
      }
    }

    const updated = {
      ...wf,
      currentStepIndex: curIdx,
      status,
      completedAt,
      department,
      assignee,
      steps,
      lastEscalatedAt,
      escalationsCount,
    };
    updated.slaStatus = computeWorkflowSlaStatus(updated, nowMs);
    return updated;
  }

  async function advanceWorkflowStep(wfId, input = {}) {
    const cleanId = String(wfId || '').trim();
    if (!cleanId) return null;

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM workflow_instances WHERE id = ? LIMIT 1', [cleanId]);
        const existing = Array.isArray(rows) && rows.length > 0 ? normalizeWorkflowInstance(rows[0]) : null;
        if (existing) {
          const updated = applyWorkflowAction(existing, input);
          await conn.query(
            `UPDATE workflow_instances SET currentStepIndex=?, status=?, completedAt=?, department=?, assignee=?, steps=?, slaStatus=?, lastEscalatedAt=?, escalationsCount=? WHERE id=?`,
            [updated.currentStepIndex, updated.status, updated.completedAt, updated.department, updated.assignee, JSON.stringify(updated.steps), updated.slaStatus, updated.lastEscalatedAt, updated.escalationsCount, cleanId]
          );
          if (existing.docId && isValidSarabanDocTab(existing.docType)) {
            const tbl = SARABAN_TABLE_MAP[existing.docType];
            if (updated.status === 'completed') {
              await conn.query(`UPDATE \`${tbl}\` SET status = 'ดำเนินการแล้ว' WHERE id = ?`, [existing.docId]).catch(() => {});
            } else if (updated.status === 'active' && updated.currentStepIndex > 0) {
              await conn.query(`UPDATE \`${tbl}\` SET status = 'กำลังดำเนินการ' WHERE id = ? AND status = 'ลงทะเบียน'`, [existing.docId]).catch(() => {});
            }
          }
          return normalizeWorkflowInstance(updated);
        }
      } catch (err) {
        console.warn('[SarabanDb] MySQL workflow action fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.workflow_instances)) return null;
    const idx = localDb.workflow_instances.findIndex((w) => String(w?.id || '') === cleanId);
    if (idx < 0) return null;
    const existing = normalizeWorkflowInstance(localDb.workflow_instances[idx]);
    const updated = applyWorkflowAction(existing, input);
    localDb.workflow_instances[idx] = updated;
    if (existing.docId && isValidSarabanDocTab(existing.docType)) {
      const tbl = SARABAN_TABLE_MAP[existing.docType];
      if (Array.isArray(localDb[tbl])) {
        const dIdx = localDb[tbl].findIndex((d) => String(d?.id || '') === existing.docId);
        if (dIdx >= 0) {
          if (updated.status === 'completed') {
            localDb[tbl][dIdx] = { ...localDb[tbl][dIdx], status: 'ดำเนินการแล้ว' };
          } else if (updated.status === 'active' && localDb[tbl][dIdx].status === 'ลงทะเบียน') {
            localDb[tbl][dIdx] = { ...localDb[tbl][dIdx], status: 'กำลังดำเนินการ' };
          }
        }
      }
    }
    writeLocalDbStore(localDb);
    return normalizeWorkflowInstance(updated);
  }

  async function escalateWorkflow(wfId, input = {}) {
    return advanceWorkflowStep(wfId, { ...input, action: 'escalate' });
  }

  async function deleteWorkflowInstance(wfId) {
    const cleanId = String(wfId || '').trim();
    if (!cleanId) return false;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM workflow_instances WHERE id = ?', [cleanId]);
        return true;
      } catch (err) {
        console.warn('[SarabanDb] MySQL workflow delete fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.workflow_instances)) return false;
    localDb.workflow_instances = localDb.workflow_instances.filter((w) => String(w?.id || '') !== cleanId);
    writeLocalDbStore(localDb);
    return true;
  }

  async function seedStandardWorkflowTemplates(opts = {}) {
    const onlyIfEmpty = Boolean(opts?.onlyIfEmpty);
    const forceMysql = Boolean(opts?.forceMysql);
    const nowIso = new Date().toISOString();
    const makeKey = (name, category, priority) =>
      `${String(name || '').trim().toLowerCase()}|${String(category || 'all').trim().toLowerCase()}|${String(priority || 'all').trim().toLowerCase()}`;

    if (ctx.db.isMysqlConfigured() && (forceMysql || getSarabanDbStatus().online)) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection(forceMysql ? { bypassCircuitBreaker: true } : undefined);
        const [rows] = await conn.query('SELECT id, name, category, defaultPriority FROM workflow_templates');
        const existing = Array.isArray(rows) ? rows : [];
        if (onlyIfEmpty && existing.length > 0) {
          return { addedCount: 0, skippedCount: STANDARD_THAI_SARABAN_WF_TEMPLATES.length, totalCount: existing.length, added: [] };
        }
        const existingIds = new Set(existing.map((r) => String(r?.id || '')));
        const existingKeys = new Set(existing.map((r) => makeKey(r?.name, r?.category, r?.defaultPriority)));
        const added = [];
        for (const def of STANDARD_THAI_SARABAN_WF_TEMPLATES) {
          const k = makeKey(def.name, def.category, def.defaultPriority);
          if (existingIds.has(def.id) || existingKeys.has(k)) continue;
          const tpl = {
            id: def.id,
            name: def.name,
            description: def.description,
            category: def.category,
            defaultPriority: def.defaultPriority,
            steps: sanitizeWorkflowSteps(def.steps),
            createdAt: nowIso,
          };
          await conn.query(
            `INSERT IGNORE INTO workflow_templates (id, name, description, category, defaultPriority, steps, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [tpl.id, tpl.name, tpl.description, tpl.category, tpl.defaultPriority, JSON.stringify(tpl.steps), tpl.createdAt]
          );
          added.push(tpl);
        }
        if (added.length > 0) {
          try {
            const localDbMirror = readLocalDbStore();
            if (!Array.isArray(localDbMirror.workflow_templates)) localDbMirror.workflow_templates = [];
            const mIds = new Set(localDbMirror.workflow_templates.map((r) => String(r?.id || '')));
            const mKeys = new Set(localDbMirror.workflow_templates.map((r) => makeKey(r?.name, r?.category, r?.defaultPriority)));
            let dirty = false;
            for (const tpl of added) {
              const mk = makeKey(tpl.name, tpl.category, tpl.defaultPriority);
              if (mIds.has(tpl.id) || mKeys.has(mk)) continue;
              localDbMirror.workflow_templates.push(tpl);
              dirty = true;
            }
            if (dirty) writeLocalDbStore(localDbMirror);
          } catch {}
        }
        return {
          addedCount: added.length,
          skippedCount: STANDARD_THAI_SARABAN_WF_TEMPLATES.length - added.length,
          totalCount: existing.length + added.length,
          added,
        };
      } catch (err) {
        console.warn('[SarabanDb] MySQL standard workflow seed fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.workflow_templates)) localDb.workflow_templates = [];
    const existing = localDb.workflow_templates;
    if (onlyIfEmpty && existing.length > 0) {
      return { addedCount: 0, skippedCount: STANDARD_THAI_SARABAN_WF_TEMPLATES.length, totalCount: existing.length, added: [] };
    }
    const existingIds = new Set(existing.map((r) => String(r?.id || '')));
    const existingKeys = new Set(existing.map((r) => makeKey(r?.name, r?.category, r?.defaultPriority)));
    const added = [];
    for (const def of STANDARD_THAI_SARABAN_WF_TEMPLATES) {
      const k = makeKey(def.name, def.category, def.defaultPriority);
      if (existingIds.has(def.id) || existingKeys.has(k)) continue;
      const tpl = {
        id: def.id,
        name: def.name,
        description: def.description,
        category: def.category,
        defaultPriority: def.defaultPriority,
        steps: sanitizeWorkflowSteps(def.steps),
        createdAt: nowIso,
      };
      localDb.workflow_templates.push(tpl);
      added.push(tpl);
    }
    if (added.length > 0) {
      writeLocalDbStore(localDb);
    }
    return {
      addedCount: added.length,
      skippedCount: STANDARD_THAI_SARABAN_WF_TEMPLATES.length - added.length,
      totalCount: localDb.workflow_templates.length,
      added,
    };
  }

  async function seedStandardNumberingRules(opts = {}) {
    const onlyIfEmpty = Boolean(opts?.onlyIfEmpty);
    const forceMysql = Boolean(opts?.forceMysql);
    const settings = await getSarabanSettings();
    const activeYear = settings.activeYear || getDefaultThaiYear();
    const defaults = buildStandardSarabanNumberingRules(activeYear);
    const makeRuleKey = (ruleName, docType) =>
      `${String(ruleName || '').trim().toLowerCase()}|${String(docType || '').trim().toLowerCase()}`;
    const normName = (ruleName) => String(ruleName || '').trim().toLowerCase();

    if (ctx.db.isMysqlConfigured() && (forceMysql || getSarabanDbStatus().online)) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection(forceMysql ? { bypassCircuitBreaker: true } : undefined);
        const [rows] = await conn.query('SELECT id, ruleName, docType FROM numbering_rules');
        const existing = Array.isArray(rows) ? rows : [];
        if (onlyIfEmpty && existing.length > 0) {
          return { addedCount: 0, skippedCount: defaults.length, totalCount: existing.length, added: [] };
        }
        const existingKeys = new Set(existing.map((r) => makeRuleKey(r?.ruleName, r?.docType)));
        const existingNames = new Set(existing.map((r) => normName(r?.ruleName)));
        const existingIds = new Set(existing.map((r) => Number(r?.id || 0)).filter((n) => n > 0));
        const added = [];
        for (const def of defaults) {
          const k = makeRuleKey(def.ruleName, def.docType);
          const n = normName(def.ruleName);
          if (existingKeys.has(k) || existingNames.has(n)) continue;
          let insertedId = null;
          if (!existingIds.has(def.id)) {
            await conn.query(
              `INSERT IGNORE INTO numbering_rules (id, ruleName, department, divisionCode, docType, prefixPattern, suffixPattern, numberFormat, runningScope, currentSeq, startSeq, year, resetFrequency, isActive, description)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [def.id, def.ruleName, def.department, def.divisionCode, def.docType, def.prefixPattern, def.suffixPattern, def.numberFormat, def.runningScope, def.currentSeq, def.startSeq, def.year, def.resetFrequency, 1, def.description]
            );
            insertedId = def.id;
            existingIds.add(def.id);
          } else {
            const [res] = await conn.query(
              `INSERT INTO numbering_rules (ruleName, department, divisionCode, docType, prefixPattern, suffixPattern, numberFormat, runningScope, currentSeq, startSeq, year, resetFrequency, isActive, description)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [def.ruleName, def.department, def.divisionCode, def.docType, def.prefixPattern, def.suffixPattern, def.numberFormat, def.runningScope, def.currentSeq, def.startSeq, def.year, def.resetFrequency, 1, def.description]
            );
            insertedId = Number(res?.insertId || Date.now());
          }
          added.push({ ...def, id: insertedId, isActive: true });
        }
        if (added.length > 0) {
          try {
            const localDbMirror = readLocalDbStore();
            if (!Array.isArray(localDbMirror.numbering_rules)) localDbMirror.numbering_rules = [];
            const mKeys = new Set(localDbMirror.numbering_rules.map((r) => makeRuleKey(r?.ruleName, r?.docType)));
            const mNames = new Set(localDbMirror.numbering_rules.map((r) => normName(r?.ruleName)));
            let dirty = false;
            for (const rule of added) {
              const mk = makeRuleKey(rule.ruleName, rule.docType);
              const mn = normName(rule.ruleName);
              if (mKeys.has(mk) || mNames.has(mn)) continue;
              localDbMirror.numbering_rules.push(rule);
              dirty = true;
            }
            if (dirty) writeLocalDbStore(localDbMirror);
          } catch {}
        }
        return {
          addedCount: added.length,
          skippedCount: defaults.length - added.length,
          totalCount: existing.length + added.length,
          added,
        };
      } catch (err) {
        console.warn('[SarabanDb] MySQL standard numbering rules seed fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.numbering_rules)) localDb.numbering_rules = [];
    const existing = localDb.numbering_rules;
    if (onlyIfEmpty && existing.length > 0) {
      return { addedCount: 0, skippedCount: defaults.length, totalCount: existing.length, added: [] };
    }
    const existingKeys = new Set(existing.map((r) => makeRuleKey(r?.ruleName, r?.docType)));
    const existingNames = new Set(existing.map((r) => normName(r?.ruleName)));
    const existingIds = new Set(existing.map((r) => Number(r?.id || 0)).filter((n) => n > 0));
    let nextId = existing.reduce((m, r) => Math.max(m, Number(r?.id || 0)), 0) + 1;
    const added = [];
    for (const def of defaults) {
      const k = makeRuleKey(def.ruleName, def.docType);
      const n = normName(def.ruleName);
      if (existingKeys.has(k) || existingNames.has(n)) continue;
      const assignedId = !existingIds.has(def.id) ? def.id : nextId++;
      if (assignedId >= nextId) nextId = assignedId + 1;
      existingIds.add(assignedId);
      const rule = { ...def, id: assignedId, isActive: true };
      localDb.numbering_rules.push(rule);
      added.push(rule);
    }
    if (added.length > 0) {
      writeLocalDbStore(localDb);
    }
    return {
      addedCount: added.length,
      skippedCount: defaults.length - added.length,
      totalCount: localDb.numbering_rules.length,
      added,
    };
  }

  async function createReservedNumbers(input = {}) {
    const ruleId = Number(input.ruleId || 0);
    if (!Number.isFinite(ruleId) || ruleId <= 0) {
      throw new Error('กรุณาเลือกกฎการรันเลขหนังสือที่ต้องการจอง');
    }
    const rawCount = Number(input.count ?? 1);
    const count = Math.max(1, Math.min(MAX_RESERVATION_COUNT, Number.isFinite(rawCount) ? Math.floor(rawCount) : 1));
    const department = String(input.department || '').trim().slice(0, 250);
    const reservedFor = String(input.reservedFor || '').trim().slice(0, 1000);
    const reservedBy = String(input.reservedBy || '').trim().slice(0, 250) || 'system';
    const isCircular = Boolean(input.isCircular === true || input.isCircular === 1 || input.isCircular === '1' || input.isCircular === 'true');
    const expiresAtRaw = String(input.expiresAt || '').trim();
    const expiresAt = expiresAtRaw && Number.isFinite(Date.parse(expiresAtRaw)) ? new Date(Date.parse(expiresAtRaw)).toISOString() : '';
    const nowIso = new Date().toISOString();
    const resvType = count > 1 ? 'batch' : 'manual';

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      let inTx = false;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.beginTransaction();
        inTx = true;
        await expireOverdueReservationsMysql(conn);

        const [rRows] = await conn.query('SELECT * FROM numbering_rules WHERE id = ? LIMIT 1 FOR UPDATE', [ruleId]);
        const ruleRow = Array.isArray(rRows) && rRows.length > 0 ? rRows[0] : null;
        if (!ruleRow || !isNumberingRuleActive(ruleRow)) {
          throw new Error('ไม่พบกฎการรันเลขหนังสือที่เปิดใช้งาน');
        }

        await ensureSarabanSettingsTable(conn);
        let effYear = getDefaultThaiYear();
        try {
          const [stRows] = await conn.query('SELECT settingKey, settingValue, updatedBy, updatedAt FROM saraban_settings');
          if (Array.isArray(stRows) && stRows.length > 0) {
            effYear = buildSettingsFromRows(stRows).activeYear || effYear;
          } else {
            effYear = buildSettingsFromRows(readLocalSettingsRows(readLocalDbStore())).activeYear || effYear;
          }
        } catch {
          effYear = buildSettingsFromRows(readLocalSettingsRows(readLocalDbStore())).activeYear || effYear;
        }
        const ruleForActiveYear = { ...ruleRow, year: effYear };
        const [existingResvRows] = await conn.query('SELECT * FROM reserved_numbers FOR UPDATE');
        const docsByTab = await loadMinimalDocsByTabMysql(conn, getRelevantDocTabsForRule(ruleForActiveYear));
        const extraBlocked = new Set();
        const created = [];

        for (let i = 0; i < count; i++) {
          const nextInfo = findNextAvailableSequence(ruleForActiveYear, {
            reservations: Array.isArray(existingResvRows) ? existingResvRows : [],
            docsByTab,
            extraBlockedSeqs: extraBlocked,
            year: effYear,
            isCircular: isCircular || String(ruleForActiveYear.docType || '').includes('เวียน'),
          });
          extraBlocked.add(nextInfo.nextSeq);
          const rec = {
            ruleId: Number(ruleRow.id),
            docType: String(ruleRow.docType || '').trim(),
            department: department || String(ruleRow.department || '').trim(),
            numberString: nextInfo.formattedNumber,
            seqNumber: nextInfo.nextSeq,
            year: effYear,
            type: resvType,
            status: 'reserved',
            reservedBy,
            reservedFor,
            expiresAt,
            usedAt: '',
            usedForDocId: '',
            createdAt: nowIso,
          };
          const [ins] = await conn.query(
            `INSERT INTO reserved_numbers (ruleId, docType, department, numberString, seqNumber, year, type, status, reservedBy, reservedFor, expiresAt, usedAt, usedForDocId, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [rec.ruleId, rec.docType, rec.department, rec.numberString, rec.seqNumber, rec.year, rec.type, rec.status, rec.reservedBy, rec.reservedFor, rec.expiresAt, rec.usedAt, rec.usedForDocId, rec.createdAt]
          );
          created.push({ id: Number(ins?.insertId || 0), ...rec });
        }

        await conn.commit();
        inTx = false;
        return created;
      } catch (err) {
        if (inTx && conn) await conn.rollback().catch(() => {});
        if (err instanceof Error && /กฎการรันเลข/.test(err.message)) throw err;
        console.warn('[SarabanDb] MySQL reserved_numbers insert fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    expireOverdueReservationsJson(localDb);
    if (!Array.isArray(localDb.numbering_rules)) throw new Error('ไม่พบกฎการรันเลขหนังสือ');
    const ruleObj = localDb.numbering_rules.find((r) => Number(r?.id) === ruleId && isNumberingRuleActive(r));
    if (!ruleObj) throw new Error('ไม่พบกฎการรันเลขหนังสือที่เปิดใช้งาน');

    if (!Array.isArray(localDb.reserved_numbers)) localDb.reserved_numbers = [];
    const localSettings = buildSettingsFromRows(readLocalSettingsRows(localDb));
    const effYear = localSettings.activeYear || getDefaultThaiYear();
    const ruleForActiveYear = { ...ruleObj, year: effYear };
    const docsByTab = loadDocsByTabJson(localDb, getRelevantDocTabsForRule(ruleForActiveYear));
    let nextId = localDb.reserved_numbers.reduce((m, r) => Math.max(m, Number(r?.id || 0)), 0) + 1;
    const extraBlocked = new Set();
    const created = [];

    for (let i = 0; i < count; i++) {
      const nextInfo = findNextAvailableSequence(ruleForActiveYear, {
        reservations: localDb.reserved_numbers,
        docsByTab,
        extraBlockedSeqs: extraBlocked,
        year: effYear,
        isCircular: isCircular || String(ruleForActiveYear.docType || '').includes('เวียน'),
      });
      extraBlocked.add(nextInfo.nextSeq);
      const rec = {
        id: nextId++,
        ruleId: Number(ruleObj.id),
        docType: String(ruleObj.docType || '').trim(),
        department: department || String(ruleObj.department || '').trim(),
        numberString: nextInfo.formattedNumber,
        seqNumber: nextInfo.nextSeq,
        year: effYear,
        type: resvType,
        status: 'reserved',
        reservedBy,
        reservedFor,
        expiresAt,
        usedAt: '',
        usedForDocId: '',
        createdAt: nowIso,
      };
      localDb.reserved_numbers.unshift(rec);
      created.push(rec);
    }
    writeLocalDbStore(localDb);
    return created;
  }

  async function updateReservedNumber(id, input = {}, opts = {}) {
    const cleanId = Number(id || 0);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;
    const actor = String(opts.actor || '').trim();
    const isAdmin = Boolean(opts.isAdmin);
    const hasDept = input.department !== undefined;
    const hasFor = input.reservedFor !== undefined;
    const hasExp = input.expiresAt !== undefined;
    const nextDept = hasDept ? String(input.department || '').trim().slice(0, 250) : undefined;
    const nextFor = hasFor ? String(input.reservedFor || '').trim().slice(0, 1000) : undefined;
    const rawExp = hasExp ? String(input.expiresAt || '').trim() : undefined;
    const nextExp = hasExp
      ? (rawExp && Number.isFinite(Date.parse(rawExp)) ? new Date(Date.parse(rawExp)).toISOString() : '')
      : undefined;

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM reserved_numbers WHERE id = ? LIMIT 1', [cleanId]);
        const ex = Array.isArray(rows) && rows.length > 0 ? normalizeReservedNumber(rows[0]) : null;
        if (!ex) return null;
        if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
          const err = new Error('คุณสามารถแก้ไขเฉพาะรายการจองของคุณเองได้');
          err.statusCode = 403;
          throw err;
        }
        const merged = {
          ...ex,
          ...(nextDept !== undefined ? { department: nextDept } : {}),
          ...(nextFor !== undefined ? { reservedFor: nextFor } : {}),
          ...(nextExp !== undefined ? { expiresAt: nextExp } : {}),
        };
        if (ex.status === 'expired' && nextExp !== undefined && (!nextExp || Date.parse(nextExp) >= Date.now())) {
          merged.status = 'reserved';
        }
        await conn.query(
          'UPDATE reserved_numbers SET department = ?, reservedFor = ?, expiresAt = ?, status = ? WHERE id = ?',
          [merged.department, merged.reservedFor, merged.expiresAt, merged.status, cleanId]
        );
        return merged;
      } catch (err) {
        if (err && err.statusCode === 403) throw err;
        console.warn('[SarabanDb] MySQL reserved_numbers update fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.reserved_numbers)) return null;
    const idx = localDb.reserved_numbers.findIndex((r) => Number(r?.id) === cleanId);
    if (idx < 0) return null;
    const ex = normalizeReservedNumber(localDb.reserved_numbers[idx]);
    if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
      const err = new Error('คุณสามารถแก้ไขเฉพาะรายการจองของคุณเองได้');
      err.statusCode = 403;
      throw err;
    }
    const merged = {
      ...ex,
      ...(nextDept !== undefined ? { department: nextDept } : {}),
      ...(nextFor !== undefined ? { reservedFor: nextFor } : {}),
      ...(nextExp !== undefined ? { expiresAt: nextExp } : {}),
    };
    if (ex.status === 'expired' && nextExp !== undefined && (!nextExp || Date.parse(nextExp) >= Date.now())) {
      merged.status = 'reserved';
    }
    localDb.reserved_numbers[idx] = merged;
    writeLocalDbStore(localDb);
    return merged;
  }

  async function cancelReservedNumber(id, opts = {}) {
    const cleanId = Number(id || 0);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;
    const actor = String(opts.actor || '').trim();
    const isAdmin = Boolean(opts.isAdmin);

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT * FROM reserved_numbers WHERE id = ? LIMIT 1', [cleanId]);
        const ex = Array.isArray(rows) && rows.length > 0 ? normalizeReservedNumber(rows[0]) : null;
        if (!ex) return null;
        if (ex.status === 'used') {
          throw new Error('ไม่สามารถยกเลิกเลขจองที่ถูกใช้งานออกหนังสือไปแล้วได้');
        }
        if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
          const err = new Error('คุณสามารถยกเลิกเฉพาะรายการจองของคุณเองได้');
          err.statusCode = 403;
          throw err;
        }
        await conn.query("UPDATE reserved_numbers SET status = 'cancelled' WHERE id = ?", [cleanId]);
        return { ...ex, status: 'cancelled' };
      } catch (err) {
        if ((err && err.statusCode === 403) || (err instanceof Error && /ไม่สามารถยกเลิก/.test(err.message))) throw err;
        console.warn('[SarabanDb] MySQL reserved_numbers cancel fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.reserved_numbers)) return null;
    const idx = localDb.reserved_numbers.findIndex((r) => Number(r?.id) === cleanId);
    if (idx < 0) return null;
    const ex = normalizeReservedNumber(localDb.reserved_numbers[idx]);
    if (ex.status === 'used') {
      throw new Error('ไม่สามารถยกเลิกเลขจองที่ถูกใช้งานออกหนังสือไปแล้วได้');
    }
    if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
      const err = new Error('คุณสามารถยกเลิกเฉพาะรายการจองของคุณเองได้');
      err.statusCode = 403;
      throw err;
    }
    const updated = { ...ex, status: 'cancelled' };
    localDb.reserved_numbers[idx] = updated;
    writeLocalDbStore(localDb);
    return updated;
  }

  async function deleteReservedNumber(id) {
    const cleanId = Number(id || 0);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return false;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await conn.query('DELETE FROM reserved_numbers WHERE id = ?', [cleanId]);
        return true;
      } catch (err) {
        console.warn('[SarabanDb] MySQL reserved_numbers delete fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.reserved_numbers)) return false;
    localDb.reserved_numbers = localDb.reserved_numbers.filter((r) => Number(r?.id) !== cleanId);
    writeLocalDbStore(localDb);
    return true;
  }

  let _schedResvSchemaEnsured = false;
  async function ensureScheduledReservationsSchemaMysql(conn) {
    if (_schedResvSchemaEnsured) return;
    try {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS scheduled_reservations (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          ruleId INT NULL,
          department VARCHAR(255),
          docType VARCHAR(100),
          prefix VARCHAR(100),
          count INT DEFAULT 1,
          isCircular TINYINT(1) DEFAULT 0,
          scheduleType VARCHAR(50) DEFAULT 'daily',
          weekday TINYINT NULL,
          scheduledTime VARCHAR(20) DEFAULT '18:00',
          expiresInDays INT NULL,
          description TEXT NULL,
          reservedFor TEXT,
          reservedBy VARCHAR(255),
          isActive TINYINT(1) DEFAULT 1,
          lastRunAt VARCHAR(50),
          lastRunStatus VARCHAR(255) NULL,
          lastRunSlot VARCHAR(32) NULL,
          nextRunAt VARCHAR(50),
          createdAt VARCHAR(50)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      const cols = [
        'ALTER TABLE scheduled_reservations ADD COLUMN ruleId INT NULL',
        'ALTER TABLE scheduled_reservations ADD COLUMN isCircular TINYINT(1) DEFAULT 0',
        'ALTER TABLE scheduled_reservations ADD COLUMN weekday TINYINT NULL',
        'ALTER TABLE scheduled_reservations ADD COLUMN expiresInDays INT NULL',
        'ALTER TABLE scheduled_reservations ADD COLUMN description TEXT NULL',
        'ALTER TABLE scheduled_reservations ADD COLUMN lastRunStatus VARCHAR(255) NULL',
        'ALTER TABLE scheduled_reservations ADD COLUMN lastRunSlot VARCHAR(32) NULL',
      ];
      for (const ddl of cols) {
        try { await conn.query(ddl); } catch {}
      }
      _schedResvSchemaEnsured = true;
    } catch {}
  }

  async function listScheduledReservations() {
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureScheduledReservationsSchemaMysql(conn);
        const [rows] = await conn.query('SELECT * FROM scheduled_reservations ORDER BY id DESC');
        return (Array.isArray(rows) ? rows : []).map((r) => normalizeScheduledReservation(r));
      } catch (err) {
        console.warn('[SarabanDb] MySQL scheduled_reservations read fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    return (Array.isArray(localDb.scheduled_reservations) ? localDb.scheduled_reservations : [])
      .map((r) => normalizeScheduledReservation(r))
      .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  }

  async function saveScheduledReservation(input = {}, opts = {}) {
    const cleanId = input.id != null && input.id !== '' ? Number(input.id) : 0;
    const isUpdate = Number.isFinite(cleanId) && cleanId > 0;
    const actor = String(opts.actor || '').trim() || 'system';
    const isAdmin = Boolean(opts.isAdmin);
    const name = String(input.name || '').trim().slice(0, 250);
    if (!name) throw new Error('กรุณาระบุชื่อกำหนดการจองเลขหนังสือ');
    const ruleId = Number(input.ruleId || 0);
    if (!Number.isFinite(ruleId) || ruleId <= 0) {
      throw new Error('กรุณาเลือกกฎการรันเลขหนังสือ');
    }
    const rawCount = Number(input.count ?? 1);
    if (!Number.isFinite(rawCount) || rawCount < 1 || rawCount > MAX_RESERVATION_COUNT) {
      throw new Error(`จำนวนเลขที่ต้องการจองต้องอยู่ระหว่าง 1 ถึง ${MAX_RESERVATION_COUNT} เลข`);
    }
    const count = Math.floor(rawCount);
    const scheduleType = normalizeReservationScheduleType(input.scheduleType || input.frequency);
    const scheduledTime = normalizeReservationScheduleTime(input.scheduledTime || input.time);
    const weekday = normalizeReservationScheduleWeekday(input.weekday, scheduleType);
    const isCircular = Boolean(input.isCircular === true || input.isCircular === 1 || input.isCircular === '1' || input.isCircular === 'true');
    const isActive = input.isActive === undefined ? true : Boolean(input.isActive === true || input.isActive === 1 || input.isActive === '1' || input.isActive === 'true');
    const department = String(input.department || '').trim().slice(0, 250);
    const reservedFor = String(input.reservedFor || '').trim().slice(0, 1000);
    const description = String(input.description || '').trim().slice(0, 1000);
    const rawExpDays = input.expiresInDays;
    const expiresInDays =
      rawExpDays !== null && rawExpDays !== undefined && rawExpDays !== '' && Number.isFinite(Number(rawExpDays)) && Number(rawExpDays) > 0
        ? Math.min(3650, Math.floor(Number(rawExpDays)))
        : null;
    const nowIso = new Date().toISOString();
    const nextRunAt = isActive ? computeNextReservationRunIso({ isActive, scheduleType, scheduledTime, weekday }) : '';

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureScheduledReservationsSchemaMysql(conn);
        const [rRows] = await conn.query('SELECT * FROM numbering_rules WHERE id = ? LIMIT 1', [ruleId]);
        const ruleRow = Array.isArray(rRows) && rRows.length > 0 ? rRows[0] : null;
        if (!ruleRow || !isNumberingRuleActive(ruleRow)) {
          throw new Error('ไม่พบกฎการรันเลขหนังสือที่เปิดใช้งาน');
        }
        const docType = String(ruleRow.docType || '').trim();
        const prefix = String(ruleRow.prefix || '').trim();
        const effDept = department || String(ruleRow.department || '').trim();

        if (isUpdate) {
          const [exRows] = await conn.query('SELECT * FROM scheduled_reservations WHERE id = ? LIMIT 1', [cleanId]);
          const ex = Array.isArray(exRows) && exRows.length > 0 ? normalizeScheduledReservation(exRows[0]) : null;
          if (!ex) return null;
          if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
            const err = new Error('คุณสามารถแก้ไขเฉพาะกำหนดการของคุณเองได้');
            err.statusCode = 403;
            throw err;
          }
          await conn.query(
            `UPDATE scheduled_reservations
             SET name = ?, ruleId = ?, department = ?, docType = ?, prefix = ?, count = ?, isCircular = ?,
                 scheduleType = ?, weekday = ?, scheduledTime = ?, expiresInDays = ?, description = ?,
                 reservedFor = ?, isActive = ?, nextRunAt = ?
             WHERE id = ?`,
            [name, ruleId, effDept, docType, prefix, count, isCircular ? 1 : 0, scheduleType, weekday, scheduledTime, expiresInDays, description, reservedFor, isActive ? 1 : 0, nextRunAt, cleanId]
          );
          const [updatedRows] = await conn.query('SELECT * FROM scheduled_reservations WHERE id = ? LIMIT 1', [cleanId]);
          return updatedRows?.[0] ? normalizeScheduledReservation(updatedRows[0]) : null;
        }

        const [ins] = await conn.query(
          `INSERT INTO scheduled_reservations
             (name, ruleId, department, docType, prefix, count, isCircular, scheduleType, weekday, scheduledTime, expiresInDays, description, reservedFor, reservedBy, isActive, lastRunAt, lastRunStatus, lastRunSlot, nextRunAt, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', ?, ?)`,
          [name, ruleId, effDept, docType, prefix, count, isCircular ? 1 : 0, scheduleType, weekday, scheduledTime, expiresInDays, description, reservedFor, actor, isActive ? 1 : 0, nextRunAt, nowIso]
        );
        const [newRows] = await conn.query('SELECT * FROM scheduled_reservations WHERE id = ? LIMIT 1', [Number(ins?.insertId || 0)]);
        return newRows?.[0] ? normalizeScheduledReservation(newRows[0]) : null;
      } catch (err) {
        if (err && typeof err.statusCode === 'number') throw err;
        if (err instanceof Error && /กฎการรันเลข/.test(err.message)) throw err;
        console.warn('[SarabanDb] MySQL scheduled_reservations save fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.numbering_rules)) throw new Error('ไม่พบกฎการรันเลขหนังสือ');
    const ruleObj = localDb.numbering_rules.find((r) => Number(r?.id) === ruleId && isNumberingRuleActive(r));
    if (!ruleObj) throw new Error('ไม่พบกฎการรันเลขหนังสือที่เปิดใช้งาน');
    if (!Array.isArray(localDb.scheduled_reservations)) localDb.scheduled_reservations = [];
    const docType = String(ruleObj.docType || '').trim();
    const prefix = String(ruleObj.prefix || '').trim();
    const effDept = department || String(ruleObj.department || '').trim();

    if (isUpdate) {
      const idx = localDb.scheduled_reservations.findIndex((r) => Number(r?.id) === cleanId);
      if (idx < 0) return null;
      const ex = normalizeScheduledReservation(localDb.scheduled_reservations[idx]);
      if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
        const err = new Error('คุณสามารถแก้ไขเฉพาะกำหนดการของคุณเองได้');
        err.statusCode = 403;
        throw err;
      }
      const updated = {
        ...ex,
        name,
        ruleId,
        department: effDept,
        docType,
        prefix,
        count,
        isCircular,
        scheduleType,
        weekday,
        scheduledTime,
        expiresInDays,
        description,
        reservedFor,
        isActive,
        nextRunAt,
      };
      localDb.scheduled_reservations[idx] = updated;
      writeLocalDbStore(localDb);
      return normalizeScheduledReservation(updated);
    }

    const nextId = localDb.scheduled_reservations.reduce((m, r) => Math.max(m, Number(r?.id || 0)), 0) + 1;
    const rec = {
      id: nextId,
      name,
      ruleId,
      department: effDept,
      docType,
      prefix,
      count,
      isCircular,
      scheduleType,
      weekday,
      scheduledTime,
      expiresInDays,
      description,
      reservedFor,
      reservedBy: actor,
      isActive,
      lastRunAt: '',
      lastRunStatus: '',
      lastRunSlot: '',
      nextRunAt,
      createdAt: nowIso,
    };
    localDb.scheduled_reservations.unshift(rec);
    writeLocalDbStore(localDb);
    return normalizeScheduledReservation(rec);
  }

  async function toggleScheduledReservation(id, enabled, opts = {}) {
    const cleanId = Number(id || 0);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;
    const actor = String(opts.actor || '').trim();
    const isAdmin = Boolean(opts.isAdmin);
    const isActive = Boolean(enabled);

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureScheduledReservationsSchemaMysql(conn);
        const [rows] = await conn.query('SELECT * FROM scheduled_reservations WHERE id = ? LIMIT 1', [cleanId]);
        const ex = Array.isArray(rows) && rows.length > 0 ? normalizeScheduledReservation(rows[0]) : null;
        if (!ex) return null;
        if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
          const err = new Error('คุณสามารถเปลี่ยนสถานะเฉพาะกำหนดการของคุณเองได้');
          err.statusCode = 403;
          throw err;
        }
        const nextRunAt = isActive ? computeNextReservationRunIso({ ...ex, isActive: true }) : '';
        await conn.query('UPDATE scheduled_reservations SET isActive = ?, nextRunAt = ? WHERE id = ?', [isActive ? 1 : 0, nextRunAt, cleanId]);
        return { ...ex, isActive, nextRunAt };
      } catch (err) {
        if (err && typeof err.statusCode === 'number') throw err;
        console.warn('[SarabanDb] MySQL scheduled_reservations toggle fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.scheduled_reservations)) return null;
    const idx = localDb.scheduled_reservations.findIndex((r) => Number(r?.id) === cleanId);
    if (idx < 0) return null;
    const ex = normalizeScheduledReservation(localDb.scheduled_reservations[idx]);
    if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
      const err = new Error('คุณสามารถเปลี่ยนสถานะเฉพาะกำหนดการของคุณเองได้');
      err.statusCode = 403;
      throw err;
    }
    const nextRunAt = isActive ? computeNextReservationRunIso({ ...ex, isActive: true }) : '';
    const updated = { ...ex, isActive, nextRunAt };
    localDb.scheduled_reservations[idx] = updated;
    writeLocalDbStore(localDb);
    return normalizeScheduledReservation(updated);
  }

  async function deleteScheduledReservation(id, opts = {}) {
    const cleanId = Number(id || 0);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return false;
    const actor = String(opts.actor || '').trim();
    const isAdmin = Boolean(opts.isAdmin);

    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureScheduledReservationsSchemaMysql(conn);
        const [rows] = await conn.query('SELECT * FROM scheduled_reservations WHERE id = ? LIMIT 1', [cleanId]);
        const ex = Array.isArray(rows) && rows.length > 0 ? normalizeScheduledReservation(rows[0]) : null;
        if (!ex) return false;
        if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
          const err = new Error('คุณสามารถลบเฉพาะกำหนดการของคุณเองได้');
          err.statusCode = 403;
          throw err;
        }
        await conn.query('DELETE FROM scheduled_reservations WHERE id = ?', [cleanId]);
        return true;
      } catch (err) {
        if (err && typeof err.statusCode === 'number') throw err;
        console.warn('[SarabanDb] MySQL scheduled_reservations delete fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }

    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.scheduled_reservations)) return false;
    const exRaw = localDb.scheduled_reservations.find((r) => Number(r?.id) === cleanId);
    if (!exRaw) return false;
    const ex = normalizeScheduledReservation(exRaw);
    if (!isAdmin && ex.reservedBy && actor && ex.reservedBy !== actor) {
      const err = new Error('คุณสามารถลบเฉพาะกำหนดการของคุณเองได้');
      err.statusCode = 403;
      throw err;
    }
    localDb.scheduled_reservations = localDb.scheduled_reservations.filter((r) => Number(r?.id) !== cleanId);
    writeLocalDbStore(localDb);
    return true;
  }

  async function recordScheduledReservationRunResult(cleanId, { lastRunAt, lastRunStatus, lastRunSlot, nextRunAt }) {
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        await ensureScheduledReservationsSchemaMysql(conn);
        await conn.query(
          'UPDATE scheduled_reservations SET lastRunAt = ?, lastRunStatus = ?, lastRunSlot = ?, nextRunAt = ? WHERE id = ?',
          [lastRunAt, String(lastRunStatus || '').slice(0, 250), lastRunSlot || '', nextRunAt || '', cleanId]
        );
        return;
      } catch (err) {
        console.warn('[SarabanDb] MySQL scheduled_reservations update run status fallback to JSON:', err instanceof Error ? err.message : String(err));
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    if (!Array.isArray(localDb.scheduled_reservations)) return;
    const idx = localDb.scheduled_reservations.findIndex((r) => Number(r?.id) === cleanId);
    if (idx < 0) return;
    localDb.scheduled_reservations[idx] = {
      ...localDb.scheduled_reservations[idx],
      lastRunAt,
      lastRunStatus: String(lastRunStatus || '').slice(0, 250),
      lastRunSlot: lastRunSlot || '',
      nextRunAt: nextRunAt || '',
    };
    writeLocalDbStore(localDb);
  }

  async function runScheduledReservation(id, opts = {}) {
    const cleanId = Number(id || 0);
    if (!Number.isFinite(cleanId) || cleanId <= 0) return null;
    const isAuto = Boolean(opts.isAuto);
    const actor = String(opts.actor || '').trim();
    const isAdmin = Boolean(opts.isAdmin) || isAuto;
    const all = await listScheduledReservations();
    const sched = all.find((s) => Number(s.id) === cleanId);
    if (!sched) return null;
    if (!isAdmin && sched.reservedBy && actor && sched.reservedBy !== actor) {
      const err = new Error('คุณสามารถสั่งทำงานเฉพาะกำหนดการของคุณเองได้');
      err.statusCode = 403;
      throw err;
    }
    const nowDate = opts.nowDate instanceof Date ? opts.nowDate : new Date();
    const slot = String(opts.slot || getBangkokDateParts(nowDate).slot).trim();
    if (isAuto && sched.lastRunSlot === slot) {
      return { skipped: true, schedule: sched, created: [] };
    }
    const nowIso = nowDate.toISOString();
    const nextRunAt = sched.isActive ? computeNextReservationRunIso(sched, nowDate) : '';
    const expiresAt =
      sched.expiresInDays && sched.expiresInDays > 0
        ? new Date(nowDate.getTime() + sched.expiresInDays * 86400 * 1000).toISOString()
        : '';
    try {
      const purpose = sched.reservedFor || `[จองอัตโนมัติ] ${sched.name}`;
      const created = await createReservedNumbers({
        ruleId: sched.ruleId,
        count: sched.count,
        department: sched.department,
        reservedFor: purpose,
        isCircular: sched.isCircular,
        reservedBy: sched.reservedBy || actor || 'scheduler',
        expiresAt,
      });
      const firstNum = created[0]?.numberString || '';
      const lastNum = created[created.length - 1]?.numberString || '';
      const rangeText = created.length > 1 ? `${firstNum} – ${lastNum}` : firstNum;
      const statusText = `สำเร็จ (${created.length} เลข${rangeText ? `: ${rangeText}` : ''})`;
      await recordScheduledReservationRunResult(cleanId, {
        lastRunAt: nowIso,
        lastRunStatus: statusText,
        lastRunSlot: isAuto ? slot : (sched.lastRunSlot || ''),
        nextRunAt,
      });
      return {
        skipped: false,
        schedule: {
          ...sched,
          lastRunAt: nowIso,
          lastRunStatus: statusText,
          lastRunSlot: isAuto ? slot : (sched.lastRunSlot || ''),
          nextRunAt,
        },
        created,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      await recordScheduledReservationRunResult(cleanId, {
        lastRunAt: nowIso,
        lastRunStatus: `ล้มเหลว: ${errMsg}`,
        lastRunSlot: isAuto ? slot : (sched.lastRunSlot || ''),
        nextRunAt,
      });
      throw err;
    }
  }

  async function runDueScheduledReservations(nowDate = new Date()) {
    const schedules = await listScheduledReservations();
    const results = [];
    for (const sched of schedules) {
      const check = isReservationScheduleDue(sched, nowDate);
      if (!check.due) continue;
      try {
        const res = await runScheduledReservation(sched.id, { isAuto: true, slot: check.slot, nowDate });
        if (res && !res.skipped) results.push(res);
      } catch (err) {
        console.warn(`[SarabanScheduler] Failed schedule #${sched.id} (${sched.name}):`, err instanceof Error ? err.message : String(err));
      }
    }
    return results;
  }

  async function getSarabanDocSecrecy(docType, id) {
    const cleanType = String(docType || '').trim().toLowerCase();
    const cleanId = String(id || '').trim();
    if (!cleanId || !isValidSarabanDocTab(cleanType)) return null;
    const tbl = SARABAN_TABLE_MAP[cleanType];
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query(`SELECT secrecy FROM \`${tbl}\` WHERE id = ? LIMIT 1`, [cleanId]);
        if (Array.isArray(rows) && rows.length > 0) {
          return String(rows[0]?.secrecy || 'ปกติ').trim();
        }
        return null;
      } catch {
        // fallback to local JSON
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    const arr = Array.isArray(localDb[tbl]) ? localDb[tbl] : [];
    const found = arr.find((d) => String(d?.id || '') === cleanId);
    return found ? String(found?.secrecy || 'ปกติ').trim() : null;
  }

  async function getRecycleItemSecrecy(recycleId) {
    const cleanId = String(recycleId || '').trim();
    if (!cleanId) return null;
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT originalData FROM recycle_bin WHERE id = ? OR docId = ? LIMIT 1', [cleanId, cleanId]);
        if (Array.isArray(rows) && rows.length > 0) {
          const orig = safeJsonParse(rows[0]?.originalData, {});
          return String(orig?.secrecy || 'ปกติ').trim();
        }
        return null;
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    const localDb = readLocalDbStore();
    const rb = Array.isArray(localDb.recycle_bin) ? localDb.recycle_bin : [];
    const rec = rb.find((r) => String(r?.id) === cleanId || String(r?.docId) === cleanId);
    if (!rec) return null;
    const orig = safeJsonParse(rec?.originalData, {});
    return String(orig?.secrecy || 'ปกติ').trim();
  }

  async function getWorkflowDocSecrecy(wfId) {
    const cleanId = String(wfId || '').trim();
    if (!cleanId) return null;
    let docType = '';
    let docId = '';
    if (ctx.db.isMysqlConfigured() && getSarabanDbStatus().online) {
      let conn = null;
      try {
        conn = await ctx.db.openMysqlConnection();
        const [rows] = await conn.query('SELECT docType, docId FROM workflow_instances WHERE id = ? LIMIT 1', [cleanId]);
        if (Array.isArray(rows) && rows.length > 0) {
          docType = String(rows[0]?.docType || '').trim().toLowerCase();
          docId = String(rows[0]?.docId || '').trim();
        }
      } catch {
        // fallback
      } finally {
        if (conn) await conn.end().catch(() => {});
      }
    }
    if (!docId) {
      const localDb = readLocalDbStore();
      const wfs = Array.isArray(localDb.workflow_instances) ? localDb.workflow_instances : [];
      const found = wfs.find((w) => String(w?.id || '') === cleanId);
      if (found) {
        docType = String(found?.docType || '').trim().toLowerCase();
        docId = String(found?.docId || '').trim();
      }
    }
    if (!docId || !docType) return null;
    return getSarabanDocSecrecy(docType, docId);
  }

  return {
    getSarabanDbStatus,
    getSarabanCoreSummary,
    exportSarabanDatabaseSnapshot,
    purgeSarabanDatabase,
    restoreSarabanDatabase,
    ensureSarabanSchemaAfterInstall,
    getSarabanWorkspaceSnapshot,
    getSarabanDocSecrecy,
    getRecycleItemSecrecy,
    getWorkflowDocSecrecy,
    previewNextDocumentNumber,
    createSarabanDoc,
    updateSarabanDoc,
    deleteSarabanDoc,
    restoreSarabanDoc,
    purgeRecycleItem,
    createSarabanFolder,
    deleteSarabanFolder,
    toggleSarabanFavorite,
    createNumberingRule,
    updateNumberingRule,
    deleteNumberingRule,
    seedStandardNumberingRules,
    getSarabanSettings,
    updateSarabanSettings,
    listReservedNumbers,
    createReservedNumbers,
    updateReservedNumber,
    cancelReservedNumber,
    deleteReservedNumber,
    listScheduledReservations,
    saveScheduledReservation,
    toggleScheduledReservation,
    deleteScheduledReservation,
    runScheduledReservation,
    runDueScheduledReservations,
    createWorkflowTemplate,
    updateWorkflowTemplate,
    deleteWorkflowTemplate,
    seedStandardWorkflowTemplates,
    startWorkflowForDoc,
    advanceWorkflowStep,
    escalateWorkflow,
    deleteWorkflowInstance,
  };
}
