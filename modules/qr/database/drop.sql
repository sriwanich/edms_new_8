-- Drop module-owned MySQL tables (qr)
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `qr_scan_logs`;
DROP TABLE IF EXISTS `qr_codes`;
DROP TABLE IF EXISTS `qr_settings`;
SET FOREIGN_KEY_CHECKS = 1;
