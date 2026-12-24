-- ============================================================================
-- EDMS Module MySQL Schema (Idempotent)
-- ============================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS saraban_users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  firstName VARCHAR(255),
  lastName VARCHAR(255),
  position VARCHAR(255),
  department VARCHAR(255),
  role VARCHAR(50) DEFAULT 'user',
  avatar VARCHAR(1000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS folders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(500) NOT NULL,
  description TEXT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS inbox_documents (
  id VARCHAR(255) PRIMARY KEY,
  receiveNumber VARCHAR(255),
  year VARCHAR(50),
  docNumber VARCHAR(255),
  date VARCHAR(255),
  priority VARCHAR(50),
  secrecy VARCHAR(50) DEFAULT 'ปกติ',
  title TEXT,
  fromDept TEXT,
  toDept TEXT,
  department VARCHAR(255),
  assignee VARCHAR(255),
  note LONGTEXT,
  content LONGTEXT,
  registerDate VARCHAR(255),
  folderId INT,
  status VARCHAR(50) DEFAULT 'ลงทะเบียน',
  attachments LONGTEXT,
  forwardedTo TEXT,
  forwardedBy VARCHAR(255),
  forwardedAt VARCHAR(255),
  forwardNote TEXT,
  isCentral INT DEFAULT 1,
  createdBy VARCHAR(150) NULL,
  updatedBy VARCHAR(150) NULL,
  updatedAt VARCHAR(40) NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS circular_documents (
  id VARCHAR(255) PRIMARY KEY,
  receiveNumber VARCHAR(255),
  year VARCHAR(50),
  docNumber VARCHAR(255),
  date VARCHAR(255),
  priority VARCHAR(50),
  secrecy VARCHAR(50) DEFAULT "ปกติ",
  title TEXT,
  fromDept TEXT,
  toDept TEXT,
  department VARCHAR(255),
  assignee VARCHAR(255),
  note LONGTEXT,
  content LONGTEXT,
  registerDate VARCHAR(255),
  folderId INT,
  status VARCHAR(50) DEFAULT "ลงทะเบียน",
  attachments LONGTEXT,
  forwardedTo TEXT,
  forwardedBy VARCHAR(255),
  forwardedAt VARCHAR(255),
  forwardNote TEXT,
  isCentral INT DEFAULT 1,
  createdBy VARCHAR(150) NULL,
  updatedBy VARCHAR(150) NULL,
  updatedAt VARCHAR(40) NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS outbox_documents (
  id VARCHAR(255) PRIMARY KEY,
  receiveNumber VARCHAR(255),
  year VARCHAR(50),
  docNumber VARCHAR(255),
  date VARCHAR(255),
  priority VARCHAR(50),
  secrecy VARCHAR(50) DEFAULT 'ปกติ',
  category VARCHAR(50) NULL,
  isCircular TINYINT(1) DEFAULT 0,
  title TEXT,
  fromDept TEXT,
  toDept TEXT,
  department VARCHAR(255),
  assignee VARCHAR(255),
  note LONGTEXT,
  content LONGTEXT,
  registerDate VARCHAR(255),
  folderId INT,
  status VARCHAR(50) DEFAULT 'ลงทะเบียน',
  attachments LONGTEXT,
  forwardedTo TEXT,
  forwardedBy VARCHAR(255),
  forwardedAt VARCHAR(255),
  forwardNote TEXT,
  isCentral INT DEFAULT 1,
  createdBy VARCHAR(150) NULL,
  updatedBy VARCHAR(150) NULL,
  updatedAt VARCHAR(40) NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS internal_documents (
  id VARCHAR(255) PRIMARY KEY,
  receiveNumber VARCHAR(255),
  year VARCHAR(50),
  docNumber VARCHAR(255),
  date VARCHAR(255),
  priority VARCHAR(50),
  secrecy VARCHAR(50) DEFAULT 'ปกติ',
  category VARCHAR(50) NULL,
  isCircular TINYINT(1) DEFAULT 0,
  title TEXT,
  fromDept TEXT,
  toDept TEXT,
  department VARCHAR(255),
  assignee VARCHAR(255),
  note LONGTEXT,
  content LONGTEXT,
  registerDate VARCHAR(255),
  folderId INT,
  status VARCHAR(50) DEFAULT 'ลงทะเบียน',
  attachments LONGTEXT,
  forwardedTo TEXT,
  forwardedBy VARCHAR(255),
  forwardedAt VARCHAR(255),
  forwardNote TEXT,
  isCentral INT DEFAULT 1,
  createdBy VARCHAR(150) NULL,
  updatedBy VARCHAR(150) NULL,
  updatedAt VARCHAR(40) NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS admin_documents (
  id VARCHAR(255) PRIMARY KEY,
  category VARCHAR(50),   docNumber VARCHAR(255),
  year VARCHAR(50),
  date VARCHAR(255),
  secrecy VARCHAR(50) DEFAULT 'ปกติ',
  title TEXT,
  department VARCHAR(255),
  assignee VARCHAR(255),
  note LONGTEXT,
  content LONGTEXT,
  registerDate VARCHAR(255),
  folderId INT,
  status VARCHAR(50) DEFAULT 'ลงทะเบียน',
  attachments LONGTEXT,
  forwardedTo TEXT,
  forwardedBy VARCHAR(255),
  forwardedAt VARCHAR(255),
  forwardNote TEXT,
  isCentral INT DEFAULT 1,
  createdBy VARCHAR(150) NULL,
  updatedBy VARCHAR(150) NULL,
  updatedAt VARCHAR(40) NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS numbering_rules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ruleName VARCHAR(255) NOT NULL,
  department VARCHAR(255),
  divisionCode VARCHAR(50),
  docType VARCHAR(100),
  prefixPattern VARCHAR(100),
  suffixPattern VARCHAR(100),
  numberFormat VARCHAR(100),
  runningScope VARCHAR(50),
  currentSeq INT DEFAULT 1,
  startSeq INT DEFAULT 1,
  year VARCHAR(20),
  resetFrequency VARCHAR(50),
  isActive TINYINT(1) DEFAULT 1,
  description TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS file_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  department VARCHAR(255),
  description TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS reserved_numbers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ruleId INT,
  docType VARCHAR(100),
  department VARCHAR(255),
  numberString VARCHAR(100),
  seqNumber INT,
  year VARCHAR(20),
  type VARCHAR(50),
  status VARCHAR(50),
  reservedBy VARCHAR(255),
  reservedFor TEXT,
  expiresAt VARCHAR(50),
  usedAt VARCHAR(50),
  usedForDocId VARCHAR(100),
  createdAt VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS department_receives (
  id INT AUTO_INCREMENT PRIMARY KEY,
  docId VARCHAR(255) NOT NULL,
  department VARCHAR(255) NOT NULL,
  receiveNumber INT NOT NULL,
  year VARCHAR(50) NOT NULL,
  receivedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  receivedBy VARCHAR(255),
  UNIQUE KEY unique_doc_dept (docId, department)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS document_tracking (
  id INT AUTO_INCREMENT PRIMARY KEY,
  docId VARCHAR(255) NOT NULL,
  docType VARCHAR(50) NOT NULL,   status VARCHAR(100) NOT NULL,
  comments TEXT,
  updatedBy VARCHAR(255),
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS project_summaries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(500) NOT NULL,
  year VARCHAR(50),
  type VARCHAR(100),
  owner VARCHAR(255),
  dateStart VARCHAR(100),
  dateEnd VARCHAR(100),
  venue VARCHAR(255),
  budget DECIMAL(15,2) DEFAULT 0,
  budgetPlan DECIMAL(15,2) DEFAULT 0,
  target VARCHAR(255),
  participants INT DEFAULT 0,
  grade VARCHAR(255),
  speaker VARCHAR(255),
  objectives TEXT,
  activities TEXT,
  resultQty TEXT,
  resultQl TEXT,
  problems TEXT,
  suggestions TEXT,
  success VARCHAR(100),
  satisfaction VARCHAR(100),
  policy VARCHAR(255),
  html LONGTEXT,
  createdBy VARCHAR(255),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS infographics (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  data LONGTEXT,
  thumbnail LONGTEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS document_versions (
  id VARCHAR(255) PRIMARY KEY,
  docId VARCHAR(255) NOT NULL,
  docType VARCHAR(100),
  versionNumber INT NOT NULL,
  title TEXT,
  docNumber VARCHAR(255),
  `from` TEXT,
  `to` TEXT,
  department VARCHAR(255),
  assignee VARCHAR(255),
  priority VARCHAR(50),
  secrecy VARCHAR(50),
  content LONGTEXT,
  note LONGTEXT,
  attachments LONGTEXT,
  changeSummary TEXT,
  modifiedBy VARCHAR(255),
  modifiedAt VARCHAR(100),
  isCurrent TINYINT(1) DEFAULT 0,
  INDEX idx_dv_docId (docId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS announcements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(500) NOT NULL,
  content LONGTEXT,
  author VARCHAR(255),
  priority VARCHAR(50) DEFAULT 'normal',
  isActive TINYINT(1) DEFAULT 1,
  createdAt VARCHAR(100),
  updatedAt VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS custom_doc_numbers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  docId VARCHAR(255) NOT NULL,
  customNumber VARCHAR(255),
  year VARCHAR(50),
  department VARCHAR(255),
  createdAt VARCHAR(100),
  UNIQUE KEY unique_custom_doc (docId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS organizations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(100),
  address TEXT,
  phone VARCHAR(100),
  email VARCHAR(255),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS recycle_bin (
  id INT AUTO_INCREMENT PRIMARY KEY,
  docId VARCHAR(255) NOT NULL,
  docType VARCHAR(100) NOT NULL,
  title VARCHAR(500) NOT NULL,
  docNumber VARCHAR(255),
  deletedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deletedBy VARCHAR(255),
  originalData LONGTEXT NOT NULL,
  INDEX idx_recycle_doc_id (docId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS user_favorites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(255) NOT NULL,
  docId VARCHAR(255) NOT NULL,
  docType VARCHAR(100) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_fav (username, docId),
  INDEX idx_fav_user (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS document_reads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  docId VARCHAR(255) NOT NULL,
  docType VARCHAR(100) NOT NULL,
  username VARCHAR(255) NOT NULL,
  fullName VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  readAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_doc_user (docId, username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS workflow_templates (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  defaultPriority VARCHAR(50),
  steps JSON,
  createdAt VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS workflow_instances (
  id VARCHAR(255) PRIMARY KEY,
  docId VARCHAR(255),
  docTitle TEXT,
  docNumber VARCHAR(255),
  docType VARCHAR(100),
  templateId VARCHAR(255),
  templateName VARCHAR(255),
  currentStepIndex INT DEFAULT 0,
  status VARCHAR(50) DEFAULT 'active',
  startedAt VARCHAR(100),
  dueAt VARCHAR(100),
  completedAt VARCHAR(100),
  department VARCHAR(255),
  assignee VARCHAR(255),
  priority VARCHAR(50),
  steps JSON,
  slaStatus VARCHAR(50) DEFAULT 'NORMAL',
  lastEscalatedAt VARCHAR(100),
  escalationsCount INT DEFAULT 0,
  INDEX idx_wf_status (status),
  INDEX idx_wf_docId (docId),
  INDEX idx_wf_dept (department)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `custom_numbering` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `ruleName` VARCHAR(255),
  `department` VARCHAR(255),
  `divisionCode` VARCHAR(50),
  `docType` VARCHAR(100),
  `prefixPattern` VARCHAR(100),
  `suffixPattern` VARCHAR(100),
  `numberFormat` VARCHAR(100),
  `runningScope` VARCHAR(50),
  `currentSeq` INT DEFAULT 0,
  `startSeq` INT DEFAULT 1,
  `year` VARCHAR(20),
  `resetFrequency` VARCHAR(50),
  `isActive` TINYINT(1) DEFAULT 1,
  `description` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `saraban_settings` (
  `settingKey` VARCHAR(100) PRIMARY KEY,
  `settingValue` LONGTEXT,
  `updatedBy` VARCHAR(255),
  `updatedAt` VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
