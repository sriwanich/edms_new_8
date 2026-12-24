import { hashPassword } from '../utils/argon2Helper.ts';
import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { store } from '../db/store.ts';
import {
  getActiveSessionsList,
  terminateSessionById,
  terminateAllOtherSessions,
  updateSessionPresenceHeartbeat,
  presenceEmitter,
} from '../middleware/session.ts';
import { getSocialOAuthAdminStatus } from '../services/socialOAuthService.ts';
import {
  AI_PROVIDERS,
  getAiHubPublicState,
  isValidAiProviderId,
  saveAiHubConfig,
  testAiProviderConnection,
  toggleAiProvider,
  type AiHubSaveInput,
} from '../services/aiHubService.ts';
import {
  requireAuth,
  requirePermission,
  requireAnyPermission,
  hasPermission,
  isEffectiveMobile,
  appendDeviceQuery,
  redirectIfWrongDevice,
  resolveUserAccountDetails,
} from '../middleware/auth.ts';
import {
  getAllPermissionDefinitions,
  cloneDefaultRolePermissions,
  evaluateEffectivePermission,
  getGroupedPermissionModules,
  normalizeRolePermissions,
  resolveEffectiveRolePermissions,
} from '../utils/permissions.ts';
import {
  getBangkokNow,
  formatYMD,
  formatHMS,
  formatDateTimeSQL,
  formatThaiDate,
  formatThaiShortDate,
  getFileIcon,
  getRealFileSize,
} from '../utils/thai.ts';
import {
  classifyDutyCategory,
  isDutyStatusActiveNow,
} from '../utils/dutyStatus.ts';
import { AuditLogEntry, ChangeType, LegalDocumentSection, LegalDocumentType, RolePermissionsMap, UserRole } from '../types.ts';
import { getLineConfigStatus } from '../services/lineService.ts';
import {
  getGoogleCalendarSyncStatus,
  clearGoogleCalendarCaches,
  testGoogleCalendarApiConnection,
} from '../services/googleCalendarService.ts';
import { clearGoogleDriveCaches, getGoogleDriveConfigStatus, isValidDriveId } from '../services/googleDriveService.ts';
import { getDriveConfigSummary } from './maintenance.ts';
import {
  getPushStats,
  resetVapidConfigCache,
  generateNewVapidKeysPair,
} from '../services/notificationService.ts';
import {
  getSmtpConfigStatus,
  sendPasswordChangeStatusEmail,
  testSmtpConnection,
} from '../services/emailService.ts';
import {
  clearFailedAttemptsImmediate,
  getFail2BanDashboardPayload,
  getNormalizedClientIp,
  manualBanIpImmediate,
  unbanAllIpsImmediate,
  unbanIpImmediate,
  updateFail2BanConfigImmediate,
} from '../services/fail2banService.ts';
import {
  getTotpAdoptionStats,
  getTotpSystemConfig,
  normalizeTotpEnforceMode,
} from '../services/totpService.ts';
import { resetWorkingMysqlHost, testMysqlConnection } from '../db/mysqlSync.ts';
import {
  enrichResponsiblePersons,
  isHiddenCollectiveOrSummaryPerson,
  syncCollectiveResponsiblePersonsInStore,
} from '../utils/personnelGroups.ts';
import {
  ACTING_ROLE_DEFINITIONS,
  getPersonActingRole,
  resolveActingRoleByPosition,
} from '../utils/actingRoles.ts';
import {
  findLinkedUserForPerson,
  findMatchedPersonForUser,
  resolvePersonProfileAvatar,
} from '../utils/personProfile.ts';
import { formatChangelogEntryContent, sanitizeChangelogHtml } from '../utils/changelogHtml.ts';
import { normalizeVersionKey } from '../db/appVersions.ts';
import {
  ensureChangelogUploadDir,
  ensurePersonAvatarDir,
  ensurePersonTransferDir,
  ensureBrandingUploadDir,
  ensureManualUploadDir,
  isAvatarFileStillReferenced,
  isPersonTransferFileStillReferenced,
  sanitizeUploadFilename,
  decodeUploadedFilename,
  toRelativeUploadPath,
  getUploadUrl,
  getUploadDisplayName,
  removeUnreferencedUploadFile,
} from '../utils/uploads.ts';
import {
  convertMulterFileToWebp,
  optimizeUploadedImages,
  saveBase64ImageAsWebp,
} from '../utils/imageProcessor.ts';
import {
  ALLOWED_IMAGE_UPLOAD_EXTS,
  ALLOWED_EVENT_ATTACHMENT_EXTS,
  profileImageUpload,
  parseInputDate,
  normalizeOptionText,
  analyzeOptionDuplicates,
  buildEventFieldUsageMap,
  parseDuplicateDeleteIds,
} from '../utils/adminHelpers.ts';

const router = Router();

const personFilesUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      if (file.fieldname === 'transfer_file') {
        const transferDate = String(req.body?.transfer_date || '').trim();
        cb(null, ensurePersonTransferDir(transferDate));
        return;
      }
      cb(null, ensurePersonAvatarDir());
    },
    filename: (_req, file, cb) => {
      const prefix = file.fieldname === 'transfer_file' ? 'transfer_' : 'person_';
      cb(null, sanitizeUploadFilename(file.originalname, prefix));
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (file.fieldname === 'transfer_file') {
      if (
        ALLOWED_EVENT_ATTACHMENT_EXTS.includes(ext) ||
        (mime.startsWith('image/') && !mime.includes('svg'))
      ) {
        cb(null, true);
      } else {
        cb(new Error('เอกสารแนบคำสั่งย้ายรองรับเฉพาะไฟล์ PDF, รูปภาพ, Word, Excel, PowerPoint เท่านั้น'));
      }
      return;
    }
    if (ALLOWED_IMAGE_UPLOAD_EXTS.includes(ext)) cb(null, true);
    else cb(new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, JPEG, PNG, WEBP, GIF, HEIC, AVIF เท่านั้น'));
  },
});

async function optimizePersonUploads(req: Request, _res: Response, next: (err?: unknown) => void): Promise<void> {
  try {
    const filesMap = (req.files && !Array.isArray(req.files) ? req.files : {}) as Record<string, Express.Multer.File[]>;
    const tasks: Promise<unknown>[] = [];
    if (Array.isArray(filesMap.profile_image)) {
      for (const f of filesMap.profile_image) tasks.push(convertMulterFileToWebp(f, 'person'));
    }
    if (Array.isArray(filesMap.transfer_file)) {
      for (const f of filesMap.transfer_file) tasks.push(convertMulterFileToWebp(f, 'attachment'));
    }
    if (tasks.length > 0) await Promise.all(tasks);
    next();
  } catch (err) {
    next(err);
  }
}

const changelogImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureChangelogUploadDir()),
    filename: (_req, file, cb) => cb(null, sanitizeUploadFilename(file.originalname)),
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_UPLOAD_EXTS.includes(ext)) cb(null, true);
    else cb(new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, JPEG, PNG, WEBP, GIF, HEIC, AVIF เท่านั้น'));
  },
});

const siteLogoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureBrandingUploadDir()),
    filename: (_req, file, cb) => cb(null, sanitizeUploadFilename(file.originalname, 'logo_')),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_UPLOAD_EXTS.includes(ext)) cb(null, true);
    else cb(new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, JPEG, PNG, WEBP, GIF, HEIC, AVIF เท่านั้น'));
  },
});

const manualScreenshotUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureManualUploadDir()),
    filename: (_req, file, cb) => cb(null, sanitizeUploadFilename(file.originalname, 'manual_')),
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.originalname) file.originalname = decodeUploadedFilename(file.originalname);
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (ALLOWED_IMAGE_UPLOAD_EXTS.includes(ext) || (mime.startsWith('image/') && !mime.includes('svg'))) {
      cb(null, true);
    } else {
      cb(new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, JPEG, PNG, WEBP, GIF, HEIC, AVIF เท่านั้น'));
    }
  },
});




// Role Permissions Management (Dual-Layer Page + Feature RBAC)
router.get(
  ['/permissions', '/permissions.php', '/m_permissions', '/m_permissions.php'],
  requirePermission('page_permissions'),
  (req: Request, res: Response) => {
    if (req.path.toLowerCase().startsWith('/m_')) {
      if (redirectIfWrongDevice(req, res, 'mobile', '/permissions')) return;
    } else {
      if (redirectIfWrongDevice(req, res, 'desktop', '/m_permissions')) return;
    }
    const startMs = Date.now();
    const today = formatYMD(getBangkokNow());
    const rolePermissions = store.getRolePermissions();
    const effectiveRolePermissions: RolePermissionsMap = {
      admin: resolveEffectiveRolePermissions(rolePermissions.admin),
      editor: resolveEffectiveRolePermissions(rolePermissions.editor),
      user: resolveEffectiveRolePermissions(rolePermissions.user),
    };
    const canManagePermissions = hasPermission(res.locals.currentUser?.role, 'manage_permissions');
    res.render('permissions', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      permissionDefs: getAllPermissionDefinitions(),
      permissionModules: getGroupedPermissionModules(),
      rolePermissions,
      effectiveRolePermissions,
      canManagePermissions,
      defaultPermissions: cloneDefaultRolePermissions(),
      isMobile: isEffectiveMobile(req) || req.path.startsWith('/m_'),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  }
);

router.post(
  ['/permissions', '/permissions.php', '/m_permissions', '/m_permissions.php'],
  requirePermission('manage_permissions'),
  async (req: Request, res: Response) => {
    const actor = res.locals.currentUser;
    const actorIsAdmin = actor?.role === 'admin';
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    const wantsJson =
      req.is('application/json') ||
      String(req.headers.accept || '').includes('application/json') ||
      req.headers['x-requested-with'] === 'XMLHttpRequest';

    const body = (req.body || {}) as Record<string, unknown>;
    const actionStr = String(body.action || '').trim().toLowerCase();
    const isReset = Boolean(body.reset_permissions) || actionStr === 'reset';
    const isSave = Boolean(body.save_permissions) || actionStr === 'save';

    const countDiffs = (before: RolePermissionsMap, after: RolePermissionsMap, rolesToCheck: UserRole[]) => {
      let changes = 0;
      for (const r of rolesToCheck) {
        for (const def of getAllPermissionDefinitions()) {
          const prevVal = evaluateEffectivePermission(before[r], def.key);
          const nextVal = evaluateEffectivePermission(after[r], def.key);
          if (prevVal !== nextVal) changes++;
        }
      }
      return changes;
    };

    const currentPerms = store.getRolePermissions();
    let responseMessage = '';

    if (isSave) {
      const jsonPerms =
        body.permissions && typeof body.permissions === 'object' && !Array.isArray(body.permissions)
          ? (body.permissions as Record<string, Record<string, unknown>>)
          : null;
      const singleRoleRaw = String(body.singleRole || '').trim();
      const singleRole: UserRole | null =
        singleRoleRaw === 'admin' || singleRoleRaw === 'editor' || singleRoleRaw === 'user'
          ? singleRoleRaw
          : null;

      if (!actorIsAdmin && singleRole === 'admin') {
        if (wantsJson) {
          res.status(403).json({
            ok: false,
            success: false,
            message: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถแก้ไขสิทธิ์ของบทบาท Admin ได้',
          });
          return;
        }
        req.session.error = 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถแก้ไขสิทธิ์ของบทบาท Admin ได้';
        const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_permissions' : '/permissions';
        res.redirect(appendDeviceQuery(req, target));
        return;
      }

      const rolesToUpdate: UserRole[] = singleRole
        ? [singleRole]
        : actorIsAdmin
          ? ['admin', 'editor', 'user']
          : ['editor', 'user'];

      const draft: Partial<RolePermissionsMap> = {
        admin: { ...currentPerms.admin },
        editor: { ...currentPerms.editor },
        user: { ...currentPerms.user },
      };

      for (const r of rolesToUpdate) {
        const record: Record<string, boolean> = {};
        if (jsonPerms) {
          const roleInput = jsonPerms[r] || {};
          for (const def of getAllPermissionDefinitions()) {
            const rawVal = roleInput[def.key];
            if (rawVal === undefined) {
              record[def.key] = Boolean((currentPerms[r] as Record<string, boolean>)?.[def.key]);
            } else {
              record[def.key] = rawVal === true || rawVal === 'on' || rawVal === '1' || rawVal === 'true';
            }
          }
        } else {
          for (const def of getAllPermissionDefinitions()) {
            const val = body[`perm_${r}_${def.key}`];
            const checked = Array.isArray(val) ? val[val.length - 1] : val;
            record[def.key] = checked === 'on' || checked === '1' || checked === 'true';
          }
        }
        draft[r] = record as RolePermissionsMap[UserRole];
      }

      const normalized = normalizeRolePermissions(draft);
      const changedCount = countDiffs(currentPerms, normalized, rolesToUpdate);
      store.updateRolePermissions(normalized);
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'UPDATE_PERMISSIONS',
        'system',
        null,
        `อัปเดตสิทธิ์ระดับหน้าและฟังก์ชัน (${rolesToUpdate.join(' / ')}) เปลี่ยนแปลงที่มีผล ${changedCount} รายการ`
      );
      responseMessage =
        changedCount > 0
          ? `บันทึกสิทธิ์การใช้งานเรียบร้อยแล้ว (อัปเดต ${changedCount} รายการ)`
          : 'บันทึกสิทธิ์การใช้งานเรียบร้อยแล้ว';
      if (!wantsJson) req.session.success = responseMessage;
    } else if (isReset) {
      const defaults = cloneDefaultRolePermissions();
      const singleRoleRaw = String(body.singleRole || '').trim();
      const singleRole: UserRole | null =
        singleRoleRaw === 'admin' || singleRoleRaw === 'editor' || singleRoleRaw === 'user'
          ? singleRoleRaw
          : null;

      if (!actorIsAdmin && singleRole === 'admin') {
        if (wantsJson) {
          res.status(403).json({
            ok: false,
            success: false,
            message: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถรีเซ็ตสิทธิ์บทบาท Admin ได้',
          });
          return;
        }
        req.session.error = 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถรีเซ็ตสิทธิ์บทบาท Admin ได้';
        const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_permissions' : '/permissions';
        res.redirect(appendDeviceQuery(req, target));
        return;
      }

      const nextPerms = singleRole
        ? normalizeRolePermissions({
            admin: singleRole === 'admin' ? defaults.admin : { ...currentPerms.admin },
            editor: singleRole === 'editor' ? defaults.editor : { ...currentPerms.editor },
            user: singleRole === 'user' ? defaults.user : { ...currentPerms.user },
          })
        : actorIsAdmin
          ? defaults
          : normalizeRolePermissions({
              admin: { ...currentPerms.admin },
              editor: defaults.editor,
              user: defaults.user,
            });
      store.updateRolePermissions(nextPerms);
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'RESET_PERMISSIONS',
        'system',
        null,
        singleRole
          ? `คืนค่าสิทธิ์บทบาท ${singleRole} เป็นค่าเริ่มต้น`
          : actorIsAdmin
            ? 'คืนค่าตารางกำหนดสิทธิ์การใช้งานระบบเป็นค่าเริ่มต้น'
            : 'คืนค่าตารางกำหนดสิทธิ์การใช้งานบทบาท Editor / User เป็นค่าเริ่มต้น'
      );
      responseMessage = singleRole
        ? `คืนค่าสิทธิ์บทบาท ${singleRole.toUpperCase()} เป็นค่าเริ่มต้นแล้ว`
        : 'คืนค่าสิทธิ์การใช้งานตามบทบาทเป็นค่าเริ่มต้นเรียบร้อยแล้ว';
      if (!wantsJson) req.session.success = responseMessage;
    } else {
      if (wantsJson) {
        res.status(400).json({ ok: false, success: false, message: 'คำสั่งไม่ถูกต้อง' });
        return;
      }
    }

    await store.flushMysqlAuxWrites();

    if (wantsJson) {
      const updatedRolePermissions = store.getRolePermissions();
      const updatedEffective: RolePermissionsMap = {
        admin: resolveEffectiveRolePermissions(updatedRolePermissions.admin),
        editor: resolveEffectiveRolePermissions(updatedRolePermissions.editor),
        user: resolveEffectiveRolePermissions(updatedRolePermissions.user),
      };
      res.json({
        ok: true,
        success: true,
        message: responseMessage || 'บันทึกข้อมูลเรียบร้อยแล้ว',
        rolePermissions: updatedRolePermissions,
        effectiveRolePermissions: updatedEffective,
      });
      return;
    }

    const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_permissions' : '/permissions';
    res.redirect(appendDeviceQuery(req, target));
  }
);

