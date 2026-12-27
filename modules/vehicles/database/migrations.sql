-- ============================================================================
-- EDMS Module Migrations SQL (vehicles)
-- Idempotent upgrade script (v1.0.0 -> v1.2.0: FM-DPM-PPO-001 Daily Inspection Report)
-- Note: db.mjs ensureSchema() also checks INFORMATION_SCHEMA to add vehicleNumber safely
-- ============================================================================

CREATE TABLE IF NOT EXISTS `vehicle_inspections` (
  `id` VARCHAR(64) PRIMARY KEY,
  `inspectionNo` VARCHAR(48) NOT NULL UNIQUE,
  `vehicleId` VARCHAR(64) NOT NULL,
  `driverId` VARCHAR(64) NULL,
  `inspectionDate` VARCHAR(20) NOT NULL,
  `inspectionType` VARCHAR(40) NOT NULL DEFAULT 'daily_pretrip',
  `inspectorName` VARCHAR(160) NOT NULL,
  `odometerKm` INT NOT NULL DEFAULT 0,
  `overallResult` VARCHAR(24) NOT NULL DEFAULT 'ready',
  `checklistJson` LONGTEXT NOT NULL,
  `summaryNote` TEXT NULL,
  `recommendation` TEXT NULL,
  `nextInspectionDate` VARCHAR(20) NULL,
  `acknowledgedBy` VARCHAR(160) NULL,
  `createdBy` VARCHAR(120) NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  `updatedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_vi_vehicle` (`vehicleId`),
  INDEX `idx_vi_date` (`inspectionDate`),
  INDEX `idx_vi_result` (`overallResult`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
