import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { store } from '../db/store.ts';
import { isMysqlConfigured, openMysqlConnection } from '../db/mysqlSync.ts';
import { isCollectivePersonName } from '../utils/personnelGroups.ts';
import { formatDateTimeSQL, getBangkokNow } from '../utils/thai.ts';

export interface ElectronicSignatureRecord {
  id: string;
  personnelKey: string;
  personnelSource: 'person' | 'user' | 'custom';
  personnelId: string;
  personnelName: string;
  position: string;
  department: string;
  label: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  isDefault: boolean;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ElectronicSignatureView extends ElectronicSignatureRecord {
  imageUrl: string;
}

export interface ResolvedSignaturePayload {
  id: string;
  personnelKey: string;
  personnelName: string;
  position: string;
  department: string;
  label: string;
  mimeType: string;
  imageUrl: string;
  dataUri: string;
}

export interface SignaturePersonnelOption {
  key: string;
  source: 'person' | 'user';
  id: string;
  name: string;
  position: string;
  department: string;
  isTransferred: boolean;
  signatureCount: number;
  defaultSignatureId: string;
}

const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024; // 2 MB
const SAFE_ID_RX = /^[a-zA-Z0-9_-]{4,80}$/;
const SAFE_FILENAME_RX = /^sig_[a-zA-Z0-9_-]+\.(png|jpg|webp|gif)$/;

const appRoot = process.cwd();
const uploadsDir = path.resolve(appRoot, 'uploads');
const signaturesDir = path.resolve(uploadsDir, 'signatures');
const localStorePath = path.resolve(uploadsDir, 'electronic_signatures_store.json');

let mysqlSchemaEnsured = false;

function ensureStorageDirs(): void {
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  if (!fs.existsSync(signaturesDir)) fs.mkdirSync(signaturesDir, { recursive: true });
}

function nowIso(): string {
  return formatDateTimeSQL(getBangkokNow());
}

function resolveConfinedSignatureFile(filename: string): string | null {
  const clean = String(filename || '').trim();
  if (!SAFE_FILENAME_RX.test(clean)) return null;
  const resolved = path.resolve(signaturesDir, clean);
  if (!resolved.startsWith(signaturesDir + path.sep)) return null;
  return resolved;
}

function detectImageTypeByMagic(buf: Buffer): { mime: string; ext: 'png' | 'jpg' | 'webp' | 'gif' } | null {
  if (!buf || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // GIF: GIF87a or GIF89a
  const gifHead = buf.subarray(0, 6).toString('ascii');
  if (gifHead === 'GIF87a' || gifHead === 'GIF89a') {
    return { mime: 'image/gif', ext: 'gif' };
  }
  // WEBP: RIFF....WEBP
  const riff = buf.subarray(0, 4).toString('ascii');
  const webp = buf.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function parseSignatureDataInput(rawDataUrl: unknown): { buffer: Buffer; mimeType: string; ext: 'png' | 'jpg' | 'webp' | 'gif' } {
  const raw = String(rawDataUrl || '').trim();
  if (!raw) throw new Error('กรุณาเลือกรูปภาพหรือวาดลายเซ็น');
  const match = raw.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error('รูปแบบไฟล์ลายเซ็นไม่ถูกต้อง (รองรับ PNG, JPG, WEBP, GIF เท่านั้น)');
  }
  const base64Clean = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Clean, 'base64');
  if (!buffer.length) {
    throw new Error('ไฟล์ภาพลายเซ็นว่างเปล่า');
  }
  if (buffer.length > MAX_SIGNATURE_BYTES) {
    throw new Error('ขนาดไฟล์ลายเซ็นต้องไม่เกิน 2 MB');
  }
  const detected = detectImageTypeByMagic(buffer);
  if (!detected) {
    throw new Error('เนื้อหาไฟล์ไม่ใช่รูปภาพ PNG, JPG, WEBP หรือ GIF ที่ถูกต้อง');
  }
  return { buffer, mimeType: detected.mime, ext: detected.ext };
}

function saveSignatureBuffer(buffer: Buffer, ext: 'png' | 'jpg' | 'webp' | 'gif'): string {
  ensureStorageDirs();
  const filename = `sig_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const filePath = resolveConfinedSignatureFile(filename);
  if (!filePath) throw new Error('ไม่สามารถสร้างชื่อไฟล์ลายเซ็นได้อย่างปลอดภัย');
  fs.writeFileSync(filePath, buffer);
  return filename;
}

function removeSignatureFileQuietly(filename: string): void {
  const filePath = resolveConfinedSignatureFile(filename);
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function readLocalRecords(): ElectronicSignatureRecord[] {
  ensureStorageDirs();
  if (!fs.existsSync(localStorePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(localStorePath, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeRecord).filter((r): r is ElectronicSignatureRecord => Boolean(r));
  } catch {
    return [];
  }
}

function writeLocalRecords(records: ElectronicSignatureRecord[]): void {
  ensureStorageDirs();
  const tmpPath = `${localStorePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(records, null, 2), 'utf8');
  fs.renameSync(tmpPath, localStorePath);
}

function normalizeRecord(raw: any): ElectronicSignatureRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  const filename = String(raw.filename || '').trim();
  if (!SAFE_ID_RX.test(id) || !SAFE_FILENAME_RX.test(filename)) return null;
  const srcRaw = String(raw.personnelSource ?? raw.personnel_source ?? 'person').trim().toLowerCase();
  const personnelSource: 'person' | 'user' | 'custom' =
    srcRaw === 'user' ? 'user' : srcRaw === 'custom' ? 'custom' : 'person';
  return {
    id,
    personnelKey: String(raw.personnelKey ?? raw.personnel_key ?? '').trim().slice(0, 120),
    personnelSource,
    personnelId: String(raw.personnelId ?? raw.personnel_id ?? '').trim().slice(0, 80),
    personnelName: String(raw.personnelName ?? raw.personnel_name ?? '').trim().slice(0, 160),
    position: String(raw.position ?? '').trim().slice(0, 180),
    department: String(raw.department ?? '').trim().slice(0, 180),
    label: String(raw.label ?? '').trim().slice(0, 120),
    filename,
    mimeType: String(raw.mimeType ?? raw.mime_type ?? 'image/png').trim().slice(0, 60),
    byteSize: Number(raw.byteSize ?? raw.byte_size ?? 0) || 0,
    isDefault: Boolean(Number(raw.isDefault ?? raw.is_default ?? 0) || raw.isDefault === true),
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : (raw.is_active !== undefined ? Boolean(Number(raw.is_active)) : true),
    createdBy: String(raw.createdBy ?? raw.created_by ?? '').trim().slice(0, 80),
    updatedBy: String(raw.updatedBy ?? raw.updated_by ?? '').trim().slice(0, 80),
    createdAt: String(raw.createdAt ?? raw.created_at ?? '').trim(),
    updatedAt: String(raw.updatedAt ?? raw.updated_at ?? '').trim(),
  };
}