// Settings / User & Permission Management
router.get(
  ['/setting', '/settings', '/m_setting', '/setting.php', '/m_setting.php'],
  requirePermission('page_users'),
  async (req: Request, res: Response) => {
    const startMs = Date.now();
    const actorRole = res.locals.currentUser?.role;
    const canViewSystemSettingsPage =
      hasPermission(actorRole, 'page_system_settings') &&
      (hasPermission(actorRole, 'manage_system_settings') ||
        hasPermission(actorRole, 'manage_legal_documents') ||
        hasPermission(actorRole, 'manage_fail2ban') ||
        hasPermission(actorRole, 'manage_system_totp'));
    if (String(req.query.tab || '').trim() === 'system' && canViewSystemSettingsPage) {
      const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_system_settings' : '/system-settings';
      res.redirect(appendDeviceQuery(req, target));
      return;
    }
    if (!req.query.delete_user) {
      if (req.path.toLowerCase().startsWith('/m_')) {
        if (redirectIfWrongDevice(req, res, 'mobile', '/setting')) return;
      } else {
        if (redirectIfWrongDevice(req, res, 'desktop', '/m_setting')) return;
      }
    }
    const data = store.getData();
    const today = formatYMD(getBangkokNow());
    if (req.query.delete_user) {
      const actor = res.locals.currentUser;
      if (!hasPermission(actor?.role, 'manage_users_permissions')) {
        req.session.error = 'ไม่มีสิทธิ์ลบผู้ใช้งานตามที่ผู้ดูแลระบบกำหนด';
        const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_setting' : '/setting';
        res.redirect(appendDeviceQuery(req, target));
        return;
      }
      const delId = Number(req.query.delete_user);
      const actorIsAdmin = actor?.role === 'admin';
      const idx = data.users.findIndex((u) => u.id === delId);
      const targetUser = idx !== -1 ? data.users[idx] : null;
      const adminTotal = data.users.filter((u) => u.role === 'admin').length;
      if (delId === Number(actor?.id || req.session.user_id)) {
        req.session.error = 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้';
      } else if (targetUser && targetUser.role === 'admin' && !actorIsAdmin) {
        req.session.error = 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถลบบัญชีผู้ดูแลระบบได้';
      } else if (targetUser && targetUser.role === 'admin' && adminTotal <= 1) {
        req.session.error = 'ไม่สามารถลบบัญชีผู้ดูแลระบบบัญชีสุดท้ายของระบบได้';
      } else if (idx !== -1 && targetUser) {
        const removedUser = targetUser;
        data.users.splice(idx, 1);
        await store.syncUserDelete(delId);
        store.logAudit(
          actor?.username || 'admin',
          actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin',
          'DELETE_USER',
          'user',
          delId,
          `ลบผู้ใช้งาน: ${removedUser.username}`
        );
        req.session.success = 'ลบผู้ใช้งานเรียบร้อยแล้ว';
      }
      const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_setting' : '/setting';
      res.redirect(appendDeviceQuery(req, target));
      return;
    }
    const allUsers = data.users || [];
    const allPersons = (data.responsible_persons || []).filter((p) => !p.is_transferred);
    const groupMap = new Map<number, string>();
    for (const g of (data.group_options || [])) {
      groupMap.set(Number(g.id), g.name);
    }
    const enrichedPersonsForSetting = allPersons.map((p) => {
      const grpId = Number(p.group ?? 0);
      return {
        ...p,
        resolvedAvatar: resolvePersonProfileAvatar(p, allUsers, allPersons).avatar,
        groupName: groupMap.get(grpId) || (grpId === 0 ? 'ผู้บริหาร' : `กลุ่ม ${grpId}`),
      };
    });
    const enrichedUsers = allUsers.map((u) => {
      const details = resolveUserAccountDetails(u);
      const matchedPerson = findMatchedPersonForUser(u, allPersons);
      const personResolvedAvatar = matchedPerson
        ? resolvePersonProfileAvatar(matchedPerson, allUsers, allPersons).avatar
        : '';
      const resolvedAvatar =
        u.profile_image ||
        u.avatar ||
        matchedPerson?.profile_image ||
        matchedPerson?.avatar ||
        personResolvedAvatar ||
        '';
      return {
        ...u,
        password: '',
        remember_token: null,
        totp_secret: undefined,
        totp_backup_codes: undefined,
        totp_enabled: Boolean(u.totp_enabled && u.totp_secret),
        totp_verified_at: u.totp_verified_at || null,
        totp_backup_count: Array.isArray(u.totp_backup_codes) ? u.totp_backup_codes.length : 0,
        position: (u.position && u.position.trim()) || details.position,
        groupName: u.department || details.groupName,
        ceremonialTeam: u.ceremonial_team || details.ceremonialTeam,
        isArgon2id: details.isArgon2id,
        profile_image: resolvedAvatar,
        resolvedAvatar,
      };
    });
    await store.refreshSystemSettingsFromMysql();
    res.render('setting', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      users: enrichedUsers,
      responsible_persons: enrichedPersonsForSetting,
      rolePermissions: store.getRolePermissions(),
      permissionDefs: getAllPermissionDefinitions(),
      isMobile: isEffectiveMobile(req) || req.path.startsWith('/m_'),
      socialOAuthStatus: getSocialOAuthAdminStatus(req),
      canManageSocialLogin:
        hasPermission(actorRole, 'manage_users_permissions') ||
        hasPermission(actorRole, 'manage_system_settings'),
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  }
);

router.post(
  ['/setting', '/settings', '/m_setting', '/setting.php', '/m_setting.php'],
  requireAnyPermission('manage_users_permissions', 'manage_permissions'),
  profileImageUpload.single('profile_image'),
  optimizeUploadedImages('avatar'),
  async (req: Request, res: Response) => {
    const data = store.getData();
    const nowSQL = formatDateTimeSQL(getBangkokNow());
    const actor = res.locals.currentUser;
    const actorIsAdmin = actor?.role === 'admin';
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';

    if (req.body.save_permissions) {
      if (!hasPermission(actor?.role, 'manage_permissions')) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'ไม่มีสิทธิ์แก้ไขตารางกำหนดสิทธิ์ตามบทบาท';
      } else {
        const currentPerms = store.getRolePermissions();
        const roles: UserRole[] = actorIsAdmin ? ['admin', 'editor', 'user'] : ['editor', 'user'];
        const draft: Partial<RolePermissionsMap> = actorIsAdmin ? {} : { admin: { ...currentPerms.admin } };
        for (const r of roles) {
          const record: Record<string, boolean> = {};
          for (const def of getAllPermissionDefinitions()) {
            const val = req.body[`perm_${r}_${def.key}`];
            const checked = Array.isArray(val) ? val[val.length - 1] : val;
            record[def.key] = checked === 'on' || checked === '1' || checked === 'true';
          }
          draft[r] = record as RolePermissionsMap[UserRole];
        }
        const normalized = normalizeRolePermissions(draft);
        store.updateRolePermissions(normalized);
        store.logAudit(
          actor?.username || 'admin',
          actorName,
          'UPDATE_PERMISSIONS',
          'system',
          null,
          actorIsAdmin
            ? 'อัปเดตตารางกำหนดสิทธิ์การใช้งานตามบทบาท (Admin / Editor / User)'
            : 'อัปเดตตารางกำหนดสิทธิ์การใช้งานตามบทบาท (Editor / User)'
        );
        req.session.success = 'บันทึกการกำหนดสิทธิ์การใช้งานระบบเรียบร้อยแล้ว';
        await store.flushMysqlAuxWrites();
      }
    } else if (req.body.reset_permissions) {
      if (!hasPermission(actor?.role, 'manage_permissions')) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'ไม่มีสิทธิ์คืนค่าตารางกำหนดสิทธิ์ตามบทบาท';
      } else {
        const defaults = cloneDefaultRolePermissions();
        const nextPerms = actorIsAdmin
          ? defaults
          : normalizeRolePermissions({
              admin: { ...store.getRolePermissions().admin },
              editor: defaults.editor,
              user: defaults.user,
            });
        store.updateRolePermissions(nextPerms);
        store.logAudit(
          actor?.username || 'admin',
          actorName,
          'RESET_PERMISSIONS',
          'system',
          null,
          actorIsAdmin
            ? 'คืนค่าตารางกำหนดสิทธิ์การใช้งานระบบเป็นค่าเริ่มต้น'
            : 'คืนค่าตารางกำหนดสิทธิ์การใช้งานบทบาท Editor / User เป็นค่าเริ่มต้น'
        );
        req.session.success = 'คืนค่าสิทธิ์การใช้งานตามบทบาทเป็นค่าเริ่มต้นเรียบร้อยแล้ว';
        await store.flushMysqlAuxWrites();
      }
    } else if (req.body.add_user) {
      if (!hasPermission(actor?.role, 'manage_users_permissions')) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'ไม่มีสิทธิ์เพิ่มบัญชีผู้ใช้งานในระบบ';
        const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_setting' : '/setting';
        res.redirect(appendDeviceQuery(req, target));
        return;
      }
      const username = String(req.body.username || '').trim();
      let firstName = String(req.body.first_name || '').trim();
      let lastName = String(req.body.last_name || '').trim();
      let email = String(req.body.email || '').trim();
      let position = String(req.body.position || '').trim();
      let department = String(req.body.department || '').trim();
      const ceremonialTeam = String(req.body.ceremonial_team || '').trim();
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirm_password || '');
      const role = (['admin', 'editor', 'user'].includes(req.body.role) ? req.body.role : 'user') as UserRole;
      const personId = req.body.person_id ? Number(req.body.person_id) : null;
      const linkedPerson = personId
        ? (data.responsible_persons || []).find((p) => Number(p.id) === personId && !p.is_transferred)
        : undefined;

      if (linkedPerson) {
        const parts = (linkedPerson.name || '').trim().split(/\s+/);
        if (!firstName && parts.length > 0) firstName = parts[0];
        if (!lastName && parts.length > 1) lastName = parts.slice(1).join(' ');
        if (!email && linkedPerson.email) email = linkedPerson.email.trim();
        if (!position && linkedPerson.position) position = linkedPerson.position.trim();
        if (!department && linkedPerson.group !== undefined && linkedPerson.group !== null) {
          const grp = (data.group_options || []).find((g) => Number(g.id) === Number(linkedPerson.group));
          if (grp) department = grp.name;
        }
      }

      if (!actorIsAdmin && role === 'admin') {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถสร้างบัญชีผู้ดูแลระบบได้';
      } else if (!username || password.length < 6) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = !username ? 'กรุณาระบุชื่อผู้ใช้งาน' : 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
      } else if (password !== confirmPassword) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน';
      } else if (data.users.some((u) => u.username === username)) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'ชื่อผู้ใช้งานนี้มีอยู่ในระบบแล้ว';
      } else {
        let avatarUrl: string | null = null;
        if (req.file) {
          avatarUrl = getUploadUrl(toRelativeUploadPath(req.file.path));
        } else if (linkedPerson) {
          const lpResolved = resolvePersonProfileAvatar(linkedPerson, data.users || [], data.responsible_persons || []).avatar;
          avatarUrl = String(linkedPerson.profile_image || linkedPerson.avatar || lpResolved || '').trim() || null;
        }
        const reportCompactOnly =
          req.body.report_compact_only === '1' ||
          req.body.report_compact_only === 'on' ||
          req.body.report_compact_only === 'true';
        const newUser = {
          id: data.nextIds.users++,
          username,
          password: await hashPassword(password),
          first_name: firstName,
          last_name: lastName,
          email,
          position,
          department,
          ceremonial_team: ceremonialTeam,
          profile_image: avatarUrl,
          avatar: avatarUrl,
          person_id: personId,
          role,
          report_compact_only: reportCompactOnly,
          created_at: nowSQL,
        };
        data.users.push(newUser);
        await store.syncUserWrite(newUser, true);
        if (req.file && avatarUrl) {
          const matchedPerson = findMatchedPersonForUser(newUser, data.responsible_persons || []);
          const oldPersonImg = matchedPerson ? (matchedPerson.profile_image || matchedPerson.avatar || null) : null;
          if (matchedPerson) {
            matchedPerson.profile_image = avatarUrl;
            matchedPerson.avatar = avatarUrl;
            await store.syncPersonProfileWrite(matchedPerson, false);
          }
          if (oldPersonImg && oldPersonImg !== avatarUrl) {
            removeUnreferencedUploadFile(oldPersonImg, isAvatarFileStillReferenced(data.users, data.responsible_persons, oldPersonImg));
          }
        }
        store.logAudit(actor?.username || 'admin', actorName, 'CREATE_USER', 'user', newUser.id, `เพิ่มผู้ใช้งาน: ${username} (${role})`);
        req.session.success = 'เพิ่มผู้ใช้งานใหม่เรียบร้อยแล้ว';
      }
    } else if (req.body.edit_user) {
      if (!hasPermission(actor?.role, 'manage_users_permissions')) {
        if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
        req.session.error = 'ไม่มีสิทธิ์แก้ไขข้อมูลบัญชีผู้ใช้งานในระบบ';
        const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_setting' : '/setting';
        res.redirect(appendDeviceQuery(req, target));
        return;
      }
      const id = Number(req.body.id);
      const user = data.users.find((u) => u.id === id);
      if (user) {
        const nextRole = (['admin', 'editor', 'user'].includes(req.body.role) ? req.body.role : user.role) as UserRole;
        const adminTotal = data.users.filter((u) => u.role === 'admin').length;
        const newPw = String(req.body.new_password || '');
        const confirmNewPw = String(req.body.confirm_new_password || '');
        const clientIp = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
        if (!actorIsAdmin && (user.role === 'admin' || nextRole === 'admin')) {
          if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
          req.session.error = 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถแก้ไขหรือกำหนดสิทธิ์เป็นผู้ดูแลระบบได้';
        } else if (user.role === 'admin' && nextRole !== 'admin' && adminTotal <= 1) {
          if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
          req.session.error = 'ไม่สามารถลดสิทธิ์บัญชีผู้ดูแลระบบบัญชีสุดท้ายของระบบได้';
        } else if ((newPw || confirmNewPw) && newPw.length < 6) {
          if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
          void sendPasswordChangeStatusEmail({
            user,
            success: false,
            reason: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร',
            channel: 'การจัดการผู้ใช้งานโดยผู้ดูแลระบบ',
            ipAddress: clientIp,
          });
          req.session.error = 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
        } else if ((newPw || confirmNewPw) && newPw !== confirmNewPw) {
          if (req.file) removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
          void sendPasswordChangeStatusEmail({
            user,
            success: false,
            reason: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน',
            channel: 'การจัดการผู้ใช้งานโดยผู้ดูแลระบบ',
            ipAddress: clientIp,
          });
          req.session.error = 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน';
        } else {
          const oldUserImg = user.profile_image || user.avatar || null;
          const prevPersonId = user.person_id ? Number(user.person_id) : null;
          const personId = req.body.person_id !== undefined ? (req.body.person_id ? Number(req.body.person_id) : null) : user.person_id;
          const linkedPerson = personId
            ? (data.responsible_persons || []).find((p) => Number(p.id) === Number(personId) && !p.is_transferred)
            : undefined;

          user.username = String(req.body.username || user.username).trim();
          user.first_name = String(req.body.first_name || user.first_name).trim();
          user.last_name = String(req.body.last_name || user.last_name).trim();
          user.email = String(req.body.email || user.email).trim();
          if (req.body.position !== undefined) {
            const posVal = String(req.body.position).trim();
            user.position = posVal === 'ไม่ระบุตำแหน่ง' ? '' : posVal;
          }
          if (linkedPerson && (!user.position || prevPersonId !== personId) && linkedPerson.position) {
            if (!user.position) user.position = linkedPerson.position.trim();
          }
          if (req.body.department !== undefined) {
            const deptVal = String(req.body.department).trim();
            user.department = deptVal === 'ไม่ระบุกลุ่ม / ฝ่าย' ? '' : deptVal;
          }
          if (linkedPerson && !user.department && linkedPerson.group !== undefined && linkedPerson.group !== null) {
            const grp = (data.group_options || []).find((g) => Number(g.id) === Number(linkedPerson.group));
            if (grp) user.department = grp.name;
          }
          if (req.body.ceremonial_team !== undefined) {
            const teamVal = String(req.body.ceremonial_team).trim();
            user.ceremonial_team = teamVal === 'ไม่มีชุดเวรพิธี' ? '' : teamVal;
          }
          user.person_id = personId;
          user.role = nextRole;
          user.report_compact_only =
            req.body.report_compact_only === '1' ||
            req.body.report_compact_only === 'on' ||
            req.body.report_compact_only === 'true';
          let avatarChanged = false;
          if (req.file) {
            const avatarUrl = getUploadUrl(toRelativeUploadPath(req.file.path));
            user.profile_image = avatarUrl;
            user.avatar = avatarUrl;
            avatarChanged = true;
          } else if (req.body.remove_profile_image === '1') {
            user.profile_image = null;
            user.avatar = null;
            avatarChanged = true;
          } else if (linkedPerson && (!user.profile_image || prevPersonId !== personId)) {
            const prevPerson = prevPersonId
              ? (data.responsible_persons || []).find((p) => Number(p.id) === Number(prevPersonId))
              : undefined;
            const prevPersonImg = prevPerson ? String(prevPerson.profile_image || prevPerson.avatar || '').trim() : '';
            const lpResolved = resolvePersonProfileAvatar(linkedPerson, data.users || [], data.responsible_persons || []).avatar;
            const lpImg = String(linkedPerson.profile_image || linkedPerson.avatar || lpResolved || '').trim();
            const canInheritFromNewPerson = !user.profile_image || (prevPersonId !== personId && prevPersonImg && user.profile_image === prevPersonImg);
            if (lpImg && canInheritFromNewPerson) {
              user.profile_image = lpImg;
              user.avatar = lpImg;
            }
          }
          if (newPw) {
            user.password = await hashPassword(newPw);
            user.remember_token = null;
            user.remember_token_expires = null;
          }
          await store.syncUserWrite(user, false);
          if (newPw) {
            void sendPasswordChangeStatusEmail({
              user,
              success: true,
              channel: 'การจัดการผู้ใช้งานโดยผู้ดูแลระบบ',
              ipAddress: clientIp,
            });
          }
          if (avatarChanged) {
            const matchedPerson = findMatchedPersonForUser(user, data.responsible_persons || []);
            const oldPersonImg = matchedPerson ? (matchedPerson.profile_image || matchedPerson.avatar || null) : null;
            if (matchedPerson) {
              matchedPerson.profile_image = user.profile_image || null;
              matchedPerson.avatar = user.profile_image || null;
              await store.syncPersonProfileWrite(matchedPerson, false);
            }
            if (oldUserImg && oldUserImg !== user.profile_image) {
              removeUnreferencedUploadFile(oldUserImg, isAvatarFileStillReferenced(data.users, data.responsible_persons, oldUserImg));
            }
            if (oldPersonImg && oldPersonImg !== user.profile_image && oldPersonImg !== oldUserImg) {
              removeUnreferencedUploadFile(oldPersonImg, isAvatarFileStillReferenced(data.users, data.responsible_persons, oldPersonImg));
            }
          }
          if (Number(user.id) === Number(req.session.user_id)) {
            req.session.username = user.username;
            req.session.role = user.role;
          }
          store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_USER', 'user', id, `แก้ไขผู้ใช้งาน: ${user.username} (${user.role})`);
          req.session.success = 'อัปเดตข้อมูลผู้ใช้งานเรียบร้อยแล้ว';
        }
      } else if (req.file) {
        removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
      }
    } else if (req.file) {
      removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
    }
    const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_setting' : '/setting';
    res.redirect(appendDeviceQuery(req, target));
  }
);

