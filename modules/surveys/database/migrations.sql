-- ============================================================================
-- EDMS Module Migrations SQL (surveys)
-- Idempotent upgrade statements for existing MySQL installations
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE `surveys` ADD COLUMN `category` VARCHAR(100) DEFAULT 'satisfaction';
ALTER TABLE `surveys` ADD COLUMN `category_label` VARCHAR(100) DEFAULT 'ความพึงพอใจ';
ALTER TABLE `surveys` ADD COLUMN `department` VARCHAR(255) DEFAULT '';
ALTER TABLE `surveys` ADD COLUMN `creator_id` VARCHAR(100) DEFAULT 'admin';
ALTER TABLE `surveys` ADD COLUMN `creator_name` VARCHAR(255) DEFAULT 'ผู้ดูแลระบบ';
ALTER TABLE `surveys` ADD COLUMN `status` VARCHAR(50) DEFAULT 'published';
ALTER TABLE `surveys` ADD COLUMN `settings` LONGTEXT;
ALTER TABLE `surveys` ADD COLUMN `questions` LONGTEXT;
ALTER TABLE `surveys` ADD COLUMN `view_count` INT DEFAULT 0;
ALTER TABLE `surveys` ADD COLUMN `response_count` INT DEFAULT 0;

ALTER TABLE `survey_responses` ADD COLUMN `survey_title` VARCHAR(255) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `respondent_department` VARCHAR(255) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `respondent_position` VARCHAR(255) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `respondent_phone` VARCHAR(50) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `respondent_email` VARCHAR(255) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `respondent_ip` VARCHAR(100) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `device_info` VARCHAR(255) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `time_spent_seconds` INT DEFAULT 0;
ALTER TABLE `survey_responses` ADD COLUMN `total_score` DECIMAL(10,2) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `review_status` VARCHAR(50) DEFAULT 'pending';
ALTER TABLE `survey_responses` ADD COLUMN `reviewer_note` TEXT DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `reviewed_by` VARCHAR(255) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `reviewed_at` VARCHAR(50) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `screen_switch_count` INT DEFAULT 0;
ALTER TABLE `survey_responses` ADD COLUMN `is_disqualified` TINYINT(1) DEFAULT 0;
ALTER TABLE `survey_responses` ADD COLUMN `disqualification_reason` VARCHAR(500) DEFAULT NULL;
ALTER TABLE `survey_responses` ADD COLUMN `exam_result` LONGTEXT;

ALTER TABLE `survey_question_bank` ADD COLUMN `difficulty` VARCHAR(32) DEFAULT 'medium';
ALTER TABLE `survey_question_bank` ADD COLUMN `meta` LONGTEXT;

CREATE INDEX `idx_category` ON `surveys` (`category`);
CREATE INDEX `idx_status` ON `surveys` (`status`);
CREATE INDEX `idx_survey_id` ON `survey_responses` (`survey_id`);
CREATE INDEX `idx_submitted_at` ON `survey_responses` (`submitted_at`);
CREATE INDEX `idx_review_status` ON `survey_responses` (`review_status`);

CREATE TABLE IF NOT EXISTS `survey_settings` (
  `k` VARCHAR(64) PRIMARY KEY,
  `v` TEXT NULL,
  `updatedAt` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
