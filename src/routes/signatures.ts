import { Router, Request, Response } from 'express';
import { store } from '../db/store.ts';
import {
  hasPermission,
  isEffectiveMobile,
  requireAuth,
} from '../middleware/auth.ts';
import {
  createElectronicSignature,
  deleteElectronicSignature,
  getElectronicSignatureById,
  getElectronicSignatureSummary,
  getSignatureImageFile,
  listElectronicSignatures,
  listPersonnelOptionsForSignatures,
  resolveSignatureDataUriById,
  updateElectronicSignature,
} from '../services/electronicSignatureService.ts';

const router = Router();

function requireLoggedInApi(req: Request, res: Response): boolean {
  if (!req.session?.logged_in || !res.locals.currentUser) {
    res.status(401).json({ ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    return false;
  }
  return true;
}

function canReadSignatures(user: any): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  // All authenticated staff with signatures page access OR module settings/admin roles can read signatures
  return Boolean(
    hasPermission(user.role, 'page_signatures') ||
    hasPermission(user.role, 'manage_signatures') ||
    hasPermission(user.role, 'surveys_manage_settings') ||
    hasPermission(user.role, 'manage_persons') ||
    hasPermission(user.role, 'page_persons')
  );
}

function canManageSignatures(user: any): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(hasPermission(user.role, 'manage_signatures'));
}

// ── EDMS Core Page: คลังลายเซ็นอิเล็กทรอนิกส์ ──
router.get(['/signatures', '/m_signatures'], requireAuth, async (req: Request, res: Response) => {
  const user = res.locals.currentUser;
  if (!canReadSignatures(user)) {
    res.status(403).render('error', {
      message: 'คุณไม่มีสิทธิ์เข้าถึงคลังลายเซ็นอิเล็กทรอนิกส์',
    });
    return;
  }
  const [signatures, personnelOptions, summary] = await Promise.all([
    listElectronicSignatures({}),
    listPersonnelOptionsForSignatures(),
    getElectronicSignatureSummary(),
  ]);
  res.render('signatures', {
    isMobile: isEffectiveMobile(req) || req.path === '/m_signatures',
    signatures,
    personnelOptions,
    summary,
    canManageSignatures: canManageSignatures(user),
    signaturesJson: JSON.stringify(signatures).replace(/</g, '\\u003c'),
    personnelJson: JSON.stringify(personnelOptions).replace(/</g, '\\u003c'),
  });
});

// ── Cross-Module APIs (Reusable by all EDMS Modules) ──

router.get('/api/signatures/personnel', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  if (!canReadSignatures(res.locals.currentUser)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์ดูรายชื่อบุคลากรในคลังลายเซ็น' });
    return;
  }
  try {
    const items = await listPersonnelOptionsForSignatures();
    res.json({ ok: true, success: true, data: items });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อบุคลากรได้' });
  }
});

router.get('/api/signatures/summary', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  if (!canReadSignatures(res.locals.currentUser)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เข้าถึงข้อมูลคลังลายเซ็น' });
    return;
  }
  try {
    const summary = await getElectronicSignatureSummary();
    res.json({ ok: true, success: true, data: summary });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสรุปได้' });
  }
});

router.get('/api/signatures/by-personnel/:key', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  if (!canReadSignatures(res.locals.currentUser)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เข้าถึงคลังลายเซ็น' });
    return;
  }
  try {
    const key = String(req.params.key || '').trim();
    const activeOnly = String(req.query.activeOnly ?? '1') !== '0';
    const items = await listElectronicSignatures({ personnelKey: key, activeOnly });
    res.json({ ok: true, success: true, data: items });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด' });
  }
});

router.get('/api/signatures', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  if (!canReadSignatures(res.locals.currentUser)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เข้าถึงคลังลายเซ็น' });
    return;
  }
  try {
    const activeOnly = String(req.query.activeOnly || '') === '1';
    const personnelKey = String(req.query.personnelKey || '').trim();
    const search = String(req.query.q || '').trim();
    const items = await listElectronicSignatures({
      activeOnly,
      personnelKey: personnelKey || undefined,
      search: search || undefined,
    });
    res.json({ ok: true, success: true, data: items });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถโหลดคลังลายเซ็นได้' });
  }
});

