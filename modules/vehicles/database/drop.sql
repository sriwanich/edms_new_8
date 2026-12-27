-- ============================================================================
-- EDMS Module Drop SQL (vehicles)
-- Executed only when uninstalling/detaching the vehicles module
-- ============================================================================
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `vehicle_inspections`;
DROP TABLE IF EXISTS `vehicle_maintenance_logs`;
DROP TABLE IF EXISTS `vehicle_fuel_logs`;
DROP TABLE IF EXISTS `vehicle_bookings`;
DROP TABLE IF EXISTS `vehicle_drivers`;
DROP TABLE IF EXISTS `vehicle_units`;
DROP TABLE IF EXISTS `vehicle_settings`;
SET FOREIGN_KEY_CHECKS = 1;
