import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MODULE_DB_DIR = path.resolve(__dirname, 'database');
const DEFAULT_STORE_FILE = path.resolve(MODULE_DB_DIR, 'data.json');
const DEFAULT_SCHEMA_FILE = path.resolve(MODULE_DB_DIR, 'schema.sql');

export const VEHICLE_MYSQL_TABLES = [
  'vehicle_units',
  'vehicle_drivers',
  'vehicle_bookings',
  'vehicle_fuel_logs',
  'vehicle_maintenance_logs',
  'vehicle_settings',
];

export const VEHICLE_TYPES = {
  sedan: 'รถยนต์นั่งส่วนกลาง',
  pickup: 'รถกระบะ',
  van: 'รถตู้โดยสาร',
  suv: 'รถอเนกประสงค์ (SUV)',
  truck: 'รถบรรทุก/อุปกรณ์',
  rescue: 'รถกู้ภัย/ปฏิบัติการพิเศษ',
  motorcycle: 'รถจักรยานยนต์',
  other: 'อื่น ๆ',
};

export const FUEL_TYPES = {
  diesel: 'ดีเซล',
  gasohol_95: 'แก๊สโซฮอล์ 95',
  gasohol_91: 'แก๊สโซฮอล์ 91',
  e20: 'แก๊สโซฮอล์ E20',
  benzine_95: 'เบนซิน 95',
  ev: 'ไฟฟ้า (EV)',
  hybrid: 'ไฮบริด',
  ngv: 'NGV',
};

export const VEHICLE_STATUSES = {
  available: 'พร้อมใช้งาน',
  in_use: 'กำลังปฏิบัติภารกิจ',
  maintenance: 'ซ่อมบำรุง',
  retired: 'จำหน่าย/งดใช้',
};

export const DRIVER_STATUSES = {
  available: 'พร้อมปฏิบัติงาน',
  on_trip: 'กำลังออกภารกิจ',
  leave: 'ลา/พักเวร',
  inactive: 'งดปฏิบัติหน้าที่',
};

export const LICENSE_TYPES = {
  private: 'รถยนต์ส่วนบุคคล',
  public: 'รถยนต์สาธารณะ',
  type2: 'บ.2 (บรรทุก/โดยสาร)',
  type3: 'บ.3 (พ่วง/ขนาดใหญ่)',
  motorcycle: 'รถจักรยานยนต์',
};

export const BOOKING_STATUSES = {
  pending: 'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  in_trip: 'กำลังเดินทาง',
  completed: 'คืนรถแล้ว',
  rejected: 'ไม่อนุมัติ',
  cancelled: 'ยกเลิก',
};

export const SERVICE_TYPES = {
  routine: 'เช็กระยะ/เปลี่ยนถ่ายน้ำมันเครื่อง',
  repair: 'ซ่อมแซมทั่วไป',
  tire: 'ยาง/ช่วงล่าง/เบรก',
  battery: 'แบตเตอรี่/ระบบไฟฟ้า',
  aircon: 'ระบบปรับอากาศ',
  body: 'ตัวถัง/สี',
  inspection: 'ตรวจสภาพ (ตรอ.)/พ.ร.บ./ภาษี',
  other: 'อื่น ๆ',
};

export const MAINTENANCE_STATUSES = {
  scheduled: 'นัดหมายแล้ว',
  in_progress: 'กำลังดำเนินการ',
  completed: 'เสร็จสิ้น',
  cancelled: 'ยกเลิก',
};

export const DEFAULT_VEHICLE_SETTINGS = {
  agencyName: 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
  requestPrefix: 'VH',
  alertDaysBefore: 30,
  serviceAlertKm: 1000,
  defaultDepartment: 'ฝ่ายบริหารทั่วไป',
  approverTitle: 'หัวหน้าสำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
  printFooterNote: 'หมายเหตุ: กรุณาตรวจสอบสภาพรถ ระดับน้ำมันเชื้อเพลิง และบันทึกเลขไมล์ก่อนออกเดินทางและหลังกลับถึงหน่วยงานทุกครั้ง',
};

const ALLOWED_VEHICLE_TYPES = new Set(Object.keys(VEHICLE_TYPES));
const ALLOWED_FUEL_TYPES = new Set(Object.keys(FUEL_TYPES));
const ALLOWED_VEHICLE_STATUSES = new Set(Object.keys(VEHICLE_STATUSES));
const ALLOWED_DRIVER_STATUSES = new Set(Object.keys(DRIVER_STATUSES));
const ALLOWED_LICENSE_TYPES = new Set(Object.keys(LICENSE_TYPES));
const ALLOWED_BOOKING_STATUSES = new Set(Object.keys(BOOKING_STATUSES));
const ALLOWED_SERVICE_TYPES = new Set(Object.keys(SERVICE_TYPES));
const ALLOWED_MAINTENANCE_STATUSES = new Set(Object.keys(MAINTENANCE_STATUSES));

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cleanStr(val, maxLen = 255) {
  return String(val ?? '')
    .replace(/\x00/g, '')
    .trim()
    .slice(0, maxLen);
}

function cleanNullableStr(val, maxLen = 255) {
  const s = cleanStr(val, maxLen);
  return s ? s : null;
}

