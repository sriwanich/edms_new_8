-- ============================================================================
-- EDMS Module MySQL Schema (Idempotent)
-- ============================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS surveys (
  id VARCHAR(100) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  category VARCHAR(100) DEFAULT 'satisfaction',
  category_label VARCHAR(100) DEFAULT 'ความพึงพอใจ',
  department VARCHAR(255) DEFAULT '',
  creator_id VARCHAR(100) DEFAULT 'admin',
  creator_name VARCHAR(255) DEFAULT 'ผู้ดูแลระบบ',
  status VARCHAR(50) DEFAULT 'published',
  settings LONGTEXT,
  questions LONGTEXT,
  view_count INT DEFAULT 0,
  response_count INT DEFAULT 0,
  created_at VARCHAR(50),
  updated_at VARCHAR(50),
  INDEX idx_category (category),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS survey_responses (
  id VARCHAR(100) PRIMARY KEY,
  survey_id VARCHAR(100) NOT NULL,
  survey_title VARCHAR(255) DEFAULT NULL,
  respondent_name VARCHAR(255) DEFAULT NULL,
  respondent_department VARCHAR(255) DEFAULT NULL,
  respondent_position VARCHAR(255) DEFAULT NULL,
  respondent_phone VARCHAR(50) DEFAULT NULL,
  respondent_email VARCHAR(255) DEFAULT NULL,
  respondent_ip VARCHAR(100) DEFAULT NULL,
  device_info VARCHAR(255) DEFAULT NULL,
  time_spent_seconds INT DEFAULT 0,
  total_score DECIMAL(10,2) DEFAULT NULL,
  `answers` LONGTEXT,
  `exam_result` LONGTEXT,
  `review_status` VARCHAR(50) DEFAULT 'pending',
  `reviewer_note` TEXT DEFAULT NULL,
  `reviewed_by` VARCHAR(255) DEFAULT NULL,
  `reviewed_at` VARCHAR(50) DEFAULT NULL,
  `screen_switch_count` INT DEFAULT 0,
  `is_disqualified` TINYINT(1) DEFAULT 0,
  `disqualification_reason` VARCHAR(500) DEFAULT NULL,
  `submitted_at` VARCHAR(50),
  INDEX idx_survey_id (survey_id),
  INDEX idx_submitted_at (submitted_at),
  INDEX idx_review_status (review_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `survey_question_bank` (
  `id` VARCHAR(100) PRIMARY KEY,
  `title` TEXT NOT NULL,
  `description` TEXT DEFAULT NULL,
  `category` VARCHAR(100) DEFAULT 'general',
  `tags` LONGTEXT,
  `type` VARCHAR(64) NOT NULL DEFAULT 'single_choice',
  `difficulty` VARCHAR(32) DEFAULT 'medium',
  `required` TINYINT(1) DEFAULT 1,
  `options` LONGTEXT,
  `matrix_rows` LONGTEXT,
  `matrix_cols` LONGTEXT,
  `rating_max` INT DEFAULT 5,
  `max_score` INT DEFAULT NULL,
  `min_score` INT DEFAULT NULL,
  `correct_answer` LONGTEXT,
  `points` DECIMAL(10,2) DEFAULT NULL,
  `explanation` TEXT DEFAULT NULL,
  `meta` LONGTEXT,
  `usage_count` INT DEFAULT 0,
  `created_by` VARCHAR(255) DEFAULT 'ระบบกลาง',
  `created_at` VARCHAR(50),
  `updated_at` VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `survey_settings` (
  `k` VARCHAR(64) PRIMARY KEY,
  `v` TEXT NULL,
  `updatedAt` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
