import React, { useState } from 'react';
import { X, History, RotateCcw, BookmarkPlus, GitCompare, Activity } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { designApi } from '../lib/api';
import type { VersionComparisonResult } from '../types';

const ACTION_LABELS: Record<string, string> = {
  document_created: 'สร้างเอกสารส่วนตัว',
  document_updated: 'บันทึกการแก้ไขเอกสาร',
  canvas_edited: 'แก้ไขงานออกแบบแบบเรียลไทม์',
  document_duplicated: 'ทำสำเนาเอกสาร',
  document_archived: 'จัดเก็บเข้าคลัง',
  document_unarchived: 'นำออกจากคลัง',
  document_trashed: 'ย้ายลงถังขยะ',
  document_deleted_permanently: 'ลบเอกสารอย่างถาวร',
  version_created: 'สร้างจุดบันทึกเวอร์ชัน',
  version_restored: 'กู้คืนเวอร์ชัน',
  sharing_settings_changed: 'เปลี่ยนการตั้งค่าลิงก์แชร์',
  invitation_sent: 'ส่งคำเชิญผู้ร่วมงาน',
  invitation_resent: 'ส่งคำเชิญซ้ำ',
  invitation_revoked: 'ยกเลิกคำเชิญ',
  invitation_accepted: 'ตอบรับคำเชิญเข้าร่วม',
  invitation_declined: 'ปฏิเสธคำเชิญ',
  collaborator_added: 'เพิ่มผู้ร่วมงาน',
  collaborator_removed: 'ถอนสิทธิ์ผู้ร่วมงาน',
  permission_changed: 'เปลี่ยนสิทธิ์ผู้ร่วมงาน',
  ownership_transferred: 'โอนกรรมสิทธิ์เอกสาร',
  comment_added: 'เพิ่มความคิดเห็น',
  comment_replied: 'ตอบกลับความคิดเห็น',
  comment_edited: 'แก้ไขความคิดเห็น',
  comment_resolved: 'ปิดความคิดเห็น (แก้ไขแล้ว)',
  comment_reopened: 'เปิดความคิดเห็นอีกครั้ง',
  comment_deleted: 'ลบความคิดเห็น',
};

