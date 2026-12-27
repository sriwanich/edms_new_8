import path from 'node:path';

const _reloadTag = encodeURIComponent(new URL(import.meta.url).searchParams.get('v') || String(Date.now()));
const dbMod = await import(`./db.mjs?v=${_reloadTag}`);
const {
  BOOKING_STATUSES,
  CHECKLIST_ITEM_STATUSES,
  DAILY_INSPECTION_ITEMS,
  DEFAULT_INSPECTION_ITEMS,
  DRIVER_STATUSES,
  FUEL_LEVEL_OPTIONS,
  FUEL_TYPES,
  INSPECTION_RESULTS,
  INSPECTION_TYPES,
  LICENSE_TYPES,
  MAINTENANCE_STATUSES,
  SERVICE_TYPES,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
  createVehiclesDb,
  inferFormNumberForDepartment,
} = dbMod;

function serializeInlineJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function formatGenerationTime(startNs) {
  try {
    const elapsedSec = Number(process.hrtime.bigint() - startNs) / 1_000_000_000;
    if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return '0.001';
    return Math.max(0.001, elapsedSec).toFixed(3);
  } catch {
    return '0.001';
  }
}

function csvCell(val) {
  let s = String(val ?? '');
  // Mitigate spreadsheet formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

function buildCsv(headers, rows) {
  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push(r.map(csvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function createModule(ctx, { Router }) {
  const router = Router();
  const rootRouter = Router();
  const auth = ctx.auth;
  const db = createVehiclesDb(ctx);

  function getActor(res) {
    const u = res.locals?.currentUser || {};
    const first = String(u.first_name || '').trim();
    const last = String(u.last_name || '').trim();
    return {
      username: String(u.username || '').trim(),
      fullName: (`${first} ${last}`).trim() || String(u.username || 'ผู้ใช้งาน').trim(),
      role: String(u.role || 'user').trim(),
      department: String(u.department || u.group_name || '').trim(),
    };
  }

  function buildPerms(role) {
    const isAdmin = role === 'admin';
    const has = (k) => (isAdmin ? true : Boolean(auth?.hasPermission?.(role, k)));
    return {
      view: has('page_vehicles'),
      request: has('vehicles_request'),
      approve: has('vehicles_approve'),
      manageFleet: has('vehicles_manage_fleet'),
      delete: has('vehicles_delete'),
      settings: has('vehicles_manage_settings'),
    };
  }

  function logAudit(res, action, targetId, detail) {
    try {
      const actor = getActor(res);
      ctx.store?.logAudit?.(actor.username, actor.fullName, action, 'vehicles', targetId || null, detail || '');
    } catch {
      /* ignore audit failure */
    }
  }

  function resolveCoreFooterLocals(res) {
    const sys = ctx.store?.getSystemSettings?.() || {};
    const siteBrand = res.locals?.siteBrand || {
      title: sys.site_title || 'ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์ (EDMS)',
      subtitle: sys.site_subtitle || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
      shortSubtitle: sys.site_short_subtitle || 'สนง.ปภ.จังหวัดระยอง',
      logoUrl: sys.logo_url || '/images/logo.webp',
      footerText: sys.footer_text || '© 2569 สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
    };
    return { siteBrand };
  }

  const requireApiAuth = (req, res, next) => {
    if (!res.locals?.currentUser) {
      res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      return;
    }
    next();
  };

  const requirePerm = (permKey) => (req, res, next) => {
    const actor = getActor(res);
    const perms = buildPerms(actor.role);
    if (!perms.view || !perms[permKey]) {
      res.status(403).json({ ok: false, success: false, error: 'คุณไม่มีสิทธิ์ดำเนินการนี้' });
      return;
    }
    next();
  };

  function handleAsync(fn) {
    return async (req, res) => {
      try {
        await fn(req, res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดภายในระบบ';
        res.status(500).json({ ok: false, success: false, error: msg });
      }
    };
  }

  function sendResult(res, result, payloadKey) {
    if (!result.ok) {
      res.status(result.status || 400).json({
        ok: false,
        success: false,
        error: result.error || 'ไม่สามารถบันทึกข้อมูลได้',
        ...(result.conflicts ? { conflicts: result.conflicts } : {}),
      });
      return;
    }
    const body = { ok: true, success: true };
    if (payloadKey && result[payloadKey] !== undefined) body[payloadKey] = result[payloadKey];
    res.json(body);
  }

  // ── Read Endpoints ──
  router.get('/workspace', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const snap = await db.getWorkspaceSnapshot();
    res.json({ ok: true, success: true, ...snap });
  }));

  router.get('/summary', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const summary = await db.getCoreSummary();
    res.json({ ok: true, success: true, summary });
  }));

  router.get('/alerts', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const snap = await db.getWorkspaceSnapshot();
    res.json({ ok: true, success: true, alerts: snap.alerts });
  }));

  // ── Fleet Units ──
  router.post('/units', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const result = await db.saveUnit(req.body || {});
    if (result.ok) logAudit(res, 'VEH_UNIT_CREATE', result.unit.id, `เพิ่มทะเบียนรถ ${result.unit.plateNumber} (${result.unit.province})`);
    sendResult(res, result, 'unit');
  }));

  router.put('/units/:id', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const result = await db.saveUnit(req.body || {}, String(req.params.id || ''));
    if (result.ok) logAudit(res, 'VEH_UNIT_UPDATE', result.unit.id, `แก้ไขทะเบียนรถ ${result.unit.plateNumber} (${result.unit.province})`);
    sendResult(res, result, 'unit');
  }));

  router.delete('/units/:id', requireApiAuth, requirePerm('delete'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.deleteUnit(id);
    if (result.ok) logAudit(res, 'VEH_UNIT_DELETE', id, `ลบยานพาหนะ #${id}`);
    sendResult(res, result);
  }));

  // ── Drivers ──
  router.post('/drivers', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const result = await db.saveDriver(req.body || {});
    if (result.ok) logAudit(res, 'VEH_DRIVER_CREATE', result.driver.id, `เพิ่มพนักงานขับรถ ${result.driver.fullName}`);
    sendResult(res, result, 'driver');
  }));

  router.put('/drivers/:id', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const result = await db.saveDriver(req.body || {}, String(req.params.id || ''));
    if (result.ok) logAudit(res, 'VEH_DRIVER_UPDATE', result.driver.id, `แก้ไขพนักงานขับรถ ${result.driver.fullName}`);
    sendResult(res, result, 'driver');
  }));

  router.delete('/drivers/:id', requireApiAuth, requirePerm('delete'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.deleteDriver(id);
    if (result.ok) logAudit(res, 'VEH_DRIVER_DELETE', id, `ลบพนักงานขับรถ #${id}`);
    sendResult(res, result);
  }));

  // ── Bookings & Workflow ──
  router.post('/bookings', requireApiAuth, requirePerm('request'), handleAsync(async (req, res) => {
    const actor = getActor(res);
    const result = await db.createBooking(req.body || {}, actor);
    if (result.ok) logAudit(res, 'VEH_BOOKING_CREATE', result.booking.id, `ยื่นคำขอใช้รถ ${result.booking.requestNo} ไปยัง ${result.booking.destination}`);
    sendResult(res, result, 'booking');
  }));

  router.put('/bookings/:id', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const perms = buildPerms(actor.role);
    const data = await db.readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบคำขอใช้รถ' });
      return;
    }
    const isOwner = existing.requesterUsername && existing.requesterUsername === actor.username;
    const isManager = perms.approve || perms.manageFleet;
    if (!isManager && !(perms.request && isOwner && existing.status === 'pending')) {
      res.status(403).json({ ok: false, success: false, error: 'คุณสามารถแก้ไขได้เฉพาะคำขอที่ยังรออนุมัติของตนเองเท่านั้น' });
      return;
    }
    const result = await db.updateBooking(id, req.body || {}, { allowAnyStatus: isManager });
    if (result.ok) logAudit(res, 'VEH_BOOKING_UPDATE', id, `แก้ไขคำขอใช้รถ ${result.booking.requestNo}`);
    sendResult(res, result, 'booking');
  }));

  router.post('/bookings/:id/approve', requireApiAuth, requirePerm('approve'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const result = await db.approveBooking(id, req.body || {}, actor);
    if (result.ok) logAudit(res, 'VEH_BOOKING_APPROVE', id, `อนุมัติคำขอใช้รถ ${result.booking.requestNo}`);
    sendResult(res, result, 'booking');
  }));

  router.post('/bookings/:id/reject', requireApiAuth, requirePerm('approve'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const result = await db.rejectBooking(id, req.body || {}, actor);
    if (result.ok) logAudit(res, 'VEH_BOOKING_REJECT', id, `ไม่อนุมัติคำขอใช้รถ ${result.booking.requestNo}`);
    sendResult(res, result, 'booking');
  }));

  router.post('/bookings/:id/cancel', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const perms = buildPerms(actor.role);
    const data = await db.readAll();
    const existing = data.vehicle_bookings.find((b) => b.id === id);
    if (!existing) {
      res.status(404).json({ ok: false, success: false, error: 'ไม่พบคำขอใช้รถ' });
      return;
    }
    const isOwner = existing.requesterUsername && existing.requesterUsername === actor.username;
    const isManager = perms.approve || perms.manageFleet;
    if (!isManager && !(perms.request && isOwner && existing.status === 'pending')) {
      res.status(403).json({ ok: false, success: false, error: 'คุณสามารถยกเลิกได้เฉพาะคำขอที่ยังรออนุมัติของตนเองเท่านั้น' });
      return;
    }
    const result = await db.cancelBooking(id, req.body || {});
    if (result.ok) logAudit(res, 'VEH_BOOKING_CANCEL', id, `ยกเลิกคำขอใช้รถ ${result.booking.requestNo}`);
    sendResult(res, result, 'booking');
  }));

  router.post('/bookings/:id/dispatch', requireApiAuth, requirePerm('approve'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.dispatchBooking(id, req.body || {});
    if (result.ok) logAudit(res, 'VEH_BOOKING_DISPATCH', id, `ปล่อยรถคำขอ ${result.booking.requestNo} (ไมล์ออก ${result.booking.startOdometerKm})`);
    sendResult(res, result, 'booking');
  }));

  router.post('/bookings/:id/return', requireApiAuth, requirePerm('approve'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.returnBooking(id, req.body || {});
    if (result.ok) logAudit(res, 'VEH_BOOKING_RETURN', id, `รับคืนรถคำขอ ${result.booking.requestNo} (ระยะทาง ${result.booking.distanceKm} กม.)`);
    sendResult(res, result, 'booking');
  }));

  router.delete('/bookings/:id', requireApiAuth, requirePerm('delete'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.deleteBooking(id);
    if (result.ok) logAudit(res, 'VEH_BOOKING_DELETE', id, `ลบคำขอใช้รถ #${id}`);
    sendResult(res, result);
  }));

  // ── Fuel Logs ──
  router.post('/fuel', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const actor = getActor(res);
    const result = await db.saveFuelLog(req.body || {}, null, actor.username);
    if (result.ok) logAudit(res, 'VEH_FUEL_CREATE', result.fuelLog.id, `บันทึกเติมเชื้อเพลิง ${result.fuelLog.totalCost} บาท`);
    sendResult(res, result, 'fuelLog');
  }));

  router.put('/fuel/:id', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const result = await db.saveFuelLog(req.body || {}, id, actor.username);
    if (result.ok) logAudit(res, 'VEH_FUEL_UPDATE', id, `แก้ไขบันทึกเชื้อเพลิง #${id}`);
    sendResult(res, result, 'fuelLog');
  }));

  router.delete('/fuel/:id', requireApiAuth, requirePerm('delete'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.deleteFuelLog(id);
    if (result.ok) logAudit(res, 'VEH_FUEL_DELETE', id, `ลบบันทึกเชื้อเพลิง #${id}`);
    sendResult(res, result);
  }));

  // ── Maintenance Logs ──
  router.post('/maintenance', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const actor = getActor(res);
    const result = await db.saveMaintenanceLog(req.body || {}, null, actor.username);
    if (result.ok) logAudit(res, 'VEH_MAINT_CREATE', result.maintenanceLog.id, `บันทึกซ่อมบำรุง ${result.maintenanceLog.title}`);
    sendResult(res, result, 'maintenanceLog');
  }));

  router.put('/maintenance/:id', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const result = await db.saveMaintenanceLog(req.body || {}, id, actor.username);
    if (result.ok) logAudit(res, 'VEH_MAINT_UPDATE', id, `แก้ไขบันทึกซ่อมบำรุง #${id}`);
    sendResult(res, result, 'maintenanceLog');
  }));

  router.delete('/maintenance/:id', requireApiAuth, requirePerm('delete'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.deleteMaintenanceLog(id);
    if (result.ok) logAudit(res, 'VEH_MAINT_DELETE', id, `ลบบันทึกซ่อมบำรุง #${id}`);
    sendResult(res, result);
  }));

  // ── Vehicle Condition Inspections & Report ──
  const ALLOWED_INSP_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  const ALLOWED_INSP_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

  const runInspectionUpload = (req, res, next) => {
    if (!ctx.multer || !ctx.uploads) {
      res.status(501).json({ ok: false, success: false, error: 'ระบบอัปโหลดไฟล์ยังไม่พร้อมใช้งาน' });
      return;
    }
    const storage = ctx.multer.diskStorage({
      destination: (_req, _file, cb) => {
        try {
          const dir = ctx.uploads.ensureUploadSubdir('vehicles', 'inspection');
          cb(null, dir);
        } catch (err) {
          cb(err);
        }
      },
      filename: (_req, file, cb) => {
        try {
          const name = ctx.uploads.sanitizeUploadFilename(file.originalname || 'inspection.jpg', 'insp_');
          cb(null, name);
        } catch (err) {
          cb(err);
        }
      },
    });
    const uploader = ctx.multer({
      storage,
      limits: { fileSize: 8 * 1024 * 1024, files: 6 },
      fileFilter: (_req, file, cb) => {
        const mime = String(file.mimetype || '').toLowerCase();
        const ext = path.extname(String(file.originalname || '')).toLowerCase();
        if (!ALLOWED_INSP_MIME.has(mime) || !ALLOWED_INSP_EXT.has(ext)) {
          cb(new Error('อนุญาตเฉพาะไฟล์ภาพ JPG, PNG, WebP หรือ GIF เท่านั้น'));
          return;
        }
        cb(null, true);
      },
    }).any();

    uploader(req, res, (err) => {
      if (err) {
        res.status(400).json({ ok: false, success: false, error: err.message || 'ไม่สามารถอัปโหลดรูปภาพได้' });
        return;
      }
      next();
    });
  };

  router.post('/inspections/upload', requireApiAuth, requirePerm('manageFleet'), runInspectionUpload, handleAsync(async (req, res) => {
    const rawFiles = Array.isArray(req.files) ? req.files : [];
    if (!rawFiles.length) {
      res.status(400).json({ ok: false, success: false, error: 'กรุณาเลือกรูปภาพอย่างน้อย 1 ไฟล์' });
      return;
    }
    const files = rawFiles.slice(0, 6).map((f) => {
      const rel = ctx.uploads.toRelativeUploadPath(f.path);
      const url = ctx.uploads.getUploadUrl(rel);
      return {
        url,
        name: ctx.uploads.decodeUploadedFilename?.(f.originalname) || f.originalname || path.basename(f.path),
        size: Number(f.size || 0),
      };
    });
    logAudit(res, 'VEH_INSPECTION_UPLOAD', 'upload', `อัปโหลดภาพถ่ายประกอบการตรวจสภาพรถ ${files.length} ไฟล์`);
    res.json({ ok: true, success: true, files });
  }));

  router.get('/inspections/report', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const report = await db.getInspectionReport(req.query || {});
    res.json({ ok: true, success: true, report });
  }));

  router.post('/inspections', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const actor = getActor(res);
    const result = await db.saveInspection(req.body || {}, null, actor.username);
    if (result.ok) {
      logAudit(res, 'VEH_INSPECTION_CREATE', result.inspection.id, `บันทึกตรวจสภาพรถ ${result.inspection.inspectionNo} (${INSPECTION_RESULTS[result.inspection.overallResult] || result.inspection.overallResult})`);
    }
    sendResult(res, result, 'inspection');
  }));

  router.put('/inspections/:id', requireApiAuth, requirePerm('manageFleet'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const actor = getActor(res);
    const result = await db.saveInspection(req.body || {}, id, actor.username);
    if (result.ok) {
      logAudit(res, 'VEH_INSPECTION_UPDATE', id, `แก้ไขรายงานตรวจสภาพรถ ${result.inspection.inspectionNo}`);
    }
    sendResult(res, result, 'inspection');
  }));

  router.delete('/inspections/:id', requireApiAuth, requirePerm('delete'), handleAsync(async (req, res) => {
    const id = String(req.params.id || '');
    const result = await db.deleteInspection(id);
    if (result.ok) logAudit(res, 'VEH_INSPECTION_DELETE', id, `ลบรายงานตรวจสภาพรถ #${id}`);
    sendResult(res, result);
  }));

  // ── Settings ──
  router.put('/settings', requireApiAuth, requirePerm('settings'), handleAsync(async (req, res) => {
    const result = await db.saveSettings(req.body || {});
    if (result.ok) logAudit(res, 'VEH_SETTINGS_UPDATE', 'settings', 'บันทึกการตั้งค่าระบบบริหารจัดการยานพาหนะ');
    sendResult(res, result, 'settings');
  }));

  // ── CSV Exports (formula-injection protected) ──
  router.get('/export/csv', requireApiAuth, requirePerm('view'), handleAsync(async (req, res) => {
    const type = String(req.query?.type || 'bookings').toLowerCase();
    const data = await db.readAll();
    const unitMap = new Map(data.vehicle_units.map((u) => [u.id, `${u.plateNumber} (${u.province})`]));
    const drvMap = new Map(data.vehicle_drivers.map((d) => [d.id, d.fullName]));

    let filename = 'vehicles-export.csv';
    let csv = '';

    const unitNumMap = new Map(data.vehicle_units.map((u) => [u.id, u.vehicleNumber || '']));

    if (type === 'fleet') {
      filename = 'vehicles-fleet.csv';
      csv = buildCsv(
        ['หมายเลขประจำรถ', 'ทะเบียน', 'จังหวัด', 'ยี่ห้อ', 'รุ่น', 'ประเภท', 'เชื้อเพลิง', 'ที่นั่ง', 'เลขไมล์', 'เช็กระยะถัดไป', 'พ.ร.บ.หมดอายุ', 'ภาษีหมดอายุ', 'ประกันหมดอายุ', 'สถานะ', 'หน่วยงาน'],
        data.vehicle_units.map((u) => [
          u.vehicleNumber || '', u.plateNumber, u.province, u.brand, u.model, VEHICLE_TYPES[u.vehicleType] || u.vehicleType,
          FUEL_TYPES[u.fuelType] || u.fuelType, u.seats, u.odometerKm, u.nextServiceKm,
          u.prbExpiresAt || '', u.taxExpiresAt || '', u.insuranceExpiresAt || '',
          VEHICLE_STATUSES[u.status] || u.status, u.department || '',
        ])
      );
    } else if (type === 'fuel') {
      filename = 'vehicles-fuel-logs.csv';
      csv = buildCsv(
        ['วันที่', 'รถราชการ', 'ประเภทเชื้อเพลิง', 'ปริมาณ(ลิตร)', 'ราคาต่อลิตร', 'รวมเงิน(บาท)', 'เลขไมล์', 'สถานีบริการ', 'เลขที่ใบเสร็จ', 'ผู้ขับขี่', 'หมายเหตุ'],
        data.vehicle_fuel_logs.map((f) => [
          f.logDate, unitMap.get(f.vehicleId) || f.vehicleId, FUEL_TYPES[f.fuelType] || f.fuelType,
          f.liters, f.pricePerLiter, f.totalCost, f.odometerKm, f.station || '', f.receiptNo || '',
          f.driverName || '', f.notes || '',
        ])
      );
    } else if (type === 'maintenance') {
      filename = 'vehicles-maintenance-logs.csv';
      csv = buildCsv(
        ['วันที่', 'รถราชการ', 'ประเภทงาน', 'หัวข้อ', 'ผู้ให้บริการ/อู่', 'เลขไมล์', 'ค่าใช้จ่าย(บาท)', 'เช็กระยะถัดไป(กม.)', 'นัดครั้งถัดไป', 'สถานะ'],
        data.vehicle_maintenance_logs.map((m) => [
          m.serviceDate, unitMap.get(m.vehicleId) || m.vehicleId, SERVICE_TYPES[m.serviceType] || m.serviceType,
          m.title, m.vendor || '', m.odometerKm, m.cost, m.nextServiceKm ?? '', m.nextServiceDate || '',
          MAINTENANCE_STATUSES[m.status] || m.status,
        ])
      );
    } else if (type === 'inspections') {
      filename = 'vehicles-inspections-report.csv';
      const report = await db.getInspectionReport(req.query || {});
      csv = buildCsv(
        ['เลขที่ใบตรวจ', 'รหัสแบบฟอร์ม', 'วันที่ตรวจ', 'หมายเลขประจำรถ', 'ทะเบียนรถราชการ', 'ประเภทการตรวจ', 'พขร.ผู้รายงาน', 'ผู้ตรวจสอบ/รับรอง', 'เลขไมล์(กม.)', 'ระดับน้ำมันเชื้อเพลิง', 'ผลการประเมิน', 'ปกติ/ผ่าน', 'ไม่ปกติ/ต้องแก้ไข', 'สรุป/ข้อบกพร่องที่พบ', 'ข้อเสนอแนะ', 'นัดตรวจครั้งถัดไป'],
        report.items.map((ins) => [
          ins.inspectionNo,
          ins.formNumber || ins.results?.form_number || 'FM-DPM-PPO-001 | Rev.00',
          ins.inspectionDate,
          unitNumMap.get(ins.vehicleId) || '',
          unitMap.get(ins.vehicleId) || ins.vehicleId,
          INSPECTION_TYPES[ins.inspectionType] || ins.inspectionType,
          ins.driverName || ins.results?.driver_name || '',
          ins.verifierName || ins.acknowledgedBy || ins.inspectorName || '',
          ins.odometerKm,
          FUEL_LEVEL_OPTIONS[ins.fuelLevel || ins.results?.['17_fuel']?.level] || (ins.fuelLevel || ''),
          INSPECTION_RESULTS[ins.overallResult] || ins.overallResult,
          `${ins.passCount}/${ins.applicableCount}`,
          ins.failCount + ins.fairCount,
          ins.summaryNote || ins.results?.['21_others']?.note || '',
          ins.recommendation || '',
          ins.nextInspectionDate || '',
        ])
      );
    } else {
      filename = 'vehicles-bookings.csv';
      csv = buildCsv(
        ['เลขที่คำขอ', 'ผู้ขอใช้รถ', 'หน่วยงาน', 'วัตถุประสงค์', 'ปลายทาง', 'ผู้โดยสาร', 'ออกเดินทาง', 'กลับถึง', 'รถราชการ', 'พนักงานขับรถ', 'สถานะ', 'ไมล์ออก', 'ไมล์กลับ', 'ระยะทาง(กม.)'],
        data.vehicle_bookings.map((b) => [
          b.requestNo, b.requesterName, b.department || '', b.purpose, b.destination, b.passengers,
          b.startAt, b.endAt, unitMap.get(b.vehicleId) || '', drvMap.get(b.driverId) || '',
          BOOKING_STATUSES[b.status] || b.status, b.startOdometerKm ?? '', b.endOdometerKm ?? '', b.distanceKm ?? '',
        ])
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  }));

  // ── SSR Workspace Pages (/vehicles & /m_vehicles) ──
  const renderWorkspace = (expectedDevice) => async (req, res) => {
    const startNs = process.hrtime.bigint();
    try {
      const actor = getActor(res);
      const perms = buildPerms(actor.role);
      if (!perms.view) {
        res.status(403).render('error', {
          message: 'คุณไม่มีสิทธิ์เข้าใช้งานระบบบริหารจัดการยานพาหนะ',
          isMobile: expectedDevice === 'mobile',
        });
        return;
      }
      const pairedPath = expectedDevice === 'mobile' ? '/vehicles' : '/m_vehicles';
      if (auth.redirectIfWrongDevice(req, res, expectedDevice, pairedPath)) return;

      const rawTab = String(req.query?.tab || 'overview').toLowerCase();
      const allowedTabs = perms.settings
        ? ['overview', 'bookings', 'calendar', 'fleet', 'drivers', 'fuel', 'maintenance', 'inspections', 'settings']
        : ['overview', 'bookings', 'calendar', 'fleet', 'drivers', 'fuel', 'maintenance', 'inspections'];
      const initialTab = allowedTabs.includes(rawTab) ? rawTab : 'overview';

      const snap = await db.getWorkspaceSnapshot();
      const coreData = ctx.store?.getData?.() || {};
      const departments = (Array.isArray(coreData.group_options) ? coreData.group_options : [])
        .map((g) => String(g?.name || g?.group_name || '').trim())
        .filter(Boolean);

      const footerLocals = resolveCoreFooterLocals(res);
      await ctx.renderModuleView(req, res, 'vehicles', {
        isMobile: expectedDevice === 'mobile',
        activeNav: 'module_vehicles',
        activeSubsystem: 'vehicles',
        pageTitle: 'ระบบบริหารจัดการยานพาหนะ',
        pageIcon: 'bi-truck',
        initialTab,
        currentActorJson: serializeInlineJson(actor),
        vehPerms: perms,
        vehPermsJson: serializeInlineJson(perms),
        departmentsJson: serializeInlineJson(departments),
        workspaceJson: serializeInlineJson(snap),
        labelsJson: serializeInlineJson({
          vehicleTypes: VEHICLE_TYPES,
          fuelTypes: FUEL_TYPES,
          vehicleStatuses: VEHICLE_STATUSES,
          driverStatuses: DRIVER_STATUSES,
          licenseTypes: LICENSE_TYPES,
          bookingStatuses: BOOKING_STATUSES,
          serviceTypes: SERVICE_TYPES,
          maintenanceStatuses: MAINTENANCE_STATUSES,
          inspectionTypes: INSPECTION_TYPES,
          inspectionResults: INSPECTION_RESULTS,
          checklistStatuses: CHECKLIST_ITEM_STATUSES,
          fuelLevels: FUEL_LEVEL_OPTIONS,
          dailyInspectionItems: DAILY_INSPECTION_ITEMS,
          defaultInspectionItems: DEFAULT_INSPECTION_ITEMS,
        }),
        ...footerLocals,
        generationTime: formatGenerationTime(startNs),
      });
    } catch (err) {
      res.status(500).render('error', {
        message: err instanceof Error ? err.message : 'ไม่สามารถเปิดหน้าระบบบริหารจัดการยานพาหนะได้',
        isMobile: expectedDevice === 'mobile',
      });
    }
  };

  router.get('/health', (_req, res) => {
    res.json({ ok: true, module: 'vehicles', version: '1.2.0' });
  });

  rootRouter.use('/api/vehicles', router);
  rootRouter.get('/vehicles', auth.requireAuth, renderWorkspace('desktop'));
  rootRouter.get('/m_vehicles', auth.requireAuth, renderWorkspace('mobile'));

  return {
    router,
    rootRouter,
    getCoreSummary: db.getCoreSummary,
    databaseHooks: {
      ensureSchema: () => db.ensureSchema({ bypassCircuitBreaker: true }),
      exportSnapshot: db.exportSnapshot,
      restoreDatabase: db.restoreDatabase,
      purgeDatabase: db.purgeDatabase,
    },
    healthCheck: () => ({
      ok: true,
      detail: 'ระบบบริหารจัดการยานพาหนะ v1.2.0 active (/vehicles)',
    }),
  };
}
