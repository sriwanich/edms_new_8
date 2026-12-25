-- ============================================================================
-- EDMS Module Migrations SQL (design v2.0.0)
-- Idempotent upgrade statements from v1.x schema to Graphic Studio Pro v2.0.0
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

ALTER TABLE `design_workspaces` ADD COLUMN `is_default` TINYINT(1) NOT NULL DEFAULT 1;

ALTER TABLE `design_folders` ADD COLUMN `workspace_id` VARCHAR(80) NULL;
ALTER TABLE `design_folders` ADD COLUMN `color` VARCHAR(32) NOT NULL DEFAULT '#18181b';
ALTER TABLE `design_folders` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system';

ALTER TABLE `design_projects` ADD COLUMN `workspace_id` VARCHAR(80) NULL;
ALTER TABLE `design_projects` ADD COLUMN `unit` VARCHAR(16) NOT NULL DEFAULT 'px';
ALTER TABLE `design_projects` ADD COLUMN `background` VARCHAR(255) NOT NULL DEFAULT '#ffffff';
ALTER TABLE `design_projects` ADD COLUMN `thumbnail` LONGTEXT NULL;
ALTER TABLE `design_projects` ADD COLUMN `folder_id` VARCHAR(80) NULL;
ALTER TABLE `design_projects` ADD COLUMN `access_mode` VARCHAR(32) NOT NULL DEFAULT 'private';
ALTER TABLE `design_projects` ADD COLUMN `link_token_hash` CHAR(64) NULL;
ALTER TABLE `design_projects` ADD COLUMN `review_status` VARCHAR(32) NOT NULL DEFAULT 'draft';
ALTER TABLE `design_projects` ADD COLUMN `review_note` VARCHAR(500) NULL;
ALTER TABLE `design_projects` ADD COLUMN `reviewed_by` VARCHAR(120) NULL;
ALTER TABLE `design_projects` ADD COLUMN `reviewed_at` DATETIME NULL;
ALTER TABLE `design_projects` ADD COLUMN `is_favorite` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `design_projects` ADD COLUMN `is_archived` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `design_projects` ADD COLUMN `archived_at` DATETIME NULL;
ALTER TABLE `design_projects` ADD COLUMN `is_deleted` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `design_projects` ADD COLUMN `deleted_at` DATETIME NULL;
ALTER TABLE `design_projects` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system';
ALTER TABLE `design_projects` ADD COLUMN `owner_name` VARCHAR(255) NOT NULL DEFAULT 'System';
ALTER TABLE `design_projects` ADD COLUMN `updated_by` VARCHAR(255) NOT NULL DEFAULT 'System';
ALTER TABLE `design_projects` ADD COLUMN `version_num` INT NOT NULL DEFAULT 1;

ALTER TABLE `design_document_permissions` ADD COLUMN `user_email` VARCHAR(255) NULL;
ALTER TABLE `design_document_permissions` ADD COLUMN `user_name` VARCHAR(255) NOT NULL DEFAULT '';

ALTER TABLE `design_document_invitations` ADD COLUMN `recipient_user_id` VARCHAR(120) NULL;
ALTER TABLE `design_document_invitations` ADD COLUMN `message` VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE `design_document_invitations` ADD COLUMN `expires_at` DATETIME NULL;
ALTER TABLE `design_document_invitations` ADD COLUMN `responded_at` DATETIME NULL;

ALTER TABLE `design_document_comments` ADD COLUMN `parent_comment_id` VARCHAR(80) NULL;
ALTER TABLE `design_document_comments` ADD COLUMN `object_id` VARCHAR(120) NULL;
ALTER TABLE `design_document_comments` ADD COLUMN `mentions_json` TEXT NULL;
ALTER TABLE `design_document_comments` ADD COLUMN `is_resolved` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `design_document_comments` ADD COLUMN `resolved_by_id` VARCHAR(120) NULL;
ALTER TABLE `design_document_comments` ADD COLUMN `resolved_by_name` VARCHAR(255) NULL;
ALTER TABLE `design_document_comments` ADD COLUMN `resolved_at` DATETIME NULL;

ALTER TABLE `design_versions` ADD COLUMN `diff_summary` TEXT NULL;
ALTER TABLE `design_versions` ADD COLUMN `created_by_id` VARCHAR(120) NOT NULL DEFAULT 'system';
ALTER TABLE `design_versions` ADD COLUMN `created_by` VARCHAR(255) NOT NULL DEFAULT 'System';

