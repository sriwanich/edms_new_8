import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Undo2,
  Redo2,
  Save,
  History,
  LayoutTemplate,
  Download,
  Upload,
  Moon,
  Sun,
  SlidersHorizontal,
  PanelLeft,
  Maximize,
  Share2,
  MessageSquare,
  Lock,
  Eye,
  MoreHorizontal,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { CanvasStage, type CanvasController } from './CanvasStage';
import { LeftSidebar } from './LeftSidebar';
import { RightSidebar } from './RightSidebar';
import { LayerPanel } from './LayerPanel';
import { BottomBar } from './BottomBar';
import { ExportModal } from './ExportModal';
import { ImportModal } from './ImportModal';
import { VersionDrawer } from './VersionDrawer';
import { CommentsDrawer } from './CommentsDrawer';
import { SaveTemplateModal } from './SaveTemplateModal';
import { FontPickerModal } from './FontPickerModal';
import { REVIEW_STATUS_META, SIZE_PRESETS } from '../lib/constants';
import type { ReviewStatus } from '../types';

interface EditorViewProps {
  isEmbedded?: boolean;
}

const ROLE_TEXT: Record<string, string> = {
  owner: 'เจ้าของ',
  editor: 'แก้ไขได้',
  commenter: 'แสดงความเห็น',
  viewer: 'ดูอย่างเดียว',
};