function toView(rec: ElectronicSignatureRecord): ElectronicSignatureView {
  return {
    ...rec,
    imageUrl: `/api/signatures/${encodeURIComponent(rec.id)}/image`,
  };
}

async function ensureMysqlTable(): Promise<boolean> {
  if (!isMysqlConfigured()) return false;
  if (mysqlSchemaEnsured) return true;
  let conn: any = null;
  try {
    conn = await openMysqlConnection();
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS electronic_signatures (
        id VARCHAR(80) NOT NULL PRIMARY KEY,
        personnel_key VARCHAR(120) NOT NULL DEFAULT '',
        personnel_source VARCHAR(20) NOT NULL DEFAULT 'person',
        personnel_id VARCHAR(80) NOT NULL DEFAULT '',
        personnel_name VARCHAR(160) NOT NULL DEFAULT '',
        position VARCHAR(180) NOT NULL DEFAULT '',
        department VARCHAR(180) NOT NULL DEFAULT '',
        label VARCHAR(120) NOT NULL DEFAULT '',
        filename VARCHAR(180) NOT NULL,
        mime_type VARCHAR(60) NOT NULL DEFAULT 'image/png',
        byte_size INT NOT NULL DEFAULT 0,
        is_default TINYINT(1) NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_by VARCHAR(80) NOT NULL DEFAULT '',
        updated_by VARCHAR(80) NOT NULL DEFAULT '',
        created_at VARCHAR(40) NOT NULL DEFAULT '',
        updated_at VARCHAR(40) NOT NULL DEFAULT '',
        INDEX idx_es_personnel_key (personnel_key),
        INDEX idx_es_personnel_name (personnel_name),
        INDEX idx_es_active_default (is_active, is_default)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    mysqlSchemaEnsured = true;
    return true;
  } catch (err) {
    console.error('[ElectronicSignatures] MySQL ensure failed, using local JSON fallback:', err instanceof Error ? err.message : err);
    return false;
  } finally {
    if (conn) await conn.end().catch(() => undefined);
  }
}

async function readAllRecords(): Promise<ElectronicSignatureRecord[]> {
  if (await ensureMysqlTable()) {
    let conn: any = null;
    try {
      conn = await openMysqlConnection();
      const [rows] = await conn.execute('SELECT * FROM electronic_signatures ORDER BY is_default DESC, updated_at DESC, created_at DESC');
      const list = Array.isArray(rows)
        ? rows.map(normalizeRecord).filter((r): r is ElectronicSignatureRecord => Boolean(r))
        : [];
      return list;
    } catch (err) {
      console.error('[ElectronicSignatures] MySQL read failed, falling back to local JSON:', err instanceof Error ? err.message : err);
    } finally {
      if (conn) await conn.end().catch(() => undefined);
    }
  }
  const list = readLocalRecords();
  return list.sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    return String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt));
  });
}