router.get('/api/signatures/:id/image', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  if (!canReadSignatures(res.locals.currentUser)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เข้าถึงไฟล์ลายเซ็น' });
    return;
  }
  try {
    const file = await getSignatureImageFile(String(req.params.id || ''));
    if (!file) {
      res.status(404).send('Signature image not found');
      return;
    }
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.sendFile(file.filePath);
  } catch {
    res.status(500).send('Unable to load signature image');
  }
});

router.get('/api/signatures/:id', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  if (!canReadSignatures(res.locals.currentUser)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เข้าถึงคลังลายเซ็น' });
    return;
  }
  try {
    const id = String(req.params.id || '').trim();
    if (String(req.query.inline || '') === '1') {
      const resolved = await resolveSignatureDataUriById(id, { activeOnly: false });
      if (!resolved) {
        res.status(404).json({ ok: false, error: 'ไม่พบลายเซ็นที่ระบุ' });
        return;
      }
      res.json({ ok: true, success: true, data: resolved });
      return;
    }
    const item = await getElectronicSignatureById(id);
    if (!item) {
      res.status(404).json({ ok: false, error: 'ไม่พบลายเซ็นที่ระบุ' });
      return;
    }
    res.json({ ok: true, success: true, data: item });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด' });
  }
});

router.post('/api/signatures', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  const user = res.locals.currentUser;
  if (!canManageSignatures(user)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์เพิ่มลายเซ็นในคลังกลาง' });
    return;
  }
  try {
    const body = req.body || {};
    const created = await createElectronicSignature({
      personnelKey: body.personnelKey,
      personnelSource: body.personnelSource,
      personnelId: body.personnelId,
      personnelName: body.personnelName,
      position: body.position,
      department: body.department,
      label: body.label,
      imageDataUrl: body.imageDataUrl,
      isDefault: body.isDefault,
      isActive: body.isActive,
      actor: String(user.username || 'admin'),
    });
    store.logAudit(
      String(user.username || 'admin'),
      String(user.full_name || user.name || user.username || 'admin'),
      'SIGNATURE_CREATE',
      'electronic_signature',
      created.id,
      `เพิ่มลายเซ็นอิเล็กทรอนิกส์: ${created.personnelName} (${created.label})`
    );
    res.status(201).json({ ok: true, success: true, data: created });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกลายเซ็นได้' });
  }
});

router.put('/api/signatures/:id', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  const user = res.locals.currentUser;
  if (!canManageSignatures(user)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์แก้ไขลายเซ็นในคลังกลาง' });
    return;
  }
  try {
    const body = req.body || {};
    const updated = await updateElectronicSignature(String(req.params.id || ''), {
      personnelKey: body.personnelKey,
      personnelName: body.personnelName,
      position: body.position,
      department: body.department,
      label: body.label,
      imageDataUrl: body.imageDataUrl,
      isDefault: body.isDefault,
      isActive: body.isActive,
      actor: String(user.username || 'admin'),
    });
    store.logAudit(
      String(user.username || 'admin'),
      String(user.full_name || user.name || user.username || 'admin'),
      'SIGNATURE_UPDATE',
      'electronic_signature',
      updated.id,
      `แก้ไขลายเซ็นอิเล็กทรอนิกส์: ${updated.personnelName} (${updated.label})`
    );
    res.json({ ok: true, success: true, data: updated });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไขลายเซ็นได้' });
  }
});

router.delete('/api/signatures/:id', async (req: Request, res: Response) => {
  if (!requireLoggedInApi(req, res)) return;
  const user = res.locals.currentUser;
  if (!canManageSignatures(user)) {
    res.status(403).json({ ok: false, error: 'คุณไม่มีสิทธิ์ลบลายเซ็นในคลังกลาง' });
    return;
  }
  try {
    const removed = await deleteElectronicSignature(String(req.params.id || ''));
    if (!removed) {
      res.status(404).json({ ok: false, error: 'ไม่พบลายเซ็นที่ต้องการลบ' });
      return;
    }
    store.logAudit(
      String(user.username || 'admin'),
      String(user.full_name || user.name || user.username || 'admin'),
      'SIGNATURE_DELETE',
      'electronic_signature',
      removed.id,
      `ลบลายเซ็นอิเล็กทรอนิกส์: ${removed.personnelName} (${removed.label})`
    );
    res.json({ ok: true, success: true, data: removed });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'ไม่สามารถลบลายเซ็นได้' });
  }
});

export default router;