router.post(
  '/api/users/:id/report-compact-only',
  requirePermission('manage_users_permissions'),
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const data = store.getData();
    const targetUser = (data.users || []).find((u) => Number(u.id) === id);
    if (!targetUser) {
      res.status(404).json({ ok: false, message: 'ไม่พบบัญชีผู้ใช้งาน' });
      return;
    }
    const actor = res.locals.currentUser;
    const actorIsAdmin = actor?.role === 'admin';
    if (!actorIsAdmin && targetUser.role === 'admin') {
      res.status(403).json({
        ok: false,
        message: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถแก้ไขบัญชีผู้ดูแลระบบได้',
      });
      return;
    }
    const rawVal = req.body?.report_compact_only;
    const nextVal = rawVal === true || rawVal === '1' || rawVal === 'true' || rawVal === 'on';
    targetUser.report_compact_only = nextVal;
    store.syncUserWrite(targetUser, false);
    await store.flushMysqlAuxWrites();
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'UPDATE_USER_REPORT_MODE',
      'user',
      id,
      `ตั้งค่าเมนูพิมพ์รายงานของ ${targetUser.username}: ${nextVal ? 'เวอร์ชั่นย่อเท่านั้น' : 'ทุกรูปแบบ (A4 และเวอร์ชั่นย่อ)'}`
    );
    res.json({
      ok: true,
      id: targetUser.id,
      report_compact_only: nextVal,
      message: nextVal
        ? `ตั้งค่าให้ ${targetUser.username} แสดงรายงานเฉพาะเวอร์ชั่นย่อเท่านั้นแล้ว`
        : `ตั้งค่าให้ ${targetUser.username} แสดงรายงานได้ทุกรูปแบบแล้ว`,
    });
  }
);

router.post(
  '/api/users/:id/totp-reset',
  requirePermission('manage_users_totp'),
  async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const data = store.getData();
    const targetUser = (data.users || []).find((u) => Number(u.id) === id);
    if (!targetUser) {
      res.status(404).json({ ok: false, message: 'ไม่พบบัญชีผู้ใช้งาน' });
      return;
    }
    const actor = res.locals.currentUser;
    const actorIsAdmin = actor?.role === 'admin';
    if (!actorIsAdmin && targetUser.role === 'admin') {
      res.status(403).json({
        ok: false,
        message: 'เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถรีเซ็ต 2FA ของบัญชีผู้ดูแลระบบได้',
      });
      return;
    }

    targetUser.totp_enabled = false;
    targetUser.totp_secret = null;
    targetUser.totp_verified_at = null;
    targetUser.totp_backup_codes = null;
    targetUser.totp_last_used_step = null;
    targetUser.remember_token = null;
    targetUser.remember_token_expires = null;

    await store.syncUserWrite(targetUser, false);
    await store.flushMysqlAuxWrites();

    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'ADMIN_RESET_USER_2FA',
      'user',
      id,
      `สั่งปิด/รีเซ็ต Google Authenticator (2FA) ของบัญชี ${targetUser.username}`
    );

    res.json({
      ok: true,
      id: targetUser.id,
      totp_enabled: false,
      message: `ปิดและรีเซ็ต Google Authenticator ของ ${targetUser.username} เรียบร้อยแล้ว`,
    });
  }
);

function buildSystemSettingsViewModel(req: Request) {
  const sys = store.getSystemSettings();
  const eff = store.getEffectiveEnvConfig();
  const brand = store.getResolvedBranding();
  const mysqlStatus = store.getMysqlStatus();
  const gcalStatus = getGoogleCalendarSyncStatus();
  const lineStatus = getLineConfigStatus();
  const pushStats = getPushStats();
  const smtpStatus = getSmtpConfigStatus();

  const pickSource = (dbVal: string, envKey: string): 'mysql' | 'env' | 'none' => {
    if (envKey.startsWith('MYSQL_') && String(process.env[envKey] || '').trim()) return 'env';
    if (String(dbVal || '').trim()) return 'mysql';
    if (String(process.env[envKey] || '').trim()) return 'env';
    return 'none';
  };

  return {
    brandingForm: {
      site_logo: sys.site_logo || '/images/logo.webp',
      site_title: sys.site_title || 'ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์ (EDMS)',
      site_subtitle: sys.site_subtitle || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
      site_short_subtitle: sys.site_short_subtitle || 'สนง.ปภ.จังหวัดระยอง',
      footer_text: sys.footer_text || brand.footerText,
      session_idle_timeout_minutes: sys.session_idle_timeout_minutes !== undefined ? sys.session_idle_timeout_minutes : 120,
      cache_consent_text: sys.cache_consent_text || 'เว็บไซต์นี้มีการจัดเก็บแคชและคุกกี้เพื่อเพิ่มประสิทธิภาพการใช้งานและความรวดเร็วในการแสดงผล คุณสามารถเลือกกด ยอมรับ เพื่อเปิดใช้งานแคช หรือ ไม่ยอมรับ เพื่อปิดการจัดเก็บแคชได้',
      updated_at: sys.updated_at || '',
    },
    envForm: {
      google_calendar_id: sys.google_calendar_id || '',
      google_client_id: sys.google_client_id || '',
      google_drive_folder_id: sys.google_drive_folder_id || '',
      mysql_host: sys.mysql_host || '',
      mysql_port: sys.mysql_port || '3306',
      mysql_database: sys.mysql_database || '',
      mysql_user: sys.mysql_user || '',
      line_target_id: sys.line_target_id || '',
      vapid_public_key: sys.vapid_public_key || '',
      vapid_subject: sys.vapid_subject || '',
      smtp_host: sys.smtp_host || '',
      smtp_port: sys.smtp_port || '587',
      smtp_secure: sys.smtp_secure || 'auto',
      smtp_user: sys.smtp_user || '',
      smtp_from_name: sys.smtp_from_name || '',
      smtp_from_email: sys.smtp_from_email || '',
    },
    secretsState: {
      google_client_secret: {
        hasValue: Boolean(eff.googleClientSecret),
        source: pickSource(sys.google_client_secret, 'GOOGLE_CLIENT_SECRET'),
      },
      google_refresh_token: {
        hasValue: Boolean(eff.googleRefreshToken),
        source: pickSource(sys.google_refresh_token, 'GOOGLE_REFRESH_TOKEN'),
      },
      google_drive_refresh_token: {
        hasValue: Boolean(
          String(sys.google_drive_refresh_token || '').trim() ||
            String(process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '').trim()
        ),
        source: pickSource(sys.google_drive_refresh_token || '', 'GOOGLE_DRIVE_REFRESH_TOKEN'),
      },
      mysql_password: {
        hasValue: Boolean(eff.mysqlPassword),
        source: pickSource(sys.mysql_password, 'MYSQL_PASSWORD'),
      },
      line_channel_access_token: {
        hasValue: Boolean(eff.lineChannelAccessToken),
        source: pickSource(sys.line_channel_access_token, 'LINE_CHANNEL_ACCESS_TOKEN'),
      },
      line_channel_secret: {
        hasValue: Boolean(eff.lineChannelSecret),
        source: pickSource(sys.line_channel_secret, 'LINE_CHANNEL_SECRET'),
      },
      vapid_private_key: {
        hasValue: Boolean(eff.vapidPrivateKey),
        source: pickSource(sys.vapid_private_key, 'VAPID_PRIVATE_KEY'),
      },
      smtp_password: {
        hasValue: Boolean(eff.smtpPassword),
        source: pickSource(sys.smtp_password, 'SMTP_PASSWORD'),
      },
    },
    fieldSources: {
      google_calendar_id: pickSource(sys.google_calendar_id, 'GOOGLE_CALENDAR_ID'),
      google_client_id: pickSource(sys.google_client_id, 'GOOGLE_CLIENT_ID'),
      google_drive_folder_id: pickSource(sys.google_drive_folder_id || '', 'GOOGLE_DRIVE_FOLDER_ID'),
      mysql_host: pickSource(sys.mysql_host, 'MYSQL_HOST'),
      mysql_port: pickSource(sys.mysql_port, 'MYSQL_PORT'),
      mysql_database: pickSource(sys.mysql_database, 'MYSQL_DATABASE'),
      mysql_user: pickSource(sys.mysql_user, 'MYSQL_USER'),
      line_target_id: pickSource(sys.line_target_id, 'LINE_TARGET_ID'),
      vapid_public_key: pickSource(sys.vapid_public_key, 'VAPID_PUBLIC_KEY'),
      vapid_subject: pickSource(sys.vapid_subject, 'VAPID_SUBJECT'),
      smtp_host: pickSource(sys.smtp_host, 'SMTP_HOST'),
      smtp_port: pickSource(sys.smtp_port, 'SMTP_PORT'),
      smtp_secure: pickSource(sys.smtp_secure, 'SMTP_SECURE'),
      smtp_user: pickSource(sys.smtp_user, 'SMTP_USER'),
      smtp_from_name: pickSource(sys.smtp_from_name, 'SMTP_FROM_NAME'),
      smtp_from_email: pickSource(sys.smtp_from_email, 'SMTP_FROM_EMAIL'),
    },
    mysqlStatus,
    gcalStatus,
    lineStatus,
    pushStats,
    smtpStatus,
    brand,
    legalDocs: store.getLegalDocuments(),
    driveConfigSummary: getDriveConfigSummary(),
    canBackupSystem: hasPermission(req?.session?.role, 'backup_system'),
    cacheConsentStats: store.getCacheConsentStats(),
    cacheConsentRecords: store.getCacheConsentRecords(20),
    fail2banPayload: getFail2BanDashboardPayload(req ? getNormalizedClientIp(req) : ''),
    totpPayload: {
      config: getTotpSystemConfig(),
      stats: getTotpAdoptionStats(),
    },
    aiHubPayload: getAiHubPublicState(),
  };
}