async function insertRecord(rec: ElectronicSignatureRecord): Promise<void> {
  if (await ensureMysqlTable()) {
    let conn: any = null;
    try {
      conn = await openMysqlConnection();
      if (rec.isDefault && rec.personnelKey) {
        await conn.execute('UPDATE electronic_signatures SET is_default = 0 WHERE personnel_key = ?', [rec.personnelKey]);
      }
      await conn.execute(
        `INSERT INTO electronic_signatures
          (id, personnel_key, personnel_source, personnel_id, personnel_name, position, department, label, filename, mime_type, byte_size, is_default, is_active, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          rec.id, rec.personnelKey, rec.personnelSource, rec.personnelId, rec.personnelName,
          rec.position, rec.department, rec.label, rec.filename, rec.mimeType, rec.byteSize,
          rec.isDefault ? 1 : 0, rec.isActive ? 1 : 0, rec.createdBy, rec.updatedBy, rec.createdAt, rec.updatedAt,
        ]
      );
      return;
    } finally {
      if (conn) await conn.end().catch(() => undefined);
    }
  }
  const list = readLocalRecords();
  if (rec.isDefault && rec.personnelKey) {
    for (const item of list) {
      if (item.personnelKey === rec.personnelKey) item.isDefault = false;
    }
  }
  list.unshift(rec);
  writeLocalRecords(list);
}

async function updateRecordRow(rec: ElectronicSignatureRecord): Promise<void> {
  if (await ensureMysqlTable()) {
    let conn: any = null;
    try {
      conn = await openMysqlConnection();
      if (rec.isDefault && rec.personnelKey) {
        await conn.execute('UPDATE electronic_signatures SET is_default = 0 WHERE personnel_key = ? AND id <> ?', [rec.personnelKey, rec.id]);
      }
      await conn.execute(
        `UPDATE electronic_signatures
         SET personnel_key = ?, personnel_source = ?, personnel_id = ?, personnel_name = ?,
             position = ?, department = ?, label = ?, filename = ?, mime_type = ?, byte_size = ?,
             is_default = ?, is_active = ?, updated_by = ?, updated_at = ?
         WHERE id = ?`,
        [
          rec.personnelKey, rec.personnelSource, rec.personnelId, rec.personnelName,
          rec.position, rec.department, rec.label, rec.filename, rec.mimeType, rec.byteSize,
          rec.isDefault ? 1 : 0, rec.isActive ? 1 : 0, rec.updatedBy, rec.updatedAt, rec.id,
        ]
      );
      return;
    } finally {
      if (conn) await conn.end().catch(() => undefined);
    }
  }
  const list = readLocalRecords();
  const idx = list.findIndex((item) => item.id === rec.id);
  if (idx === -1) throw new Error('ไม่พบรายการลายเซ็นที่ต้องการแก้ไข');
  if (rec.isDefault && rec.personnelKey) {
    for (const item of list) {
      if (item.personnelKey === rec.personnelKey && item.id !== rec.id) item.isDefault = false;
    }
  }
  list[idx] = rec;
  writeLocalRecords(list);
}

async function deleteRecordRow(id: string): Promise<ElectronicSignatureRecord | null> {
  if (await ensureMysqlTable()) {
    let conn: any = null;
    try {
      conn = await openMysqlConnection();
      const [rows] = await conn.execute('SELECT * FROM electronic_signatures WHERE id = ? LIMIT 1', [id]);
      const found = Array.isArray(rows) && rows[0] ? normalizeRecord(rows[0]) : null;
      if (!found) return null;
      await conn.execute('DELETE FROM electronic_signatures WHERE id = ?', [id]);
      return found;
    } finally {
      if (conn) await conn.end().catch(() => undefined);
    }
  }
  const list = readLocalRecords();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  const [removed] = list.splice(idx, 1);
  writeLocalRecords(list);
  return removed;
}

export async function listElectronicSignatures(opts: {
  activeOnly?: boolean;
  personnelKey?: string;
  search?: string;
} = {}): Promise<ElectronicSignatureView[]> {
  let list = await readAllRecords();
  if (opts.activeOnly) list = list.filter((r) => r.isActive);
  if (opts.personnelKey) {
    const pk = String(opts.personnelKey).trim();
    list = list.filter((r) => r.personnelKey === pk || r.personnelId === pk);
  }
  if (opts.search) {
    const q = String(opts.search).trim().toLowerCase();
    if (q) {
      list = list.filter((r) =>
        `${r.personnelName} ${r.position} ${r.department} ${r.label}`.toLowerCase().includes(q)
      );
    }
  }
  return list.map(toView);
}

export async function getElectronicSignatureById(id: string): Promise<ElectronicSignatureView | null> {
  const cleanId = String(id || '').trim();
  if (!SAFE_ID_RX.test(cleanId)) return null;
  const list = await readAllRecords();
  const found = list.find((r) => r.id === cleanId);
  return found ? toView(found) : null;
}

export async function getSignatureImageFile(id: string): Promise<{ filePath: string; mimeType: string; filename: string } | null> {
  const cleanId = String(id || '').trim();
  if (!SAFE_ID_RX.test(cleanId)) return null;
  const list = await readAllRecords();
  const found = list.find((r) => r.id === cleanId);
  if (!found) return null;
  const filePath = resolveConfinedSignatureFile(found.filename);
  if (!filePath || !fs.existsSync(filePath)) return null;
  return { filePath, mimeType: found.mimeType || 'image/png', filename: found.filename };
}

export async function resolveSignatureDataUriById(id: string, opts: { activeOnly?: boolean } = {}): Promise<ResolvedSignaturePayload | null> {
  const cleanId = String(id || '').trim();
  if (!SAFE_ID_RX.test(cleanId)) return null;
  const list = await readAllRecords();
  const found = list.find((r) => r.id === cleanId);
  if (!found) return null;
  if (opts.activeOnly !== false && !found.isActive) return null;
  const filePath = resolveConfinedSignatureFile(found.filename);
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const b64 = fs.readFileSync(filePath).toString('base64');
    const mimeType = found.mimeType || 'image/png';
    return {
      id: found.id,
      personnelKey: found.personnelKey,
      personnelName: found.personnelName,
      position: found.position,
      department: found.department,
      label: found.label,
      mimeType,
      imageUrl: `/api/signatures/${encodeURIComponent(found.id)}/image`,
      dataUri: `data:${mimeType};base64,${b64}`,
    };
  } catch {
    return null;
  }
}

export async function resolveDefaultSignatureForPersonnel(personnelKeyOrName: string): Promise<ResolvedSignaturePayload | null> {
  const q = String(personnelKeyOrName || '').trim();
  if (!q) return null;
  const qLower = q.toLowerCase().replace(/\s+/g, ' ');
  const list = (await readAllRecords()).filter((r) => r.isActive);
  // Match exact key first
  let found = list.find((r) => r.personnelKey === q && r.isDefault)
    || list.find((r) => r.personnelKey === q);
  if (!found) {
    // Match normalized personnel name (strip Thai parentheses/spaces lightly)
    found = list.find((r) => r.personnelName.toLowerCase().replace(/\s+/g, ' ') === qLower && r.isDefault)
      || list.find((r) => r.personnelName.toLowerCase().replace(/\s+/g, ' ') === qLower);
  }
  if (!found) return null;
  return resolveSignatureDataUriById(found.id, { activeOnly: true });
}

export async function listPersonnelOptionsForSignatures(): Promise<SignaturePersonnelOption[]> {
  await store.ensureSynced().catch(() => undefined);
  const data = store.getData();
  const sigs = await readAllRecords();

  const deptNameById = new Map<string, string>();
  for (const dep of data.department_options || []) {
    if (dep?.id != null) deptNameById.set(String(dep.id), String(dep.name || ''));
  }

  const countByKey = new Map<string, number>();
  const defaultByKey = new Map<string, string>();
  for (const s of sigs) {
    if (!s.personnelKey) continue;
    countByKey.set(s.personnelKey, (countByKey.get(s.personnelKey) || 0) + 1);
    if (s.isActive && s.isDefault && !defaultByKey.has(s.personnelKey)) {
      defaultByKey.set(s.personnelKey, s.id);
    } else if (s.isActive && !defaultByKey.has(s.personnelKey)) {
      defaultByKey.set(s.personnelKey, s.id);
    }
  }

  const options: SignaturePersonnelOption[] = [];
  const seenNames = new Set<string>();

  const persons = Array.isArray(data.responsible_persons) ? data.responsible_persons : [];
  for (const p of persons) {
    const rawName = String(p?.full_name || `${p?.first_name || ''} ${p?.last_name || ''}`.trim() || p?.name || '').trim();
    if (!rawName || isCollectivePersonName(p?.name || rawName)) continue;
    const key = `person:${p.id}`;
    const dept = String((p as any).department || (p as any).group_name || deptNameById.get(String((p as any).group_id ?? '')) || '').trim();
    options.push({
      key,
      source: 'person',
      id: String(p.id),
      name: rawName,
      position: String(p.acting_position || p.position || '').trim(),
      department: dept,
      isTransferred: Boolean(Number(p.is_transferred || 0)),
      signatureCount: countByKey.get(key) || 0,
      defaultSignatureId: defaultByKey.get(key) || '',
    });
    seenNames.add(rawName.toLowerCase().replace(/\s+/g, ' '));
  }

  // Fallback/supplement from EDMS Core user accounts (ensures library works when MySQL personnel table isn't populated yet)
  if (options.length === 0) {
    const users = Array.isArray(data.users) ? data.users : [];
    for (const u of users) {
      const first = String((u as any).firstName || (u as any).first_name || '').trim();
      const last = String((u as any).lastName || (u as any).last_name || '').trim();
      const fullName = `${first} ${last}`.trim() || String((u as any).name || u.username || '').trim();
      if (!fullName) continue;
      const norm = fullName.toLowerCase().replace(/\s+/g, ' ');
      if (seenNames.has(norm)) continue;
      const key = `user:${u.id}`;
      options.push({
        key,
        source: 'user',
        id: String(u.id),
        name: fullName,
        position: String((u as any).position || '').trim(),
        department: String((u as any).department || '').trim(),
        isTransferred: false,
        signatureCount: countByKey.get(key) || 0,
        defaultSignatureId: defaultByKey.get(key) || '',
      });
      seenNames.add(norm);
    }
  }

  options.sort((a, b) => {
    if (a.isTransferred !== b.isTransferred) return a.isTransferred ? 1 : -1;
    if ((a.signatureCount > 0) !== (b.signatureCount > 0)) return a.signatureCount > 0 ? -1 : 1;
    return a.name.localeCompare(b.name, 'th');
  });

  return options;
}

export interface CreateSignatureInput {
  personnelKey?: string;
  personnelSource?: 'person' | 'user' | 'custom';
  personnelId?: string;
  personnelName?: string;
  position?: string;
  department?: string;
  label?: string;
  imageDataUrl: string;
  isDefault?: boolean;
  isActive?: boolean;
  actor?: string;
}

export async function createElectronicSignature(input: CreateSignatureInput): Promise<ElectronicSignatureView> {
  const { buffer, mimeType, ext } = parseSignatureDataInput(input.imageDataUrl);
  let personnelKey = String(input.personnelKey || '').trim().slice(0, 120);
  let personnelSource: 'person' | 'user' | 'custom' = input.personnelSource === 'user'
    ? 'user'
    : input.personnelSource === 'custom'
      ? 'custom'
      : 'person';
  let personnelId = String(input.personnelId || '').trim().slice(0, 80);
  let personnelName = String(input.personnelName || '').trim().slice(0, 160);
  let position = String(input.position || '').trim().slice(0, 180);
  let department = String(input.department || '').trim().slice(0, 180);

  if (personnelKey) {
    const opts = await listPersonnelOptionsForSignatures();
    const matched = opts.find((o) => o.key === personnelKey);
    if (matched) {
      personnelSource = matched.source;
      personnelId = matched.id;
      if (!personnelName) personnelName = matched.name;
      if (!position) position = matched.position;
      if (!department) department = matched.department;
    }
  }
  if (!personnelName) {
    throw new Error('กรุณาเลือกบุคลากรหรือระบุชื่อเจ้าของลายเซ็น');
  }
  if (!personnelKey) {
    personnelSource = 'custom';
    personnelId = personnelId || crypto.randomBytes(4).toString('hex');
    personnelKey = `custom:${personnelId}`;
  }

  const filename = saveSignatureBuffer(buffer, ext);
  const ts = nowIso();
  const actor = String(input.actor || 'system').trim().slice(0, 80);

  const existing = await readAllRecords();
  const hasAnyForPerson = existing.some((r) => r.personnelKey === personnelKey);

  const rec: ElectronicSignatureRecord = {
    id: `esig_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    personnelKey,
    personnelSource,
    personnelId,
    personnelName,
    position,
    department,
    label: String(input.label || 'ลายเซ็นหลัก').trim().slice(0, 120),
    filename,
    mimeType,
    byteSize: buffer.length,
    isDefault: input.isDefault !== undefined ? Boolean(input.isDefault) : !hasAnyForPerson,
    isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
    createdBy: actor,
    updatedBy: actor,
    createdAt: ts,
    updatedAt: ts,
  };

  try {
    await insertRecord(rec);
  } catch (err) {
    removeSignatureFileQuietly(filename);
    throw err;
  }
  return toView(rec);
}

export interface UpdateSignatureInput {
  personnelKey?: string;
  personnelName?: string;
  position?: string;
  department?: string;
  label?: string;
  imageDataUrl?: string;
  isDefault?: boolean;
  isActive?: boolean;
  actor?: string;
}

export async function updateElectronicSignature(id: string, input: UpdateSignatureInput): Promise<ElectronicSignatureView> {
  const cleanId = String(id || '').trim();
  if (!SAFE_ID_RX.test(cleanId)) throw new Error('รหัสลายเซ็นไม่ถูกต้อง');
  const existing = (await readAllRecords()).find((r) => r.id === cleanId);
  if (!existing) throw new Error('ไม่พบรายการลายเซ็นที่ระบุ');

  let newFilename = existing.filename;
  let newMime = existing.mimeType;
  let newByteSize = existing.byteSize;
  let oldFileToDelete = '';

  if (input.imageDataUrl && String(input.imageDataUrl).trim()) {
    const parsed = parseSignatureDataInput(input.imageDataUrl);
    newFilename = saveSignatureBuffer(parsed.buffer, parsed.ext);
    newMime = parsed.mimeType;
    newByteSize = parsed.buffer.length;
    oldFileToDelete = existing.filename;
  }

  let personnelKey = input.personnelKey !== undefined ? String(input.personnelKey).trim().slice(0, 120) : existing.personnelKey;
  let personnelSource = existing.personnelSource;
  let personnelId = existing.personnelId;
  let personnelName = input.personnelName !== undefined ? String(input.personnelName).trim().slice(0, 160) : existing.personnelName;
  let position = input.position !== undefined ? String(input.position).trim().slice(0, 180) : existing.position;
  let department = input.department !== undefined ? String(input.department).trim().slice(0, 180) : existing.department;

  if (input.personnelKey !== undefined && personnelKey && personnelKey !== existing.personnelKey) {
    const opts = await listPersonnelOptionsForSignatures();
    const matched = opts.find((o) => o.key === personnelKey);
    if (matched) {
      personnelSource = matched.source;
      personnelId = matched.id;
      if (input.personnelName === undefined || !personnelName) personnelName = matched.name;
      if (input.position === undefined) position = matched.position;
      if (input.department === undefined) department = matched.department;
    }
  }
  if (!personnelName) throw new Error('กรุณาระบุชื่อเจ้าของลายเซ็น');

  const updated: ElectronicSignatureRecord = {
    ...existing,
    personnelKey: personnelKey || existing.personnelKey,
    personnelSource,
    personnelId,
    personnelName,
    position,
    department,
    label: input.label !== undefined ? String(input.label).trim().slice(0, 120) : existing.label,
    filename: newFilename,
    mimeType: newMime,
    byteSize: newByteSize,
    isDefault: input.isDefault !== undefined ? Boolean(input.isDefault) : existing.isDefault,
    isActive: input.isActive !== undefined ? Boolean(input.isActive) : existing.isActive,
    updatedBy: String(input.actor || 'system').trim().slice(0, 80),
    updatedAt: nowIso(),
  };

  try {
    await updateRecordRow(updated);
  } catch (err) {
    if (oldFileToDelete) removeSignatureFileQuietly(newFilename);
    throw err;
  }
  if (oldFileToDelete && oldFileToDelete !== newFilename) {
    removeSignatureFileQuietly(oldFileToDelete);
  }
  return toView(updated);
}

export async function deleteElectronicSignature(id: string): Promise<ElectronicSignatureView | null> {
  const cleanId = String(id || '').trim();
  if (!SAFE_ID_RX.test(cleanId)) return null;
  const removed = await deleteRecordRow(cleanId);
  if (!removed) return null;
  removeSignatureFileQuietly(removed.filename);
  return toView(removed);
}

export async function getElectronicSignatureSummary(): Promise<{
  total: number;
  active: number;
  personnelWithSignatures: number;
  defaults: number;
  mode: 'unified_mysql' | 'local_json';
}> {
  const list = await readAllRecords();
  const personnelSet = new Set(list.filter((r) => r.isActive && r.personnelKey).map((r) => r.personnelKey));
  return {
    total: list.length,
    active: list.filter((r) => r.isActive).length,
    personnelWithSignatures: personnelSet.size,
    defaults: list.filter((r) => r.isDefault).length,
    mode: isMysqlConfigured() && mysqlSchemaEnsured ? 'unified_mysql' : 'local_json',
  };
}

export const electronicSignatureService = {
  list: listElectronicSignatures,
  getById: getElectronicSignatureById,
  getImageFile: getSignatureImageFile,
  resolveDataUriById: resolveSignatureDataUriById,
  resolveDefaultForPersonnel: resolveDefaultSignatureForPersonnel,
  listPersonnelOptions: listPersonnelOptionsForSignatures,
  create: createElectronicSignature,
  update: updateElectronicSignature,
  remove: deleteElectronicSignature,
  getSummary: getElectronicSignatureSummary,
};