function cleanInt(val, min = 0, max = 9999999, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanNullableInt(val, min = 0, max = 9999999) {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanDecimal(val, min = 0, max = 99999999, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return Math.round(clamped * 100) / 100;
}

export function sanitizeDateYmd(val) {
  const s = cleanStr(val, 20);
  if (!s) return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1990 || y > 2600 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function sanitizeDateTimeLocal(val) {
  const s = cleanStr(val, 40);
  if (!s) return '';
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '';
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const hh = Number(m[4]);
  const mm = Number(m[5]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return '';
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
}

export function sanitizeVehicleSettings(raw = {}) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const prefixRaw = cleanStr(obj.requestPrefix || DEFAULT_VEHICLE_SETTINGS.requestPrefix, 12)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  return {
    agencyName: cleanStr(obj.agencyName || DEFAULT_VEHICLE_SETTINGS.agencyName, 180) || DEFAULT_VEHICLE_SETTINGS.agencyName,
    requestPrefix: prefixRaw || 'VH',
    alertDaysBefore: cleanInt(obj.alertDaysBefore, 7, 180, DEFAULT_VEHICLE_SETTINGS.alertDaysBefore),
    serviceAlertKm: cleanInt(obj.serviceAlertKm, 100, 10000, DEFAULT_VEHICLE_SETTINGS.serviceAlertKm),
    defaultDepartment: cleanStr(obj.defaultDepartment || DEFAULT_VEHICLE_SETTINGS.defaultDepartment, 120) || DEFAULT_VEHICLE_SETTINGS.defaultDepartment,
    approverTitle: cleanStr(obj.approverTitle || DEFAULT_VEHICLE_SETTINGS.approverTitle, 180) || DEFAULT_VEHICLE_SETTINGS.approverTitle,
    printFooterNote: cleanStr(obj.printFooterNote ?? DEFAULT_VEHICLE_SETTINGS.printFooterNote, 600),
    updatedAt: cleanStr(obj.updatedAt || nowIso(), 40),
  };
}

export function sanitizeVehicleUnit(input = {}, existing = null) {
  const now = nowIso();
  const vType = cleanStr(input.vehicleType || existing?.vehicleType || 'pickup', 40);
  const fType = cleanStr(input.fuelType || existing?.fuelType || 'diesel', 40);
  const st = cleanStr(input.status || existing?.status || 'available', 24);
  return {
    id: existing?.id || makeId('veh'),
    plateNumber: cleanStr(input.plateNumber ?? existing?.plateNumber ?? '', 40),
    province: cleanStr(input.province ?? existing?.province ?? 'ระยอง', 80) || 'ระยอง',
    brand: cleanStr(input.brand ?? existing?.brand ?? '', 80),
    model: cleanStr(input.model ?? existing?.model ?? '', 120),
    vehicleType: ALLOWED_VEHICLE_TYPES.has(vType) ? vType : 'other',
    color: cleanStr(input.color ?? existing?.color ?? '', 40),
    yearBE: cleanNullableInt(input.yearBE !== undefined ? input.yearBE : existing?.yearBE, 2500, 2650),
    seats: cleanInt(input.seats !== undefined ? input.seats : (existing?.seats ?? 4), 1, 60, 4),
    fuelType: ALLOWED_FUEL_TYPES.has(fType) ? fType : 'diesel',
    chassisNo: cleanNullableStr(input.chassisNo !== undefined ? input.chassisNo : existing?.chassisNo, 80),
    engineNo: cleanNullableStr(input.engineNo !== undefined ? input.engineNo : existing?.engineNo, 80),
    odometerKm: cleanInt(input.odometerKm !== undefined ? input.odometerKm : (existing?.odometerKm ?? 0), 0, 5000000, 0),
    nextServiceKm: cleanInt(input.nextServiceKm !== undefined ? input.nextServiceKm : (existing?.nextServiceKm ?? 0), 0, 5000000, 0),
    prbExpiresAt: sanitizeDateYmd(input.prbExpiresAt !== undefined ? input.prbExpiresAt : existing?.prbExpiresAt),
    taxExpiresAt: sanitizeDateYmd(input.taxExpiresAt !== undefined ? input.taxExpiresAt : existing?.taxExpiresAt),
    insuranceExpiresAt: sanitizeDateYmd(input.insuranceExpiresAt !== undefined ? input.insuranceExpiresAt : existing?.insuranceExpiresAt),
    insuranceCompany: cleanNullableStr(input.insuranceCompany !== undefined ? input.insuranceCompany : existing?.insuranceCompany, 120),
    assignedDriverId: cleanNullableStr(input.assignedDriverId !== undefined ? input.assignedDriverId : existing?.assignedDriverId, 64),
    department: cleanNullableStr(input.department !== undefined ? input.department : existing?.department, 160),
    status: ALLOWED_VEHICLE_STATUSES.has(st) ? st : 'available',
    notes: cleanNullableStr(input.notes !== undefined ? input.notes : existing?.notes, 1000),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function sanitizeDriver(input = {}, existing = null) {
  const now = nowIso();
  const lType = cleanStr(input.licenseType || existing?.licenseType || 'private', 40);
  const st = cleanStr(input.status || existing?.status || 'available', 24);
  return {
    id: existing?.id || makeId('drv'),
    fullName: cleanStr(input.fullName ?? existing?.fullName ?? '', 160),
    nickname: cleanNullableStr(input.nickname !== undefined ? input.nickname : existing?.nickname, 80),
    position: cleanNullableStr(input.position !== undefined ? input.position : existing?.position, 140),
    department: cleanNullableStr(input.department !== undefined ? input.department : existing?.department, 160),
    phone: cleanNullableStr(input.phone !== undefined ? input.phone : existing?.phone, 40),
    licenseNo: cleanNullableStr(input.licenseNo !== undefined ? input.licenseNo : existing?.licenseNo, 64),
    licenseType: ALLOWED_LICENSE_TYPES.has(lType) ? lType : 'private',
    licenseExpiresAt: sanitizeDateYmd(input.licenseExpiresAt !== undefined ? input.licenseExpiresAt : existing?.licenseExpiresAt),
    status: ALLOWED_DRIVER_STATUSES.has(st) ? st : 'available',
    notes: cleanNullableStr(input.notes !== undefined ? input.notes : existing?.notes, 1000),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function sanitizeFuelLog(input = {}, existing = null, createdBy = '') {
  const now = nowIso();
  const fType = cleanStr(input.fuelType || existing?.fuelType || 'diesel', 40);
  const liters = cleanDecimal(input.liters !== undefined ? input.liters : existing?.liters, 0, 5000, 0);
  const pricePerLiter = cleanDecimal(input.pricePerLiter !== undefined ? input.pricePerLiter : existing?.pricePerLiter, 0, 500, 0);
  const rawTotal = input.totalCost !== undefined ? Number(input.totalCost) : NaN;
  const computedTotal = Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : liters * pricePerLiter;
  return {
    id: existing?.id || makeId('ful'),
    vehicleId: cleanStr(input.vehicleId ?? existing?.vehicleId ?? '', 64),
    logDate: sanitizeDateYmd(input.logDate ?? existing?.logDate) || now.slice(0, 10),
    fuelType: ALLOWED_FUEL_TYPES.has(fType) ? fType : 'diesel',
    liters,
    pricePerLiter,
    totalCost: cleanDecimal(computedTotal, 0, 1000000, 0),
    odometerKm: cleanInt(input.odometerKm !== undefined ? input.odometerKm : (existing?.odometerKm ?? 0), 0, 5000000, 0),
    station: cleanNullableStr(input.station !== undefined ? input.station : existing?.station, 160),
    receiptNo: cleanNullableStr(input.receiptNo !== undefined ? input.receiptNo : existing?.receiptNo, 80),
    driverName: cleanNullableStr(input.driverName !== undefined ? input.driverName : existing?.driverName, 160),
    notes: cleanNullableStr(input.notes !== undefined ? input.notes : existing?.notes, 1000),
    createdBy: existing?.createdBy || cleanStr(createdBy, 120) || null,
    createdAt: existing?.createdAt || now,
  };
}

export function sanitizeMaintenanceLog(input = {}, existing = null, createdBy = '') {
  const now = nowIso();
  const sType = cleanStr(input.serviceType || existing?.serviceType || 'routine', 40);
  const st = cleanStr(input.status || existing?.status || 'completed', 24);
  return {
    id: existing?.id || makeId('mnt'),
    vehicleId: cleanStr(input.vehicleId ?? existing?.vehicleId ?? '', 64),
    serviceDate: sanitizeDateYmd(input.serviceDate ?? existing?.serviceDate) || now.slice(0, 10),
    serviceType: ALLOWED_SERVICE_TYPES.has(sType) ? sType : 'other',
    title: cleanStr(input.title ?? existing?.title ?? '', 255),
    description: cleanNullableStr(input.description !== undefined ? input.description : existing?.description, 1500),
    vendor: cleanNullableStr(input.vendor !== undefined ? input.vendor : existing?.vendor, 180),
    odometerKm: cleanInt(input.odometerKm !== undefined ? input.odometerKm : (existing?.odometerKm ?? 0), 0, 5000000, 0),
    cost: cleanDecimal(input.cost !== undefined ? input.cost : existing?.cost, 0, 10000000, 0),
    nextServiceDate: sanitizeDateYmd(input.nextServiceDate !== undefined ? input.nextServiceDate : existing?.nextServiceDate),
    nextServiceKm: cleanNullableInt(input.nextServiceKm !== undefined ? input.nextServiceKm : existing?.nextServiceKm, 0, 5000000),
    status: ALLOWED_MAINTENANCE_STATUSES.has(st) ? st : 'completed',
    createdBy: existing?.createdBy || cleanStr(createdBy, 120) || null,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function rangesOverlap(startA, endA, startB, endB) {
  const a0 = new Date(startA).getTime();
  const a1 = new Date(endA).getTime();
  const b0 = new Date(startB).getTime();
  const b1 = new Date(endB).getTime();
  if (![a0, a1, b0, b1].every(Number.isFinite)) return false;
  return a0 < b1 && b0 < a1;
}

export function findBookingConflicts(bookings, { vehicleId, driverId, startAt, endAt, excludeId = '' }) {
  const activeStatuses = new Set(['approved', 'in_trip']);
  const conflicts = [];
  for (const b of bookings || []) {
    if (!b || b.id === excludeId) continue;
    if (!activeStatuses.has(String(b.status || ''))) continue;
    if (!rangesOverlap(startAt, endAt, b.startAt, b.endAt)) continue;
    const vehMatch = vehicleId && b.vehicleId && b.vehicleId === vehicleId;
    const drvMatch = driverId && b.driverId && b.driverId === driverId;
    if (vehMatch || drvMatch) {
      conflicts.push({
        bookingId: b.id,
        requestNo: b.requestNo,
        destination: b.destination,
        startAt: b.startAt,
        endAt: b.endAt,
        reason: vehMatch && drvMatch ? 'vehicle_and_driver' : (vehMatch ? 'vehicle' : 'driver'),
      });
    }
  }
  return conflicts;
}

export function generateRequestNo(bookings, prefix = 'VH', yearCE = new Date().getFullYear()) {
  const yearBE = yearCE + 543;
  const cleanPrefix = String(prefix || 'VH').toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'VH';
  const head = `${cleanPrefix}-${yearBE}-`;
  let maxSeq = 0;
  for (const b of bookings || []) {
    const rn = String(b?.requestNo || '');
    if (rn.startsWith(head)) {
      const seq = Number(rn.slice(head.length));
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${head}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function computeFuelEfficiency(units, fuelLogs) {
  const byVehicle = {};
  for (const u of units || []) {
    byVehicle[u.id] = {
      vehicleId: u.id,
      plateNumber: u.plateNumber,
      province: u.province,
      totalLiters: 0,
      totalCost: 0,
      fillCount: 0,
      minOdo: null,
      maxOdo: null,
      distanceKm: 0,
      avgKmPerLiter: null,
      avgCostPerKm: null,
    };
  }
  const sorted = [...(fuelLogs || [])].sort((a, b) => {
    const d = String(a.logDate || '').localeCompare(String(b.logDate || ''));
    if (d !== 0) return d;
    return Number(a.odometerKm || 0) - Number(b.odometerKm || 0);
  });
  for (const f of sorted) {
    if (!f || !byVehicle[f.vehicleId]) continue;
    const entry = byVehicle[f.vehicleId];
    entry.totalLiters += Number(f.liters || 0);
    entry.totalCost += Number(f.totalCost || 0);
    entry.fillCount += 1;
    const odo = Number(f.odometerKm || 0);
    if (odo > 0) {
      if (entry.minOdo === null || odo < entry.minOdo) entry.minOdo = odo;
      if (entry.maxOdo === null || odo > entry.maxOdo) entry.maxOdo = odo;
    }
  }
  let fleetLiters = 0;
  let fleetCost = 0;
  let fleetDistance = 0;
  let fleetEffLiters = 0;
  const rows = Object.values(byVehicle).map((entry) => {
    entry.totalLiters = Math.round(entry.totalLiters * 100) / 100;
    entry.totalCost = Math.round(entry.totalCost * 100) / 100;
    fleetLiters += entry.totalLiters;
    fleetCost += entry.totalCost;
    if (entry.minOdo !== null && entry.maxOdo !== null && entry.maxOdo > entry.minOdo) {
      entry.distanceKm = entry.maxOdo - entry.minOdo;
      fleetDistance += entry.distanceKm;
      // Calculate km/L using liters filled after the initial baseline reading
      const vLogs = sorted.filter((x) => x.vehicleId === entry.vehicleId && Number(x.odometerKm || 0) > 0);
      const litersAfterFirst = vLogs.length > 1
        ? vLogs.slice(1).reduce((s, x) => s + Number(x.liters || 0), 0)
        : 0;
      const denom = litersAfterFirst > 0 ? litersAfterFirst : entry.totalLiters;
      if (denom > 0) {
        entry.avgKmPerLiter = Math.round((entry.distanceKm / denom) * 100) / 100;
        fleetEffLiters += denom;
      }
      entry.avgCostPerKm = Math.round((entry.totalCost / entry.distanceKm) * 100) / 100;
    }
    return entry;
  });
  return {
    byVehicle: rows,
    totals: {
      totalLiters: Math.round(fleetLiters * 100) / 100,
      totalCost: Math.round(fleetCost * 100) / 100,
      totalDistanceKm: fleetDistance,
      avgKmPerLiter: fleetDistance > 0 && fleetEffLiters > 0 ? Math.round((fleetDistance / fleetEffLiters) * 100) / 100 : null,
    },
  };
}

function diffDaysFromToday(dateYmd) {
  if (!dateYmd) return null;
  const target = new Date(`${dateYmd}T00:00:00`);
  if (!Number.isFinite(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function buildVehicleAlerts({ units, drivers, settings }) {
  const s = sanitizeVehicleSettings(settings);
  const daysLimit = s.alertDaysBefore;
  const kmLimit = s.serviceAlertKm;
  const alerts = [];

  for (const u of units || []) {
    if (!u || u.status === 'retired') continue;
    const label = `${u.plateNumber} (${u.province})`;
    const checks = [
      { field: 'prbExpiresAt', kind: 'prb', title: 'พ.ร.บ. ใกล้หมดอายุ' },
      { field: 'taxExpiresAt', kind: 'tax', title: 'ภาษีรถยนต์ใกล้หมดอายุ' },
      { field: 'insuranceExpiresAt', kind: 'insurance', title: 'ประกันภัยใกล้หมดอายุ' },
    ];
    for (const c of checks) {
      const days = diffDaysFromToday(u[c.field]);
      if (days !== null && days <= daysLimit) {
        alerts.push({
          id: `${u.id}_${c.kind}`,
          severity: days < 0 ? 'critical' : (days <= 14 ? 'warning' : 'info'),
          category: 'vehicle',
          kind: c.kind,
          targetId: u.id,
          targetLabel: label,
          title: days < 0 ? `${c.title.replace('ใกล้', '')}แล้ว (${Math.abs(days)} วัน)` : `${c.title} (เหลือ ${days} วัน)`,
          dueValue: u[c.field],
          daysRemaining: days,
        });
      }
    }
    const nextKm = Number(u.nextServiceKm || 0);
    const curKm = Number(u.odometerKm || 0);
    if (nextKm > 0) {
      const remain = nextKm - curKm;
      if (remain <= kmLimit) {
        alerts.push({
          id: `${u.id}_service`,
          severity: remain <= 0 ? 'critical' : (remain <= 300 ? 'warning' : 'info'),
          category: 'vehicle',
          kind: 'service',
          targetId: u.id,
          targetLabel: label,
          title: remain <= 0
            ? `ถึงกำหนดเช็กระยะแล้ว (เกิน ${Math.abs(remain).toLocaleString('th-TH')} กม.)`
            : `ใกล้ถึงกำหนดเช็กระยะ (เหลือ ${remain.toLocaleString('th-TH')} กม.)`,
          dueValue: `${nextKm.toLocaleString('th-TH')} กม.`,
          daysRemaining: remain <= 0 ? -1 : 99,
        });
      }
    }
  }

  for (const d of drivers || []) {
    if (!d || d.status === 'inactive') continue;
    const days = diffDaysFromToday(d.licenseExpiresAt);
    if (days !== null && days <= daysLimit) {
      alerts.push({
        id: `${d.id}_license`,
        severity: days < 0 ? 'critical' : (days <= 14 ? 'warning' : 'info'),
        category: 'driver',
        kind: 'license',
        targetId: d.id,
        targetLabel: d.fullName,
        title: days < 0
          ? `ใบขับขี่หมดอายุแล้ว (${Math.abs(days)} วัน)`
          : `ใบขับขี่ใกล้หมดอายุ (เหลือ ${days} วัน)`,
        dueValue: d.licenseExpiresAt,
        daysRemaining: days,
      });
    }
  }

  const rank = { critical: 0, warning: 1, info: 2 };
  alerts.sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9) || a.daysRemaining - b.daysRemaining);
  return alerts;
}

export function buildMonthlyExpenseSeries(fuelLogs, maintenanceLogs, monthsCount = 6) {
  const now = new Date();
  const buckets = [];
  const map = new Map();
  for (let i = monthsCount - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const thMonth = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][dt.getMonth()];
    const row = { key, label: `${thMonth} ${String(dt.getFullYear() + 543).slice(-2)}`, fuel: 0, maintenance: 0, total: 0 };
    buckets.push(row);
    map.set(key, row);
  }
  for (const f of fuelLogs || []) {
    const key = String(f?.logDate || '').slice(0, 7);
    const b = map.get(key);
    if (b) {
      b.fuel += Number(f.totalCost || 0);
      b.total += Number(f.totalCost || 0);
    }
  }
  for (const m of maintenanceLogs || []) {
    if (m?.status === 'cancelled') continue;
    const key = String(m?.serviceDate || '').slice(0, 7);
    const b = map.get(key);
    if (b) {
      b.maintenance += Number(m.cost || 0);
      b.total += Number(m.cost || 0);
    }
  }
  return buckets.map((b) => ({
    ...b,
    fuel: Math.round(b.fuel * 100) / 100,
    maintenance: Math.round(b.maintenance * 100) / 100,
    total: Math.round(b.total * 100) / 100,
  }));
}

export function createDefaultSeedData() {
  const ts = '2026-12-27T08:00:00.000Z';
  const drivers = [
    {
      id: 'drv_demo_01',
      fullName: 'นายสมชาย รักบริการ',
      nickname: 'ชาย',
      position: 'พนักงานขับรถยนต์',
      department: 'ฝ่ายบริหารทั่วไป',
      phone: '081-234-5671',
      licenseNo: 'บ.2 65010234',
      licenseType: 'type2',
      licenseExpiresAt: '2027-08-15',
      status: 'available',
      notes: '[ข้อมูลตัวอย่าง] ประจำรถตู้ส่วนกลาง',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'drv_demo_02',
      fullName: 'นายวิชัย ใจสู้',
      nickname: 'ชัย',
      position: 'พนักงานขับรถยนต์กู้ภัย',
      department: 'กลุ่มงานยุทธศาสตร์และการจัดการ',
      phone: '082-345-6782',
      licenseNo: 'บ.2 65020811',
      licenseType: 'type2',
      licenseExpiresAt: '2027-01-10',
      status: 'on_trip',
      notes: '[ข้อมูลตัวอย่าง] ชำนาญเส้นทางพื้นที่ภูเขาและชายฝั่ง',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'drv_demo_03',
      fullName: 'นายประวิทย์ แคล่วคล่อง',
      nickname: 'วิทย์',
      position: 'พนักงานขับรถยนต์',
      department: 'ฝ่ายบริหารทั่วไป',
      phone: '083-456-7893',
      licenseNo: 'รย. 64099812',
      licenseType: 'private',
      licenseExpiresAt: '2028-04-20',
      status: 'available',
      notes: '[ข้อมูลตัวอย่าง] ประจำรถยนต์นั่งส่วนกลาง',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'drv_demo_04',
      fullName: 'นายมานะ เด่นชัย',
      nickname: 'นะ',
      position: 'พนักงานขับเครื่องจักรกลเบา',
      department: 'ฝ่ายป้องกันและปฏิบัติการ',
      phone: '084-567-8904',
      licenseNo: 'บ.3 63044521',
      licenseType: 'type3',
      licenseExpiresAt: '2027-11-30',
      status: 'available',
      notes: '[ข้อมูลตัวอย่าง] ใบขับขี่ประเภท 3 สำหรับรถบรรทุกอุปกรณ์',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const units = [
    {
      id: 'veh_demo_01',
      plateNumber: 'กข 1234',
      province: 'ระยอง',
      brand: 'Toyota',
      model: 'Commuter 2.8 AT',
      vehicleType: 'van',
      color: 'ขาว',
      yearBE: 2566,
      seats: 12,
      fuelType: 'diesel',
      chassisNo: 'DEMO-MHA12340001',
      engineNo: 'DEMO-1GD-001122',
      odometerKm: 48620,
      nextServiceKm: 50000,
      prbExpiresAt: '2027-01-12',
      taxExpiresAt: '2027-03-31',
      insuranceExpiresAt: '2027-04-15',
      insuranceCompany: 'วิริยะประกันภัย (ตัวอย่าง)',
      assignedDriverId: 'drv_demo_01',
      department: 'ฝ่ายบริหารทั่วไป',
      status: 'available',
      notes: '[ข้อมูลตัวอย่าง] รถตู้โดยสารส่วนกลางสำหรับประชุมและศึกษาดูงาน',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'veh_demo_02',
      plateNumber: 'กค 5678',
      province: 'ระยอง',
      brand: 'Isuzu',
      model: 'D-Max 4x4 Hi-Lander',
      vehicleType: 'rescue',
      color: 'เทา',
      yearBE: 2565,
      seats: 5,
      fuelType: 'diesel',
      chassisNo: 'DEMO-MP156780002',
      engineNo: 'DEMO-RZ4E-334455',
      odometerKm: 79450,
      nextServiceKm: 80000,
      prbExpiresAt: '2027-05-20',
      taxExpiresAt: '2027-05-20',
      insuranceExpiresAt: '2027-06-30',
      insuranceCompany: 'ทิพยประกันภัย (ตัวอย่าง)',
      assignedDriverId: 'drv_demo_02',
      department: 'ฝ่ายป้องกันและปฏิบัติการ',
      status: 'in_use',
      notes: '[ข้อมูลตัวอย่าง] รถปฏิบัติการตรวจพื้นที่เสี่ยงภัย',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'veh_demo_03',
      plateNumber: 'กง 9012',
      province: 'ระยอง',
      brand: 'Toyota',
      model: 'Camry 2.5 Hybrid',
      vehicleType: 'sedan',
      color: 'ดำ',
      yearBE: 2567,
      seats: 5,
      fuelType: 'hybrid',
      chassisNo: 'DEMO-MR090120003',
      engineNo: 'DEMO-A25A-667788',
      odometerKm: 21340,
      nextServiceKm: 30000,
      prbExpiresAt: '2027-09-01',
      taxExpiresAt: '2027-09-01',
      insuranceExpiresAt: '2027-09-15',
      insuranceCompany: 'กรุงเทพประกันภัย (ตัวอย่าง)',
      assignedDriverId: 'drv_demo_03',
      department: 'ฝ่ายบริหารทั่วไป',
      status: 'available',
      notes: '[ข้อมูลตัวอย่าง] รถยนต์นั่งประจำสำนักงาน',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'veh_demo_04',
      plateNumber: '80-4321',
      province: 'ระยอง',
      brand: 'Hino',
      model: '300 Series (6 ล้อ)',
      vehicleType: 'truck',
      color: 'ส้ม-ขาว',
      yearBE: 2563,
      seats: 3,
      fuelType: 'diesel',
      chassisNo: 'DEMO-MNK43210004',
      engineNo: 'DEMO-N04C-990011',
      odometerKm: 64180,
      nextServiceKm: 65000,
      prbExpiresAt: '2027-02-28',
      taxExpiresAt: '2027-01-08',
      insuranceExpiresAt: '2027-02-28',
      insuranceCompany: 'ทิพยประกันภัย (ตัวอย่าง)',
      assignedDriverId: 'drv_demo_04',
      department: 'ฝ่ายป้องกันและปฏิบัติการ',
      status: 'maintenance',
      notes: '[ข้อมูลตัวอย่าง] รถบรรทุกเครื่องสูบน้ำและอุปกรณ์บรรเทาสาธารณภัย',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'veh_demo_05',
      plateNumber: '1กฌ 7788',
      province: 'ระยอง',
      brand: 'Honda',
      model: 'Click 160',
      vehicleType: 'motorcycle',
      color: 'แดง-ดำ',
      yearBE: 2568,
      seats: 2,
      fuelType: 'gasohol_95',
      chassisNo: 'DEMO-MLH77880005',
      engineNo: 'DEMO-KF48-221133',
      odometerKm: 6250,
      nextServiceKm: 8000,
      prbExpiresAt: '2027-10-10',
      taxExpiresAt: '2027-10-10',
      insuranceExpiresAt: '2027-10-10',
      insuranceCompany: 'เมืองไทยประกันภัย (ตัวอย่าง)',
      assignedDriverId: null,
      department: 'ฝ่ายบริหารทั่วไป',
      status: 'available',
      notes: '[ข้อมูลตัวอย่าง] รถส่งเอกสารภายในเขตเทศบาล',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const bookings = [
    {
      id: 'bkg_demo_01',
      requestNo: 'VH-2569-001',
      requesterUsername: 'demo_staff1',
      requesterName: 'นางสาวณัฐธิดา สุขใจ',
      department: 'ฝ่ายบริหารทั่วไป',
      purpose: 'เข้าร่วมประชุมชี้แจงแนวทางงบประมาณประจำปี พ.ศ. 2570',
      destination: 'ศาลากลางจังหวัดระยอง',
      passengers: 6,
      passengerNames: 'ทีมงานฝ่ายบริหารทั่วไป 6 ท่าน',
      startAt: '2026-12-20T08:30',
      endAt: '2026-12-20T16:30',
      vehicleId: 'veh_demo_01',
      driverId: 'drv_demo_01',
      status: 'completed',
      startOdometerKm: 48540,
      endOdometerKm: 48620,
      distanceKm: 80,
      approverUsername: 'admin',
      approverName: 'ผู้ดูแลระบบ',
      approvedAt: '2026-12-19T14:00:00.000Z',
      approvalNote: 'อนุมัติตามเสนอ',
      dispatchedAt: '2026-12-20T08:20:00.000Z',
      returnedAt: '2026-12-20T16:40:00.000Z',
      tripNote: '[ข้อมูลตัวอย่าง] ภารกิจเรียบร้อย รถสภาพปกติ',
      createdAt: '2026-12-19T10:15:00.000Z',
      updatedAt: '2026-12-20T16:40:00.000Z',
    },
    {
      id: 'bkg_demo_02',
      requestNo: 'VH-2569-002',
      requesterUsername: 'demo_staff2',
      requesterName: 'นายกิตติพงศ์ ใจดี',
      department: 'ฝ่ายป้องกันและปฏิบัติการ',
      purpose: 'ลงพื้นที่สำรวจจุดเสี่ยงภัยแล้งและตรวจสอบสถานีสูบน้ำ',
      destination: 'อ.ปลวกแดง และ อ.นิคมพัฒนา จ.ระยอง',
      passengers: 4,
      passengerNames: 'ชุดปฏิบัติการสำรวจ 4 ท่าน',
      startAt: '2026-12-27T08:00',
      endAt: '2026-12-27T17:00',
      vehicleId: 'veh_demo_02',
      driverId: 'drv_demo_02',
      status: 'in_trip',
      startOdometerKm: 79450,
      endOdometerKm: null,
      distanceKm: null,
      approverUsername: 'admin',
      approverName: 'ผู้ดูแลระบบ',
      approvedAt: '2026-12-26T15:30:00.000Z',
      approvalNote: 'อนุมัติ ระมัดระวังเส้นทางก่อสร้าง',
      dispatchedAt: '2026-12-27T07:55:00.000Z',
      returnedAt: null,
      tripNote: '[ข้อมูลตัวอย่าง] กำลังปฏิบัติงานภาคสนาม',
      createdAt: '2026-12-26T11:20:00.000Z',
      updatedAt: '2026-12-27T07:55:00.000Z',
    },
    {
      id: 'bkg_demo_03',
      requestNo: 'VH-2569-003',
      requesterUsername: 'demo_staff3',
      requesterName: 'นางสาวพิมพ์ชนก แสงทอง',
      department: 'กลุ่มงานยุทธศาสตร์และการจัดการ',
      purpose: 'ประสานงานเตรียมจัดโครงการฝึกซ้อมแผนอพยพหนีภัย',
      destination: 'เทศบาลเมืองมาบตาพุด จ.ระยอง',
      passengers: 8,
      passengerNames: 'คณะทำงานจัดฝึกซ้อม 8 ท่าน',
      startAt: '2026-12-29T09:00',
      endAt: '2026-12-29T16:00',
      vehicleId: 'veh_demo_01',
      driverId: 'drv_demo_01',
      status: 'approved',
      startOdometerKm: null,
      endOdometerKm: null,
      distanceKm: null,
      approverUsername: 'admin',
      approverName: 'ผู้ดูแลระบบ',
      approvedAt: '2026-12-26T16:45:00.000Z',
      approvalNote: 'อนุมัติ จัดรถตู้พร้อมคนขับ',
      dispatchedAt: null,
      returnedAt: null,
      tripNote: '[ข้อมูลตัวอย่าง]',
      createdAt: '2026-12-26T13:10:00.000Z',
      updatedAt: '2026-12-26T16:45:00.000Z',
    },
    {
      id: 'bkg_demo_04',
      requestNo: 'VH-2569-004',
      requesterUsername: 'demo_staff1',
      requesterName: 'นางสาวณัฐธิดา สุขใจ',
      department: 'ฝ่ายบริหารทั่วไป',
      purpose: 'เดินทางไปราชการส่งมอบเอกสารสรุปผลงานประจำปี',
      destination: 'กรมป้องกันและบรรเทาสาธารณภัย กรุงเทพฯ',
      passengers: 3,
      passengerNames: 'หัวหน้าฝ่ายฯ และเจ้าหน้าที่ 2 ท่าน',
      startAt: '2026-12-30T07:00',
      endAt: '2026-12-30T19:00',
      vehicleId: 'veh_demo_03',
      driverId: null,
      status: 'pending',
      startOdometerKm: null,
      endOdometerKm: null,
      distanceKm: null,
      approverUsername: null,
      approverName: null,
      approvedAt: null,
      approvalNote: null,
      dispatchedAt: null,
      returnedAt: null,
      tripNote: '[ข้อมูลตัวอย่าง] รอจัดสรรพนักงานขับรถ',
      createdAt: '2026-12-27T07:45:00.000Z',
      updatedAt: '2026-12-27T07:45:00.000Z',
    },
    {
      id: 'bkg_demo_05',
      requestNo: 'VH-2569-005',
      requesterUsername: 'demo_staff4',
      requesterName: 'นายธนากร ศรีสวัสดิ์',
      department: 'ฝ่ายสงเคราะห์ผู้ประสบภัย',
      purpose: 'นำถุงยังชีพและน้ำดื่มมอบแก่ผู้ประสบอัคคีภัย',
      destination: 'ต.บ้านฉาง อ.บ้านฉาง จ.ระยอง',
      passengers: 3,
      passengerNames: 'เจ้าหน้าที่ฝ่ายสงเคราะห์ฯ 3 ท่าน',
      startAt: '2027-01-04T09:00',
      endAt: '2027-01-04T15:00',
      vehicleId: null,
      driverId: null,
      status: 'pending',
      startOdometerKm: null,
      endOdometerKm: null,
      distanceKm: null,
      approverUsername: null,
      approverName: null,
      approvedAt: null,
      approvalNote: null,
      dispatchedAt: null,
      returnedAt: null,
      tripNote: '[ข้อมูลตัวอย่าง]',
      createdAt: '2026-12-27T08:05:00.000Z',
      updatedAt: '2026-12-27T08:05:00.000Z',
    },
  ];

  const fuelLogs = [
    { id: 'ful_demo_01', vehicleId: 'veh_demo_01', logDate: '2026-09-18', fuelType: 'diesel', liters: 55.0, pricePerLiter: 32.94, totalCost: 1811.7, odometerKm: 47210, station: 'ปตท. เมืองระยอง', receiptNo: 'PTT-6909-01', driverName: 'นายสมชาย รักบริการ', notes: '[ข้อมูลตัวอย่าง]', createdBy: 'admin', createdAt: ts },
    { id: 'ful_demo_02', vehicleId: 'veh_demo_01', logDate: '2026-10-22', fuelType: 'diesel', liters: 52.5, pricePerLiter: 32.94, totalCost: 1729.35, odometerKm: 47840, station: 'บางจาก ถ.สุขุมวิท', receiptNo: 'BCP-6910-08', driverName: 'นายสมชาย รักบริการ', notes: '[ข้อมูลตัวอย่าง]', createdBy: 'admin', createdAt: ts },
    { id: 'ful_demo_03', vehicleId: 'veh_demo_01', logDate: '2026-12-19', fuelType: 'diesel', liters: 58.0, pricePerLiter: 32.94, totalCost: 1910.52, odometerKm: 48540, station: 'ปตท. เมืองระยอง', receiptNo: 'PTT-6912-14', driverName: 'นายสมชาย รักบริการ', notes: '[ข้อมูลตัวอย่าง]', createdBy: 'admin', createdAt: ts },
    { id: 'ful_demo_04', vehicleId: 'veh_demo_02', logDate: '2026-11-12', fuelType: 'diesel', liters: 60.0, pricePerLiter: 32.94, totalCost: 1976.4, odometerKm: 78720, station: 'ปตท. ปลวกแดง', receiptNo: 'PTT-6911-22', driverName: 'นายวิชัย ใจสู้', notes: '[ข้อมูลตัวอย่าง]', createdBy: 'admin', createdAt: ts },
    { id: 'ful_demo_05', vehicleId: 'veh_demo_02', logDate: '2026-12-24', fuelType: 'diesel', liters: 62.0, pricePerLiter: 32.94, totalCost: 2042.28, odometerKm: 79410, station: 'ปตท. นิคมพัฒนา', receiptNo: 'PTT-6912-31', driverName: 'นายวิชัย ใจสู้', notes: '[ข้อมูลตัวอย่าง]', createdBy: 'admin', createdAt: ts },
    { id: 'ful_demo_06', vehicleId: 'veh_demo_03', logDate: '2026-12-15', fuelType: 'hybrid', liters: 38.5, pricePerLiter: 36.15, totalCost: 1391.78, odometerKm: 21210, station: 'เชลล์ เมืองระยอง', receiptNo: 'SHL-6912-09', driverName: 'นายประวิทย์ แคล่วคล่อง', notes: '[ข้อมูลตัวอย่าง]', createdBy: 'admin', createdAt: ts },
  ];

  const maintenanceLogs = [
    {
      id: 'mnt_demo_01',
      vehicleId: 'veh_demo_01',
      serviceDate: '2026-08-14',
      serviceType: 'routine',
      title: 'เช็กระยะ 40,000 กม. และเปลี่ยนถ่ายน้ำมันเครื่อง',
      description: 'เปลี่ยนน้ำมันเครื่องสังเคราะห์แท้ ไส้กรองน้ำมันเครื่อง และตรวจเช็กระบบเบรก',
      vendor: 'ศูนย์โตโยต้าระยอง',
      odometerKm: 40120,
      cost: 4850,
      nextServiceDate: '2027-02-14',
      nextServiceKm: 50000,
      status: 'completed',
      createdBy: 'admin',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'mnt_demo_02',
      vehicleId: 'veh_demo_02',
      serviceDate: '2026-10-05',
      serviceType: 'tire',
      title: 'เปลี่ยนยาง 4 เส้น และตั้งศูนย์ถ่วงล้อ',
      description: 'ยาง A/T ขนาด 265/60R18 สำหรับงานภาคสนาม',
      vendor: 'บี-ควิก สาขาระยอง',
      odometerKm: 75300,
      cost: 16800,
      nextServiceDate: '2027-10-05',
      nextServiceKm: 85000,
      status: 'completed',
      createdBy: 'admin',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'mnt_demo_03',
      vehicleId: 'veh_demo_04',
      serviceDate: '2026-12-26',
      serviceType: 'repair',
      title: 'ซ่อมระบบเบรกลมและตรวจเช็กช่วงล่าง',
      description: 'เปลี่ยนชุดซีลเบรกหลังและตรวจสอบระบบไฮดรอลิกท้ายรถ',
      vendor: 'อู่ฮีโน่บริการระยอง',
      odometerKm: 64180,
      cost: 9200,
      nextServiceDate: '2027-06-26',
      nextServiceKm: 75000,
      status: 'in_progress',
      createdBy: 'admin',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'mnt_demo_04',
      vehicleId: 'veh_demo_03',
      serviceDate: '2026-11-18',
      serviceType: 'routine',
      title: 'เช็กระยะ 20,000 กม. และตรวจระบบไฮบริด',
      description: 'เปลี่ยนถ่ายน้ำมันเครื่อง กรองแอร์ และตรวจแบตเตอรี่ไฮบริด',
      vendor: 'ศูนย์โตโยต้าระยอง',
      odometerKm: 20150,
      cost: 3420,
      nextServiceDate: '2027-05-18',
      nextServiceKm: 30000,
      status: 'completed',
      createdBy: 'admin',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  return {
    vehicle_units: units,
    vehicle_drivers: drivers,
    vehicle_bookings: bookings,
    vehicle_fuel_logs: fuelLogs,
    vehicle_maintenance_logs: maintenanceLogs,
    vehicle_settings: { ...DEFAULT_VEHICLE_SETTINGS, updatedAt: ts },
  };
}

function sqlEscape(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  const s = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\x00/g, '');
  return `'${s}'`;
}

export function buildSeedSql(seed = createDefaultSeedData()) {
  const lines = [
    '-- ============================================================================',
    '-- EDMS Module Seed SQL (vehicles)',
    '-- ข้อมูลตัวอย่างสำหรับทดสอบระบบบริหารจัดการยานพาหนะ (สามารถแก้ไขหรือลบออกได้)',
    '-- ============================================================================',
    '',
  ];
  for (const u of seed.vehicle_units || []) {
    lines.push(
      `INSERT IGNORE INTO \`vehicle_units\` (\`id\`, \`plateNumber\`, \`province\`, \`brand\`, \`model\`, \`vehicleType\`, \`color\`, \`yearBE\`, \`seats\`, \`fuelType\`, \`chassisNo\`, \`engineNo\`, \`odometerKm\`, \`nextServiceKm\`, \`prbExpiresAt\`, \`taxExpiresAt\`, \`insuranceExpiresAt\`, \`insuranceCompany\`, \`assignedDriverId\`, \`department\`, \`status\`, \`notes\`, \`createdAt\`, \`updatedAt\`) VALUES (${[
        u.id, u.plateNumber, u.province, u.brand, u.model, u.vehicleType, u.color, u.yearBE, u.seats, u.fuelType, u.chassisNo, u.engineNo, u.odometerKm, u.nextServiceKm, u.prbExpiresAt, u.taxExpiresAt, u.insuranceExpiresAt, u.insuranceCompany, u.assignedDriverId, u.department, u.status, u.notes, u.createdAt, u.updatedAt,
      ].map(sqlEscape).join(', ')});`
    );
  }
  lines.push('');
  for (const d of seed.vehicle_drivers || []) {
    lines.push(
      `INSERT IGNORE INTO \`vehicle_drivers\` (\`id\`, \`fullName\`, \`nickname\`, \`position\`, \`department\`, \`phone\`, \`licenseNo\`, \`licenseType\`, \`licenseExpiresAt\`, \`status\`, \`notes\`, \`createdAt\`, \`updatedAt\`) VALUES (${[
        d.id, d.fullName, d.nickname, d.position, d.department, d.phone, d.licenseNo, d.licenseType, d.licenseExpiresAt, d.status, d.notes, d.createdAt, d.updatedAt,
      ].map(sqlEscape).join(', ')});`
    );
  }
  lines.push('');
  for (const b of seed.vehicle_bookings || []) {
    lines.push(
      `INSERT IGNORE INTO \`vehicle_bookings\` (\`id\`, \`requestNo\`, \`requesterUsername\`, \`requesterName\`, \`department\`, \`purpose\`, \`destination\`, \`passengers\`, \`passengerNames\`, \`startAt\`, \`endAt\`, \`vehicleId\`, \`driverId\`, \`status\`, \`startOdometerKm\`, \`endOdometerKm\`, \`distanceKm\`, \`approverUsername\`, \`approverName\`, \`approvedAt\`, \`approvalNote\`, \`dispatchedAt\`, \`returnedAt\`, \`tripNote\`, \`createdAt\`, \`updatedAt\`) VALUES (${[
        b.id, b.requestNo, b.requesterUsername, b.requesterName, b.department, b.purpose, b.destination, b.passengers, b.passengerNames, b.startAt, b.endAt, b.vehicleId, b.driverId, b.status, b.startOdometerKm, b.endOdometerKm, b.distanceKm, b.approverUsername, b.approverName, b.approvedAt, b.approvalNote, b.dispatchedAt, b.returnedAt, b.tripNote, b.createdAt, b.updatedAt,
      ].map(sqlEscape).join(', ')});`
    );
  }
  lines.push('');
  for (const f of seed.vehicle_fuel_logs || []) {
    lines.push(
      `INSERT IGNORE INTO \`vehicle_fuel_logs\` (\`id\`, \`vehicleId\`, \`logDate\`, \`fuelType\`, \`liters\`, \`pricePerLiter\`, \`totalCost\`, \`odometerKm\`, \`station\`, \`receiptNo\`, \`driverName\`, \`notes\`, \`createdBy\`, \`createdAt\`) VALUES (${[
        f.id, f.vehicleId, f.logDate, f.fuelType, f.liters, f.pricePerLiter, f.totalCost, f.odometerKm, f.station, f.receiptNo, f.driverName, f.notes, f.createdBy, f.createdAt,
      ].map(sqlEscape).join(', ')});`
    );
  }
  lines.push('');
  for (const m of seed.vehicle_maintenance_logs || []) {
    lines.push(
      `INSERT IGNORE INTO \`vehicle_maintenance_logs\` (\`id\`, \`vehicleId\`, \`serviceDate\`, \`serviceType\`, \`title\`, \`description\`, \`vendor\`, \`odometerKm\`, \`cost\`, \`nextServiceDate\`, \`nextServiceKm\`, \`status\`, \`createdBy\`, \`createdAt\`, \`updatedAt\`) VALUES (${[
        m.id, m.vehicleId, m.serviceDate, m.serviceType, m.title, m.description, m.vendor, m.odometerKm, m.cost, m.nextServiceDate, m.nextServiceKm, m.status, m.createdBy, m.createdAt, m.updatedAt,
      ].map(sqlEscape).join(', ')});`
    );
  }
  lines.push('');
  const s = sanitizeVehicleSettings(seed.vehicle_settings || DEFAULT_VEHICLE_SETTINGS);
  const sKeys = ['agencyName', 'requestPrefix', 'alertDaysBefore', 'serviceAlertKm', 'defaultDepartment', 'approverTitle', 'printFooterNote'];
  for (const k of sKeys) {
    lines.push(
      `INSERT IGNORE INTO \`vehicle_settings\` (\`k\`, \`v\`, \`updatedAt\`) VALUES (${sqlEscape(k)}, ${sqlEscape(String(s[k] ?? ''))}, ${sqlEscape(s.updatedAt)});`
    );
  }
  return `${lines.join('\n')}\n`;
}

export function createVehiclesDb(ctx = {}) {
  const storeFile = path.resolve(ctx.storeFile || DEFAULT_STORE_FILE);
  if (!storeFile.startsWith(MODULE_DB_DIR) && !ctx.storeFile) {
    throw new Error('Invalid store path');
  }
  let _schemaEnsured = false;

  function useMysql() {
    return Boolean(ctx.db?.isMysqlConfigured?.());
  }

  function readLocalStore() {
    try {
      if (!fs.existsSync(storeFile)) {
        const seed = createDefaultSeedData();
        writeLocalStore(seed);
        return seed;
      }
      const raw = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
      return {
        vehicle_units: Array.isArray(raw.vehicle_units) ? raw.vehicle_units : [],
        vehicle_drivers: Array.isArray(raw.vehicle_drivers) ? raw.vehicle_drivers : [],
        vehicle_bookings: Array.isArray(raw.vehicle_bookings) ? raw.vehicle_bookings : [],
        vehicle_fuel_logs: Array.isArray(raw.vehicle_fuel_logs) ? raw.vehicle_fuel_logs : [],
        vehicle_maintenance_logs: Array.isArray(raw.vehicle_maintenance_logs) ? raw.vehicle_maintenance_logs : [],
        vehicle_settings: sanitizeVehicleSettings(raw.vehicle_settings || DEFAULT_VEHICLE_SETTINGS),
      };
    } catch {
      return createDefaultSeedData();
    }
  }

  function writeLocalStore(data) {
    fs.mkdirSync(path.dirname(storeFile), { recursive: true });
    const tmpFile = `${storeFile}.tmp.${process.pid}.${Date.now()}`;
    const payload = {
      vehicle_units: Array.isArray(data.vehicle_units) ? data.vehicle_units : [],
      vehicle_drivers: Array.isArray(data.vehicle_drivers) ? data.vehicle_drivers : [],
      vehicle_bookings: Array.isArray(data.vehicle_bookings) ? data.vehicle_bookings : [],
      vehicle_fuel_logs: Array.isArray(data.vehicle_fuel_logs) ? data.vehicle_fuel_logs : [],
      vehicle_maintenance_logs: Array.isArray(data.vehicle_maintenance_logs) ? data.vehicle_maintenance_logs : [],
      vehicle_settings: sanitizeVehicleSettings(data.vehicle_settings || DEFAULT_VEHICLE_SETTINGS),
    };
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpFile, storeFile);
  }

  async function withMysqlConn(fn, opts = {}) {
    let conn = null;
    try {
      conn = await ctx.db.openMysqlConnection({ bypassCircuitBreaker: Boolean(opts.bypassCircuitBreaker) });
      return await fn(conn);
    } finally {
      if (conn && typeof conn.end === 'function') {
        try { await conn.end(); } catch { /* ignore */ }
      }
    }
  }

  async function ensureSchema(opts = {}) {
    if (!useMysql()) {
      if (!fs.existsSync(storeFile)) writeLocalStore(createDefaultSeedData());
      return { ok: true, mode: 'json' };
    }
    if (_schemaEnsured && !opts.force) return { ok: true, mode: 'mysql' };
    const sql = fs.readFileSync(DEFAULT_SCHEMA_FILE, 'utf8');
    const stmts = sql
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) => s.replace(/--.*$/gm, '').trim())
      .filter((s) => s.length > 0);
    await withMysqlConn(async (conn) => {
      for (const stmt of stmts) {
        await conn.query(stmt);
      }
      const [rows] = await conn.query('SELECT COUNT(*) AS cnt FROM `vehicle_units`');
      const cnt = Number(rows?.[0]?.cnt || 0);
      if (cnt === 0) {
        const local = readLocalStore();
        await insertSnapshotIntoMysql(conn, local, { ignore: true });
      }
    }, { bypassCircuitBreaker: opts.bypassCircuitBreaker !== false });
    _schemaEnsured = true;
    return { ok: true, mode: 'mysql' };
  }

  async function insertSnapshotIntoMysql(conn, data, { ignore = false } = {}) {
    const kw = ignore ? 'INSERT IGNORE' : 'REPLACE';
    for (const u of data.vehicle_units || []) {
      if (!u?.id) continue;
      await conn.query(
        `${kw} INTO \`vehicle_units\` (id, plateNumber, province, brand, model, vehicleType, color, yearBE, seats, fuelType, chassisNo, engineNo, odometerKm, nextServiceKm, prbExpiresAt, taxExpiresAt, insuranceExpiresAt, insuranceCompany, assignedDriverId, department, status, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [u.id, u.plateNumber, u.province, u.brand, u.model, u.vehicleType, u.color, u.yearBE ?? null, u.seats, u.fuelType, u.chassisNo ?? null, u.engineNo ?? null, u.odometerKm, u.nextServiceKm, u.prbExpiresAt ?? null, u.taxExpiresAt ?? null, u.insuranceExpiresAt ?? null, u.insuranceCompany ?? null, u.assignedDriverId ?? null, u.department ?? null, u.status, u.notes ?? null, u.createdAt, u.updatedAt]
      );
    }
    for (const d of data.vehicle_drivers || []) {
      if (!d?.id) continue;
      await conn.query(
        `${kw} INTO \`vehicle_drivers\` (id, fullName, nickname, position, department, phone, licenseNo, licenseType, licenseExpiresAt, status, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [d.id, d.fullName, d.nickname ?? null, d.position ?? null, d.department ?? null, d.phone ?? null, d.licenseNo ?? null, d.licenseType, d.licenseExpiresAt ?? null, d.status, d.notes ?? null, d.createdAt, d.updatedAt]
      );
    }
    for (const b of data.vehicle_bookings || []) {
      if (!b?.id) continue;
      await conn.query(
        `${kw} INTO \`vehicle_bookings\` (id, requestNo, requesterUsername, requesterName, department, purpose, destination, passengers, passengerNames, startAt, endAt, vehicleId, driverId, status, startOdometerKm, endOdometerKm, distanceKm, approverUsername, approverName, approvedAt, approvalNote, dispatchedAt, returnedAt, tripNote, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.id, b.requestNo, b.requesterUsername, b.requesterName, b.department ?? null, b.purpose, b.destination, b.passengers, b.passengerNames ?? null, b.startAt, b.endAt, b.vehicleId ?? null, b.driverId ?? null, b.status, b.startOdometerKm ?? null, b.endOdometerKm ?? null, b.distanceKm ?? null, b.approverUsername ?? null, b.approverName ?? null, b.approvedAt ?? null, b.approvalNote ?? null, b.dispatchedAt ?? null, b.returnedAt ?? null, b.tripNote ?? null, b.createdAt, b.updatedAt]
      );
    }
    for (const f of data.vehicle_fuel_logs || []) {
      if (!f?.id) continue;
      await conn.query(
        `${kw} INTO \`vehicle_fuel_logs\` (id, vehicleId, logDate, fuelType, liters, pricePerLiter, totalCost, odometerKm, station, receiptNo, driverName, notes, createdBy, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [f.id, f.vehicleId, f.logDate, f.fuelType, f.liters, f.pricePerLiter, f.totalCost, f.odometerKm, f.station ?? null, f.receiptNo ?? null, f.driverName ?? null, f.notes ?? null, f.createdBy ?? null, f.createdAt]
      );
    }
    for (const m of data.vehicle_maintenance_logs || []) {
      if (!m?.id) continue;
      await conn.query(
        `${kw} INTO \`vehicle_maintenance_logs\` (id, vehicleId, serviceDate, serviceType, title, description, vendor, odometerKm, cost, nextServiceDate, nextServiceKm, status, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [m.id, m.vehicleId, m.serviceDate, m.serviceType, m.title, m.description ?? null, m.vendor ?? null, m.odometerKm, m.cost, m.nextServiceDate ?? null, m.nextServiceKm ?? null, m.status, m.createdBy ?? null, m.createdAt, m.updatedAt]
      );
    }
    const s = sanitizeVehicleSettings(data.vehicle_settings || DEFAULT_VEHICLE_SETTINGS);
    const keys = ['agencyName', 'requestPrefix', 'alertDaysBefore', 'serviceAlertKm', 'defaultDepartment', 'approverTitle', 'printFooterNote'];
    for (const k of keys) {
      await conn.query(
        `${kw} INTO \`vehicle_settings\` (k, v, updatedAt) VALUES (?, ?, ?)`,
        [k, String(s[k] ?? ''), s.updatedAt]
      );
    }
  }

  async function readAll() {
    if (!useMysql()) {
      return readLocalStore();
    }
    await ensureSchema();
    return withMysqlConn(async (conn) => {
      const [units] = await conn.query('SELECT * FROM `vehicle_units` ORDER BY plateNumber ASC');
      const [drivers] = await conn.query('SELECT * FROM `vehicle_drivers` ORDER BY fullName ASC');
      const [bookings] = await conn.query('SELECT * FROM `vehicle_bookings` ORDER BY startAt DESC, createdAt DESC');
      const [fuelLogs] = await conn.query('SELECT * FROM `vehicle_fuel_logs` ORDER BY logDate DESC, createdAt DESC');
      const [maintenanceLogs] = await conn.query('SELECT * FROM `vehicle_maintenance_logs` ORDER BY serviceDate DESC, createdAt DESC');
      const [sRows] = await conn.query('SELECT k, v, updatedAt FROM `vehicle_settings`');
      const sMap = {};
      for (const r of sRows || []) {
        if (r?.k) sMap[String(r.k)] = r.v;
        if (r?.updatedAt && (!sMap.updatedAt || r.updatedAt > sMap.updatedAt)) sMap.updatedAt = r.updatedAt;
      }
      return {
        vehicle_units: (units || []).map((u) => ({ ...u, yearBE: u.yearBE !== null ? Number(u.yearBE) : null, seats: Number(u.seats || 4), odometerKm: Number(u.odometerKm || 0), nextServiceKm: Number(u.nextServiceKm || 0) })),
        vehicle_drivers: drivers || [],
        vehicle_bookings: (bookings || []).map((b) => ({ ...b, passengers: Number(b.passengers || 1), startOdometerKm: b.startOdometerKm !== null ? Number(b.startOdometerKm) : null, endOdometerKm: b.endOdometerKm !== null ? Number(b.endOdometerKm) : null, distanceKm: b.distanceKm !== null ? Number(b.distanceKm) : null })),
        vehicle_fuel_logs: (fuelLogs || []).map((f) => ({ ...f, liters: Number(f.liters || 0), pricePerLiter: Number(f.pricePerLiter || 0), totalCost: Number(f.totalCost || 0), odometerKm: Number(f.odometerKm || 0) })),
        vehicle_maintenance_logs: (maintenanceLogs || []).map((m) => ({ ...m, odometerKm: Number(m.odometerKm || 0), cost: Number(m.cost || 0), nextServiceKm: m.nextServiceKm !== null ? Number(m.nextServiceKm) : null })),
        vehicle_settings: sanitizeVehicleSettings(sMap),
      };
    });
  }

  async function syncVehicleStatus(vehicleId, allData = null) {
    if (!vehicleId) return;
    const data = allData || (await readAll());
    const unit = data.vehicle_units.find((u) => u.id === vehicleId);
    if (!unit || unit.status === 'retired') return;
    const hasActiveMaint = data.vehicle_maintenance_logs.some((m) => m.vehicleId === vehicleId && m.status === 'in_progress');
    const hasActiveTrip = data.vehicle_bookings.some((b) => b.vehicleId === vehicleId && b.status === 'in_trip');
    const target = hasActiveMaint ? 'maintenance' : (hasActiveTrip ? 'in_use' : 'available');
    if (unit.status !== target) {
      unit.status = target;
      unit.updatedAt = nowIso();
      if (useMysql()) {
        await withMysqlConn((conn) => conn.query('UPDATE `vehicle_units` SET status = ?, updatedAt = ? WHERE id = ?', [target, unit.updatedAt, vehicleId]));
      } else {
        writeLocalStore(data);
      }
    }
  }

  async function syncDriverStatus(driverId, allData = null) {
    if (!driverId) return;
    const data = allData || (await readAll());
    const drv = data.vehicle_drivers.find((d) => d.id === driverId);
    if (!drv || drv.status === 'inactive' || drv.status === 'leave') return;
    const hasActiveTrip = data.vehicle_bookings.some((b) => b.driverId === driverId && b.status === 'in_trip');
    const target = hasActiveTrip ? 'on_trip' : 'available';
    if (drv.status !== target) {
      drv.status = target;
      drv.updatedAt = nowIso();
      if (useMysql()) {
        await withMysqlConn((conn) => conn.query('UPDATE `vehicle_drivers` SET status = ?, updatedAt = ? WHERE id = ?', [target, drv.updatedAt, driverId]));
      } else {
        writeLocalStore(data);
      }
    }
  }

  function buildSummary(data) {
    const units = data.vehicle_units || [];
    const drivers = data.vehicle_drivers || [];
    const bookings = data.vehicle_bookings || [];
    const fuelLogs = data.vehicle_fuel_logs || [];
    const maintenanceLogs = data.vehicle_maintenance_logs || [];
    const alerts = buildVehicleAlerts({ units, drivers, settings: data.vehicle_settings });
    const efficiency = computeFuelEfficiency(units, fuelLogs);
    const nowMonth = new Date().toISOString().slice(0, 7);
    const fuelMonthCost = fuelLogs
      .filter((f) => String(f.logDate || '').startsWith(nowMonth))
      .reduce((s, f) => s + Number(f.totalCost || 0), 0);
    const maintMonthCost = maintenanceLogs
      .filter((m) => m.status !== 'cancelled' && String(m.serviceDate || '').startsWith(nowMonth))
      .reduce((s, m) => s + Number(m.cost || 0), 0);
    return {
      totalUnits: units.filter((u) => u.status !== 'retired').length,
      availableUnits: units.filter((u) => u.status === 'available').length,
      inUseUnits: units.filter((u) => u.status === 'in_use').length,
      maintenanceUnits: units.filter((u) => u.status === 'maintenance').length,
      totalDrivers: drivers.filter((d) => d.status !== 'inactive').length,
      availableDrivers: drivers.filter((d) => d.status === 'available').length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      approvedBookings: bookings.filter((b) => b.status === 'approved').length,
      inTripBookings: bookings.filter((b) => b.status === 'in_trip').length,
      completedBookings: bookings.filter((b) => b.status === 'completed').length,
      totalBookings: bookings.length,
      alertCount: alerts.length,
      criticalAlertCount: alerts.filter((a) => a.severity === 'critical').length,
      fuelMonthCost: Math.round(fuelMonthCost * 100) / 100,
      maintMonthCost: Math.round(maintMonthCost * 100) / 100,
      totalMonthCost: Math.round((fuelMonthCost + maintMonthCost) * 100) / 100,
      fleetAvgKmPerLiter: efficiency.totals.avgKmPerLiter,
    };
  }

  async function getWorkspaceSnapshot() {
    const data = await readAll();
    const summary = buildSummary(data);
    const alerts = buildVehicleAlerts({ units: data.vehicle_units, drivers: data.vehicle_drivers, settings: data.vehicle_settings });
    const efficiency = computeFuelEfficiency(data.vehicle_units, data.vehicle_fuel_logs);
    const expenseSeries = buildMonthlyExpenseSeries(data.vehicle_fuel_logs, data.vehicle_maintenance_logs, 6);
    return {
      units: data.vehicle_units,
      drivers: data.vehicle_drivers,
      bookings: data.vehicle_bookings,
      fuelLogs: data.vehicle_fuel_logs,
      maintenanceLogs: data.vehicle_maintenance_logs,
      settings: data.vehicle_settings,
      summary,
      alerts,
      efficiency,
      expenseSeries,
    };
  }

  async function getCoreSummary() {
    const data = await readAll();
    return buildSummary(data);
  }

  // ── CRUD: Units ──
  async function saveUnit(input, existingId = null) {
    const data = await readAll();
    const existing = existingId ? data.vehicle_units.find((u) => u.id === existingId) : null;
    if (existingId && !existing) return { ok: false, status: 404, error: 'ไม่พบข้อมูลยานพาหนะ' };
    const unit = sanitizeVehicleUnit(input, existing);
    if (!unit.plateNumber || !unit.brand) {
      return { ok: false, status: 400, error: 'กรุณาระบุทะเบียนรถและยี่ห้อรถ' };
    }
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) =>
        existing
          ? conn.query(
              'UPDATE `vehicle_units` SET plateNumber=?, province=?, brand=?, model=?, vehicleType=?, color=?, yearBE=?, seats=?, fuelType=?, chassisNo=?, engineNo=?, odometerKm=?, nextServiceKm=?, prbExpiresAt=?, taxExpiresAt=?, insuranceExpiresAt=?, insuranceCompany=?, assignedDriverId=?, department=?, status=?, notes=?, updatedAt=? WHERE id=?',
              [unit.plateNumber, unit.province, unit.brand, unit.model, unit.vehicleType, unit.color, unit.yearBE, unit.seats, unit.fuelType, unit.chassisNo, unit.engineNo, unit.odometerKm, unit.nextServiceKm, unit.prbExpiresAt, unit.taxExpiresAt, unit.insuranceExpiresAt, unit.insuranceCompany, unit.assignedDriverId, unit.department, unit.status, unit.notes, unit.updatedAt, unit.id]
            )
          : conn.query(
              'INSERT INTO `vehicle_units` (id, plateNumber, province, brand, model, vehicleType, color, yearBE, seats, fuelType, chassisNo, engineNo, odometerKm, nextServiceKm, prbExpiresAt, taxExpiresAt, insuranceExpiresAt, insuranceCompany, assignedDriverId, department, status, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [unit.id, unit.plateNumber, unit.province, unit.brand, unit.model, unit.vehicleType, unit.color, unit.yearBE, unit.seats, unit.fuelType, unit.chassisNo, unit.engineNo, unit.odometerKm, unit.nextServiceKm, unit.prbExpiresAt, unit.taxExpiresAt, unit.insuranceExpiresAt, unit.insuranceCompany, unit.assignedDriverId, unit.department, unit.status, unit.notes, unit.createdAt, unit.updatedAt]
            )
      );
    } else {
      if (existing) {
        const idx = data.vehicle_units.findIndex((u) => u.id === existingId);
        data.vehicle_units[idx] = unit;
      } else {
        data.vehicle_units.push(unit);
      }
      writeLocalStore(data);
    }
    return { ok: true, unit };
  }

  async function deleteUnit(id) {
    const data = await readAll();
    const exists = data.vehicle_units.some((u) => u.id === id);
    if (!exists) return { ok: false, status: 404, error: 'ไม่พบข้อมูลยานพาหนะ' };
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn(async (conn) => {
        await conn.query('DELETE FROM `vehicle_units` WHERE id = ?', [id]);
        await conn.query('DELETE FROM `vehicle_fuel_logs` WHERE vehicleId = ?', [id]);
        await conn.query('DELETE FROM `vehicle_maintenance_logs` WHERE vehicleId = ?', [id]);
        await conn.query('UPDATE `vehicle_bookings` SET vehicleId = NULL WHERE vehicleId = ?', [id]);
      });
    } else {
      data.vehicle_units = data.vehicle_units.filter((u) => u.id !== id);
      data.vehicle_fuel_logs = data.vehicle_fuel_logs.filter((f) => f.vehicleId !== id);
      data.vehicle_maintenance_logs = data.vehicle_maintenance_logs.filter((m) => m.vehicleId !== id);
      data.vehicle_bookings = data.vehicle_bookings.map((b) => (b.vehicleId === id ? { ...b, vehicleId: null } : b));
      writeLocalStore(data);
    }
    return { ok: true };
  }

  // ── CRUD: Drivers ──
  async function saveDriver(input, existingId = null) {
    const data = await readAll();
    const existing = existingId ? data.vehicle_drivers.find((d) => d.id === existingId) : null;
    if (existingId && !existing) return { ok: false, status: 404, error: 'ไม่พบข้อมูลพนักงานขับรถ' };
    const driver = sanitizeDriver(input, existing);
    if (!driver.fullName) {
      return { ok: false, status: 400, error: 'กรุณาระบุชื่อ-นามสกุลพนักงานขับรถ' };
    }
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) =>
        existing
          ? conn.query(
              'UPDATE `vehicle_drivers` SET fullName=?, nickname=?, position=?, department=?, phone=?, licenseNo=?, licenseType=?, licenseExpiresAt=?, status=?, notes=?, updatedAt=? WHERE id=?',
              [driver.fullName, driver.nickname, driver.position, driver.department, driver.phone, driver.licenseNo, driver.licenseType, driver.licenseExpiresAt, driver.status, driver.notes, driver.updatedAt, driver.id]
            )
          : conn.query(
              'INSERT INTO `vehicle_drivers` (id, fullName, nickname, position, department, phone, licenseNo, licenseType, licenseExpiresAt, status, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [driver.id, driver.fullName, driver.nickname, driver.position, driver.department, driver.phone, driver.licenseNo, driver.licenseType, driver.licenseExpiresAt, driver.status, driver.notes, driver.createdAt, driver.updatedAt]
            )
      );
    } else {
      if (existing) {
        const idx = data.vehicle_drivers.findIndex((d) => d.id === existingId);
        data.vehicle_drivers[idx] = driver;
      } else {
        data.vehicle_drivers.push(driver);
      }
      writeLocalStore(data);
    }
    return { ok: true, driver };
  }

  async function deleteDriver(id) {
    const data = await readAll();
    if (!data.vehicle_drivers.some((d) => d.id === id)) {
      return { ok: false, status: 404, error: 'ไม่พบข้อมูลพนักงานขับรถ' };
    }
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn(async (conn) => {
        await conn.query('DELETE FROM `vehicle_drivers` WHERE id = ?', [id]);
        await conn.query('UPDATE `vehicle_units` SET assignedDriverId = NULL WHERE assignedDriverId = ?', [id]);
        await conn.query('UPDATE `vehicle_bookings` SET driverId = NULL WHERE driverId = ?', [id]);
      });
    } else {
      data.vehicle_drivers = data.vehicle_drivers.filter((d) => d.id !== id);
      data.vehicle_units = data.vehicle_units.map((u) => (u.assignedDriverId === id ? { ...u, assignedDriverId: null } : u));
      data.vehicle_bookings = data.vehicle_bookings.map((b) => (b.driverId === id ? { ...b, driverId: null } : b));
      writeLocalStore(data);
    }
    return { ok: true };
  }

  // ── CRUD & Workflow: Bookings ──
  async function persistBooking(booking, isNew, data) {
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) =>
        isNew
          ? conn.query(
              'INSERT INTO `vehicle_bookings` (id, requestNo, requesterUsername, requesterName, department, purpose, destination, passengers, passengerNames, startAt, endAt, vehicleId, driverId, status, startOdometerKm, endOdometerKm, distanceKm, approverUsername, approverName, approvedAt, approvalNote, dispatchedAt, returnedAt, tripNote, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [booking.id, booking.requestNo, booking.requesterUsername, booking.requesterName, booking.department, booking.purpose, booking.destination, booking.passengers, booking.passengerNames, booking.startAt, booking.endAt, booking.vehicleId, booking.driverId, booking.status, booking.startOdometerKm, booking.endOdometerKm, booking.distanceKm, booking.approverUsername, booking.approverName, booking.approvedAt, booking.approvalNote, booking.dispatchedAt, booking.returnedAt, booking.tripNote, booking.createdAt, booking.updatedAt]
            )
          : conn.query(
              'UPDATE `vehicle_bookings` SET department=?, purpose=?, destination=?, passengers=?, passengerNames=?, startAt=?, endAt=?, vehicleId=?, driverId=?, status=?, startOdometerKm=?, endOdometerKm=?, distanceKm=?, approverUsername=?, approverName=?, approvedAt=?, approvalNote=?, dispatchedAt=?, returnedAt=?, tripNote=?, updatedAt=? WHERE id=?',
              [booking.department, booking.purpose, booking.destination, booking.passengers, booking.passengerNames, booking.startAt, booking.endAt, booking.vehicleId, booking.driverId, booking.status, booking.startOdometerKm, booking.endOdometerKm, booking.distanceKm, booking.approverUsername, booking.approverName, booking.approvedAt, booking.approvalNote, booking.dispatchedAt, booking.returnedAt, booking.tripNote, booking.updatedAt, booking.id]
            )
      );
    } else {
      if (isNew) {
        data.vehicle_bookings.unshift(booking);
      } else {
        const idx = data.vehicle_bookings.findIndex((b) => b.id === booking.id);
        if (idx >= 0) data.vehicle_bookings[idx] = booking;
      }
      writeLocalStore(data);
    }
  }

  async function createBooking(input, actor) {
    const data = await readAll();
    const startAt = sanitizeDateTimeLocal(input.startAt);
    const endAt = sanitizeDateTimeLocal(input.endAt);
    const purpose = cleanStr(input.purpose, 1500);
    const destination = cleanStr(input.destination, 255);
    if (!purpose || !destination || !startAt || !endAt) {
      return { ok: false, status: 400, error: 'กรุณากรอกวัตถุประสงค์ สถานที่ปลายทาง และวัน-เวลาเดินทางให้ครบถ้วน' };
    }
    if (new Date(endAt).getTime() <= new Date(startAt).getTime()) {
      return { ok: false, status: 400, error: 'วัน-เวลากลับต้องมากกว่าวัน-เวลาออกเดินทาง' };
    }
    const vehicleId = cleanNullableStr(input.vehicleId, 64);
    const driverId = cleanNullableStr(input.driverId, 64);
    if (vehicleId && !data.vehicle_units.some((u) => u.id === vehicleId)) {
      return { ok: false, status: 400, error: 'ไม่พบยานพาหนะที่เลือก' };
    }
    if (driverId && !data.vehicle_drivers.some((d) => d.id === driverId)) {
      return { ok: false, status: 400, error: 'ไม่พบพนักงานขับรถที่เลือก' };
    }
    const now = nowIso();
    const booking = {
      id: makeId('bkg'),
      requestNo: generateRequestNo(data.vehicle_bookings, data.vehicle_settings.requestPrefix),
      requesterUsername: cleanStr(actor.username, 120),
      requesterName: cleanStr(input.requesterName || actor.fullName || actor.username, 160),
      department: cleanNullableStr(input.department || data.vehicle_settings.defaultDepartment, 160),
      purpose,
      destination,
      passengers: cleanInt(input.passengers, 1, 60, 1),
      passengerNames: cleanNullableStr(input.passengerNames, 1000),
      startAt,
      endAt,
      vehicleId,
      driverId,
      status: 'pending',
      startOdometerKm: null,
      endOdometerKm: null,
      distanceKm: null,
      approverUsername: null,
      approverName: null,
      approvedAt: null,
      approvalNote: null,
      dispatchedAt: null,
      returnedAt: null,
      tripNote: cleanNullableStr(input.tripNote, 1000),
      createdAt: now,
      updatedAt: now,
    };
    await persistBooking(booking, true, data);
    return { ok: true, booking };
  }

  async function updateBooking(id, input, { allowAnyStatus = false } = {}) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (!allowAnyStatus && existing.status !== 'pending') {
      return { ok: false, status: 409, error: 'แก้ไขได้เฉพาะคำขอที่ยังอยู่ในสถานะรออนุมัติเท่านั้น' };
    }
    const startAt = input.startAt !== undefined ? sanitizeDateTimeLocal(input.startAt) : existing.startAt;
    const endAt = input.endAt !== undefined ? sanitizeDateTimeLocal(input.endAt) : existing.endAt;
    if (!startAt || !endAt || new Date(endAt).getTime() <= new Date(startAt).getTime()) {
      return { ok: false, status: 400, error: 'วัน-เวลาเดินทางไม่ถูกต้อง' };
    }
    const vehicleId = input.vehicleId !== undefined ? cleanNullableStr(input.vehicleId, 64) : existing.vehicleId;
    const driverId = input.driverId !== undefined ? cleanNullableStr(input.driverId, 64) : existing.driverId;
    if (['approved', 'in_trip'].includes(existing.status)) {
      const conflicts = findBookingConflicts(data.vehicle_bookings, { vehicleId, driverId, startAt, endAt, excludeId: id });
      if (conflicts.length > 0) {
        return { ok: false, status: 409, error: `ช่วงเวลาชนกับคำขอเลขที่ ${conflicts[0].requestNo}`, conflicts };
      }
    }
    const updated = {
      ...existing,
      department: input.department !== undefined ? cleanNullableStr(input.department, 160) : existing.department,
      purpose: input.purpose !== undefined ? (cleanStr(input.purpose, 1500) || existing.purpose) : existing.purpose,
      destination: input.destination !== undefined ? (cleanStr(input.destination, 255) || existing.destination) : existing.destination,
      passengers: input.passengers !== undefined ? cleanInt(input.passengers, 1, 60, existing.passengers) : existing.passengers,
      passengerNames: input.passengerNames !== undefined ? cleanNullableStr(input.passengerNames, 1000) : existing.passengerNames,
      startAt,
      endAt,
      vehicleId,
      driverId,
      tripNote: input.tripNote !== undefined ? cleanNullableStr(input.tripNote, 1000) : existing.tripNote,
      updatedAt: nowIso(),
    };
    await persistBooking(updated, false, data);
    return { ok: true, booking: updated };
  }

  async function approveBooking(id, input, actor) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (!['pending', 'approved'].includes(existing.status)) {
      return { ok: false, status: 409, error: 'ไม่สามารถอนุมัติคำขอในสถานะนี้ได้' };
    }
    const vehicleId = cleanNullableStr(input.vehicleId !== undefined ? input.vehicleId : existing.vehicleId, 64);
    const driverId = cleanNullableStr(input.driverId !== undefined ? input.driverId : existing.driverId, 64);
    if (!vehicleId) return { ok: false, status: 400, error: 'กรุณาเลือกรถราชการที่จะจัดสรร' };
    const unit = data.vehicle_units.find((u) => u.id === vehicleId);
    if (!unit) return { ok: false, status: 400, error: 'ไม่พบข้อมูลยานพาหนะที่เลือก' };
    if (unit.status === 'retired') return { ok: false, status: 409, error: 'รถคันนี้อยู่ในสถานะงดใช้งาน/จำหน่ายแล้ว' };
    if (driverId && !data.vehicle_drivers.some((d) => d.id === driverId)) {
      return { ok: false, status: 400, error: 'ไม่พบข้อมูลพนักงานขับรถที่เลือก' };
    }
    const conflicts = findBookingConflicts(data.vehicle_bookings, {
      vehicleId,
      driverId,
      startAt: existing.startAt,
      endAt: existing.endAt,
      excludeId: id,
    });
    if (conflicts.length > 0) {
      const c = conflicts[0];
      const msg = c.reason === 'driver'
        ? `พนักงานขับรถติดภารกิจคำขอ ${c.requestNo}`
        : `รถราชการหรือพนักงานขับรถชนกับคำขอ ${c.requestNo}`;
      return { ok: false, status: 409, error: msg, conflicts };
    }
    const now = nowIso();
    const updated = {
      ...existing,
      vehicleId,
      driverId,
      status: 'approved',
      approverUsername: cleanStr(actor.username, 120),
      approverName: cleanStr(actor.fullName || actor.username, 160),
      approvedAt: now,
      approvalNote: cleanNullableStr(input.approvalNote, 1000),
      updatedAt: now,
    };
    await persistBooking(updated, false, data);
    return { ok: true, booking: updated };
  }

  async function rejectBooking(id, input, actor) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (!['pending', 'approved'].includes(existing.status)) {
      return { ok: false, status: 409, error: 'ไม่สามารถปฏิเสธคำขอในสถานะนี้ได้' };
    }
    const now = nowIso();
    const updated = {
      ...existing,
      status: 'rejected',
      approverUsername: cleanStr(actor.username, 120),
      approverName: cleanStr(actor.fullName || actor.username, 160),
      approvedAt: now,
      approvalNote: cleanNullableStr(input.approvalNote, 1000),
      updatedAt: now,
    };
    await persistBooking(updated, false, data);
    return { ok: true, booking: updated };
  }

  async function cancelBooking(id, input) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (['completed', 'cancelled', 'rejected'].includes(existing.status)) {
      return { ok: false, status: 409, error: 'ไม่สามารถยกเลิกคำขอในสถานะนี้ได้' };
    }
    const now = nowIso();
    const updated = {
      ...existing,
      status: 'cancelled',
      approvalNote: cleanNullableStr(input.reason || existing.approvalNote, 1000),
      updatedAt: now,
    };
    await persistBooking(updated, false, data);
    if (existing.vehicleId) await syncVehicleStatus(existing.vehicleId, await readAll());
    if (existing.driverId) await syncDriverStatus(existing.driverId, await readAll());
    return { ok: true, booking: updated };
  }

  async function dispatchBooking(id, input) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (existing.status !== 'approved') {
      return { ok: false, status: 409, error: 'ปล่อยรถออกได้เฉพาะคำขอที่อนุมัติแล้วเท่านั้น' };
    }
    if (!existing.vehicleId) {
      return { ok: false, status: 400, error: 'กรุณาจัดสรรรถราชการก่อนปล่อยรถออกเดินทาง' };
    }
    const unit = data.vehicle_units.find((u) => u.id === existing.vehicleId);
    const startOdo = cleanInt(input.startOdometerKm !== undefined ? input.startOdometerKm : (unit?.odometerKm ?? 0), 0, 5000000, unit?.odometerKm ?? 0);
    const now = nowIso();
    const updated = {
      ...existing,
      status: 'in_trip',
      startOdometerKm: startOdo,
      dispatchedAt: now,
      tripNote: input.tripNote !== undefined ? cleanNullableStr(input.tripNote, 1000) : existing.tripNote,
      updatedAt: now,
    };
    await persistBooking(updated, false, data);
    await syncVehicleStatus(existing.vehicleId, await readAll());
    if (existing.driverId) await syncDriverStatus(existing.driverId, await readAll());
    return { ok: true, booking: updated };
  }

  async function returnBooking(id, input) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (existing.status !== 'in_trip') {
      return { ok: false, status: 409, error: 'รับคืนรถได้เฉพาะคำขอที่อยู่ในสถานะกำลังเดินทางเท่านั้น' };
    }
    const startOdo = Number(existing.startOdometerKm ?? 0);
    const endOdo = cleanInt(input.endOdometerKm, 0, 5000000, startOdo);
    if (endOdo < startOdo) {
      return { ok: false, status: 400, error: 'เลขไมล์ขากลับต้องไม่น้อยกว่าเลขไมล์ขาออก' };
    }
    const distanceKm = Math.max(0, endOdo - startOdo);
    const now = nowIso();
    const updated = {
      ...existing,
      status: 'completed',
      endOdometerKm: endOdo,
      distanceKm,
      returnedAt: now,
      tripNote: input.tripNote !== undefined ? cleanNullableStr(input.tripNote, 1000) : existing.tripNote,
      updatedAt: now,
    };
    await persistBooking(updated, false, data);
    if (existing.vehicleId) {
      const unit = data.vehicle_units.find((u) => u.id === existing.vehicleId);
      if (unit && endOdo > Number(unit.odometerKm || 0)) {
        if (useMysql()) {
          await withMysqlConn((conn) => conn.query('UPDATE `vehicle_units` SET odometerKm = ?, updatedAt = ? WHERE id = ?', [endOdo, now, unit.id]));
        } else {
          unit.odometerKm = endOdo;
          unit.updatedAt = now;
          writeLocalStore(data);
        }
      }
      await syncVehicleStatus(existing.vehicleId, await readAll());
    }
    if (existing.driverId) await syncDriverStatus(existing.driverId, await readAll());
    return { ok: true, booking: updated };
  }

  async function deleteBooking(id) {
    const data = await readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบคำขอใช้รถ' };
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) => conn.query('DELETE FROM `vehicle_bookings` WHERE id = ?', [id]));
    } else {
      data.vehicle_bookings = data.vehicle_bookings.filter((b) => b.id !== id);
      writeLocalStore(data);
    }
    if (existing.vehicleId) await syncVehicleStatus(existing.vehicleId, await readAll());
    if (existing.driverId) await syncDriverStatus(existing.driverId, await readAll());
    return { ok: true };
  }

  // ── CRUD: Fuel Logs ──
  async function saveFuelLog(input, existingId = null, createdBy = '') {
    const data = await readAll();
    const existing = existingId ? data.vehicle_fuel_logs.find((f) => f.id === existingId) : null;
    if (existingId && !existing) return { ok: false, status: 404, error: 'ไม่พบบันทึกเชื้อเพลิง' };
    const log = sanitizeFuelLog(input, existing, createdBy);
    if (!log.vehicleId || !data.vehicle_units.some((u) => u.id === log.vehicleId)) {
      return { ok: false, status: 400, error: 'กรุณาเลือกรถราชการ' };
    }
    if (log.liters <= 0 && log.totalCost <= 0) {
      return { ok: false, status: 400, error: 'กรุณาระบุปริมาณเชื้อเพลิงหรือยอดเงินรวมให้มากกว่า 0' };
    }
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) =>
        existing
          ? conn.query(
              'UPDATE `vehicle_fuel_logs` SET vehicleId=?, logDate=?, fuelType=?, liters=?, pricePerLiter=?, totalCost=?, odometerKm=?, station=?, receiptNo=?, driverName=?, notes=? WHERE id=?',
              [log.vehicleId, log.logDate, log.fuelType, log.liters, log.pricePerLiter, log.totalCost, log.odometerKm, log.station, log.receiptNo, log.driverName, log.notes, log.id]
            )
          : conn.query(
              'INSERT INTO `vehicle_fuel_logs` (id, vehicleId, logDate, fuelType, liters, pricePerLiter, totalCost, odometerKm, station, receiptNo, driverName, notes, createdBy, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [log.id, log.vehicleId, log.logDate, log.fuelType, log.liters, log.pricePerLiter, log.totalCost, log.odometerKm, log.station, log.receiptNo, log.driverName, log.notes, log.createdBy, log.createdAt]
            )
      );
      const unit = data.vehicle_units.find((u) => u.id === log.vehicleId);
      if (unit && log.odometerKm > Number(unit.odometerKm || 0)) {
        await withMysqlConn((conn) => conn.query('UPDATE `vehicle_units` SET odometerKm = ?, updatedAt = ? WHERE id = ?', [log.odometerKm, nowIso(), unit.id]));
      }
    } else {
      if (existing) {
        const idx = data.vehicle_fuel_logs.findIndex((f) => f.id === existingId);
        data.vehicle_fuel_logs[idx] = log;
      } else {
        data.vehicle_fuel_logs.unshift(log);
      }
      const unit = data.vehicle_units.find((u) => u.id === log.vehicleId);
      if (unit && log.odometerKm > Number(unit.odometerKm || 0)) {
        unit.odometerKm = log.odometerKm;
        unit.updatedAt = nowIso();
      }
      writeLocalStore(data);
    }
    return { ok: true, fuelLog: log };
  }

  async function deleteFuelLog(id) {
    const data = await readAll();
    if (!data.vehicle_fuel_logs.some((f) => f.id === id)) {
      return { ok: false, status: 404, error: 'ไม่พบบันทึกเชื้อเพลิง' };
    }
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) => conn.query('DELETE FROM `vehicle_fuel_logs` WHERE id = ?', [id]));
    } else {
      data.vehicle_fuel_logs = data.vehicle_fuel_logs.filter((f) => f.id !== id);
      writeLocalStore(data);
    }
    return { ok: true };
  }

  // ── CRUD: Maintenance Logs ──
  async function saveMaintenanceLog(input, existingId = null, createdBy = '') {
    const data = await readAll();
    const existing = existingId ? data.vehicle_maintenance_logs.find((m) => m.id === existingId) : null;
    if (existingId && !existing) return { ok: false, status: 404, error: 'ไม่พบบันทึกซ่อมบำรุง' };
    const log = sanitizeMaintenanceLog(input, existing, createdBy);
    if (!log.vehicleId || !data.vehicle_units.some((u) => u.id === log.vehicleId)) {
      return { ok: false, status: 400, error: 'กรุณาเลือกรถราชการ' };
    }
    if (!log.title) {
      return { ok: false, status: 400, error: 'กรุณาระบุหัวข้องานซ่อมบำรุงหรือตรวจสภาพ' };
    }
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) =>
        existing
          ? conn.query(
              'UPDATE `vehicle_maintenance_logs` SET vehicleId=?, serviceDate=?, serviceType=?, title=?, description=?, vendor=?, odometerKm=?, cost=?, nextServiceDate=?, nextServiceKm=?, status=?, updatedAt=? WHERE id=?',
              [log.vehicleId, log.serviceDate, log.serviceType, log.title, log.description, log.vendor, log.odometerKm, log.cost, log.nextServiceDate, log.nextServiceKm, log.status, log.updatedAt, log.id]
            )
          : conn.query(
              'INSERT INTO `vehicle_maintenance_logs` (id, vehicleId, serviceDate, serviceType, title, description, vendor, odometerKm, cost, nextServiceDate, nextServiceKm, status, createdBy, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [log.id, log.vehicleId, log.serviceDate, log.serviceType, log.title, log.description, log.vendor, log.odometerKm, log.cost, log.nextServiceDate, log.nextServiceKm, log.status, log.createdBy, log.createdAt, log.updatedAt]
            )
      );
      const unit = data.vehicle_units.find((u) => u.id === log.vehicleId);
      if (unit) {
        const nextOdo = Math.max(Number(unit.odometerKm || 0), log.odometerKm);
        const nextSvcKm = log.nextServiceKm && log.status === 'completed' ? log.nextServiceKm : Number(unit.nextServiceKm || 0);
        if (nextOdo !== Number(unit.odometerKm || 0) || nextSvcKm !== Number(unit.nextServiceKm || 0)) {
          await withMysqlConn((conn) => conn.query('UPDATE `vehicle_units` SET odometerKm=?, nextServiceKm=?, updatedAt=? WHERE id=?', [nextOdo, nextSvcKm, nowIso(), unit.id]));
        }
      }
    } else {
      if (existing) {
        const idx = data.vehicle_maintenance_logs.findIndex((m) => m.id === existingId);
        data.vehicle_maintenance_logs[idx] = log;
      } else {
        data.vehicle_maintenance_logs.unshift(log);
      }
      const unit = data.vehicle_units.find((u) => u.id === log.vehicleId);
      if (unit) {
        if (log.odometerKm > Number(unit.odometerKm || 0)) unit.odometerKm = log.odometerKm;
        if (log.nextServiceKm && log.status === 'completed') unit.nextServiceKm = log.nextServiceKm;
        unit.updatedAt = nowIso();
      }
      writeLocalStore(data);
    }
    await syncVehicleStatus(log.vehicleId, await readAll());
    return { ok: true, maintenanceLog: log };
  }

  async function deleteMaintenanceLog(id) {
    const data = await readAll();
    const existing = data.vehicle_maintenance_logs.find((m) => m.id === id);
    if (!existing) return { ok: false, status: 404, error: 'ไม่พบบันทึกซ่อมบำรุง' };
    if (useMysql()) {
      await ensureSchema();
      await withMysqlConn((conn) => conn.query('DELETE FROM `vehicle_maintenance_logs` WHERE id = ?', [id]));
    } else {
      data.vehicle_maintenance_logs = data.vehicle_maintenance_logs.filter((m) => m.id !== id);
      writeLocalStore(data);
    }
    await syncVehicleStatus(existing.vehicleId, await readAll());
    return { ok: true };
  }

  // ── Settings ──
  async function saveSettings(input) {
    const settings = sanitizeVehicleSettings({ ...input, updatedAt: nowIso() });
    if (useMysql()) {
      await ensureSchema();
      const keys = ['agencyName', 'requestPrefix', 'alertDaysBefore', 'serviceAlertKm', 'defaultDepartment', 'approverTitle', 'printFooterNote'];
      await withMysqlConn(async (conn) => {
        for (const k of keys) {
          await conn.query('REPLACE INTO `vehicle_settings` (k, v, updatedAt) VALUES (?, ?, ?)', [k, String(settings[k] ?? ''), settings.updatedAt]);
        }
      });
    } else {
      const data = await readAll();
      data.vehicle_settings = settings;
      writeLocalStore(data);
    }
    return { ok: true, settings };
  }

  // ── Database Lifecycle Hooks ──
  async function exportSnapshot() {
    const data = await readAll();
    const s = sanitizeVehicleSettings(data.vehicle_settings);
    const sKeys = ['agencyName', 'requestPrefix', 'alertDaysBefore', 'serviceAlertKm', 'defaultDepartment', 'approverTitle', 'printFooterNote'];
    return {
      format: 'edms-module-db',
      moduleId: 'vehicles',
      version: '1.0.0',
      exportedAt: nowIso(),
      stats: {
        vehicle_units: data.vehicle_units.length,
        vehicle_drivers: data.vehicle_drivers.length,
        vehicle_bookings: data.vehicle_bookings.length,
        vehicle_fuel_logs: data.vehicle_fuel_logs.length,
        vehicle_maintenance_logs: data.vehicle_maintenance_logs.length,
        vehicle_settings: sKeys.length,
      },
      data: {
        vehicle_units: data.vehicle_units,
        vehicle_drivers: data.vehicle_drivers,
        vehicle_bookings: data.vehicle_bookings,
        vehicle_fuel_logs: data.vehicle_fuel_logs,
        vehicle_maintenance_logs: data.vehicle_maintenance_logs,
        vehicle_settings: sKeys.map((k) => ({ k, v: String(s[k] ?? ''), updatedAt: s.updatedAt })),
      },
    };
  }

  async function restoreDatabase(snapshot, opts = {}) {
    const dataObj = snapshot && typeof snapshot === 'object' ? snapshot : {};
    let sObj = { ...DEFAULT_VEHICLE_SETTINGS };
    if (Array.isArray(dataObj.vehicle_settings)) {
      const map = {};
      for (const r of dataObj.vehicle_settings) {
        if (r?.k) map[String(r.k)] = r.v;
      }
      sObj = sanitizeVehicleSettings(map);
    } else if (dataObj.vehicle_settings && typeof dataObj.vehicle_settings === 'object') {
      sObj = sanitizeVehicleSettings(dataObj.vehicle_settings);
    }
    const clean = {
      vehicle_units: Array.isArray(dataObj.vehicle_units) ? dataObj.vehicle_units : [],
      vehicle_drivers: Array.isArray(dataObj.vehicle_drivers) ? dataObj.vehicle_drivers : [],
      vehicle_bookings: Array.isArray(dataObj.vehicle_bookings) ? dataObj.vehicle_bookings : [],
      vehicle_fuel_logs: Array.isArray(dataObj.vehicle_fuel_logs) ? dataObj.vehicle_fuel_logs : [],
      vehicle_maintenance_logs: Array.isArray(dataObj.vehicle_maintenance_logs) ? dataObj.vehicle_maintenance_logs : [],
      vehicle_settings: sObj,
    };
    writeLocalStore(clean);
    if (opts?.setupMysql !== false && useMysql()) {
      await ensureSchema({ bypassCircuitBreaker: true, force: true });
      await withMysqlConn((conn) => insertSnapshotIntoMysql(conn, clean, { ignore: false }), { bypassCircuitBreaker: true });
    }
    return { ok: true };
  }

  async function purgeDatabase(opts = {}) {
    const empty = {
      vehicle_units: [],
      vehicle_drivers: [],
      vehicle_bookings: [],
      vehicle_fuel_logs: [],
      vehicle_maintenance_logs: [],
      vehicle_settings: { ...DEFAULT_VEHICLE_SETTINGS, updatedAt: nowIso() },
    };
    writeLocalStore(empty);
    if (opts?.dropMysql && useMysql()) {
      await withMysqlConn(async (conn) => {
        await conn.query('SET FOREIGN_KEY_CHECKS = 0');
        for (const t of VEHICLE_MYSQL_TABLES) {
          await conn.query(`DROP TABLE IF EXISTS \`${t}\``);
        }
        await conn.query('SET FOREIGN_KEY_CHECKS = 1');
      }, { bypassCircuitBreaker: true });
      _schemaEnsured = false;
    }
    return { ok: true };
  }

  return {
    ensureSchema,
    getWorkspaceSnapshot,
    getCoreSummary,
    saveUnit,
    deleteUnit,
    saveDriver,
    deleteDriver,
    createBooking,
    updateBooking,
    approveBooking,
    rejectBooking,
    cancelBooking,
    dispatchBooking,
    returnBooking,
    deleteBooking,
    saveFuelLog,
    deleteFuelLog,
    saveMaintenanceLog,
    deleteMaintenanceLog,
    saveSettings,
    exportSnapshot,
    restoreDatabase,
    purgeDatabase,
    readAll,
  };
}
