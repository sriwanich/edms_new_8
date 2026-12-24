-- ============================================================================
-- EDMS Module Migrations SQL (schedule)
-- Idempotent upgrade statements for existing MySQL installations
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE `events` ADD COLUMN `notified_1hour` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `events` ADD COLUMN `notified_tomorrow` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `events` ADD COLUMN `file_names` LONGTEXT NULL;
ALTER TABLE `events` ADD COLUMN `file_sizes` LONGTEXT NULL;
ALTER TABLE `events` ADD COLUMN `is_deleted` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `events` ADD COLUMN `deleted_at` DATETIME NULL DEFAULT NULL;
ALTER TABLE `events` ADD COLUMN `postpone_location` VARCHAR(500) NULL DEFAULT NULL;
ALTER TABLE `events` ADD COLUMN `postpone_description` LONGTEXT NULL;
ALTER TABLE `events` ADD COLUMN `postpone_chairman` VARCHAR(255) NULL DEFAULT NULL;
ALTER TABLE `events` ADD COLUMN `is_private` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `events` ADD COLUMN `cancelled_by` VARCHAR(150) NULL DEFAULT NULL;
ALTER TABLE `events` ADD COLUMN `cancelled_at` DATETIME NULL DEFAULT NULL;

ALTER TABLE `official_travels` ADD COLUMN `source_event_id` INT(11) NULL DEFAULT NULL;

CREATE INDEX `idx_events_deleted_date` ON `events` (`is_deleted`, `date`);
CREATE INDEX `idx_events_status_date` ON `events` (`status`, `date`);
CREATE INDEX `idx_events_updated` ON `events` (`updated`);
CREATE INDEX `idx_events_gcal_id` ON `events` (`google_calendar_event_id`);

CREATE TABLE IF NOT EXISTS `schedule_settings` (
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` LONGTEXT NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