export const EditorView: React.FC<EditorViewProps> = ({ isEmbedded = false }) => {
  const controllerRef = useRef<CanvasController | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [resizeOpen, setResizeOpen] = useState(false);
  const [resizeTab, setResizeTab] = useState<'normal' | 'magic'>('normal');
  const [resizePresetId, setResizePresetId] = useState('');
  const [resizeCategory, setResizeCategory] = useState('');
  const [resizeCreateCopy, setResizeCreateCopy] = useState(false);
  const [magicBusy, setMagicBusy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeProject = useStudioStore((s) => s.activeProject);
  const closeEditor = useStudioStore((s) => s.closeEditor);
  const renameActiveProject = useStudioStore((s) => s.renameActiveProject);
  const setDocumentSize = useStudioStore((s) => s.setDocumentSize);
  const magicResizeActiveProject = useStudioStore((s) => s.magicResizeActiveProject);
  const updateProjectReview = useStudioStore((s) => s.updateProjectReview);
  const saveStatus = useStudioStore((s) => s.saveStatus);
  const saveProjectNow = useStudioStore((s) => s.saveProjectNow);
  const versionConflict = useStudioStore((s) => s.versionConflict);
  const resolveConflictWithServer = useStudioStore((s) => s.resolveConflictWithServer);
  const dismissVersionConflict = useStudioStore((s) => s.dismissVersionConflict);
  const historyPast = useStudioStore((s) => s.historyPast);
  const historyFuture = useStudioStore((s) => s.historyFuture);
  const setVersionDrawerOpen = useStudioStore((s) => s.setVersionDrawerOpen);
  const setCommentsDrawerOpen = useStudioStore((s) => s.setCommentsDrawerOpen);
  const openShareModal = useStudioStore((s) => s.openShareModal);
  const setSaveTemplateModalOpen = useStudioStore((s) => s.setSaveTemplateModalOpen);
  const setExportModalOpen = useStudioStore((s) => s.setExportModalOpen);
  const setImportModalOpen = useStudioStore((s) => s.setImportModalOpen);
  const rightPanelOpen = useStudioStore((s) => s.rightPanelOpen);
  const setRightPanelOpen = useStudioStore((s) => s.setRightPanelOpen);
  const setLayerPanelOpen = useStudioStore((s) => s.setLayerPanelOpen);
  const darkMode = useStudioStore((s) => s.darkMode);
  const toggleDarkMode = useStudioStore((s) => s.toggleDarkMode);
  const presence = useStudioStore((s) => s.presence);
  const collabStatus = useStudioStore((s) => s.collabStatus);
  const comments = useStudioStore((s) => s.comments);

  const [newW, setNewW] = useState(activeProject?.width || 1080);
  const [newH, setNewH] = useState(activeProject?.height || 1080);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [mobileMenuOpen]);

  if (!activeProject) return null;

  const myRole = activeProject.myRole || 'owner';
  const canEdit = myRole === 'owner' || myRole === 'editor';
  const openCommentsCount = comments.filter((c) => !c.parentCommentId && !c.isResolved).length;
  const currentReview: ReviewStatus = activeProject.reviewStatus || 'draft';
  const reviewMeta = REVIEW_STATUS_META[currentReview] || REVIEW_STATUS_META.draft;

  const statusConfig = !canEdit
    ? {
        text: myRole === 'commenter' ? 'โหมดแสดงความเห็น' : 'ดูอย่างเดียว',
        color: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800',
        icon: Eye,
        spin: false,
      }
    : saveStatus === 'saving'
      ? {
          text: 'กำลังบันทึกงานอัตโนมัติ...',
          color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900',
          icon: Loader2,
          spin: true,
        }
      : saveStatus === 'saved'
        ? {
            text: 'บันทึกเรียบร้อยแล้ว',
            color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900',
            icon: CheckCircle2,
            spin: false,
          }
        : saveStatus === 'unsaved'
          ? {
              text: 'มีการแก้ไขยังไม่บันทึก',
              color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-900',
              icon: Clock,
              spin: false,
            }
          : saveStatus === 'error'
            ? {
                text: 'บันทึกไม่สำเร็จ กรุณาลองใหม่',
                color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900',
                icon: AlertCircle,
                spin: false,
              }
            : {
                text: 'พร้อมทำงาน',
                color: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800',
                icon: CheckCircle2,
                spin: false,
              };

  const StatusIcon = statusConfig.icon;
  const uniquePresence = Array.from(new Map(presence.map((p) => [p.userId, p])).values());

  return (
    <div
      className={`${
        isEmbedded ? 'h-full w-full' : 'h-[100dvh] w-full'
      } max-w-full overflow-hidden flex flex-col bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100`}
    >
      {/* Top Toolbar */}
      <header className="h-12 sm:h-14 shrink-0 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 sm:px-3 flex items-center gap-1 sm:gap-2 z-30 min-w-0 max-w-full">
        {/* Left Navigation + Title */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 sm:flex-initial">
          <button
            type="button"
            onClick={() => {
              if (canEdit) controllerRef.current?.flushActivePage();
              closeEditor();
            }}
            className="inline-flex items-center gap-1 p-1.5 sm:px-2 sm:py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
            title="กลับสู่แดชบอร์ด"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">แดชบอร์ด</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                const next = !leftDrawerOpen;
                setLeftDrawerOpen(next);
                if (next) {
                  setRightPanelOpen(false);
                  setLayerPanelOpen(false);
                }
              }}
              className={`md:hidden p-1.5 rounded-lg border shrink-0 transition-colors ${
                leftDrawerOpen
                  ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
              }`}
              title="เปิดแผงเครื่องมือ"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}

          <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-800 hidden sm:block shrink-0" />

          {canEdit ? (
            <input
              type="text"
              value={activeProject.name}
              onChange={(e) => renameActiveProject(e.target.value)}
              className="min-w-0 w-full sm:w-40 md:w-44 px-1.5 sm:px-2 py-1 text-xs font-semibold rounded-md bg-transparent border border-transparent hover:border-zinc-200 dark:hover:border-zinc-800 focus:border-zinc-400 focus:outline-none truncate"
              title="คลิกเพื่อเปลี่ยนชื่อเอกสาร"
            />
          ) : (
            <div className="min-w-0 flex-1 sm:max-w-[200px] px-1.5 sm:px-2 py-1 text-xs font-semibold truncate flex items-center gap-1.5">
              {myRole === 'viewer' ? (
                <Eye className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span className="truncate">{activeProject.name}</span>
            </div>
          )}
        </div>

        {/* Review Workflow Badge / Selector (lg+) */}
        <div className="hidden lg:flex items-center shrink-0">
          {canEdit ? (
            <select
              value={currentReview}
              onChange={(e) => void updateProjectReview(e.target.value as ReviewStatus)}
              className={`px-2 py-1 rounded-md border text-[10px] font-medium focus:outline-none cursor-pointer ${reviewMeta.cls}`}
              title="สถานะการตรวจงาน / อนุมัติ"
            >
              <option value="draft">ฉบับร่าง</option>
              <option value="in_review">รอตรวจสอบ</option>
              <option value="approved">อนุมัติแล้ว</option>
              <option value="changes_requested">ขอให้แก้ไข</option>
            </select>
          ) : (
            <span className={`px-2 py-0.5 rounded-md border text-[10px] font-medium whitespace-nowrap ${reviewMeta.cls}`}>
              {reviewMeta.label}
            </span>
          )}
        </div>

        {/* Role badge */}
        <span
          className={`hidden xl:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap shrink-0 ${
            myRole === 'owner'
              ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
              : myRole === 'editor'
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
          }`}
          title={`เจ้าของเอกสาร: ${activeProject.ownerName}`}
        >
          {ROLE_TEXT[myRole] || myRole}
        </span>

        {/* Resize & Magic Resize popover trigger */}
        {canEdit && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewW(activeProject.width);
                setNewH(activeProject.height);
                setResizePresetId('');
                setResizeCategory(activeProject.category || '');
                setResizeOpen((v) => !v);
              }}
              className="hidden lg:inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium tabular-nums text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap"
              title="ปรับขนาดหรือใช้ Magic Resize"
            >
              <Maximize className="w-3 h-3" />
              {activeProject.width} × {activeProject.height}
            </button>
            {resizeOpen && (
              <div className="fixed sm:absolute left-1/2 sm:left-0 -translate-x-1/2 sm:translate-x-0 top-14 sm:top-9 w-72 max-w-[calc(100vw-24px)] p-3 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl space-y-2.5 z-50">
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setResizeTab('normal')}
                    className={`flex-1 py-1 text-[11px] font-medium rounded-md whitespace-nowrap ${
                      resizeTab === 'normal'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                        : 'text-zinc-500'
                    }`}
                  >
                    ปรับขนาดปกติ
                  </button>
                  <button
                    type="button"
                    onClick={() => setResizeTab('magic')}
                    className={`flex-1 py-1 text-[11px] font-medium rounded-md inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                      resizeTab === 'magic'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                        : 'text-zinc-500'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    Magic Resize
                  </button>
                </div>

                {resizeTab === 'magic' && (
                  <label className="block text-[10px] text-zinc-500">
                    เลือกแพลตฟอร์ม / ขนาดปลายทาง
                    <select
                      value={resizePresetId}
                      onChange={(e) => {
                        const preset = SIZE_PRESETS.find((p) => p.id === e.target.value);
                        setResizePresetId(e.target.value);
                        if (preset) {
                          setNewW(preset.width);
                          setNewH(preset.height);
                          setResizeCategory(preset.category);
                        }
                      }}
                      className="w-full mt-0.5 px-2 py-1.5 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                    >
                      <option value="">กำหนดขนาดเองด้านล่าง</option>
                      {SIZE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} ({p.width}×{p.height})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-zinc-500">
                    กว้าง (px)
                    <input
                      type="number"
                      min={50}
                      max={8000}
                      value={newW}
                      onChange={(e) => setNewW(Number(e.target.value))}
                      className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="text-[10px] text-zinc-500">
                    สูง (px)
                    <input
                      type="number"
                      min={50}
                      max={8000}
                      value={newH}
                      onChange={(e) => setNewH(Number(e.target.value))}
                      className="w-full mt-0.5 px-2 py-1 text-xs tabular-nums rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                    />
                  </label>
                </div>

                {resizeTab === 'magic' && (
                  <label className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resizeCreateCopy}
                      onChange={(e) => setResizeCreateCopy(e.target.checked)}
                    />
                    <span>สร้างเป็นงานใหม่ (คงต้นฉบับไว้)</span>
                  </label>
                )}

                <div className="flex justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setResizeOpen(false)}
                    className="px-2.5 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-800"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={magicBusy}
                    onClick={async () => {
                      controllerRef.current?.flushActivePage();
                      if (resizeTab === 'magic') {
                        setMagicBusy(true);
                        await magicResizeActiveProject(newW, newH, resizeCategory || undefined, resizeCreateCopy);
                        setMagicBusy(false);
                      } else {
                        setDocumentSize(newW, newH);
                      }
                      setResizeOpen(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-50"
                  >
                    {magicBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                    {resizeTab === 'magic' ? 'Magic Resize' : 'ปรับขนาด'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Right Action Cluster */}
        <div className="sm:ml-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Undo / Redo */}
          {canEdit && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                disabled={historyPast.length <= 1}
                onClick={() => void controllerRef.current?.undo()}
                className="p-1.5 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-30"
                title="เลิกทำ (Ctrl+Z)"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={historyFuture.length === 0}
                onClick={() => void controllerRef.current?.redo()}
                className="p-1.5 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-30"
                title="ทำซ้ำ (Ctrl+Shift+Z)"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Real-time presence avatars (md+) */}
          {uniquePresence.length > 0 && (
            <div className="hidden md:flex items-center mr-1" title="ผู้ใช้งานที่กำลังเปิดเอกสารนี้">
              <span
                className={`w-2 h-2 rounded-full mr-1.5 ${
                  collabStatus === 'connected'
                    ? 'bg-emerald-500'
                    : collabStatus === 'connecting'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-zinc-400'
                }`}
              />
              <div className="flex -space-x-1.5">
                {uniquePresence.slice(0, 4).map((p) => (
                  <div
                    key={p.userId}
                    className="w-6 h-6 rounded-full border-2 border-white dark:border-zinc-950 flex items-center justify-center text-[10px] font-semibold text-white shadow-sm"
                    style={{ backgroundColor: p.color }}
                    title={`${p.name} (${ROLE_TEXT[p.role] || p.role})`}
                  >
                    {(p.name || p.userId).slice(0, 1).toUpperCase()}
                  </div>
                ))}
                {uniquePresence.length > 4 && (
                  <div className="w-6 h-6 rounded-full border-2 border-white dark:border-zinc-950 bg-zinc-200 dark:bg-zinc-800 text-[9px] font-semibold flex items-center justify-center">
                    +{uniquePresence.length - 4}
                  </div>
                )}
              </div>
            </div>
          )}

          {statusConfig && (
            <div
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full border text-[10px] sm:text-[11px] font-medium transition-colors shrink-0 ${statusConfig.color}`}
              title={statusConfig.text}
            >
              <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${statusConfig.spin ? 'animate-spin' : ''}`} />
              <span className="truncate max-w-[90px] sm:max-w-none">{statusConfig.text}</span>
            </div>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                controllerRef.current?.flushActivePage();
                void saveProjectNow();
              }}
              className="inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
              title="บันทึก (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">บันทึก</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
              title="นำเข้า SVG / PDF / รูปภาพ / .edmsdesign.json"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>นำเข้า</span>
            </button>
          )}

          {/* Share button (desktop/tablet bar; inside mobile More menu on < sm) */}
          <button
            type="button"
            onClick={() => openShareModal(activeProject.id)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-medium hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap shrink-0"
            title="แชร์และจัดการสิทธิ์ผู้ร่วมงาน"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>แชร์</span>
          </button>

          {/* Comments drawer button (sm+) */}
          <button
            type="button"
            onClick={() => setCommentsDrawerOpen(true)}
            className="hidden sm:inline-flex relative p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0"
            title="ความคิดเห็น"
          >
            <MessageSquare className="w-4 h-4" />
            {openCommentsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-blue-600 text-white text-[9px] font-semibold flex items-center justify-center">
                {openCommentsCount}
              </span>
            )}
          </button>

          {/* Version & Activity Drawer (sm+) */}
          <button
            type="button"
            onClick={() => setVersionDrawerOpen(true)}
            className="hidden sm:inline-flex p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0"
            title="ประวัติเวอร์ชันและกิจกรรม"
          >
            <History className="w-4 h-4" />
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                controllerRef.current?.flushActivePage();
                setSaveTemplateModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
              title="บันทึกเป็นเทมเพลต (ส่วนตัวหรือองค์กร)"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
            </button>
          )}

          {!isEmbedded && (
            <button
              type="button"
              onClick={toggleDarkMode}
              className="hidden sm:flex p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0"
              title={darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                const next = !rightPanelOpen;
                setRightPanelOpen(next);
                if (next) {
                  setLeftDrawerOpen(false);
                  setLayerPanelOpen(false);
                }
              }}
              className={`lg:hidden p-1.5 rounded-lg border shrink-0 transition-colors ${
                rightPanelOpen
                  ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
              }`}
              title="คุณสมบัติวัตถุ"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}

          {/* Mobile Overflow Action Menu (< sm) */}
          <div ref={mobileMenuRef} className="relative sm:hidden shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="relative p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="เครื่องมือเพิ่มเติม"
            >
              <MoreHorizontal className="w-4 h-4" />
              {openCommentsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-white dark:ring-zinc-950" />
              )}
            </button>

            {mobileMenuOpen && (
              <div className="absolute right-0 top-10 w-56 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl py-1.5 z-50 text-xs">
                <div className="px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>{ROLE_TEXT[myRole] || myRole}</span>
                  <span>{reviewMeta.label}</span>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setImportModalOpen(true);
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    <Upload className="w-4 h-4 shrink-0 text-zinc-500" />
                    นำเข้า SVG / PDF / JSON
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openShareModal(activeProject.id);
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2.5 text-left text-blue-600 dark:text-blue-400 hover:bg-zinc-50 dark:hover:bg-zinc-900 font-medium"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  แชร์และสิทธิ์ผู้ร่วมงาน
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCommentsDrawerOpen(true);
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                >
                  <span className="flex items-center gap-2.5">
                    <MessageSquare className="w-4 h-4 shrink-0 text-zinc-500" />
                    ความคิดเห็น
                  </span>
                  {openCommentsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-semibold tabular-nums">
                      {openCommentsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setVersionDrawerOpen(true);
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                >
                  <History className="w-4 h-4 shrink-0 text-zinc-500" />
                  ประวัติเวอร์ชันและกิจกรรม
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setNewW(activeProject.width);
                      setNewH(activeProject.height);
                      setResizeOpen(true);
                    }}
                    className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    <span className="flex items-center gap-2.5">
                      <Maximize className="w-4 h-4 shrink-0 text-zinc-500" />
                      ปรับขนาด / Magic Resize
                    </span>
                    <span className="text-[10px] text-zinc-400 tabular-nums">
                      {activeProject.width}×{activeProject.height}
                    </span>
                  </button>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      controllerRef.current?.flushActivePage();
                      setSaveTemplateModalOpen(true);
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    <LayoutTemplate className="w-4 h-4 shrink-0 text-zinc-500" />
                    บันทึกเป็นเทมเพลต
                  </button>
                )}
                {!isEmbedded && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      toggleDarkMode();
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    {darkMode ? <Sun className="w-4 h-4 shrink-0 text-zinc-500" /> : <Moon className="w-4 h-4 shrink-0 text-zinc-500" />}
                    {darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (canEdit) controllerRef.current?.flushActivePage();
              setExportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            title="ส่งออกงานออกแบบ"
          >
            <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">ส่งออก</span>
          </button>
        </div>
      </header>

      {/* Optimistic Concurrency Version Conflict Modal */}
      {versionConflict && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-950 border border-amber-300 dark:border-amber-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  ตรวจพบการแก้ไขเวอร์ชันใหม่จากผู้อื่น
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  เอกสารนี้ถูกอัปเดตบนเซิร์ฟเวอร์เป็นเวอร์ชัน{' '}
                  <span className="font-semibold tabular-nums">v{versionConflict.serverVersion ?? '-'}</span>{' '}
                  ในขณะที่คุณกำลังแก้ไข กรุณาเลือกวิธีจัดการเพื่อป้องกันข้อมูลสูญหาย
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={dismissVersionConflict}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                ปิดไว้ก่อน
              </button>
              <button
                type="button"
                onClick={() => void saveProjectNow({ forceOverwrite: true })}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 hover:bg-amber-100"
              >
                บันทึกทับด้วยของฉัน
              </button>
              <button
                type="button"
                onClick={() => resolveConflictWithServer()}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
              >
                โหลดเวอร์ชันล่าสุด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 flex min-w-0 min-h-0 relative overflow-hidden">
        {canEdit && (
          <LeftSidebar
            controllerRef={controllerRef}
            drawerOpen={leftDrawerOpen}
            onCloseDrawer={() => setLeftDrawerOpen(false)}
          />
        )}
        <CanvasStage controllerRef={controllerRef} readOnly={!canEdit} />
        {canEdit && (
          <RightSidebar
            controllerRef={controllerRef}
            open={rightPanelOpen}
            onClose={() => setRightPanelOpen(false)}
          />
        )}
        {canEdit && <LayerPanel controllerRef={controllerRef} />}
      </div>

      <BottomBar
        onFitZoom={() => controllerRef.current?.fitToScreen()}
        onBeforePageChange={() => {
          if (canEdit) controllerRef.current?.flushActivePage();
        }}
      />

      <ExportModal onExport={async (opts) => controllerRef.current?.runExport(opts)} />
      <ImportModal controllerRef={controllerRef} />
      <VersionDrawer />
      <CommentsDrawer />
      <SaveTemplateModal />
      <FontPickerModal controllerRef={controllerRef} />
    </div>
  );
};

