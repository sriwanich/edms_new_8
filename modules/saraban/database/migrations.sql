-- ============================================================================
-- EDMS Module Migrations SQL (saraban)
-- Idempotent upgrade statements for existing MySQL installations
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE `numbering_rules` ADD COLUMN `year` VARCHAR(20) NULL;
ALTER TABLE `numbering_rules` ADD COLUMN `startSeq` INT DEFAULT 1;
ALTER TABLE `custom_numbering` ADD COLUMN `startSeq` INT DEFAULT 1;

ALTER TABLE `document_versions` MODIFY COLUMN `id` VARCHAR(255) NOT NULL;
ALTER TABLE `document_versions` ADD COLUMN `docType` VARCHAR(100) NULL;
ALTER TABLE `document_versions` ADD COLUMN `title` TEXT NULL;
ALTER TABLE `document_versions` ADD COLUMN `docNumber` VARCHAR(255) NULL;
ALTER TABLE `document_versions` ADD COLUMN `from` TEXT NULL;
ALTER TABLE `document_versions` ADD COLUMN `to` TEXT NULL;
ALTER TABLE `document_versions` ADD COLUMN `department` VARCHAR(255) NULL;
ALTER TABLE `document_versions` ADD COLUMN `assignee` VARCHAR(255) NULL;
ALTER TABLE `document_versions` ADD COLUMN `priority` VARCHAR(50) NULL;
ALTER TABLE `document_versions` ADD COLUMN `secrecy` VARCHAR(50) NULL;
ALTER TABLE `document_versions` ADD COLUMN `note` LONGTEXT NULL;
ALTER TABLE `document_versions` ADD COLUMN `attachments` LONGTEXT NULL;

ALTER TABLE `inbox_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ';
ALTER TABLE `outbox_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ';
ALTER TABLE `circular_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ';
ALTER TABLE `internal_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ';
ALTER TABLE `admin_documents` ADD COLUMN `secrecy` VARCHAR(50) DEFAULT 'ปกติ';

ALTER TABLE `outbox_documents` ADD COLUMN `category` VARCHAR(50) NULL;
ALTER TABLE `outbox_documents` ADD COLUMN `isCircular` TINYINT(1) DEFAULT 0;
ALTER TABLE `internal_documents` ADD COLUMN `category` VARCHAR(50) NULL;
ALTER TABLE `internal_documents` ADD COLUMN `isCircular` TINYINT(1) DEFAULT 0;

ALTER TABLE `inbox_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL;
ALTER TABLE `inbox_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL;
ALTER TABLE `inbox_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL;
ALTER TABLE `outbox_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL;
ALTER TABLE `outbox_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL;
ALTER TABLE `outbox_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL;
ALTER TABLE `internal_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL;
ALTER TABLE `internal_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL;
ALTER TABLE `internal_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL;
ALTER TABLE `admin_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL;
ALTER TABLE `admin_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL;
ALTER TABLE `admin_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL;
ALTER TABLE `circular_documents` ADD COLUMN `createdBy` VARCHAR(150) NULL;
ALTER TABLE `circular_documents` ADD COLUMN `updatedBy` VARCHAR(150) NULL;
ALTER TABLE `circular_documents` ADD COLUMN `updatedAt` VARCHAR(40) NULL;

ALTER TABLE `scheduled_reservations` ADD COLUMN `ruleId` INT NULL;
ALTER TABLE `scheduled_reservations` ADD COLUMN `isCircular` TINYINT(1) DEFAULT 0;
ALTER TABLE `scheduled_reservations` ADD COLUMN `weekday` TINYINT NULL;
ALTER TABLE `scheduled_reservations` ADD COLUMN `expiresInDays` INT NULL;
ALTER TABLE `scheduled_reservations` ADD COLUMN `description` TEXT NULL;
ALTER TABLE `scheduled_reservations` ADD COLUMN `lastRunStatus` VARCHAR(255) NULL;
ALTER TABLE `scheduled_reservations` ADD COLUMN `lastRunSlot` VARCHAR(32) NULL;

CREATE INDEX `idx_dv_docId` ON `document_versions` (`docId`);
CREATE INDEX `idx_recycle_doc_id` ON `recycle_bin` (`docId`);
CREATE INDEX `idx_fav_user` ON `user_favorites` (`username`);
CREATE INDEX `idx_wf_status` ON `workflow_instances` (`status`);
CREATE INDEX `idx_wf_docId` ON `workflow_instances` (`docId`);
CREATE INDEX `idx_wf_dept` ON `workflow_instances` (`department`);

SET FOREIGN_KEY_CHECKS = 1;