// System Settings (Desktop)
router.get(
  ['/system-settings', '/system_settings', '/system_setting'],
  requirePermission('page_system_settings'),
  requireAnyPermission('manage_system_settings', 'manage_legal_documents', 'manage_fail2ban', 'manage_system_totp', 'view_server_status', 'clear_system_cache'),
  (req: Request, res: Response) => {
    if (redirectIfWrongDevice(req, res, 'desktop', '/m_system_settings')) return;
    const startMs = Date.now();
    const today = formatYMD(getBangkokNow());
    const vm = buildSystemSettingsViewModel(req);
    res.render('system_settings', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      ...vm,
      isMobile: false,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  }
);

// System Settings (Mobile)
router.get(
  ['/m_system_settings', '/m_system_setting'],
  requirePermission('page_system_settings'),
  requireAnyPermission('manage_system_settings', 'manage_legal_documents', 'manage_fail2ban', 'manage_system_totp', 'view_server_status', 'clear_system_cache'),
  (req: Request, res: Response) => {
    if (redirectIfWrongDevice(req, res, 'mobile', '/system-settings')) return;
    const startMs = Date.now();
    const today = formatYMD(getBangkokNow());
    const vm = buildSystemSettingsViewModel(req);
    res.render('system_settings', {
      currentDateThai: formatThaiDate(today, true, true),
      currentVersion: store.getLatestVersion(),
      ...vm,
      isMobile: true,
      generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
    });
  }
);

router.post(
  ['/system-settings', '/system_settings', '/system_setting', '/m_system_settings', '/m_system_setting'],
  requirePermission('manage_system_settings'),
  (req: Request, res: Response, next) => {
    siteLogoUpload.single('site_logo')(req, res, async (err: unknown) => {
      if (err) {
        req.session.error = err instanceof Error ? err.message : 'อัปโหลดโลโก้ไม่สำเร็จ';
        const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_system_settings' : '/system-settings';
        res.redirect(appendDeviceQuery(req, target));
        return;
      }
      if (req.file) {
        await convertMulterFileToWebp(req.file, 'branding');
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    const current = store.getSystemSettings();
    const target = isEffectiveMobile(req) || req.path.startsWith('/m_') ? '/m_system_settings' : '/system-settings';

    if (String(req.body.action || '') === 'import_env') {
      const envPatch = {
        google_calendar_id: current.google_calendar_id || String(process.env.GOOGLE_CALENDAR_ID || '').trim(),
        google_client_id: current.google_client_id || String(process.env.GOOGLE_CLIENT_ID || '').trim(),
        google_client_secret: current.google_client_secret || String(process.env.GOOGLE_CLIENT_SECRET || '').trim(),
        google_refresh_token: current.google_refresh_token || String(process.env.GOOGLE_REFRESH_TOKEN || '').trim(),
        google_drive_refresh_token:
          current.google_drive_refresh_token || String(process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '').trim(),
        google_drive_folder_id:
          current.google_drive_folder_id || String(process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim(),
        mysql_host: current.mysql_host || String(process.env.MYSQL_HOST || '').trim(),
        mysql_port: current.mysql_port || String(process.env.MYSQL_PORT || '3306').trim(),
        mysql_database: current.mysql_database || String(process.env.MYSQL_DATABASE || '').trim(),
        mysql_user: current.mysql_user || String(process.env.MYSQL_USER || '').trim(),
        mysql_password: current.mysql_password || String(process.env.MYSQL_PASSWORD || ''),
        line_target_id: current.line_target_id || String(process.env.LINE_TARGET_ID || '').trim(),
        line_channel_access_token: current.line_channel_access_token || String(process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim(),
        line_channel_secret: current.line_channel_secret || String(process.env.LINE_CHANNEL_SECRET || '').trim(),
        vapid_public_key: current.vapid_public_key || String(process.env.VAPID_PUBLIC_KEY || '').trim(),
        vapid_private_key: current.vapid_private_key || String(process.env.VAPID_PRIVATE_KEY || '').trim(),
        vapid_subject: current.vapid_subject || String(process.env.VAPID_SUBJECT || '').trim(),
        smtp_host: current.smtp_host || String(process.env.SMTP_HOST || '').trim(),
        smtp_port: current.smtp_port || String(process.env.SMTP_PORT || '587').trim(),
        smtp_secure: current.smtp_secure || String(process.env.SMTP_SECURE || 'auto').trim(),
        smtp_user: current.smtp_user || String(process.env.SMTP_USER || '').trim(),
        smtp_password: current.smtp_password || String(process.env.SMTP_PASSWORD || ''),
        smtp_from_name: current.smtp_from_name || String(process.env.SMTP_FROM_NAME || '').trim(),
        smtp_from_email: current.smtp_from_email || String(process.env.SMTP_FROM_EMAIL || '').trim(),
      };
      store.updateSystemSettings(envPatch);
      resetWorkingMysqlHost();
      clearGoogleCalendarCaches();
      clearGoogleDriveCaches();
      resetVapidConfigCache();
      await store.flushMysqlAuxWrites();
      store.logAudit(actor?.username || 'admin', actorName, 'IMPORT_ENV_SETTINGS', 'system', null, 'นำเข้าค่าตั้งค่าจาก .env ลงฐานข้อมูล MySQL');
      req.session.success = 'นำเข้าค่าที่ยังว่างจากไฟล์ .env ลงในฐานข้อมูลเรียบร้อยแล้ว';
      res.redirect(appendDeviceQuery(req, target));
      return;
    }

    const prevLogo = String(current.site_logo || '').trim();
    let nextLogo = prevLogo || '/images/logo.webp';
    if (String(req.body.reset_logo || '') === '1') {
      if (req.file) {
        removeUnreferencedUploadFile(toRelativeUploadPath(req.file.path), false);
      }
      if (prevLogo.startsWith('/uploads/branding/')) {
        removeUnreferencedUploadFile(prevLogo, false);
      }
      nextLogo = '/images/logo.webp';
    } else if (req.file) {
      nextLogo = getUploadUrl(toRelativeUploadPath(req.file.path));
      if (prevLogo.startsWith('/uploads/branding/') && prevLogo !== nextLogo) {
        removeUnreferencedUploadFile(prevLogo, false);
      }
    }

    const resolveSecretField = (fieldKey: keyof typeof current, clearKey: string, stripNewlines = false): string => {
      if (String(req.body[clearKey] || '') === '1') {
        return '';
      }
      const rawVal = String(req.body[fieldKey] || '');
      const cleaned = stripNewlines ? rawVal.trim().replace(/[\r\n]+/g, '') : rawVal.trim();
      if (cleaned) return cleaned;
      return String(current[fieldKey] || '');
    };

    const portNum = Number(String(req.body.mysql_port || '').trim() || '3306');
    const cleanPort = Number.isFinite(portNum) && portNum > 0 && portNum <= 65535 ? String(Math.floor(portNum)) : '3306';
    const smtpPortNum = Number(String(req.body.smtp_port || '').trim() || '587');
    const cleanSmtpPort =
      Number.isFinite(smtpPortNum) && smtpPortNum > 0 && smtpPortNum <= 65535
        ? String(Math.floor(smtpPortNum))
        : '587';
    const rawSmtpSecure = String(req.body.smtp_secure || '').trim().toLowerCase();
    const cleanSmtpSecure = ['auto', 'ssl', 'tls', 'none'].includes(rawSmtpSecure) ? rawSmtpSecure : 'auto';

    const rawDriveFolderId = String(req.body.google_drive_folder_id || '').trim();
    if (rawDriveFolderId && !isValidDriveId(rawDriveFolderId)) {
      req.session.error = 'รูปแบบ Google Drive Folder ID ปลายทางไม่ถูกต้อง';
      res.redirect(appendDeviceQuery(req, target));
      return;
    }

    const idleTimeoutNum = Number(String(req.body.session_idle_timeout_minutes || '').trim() || '120');
    const cleanIdleTimeout = Number.isFinite(idleTimeoutNum) && idleTimeoutNum >= 0 ? Math.floor(idleTimeoutNum) : 120;

    store.updateSystemSettings({
      site_logo: nextLogo,
      site_title: String(req.body.site_title || '').trim() || 'ระบบบริหารจัดการเอกสารอิเล็กทรอนิกส์ (EDMS)',
      site_subtitle: String(req.body.site_subtitle || '').trim() || 'สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
      site_short_subtitle: String(req.body.site_short_subtitle || '').trim() || 'สนง.ปภ.จังหวัดระยอง',
      footer_text: String(req.body.footer_text || '').trim() || '© {YEAR} สำนักงานป้องกันและบรรเทาสาธารณภัยจังหวัดระยอง',
      cache_consent_text: String(req.body.cache_consent_text || '').trim() || 'เว็บไซต์นี้มีการจัดเก็บแคชและคุกกี้เพื่อเพิ่มประสิทธิภาพการใช้งานและความรวดเร็วในการแสดงผล คุณสามารถเลือกกด ยอมรับ เพื่อเปิดใช้งานแคช หรือ ไม่ยอมรับ เพื่อปิดการจัดเก็บแคชได้',
      google_calendar_id: String(req.body.google_calendar_id || '').trim(),
      google_client_id: String(req.body.google_client_id || '').trim().replace(/[\r\n]+/g, ''),
      google_client_secret: resolveSecretField('google_client_secret', 'clear_google_client_secret', true),
      google_refresh_token: resolveSecretField('google_refresh_token', 'clear_google_refresh_token', true),
      google_drive_refresh_token: resolveSecretField(
        'google_drive_refresh_token',
        'clear_google_drive_refresh_token',
        true
      ),
      google_drive_folder_id: rawDriveFolderId,
      mysql_host: String(req.body.mysql_host || '').trim(),
      mysql_port: cleanPort,
      mysql_database: String(req.body.mysql_database || '').trim(),
      mysql_user: String(req.body.mysql_user || '').trim(),
      mysql_password: resolveSecretField('mysql_password', 'clear_mysql_password', false),
      line_target_id: String(req.body.line_target_id || '').trim(),
      line_channel_access_token: resolveSecretField('line_channel_access_token', 'clear_line_channel_access_token', true),
      line_channel_secret: resolveSecretField('line_channel_secret', 'clear_line_channel_secret', true),
      vapid_public_key: String(req.body.vapid_public_key || '').trim(),
      vapid_private_key: resolveSecretField('vapid_private_key', 'clear_vapid_private_key', true),
      vapid_subject: String(req.body.vapid_subject || '').trim(),
      smtp_host: String(req.body.smtp_host || '').trim(),
      smtp_port: cleanSmtpPort,
      smtp_secure: cleanSmtpSecure,
      smtp_user: String(req.body.smtp_user || '').trim(),
      smtp_password: resolveSecretField('smtp_password', 'clear_smtp_password', false),
      smtp_from_name: String(req.body.smtp_from_name || '').trim(),
      smtp_from_email: String(req.body.smtp_from_email || '').trim(),
      session_idle_timeout_minutes: cleanIdleTimeout,
    });

    resetWorkingMysqlHost();
    clearGoogleCalendarCaches();
    clearGoogleDriveCaches();
    resetVapidConfigCache();
    await store.flushMysqlAuxWrites();

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'UPDATE_SYSTEM_SETTINGS',
      'system',
      null,
      `อัปเดตการตั้งค่าระบบ (แบรนด์ & MySQL/.env${req.file ? ' + อัปโหลดโลโก้ใหม่' : ''})`
    );

    req.session.success = 'บันทึกข้อมูลเรียบร้อยแล้ว';
    res.redirect(appendDeviceQuery(req, target));
  }
);

router.post('/api/settings/test-mysql', requirePermission('manage_system_settings'), async (req: Request, res: Response) => {
  const clearPw = String(req.body?.clear_mysql_password || '') === '1';
  const submittedPw = String(req.body?.mysql_password || '');
  const eff = store.getEffectiveEnvConfig();
  const effPw = clearPw ? '' : (submittedPw || eff.mysqlPassword);
  const result = await testMysqlConnection({
    host: String(req.body?.mysql_host || '').trim() || eff.mysqlHost,
    port: String(req.body?.mysql_port || '').trim() || eff.mysqlPort || '3306',
    database: String(req.body?.mysql_database || '').trim() || eff.mysqlDatabase,
    user: String(req.body?.mysql_user || '').trim() || eff.mysqlUser,
    password: effPw,
  });
  res.json(result);
});

router.post('/api/settings/test-gcal', requirePermission('manage_system_settings'), async (_req: Request, res: Response) => {
  const result = await testGoogleCalendarApiConnection();
  res.json(result);
});

router.post('/api/settings/generate-vapid', requirePermission('manage_system_settings'), (_req: Request, res: Response) => {
  const keys = generateNewVapidKeysPair();
  res.json({ ok: true, publicKey: keys.publicKey, privateKey: keys.privateKey });
});

router.post('/api/settings/test-smtp', requirePermission('manage_system_settings'), async (req: Request, res: Response) => {
  const clearPw = String(req.body?.clear_smtp_password || '') === '1';
  const submittedPw = String(req.body?.smtp_password || '');
  const effPw = clearPw ? '' : (submittedPw || store.getEffectiveEnvConfig().smtpPassword);
  const rawSecure = String(req.body?.smtp_secure || '').trim().toLowerCase();
  const secureMode =
    rawSecure === 'ssl' || rawSecure === 'tls' || rawSecure === 'none' || rawSecure === 'auto'
      ? rawSecure
      : undefined;
  const rawPort = Number(String(req.body?.smtp_port || '').trim());
  const result = await testSmtpConnection({
    host: req.body?.smtp_host !== undefined ? String(req.body.smtp_host).trim() : undefined,
    port: Number.isFinite(rawPort) && rawPort > 0 ? rawPort : undefined,
    secureMode,
    user: req.body?.smtp_user !== undefined ? String(req.body.smtp_user).trim() : undefined,
    password: effPw,
    fromName: req.body?.smtp_from_name !== undefined ? String(req.body.smtp_from_name).trim() : undefined,
    fromEmail: req.body?.smtp_from_email !== undefined ? String(req.body.smtp_from_email).trim() : undefined,
    testRecipient: String(req.body?.test_recipient || '').trim(),
  });
  res.json(result);
});

router.post('/api/settings/legal', requirePermission('manage_legal_documents'), async (req: Request, res: Response) => {
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() || actor.username : 'admin';
  const rawType = String(req.body?.type || '').trim().toLowerCase();
  if (rawType !== 'privacy' && rawType !== 'terms' && rawType !== 'cookie') {
    res.status(400).json({ ok: false, message: 'ประเภทเอกสารไม่ถูกต้อง (ต้องเป็น privacy, terms หรือ cookie)' });
    return;
  }
  const docType: LegalDocumentType = rawType as LegalDocumentType;

  const rawSections = Array.isArray(req.body?.sections) ? req.body.sections : [];
  const sections: LegalDocumentSection[] = rawSections
    .filter((s: unknown): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s: Record<string, unknown>, idx: number) => ({
      id: String(s.id || `section-${idx + 1}`).trim(),
      heading: String(s.heading || '').trim(),
      content: String(s.content || '').trim(),
    }))
    .filter((s: LegalDocumentSection) => s.heading || s.content);

  if (sections.length === 0) {
    res.status(400).json({ ok: false, message: 'กรุณาระบุหัวข้อเนื้อหาอย่างน้อย 1 หมวด' });
    return;
  }

  const saved = await store.saveLegalDocumentImmediate(
    docType,
    {
      title: String(req.body?.title || '').trim(),
      subtitle: String(req.body?.subtitle || '').trim(),
      version: String(req.body?.version || '').trim(),
      effective_date: String(req.body?.effective_date || '').trim(),
      summary: String(req.body?.summary || '').trim(),
      contact_org: String(req.body?.contact_org || '').trim(),
      contact_email: String(req.body?.contact_email || '').trim(),
      contact_phone: String(req.body?.contact_phone || '').trim(),
      contact_address: String(req.body?.contact_address || '').trim(),
      sections,
    },
    actorName
  );

  const docTypeNameThai = docType === 'privacy'
    ? 'นโยบายคุ้มครองข้อมูลส่วนบุคคล'
    : docType === 'cookie'
    ? 'ประกาศการใช้คุกกี้'
    : 'ข้อกำหนดการใช้งาน';

  if (saved.mysqlConfigured && !saved.mysqlSaved) {
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'UPDATE_LEGAL_DOCUMENT',
      'legal_documents',
      null,
      `แก้ไขเอกสารสาธารณะไม่สำเร็จ: ${docTypeNameThai} (MySQL Error: ${saved.mysqlError || 'ไม่สามารถเชื่อมต่อได้'})`
    );
    res.status(503).json({
      ok: false,
      mysqlSaved: false,
      mysqlConfigured: true,
      mysqlError: saved.mysqlError || null,
      message: `บันทึกข้อมูลลงฐานข้อมูล MySQL ไม่สำเร็จ: ${saved.mysqlError || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้'}`,
    });
    return;
  }

  store.logAudit(
    actor?.username || 'admin',
    actorName,
    'UPDATE_LEGAL_DOCUMENT',
    'legal_documents',
    null,
    `แก้ไขเอกสารสาธารณะ: ${docTypeNameThai} (${sections.length} หมวด${saved.mysqlSaved ? ' · บันทึก MySQL แล้ว' : ' · โหมดสำรองในเครื่อง'})`
  );

  res.json({
    ok: true,
    document: saved.document,
    mysqlSaved: saved.mysqlSaved,
    mysqlConfigured: saved.mysqlConfigured,
    mysqlError: saved.mysqlError || null,
    message: saved.mysqlSaved
      ? 'บันทึกข้อมูลลงฐานข้อมูล MySQL เรียบร้อยแล้ว'
      : 'บันทึกข้อมูลเรียบร้อยแล้ว (โหมดสำรองในเครื่อง)',
  });
});

router.post('/api/settings/legal/reset', requirePermission('manage_legal_documents'), async (req: Request, res: Response) => {
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() || actor.username : 'admin';
  const rawType = String(req.body?.type || 'all').trim().toLowerCase();
  const target: LegalDocumentType | 'all' =
    rawType === 'privacy' || rawType === 'terms' || rawType === 'cookie' ? rawType : 'all';

  const result = await store.resetLegalDocumentToDefaultsImmediate(target, actorName);
  if (result.mysqlConfigured && !result.mysqlSaved) {
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'RESET_LEGAL_DOCUMENT',
      'legal_documents',
      null,
      `รีเซ็ตเอกสารสาธารณะไม่สำเร็จ: ${target} (MySQL Error: ${result.mysqlError || 'ไม่สามารถเชื่อมต่อได้'})`
    );
    res.status(503).json({
      ok: false,
      mysqlSaved: false,
      mysqlConfigured: true,
      mysqlError: result.mysqlError || null,
      message: `รีเซ็ตข้อมูลลงฐานข้อมูล MySQL ไม่สำเร็จ: ${result.mysqlError || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้'}`,
    });
    return;
  }

  store.logAudit(
    actor?.username || 'admin',
    actorName,
    'RESET_LEGAL_DOCUMENT',
    'legal_documents',
    null,
    `สร้างข้อความเริ่มต้นอัตโนมัติสำหรับ ${target === 'all' ? 'Privacy Policy, Terms of Service และ Cookie Policy' : target}${result.mysqlSaved ? ' · บันทึก MySQL แล้ว' : ' · โหมดสำรองในเครื่อง'}`
  );

  res.json({
    ok: true,
    documents: result.documents,
    mysqlSaved: result.mysqlSaved,
    mysqlConfigured: result.mysqlConfigured,
    mysqlError: result.mysqlError || null,
    message: result.mysqlSaved
      ? 'สร้างข้อมูลเริ่มต้นอัตโนมัติและบันทึกลงฐานข้อมูล MySQL เรียบร้อยแล้ว'
      : 'สร้างข้อมูลเริ่มต้นอัตโนมัติเรียบร้อยแล้ว (โหมดสำรองในเครื่อง)',
  });
});


// Positions CRUD
router.get(['/positions', '/positions.php'], requirePermission('page_positions'), async (_req: Request, res: Response) => {
  const startMs = Date.now();
  await store.refreshPersonnelLookupsFromMysql();
  const data = store.getData();
  const today = formatYMD(getBangkokNow());
  const usageCounts: Record<string, number> = {};
  for (const person of (data.responsible_persons || [])) {
    if (person.is_transferred) continue;
    const pos = String(person.position || '').trim();
    if (pos) usageCounts[pos] = (usageCounts[pos] || 0) + 1;
  }
  res.render('positions', {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    positionList: data.position_options || [],
    positionUsageCounts: usageCounts,
    actionMessage: res.locals.flashSuccess || res.locals.flashError || null,
    actionType: res.locals.flashError ? 'error' : 'success',
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

router.post(['/positions', '/positions.php'], requirePermission('manage_positions'), async (req: Request, res: Response) => {
  const data = store.getData();
  const action = String(req.body.action || '');
  const name = String(req.body.name || '').trim();
  const id = Number(req.body.id);
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';

  if (action === 'add' && name) {
    const duplicate = (data.position_options || []).some(
      (p) => p.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      req.session.error = `มีตำแหน่ง "${name}" อยู่ในระบบแล้ว`;
    } else {
      const nextPosId =
        data.nextIds.positions ||
        (data.position_options || []).reduce((m, p) => Math.max(m, p.id || 0), 0) + 1;
      data.nextIds.positions = nextPosId + 1;
      const newItem = { id: nextPosId, name };
      data.position_options.push(newItem);
      await store.syncSimpleOptionWrite('position_options', newItem, true);
      store.logAudit(actor?.username || 'admin', actorName, 'CREATE_POSITION', 'position', newItem.id, `เพิ่มตำแหน่ง: ${name}`);
      req.session.success = 'เพิ่มข้อมูลตำแหน่งเรียบร้อยแล้ว';
    }
  } else if (action === 'edit' && id && name) {
    const item = (data.position_options || []).find((p) => p.id === id);
    if (!item) {
      req.session.error = 'ไม่พบข้อมูลตำแหน่งที่ต้องการแก้ไข';
    } else {
      const duplicate = (data.position_options || []).some(
        (p) => p.id !== id && p.name.trim().toLowerCase() === name.toLowerCase()
      );
      if (duplicate) {
        req.session.error = `มีตำแหน่ง "${name}" อยู่ในระบบแล้ว`;
      } else {
        const oldName = item.name;
        item.name = name;
        await store.syncSimpleOptionWrite('position_options', item, false);
        store.logAudit(
          actor?.username || 'admin',
          actorName,
          'UPDATE_POSITION',
          'position',
          id,
          `แก้ไขตำแหน่ง: ${oldName} -> ${name}`
        );
        req.session.success = 'แก้ไขข้อมูลตำแหน่งเรียบร้อยแล้ว';
      }
    }
  } else if (action === 'delete' && id) {
    const item = (data.position_options || []).find((p) => p.id === id);
    if (item) {
      data.position_options = data.position_options.filter((p) => p.id !== id);
      await store.syncSimpleOptionDelete('position_options', id);
      store.save();
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_POSITION', 'position', id, `ลบตำแหน่ง: ${item.name}`);
      req.session.success = 'ลบข้อมูลตำแหน่งเรียบร้อยแล้ว';
    } else {
      req.session.error = 'ไม่พบข้อมูลตำแหน่งที่ต้องการลบ';
    }
  }
  res.redirect('/positions');
});

// Departments CRUD (AJAX JSON POST)
router.get(['/departments', '/departments.php'], requirePermission('page_departments'), (req: Request, res: Response) => {
  const startMs = Date.now();
  const data = store.getData();
  const today = formatYMD(getBangkokNow());
  const searchQuery = String(req.query.search || '').trim();
  const showDuplicatesOnly = String(req.query.dup || '') === '1';

  const usageByExactName = buildEventFieldUsageMap((data.events || []).filter((e) => !e.is_deleted), 'department');
  const dupAnalysis = analyzeOptionDuplicates(data.department_options || [], usageByExactName);

  let filtered = data.department_options || [];
  if (searchQuery) {
    const qLower = searchQuery.toLowerCase();
    filtered = filtered.filter((d) => d.name.toLowerCase().includes(qLower));
  }
  if (showDuplicatesOnly) {
    filtered = filtered.filter((d) => Boolean(dupAnalysis.byId[d.id]));
  }

  res.render('departments', {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    totalDepartments: (data.department_options || []).length,
    searchQuery,
    showDuplicatesOnly,
    departments: filtered,
    allDepartments: (data.department_options || []).map((d) => ({ id: d.id, name: d.name })),
    duplicateSummary: dupAnalysis,
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

router.post(['/departments', '/departments.php'], requirePermission('page_departments'), async (req: Request, res: Response) => {
  const data = store.getData();
  const action = String(req.body.action || '');
  const name = String(req.body.department_name || '').trim().replace(/\s+/g, ' ');
  const id = Number(req.body.department_id);
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';

  if (action === 'check_duplicates') {
    const usageByExactName = buildEventFieldUsageMap((data.events || []).filter((e) => !e.is_deleted), 'department');
    const dupAnalysis = analyzeOptionDuplicates(data.department_options || [], usageByExactName);
    res.json({
      success: true,
      total: dupAnalysis.total,
      duplicateGroupCount: dupAnalysis.duplicateGroupCount,
      duplicateExtraCount: dupAnalysis.duplicateExtraCount,
      duplicateTotalItemsCount: dupAnalysis.duplicateTotalItemsCount,
      groups: dupAnalysis.groups,
    });
    return;
  }

  if (!hasPermission(actor?.role, 'manage_master_options')) {
    res.status(403).json({ success: false, message: 'ไม่มีสิทธิ์เพิ่ม แก้ไข หรือลบข้อมูลหน่วยงาน' });
    return;
  }

  if (action === 'delete_duplicates') {
    const usageByExactName = buildEventFieldUsageMap((data.events || []).filter((e) => !e.is_deleted), 'department');
    const dupAnalysis = analyzeOptionDuplicates(data.department_options || [], usageByExactName);
    if (dupAnalysis.duplicateExtraCount === 0) {
      res.json({ success: true, deletedCount: 0, message: 'ไม่พบหน่วยงานที่มีข้อความซ้ำกันในระบบ' });
      return;
    }

    const mode = String(req.body.mode || 'auto');
    const requestedIds = parseDuplicateDeleteIds(req.body.ids ?? req.body['ids[]']);
    const allowedExtraIds = new Set<number>(dupAnalysis.groups.flatMap((g) => g.extraIds));
    const allDupIds = new Set<number>(Object.keys(dupAnalysis.byId).map(Number));

    let idsToDelete: number[] = [];
    if (mode === 'selected' && requestedIds.length > 0) {
      const requestedSet = new Set(requestedIds.filter((x) => allDupIds.has(x)));
      for (const g of dupAnalysis.groups) {
        const groupSelected = g.items.filter((it) => requestedSet.has(it.id));
        if (groupSelected.length >= g.items.length) {
          idsToDelete.push(...groupSelected.filter((it) => !it.isPrimary).map((it) => it.id));
        } else {
          idsToDelete.push(...groupSelected.map((it) => it.id));
        }
      }
    } else {
      idsToDelete = [...allowedExtraIds];
    }

    const deleteSet = new Set(idsToDelete);
    const removedItems = (data.department_options || []).filter((d) => deleteSet.has(d.id));
    if (removedItems.length === 0) {
      res.json({ success: false, deletedCount: 0, message: 'ไม่พบรายการซ้ำที่เลือกสำหรับลบ' });
      return;
    }

    data.department_options = (data.department_options || []).filter((d) => !deleteSet.has(d.id));
    for (const item of removedItems) {
      await store.syncSimpleOptionDelete('department_options', item.id);
    }
    store.save();
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'DELETE_DUPLICATE_DEPARTMENT',
      'department',
      removedItems[0].id,
      `ลบหน่วยงานที่ซ้ำจำนวน ${removedItems.length} รายการ: ${removedItems.map((i) => `#${i.id} ${i.name}`).slice(0, 5).join(', ')}`
    );
    res.json({
      success: true,
      deletedCount: removedItems.length,
      message: `ลบหน่วยงานที่มีข้อความซ้ำเรียบร้อยแล้ว (${removedItems.length} รายการ)`,
    });
    return;
  }

  if (action === 'add' && name) {
    const norm = normalizeOptionText(name);
    const dup = (data.department_options || []).find((d) => normalizeOptionText(d.name) === norm);
    if (dup) {
      res.json({ success: false, message: `มีหน่วยงาน "${name}" อยู่ในระบบแล้ว (ซ้ำกับรหัส #${dup.id})` });
      return;
    }
    const newDept = { id: data.nextIds.departments++, name };
    data.department_options.push(newDept);
    await store.syncSimpleOptionWrite('department_options', newDept, true);
    store.logAudit(actor?.username || 'admin', actorName, 'CREATE_DEPARTMENT', 'department', newDept.id, `เพิ่มหน่วยงาน: ${name}`);
    res.json({ success: true, message: 'เพิ่มหน่วยงานเรียบร้อยแล้ว' });
    return;
  }
  if (action === 'edit' && id && name) {
    const dept = data.department_options.find((d) => d.id === id);
    if (!dept) {
      res.json({ success: false, message: 'ไม่พบหน่วยงาน' });
      return;
    }
    const norm = normalizeOptionText(name);
    const dup = (data.department_options || []).find((d) => d.id !== id && normalizeOptionText(d.name) === norm);
    if (dup) {
      res.json({ success: false, message: `มีหน่วยงาน "${name}" อยู่ในระบบแล้ว (ซ้ำกับรหัส #${dup.id})` });
      return;
    }
    dept.name = name;
    await store.syncSimpleOptionWrite('department_options', dept, false);
    store.logAudit(actor?.username || 'admin', actorName, 'UPDATE_DEPARTMENT', 'department', id, `แก้ไขหน่วยงาน: ${name}`);
    res.json({ success: true, message: 'แก้ไขหน่วยงานเรียบร้อยแล้ว' });
    return;
  }
  if (action === 'delete' && id) {
    const dept = data.department_options.find((d) => d.id === id);
    data.department_options = data.department_options.filter((d) => d.id !== id);
    await store.syncSimpleOptionDelete('department_options', id);
    store.save();
    store.logAudit(actor?.username || 'admin', actorName, 'DELETE_DEPARTMENT', 'department', id, `ลบหน่วยงาน: ${dept?.name || id}`);
    res.json({ success: true, message: 'ลบหน่วยงานเรียบร้อยแล้ว' });
    return;
  }
  res.json({ success: false, message: 'ข้อมูลไม่ถูกต้อง' });
});


// Persons CRUD (Personnel Master Data only — separated from Duty Status)
router.get(['/persons', '/persons.php'], requirePermission('page_persons'), async (req: Request, res: Response) => {
  const startMs = Date.now();
  await store.expireCompletedDutyStatuses();
  const lookups = await store.refreshPersonnelLookupsFromMysql();
  const data = store.getData();
  const now = getBangkokNow();
  const today = formatYMD(now);
  const nowSQL = formatDateTimeSQL(now);
  const search = String(req.query.search || '').trim();
  const filterGroup = String(req.query.group ?? '-1');
  const filterStaffType = String(req.query.staff_type || 'all');

  const groupMap = new Map<number, string>();
  for (const g of lookups.group_options) {
    groupMap.set(Number(g.id), g.name);
  }

  syncCollectiveResponsiblePersonsInStore(data, groupMap);
  store.save();

  const allUsers = data.users || [];
  const allPersonsRaw = data.responsible_persons || [];
  const enrichedPersons = enrichResponsiblePersons(
    allPersonsRaw,
    groupMap,
    data.ceremonial_teams
  );
  const individualPersons = enrichedPersons.filter((p) => {
    if (p.isCollective) return false;
    return !isHiddenCollectiveOrSummaryPerson(p, data.ceremonial_teams);
  });
  const splitLegacyName = (rawFull?: string | null): { first: string; last: string } => {
    const cleaned = String(rawFull || '').trim().replace(/\s+/g, ' ');
    if (!cleaned) return { first: '', last: '' };
    const parts = cleaned.split(' ');
    if (parts.length === 1) return { first: parts[0], last: '' };
    return { first: parts[0], last: parts.slice(1).join(' ') };
  };
  const allPersons = individualPersons.map((p) => {
    const cat = classifyDutyCategory(p);
    const active = isDutyStatusActiveNow(p, nowSQL);
    let cleanFirstName = String(p.first_name || '').trim();
    let cleanLastName = String(p.last_name || '').trim();
    if (!cleanFirstName && !cleanLastName && p.full_name) {
      const split = splitLegacyName(p.full_name);
      cleanFirstName = split.first;
      cleanLastName = split.last;
    }
    const cleanFullName = [cleanFirstName, cleanLastName].filter(Boolean).join(' ') || String(p.full_name || '').trim();
    const displayName = cleanFullName || p.name;
    const actingRole = getPersonActingRole(p);
    const actingTag = actingRole?.actingTag || '';
    const actingPositionLabel = actingRole ? actingRole.position : String(p.acting_position || '').trim();
    const actingGroupName = actingRole
      ? (groupMap.get(Number(p.acting_group ?? actingRole.groupId)) || '')
      : '';
    const transferFileRel = String(p.transfer_file_name || '').trim();
    const transferFileUrl = transferFileRel ? getUploadUrl(transferFileRel) : '';
    const transferFileDisplayName = transferFileRel ? getUploadDisplayName(transferFileRel) : '';
    const transferFileIcon = transferFileRel ? getFileIcon(transferFileRel) : '';
    const transferFileSize = transferFileRel ? getRealFileSize(transferFileRel) : null;
    const transferDateThai = p.transfer_date ? formatThaiShortDate(p.transfer_date) : '';

    const avatarInfo = resolvePersonProfileAvatar(p, allUsers, allPersonsRaw);
    const linkedUser = avatarInfo.linkedUser;
    const linkedUserHasImage = Boolean(linkedUser && String(linkedUser.profile_image || linkedUser.avatar || '').trim());
    const linkedUserRole = linkedUser?.role || '';
    const memberList = Array.isArray(p.memberList)
      ? p.memberList.map((m) => {
          const matchedMember = allPersonsRaw.find((rp) => Number(rp.id) === Number(m.id)) || {
            id: m.id,
            name: m.name,
            email: m.email,
          };
          const memberAvatarInfo = resolvePersonProfileAvatar(matchedMember, allUsers, allPersonsRaw);
          return {
            ...m,
            displayName: m.name,
            avatar: memberAvatarInfo.avatar,
            role: memberAvatarInfo.linkedUser?.role || '',
          };
        })
      : [];
    return {
      ...p,
      first_name: cleanFirstName,
      last_name: cleanLastName,
      full_name: cleanFullName,
      displayName,
      actingTag,
      actingPositionLabel,
      actingGroupName,
      is_transferred: Boolean(p.is_transferred),
      transfer_date: p.transfer_date || '',
      transferDateThai,
      transfer_location: p.transfer_location || '',
      transfer_note: p.transfer_note || '',
      transfer_file_name: transferFileRel || '',
      transferFileUrl,
      transferFileDisplayName,
      transferFileIcon,
      transferFileSize,
      resolvedAvatar: avatarInfo.avatar,
      avatarSource: avatarInfo.source,
      linkedUserUsername: linkedUser?.username || '',
      linkedUserRole,
      linkedUserHasImage,
      memberList,
      dutyCategory: active ? cat : 'normal',
    };
  });

  const activeAll = allPersons.filter((p) => !p.is_transferred);
  const transferredAll = allPersons.filter((p) => p.is_transferred);
  const stats = {
    total: activeAll.length,
    allWithTransferred: allPersons.length,
    officeStaff: activeAll.filter((p) => p.is_office_staff !== 0).length,
    externalStaff: activeAll.filter((p) => p.is_office_staff === 0).length,
    normalCount: activeAll.filter((p) => p.dutyCategory === 'normal').length,
    activeLeaveCount: activeAll.filter((p) => p.dutyCategory === 'leave').length,
    activeTravelCount: activeAll.filter((p) => p.dutyCategory === 'travel').length,
    actingCount: activeAll.filter((p) => Boolean(p.actingTag)).length,
    transferredCount: transferredAll.length,
  };

  const filtered = allPersons.filter((p) => {
    if (search) {
      const q = search.toLowerCase();
      const hit =
        p.name.toLowerCase().includes(q) ||
        (p.first_name || '').toLowerCase().includes(q) ||
        (p.last_name || '').toLowerCase().includes(q) ||
        (p.full_name || '').toLowerCase().includes(q) ||
        (p.nickname || '').toLowerCase().includes(q) ||
        (p.position || '').toLowerCase().includes(q) ||
        (p.acting_position || '').toLowerCase().includes(q) ||
        (p.actingTag || '').toLowerCase().includes(q) ||
        (p.transfer_location || '').toLowerCase().includes(q) ||
        (p.transfer_note || '').toLowerCase().includes(q) ||
        (p.groupName || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.line_target_id || '').toLowerCase().includes(q) ||
        (p.linkedUserRole || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (filterGroup !== '-1' && String(p.group ?? 0) !== filterGroup) return false;
    if (filterStaffType === 'office' && (p.is_transferred || p.is_office_staff === 0)) return false;
    if (filterStaffType === 'external' && (p.is_transferred || p.is_office_staff !== 0)) return false;
    if (filterStaffType === 'acting' && (p.is_transferred || !p.actingTag)) return false;
    if (filterStaffType === 'transferred' && !p.is_transferred) return false;
    return true;
  });

  const activePersons = filtered.filter((p) => !p.is_transferred);
  const transferredPersons = filtered.filter((p) => p.is_transferred);

  res.render('persons', {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    stats,
    search,
    filterGroup,
    filterStaffType,
    persons: filtered,
    activePersons,
    transferredPersons,
    positionOptions: lookups.position_options,
    groupOptions: lookups.group_options,
    actingRoleOptions: ACTING_ROLE_DEFINITIONS,
    discoveredLineTargets: data.line_discovered_targets || [],
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

router.post(
  ['/persons', '/persons.php'],
  requirePermission('manage_persons'),
  personFilesUpload.fields([
    { name: 'profile_image', maxCount: 1 },
    { name: 'transfer_file', maxCount: 1 },
  ]),
  optimizePersonUploads,
  async (req: Request, res: Response) => {
    const data = store.getData();
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
    const wantsJson =
      String(req.headers.accept || '').includes('application/json') ||
      req.headers['x-requested-with'] === 'XMLHttpRequest';
    const filesMap = (req.files && !Array.isArray(req.files) ? req.files : {}) as Record<string, Express.Multer.File[]>;
    const profileImageFile = filesMap.profile_image?.[0] || req.file || undefined;
    const transferDocFile = filesMap.transfer_file?.[0] || undefined;

    const cleanupUploadedPersonFiles = () => {
      if (profileImageFile) removeUnreferencedUploadFile(toRelativeUploadPath(profileImageFile.path), false);
      if (transferDocFile) removeUnreferencedUploadFile(toRelativeUploadPath(transferDocFile.path), false);
    };

    if (req.body.delete_person) {
      cleanupUploadedPersonFiles();
      const id = Number(req.body.person_id);
      const removed = data.responsible_persons.find((p) => p.id === id);
      const oldPersonImg = removed ? (removed.profile_image || removed.avatar || null) : null;
      const oldTransferFile = removed ? (removed.transfer_file_name || null) : null;
      data.responsible_persons = data.responsible_persons.filter((p) => p.id !== id);
      await store.syncPersonDelete(id);
      if (oldPersonImg) {
        removeUnreferencedUploadFile(
          oldPersonImg,
          isAvatarFileStillReferenced(data.users, data.responsible_persons, oldPersonImg)
        );
      }
      if (oldTransferFile) {
        removeUnreferencedUploadFile(
          oldTransferFile,
          isPersonTransferFileStillReferenced(data.responsible_persons, oldTransferFile)
        );
      }
      store.logAudit(actor?.username || 'admin', actorName, 'DELETE_PERSON', 'person', id, `ลบบุคลากร: ${removed?.name || id}`);
      req.session.success = 'ลบข้อมูลบุคลากรเรียบร้อยแล้ว';
      if (wantsJson) {
        res.json({ success: true, redirect: '/persons', message: req.session.success });
        return;
      }
      res.redirect('/persons');
      return;
    }

    if (req.body.save_person) {
      const id = Number(req.body.person_id);
      const rawGroup = Number(req.body.group);
      const rawLineTargetId = String(req.body.line_target_id || '').replace(/\s+/g, '').slice(0, 120);
      const rawNickname = String(req.body.nickname || '').trim().slice(0, 120);
      const rawTagName = String(req.body.name || '').trim().replace(/\s+/g, '');
      const rawFirstName = String(req.body.first_name || '').trim().slice(0, 150);
      const rawLastName = String(req.body.last_name || '').trim().slice(0, 150);
      const rawFullName =
        [rawFirstName, rawLastName].filter(Boolean).join(' ').trim().slice(0, 255) ||
        String(req.body.full_name || '').trim().slice(0, 255);
      const isTransferred = req.body.is_transferred ? 1 : 0;
      const rawActingPos = isTransferred ? '' : String(req.body.acting_position || '').trim();
      const actingRole = rawActingPos ? resolveActingRoleByPosition(rawActingPos) : undefined;
      const actingPosition = actingRole ? actingRole.position : (rawActingPos || null);
      const actingGroup = actingRole ? actingRole.groupId : null;
      const rawTransferDate = parseInputDate(req.body.transfer_date ? String(req.body.transfer_date) : undefined);
      const transferDate = rawTransferDate && /^\d{4}-\d{2}-\d{2}$/.test(rawTransferDate) ? rawTransferDate : null;
      const transferLocation = String(req.body.transfer_location || '').trim().slice(0, 255) || null;
      const transferNote = String(req.body.transfer_note || '').trim().slice(0, 500) || null;

      const profilePayload = {
        name: rawTagName,
        first_name: rawFirstName || null,
        last_name: rawLastName || null,
        full_name: rawFullName || null,
        nickname: rawNickname || null,
        position: String(req.body.position || '').trim(),
        acting_position: actingPosition,
        acting_group: actingGroup,
        is_transferred: isTransferred,
        transfer_date: transferDate,
        transfer_location: transferLocation,
        transfer_note: transferNote,
        email: String(req.body.email || '').trim(),
        phone: String(req.body.phone || '').trim(),
        line_target_id: rawLineTargetId || null,
        is_office_staff: req.body.is_office_staff ? 1 : 0,
        group: Number.isFinite(rawGroup) ? rawGroup : 0,
      };

      if (!profilePayload.name) {
        cleanupUploadedPersonFiles();
        const errMsg = 'กรุณาระบุแท็คบุคลากร';
        if (wantsJson) {
          res.status(400).json({ success: false, message: errMsg });
          return;
        }
        req.session.error = errMsg;
        res.redirect('/persons');
        return;
      }

      const uploadedAvatarUrl = profileImageFile ? getUploadUrl(toRelativeUploadPath(profileImageFile.path)) : null;
      const removeProfileImage = req.body.remove_profile_image === '1';
      const uploadedTransferRelPath = transferDocFile ? toRelativeUploadPath(transferDocFile.path) : null;
      const removeTransferFile = req.body.remove_transfer_file === '1';

      if (id) {
        const existing = data.responsible_persons.find((p) => p.id === id);
        if (existing) {
          const oldPersonImg = existing.profile_image || existing.avatar || null;
          const oldTransferFile = existing.transfer_file_name || null;
          Object.assign(existing, profilePayload);
          if (isTransferred) {
            existing.status_category = 'normal';
            existing.leave_type = null;
            existing.location = null;
            existing.start_datetime = null;
            existing.end_datetime = null;
            existing.details = null;
            // Remove transferred person from active ceremonial teams
            for (const team of [...(data.ceremonial_teams || [])]) {
              const hadMember = Array.isArray(team.member_ids) && team.member_ids.some((mid) => Number(mid) === id);
              const wasLeader = Number(team.leader_id) === id;
              if (hadMember || wasLeader) {
                await store.saveCeremonialTeam({
                  ...team,
                  leader_id: wasLeader ? null : team.leader_id,
                  member_ids: (team.member_ids || []).filter((mid) => Number(mid) !== id),
                });
              }
            }
            // Unlink active user accounts pointing to this transferred person
            for (const u of data.users || []) {
              if (Number(u.person_id) === id) {
                u.person_id = null;
                await store.syncUserWrite(u, false);
              }
            }
          }

          if (uploadedTransferRelPath) {
            existing.transfer_file_name = uploadedTransferRelPath;
          } else if (removeTransferFile) {
            existing.transfer_file_name = null;
          }

          const linkedUser = isTransferred
            ? undefined
            : findLinkedUserForPerson(existing, data.users || [], data.responsible_persons || []);
          const oldUserImg = linkedUser ? (linkedUser.profile_image || linkedUser.avatar || null) : null;
          let avatarChanged = false;
          if (uploadedAvatarUrl) {
            existing.profile_image = uploadedAvatarUrl;
            existing.avatar = uploadedAvatarUrl;
            avatarChanged = true;
            if (linkedUser) {
              linkedUser.profile_image = uploadedAvatarUrl;
              linkedUser.avatar = uploadedAvatarUrl;
              await store.syncUserWrite(linkedUser, false);
            }
          } else if (removeProfileImage) {
            existing.profile_image = null;
            existing.avatar = null;
            avatarChanged = true;
            if (linkedUser) {
              linkedUser.profile_image = null;
              linkedUser.avatar = null;
              await store.syncUserWrite(linkedUser, false);
            }
          }
          await store.syncPersonProfileWrite(existing, false);
          if (avatarChanged) {
            if (oldPersonImg && oldPersonImg !== existing.profile_image) {
              removeUnreferencedUploadFile(
                oldPersonImg,
                isAvatarFileStillReferenced(data.users, data.responsible_persons, oldPersonImg)
              );
            }
            if (oldUserImg && oldUserImg !== existing.profile_image && oldUserImg !== oldPersonImg) {
              removeUnreferencedUploadFile(
                oldUserImg,
                isAvatarFileStillReferenced(data.users, data.responsible_persons, oldUserImg)
              );
            }
          }
          if (oldTransferFile && oldTransferFile !== existing.transfer_file_name) {
            removeUnreferencedUploadFile(
              oldTransferFile,
              isPersonTransferFileStillReferenced(data.responsible_persons, oldTransferFile)
            );
          }
          const actingNote = actingRole ? ` (รักษาการ: ${actingRole.actingTag})` : '';
          const transferStatusNote = isTransferred ? ' [ย้าย/พ้นตำแหน่ง]' : '';
          store.logAudit(
            actor?.username || 'admin',
            actorName,
            'UPDATE_PERSON',
            'person',
            id,
            `อัปเดตข้อมูลบุคลากร: ${profilePayload.full_name || profilePayload.name} (แท็ค ${profilePayload.name})${actingNote}${transferStatusNote}`
          );
          req.session.success = 'อัปเดตข้อมูลบุคลากรเรียบร้อยแล้ว';
        } else {
          cleanupUploadedPersonFiles();
        }
      } else {
        const newPerson = {
          id: data.nextIds.persons++,
          ...profilePayload,
          transfer_file_name: uploadedTransferRelPath || null,
          profile_image: uploadedAvatarUrl,
          avatar: uploadedAvatarUrl,
          observance: 'อิสระ',
          status_category: 'normal' as const,
          leave_type: null,
          location: null,
          start_datetime: null,
          end_datetime: null,
          details: null,
        };
        data.responsible_persons.push(newPerson);
        const linkedUser = isTransferred
          ? undefined
          : findLinkedUserForPerson(newPerson, data.users || [], data.responsible_persons || []);
        const oldUserImg = linkedUser ? (linkedUser.profile_image || linkedUser.avatar || null) : null;
        if (uploadedAvatarUrl && linkedUser) {
          linkedUser.profile_image = uploadedAvatarUrl;
          linkedUser.avatar = uploadedAvatarUrl;
          await store.syncUserWrite(linkedUser, false);
          if (oldUserImg && oldUserImg !== uploadedAvatarUrl) {
            removeUnreferencedUploadFile(
              oldUserImg,
              isAvatarFileStillReferenced(data.users, data.responsible_persons, oldUserImg)
            );
          }
        }
        await store.syncPersonProfileWrite(newPerson, true);
        store.logAudit(
          actor?.username || 'admin',
          actorName,
          'CREATE_PERSON',
          'person',
          newPerson.id,
          `เพิ่มบุคลากร: ${profilePayload.full_name || profilePayload.name} (แท็ค ${profilePayload.name})`
        );
        req.session.success = 'เพิ่มบุคลากรใหม่เรียบร้อยแล้ว';
      }
      const groupMap = new Map<number, string>();
      for (const g of (data.group_options || [])) groupMap.set(Number(g.id), g.name);
      syncCollectiveResponsiblePersonsInStore(data, groupMap);
      store.save();

      if (wantsJson) {
        res.json({
          success: true,
          redirect: '/persons',
          avatarUrl: uploadedAvatarUrl,
          message: req.session.success || 'บันทึกข้อมูลบุคลากรเรียบร้อยแล้ว',
        });
        return;
      }
    } else {
      cleanupUploadedPersonFiles();
    }
    if (wantsJson) {
      res.status(400).json({ success: false, message: 'ไม่พบข้อมูลที่ต้องการบันทึก' });
      return;
    }
    res.redirect('/persons');
  }
);


// Upload image for Changelog rich editor
router.post('/api/changelog/upload-image', requirePermission('manage_changelog'), (req: Request, res: Response) => {
  changelogImageUpload.single('image')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ ok: false, message: err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ ok: false, message: 'ไม่พบไฟล์รูปภาพ' });
      return;
    }
    await convertMulterFileToWebp(req.file, 'changelog');
    const url = getUploadUrl(toRelativeUploadPath(req.file.path));
    res.json({ ok: true, url, filename: decodeUploadedFilename(req.file.originalname), size: req.file.size });
  });
});

// Sync missing App Versions into MySQL
router.post('/add_changelog/sync-app-versions', requirePermission('manage_changelog'), async (req: Request, res: Response) => {
  const result = await store.syncMissingAppVersionsToMysql();
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';
  if (result.ok) {
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'SYNC_APP_CHANGELOG',
      'changelog',
      null,
      result.message
    );
    req.session.success = result.message;
  } else {
    req.session.error = result.message;
  }
  res.redirect('/add_changelog');
});

// Add / Manage Changelog
router.get(['/add_changelog', '/add_changelog.php'], requirePermission('manage_changelog'), (req: Request, res: Response) => {
  const startMs = Date.now();
  const data = store.getData();
  const today = formatYMD(getBangkokNow());
  const editId = Number(req.query.edit);
  const rawEdit = editId ? data.changelog.find((c) => Number(c.id) === editId) || null : null;
  const editData = rawEdit
    ? {
        ...rawEdit,
        changes: sanitizeChangelogHtml(rawEdit.changes),
      }
    : null;

  const search = String(req.query.search || '').trim();
  const filterType = String(req.query.type || '').trim();

  const typeConfig: Record<ChangeType, { label: string; shortLabel: string; icon: string; color: string; hex: string }> = {
    added: { label: 'ฟีเจอร์ใหม่ (Added)', shortLabel: 'ฟีเจอร์ใหม่', icon: 'plus-circle-fill', color: '#10b981', hex: '16,185,129' },
    improved: { label: 'ปรับปรุง (Improved)', shortLabel: 'ปรับปรุง', icon: 'lightning-charge-fill', color: '#0ea5e9', hex: '14,165,233' },
    fixed: { label: 'แก้ไขบั๊ก (Fixed)', shortLabel: 'แก้ไขบั๊ก', icon: 'wrench-adjustable-circle-fill', color: '#f59e0b', hex: '245,158,11' },
    security: { label: 'ความปลอดภัย (Security)', shortLabel: 'ความปลอดภัย', icon: 'shield-check', color: '#8b5cf6', hex: '139,92,246' },
    deprecated: { label: 'เลิกใช้งาน (Deprecated)', shortLabel: 'เลิกใช้งาน', icon: 'exclamation-triangle-fill', color: '#f97316', hex: '249,115,22' },
    removed: { label: 'นำออก (Removed)', shortLabel: 'นำออก', icon: 'trash-fill', color: '#ef4444', hex: '239,68,68' },
  };

  const allSorted = [...data.changelog]
    .sort((a, b) => {
      if (b.release_date !== a.release_date) return b.release_date.localeCompare(a.release_date);
      return Number(b.id) - Number(a.id);
    })
    .map((log) => {
      const formatted = formatChangelogEntryContent(log.changes);
      const cfg = typeConfig[log.change_type] || typeConfig.improved;
      return {
        ...log,
        changesHtml: formatted.textHtml,
        images: formatted.images,
        plainText: formatted.plainText,
        releaseDateThai: formatThaiDate(log.release_date, false, true),
        changeTypeLabel: cfg.shortLabel,
        typeCfg: cfg,
        source: log.source || 'database',
      };
    });

  const statsByType: Record<string, number> = {
    added: 0,
    improved: 0,
    fixed: 0,
    security: 0,
    deprecated: 0,
    removed: 0,
  };
  let totalImagesCount = 0;
  for (const log of allSorted) {
    if (statsByType[log.change_type] !== undefined) {
      statsByType[log.change_type]++;
    }
    totalImagesCount += (log.images || []).length;
  }
  const uniqueVersionCount = new Set(allSorted.map((c) => c.version)).size;
  const latestRelease = allSorted[0]?.releaseDateThai || '-';

  const filtered = allSorted.filter((log) => {
    if (filterType && log.change_type !== filterType) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        log.version.toLowerCase().includes(q) ||
        log.plainText.toLowerCase().includes(q) ||
        (log.author || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const mediaEntryCount = allSorted.filter((c) => c.images.length > 0).length;
  const appPendingSyncCount = allSorted.filter((c) => c.source === 'app').length;
  const mysqlStatus = store.getMysqlStatus();

  res.render('add_changelog', {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    today,
    editData,
    changelogs: filtered,
    allLogs: allSorted,
    totalCount: allSorted.length,
    uniqueVersionCount,
    latestRelease,
    totalImagesCount,
    statsByType,
    mediaEntryCount,
    appPendingSyncCount,
    mysqlConnected: mysqlStatus.connected,
    typeConfig,
    search,
    filterType,
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

router.post(['/add_changelog', '/add_changelog.php'], requirePermission('manage_changelog'), async (req: Request, res: Response) => {
  const data = store.getData();
  const nowSQL = formatDateTimeSQL(getBangkokNow());
  const action = String(req.body.action || 'add');
  const id = Number(req.body.id);
  const actor = res.locals.currentUser;
  const actorName = actor ? `${actor.first_name} ${actor.last_name}`.trim() : 'admin';

  if (action === 'delete' && id) {
    const removed = data.changelog.find((c) => Number(c.id) === id);
    data.changelog = data.changelog.filter((c) => Number(c.id) !== id);
    if (removed) {
      store.dismissAppVersion(removed.version);
      if (removed.source !== 'app') {
        await store.syncChangelogDelete(id);
      }
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'DELETE_CHANGELOG',
        'changelog',
        id,
        `ลบบันทึกเวอร์ชัน: v${removed.version}`
      );
    }
    store.save();
    await store.flushMysqlAuxWrites();
    req.session.success = 'ลบบันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว';
    res.redirect('/add_changelog');
    return;
  }

  const version = String(req.body.version || '').trim().replace(/^v+/i, '');
  const releaseDate = String(req.body.release_date || formatYMD(getBangkokNow())).trim();
  const changeType = (String(req.body.change_type || 'added') as ChangeType);
  const author = String(req.body.author || '').trim() || actorName;
  const changes = sanitizeChangelogHtml(String(req.body.changes || '').trim());

  if (!version || !changes) {
    req.session.error = 'กรุณาระบุหมายเลขเวอร์ชันและรายละเอียดการเปลี่ยนแปลง';
    res.redirect(action === 'edit' && id ? `/add_changelog?edit=${id}#changelogFormCard` : '/add_changelog');
    return;
  }

  if (action === 'edit' && id) {
    const item = data.changelog.find((c) => Number(c.id) === id);
    if (item) {
      const duplicate = data.changelog.find(
        (c) => Number(c.id) !== id && normalizeVersionKey(c.version) === normalizeVersionKey(version)
      );
      if (duplicate) {
        req.session.error = `เวอร์ชัน v${version} มีอยู่ในระบบแล้ว กรุณาใช้หมายเลขเวอร์ชันที่ไม่ซ้ำกัน`;
        res.redirect(`/add_changelog?edit=${id}#changelogFormCard`);
        return;
      }
      item.version = version;
      item.release_date = releaseDate;
      item.change_type = changeType;
      item.author = author;
      item.changes = changes;
      item.source = 'database';
      await store.syncChangelogWrite(item, false);
      await store.flushMysqlAuxWrites();
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'UPDATE_CHANGELOG',
        'changelog',
        item.id,
        `แก้ไขบันทึกเวอร์ชัน: v${version}`
      );
      req.session.success = `แก้ไขบันทึกการเปลี่ยนแปลง v${version} เรียบร้อยแล้ว`;
    } else {
      req.session.error = `ไม่พบข้อมูลบันทึกการเปลี่ยนแปลงรหัส #${id}`;
      res.redirect('/add_changelog');
      return;
    }
  } else {
    const duplicate = data.changelog.find(
      (c) => normalizeVersionKey(c.version) === normalizeVersionKey(version)
    );
    if (duplicate) {
      req.session.error = `เวอร์ชัน v${version} มีอยู่ในระบบแล้ว กรุณาแก้ไขรายการเดิมหรือระบุเวอร์ชันใหม่`;
      res.redirect('/add_changelog');
      return;
    }
    const newLog = {
      id: data.nextIds.changelog++,
      version,
      release_date: releaseDate,
      change_type: changeType,
      author,
      changes,
      created_at: nowSQL,
      source: 'database' as const,
    };
    data.changelog.push(newLog);
    await store.syncChangelogWrite(newLog, true);
    await store.flushMysqlAuxWrites();
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'CREATE_CHANGELOG',
      'changelog',
      newLog.id,
      `เพิ่มบันทึกเวอร์ชันใหม่: v${version}`
    );
    req.session.success = 'เพิ่มบันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว';
  }
  res.redirect('/add_changelog');
});


function renderAuditPage(req: Request, res: Response, template: 'audit' | 'm_audit'): void {
  const startMs = Date.now();
  const data = store.getData();
  const today = formatYMD(getBangkokNow());
  const rawQ = String(req.query.q || '');
  const q = rawQ.trim().toLowerCase();
  const actionFilter = String(req.query.action || '').trim();

  const rawAuditLogs = data.audit_logs || [];
  const allLogs: AuditLogEntry[] = [...rawAuditLogs];

  // Merge historical Saraban activity logs into system audit trail
  try {
    const sarabanDbPath = path.join(process.cwd(), 'uploads', 'db_store.json');
    if (fs.existsSync(sarabanDbPath)) {
      const sRaw = fs.readFileSync(sarabanDbPath, 'utf8');
      const sData = JSON.parse(sRaw);
      if (Array.isArray(sData.system_logs)) {
        sData.system_logs.forEach((sl: any) => {
          const detail = sl.details || sl.detail || '';
          const createdAt = sl.timestamp
            ? formatDateTimeSQL(new Date(sl.timestamp))
            : formatDateTimeSQL(getBangkokNow());
          allLogs.push({
            id: Number(sl.id) || Date.now(),
            username: sl.username || 'saraban',
            actor_name: sl.username || 'งานสารบรรณ',
            action: sl.action || 'SARABAN_ACTION',
            target_type: 'saraban',
            target_id: null,
            detail: sl.ipAddress ? `${detail} [IP: ${sl.ipAddress}]` : detail,
            created_at: createdAt,
          });
        });
      }
    }
  } catch (_) {}

  // Deduplicate and sort descending by created_at
  const seenKey = new Set<string>();
  const unifiedLogs = allLogs.filter(l => {
    const k = `${l.action}_${l.username}_${l.detail}_${l.created_at}`;
    if (seenKey.has(k)) return false;
    seenKey.add(k);
    return true;
  });
  unifiedLogs.sort((a, b) => {
    const tA = new Date(a.created_at || 0).getTime();
    const tB = new Date(b.created_at || 0).getTime();
    if (tB !== tA) return tB - tA;
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });

  const filteredLogs = unifiedLogs.filter((log) => {
    if (actionFilter && log.action !== actionFilter) return false;
    if (q) {
      return (
        log.username.toLowerCase().includes(q) ||
        log.actor_name.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const perPage = 30;
  const filteredTotal = filteredLogs.length;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / perPage));
  let currentPage = parseInt(String(req.query.page || '1'), 10);
  if (isNaN(currentPage) || currentPage < 1) currentPage = 1;
  if (currentPage > totalPages) currentPage = totalPages;
  const offset = (currentPage - 1) * perPage;
  const startItem = filteredTotal > 0 ? offset + 1 : 0;
  const endItem = Math.min(offset + perPage, filteredTotal);

  const actionTypes = Array.from(new Set(unifiedLogs.map((l) => l.action)));
  const hasClearableLogs = unifiedLogs.some((l) => l.action !== 'CLEAR_AUDIT_LOGS');
  const lastAuditClear = data.last_audit_clear || null;
  const clearNotice = req.query.cleared === '1'
    ? {
        count: Math.max(0, parseInt(String(req.query.count || '0'), 10) || 0),
        mysqlSaved: req.query.mysql === '1',
        mysqlErr: req.query.mysql_err ? String(req.query.mysql_err).slice(0, 200) : '',
      }
    : null;
  const basePath = template === 'm_audit' ? '/m_audit' : '/audit';
  const buildPageUrl = (p: number): string => {
    const params = new URLSearchParams();
    if (rawQ.trim()) params.set('q', rawQ.trim());
    if (actionFilter) params.set('action', actionFilter);
    if (req.query.vp === 'mobile' && template === 'm_audit') params.set('vp', 'mobile');
    params.set('page', String(p));
    return `${basePath}?${params.toString()}`;
  };

  res.render(template, {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    logs: filteredLogs.slice(offset, offset + perPage),
    totalLogs: allLogs.length,
    hasClearableLogs,
    lastAuditClear,
    clearNotice,
    filteredTotal,
    perPage,
    currentPage,
    totalPages,
    offset,
    startItem,
    endItem,
    buildPageUrl,
    actionTypes,
    q: rawQ,
    actionFilter,
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
}

// Audit Trail Page (Desktop)
router.get(['/audit', '/audit.php'], requirePermission('view_audit_log'), (req: Request, res: Response) => {
  if (redirectIfWrongDevice(req, res, 'desktop', '/m_audit')) return;
  renderAuditPage(req, res, 'audit');
});

// Audit Trail Page (Mobile)
router.get(['/m_audit', '/m_audit.php'], requirePermission('view_audit_log'), (req: Request, res: Response) => {
  if (redirectIfWrongDevice(req, res, 'mobile', '/audit')) return;
  renderAuditPage(req, res, 'm_audit');
});

// Clear Audit Logs POST
router.post(['/audit/clear', '/m_audit/clear'], requirePermission('clear_audit_log'), async (req: Request, res: Response) => {
  const user = res.locals.currentUser;
  const username = user?.username || req.session.username || 'system';
  const actorName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : username;
  const result = await store.clearAuditLogsImmediate(username, actorName || username);

  // Also clear Saraban activity logs from db_store.json
  try {
    const sarabanDbPath = path.join(process.cwd(), 'uploads', 'db_store.json');
    if (fs.existsSync(sarabanDbPath)) {
      const sRaw = fs.readFileSync(sarabanDbPath, 'utf8');
      const sData = JSON.parse(sRaw);
      if (Array.isArray(sData.system_logs) && sData.system_logs.length > 0) {
        sData.system_logs = [];
        fs.writeFileSync(sarabanDbPath, JSON.stringify(sData), 'utf8');
      }
    }
  } catch (_) {}

  const isMob = req.body.viewport === 'mobile' || req.headers.referer?.includes('m_audit');
  const params = new URLSearchParams({
    cleared: '1',
    count: String(result.clearedCount),
    mysql: result.mysqlSaved ? '1' : '0',
  });
  if (result.mysqlError) {
    params.set('mysql_err', result.mysqlError.slice(0, 160));
  }
  res.redirect(`${isMob ? '/m_audit' : '/audit'}?${params.toString()}`);
});

function buildOnlineUsersSnapshot(req: Request) {
  const onlineList = getActiveSessionsList();
  const data = store.getData();
  const usersMap = new Map((data.users || []).map((u) => [u.username.toLowerCase(), u]));
  const currentSid = req.sessionId || '';

  const uniqueUsernames = new Set<string>();
  const roleCounts = { admin: 0, editor: 0, user: 0 };
  const statusCounts = { active: 0, idle: 0, away: 0 };
  const deviceCounts = { desktop: 0, mobile: 0, tablet: 0 };
  const hotspotMap = new Map<string, { path: string; label: string; icon: string; count: number }>();

  const onlineUsers = onlineList.map((item) => {
    const uname = (item.username || '').toLowerCase();
    if (uname) uniqueUsernames.add(uname);
    const user = uname ? usersMap.get(uname) : undefined;
    const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : item.username;
    const avatar = user?.profile_image || user?.avatar || null;
    const department = user?.department || '-';
    const position = user?.position || '-';
    const isCurrentSession = Boolean(currentSid && item.fullSessionId === currentSid);

    if (item.role === 'admin') roleCounts.admin++;
    else if (item.role === 'editor') roleCounts.editor++;
    else roleCounts.user++;

    if (item.status === 'active') statusCounts.active++;
    else if (item.status === 'idle') statusCounts.idle++;
    else statusCounts.away++;

    if (item.deviceType === 'mobile') deviceCounts.mobile++;
    else if (item.deviceType === 'tablet') deviceCounts.tablet++;
    else deviceCounts.desktop++;

    const hotspotKey = item.currentPageLabel || item.currentPage || '/';
    const existingHotspot = hotspotMap.get(hotspotKey);
    if (existingHotspot) {
      existingHotspot.count++;
    } else {
      hotspotMap.set(hotspotKey, {
        path: item.currentPage,
        label: item.currentPageLabel,
        icon: item.currentPageIcon,
        count: 1,
      });
    }

    return {
      ...item,
      fullName: fullName || 'ไม่ระบุชื่อ',
      avatar,
      department,
      position,
      isCurrentSession,
    };
  });

  const hotspots = Array.from(hotspotMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    onlineUsers,
    stats: {
      totalSessions: onlineUsers.length,
      uniqueUsers: uniqueUsernames.size,
      activeCount: statusCounts.active,
      idleCount: statusCounts.idle,
      awayCount: statusCounts.away,
      roleCounts,
      deviceCounts,
      hotspots,
    },
  };
}

// Online Users Tracking Page
router.get(['/online-users', '/online_users.php'], requirePermission('view_online_users'), async (req: Request, res: Response) => {
  const startMs = Date.now();
  const now = getBangkokNow();
  const today = formatYMD(now);
  const snapshot = buildOnlineUsersSnapshot(req);
  const role = res.locals.currentUser?.role;

  res.render('online_users', {
    currentDateThai: formatThaiDate(today, true, true),
    currentVersion: store.getLatestVersion(),
    onlineUsers: snapshot.onlineUsers,
    totalOnline: snapshot.stats.totalSessions,
    stats: snapshot.stats,
    currentSessionId: req.sessionId || '',
    canKickSessions: hasPermission(role, 'terminate_online_sessions'),
    canViewAudit: hasPermission(role, 'view_audit_log'),
    canManageSystemSettings: hasPermission(role, 'manage_system_settings'),
    updatedTimeHMS: formatHMS(now),
    serverNow: Date.now(),
    generationTime: ((Date.now() - startMs) / 1000).toFixed(3),
  });
});

// Real-Time Server-Sent Events (SSE) Stream (Purely Event-Driven)
router.get('/api/online-users/stream', requirePermission('view_online_users'), (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform, private',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  res.write(': sse connected\n\n');

  let isClosed = false;
  let lastStructuralSig = '';

  const computeSignature = (snapshot: ReturnType<typeof buildOnlineUsersSnapshot>) =>
    snapshot.onlineUsers
      .map((u) => `${u.fullSessionId}|${u.currentPage}|${u.status}|${u.visibilityState}|${u.recentPages?.length || 0}`)
      .join(';');

  const sendSnapshot = (force = false) => {
    if (isClosed || res.writableEnded) return;
    try {
      const now = getBangkokNow();
      const snapshot = buildOnlineUsersSnapshot(req);
      const sig = computeSignature(snapshot);
      if (!force && sig === lastStructuralSig) return false;
      lastStructuralSig = sig;
      const payload = JSON.stringify({
        ok: true,
        updatedAt: formatHMS(now),
        serverNow: Date.now(),
        ...snapshot,
      });
      res.write(`data: ${payload}\n\n`);
      return true;
    } catch {
      return false;
    }
  };

  sendSnapshot(true);

  const onPresenceChange = () => {
    sendSnapshot(false);
  };

  presenceEmitter.on('change', onPresenceChange);

  // Silent keepalive every 20s; pushes data only if a user's active/idle/away status threshold changed
  const keepalive = setInterval(() => {
    if (isClosed || res.writableEnded) return;
    const pushed = sendSnapshot(false);
    if (!pushed) {
      try {
        res.write(': keepalive\n\n');
      } catch {
        // Ignore closed socket
      }
    }
  }, 20000);

  req.on('close', () => {
    isClosed = true;
    clearInterval(keepalive);
    presenceEmitter.off('change', onPresenceChange);
  });
});

// Snapshot API
router.get('/api/online-users', requirePermission('view_online_users'), (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const now = getBangkokNow();
  const snapshot = buildOnlineUsersSnapshot(req);
  res.json({
    ok: true,
    updatedAt: formatHMS(now),
    serverNow: Date.now(),
    ...snapshot,
  });
});

// Presence Heartbeat API
router.post('/api/presence/ping', requireAuth, (req: Request, res: Response) => {
  const sid = req.sessionId || '';
  const visibility = typeof req.body?.visibility === 'string' ? req.body.visibility : 'visible';
  const ok = updateSessionPresenceHeartbeat(sid, visibility);
  res.json({ ok });
});

router.post('/online-users/terminate', requirePermission('terminate_online_sessions'), async (req: Request, res: Response) => {
  const fullSid = String(req.body.session_id || '').trim();
  const wantsJson = String(req.headers.accept || '').includes('application/json') || req.xhr;
  if (!fullSid) {
    if (wantsJson) {
      res.status(400).json({ ok: false, message: 'ไม่พบรหัสเซสชัน' });
      return;
    }
    res.redirect('/online-users');
    return;
  }
  if (req.sessionId && fullSid === req.sessionId) {
    const msg = 'ไม่สามารถตัดการเชื่อมต่อเซสชันที่ท่านกำลังใช้งานอยู่ในขณะนี้ได้';
    if (wantsJson) {
      res.status(400).json({ ok: false, message: msg });
      return;
    }
    req.session.error = msg;
    res.redirect('/online-users');
    return;
  }

  const result = terminateSessionById(fullSid);
  if (result.ok) {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() : 'ผู้ดูแลระบบ';
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'TERMINATE_SESSION',
      'session',
      fullSid.substring(0, 8),
      `ยุติเซสชันผู้ใช้งาน ${result.username ? '@' + result.username + ' ' : ''}(${fullSid.substring(0, 8)}...)`
    );
    if (wantsJson) {
      res.json({ ok: true, message: `ยุติเซสชันของ ${result.username || 'ผู้ใช้งาน'} เรียบร้อยแล้ว` });
      return;
    }
    req.session.success = 'ยุติเซสชันผู้ใช้งานเรียบร้อยแล้ว';
  } else if (wantsJson) {
    res.status(404).json({ ok: false, message: 'เซสชันนี้หมดอายุหรือออกจากระบบไปแล้ว' });
    return;
  }
  res.redirect('/online-users');
});

router.post('/api/online-users/terminate-others', requirePermission('terminate_online_sessions'), async (req: Request, res: Response) => {
  const removed = terminateAllOtherSessions(req.sessionId);
  if (removed > 0) {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() : 'ผู้ดูแลระบบ';
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'TERMINATE_OTHER_SESSIONS',
      'session',
      null,
      `ยุติเซสชันผู้ใช้งานอื่นทั้งหมดจำนวน ${removed} เซสชัน`
    );
  }
  res.json({
    ok: true,
    removed,
    message: removed > 0
      ? `ยุติเซสชันอื่นทั้งหมด ${removed} เซสชันเรียบร้อยแล้ว`
      : 'ไม่มีเซสชันอื่นที่กำลังเชื่อมต่ออยู่ในขณะนี้',
  });
});

// ── User Manual Admin APIs (Save, Reset Defaults, Upload / Live Capture Screenshot) ──
router.post('/api/manual/save', requirePermission('manage_manual'), async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
    if (!body) {
      res.status(400).json({ ok: false, message: 'ข้อมูลคู่มือไม่ถูกต้อง' });
      return;
    }

    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'admin';

    const result = await store.saveUserManualImmediate(
      {
        title: typeof body.title === 'string' ? body.title : undefined,
        subtitle: typeof body.subtitle === 'string' ? body.subtitle : undefined,
        version: typeof body.version === 'string' ? body.version : undefined,
        intro: typeof body.intro === 'string' ? body.intro : undefined,
        chapters: Array.isArray(body.chapters) ? (body.chapters as never) : undefined,
      },
      actorName
    );

    if (result.mysqlConfigured && !result.mysqlSaved) {
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'UPDATE_USER_MANUAL',
        'user_manual',
        null,
        `อัปเดตคู่มือการใช้งานไม่สำเร็จ (MySQL Error: ${result.mysqlError || 'ไม่สามารถเชื่อมต่อได้'})`
      );
      res.status(503).json({
        ok: false,
        mysqlSaved: false,
        mysqlConfigured: true,
        mysqlError: result.mysqlError || null,
        message: `บันทึกข้อมูลลงฐานข้อมูล MySQL ไม่สำเร็จ: ${result.mysqlError || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้'}`,
      });
      return;
    }

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'UPDATE_USER_MANUAL',
      'user_manual',
      null,
      `อัปเดตคู่มือการใช้งาน (${result.manual.chapters.length} หมวด${result.mysqlSaved ? ' · บันทึก MySQL แล้ว' : ' · โหมดสำรองในเครื่อง'})`
    );

    res.json({
      ok: true,
      manual: result.manual,
      mysqlSaved: result.mysqlSaved,
      mysqlConfigured: result.mysqlConfigured,
      mysqlError: result.mysqlError || null,
      message: result.mysqlSaved
        ? 'บันทึกข้อมูลลงฐานข้อมูล MySQL เรียบร้อยแล้ว'
        : 'บันทึกข้อมูลเรียบร้อยแล้ว (โหมดสำรองในเครื่อง)',
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถบันทึกคู่มือได้',
    });
  }
});

router.post('/api/manual/reset', requirePermission('manage_manual'), async (_req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor
      ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username
      : 'admin';

    const result = await store.resetUserManualToDefaultsImmediate(actorName);
    if (result.mysqlConfigured && !result.mysqlSaved) {
      store.logAudit(
        actor?.username || 'admin',
        actorName,
        'RESET_USER_MANUAL',
        'user_manual',
        null,
        `รีเซ็ตคู่มือการใช้งานไม่สำเร็จ (MySQL Error: ${result.mysqlError || 'ไม่สามารถเชื่อมต่อได้'})`
      );
      res.status(503).json({
        ok: false,
        mysqlSaved: false,
        mysqlConfigured: true,
        mysqlError: result.mysqlError || null,
        message: `รีเซ็ตคู่มือลงฐานข้อมูล MySQL ไม่สำเร็จ: ${result.mysqlError || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้'}`,
      });
      return;
    }

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'RESET_USER_MANUAL',
      'user_manual',
      null,
      `รีเซ็ตคู่มือการใช้งานเป็นค่าเริ่มต้น (${result.manual.chapters.length} หมวด${result.mysqlSaved ? ' · บันทึก MySQL แล้ว' : ' · โหมดสำรองในเครื่อง'})`
    );

    res.json({
      ok: true,
      manual: result.manual,
      mysqlSaved: result.mysqlSaved,
      mysqlConfigured: result.mysqlConfigured,
      mysqlError: result.mysqlError || null,
      message: result.mysqlSaved
        ? 'รีเซ็ตคู่มือการใช้งานและบันทึกลงฐานข้อมูล MySQL เรียบร้อยแล้ว'
        : 'รีเซ็ตคู่มือการใช้งานเป็นค่าเริ่มต้นเรียบร้อยแล้ว (โหมดสำรองในเครื่อง)',
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตคู่มือได้',
    });
  }
});

router.post('/api/manual/upload-screenshot', requirePermission('manage_manual'), (req: Request, res: Response) => {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();

  // Case A: JSON Base64 payload (Live iframe capture via html2canvas or Ctrl+V clipboard paste)
  if (contentType.includes('application/json')) {
    (async () => {
      try {
        const body = (req.body || {}) as Record<string, unknown>;
        const rawB64 = String(body.imageBase64 || '').trim();
        if (!rawB64 || !/^data:image\/(png|jpe?g|webp|gif|bmp|avif);base64,/i.test(rawB64)) {
          res.status(400).json({ ok: false, message: 'รูปแบบข้อมูลรูปภาพ Base64 ไม่ถูกต้อง' });
          return;
        }
        if (rawB64.length > 15 * 1024 * 1024) {
          res.status(400).json({ ok: false, message: 'ไฟล์รูปภาพมีขนาดใหญ่เกินกำหนด (สูงสุด 12 MB)' });
          return;
        }
        const rawSlug = String(body.filename || 'capture')
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 48) || 'capture';
        const baseName = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${rawSlug}`;
        const saved = await saveBase64ImageAsWebp(rawB64, ensureManualUploadDir(), baseName, 'manual');
        if (!saved) {
          res.status(400).json({ ok: false, message: 'ไม่สามารถประมวลผลรูปภาพได้' });
          return;
        }
        const url = getUploadUrl(toRelativeUploadPath(saved.filePath));
        res.json({ ok: true, url, filename: saved.fileName, size: saved.size });
      } catch (err) {
        res.status(500).json({
          ok: false,
          message: err instanceof Error ? err.message : 'บันทึกรูปภาพหน้าเว็บไม่สำเร็จ',
        });
      }
    })();
    return;
  }

  // Case B: Multipart File Upload
  manualScreenshotUpload.single('image')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ ok: false, message: err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ ok: false, message: 'ไม่พบไฟล์รูปภาพ' });
      return;
    }
    try {
      await convertMulterFileToWebp(req.file, 'manual');
      const url = getUploadUrl(toRelativeUploadPath(req.file.path));
      res.json({ ok: true, url, filename: decodeUploadedFilename(req.file.originalname), size: req.file.size });
    } catch (procErr) {
      res.status(500).json({
        ok: false,
        message: procErr instanceof Error ? procErr.message : 'ประมวลผลรูปภาพไม่สำเร็จ',
      });
    }
  });
});

// ════════════════════════════════════════════════════════════════
// Fail2Ban Security & IP Ban Management API
// ════════════════════════════════════════════════════════════════
router.get('/api/fail2ban', requirePermission('manage_fail2ban'), (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const currentIp = getNormalizedClientIp(req);
  res.json({
    ok: true,
    ...getFail2BanDashboardPayload(currentIp),
  });
});

router.post('/api/fail2ban/config', requirePermission('manage_fail2ban'), async (req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const body = (req.body || {}) as Record<string, unknown>;
    const result = await updateFail2BanConfigImmediate(
      {
        enabled: body.enabled,
        max_attempts: body.max_attempts,
        find_time_minutes: body.find_time_minutes,
        ban_duration_minutes: body.ban_duration_minutes,
        permanent_ban: body.permanent_ban,
        whitelist_ips: body.whitelist_ips,
        log_failed_attempts: body.log_failed_attempts,
      },
      actor?.username || 'admin',
      actorName
    );
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      message: result.message,
      ...getFail2BanDashboardPayload(getNormalizedClientIp(req)),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่า Fail2Ban ได้',
    });
  }
});

router.post('/api/fail2ban/ban', requirePermission('manage_fail2ban'), async (req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const body = (req.body || {}) as Record<string, unknown>;
    const currentIp = getNormalizedClientIp(req);
    const result = await manualBanIpImmediate(
      String(body.ip || ''),
      body.duration_minutes,
      body.reason,
      actor?.username || 'admin',
      actorName,
      currentIp
    );
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      message: result.message,
      ...getFail2BanDashboardPayload(currentIp),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถแบน IP ได้',
    });
  }
});

router.post('/api/fail2ban/unban', requirePermission('manage_fail2ban'), async (req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const body = (req.body || {}) as Record<string, unknown>;
    const currentIp = getNormalizedClientIp(req);
    const result = await unbanIpImmediate(String(body.ip || ''), actor?.username || 'admin', actorName);
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      message: result.message,
      ...getFail2BanDashboardPayload(currentIp),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถปลดแบน IP ได้',
    });
  }
});

router.post('/api/fail2ban/unban-all', requirePermission('manage_fail2ban'), async (req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const currentIp = getNormalizedClientIp(req);
    const result = await unbanAllIpsImmediate(actor?.username || 'admin', actorName);
    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      removedBans: result.removedBans,
      message: result.message,
      ...getFail2BanDashboardPayload(currentIp),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถปลดแบน IP ทั้งหมดได้',
    });
  }
});

router.post('/api/fail2ban/clear-attempts', requirePermission('manage_fail2ban'), async (req: Request, res: Response) => {
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const body = (req.body || {}) as Record<string, unknown>;
    const targetIp = body.ip ? String(body.ip).trim() : null;
    const currentIp = getNormalizedClientIp(req);
    const result = await clearFailedAttemptsImmediate(targetIp, actor?.username || 'admin', actorName);
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      message: result.message,
      ...getFail2BanDashboardPayload(currentIp),
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถล้างตัวนับความผิดพลาดได้',
    });
  }
});

// ════════════════════════════════════════════════════════════════
// Google Authenticator (TOTP 2FA) System Policy API
// ════════════════════════════════════════════════════════════════
router.get('/api/settings/totp', requirePermission('manage_system_totp'), (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    config: getTotpSystemConfig(),
    stats: getTotpAdoptionStats(),
  });
});

router.post('/api/settings/totp', requirePermission('manage_system_totp'), async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const body = (req.body || {}) as Record<string, unknown>;

    const enabled =
      body.totp_system_enabled === true ||
      body.totp_system_enabled === '1' ||
      body.totp_system_enabled === 'true' ||
      body.totp_system_enabled === 'on';
    const enforceMode = normalizeTotpEnforceMode(body.totp_enforce_mode);
    const issuerName = String(body.totp_issuer_name || '')
      .replace(/[:\r\n]+/g, ' ')
      .trim()
      .slice(0, 80);
    const allowBackupCodes =
      body.totp_allow_backup_codes === true ||
      body.totp_allow_backup_codes === '1' ||
      body.totp_allow_backup_codes === 'true' ||
      body.totp_allow_backup_codes === 'on';
    const rawWindow = Number(body.totp_window_steps ?? 1);
    const windowSteps = rawWindow === 0 || rawWindow === 2 ? rawWindow : 1;

    const saveRes = await store.saveSystemSettingsImmediate({
      totp_system_enabled: enabled,
      totp_enforce_mode: enforceMode,
      totp_issuer_name: issuerName,
      totp_allow_backup_codes: allowBackupCodes,
      totp_window_steps: windowSteps,
    });

    const enforceLabels: Record<string, string> = {
      optional: 'ให้ผู้ใช้เลือกเปิดเองได้ตามสมัครใจ',
      admin: 'บังคับเฉพาะ Admin',
      admin_editor: 'บังคับ Admin และ Editor',
      all: 'บังคับผู้ใช้งานทุกคน',
    };

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'UPDATE_TOTP_SETTINGS',
      'system',
      null,
      `${enabled ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}ฟังก์ชัน Google Authenticator (2FA) · นโยบาย: ${enforceLabels[enforceMode] || enforceMode} · Backup Codes: ${allowBackupCodes ? 'เปิด' : 'ปิด'}`
    );

    res.json({
      ok: true,
      mysqlSaved: saveRes.mysqlSaved,
      config: getTotpSystemConfig(),
      stats: getTotpAdoptionStats(),
      message: enabled
        ? 'บันทึกและเปิดใช้งานระบบ Google Authenticator (2FA) เรียบร้อยแล้ว'
        : 'บันทึกและปิดการใช้งานระบบ Google Authenticator (2FA) เรียบร้อยแล้ว',
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่า Google Authenticator ได้',
    });
  }
});

// ════════════════════════════════════════════════════════════════
// AI Connected Hub API (Centralized Multi-Provider AI Settings)
// ════════════════════════════════════════════════════════════════
router.get('/api/settings/ai-hub', requirePermission('manage_system_settings'), (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    aiHub: getAiHubPublicState(),
  });
});

router.post('/api/settings/ai-hub', requirePermission('manage_system_settings'), async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const body = (req.body || {}) as AiHubSaveInput;

    const result = await saveAiHubConfig({
      enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      default_provider: typeof body.default_provider === 'string' ? body.default_provider : undefined,
      fallback_enabled: typeof body.fallback_enabled === 'boolean' ? body.fallback_enabled : undefined,
      providers: body.providers && typeof body.providers === 'object' ? body.providers : undefined,
    });

    if (!result.ok || !result.state) {
      res.status(400).json({ ok: false, message: result.error || 'ข้อมูลไม่ถูกต้อง' });
      return;
    }

    const changedNames = result.changedProviders.map((id) => AI_PROVIDERS[id].shortName).join(', ');
    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'UPDATE_AI_HUB_SETTINGS',
      'system',
      null,
      `อัปเดตการตั้งค่า AI Connected Hub · Master: ${result.state.enabled ? 'เปิด' : 'ปิด'} · หลัก: ${AI_PROVIDERS[result.state.defaultProvider].shortName} · พร้อมใช้: ${result.state.readyCount}/${result.state.totalCount}${changedNames ? ` · เปลี่ยนแปลง: ${changedNames}` : ''}`
    );

    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      aiHub: result.state,
      message: `บันทึกการตั้งค่า AI Connected Hub เรียบร้อยแล้ว (พร้อมใช้งาน ${result.state.readyCount}/${result.state.totalCount} ยี่ห้อ)`,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่า AI Hub ได้',
    });
  }
});

router.post('/api/settings/ai-hub/toggle', requirePermission('manage_system_settings'), async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const actor = res.locals.currentUser;
    const actorName = actor ? `${actor.first_name || ''} ${actor.last_name || ''}`.trim() || actor.username : 'admin';
    const rawTarget = String(req.body?.provider || req.body?.target || '').trim().toLowerCase();
    const enabled = Boolean(req.body?.enabled);

    if (rawTarget !== 'master' && !isValidAiProviderId(rawTarget)) {
      res.status(400).json({ ok: false, message: 'ไม่พบผู้ให้บริการ AI ที่ระบุ' });
      return;
    }

    const result = await toggleAiProvider(rawTarget === 'master' ? 'master' : rawTarget, enabled);
    const label = rawTarget === 'master' ? 'ระบบ AI Hub หลัก' : AI_PROVIDERS[rawTarget as keyof typeof AI_PROVIDERS].name;

    store.logAudit(
      actor?.username || 'admin',
      actorName,
      'TOGGLE_AI_PROVIDER',
      'system',
      null,
      `${enabled ? 'เปิดใช้งาน' : 'ปิดใช้งาน'} ${label}`
    );

    res.json({
      ok: true,
      mysqlSaved: result.mysqlSaved,
      aiHub: result.state,
      message: `${enabled ? 'เปิดใช้งาน' : 'ปิดใช้งาน'} ${label} เรียบร้อยแล้ว`,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะผู้ให้บริการ AI ได้',
    });
  }
});

router.post('/api/settings/ai-hub/test', requirePermission('manage_system_settings'), async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const provider = String(req.body?.provider || '').trim().toLowerCase();
    if (!isValidAiProviderId(provider)) {
      res.status(400).json({ ok: false, message: 'ไม่พบผู้ให้บริการ AI ที่ระบุ' });
      return;
    }
    const result = await testAiProviderConnection(provider, {
      apiKey: typeof req.body?.api_key === 'string' && req.body.api_key.trim() ? req.body.api_key.trim() : undefined,
      model: typeof req.body?.model === 'string' && req.body.model.trim() ? req.body.model.trim() : undefined,
      baseUrl: typeof req.body?.base_url === 'string' && req.body.base_url.trim() ? req.body.base_url.trim() : undefined,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'ไม่สามารถทดสอบการเชื่อมต่อ AI ได้',
    });
  }
});

export default router;
