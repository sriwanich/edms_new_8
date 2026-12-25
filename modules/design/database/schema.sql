-- Graphic Design Studio Pro Module v2.0.0 — Unified MySQL Schema

CREATE TABLE IF NOT EXISTS design_workspaces (
  id VARCHAR(80) PRIMARY KEY,
  owner_user_id VARCHAR(120) NOT NULL,
  name VARCHAR(255) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_design_ws_owner_default (owner_user_id, is_default),
  INDEX idx_design_ws_owner (owner_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_folders (
  id VARCHAR(80) PRIMARY KEY,
  workspace_id VARCHAR(80) NULL,
  name VARCHAR(160) NOT NULL,
  color VARCHAR(32) NOT NULL DEFAULT '#18181b',
  owner_id VARCHAR(120) NOT NULL DEFAULT 'system',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_design_folders_owner (owner_id),
  INDEX idx_design_folders_ws (workspace_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_projects (
  id VARCHAR(80) PRIMARY KEY,
  workspace_id VARCHAR(80) NULL,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Facebook Post',
  width INT NOT NULL DEFAULT 1080,
  height INT NOT NULL DEFAULT 1080,
  unit VARCHAR(16) NOT NULL DEFAULT 'px',
  background VARCHAR(255) NOT NULL DEFAULT '#ffffff',
  pages_json LONGTEXT NOT NULL,
  thumbnail LONGTEXT NULL,
  folder_id VARCHAR(80) NULL,
  access_mode VARCHAR(32) NOT NULL DEFAULT 'private',
  link_token_hash CHAR(64) NULL,
  review_status VARCHAR(32) NOT NULL DEFAULT 'draft',
  review_note VARCHAR(500) NULL,
  reviewed_by VARCHAR(120) NULL,
  reviewed_at DATETIME NULL,
  is_favorite TINYINT(1) NOT NULL DEFAULT 0,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  archived_at DATETIME NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  deleted_at DATETIME NULL,
  owner_id VARCHAR(120) NOT NULL DEFAULT 'system',
  owner_name VARCHAR(255) NOT NULL DEFAULT 'System',
  updated_by VARCHAR(255) NOT NULL DEFAULT 'System',
  version_num INT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_design_projects_folder (folder_id),
  INDEX idx_design_projects_owner (owner_id),
  INDEX idx_design_projects_ws (workspace_id),
  INDEX idx_design_projects_access (access_mode),
  INDEX idx_design_projects_review (review_status),
  INDEX idx_design_projects_archived (is_archived),
  INDEX idx_design_projects_deleted (is_deleted),
  INDEX idx_design_projects_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_document_permissions (
  id VARCHAR(80) PRIMARY KEY,
  document_id VARCHAR(80) NOT NULL,
  user_id VARCHAR(120) NOT NULL,
  user_email VARCHAR(255) NULL,
  user_name VARCHAR(255) NOT NULL DEFAULT '',
  role VARCHAR(24) NOT NULL DEFAULT 'viewer',
  granted_by VARCHAR(120) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_design_doc_user (document_id, user_id),
  INDEX idx_design_perm_doc (document_id),
  INDEX idx_design_perm_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_document_invitations (
  id VARCHAR(80) PRIMARY KEY,
  document_id VARCHAR(80) NOT NULL,
  invited_by_user_id VARCHAR(120) NOT NULL,
  invited_by_name VARCHAR(255) NOT NULL DEFAULT '',
  recipient_user_id VARCHAR(120) NULL,
  recipient_email VARCHAR(255) NOT NULL DEFAULT '',
  recipient_name VARCHAR(255) NOT NULL DEFAULT '',
  role VARCHAR(24) NOT NULL DEFAULT 'viewer',
  token_hash CHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  message VARCHAR(500) NOT NULL DEFAULT '',
  expires_at DATETIME NULL,
  responded_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_design_inv_doc (document_id),
  INDEX idx_design_inv_recipient (recipient_user_id),
  INDEX idx_design_inv_email (recipient_email),
  INDEX idx_design_inv_token_hash (token_hash),
  INDEX idx_design_inv_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_document_comments (
  id VARCHAR(80) PRIMARY KEY,
  document_id VARCHAR(80) NOT NULL,
  parent_comment_id VARCHAR(80) NULL,
  page_index INT NOT NULL DEFAULT 0,
  object_id VARCHAR(120) NULL,
  author_user_id VARCHAR(120) NOT NULL,
  author_name VARCHAR(255) NOT NULL DEFAULT '',
  author_avatar VARCHAR(512) NULL,
  content TEXT NOT NULL,
  mentions_json TEXT NULL,
  is_resolved TINYINT(1) NOT NULL DEFAULT 0,
  resolved_by_id VARCHAR(120) NULL,
  resolved_by_name VARCHAR(255) NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_design_comments_doc (document_id),
  INDEX idx_design_comments_parent (parent_comment_id),
  INDEX idx_design_comments_object (object_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_document_activity_logs (
  id VARCHAR(80) PRIMARY KEY,
  document_id VARCHAR(80) NOT NULL,
  actor_user_id VARCHAR(120) NOT NULL,
  actor_name VARCHAR(255) NOT NULL DEFAULT '',
  action_type VARCHAR(64) NOT NULL,
  metadata_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_design_activity_doc (document_id),
  INDEX idx_design_activity_actor (actor_user_id),
  INDEX idx_design_activity_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_versions (
  id VARCHAR(80) PRIMARY KEY,
  project_id VARCHAR(80) NOT NULL,
  version_num INT NOT NULL,
  label VARCHAR(255) NOT NULL DEFAULT 'Auto-save snapshot',
  pages_json LONGTEXT NOT NULL,
  thumbnail LONGTEXT NULL,
  diff_summary TEXT NULL,
  created_by_id VARCHAR(120) NOT NULL DEFAULT 'system',
  created_by VARCHAR(255) NOT NULL DEFAULT 'System',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_design_versions_project (project_id),
  INDEX idx_design_versions_num (version_num)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_templates (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Facebook Post',
  description VARCHAR(500) NOT NULL DEFAULT '',
  scope VARCHAR(32) NOT NULL DEFAULT 'organization',
  owner_id VARCHAR(120) NOT NULL DEFAULT 'system',
  width INT NOT NULL DEFAULT 1080,
  height INT NOT NULL DEFAULT 1080,
  unit VARCHAR(16) NOT NULL DEFAULT 'px',
  background VARCHAR(255) NOT NULL DEFAULT '#ffffff',
  pages_json LONGTEXT NOT NULL,
  thumbnail LONGTEXT NULL,
  is_builtin TINYINT(1) NOT NULL DEFAULT 0,
  created_by VARCHAR(120) NOT NULL DEFAULT 'system',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL,
  INDEX idx_design_templates_cat (category),
  INDEX idx_design_templates_scope (scope),
  INDEX idx_design_templates_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_assets (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  width INT NULL,
  height INT NULL,
  url VARCHAR(512) NOT NULL,
  owner_id VARCHAR(120) NOT NULL DEFAULT 'system',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_design_assets_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_brand_kits (
  id VARCHAR(80) PRIMARY KEY,
  scope VARCHAR(32) NOT NULL DEFAULT 'organization',
  owner_id VARCHAR(120) NOT NULL DEFAULT 'system',
  name VARCHAR(200) NOT NULL,
  colors_json LONGTEXT NULL,
  palettes_json LONGTEXT NULL,
  fonts_json LONGTEXT NULL,
  logos_json LONGTEXT NULL,
  assets_json LONGTEXT NULL,
  styles_json LONGTEXT NULL,
  components_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_design_bk_scope (scope),
  INDEX idx_design_bk_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS design_fonts (
  id VARCHAR(80) PRIMARY KEY,
  family VARCHAR(160) NOT NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'upload',
  category VARCHAR(64) NOT NULL DEFAULT 'Sans Serif',
  weight VARCHAR(32) NOT NULL DEFAULT '400',
  style VARCHAR(32) NOT NULL DEFAULT 'normal',
  variants_json TEXT NULL,
  subsets_json TEXT NULL,
  file_url VARCHAR(512) NULL,
  stylesheet_url VARCHAR(512) NULL,
  filename VARCHAR(255) NULL,
  format VARCHAR(32) NULL,
  mime_type VARCHAR(120) NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  scope VARCHAR(32) NOT NULL DEFAULT 'personal',
  owner_id VARCHAR(120) NOT NULL DEFAULT 'system',
  owner_name VARCHAR(255) NOT NULL DEFAULT 'System',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_design_fonts_family (family),
  INDEX idx_design_fonts_scope (scope),
  INDEX idx_design_fonts_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

