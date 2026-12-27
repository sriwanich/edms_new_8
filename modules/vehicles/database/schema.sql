-- ============================================================================
-- EDMS Module Schema SQL (vehicles)
-- Fleet Registry, Drivers, Bookings/Approvals, Fuel Logs, Maintenance & Settings
-- ============================================================================

CREATE TABLE IF NOT EXISTS `vehicle_units` (
  `id` VARCHAR(64) PRIMARY KEY,
  `vehicleNumber` VARCHAR(64) NULL,
  `plateNumber` VARCHAR(40) NOT NULL,
  `province` VARCHAR(80) NOT NULL DEFAULT 'ระยอง',
  `brand` VARCHAR(80) NOT NULL,
  `model` VARCHAR(120) NOT NULL DEFAULT '',
  `vehicleType` VARCHAR(40) NOT NULL DEFAULT 'pickup',
  `color` VARCHAR(40) NOT NULL DEFAULT '',
  `yearBE` INT NULL,
  `seats` INT NOT NULL DEFAULT 4,
  `fuelType` VARCHAR(40) NOT NULL DEFAULT 'diesel',
  `chassisNo` VARCHAR(80) NULL,
  `engineNo` VARCHAR(80) NULL,
  `odometerKm` INT NOT NULL DEFAULT 0,
  `nextServiceKm` INT NOT NULL DEFAULT 0,
  `prbExpiresAt` VARCHAR(20) NULL,
  `taxExpiresAt` VARCHAR(20) NULL,
  `insuranceExpiresAt` VARCHAR(20) NULL,
  `insuranceCompany` VARCHAR(120) NULL,
  `assignedDriverId` VARCHAR(64) NULL,
  `department` VARCHAR(160) NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'available',
  `notes` TEXT NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  `updatedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_vu_plate` (`plateNumber`),
  INDEX `idx_vu_status` (`status`),
  INDEX `idx_vu_type` (`vehicleType`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vehicle_drivers` (
  `id` VARCHAR(64) PRIMARY KEY,
  `fullName` VARCHAR(160) NOT NULL,
  `nickname` VARCHAR(80) NULL,
  `position` VARCHAR(140) NULL,
  `department` VARCHAR(160) NULL,
  `phone` VARCHAR(40) NULL,
  `licenseNo` VARCHAR(64) NULL,
  `licenseType` VARCHAR(40) NOT NULL DEFAULT 'private',
  `licenseExpiresAt` VARCHAR(20) NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'available',
  `notes` TEXT NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  `updatedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_vd_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vehicle_bookings` (
  `id` VARCHAR(64) PRIMARY KEY,
  `requestNo` VARCHAR(48) NOT NULL UNIQUE,
  `requesterUsername` VARCHAR(120) NOT NULL,
  `requesterName` VARCHAR(160) NOT NULL,
  `department` VARCHAR(160) NULL,
  `purpose` TEXT NOT NULL,
  `destination` VARCHAR(255) NOT NULL,
  `passengers` INT NOT NULL DEFAULT 1,
  `passengerNames` TEXT NULL,
  `startAt` VARCHAR(40) NOT NULL,
  `endAt` VARCHAR(40) NOT NULL,
  `vehicleId` VARCHAR(64) NULL,
  `driverId` VARCHAR(64) NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'pending',
  `startOdometerKm` INT NULL,
  `endOdometerKm` INT NULL,
  `distanceKm` INT NULL,
  `approverUsername` VARCHAR(120) NULL,
  `approverName` VARCHAR(160) NULL,
  `approvedAt` VARCHAR(40) NULL,
  `approvalNote` TEXT NULL,
  `dispatchedAt` VARCHAR(40) NULL,
  `returnedAt` VARCHAR(40) NULL,
  `tripNote` TEXT NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  `updatedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_vb_status` (`status`),
  INDEX `idx_vb_vehicle` (`vehicleId`),
  INDEX `idx_vb_driver` (`driverId`),
  INDEX `idx_vb_start` (`startAt`),
  INDEX `idx_vb_requester` (`requesterUsername`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vehicle_fuel_logs` (
  `id` VARCHAR(64) PRIMARY KEY,
  `vehicleId` VARCHAR(64) NOT NULL,
  `logDate` VARCHAR(20) NOT NULL,
  `fuelType` VARCHAR(40) NOT NULL DEFAULT 'diesel',
  `liters` DECIMAL(10, 2) NOT NULL DEFAULT 0,
  `pricePerLiter` DECIMAL(10, 2) NOT NULL DEFAULT 0,
  `totalCost` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `odometerKm` INT NOT NULL DEFAULT 0,
  `station` VARCHAR(160) NULL,
  `receiptNo` VARCHAR(80) NULL,
  `driverName` VARCHAR(160) NULL,
  `notes` TEXT NULL,
  `createdBy` VARCHAR(120) NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  INDEX `idx_vfl_vehicle` (`vehicleId`),
  INDEX `idx_vfl_date` (`logDate`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vehicle_maintenance_logs` (
  `id` VARCHAR(64) PRIMARY KEY,
  `vehicleId` VARCHAR(64) NOT NULL,
  `serviceDate` VARCHAR(20) NOT NULL,
  `serviceType` VARCHAR(40) NOT NULL DEFAULT 'routine',
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `vendor` VARCHAR(180) NULL,
  `odometerKm` INT NOT NULL DEFAULT 0,
  `cost` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `nextServiceDate` VARCHAR(20) NULL,
  `nextServiceKm` INT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'completed',
  `createdBy` VARCHAR(120) NULL,
  `createdAt` VARCHAR(40) NOT NULL,
  `updatedAt` VARCHAR(40) NOT NULL,
  INDEX `idx_vml_vehicle` (`vehicleId`),
  INDEX `idx_vml_status` (`status`),
  INDEX `idx_vml_date` (`serviceDate`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vehicle_settings` (
  `k` VARCHAR(64) PRIMARY KEY,
  `v` TEXT NULL,
  `updatedAt` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vehicle_inspections` (
  `id` VARCHAR(64) PRIMARY KEY,
  `inspectionNo` VARCHAR(48) NOT NULL UNIQUE,
  `vehicleId` VARCHAR(64) NOT NULL,
  `driverId` VARCHAR(64) NULL,
  `inspectionDate` VARCHAR(20) NOT NULL,
  `inspectionType` VARCHAR(40) NOT NULL DEFAULT 'monthly',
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

