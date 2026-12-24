-- ============================================================================
-- EDMS Module MySQL Schema (Idempotent)
-- ============================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `event_categories` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `color` VARCHAR(50) NULL DEFAULT '#000000',
  `icon` VARCHAR(100) NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `events` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` TEXT NOT NULL,
  `date` VARCHAR(20) NOT NULL,
  `time_from` VARCHAR(20) NULL DEFAULT NULL,
  `time_to` VARCHAR(20) NULL DEFAULT NULL,
  `location` VARCHAR(500) NULL DEFAULT NULL,
  `description` LONGTEXT NULL,
  `Dress` VARCHAR(255) NULL DEFAULT NULL,
  `department` VARCHAR(255) NULL DEFAULT NULL,
  `file_name` VARCHAR(500) NULL DEFAULT NULL,
  `file_names` LONGTEXT NULL,
  `file_size` BIGINT NULL DEFAULT NULL,
  `file_sizes` LONGTEXT NULL,
  `chairman` VARCHAR(255) NULL DEFAULT NULL,
  `coordinator_name` VARCHAR(255) NULL DEFAULT NULL,
  `coordinator_phone` VARCHAR(100) NULL DEFAULT NULL,
  `attendees` LONGTEXT NULL,
  `category_id` INT(11) NULL DEFAULT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'active',
  `original_event_id` INT(11) NULL DEFAULT NULL,
  `cancel_reason` TEXT NULL,
  `cancel_file_name` VARCHAR(500) NULL DEFAULT NULL,
  `cancelled_by` VARCHAR(150) NULL DEFAULT NULL,
  `cancelled_at` DATETIME NULL DEFAULT NULL,
  `postpone_date` VARCHAR(20) NULL DEFAULT NULL,
  `postpone_time_from` VARCHAR(20) NULL DEFAULT NULL,
  `postpone_time_to` VARCHAR(20) NULL DEFAULT NULL,
  `postpone_reason` TEXT NULL,
  `postpone_file_name` VARCHAR(500) NULL DEFAULT NULL,
  `postpone_location` VARCHAR(500) NULL DEFAULT NULL,
  `postpone_description` LONGTEXT NULL,
  `postpone_chairman` VARCHAR(255) NULL DEFAULT NULL,
  `is_private` TINYINT(1) NOT NULL DEFAULT 0,
  `created_by` VARCHAR(150) NULL DEFAULT NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT NULL,
  `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  `updated` DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `notified` TINYINT(1) NOT NULL DEFAULT 0,
  `notified_1hour` TINYINT(1) NOT NULL DEFAULT 0,
  `notified_tomorrow` TINYINT(1) NOT NULL DEFAULT 0,
  `google_calendar_event_id` VARCHAR(255) NULL DEFAULT NULL,
  `synced` TINYINT(1) NOT NULL DEFAULT 0,
  `is_deleted` TINYINT(1) NOT NULL DEFAULT 0,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_events_date` (`date`),
  INDEX `idx_events_status_deleted` (`status`, `is_deleted`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `dress_options` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `chairman_options` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `person_leaves` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `person_id` INT(11) NOT NULL,
  `leave_type` VARCHAR(120) NOT NULL COMMENT 'เช่น ลาพักผ่อน, ลากิจส่วนตัว, ลาป่วย, ลาคลอดบุตร',
  `location` VARCHAR(255) NULL DEFAULT NULL COMMENT 'สถานที่ติดต่อระหว่างลา',
  `start_datetime` DATETIME NOT NULL,
  `end_datetime` DATETIME NOT NULL,
  `details` TEXT NULL,
  `created_by` VARCHAR(100) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_person_leaves_person_date` (`person_id`, `start_datetime`, `end_datetime`),
  CONSTRAINT `fk_person_leaves_person`
    FOREIGN KEY (`person_id`) REFERENCES `responsible_persons` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `official_travels` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `travel_type` VARCHAR(120) NOT NULL COMMENT 'เช่น ไปราชการต่างจังหวัด, ไปราชการในจังหวัด, อบรม / สัมมนา / ดูงาน',
  `location` VARCHAR(255) NULL DEFAULT NULL COMMENT 'สถานที่ไปราชการ',
  `start_datetime` DATETIME NOT NULL,
  `end_datetime` DATETIME NOT NULL,
  `details` TEXT NULL COMMENT 'รายละเอียดภารกิจ / เลขที่คำสั่ง',
  `source_event_id` INT(11) NULL DEFAULT NULL,
  `created_by` VARCHAR(100) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_official_travels_dates` (`start_datetime`, `end_datetime`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `official_travel_members` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `travel_id` INT(11) NOT NULL,
  `person_id` INT(11) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_travel_member` (`travel_id`, `person_id`),
  INDEX `idx_travel_member_person` (`person_id`),
  CONSTRAINT `fk_otm_travel`
    FOREIGN KEY (`travel_id`) REFERENCES `official_travels` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_otm_person`
    FOREIGN KEY (`person_id`) REFERENCES `responsible_persons` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `line_schedules` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `scope` ENUM('today', 'tomorrow', 'both', 'week') NOT NULL DEFAULT 'today',
  `frequency` ENUM('daily', 'weekdays', 'weekends') NOT NULL DEFAULT 'daily',
  `time` CHAR(5) NOT NULL DEFAULT '08:00' COMMENT 'รูปแบบ 24 ชม. HH:mm',
  `target_id` VARCHAR(255) NULL DEFAULT '',
  `description` TEXT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `last_run_at` VARCHAR(30) NULL DEFAULT NULL,
  `last_run_status` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `line_flex_config` (
  `id` INT(11) NOT NULL PRIMARY KEY DEFAULT 1,
  `config_json` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `ceremonial_teams` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(255) NOT NULL,
  `description` VARCHAR(500) NULL DEFAULT NULL,
  `leader_id` INT(11) NULL DEFAULT NULL,
  `member_ids` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT(11) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `line_reply_config` (
  `id` INT(11) NOT NULL PRIMARY KEY DEFAULT 1,
  `config_json` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `line_logs` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `event_id` INT(11) NULL DEFAULT NULL,
  `event_title` VARCHAR(500) NOT NULL DEFAULT '',
  `mode` VARCHAR(32) NOT NULL DEFAULT 'daily',
  `target_id` VARCHAR(255) NOT NULL DEFAULT '',
  `status` VARCHAR(32) NOT NULL DEFAULT 'sent',
  `message_preview` TEXT NULL,
  `detail` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_line_logs_created` (`created_at`),
  INDEX `idx_line_logs_mode_status` (`mode`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `line_discovered_targets` (
  `target_id` VARCHAR(128) NOT NULL,
  `source_type` VARCHAR(24) NOT NULL DEFAULT 'user',
  `display_name` VARCHAR(255) NOT NULL DEFAULT '',
  `last_event_type` VARCHAR(64) NOT NULL DEFAULT 'webhook',
  `last_seen_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `event_count` INT(11) NOT NULL DEFAULT 1,
  PRIMARY KEY (`target_id`),
  INDEX `idx_line_targets_seen` (`last_seen_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `thai_holidays` (
  `holiday_date` DATE NOT NULL,
  `holiday_name` VARCHAR(255) NOT NULL,
  `holiday_type` VARCHAR(50) NOT NULL DEFAULT 'public',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`holiday_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `compact_custom_tasks` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `date` VARCHAR(20) NOT NULL,
  `time_display` VARCHAR(50) NOT NULL DEFAULT '',
  `title` TEXT NOT NULL,
  `operator` VARCHAR(255) NULL DEFAULT NULL,
  `location` VARCHAR(255) NULL DEFAULT NULL,
  `action` TEXT NULL,
  `note` TEXT NULL,
  `created_by` VARCHAR(150) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_compact_custom_tasks_date` (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `compact_event_additions` (
  `event_id` INT(11) NOT NULL,
  `sub_items_json` LONGTEXT NOT NULL,
  `operator_override` VARCHAR(500) NULL DEFAULT NULL,
  `note_override` TEXT NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`event_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `user_notification_states` (
  `username` VARCHAR(120) NOT NULL,
  `read_ids_json` LONGTEXT NOT NULL,
  `dismissed_ids_json` LONGTEXT NOT NULL,
  `prefs_json` TEXT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `schedule_settings` (
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` LONGTEXT NULL,
  `updated_by` VARCHAR(150) NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