export const VersionDrawer: React.FC = () => {
  const open = useStudioStore((s) => s.versionDrawerOpen);
  const setOpen = useStudioStore((s) => s.setVersionDrawerOpen);
  const activeProject = useStudioStore((s) => s.activeProject);
  const versions = useStudioStore((s) => s.versions);
  const activityLogs = useStudioStore((s) => s.activityLogs);
  const saveProjectNow = useStudioStore((s) => s.saveProjectNow);
  const restoreVersion = useStudioStore((s) => s.restoreVersion);
  const notify = useStudioStore((s) => s.notify);

  const [tab, setTab] = useState<'versions' | 'compare' | 'activity'>('versions');
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  const [fromVerId, setFromVerId] = useState('');
  const [toVerId, setToVerId] = useState('current');
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<VersionComparisonResult | null>(null);

  if (!open || !activeProject) return null;

  const myRole = activeProject.myRole || 'owner';
  const canEdit = myRole === 'owner' || myRole === 'editor';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    try {
      await saveProjectNow({
        createVersion: true,
        versionLabel: label.trim() || 'จุดบันทึกด้วยตนเอง',
      });
      setLabel('');
    } finally {
      setBusy(false);
    }
  };

  const handleCompare = async () => {
    if (!fromVerId) {
      notify('กรุณาเลือกเวอร์ชันต้นทาง', 'info');
      return;
    }
    setComparing(true);
    try {
      const res = await designApi.compareVersions(activeProject.id, fromVerId, toVerId || 'current');
      setCompareResult(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ไม่สามารถเปรียบเทียบได้', 'error');
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex justify-end bg-black/30 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col h-full">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">ประวัติเวอร์ชันและกิจกรรม</h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-zinc-200 dark:border-zinc-800 text-xs">
          <button
            type="button"
            onClick={() => setTab('versions')}
            className={`flex-1 py-2 inline-flex items-center justify-center gap-1 font-medium border-b-2 ${
              tab === 'versions'
                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            เวอร์ชัน
          </button>
          <button
            type="button"
            onClick={() => setTab('compare')}
            className={`flex-1 py-2 inline-flex items-center justify-center gap-1 font-medium border-b-2 ${
              tab === 'compare'
                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            เปรียบเทียบ
          </button>
          <button
            type="button"
            onClick={() => setTab('activity')}
            className={`flex-1 py-2 inline-flex items-center justify-center gap-1 font-medium border-b-2 ${
              tab === 'activity'
                ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            กิจกรรม
          </button>
        </div>

        {tab === 'versions' && (
          <>
            {canEdit && (
              <form onSubmit={handleCreate} className="p-3.5 border-b border-zinc-200 dark:border-zinc-800 space-y-2">
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="ชื่อจุดบันทึก เช่น ก่อนปรับสีหัวข้อ"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-200"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {busy ? 'กำลังบันทึก...' : 'บันทึกเวอร์ชันปัจจุบัน'}
                </button>
              </form>
            )}
            <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-2">
              {versions.length === 0 ? (
                <div className="text-center py-12 text-xs text-zinc-500 dark:text-zinc-400">
                  ยังไม่มีประวัติเวอร์ชันที่บันทึกไว้
                </div>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40"
                  >
                    <div className="flex gap-3">
                      <div className="w-16 h-12 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 overflow-hidden shrink-0 flex items-center justify-center">
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[10px] text-zinc-400 tabular-nums">v{v.versionNumber}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {v.label || `เวอร์ชัน ${v.versionNumber}`}
                          </span>
                          <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">v{v.versionNumber}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                          {new Date(v.createdAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })} · {v.pageCount} หน้า
                        </div>
                        {v.diffSummary && (
                          <div className="text-[10px] text-zinc-400 mt-1 line-clamp-2">{v.diffSummary}</div>
                        )}
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[10px] text-zinc-500 truncate">{v.createdBy}</span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void restoreVersion(v.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              <RotateCcw className="w-3 h-3" />
                              กู้คืน
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {tab === 'compare' && (
          <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4">
            <div className="space-y-2.5">
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                เวอร์ชันต้นทาง (ก่อนหน้า)
                <select
                  value={fromVerId}
                  onChange={(e) => setFromVerId(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="">เลือกเวอร์ชัน...</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.versionNumber} — {v.label} ({v.createdBy})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                เปรียบเทียบกับ
                <select
                  value={toVerId}
                  onChange={(e) => setToVerId(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                >
                  <option value="current">เวอร์ชันปัจจุบัน</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.versionNumber} — {v.label} ({v.createdBy})
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={comparing || !fromVerId}
                onClick={() => void handleCompare()}
                className="w-full py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40"
              >
                {comparing ? 'กำลังเปรียบเทียบ...' : 'เปรียบเทียบเวอร์ชัน'}
              </button>
            </div>

            {compareResult && (
              <div className="space-y-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  v{compareResult.from.versionNumber} → v{compareResult.to.versionNumber}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300">{compareResult.diff.summary}</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40">
                    <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      +{compareResult.diff.totalAdded}
                    </div>
                    <div className="text-[10px] text-emerald-600">เพิ่ม</div>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40">
                    <div className="text-sm font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                      ~{compareResult.diff.totalModified}
                    </div>
                    <div className="text-[10px] text-amber-600">แก้ไข</div>
                  </div>
                  <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40">
                    <div className="text-sm font-semibold text-red-700 dark:text-red-300 tabular-nums">
                      -{compareResult.diff.totalRemoved}
                    </div>
                    <div className="text-[10px] text-red-600">ลบ</div>
                  </div>
                </div>
                <div className="space-y-1.5 pt-1">
                  {compareResult.diff.pageDiffs.map((pd) => (
                    <div
                      key={pd.pageIndex}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-[11px]"
                    >
                      <span className="truncate font-medium">{pd.name}</span>
                      <span className="text-[10px] text-zinc-500 tabular-nums shrink-0">
                        {pd.status === 'unchanged' ? 'ไม่เปลี่ยน' : `+${pd.added} ~${pd.modified} -${pd.removed}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'activity' && (
          <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-2">
            {activityLogs.length === 0 ? (
              <div className="text-center py-12 text-xs text-zinc-400">ยังไม่มีประวัติกิจกรรม</div>
            ) : (
              activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                      {ACTION_LABELS[log.actionType] || log.actionType}
                    </span>
                    <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                      {new Date(log.createdAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    โดย <span className="font-medium text-zinc-700 dark:text-zinc-200">{log.actorName}</span>
                    {log.metadata?.role && ` · สิทธิ์: ${log.metadata.role}`}
                    {log.metadata?.newRole && ` · เปลี่ยนเป็น: ${log.metadata.newRole}`}
                    {log.metadata?.newMode && ` · โหมด: ${log.metadata.newMode}`}
                  </div>
                </div>
              ))
            )}
            <p className="text-[10px] text-center text-zinc-400 pt-2">
              ประวัติกิจกรรมถูกบันทึกแบบแก้ไขหรือลบไม่ได้เพื่อความโปร่งใส
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
