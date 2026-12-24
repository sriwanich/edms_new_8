import React, { useEffect, useState } from 'react';
import {
  X,
  Users,
  Link2,
  Copy,
  Check,
  Mail,
  Shield,
  Crown,
  Trash2,
  RefreshCw,
  ArrowRightLeft,
  Clock,
  Lock,
  Globe,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { designApi } from '../lib/api';
import type { AccessMode, DocumentSharingDetails, ShareableRole } from '../types';

const ROLE_LABELS: Record<string, string> = {
  owner: 'เจ้าของ (Owner)',
  editor: 'แก้ไขได้ (Editor)',
  commenter: 'แสดงความเห็น (Commenter)',
  viewer: 'ดูอย่างเดียว (Viewer)',
};

const INV_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'รอตอบรับ', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  accepted: { label: 'ตอบรับแล้ว', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  declined: { label: 'ปฏิเสธแล้ว', cls: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
  expired: { label: 'หมดอายุ', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  revoked: { label: 'ยกเลิกแล้ว', cls: 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400' },
};

const ACCESS_MODE_OPTIONS: Array<{ value: AccessMode; label: string; desc: string }> = [
  { value: 'private', label: 'ส่วนตัว (Private)', desc: 'เฉพาะเจ้าของและผู้ที่ได้รับเชิญเท่านั้น' },
  { value: 'link_view', label: 'ทุกคนที่มีลิงก์ดูได้', desc: 'ต้องเข้าสู่ระบบเพื่อเปิดดูอย่างเดียว' },
  { value: 'link_comment', label: 'ทุกคนที่มีลิงก์แสดงความเห็นได้', desc: 'ดูและเพิ่มความคิดเห็นได้ แต่แก้ไขงานไม่ได้' },
  { value: 'link_edit', label: 'ทุกคนที่มีลิงก์แก้ไขได้', desc: 'ร่วมแก้ไขงานออกแบบแบบเรียลไทม์ได้' },
];

export const ShareModal: React.FC = () => {
  const open = useStudioStore((s) => s.shareModalOpen);
  const projectId = useStudioStore((s) => s.shareProjectId || s.activeProject?.id || null);
  const close = useStudioStore((s) => s.closeShareModal);
  const registeredUsers = useStudioStore((s) => s.registeredUsers);
  const notify = useStudioStore((s) => s.notify);
  const loadWorkspace = useStudioStore((s) => s.loadWorkspace);
  const updateActiveRole = useStudioStore((s) => s.setActiveProjectRole);

  const [details, setDetails] = useState<DocumentSharingDetails | null>(null);
  const [loading, setLoading] = useState(false);

  const [inviteInput, setInviteInput] = useState('');
  const [inviteRole, setInviteRole] = useState<ShareableRole>('editor');
  const [expiresDays, setExpiresDays] = useState<number>(7);
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviting, setInviting] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);

  const [generatedLinkUrl, setGeneratedLinkUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState('');
  const [transferConfirm, setTransferConfirm] = useState(false);

  const loadDetails = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const data = await designApi.getSharing(projectId);
      setDetails(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลการแชร์ได้', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && projectId) {
      setLastInviteUrl(null);
      setGeneratedLinkUrl(null);
      setTransferConfirm(false);
      setTransferTarget('');
      void loadDetails();
    }
  }, [open, projectId]);

  if (!open || !projectId) return null;

  const isOwner = details?.myRole === 'owner';

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify('คัดลอกลิงก์แล้ว', 'success');
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      notify('ไม่สามารถคัดลอกได้ กรุณาคัดลอกด้วยตนเอง', 'error');
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setInviting(true);
    try {
      const isEmail = inviteInput.includes('@');
      const res = await designApi.createInvitation(projectId, {
        userId: isEmail ? undefined : inviteInput.trim(),
        email: isEmail ? inviteInput.trim() : undefined,
        role: inviteRole,
        expiresInDays: expiresDays === 0 ? null : expiresDays,
        message: inviteMessage.trim(),
      });
      setLastInviteUrl(res.inviteUrl);
      setInviteInput('');
      setInviteMessage('');
      notify('สร้างคำเชิญและลิงก์สำหรับแชร์แล้ว', 'success');
      await loadDetails();
      void loadWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถส่งคำเชิญได้', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (userId: string, role: ShareableRole) => {
    try {
      const res = await designApi.updateCollaboratorRole(projectId, userId, role);
      setDetails(res);
      notify('อัปเดตสิทธิ์ผู้ร่วมงานแล้ว', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'เปลี่ยนสิทธิ์ไม่สำเร็จ', 'error');
    }
  };

  const handleRemoveCollaborator = async (userId: string, name: string) => {
    try {
      await designApi.removeCollaborator(projectId, userId);
      notify(`ถอนสิทธิ์ของ ${name} และตัดการเชื่อมต่อแล้ว`, 'success');
      await loadDetails();
      void loadWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ถอนสิทธิ์ไม่สำเร็จ', 'error');
    }
  };

  const handleLinkMode = async (mode: AccessMode, regenerate = false) => {
    try {
      const res = await designApi.updateLinkSharing(projectId, mode, regenerate);
      setGeneratedLinkUrl(res.shareUrl);
      notify(mode === 'private' ? 'เปลี่ยนเอกสารเป็นส่วนตัวแล้ว' : 'อัปเดตการแชร์ด้วยลิงก์แล้ว', 'success');
      await loadDetails();
      void loadWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'เปลี่ยนการตั้งค่าลิงก์ไม่สำเร็จ', 'error');
    }
  };

  const handleResend = async (invId: string) => {
    try {
      const res = await designApi.resendInvitation(invId, 7);
      setLastInviteUrl(res.inviteUrl);
      notify('สร้างลิงก์คำเชิญใหม่เรียบร้อยแล้ว', 'success');
      await loadDetails();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ส่งคำเชิญซ้ำไม่สำเร็จ', 'error');
    }
  };

  const handleRevokeInv = async (invId: string) => {
    try {
      await designApi.revokeInvitation(invId);
      notify('ยกเลิกคำเชิญแล้ว', 'success');
      await loadDetails();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ยกเลิกคำเชิญไม่สำเร็จ', 'error');
    }
  };

  const handleTransfer = async () => {
    if (!transferTarget) return;
    try {
      await designApi.transferOwnership(projectId, transferTarget);
      notify('โอนกรรมสิทธิ์เอกสารเรียบร้อยแล้ว', 'success');
      updateActiveRole('editor');
      setTransferConfirm(false);
      await loadDetails();
      void loadWorkspace();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'โอนกรรมสิทธิ์ไม่สำเร็จ', 'error');
    }
  };

  const candidateUsers = registeredUsers.filter((u) => {
    if (details?.owner && u.username.toLowerCase() === details.owner.username.toLowerCase()) return false;
    return true;
  });

  const nonOwnerCollaborators = candidateUsers.filter(
    (u) => !details?.collaborators.some((c) => c.userId.toLowerCase() === u.username.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Users className="w-4 h-4" />
              แชร์งานออกแบบ
            </h2>
            <p className="text-[11px] text-zinc-500 truncate mt-0.5">{details?.documentName || 'กำลังโหลด...'}</p>
          </div>
          <button
            type="button"
            onClick={close}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-5">
          {loading && !details ? (
            <div className="py-12 text-center text-xs text-zinc-400">กำลังโหลดข้อมูลสิทธิ์และการแชร์...</div>
          ) : (
            <>
              {/* Invite form (Owner only) */}
              {isOwner && (
                <form onSubmit={handleInvite} className="space-y-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    เชิญผู้ร่วมงาน
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      list="design-registered-users"
                      value={inviteInput}
                      onChange={(e) => setInviteInput(e.target.value)}
                      placeholder="เลือกชื่อผู้ใช้ หรือพิมพ์อีเมล..."
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-200"
                    />
                    <datalist id="design-registered-users">
                      {nonOwnerCollaborators.map((u) => (
                        <option key={u.username} value={u.username}>
                          {u.name} {u.email ? `(${u.email})` : ''}
                        </option>
                      ))}
                    </datalist>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as ShareableRole)}
                      className="px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    >
                      <option value="editor">แก้ไขได้ (Editor)</option>
                      <option value="commenter">แสดงความเห็น</option>
                      <option value="viewer">ดูอย่างเดียว</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={inviteMessage}
                      onChange={(e) => setInviteMessage(e.target.value)}
                      placeholder="ข้อความถึงผู้รับคำเชิญ (ไม่บังคับ)"
                      className="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none"
                    />
                    <select
                      value={expiresDays}
                      onChange={(e) => setExpiresDays(Number(e.target.value))}
                      className="px-2 py-1.5 text-[11px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      title="อายุคำเชิญ"
                    >
                      <option value={1}>หมดอายุใน 1 วัน</option>
                      <option value={7}>หมดอายุใน 7 วัน</option>
                      <option value={30}>หมดอายุใน 30 วัน</option>
                      <option value={0}>ไม่มีวันหมดอายุ</option>
                    </select>
                    <button
                      type="submit"
                      disabled={inviting || !inviteInput.trim()}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
                    >
                      {inviting ? 'กำลังเชิญ...' : 'ส่งคำเชิญ'}
                    </button>
                  </div>

                  {lastInviteUrl && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60">
                      <input
                        readOnly
                        value={lastInviteUrl}
                        className="flex-1 bg-transparent text-[11px] text-emerald-900 dark:text-emerald-200 outline-none truncate"
                      />
                      <button
                        type="button"
                        onClick={() => void copyText(lastInviteUrl, 'invite')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-emerald-600 text-white hover:bg-emerald-700 shrink-0"
                      >
                        {copiedKey === 'invite' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        คัดลอก
                      </button>
                    </div>
                  )}
                </form>
              )}

              {/* People with access */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  ผู้ที่มีสิทธิ์เข้าถึง ({1 + (details?.collaborators.length || 0)})
                </div>

                {/* Owner row */}
                {details?.owner && (
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center text-xs font-semibold shrink-0">
                        {(details.owner.name || 'O').slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate flex items-center gap-1">
                          {details.owner.name}
                          <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">{details.owner.email || details.owner.username}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0">
                      {ROLE_LABELS.owner}
                    </span>
                  </div>
                )}

                {/* Collaborators */}
                {details?.collaborators.map((c) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                        {(c.name || c.userId).slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{c.name}</div>
                        <div className="text-[11px] text-zinc-500 truncate">{c.email || c.userId}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isOwner ? (
                        <>
                          <select
                            value={c.role}
                            onChange={(e) => void handleRoleChange(c.userId, e.target.value as ShareableRole)}
                            className="px-2 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                          >
                            <option value="editor">Editor</option>
                            <option value="commenter">Commenter</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleRemoveCollaborator(c.userId, c.name)}
                            className="p-1.5 rounded text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="ถอนสิทธิ์"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-zinc-500">{ROLE_LABELS[c.role] || c.role}</span>
                      )}
                    </div>
                  </div>
                ))}

                {details && details.collaborators.length === 0 && (
                  <p className="text-[11px] text-zinc-400 px-1">ยังไม่มีผู้ร่วมงาน เอกสารนี้เข้าถึงได้เฉพาะเจ้าของเท่านั้น</p>
                )}
              </div>

              {/* Pending & Historical Invitations (Owner only) */}
              {isOwner && details && details.invitations.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    ประวัติคำเชิญ ({details.invitations.length})
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto studio-scroll">
                    {details.invitations.map((inv) => {
                      const st = INV_STATUS_LABELS[inv.status] || INV_STATUS_LABELS.pending;
                      return (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                              {inv.recipientName} <span className="text-zinc-400">({inv.role})</span>
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {inv.recipientEmail || inv.recipientUserId || '-'}
                              {inv.expiresAt && ` · หมดอายุ ${new Date(inv.expiresAt).toLocaleDateString('th-TH')}`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${st.cls}`}>{st.label}</span>
                            {inv.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleResend(inv.id)}
                                  className="p-1 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                  title="สร้างลิงก์คำเชิญใหม่"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRevokeInv(inv.id)}
                                  className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  title="ยกเลิกคำเชิญ"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Link sharing settings (Owner only) */}
              {isOwner && details && (
                <div className="space-y-2.5 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      {details.accessMode === 'private' ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5 text-blue-600" />}
                      การเข้าถึงด้วยลิงก์
                    </div>
                    {details.accessMode !== 'private' && (
                      <button
                        type="button"
                        onClick={() => void handleLinkMode(details.accessMode, true)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <RefreshCw className="w-3 h-3" />
                        ออกลิงก์ใหม่
                      </button>
                    )}
                  </div>
                  <select
                    value={details.accessMode}
                    onChange={(e) => void handleLinkMode(e.target.value as AccessMode, false)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    {ACCESS_MODE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} — {opt.desc}
                      </option>
                    ))}
                  </select>
                  {generatedLinkUrl && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60">
                      <Link2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <input
                        readOnly
                        value={generatedLinkUrl}
                        className="flex-1 bg-transparent text-[11px] text-blue-900 dark:text-blue-200 outline-none truncate"
                      />
                      <button
                        type="button"
                        onClick={() => void copyText(generatedLinkUrl, 'link')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-blue-600 text-white hover:bg-blue-700 shrink-0"
                      >
                        {copiedKey === 'link' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        คัดลอก
                      </button>
                    </div>
                  )}
                  {!generatedLinkUrl && details.accessMode !== 'private' && (
                    <p className="text-[11px] text-zinc-500">
                      เพื่อความปลอดภัย ระบบไม่เก็บรหัสลิงก์แบบอ่านออกได้ กด "ออกลิงก์ใหม่" หากต้องการคัดลอกลิงก์ใหม่ (ลิงก์เดิมจะถูกยกเลิก)
                    </p>
                  )}
                </div>
              )}

              {/* Ownership transfer (Owner only) */}
              {isOwner && candidateUsers.length > 0 && (
                <div className="space-y-2 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    โอนกรรมสิทธิ์เอกสาร
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={transferTarget}
                      onChange={(e) => {
                        setTransferTarget(e.target.value);
                        setTransferConfirm(false);
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-zinc-950"
                    >
                      <option value="">เลือกเจ้าของคนใหม่...</option>
                      {candidateUsers.map((u) => (
                        <option key={u.username} value={u.username}>
                          {u.name} ({u.username})
                        </option>
                      ))}
                    </select>
                    {!transferConfirm ? (
                      <button
                        type="button"
                        disabled={!transferTarget}
                        onClick={() => setTransferConfirm(true)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-400 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/30 disabled:opacity-40 whitespace-nowrap"
                      >
                        โอนสิทธิ์
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleTransfer()}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-600 text-white hover:bg-amber-700 whitespace-nowrap"
                      >
                        ยืนยันโอน
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-amber-700 dark:text-amber-400/90">
                    เมื่อโอนกรรมสิทธิ์แล้ว คุณจะเปลี่ยนสถานะเป็นผู้แก้ไข (Editor) และเจ้าของใหม่จะมีสิทธิ์จัดการการแชร์ทั้งหมด
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