ALTER TABLE `design_templates` ADD COLUMN `description` VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE `design_templates` ADD COLUMN `scope` VARCHAR(32) NOT NULL DEFAULT 'organization';
ALTER TABLE `design_templates` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system';
ALTER TABLE `design_templates` ADD COLUMN `unit` VARCHAR(16) NOT NULL DEFAULT 'px';
ALTER TABLE `design_templates` ADD COLUMN `is_builtin` TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE `design_templates` ADD COLUMN `created_by` VARCHAR(120) NOT NULL DEFAULT 'system';
ALTER TABLE `design_templates` ADD COLUMN `updated_at` DATETIME NULL;

ALTER TABLE `design_assets` ADD COLUMN `owner_id` VARCHAR(120) NOT NULL DEFAULT 'system';

CREATE INDEX `idx_design_ws_owner` ON `design_workspaces` (`owner_user_id`);
CREATE INDEX `idx_design_folders_owner` ON `design_folders` (`owner_id`);
CREATE INDEX `idx_design_folders_ws` ON `design_folders` (`workspace_id`);
CREATE INDEX `idx_design_projects_folder` ON `design_projects` (`folder_id`);
CREATE INDEX `idx_design_projects_owner` ON `design_projects` (`owner_id`);
CREATE INDEX `idx_design_projects_ws` ON `design_projects` (`workspace_id`);
CREATE INDEX `idx_design_projects_access` ON `design_projects` (`access_mode`);
CREATE INDEX `idx_design_projects_review` ON `design_projects` (`review_status`);
CREATE INDEX `idx_design_projects_archived` ON `design_projects` (`is_archived`);
CREATE INDEX `idx_design_projects_deleted` ON `design_projects` (`is_deleted`);
CREATE INDEX `idx_design_projects_updated` ON `design_projects` (`updated_at`);
CREATE INDEX `idx_design_perm_doc` ON `design_document_permissions` (`document_id`);
CREATE INDEX `idx_design_perm_user` ON `design_document_permissions` (`user_id`);
CREATE INDEX `idx_design_inv_doc` ON `design_document_invitations` (`document_id`);
CREATE INDEX `idx_design_inv_recipient` ON `design_document_invitations` (`recipient_user_id`);
CREATE INDEX `idx_design_inv_email` ON `design_document_invitations` (`recipient_email`);
CREATE INDEX `idx_design_inv_token_hash` ON `design_document_invitations` (`token_hash`);
CREATE INDEX `idx_design_inv_status` ON `design_document_invitations` (`status`);
CREATE INDEX `idx_design_comments_doc` ON `design_document_comments` (`document_id`);
CREATE INDEX `idx_design_comments_parent` ON `design_document_comments` (`parent_comment_id`);
CREATE INDEX `idx_design_comments_object` ON `design_document_comments` (`object_id`);
CREATE INDEX `idx_design_activity_doc` ON `design_document_activity_logs` (`document_id`);
CREATE INDEX `idx_design_activity_actor` ON `design_document_activity_logs` (`actor_user_id`);
CREATE INDEX `idx_design_activity_created` ON `design_document_activity_logs` (`created_at`);
CREATE INDEX `idx_design_versions_project` ON `design_versions` (`project_id`);
CREATE INDEX `idx_design_versions_num` ON `design_versions` (`version_num`);
CREATE INDEX `idx_design_templates_cat` ON `design_templates` (`category`);
CREATE INDEX `idx_design_templates_scope` ON `design_templates` (`scope`);
CREATE INDEX `idx_design_templates_owner` ON `design_templates` (`owner_id`);
CREATE INDEX `idx_design_assets_owner` ON `design_assets` (`owner_id`);
CREATE INDEX `idx_design_bk_scope` ON `design_brand_kits` (`scope`);
CREATE INDEX `idx_design_bk_owner` ON `design_brand_kits` (`owner_id`);
CREATE INDEX `idx_design_fonts_family` ON `design_fonts` (`family`);
CREATE INDEX `idx_design_fonts_scope` ON `design_fonts` (`scope`);
CREATE INDEX `idx_design_fonts_owner` ON `design_fonts` (`owner_id`);

SET FOREIGN_KEY_CHECKS = 1;

