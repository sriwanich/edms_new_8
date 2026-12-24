-- ============================================================================
-- EDMS Module Schema SQL (qr)
-- Dynamic QR Code, Verification Metadata, Scan Logs, and Subdomain Settings
-- ============================================================================

CREATE TABLE IF NOT EXISTS `qr_codes` (
  `id` VARCHAR(64) PRIMARY KEY,
  `code` VARCHAR(64) NOT NULL UNIQUE,
  `title` VARCHAR(255) NOT NULL,
  `mode` VARCHAR(20) NOT NULL DEFAULT 'both',
  `category` VARCHAR(60) NOT NULL DEFAULT 'document',
  `targetUrl` TEXT NULL,
  `refNumber` VARCHAR(120) NULL,
  `issuer` VARCHAR(255) NULL,
  `description` TEXT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `expiresAt` VARCHAR(40) NULL,
  `maxScans` INT NOT NULL DEFAULT 0,
  `scanCount` INT NOT NULL DEFAULT 0,
  `verifyCount` INT NOT NULL DEFAULT 0,
  `lastScannedAt` VARCHAR(40) NULL,
  `verifyHash` VARCHAR(64) NULL,
  `styleJson` JSON NULL,
  `createdBy` VARCHAR(120) NULL,
  `sharedWithJson` JSON NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  `updatedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_qr_status` (`status`),
  INDEX `idx_qr_category` (`category`),
  INDEX `idx_qr_created` (`createdAt`),
  INDEX `idx_qr_createdBy` (`createdBy`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `qr_scan_logs` (
  `id` VARCHAR(64) PRIMARY KEY,
  `qrId` VARCHAR(64) NOT NULL,
  `code` VARCHAR(64) NOT NULL,
  `action` VARCHAR(20) NOT NULL DEFAULT 'redirect',
  `deviceType` VARCHAR(20) NOT NULL DEFAULT 'desktop',
  `browser` VARCHAR(60) NULL,
  `refererHost` VARCHAR(180) NULL,
  `ipHash` VARCHAR(64) NULL,
  `scannedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_qrlog_qrId` (`qrId`),
  INDEX `idx_qrlog_code` (`code`),
  INDEX `idx_qrlog_scannedAt` (`scannedAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `qr_settings` (
  `k` VARCHAR(64) PRIMARY KEY,
  `v` TEXT NULL,
  `updatedAt` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
