-- ============================================================================
-- EDMS Module Migrations SQL (qr)
-- Idempotent upgrade statements for existing MySQL installations
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE `qr_codes` ADD COLUMN `mode` VARCHAR(20) NOT NULL DEFAULT 'both';
ALTER TABLE `qr_codes` ADD COLUMN `category` VARCHAR(60) NOT NULL DEFAULT 'document';
ALTER TABLE `qr_codes` ADD COLUMN `targetUrl` TEXT NULL;
ALTER TABLE `qr_codes` ADD COLUMN `refNumber` VARCHAR(120) NULL;
ALTER TABLE `qr_codes` ADD COLUMN `issuer` VARCHAR(255) NULL;
ALTER TABLE `qr_codes` ADD COLUMN `description` TEXT NULL;
ALTER TABLE `qr_codes` ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE `qr_codes` ADD COLUMN `expiresAt` VARCHAR(40) NULL;
ALTER TABLE `qr_codes` ADD COLUMN `maxScans` INT NOT NULL DEFAULT 0;
ALTER TABLE `qr_codes` ADD COLUMN `scanCount` INT NOT NULL DEFAULT 0;
ALTER TABLE `qr_codes` ADD COLUMN `verifyCount` INT NOT NULL DEFAULT 0;
ALTER TABLE `qr_codes` ADD COLUMN `lastScannedAt` VARCHAR(40) NULL;
ALTER TABLE `qr_codes` ADD COLUMN `verifyHash` VARCHAR(64) NULL;
ALTER TABLE `qr_codes` ADD COLUMN `styleJson` JSON NULL;
ALTER TABLE `qr_codes` ADD COLUMN `createdBy` VARCHAR(120) NULL;
ALTER TABLE `qr_codes` ADD COLUMN `sharedWithJson` JSON NULL;

ALTER TABLE `qr_scan_logs` ADD COLUMN `action` VARCHAR(20) NOT NULL DEFAULT 'redirect';
ALTER TABLE `qr_scan_logs` ADD COLUMN `deviceType` VARCHAR(20) NOT NULL DEFAULT 'desktop';
ALTER TABLE `qr_scan_logs` ADD COLUMN `browser` VARCHAR(60) NULL;
ALTER TABLE `qr_scan_logs` ADD COLUMN `refererHost` VARCHAR(180) NULL;
ALTER TABLE `qr_scan_logs` ADD COLUMN `ipHash` VARCHAR(64) NULL;
ALTER TABLE `qr_scan_logs` ADD COLUMN `scannedAt` VARCHAR(40) NOT NULL;

ALTER TABLE `qr_settings` ADD COLUMN `v` TEXT NULL;
ALTER TABLE `qr_settings` ADD COLUMN `updatedAt` VARCHAR(40) NOT NULL;

CREATE INDEX `idx_qr_status` ON `qr_codes` (`status`);
CREATE INDEX `idx_qr_category` ON `qr_codes` (`category`);
CREATE INDEX `idx_qr_created` ON `qr_codes` (`createdAt`);
CREATE INDEX `idx_qr_createdBy` ON `qr_codes` (`createdBy`);
CREATE INDEX `idx_qrlog_qrId` ON `qr_scan_logs` (`qrId`);
CREATE INDEX `idx_qrlog_code` ON `qr_scan_logs` (`code`);
CREATE INDEX `idx_qrlog_scannedAt` ON `qr_scan_logs` (`scannedAt`);

SET FOREIGN_KEY_CHECKS = 1;
