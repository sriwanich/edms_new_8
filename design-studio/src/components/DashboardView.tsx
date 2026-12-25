import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  Clock,
  Copy,
  Crown,
  Folder,
  FolderPlus,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Star,
  Sun,
  Trash2,
  Users,
  X,
  Pencil,
  Check,
  Eye,
  MailCheck,
  MessageSquare,
  Upload,
  Download,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { designApi } from '../lib/api';
import { downloadProjectEdmsJson } from '../lib/exportEngine';
import {
  REVIEW_STATUS_META,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_THAI,
  normalizeTemplateCategory,
} from '../lib/constants';
import type { DashboardTab, DesignProject, DesignTemplate, ReviewStatus, TemplateScope } from '../types';

function formatRelative(iso: string): string {
  try {
    const d = new Date(iso);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return 'เมื่อสักครู่';
    if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} ชม.ที่แล้ว`;
    return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  } catch {
    return '-';
  }
}

const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  owner: { label: 'เจ้าของ', cls: 'bg-zinc-900/85 text-white dark:bg-zinc-100/90 dark:text-zinc-900' },
  editor: { label: 'แก้ไขได้', cls: 'bg-blue-600/90 text-white' },
  commenter: { label: 'แสดงความเห็น', cls: 'bg-amber-600/90 text-white' },
  viewer: { label: 'ดูอย่างเดียว', cls: 'bg-zinc-600/90 text-white' },
};

interface DashboardViewProps {
  isEmbedded?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ isEmbedded = false }) => {
  const dashboardTab = useStudioStore((s) => s.dashboardTab);
  const setDashboardTab = useStudioStore((s) => s.setDashboardTab);
  const myProjects = useStudioStore((s) => s.myProjects);
  const sharedWithMe = useStudioStore((s) => s.sharedWithMe);
  const sharedByMe = useStudioStore((s) => s.sharedByMe);
  const archivedProjects = useStudioStore((s) => s.archivedProjects);
  const trashProjects = useStudioStore((s) => s.trashProjects);
  const projects = useStudioStore((s) => s.projects);
  const pendingInvitations = useStudioStore((s) => s.pendingInvitations);
  const folders = useStudioStore((s) => s.folders);
  const templates = useStudioStore((s) => s.templates);
  const user = useStudioStore((s) => s.user);
  const permissions = useStudioStore((s) => s.permissions);
  const darkMode = useStudioStore((s) => s.darkMode);
  const toggleDarkMode = useStudioStore((s) => s.toggleDarkMode);
  const loading = useStudioStore((s) => s.loading);

  const openProject = useStudioStore((s) => s.openProject);
  const openShareModal = useStudioStore((s) => s.openShareModal);
  const createFromTemplate = useStudioStore((s) => s.createFromTemplate);
  const setNewDesignModalOpen = useStudioStore((s) => s.setNewDesignModalOpen);
  const setImportModalOpen = useStudioStore((s) => s.setImportModalOpen);
  const updateProjectMeta = useStudioStore((s) => s.updateProjectMeta);
  const archiveProject = useStudioStore((s) => s.archiveProject);
  const duplicateProject = useStudioStore((s) => s.duplicateProject);
  const deleteProject = useStudioStore((s) => s.deleteProject);
  const restoreProject = useStudioStore((s) => s.restoreProject);
  const acceptInvitationById = useStudioStore((s) => s.acceptInvitationById);
  const declineInvitationById = useStudioStore((s) => s.declineInvitationById);
  const createFolder = useStudioStore((s) => s.createFolder);
  const renameFolder = useStudioStore((s) => s.renameFolder);
  const deleteFolder = useStudioStore((s) => s.deleteFolder);
  const updateTemplate = useStudioStore((s) => s.updateTemplate);
  const deleteTemplate = useStudioStore((s) => s.deleteTemplate);
  const notify = useStudioStore((s) => s.notify);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'created'>('updated');
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewStatus>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [tplCategory, setTplCategory] = useState<string>('All');
  const [tplScopeFilter, setTplScopeFilter] = useState<'all' | TemplateScope>('all');
  const [previewTpl, setPreviewTpl] = useState<DesignTemplate | null>(null);
  const [editingTpl, setEditingTpl] = useState<DesignTemplate | null>(null);
  const [editTplName, setEditTplName] = useState('');
  const [editTplCat, setEditTplCat] = useState('');
  const [editTplDesc, setEditTplDesc] = useState('');
  const [editTplScope, setEditTplScope] = useState<TemplateScope>('personal');

  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const sourceList = useMemo(() => {
    switch (dashboardTab) {
      case 'my_designs':
        return selectedFolderId ? myProjects.filter((p) => p.folderId === selectedFolderId) : myProjects;
      case 'shared_with_me':
        return sharedWithMe;
      case 'shared_by_me':
        return sharedByMe;
      case 'favorites':
        return projects.filter((p) => !p.isDeleted && !p.isArchived && p.isFavorite);
      case 'archived':
        return archivedProjects;
      case 'trash':
        return trashProjects;
      case 'recent':
      default:
        return projects.filter((p) => !p.isDeleted && !p.isArchived);
    }
  }, [dashboardTab, myProjects, sharedWithMe, sharedByMe, archivedProjects, trashProjects, projects, selectedFolderId]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...sourceList];
    if (reviewFilter !== 'all') {
      list = list.filter((p) => (p.reviewStatus || 'draft') === reviewFilter);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.ownerName || '').toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'th');
      if (sortBy === 'created') return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
    return list;
  }, [sourceList, search, sortBy, reviewFilter]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      const normalized = normalizeTemplateCategory(t.category);
      const tScope: TemplateScope = t.scope || 'organization';
      if (tplScopeFilter !== 'all' && tScope !== tplScopeFilter) return false;
      if (tplCategory !== 'All' && normalized !== tplCategory) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [templates, tplCategory, tplScopeFilter, search]);

  const navItems: Array<{ id: DashboardTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'my_designs', label: 'งานของฉัน', icon: <LayoutGrid className="w-4 h-4" />, count: myProjects.length },
    { id: 'recent', label: 'ล่าสุด', icon: <Clock className="w-4 h-4" /> },
    { id: 'shared_with_me', label: 'แชร์กับฉัน', icon: <Users className="w-4 h-4" />, count: sharedWithMe.length },
    { id: 'shared_by_me', label: 'ฉันแชร์ให้ผู้อื่น', icon: <Share2 className="w-4 h-4" />, count: sharedByMe.length },
    { id: 'favorites', label: 'รายการโปรด', icon: <Star className="w-4 h-4" /> },
    { id: 'templates', label: 'คลังเทมเพลต', icon: <LayoutTemplate className="w-4 h-4" /> },
    { id: 'archived', label: 'จัดเก็บแล้ว', icon: <Archive className="w-4 h-4" />, count: archivedProjects.length },
    { id: 'trash', label: 'ถังขยะ', icon: <Trash2 className="w-4 h-4" />, count: trashProjects.length },
  ];

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim());
    setNewFolderName('');
    setAddingFolder(false);
  };

  const commitRenameProject = async (p: DesignProject) => {
    if (renameText.trim() && renameText.trim() !== p.name) {
      await updateProjectMeta(p.id, { name: renameText.trim() });
    }
    setRenamingId(null);
  };

  const sectionTitle = () => {
    switch (dashboardTab) {
      case 'my_designs':
        return selectedFolderId
          ? folders.find((f) => f.id === selectedFolderId)?.name || 'โฟลเดอร์'
          : 'งานออกแบบของฉัน';
      case 'recent':
        return 'งานออกแบบล่าสุด';
      case 'shared_with_me':
        return 'แชร์กับฉัน';
      case 'shared_by_me':
        return 'ฉันแชร์ให้ผู้อื่น';
      case 'favorites':
        return 'รายการโปรด';
      case 'templates':
        return 'คลังเทมเพลต';
      case 'archived':
        return 'งานที่จัดเก็บแล้ว';
      case 'trash':
        return 'ถังขยะ';
    }
  };

  return (
    <div className={`${isEmbedded ? 'h-full w-full' : 'min-h-screen w-full'} max-w-full overflow-x-hidden flex bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100`}>
      {/* Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950">
        {!isEmbedded && (
          <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center font-semibold text-xs shrink-0">
                GS
              </div>
              <div className="text-sm font-semibold tracking-tight truncate">Graphic Studio</div>
            </div>
            <a
              href="/core"
              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0"
              title="กลับหน้าหลัก EDMS Core"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
          </div>
        )}

        <div className={isEmbedded ? 'p-3 border-b border-zinc-200 dark:border-zinc-800/80 space-y-1.5' : 'p-3 space-y-1.5'}>
          {permissions.create && (
            <>
              <button
                type="button"
                onClick={() => setNewDesignModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                สร้างงานออกแบบใหม่
              </button>
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                นำเข้า SVG / PDF / JSON
              </button>
            </>
          )}
          <div className="pt-0.5 px-1 text-[10px] text-zinc-500 flex items-center gap-1 truncate">
            <Lock className="w-3 h-3 shrink-0" />
            พื้นที่ทำงานส่วนตัว: {user?.name || '-'}
          </div>
        </div>

        {!isEmbedded && (
          <nav className="px-2 space-y-0.5">
            {navItems.map((item) => {
              const active = dashboardTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDashboardTab(item.id);
                    if (item.id !== 'my_designs') setSelectedFolderId(null);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.icon}
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="text-[11px] text-zinc-400 tabular-nums">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Personal Folders */}
        <div className={`${isEmbedded ? 'mt-3' : 'mt-5'} px-3 flex-1 overflow-y-auto studio-scroll`}>
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">โฟลเดอร์ส่วนตัว</span>
            <button
              type="button"
              onClick={() => setAddingFolder((v) => !v)}
              className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              title="สร้างโฟลเดอร์ใหม่"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {addingFolder && (
            <form onSubmit={handleCreateFolder} className="mb-2 flex gap-1">
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="ชื่อโฟลเดอร์"
                className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus:outline-none"
              />
              <button type="submit" className="px-2 py-1 text-xs rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900">
                <Check className="w-3 h-3" />
              </button>
            </form>
          )}

          <div className="space-y-0.5">
            {folders.map((f) => {
              const active = dashboardTab === 'my_designs' && selectedFolderId === f.id;
              return (
                <div
                  key={f.id}
                  className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                  }`}
                  onClick={() => {
                    setDashboardTab('my_designs');
                    setSelectedFolderId(active ? null : f.id);
                  }}
                >
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                  {editingFolderId === f.id ? (
                    <input
                      autoFocus
                      type="text"
                      value={editingFolderName}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setEditingFolderName(e.target.value)}
                      onBlur={() => {
                        if (editingFolderName.trim()) void renameFolder(f.id, editingFolderName.trim());
                        setEditingFolderId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (editingFolderName.trim()) void renameFolder(f.id, editingFolderName.trim());
                          setEditingFolderId(null);
                        }
                      }}
                      className="flex-1 min-w-0 px-1 py-0.5 text-xs bg-white dark:bg-zinc-800 rounded border border-zinc-300 dark:border-zinc-700"
                    />
                  ) : (
                    <span className="flex-1 min-w-0 truncate">{f.name}</span>
                  )}
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingFolderId(f.id);
                        setEditingFolderName(f.name);
                      }}
                      className="p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteFolder(f.id);
                      }}
                      className="p-0.5 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
            {folders.length === 0 && !addingFolder && (
              <p className="px-2 py-2 text-[11px] text-zinc-400">ยังไม่มีโฟลเดอร์ส่วนตัว</p>
            )}
          </div>
        </div>

        {!isEmbedded && (
          <div className="p-3 border-t border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500">
            <span className="truncate">{user?.name || 'ผู้ใช้งาน'}</span>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
              title={darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        )}
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top bar */}
        <header className="h-14 shrink-0 px-3 sm:px-6 border-b border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 flex items-center gap-2 sm:gap-3 min-w-0">
          {!isEmbedded && (
            <a href="/core" className="md:hidden p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </a>
          )}

          <div className="relative flex-1 min-w-0 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dashboardTab === 'templates' ? 'ค้นหาเทมเพลต...' : 'ค้นหางานออกแบบ...'}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-200"
            />
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            {dashboardTab !== 'templates' && (
              <>
                <select
                  value={reviewFilter}
                  onChange={(e) => setReviewFilter(e.target.value as 'all' | ReviewStatus)}
                  className="hidden md:block px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                  title="กรองตามสถานะตรวจงาน"
                >
                  <option value="all">สถานะตรวจ: ทั้งหมด</option>
                  <option value="draft">ฉบับร่าง</option>
                  <option value="in_review">รอตรวจสอบ</option>
                  <option value="approved">อนุมัติแล้ว</option>
                  <option value="changes_requested">ขอให้แก้ไข</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'created')}
                  className="hidden sm:block px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                >
                  <option value="updated">แก้ไขล่าสุด</option>
                  <option value="created">สร้างล่าสุด</option>
                  <option value="name">เรียงตามชื่อ</option>
                </select>
              </>
            )}
            {!isEmbedded && (
              <button
                type="button"
                onClick={toggleDarkMode}
                className="md:hidden p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
            {permissions.create && (
              <>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="md:hidden p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
                  title="นำเข้าไฟล์"
                >
                  <Upload className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setNewDesignModalOpen(true)}
                  className="md:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  สร้างใหม่
                </button>
              </>
            )}
          </div>
        </header>

        {/* Mobile tab strip */}
        {!isEmbedded && (
          <div className="md:hidden flex items-center gap-1 overflow-x-auto px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDashboardTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  dashboardTab === item.id
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* Workspace body */}
        <main className="flex-1 overflow-y-auto studio-scroll p-3 sm:p-6 max-w-7xl w-full mx-auto space-y-4 sm:space-y-5 min-w-0">
          {/* Mobile personal folders strip */}
          {dashboardTab === 'my_designs' && folders.length > 0 && (
            <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedFolderId(null)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 ${
                  selectedFolderId === null
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                ทั้งหมด
              </button>
              {folders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFolderId(selectedFolderId === f.id ? null : f.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 ${
                    selectedFolderId === f.id
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <Folder className="w-3 h-3" />
                  {f.name}
                </button>
              ))}
            </div>
          )}
          {/* Incoming Pending Invitations Banner */}
          {pendingInvitations.length > 0 && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                <MailCheck className="w-4 h-4" />
                คุณมีคำเชิญเข้าร่วมงานออกแบบ ({pendingInvitations.length})
              </div>
              <div className="space-y-2">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-blue-100 dark:border-blue-900/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {inv.documentName || 'งานออกแบบ'}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        เชิญโดย {inv.invitedByName} · สิทธิ์: <span className="font-medium text-blue-700 dark:text-blue-400">{inv.role}</span>
                        {inv.message && ` · "${inv.message}"`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void acceptInvitationById(inv.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                      >
                        ตอบรับ
                      </button>
                      <button
                        type="button"
                        onClick={() => void declineInvitationById(inv.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        ปฏิเสธ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Header summary */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {sectionTitle()}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                {dashboardTab === 'templates'
                  ? `${filteredTemplates.length} เทมเพลตพร้อมแก้ไข`
                  : `${filteredProjects.length} งานออกแบบ · เอกสารทุกชิ้นเป็นส่วนตัวโดยค่าเริ่มต้น`}
              </p>
            </div>
            {permissions.create && dashboardTab !== 'trash' && dashboardTab !== 'archived' && (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  นำเข้าไฟล์
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('templates')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  เลือกจากเทมเพลต
                </button>
                <button
                  type="button"
                  onClick={() => setNewDesignModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  สร้างงานออกแบบใหม่
                </button>
              </div>
            )}
          </div>

          {dashboardTab === 'templates' ? (
            <>
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
                  {(
                    [
                      { id: 'all', label: 'ทั้งหมด' },
                      { id: 'organization', label: 'องค์กร' },
                      { id: 'personal', label: 'ส่วนตัว' },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setTplScopeFilter(sc.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                        tplScopeFilter === sc.id
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="flex-1 flex items-center gap-1.5 overflow-x-auto">
                  {['All', ...TEMPLATE_CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTplCategory(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                        tplCategory === cat
                          ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      {TEMPLATE_CATEGORY_THAI[cat] || cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredTemplates.map((tpl) => {
                  const canManageThisTpl =
                    !tpl.isBuiltin && (tpl.ownerId === user?.id || permissions.manageTemplates);
                  const tplScope = tpl.scope || 'organization';
                  const normalizedCat = normalizeTemplateCategory(tpl.category);
                  return (
                    <div
                      key={tpl.id}
                      className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors flex flex-col"
                    >
                      <div
                        className="relative aspect-[4/3] bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center p-4 overflow-hidden cursor-pointer"
                        onClick={() => setPreviewTpl(tpl)}
                      >
                        {tpl.thumbnail ? (
                          <img src={tpl.thumbnail} alt={tpl.name} className="w-full h-full object-contain rounded shadow-sm" />
                        ) : (
                          <div
                            className="w-full h-full rounded border border-zinc-200 dark:border-zinc-700 shadow-sm flex flex-col items-center justify-center p-4 text-center"
                            style={{ background: tpl.background || '#ffffff' }}
                          >
                            <div className="text-xs font-semibold text-zinc-800 bg-white/85 px-2.5 py-1 rounded">
                              {TEMPLATE_CATEGORY_THAI[normalizedCat] || normalizedCat}
                            </div>
                            <div className="text-[10px] text-zinc-600 bg-white/80 px-2 py-0.5 rounded mt-1 tabular-nums">
                              {tpl.width} × {tpl.height} px
                            </div>
                          </div>
                        )}
                        <span
                          className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-medium shadow-sm ${
                            tplScope === 'personal'
                              ? 'bg-zinc-900/85 text-white'
                              : 'bg-white/90 text-zinc-700 border border-zinc-200/80'
                          }`}
                        >
                          {tplScope === 'personal' ? 'ส่วนตัว' : 'องค์กร'}
                        </span>
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewTpl(tpl);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white text-zinc-900 text-xs font-medium inline-flex items-center gap-1 shadow"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            ดูตัวอย่าง
                          </button>
                        </div>
                      </div>
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{tpl.name}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                            {TEMPLATE_CATEGORY_THAI[normalizedCat] || normalizedCat} · {tpl.width}×{tpl.height}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => void createFromTemplate(tpl)}
                            className="flex-1 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
                          >
                            ใช้งานเทมเพลต
                          </button>
                          {canManageThisTpl && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTpl(tpl);
                                  setEditTplName(tpl.name);
                                  setEditTplCat(normalizeTemplateCategory(tpl.category));
                                  setEditTplDesc(tpl.description || '');
                                  setEditTplScope(tpl.scope || 'personal');
                                }}
                                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                                title="แก้ไขข้อมูลเทมเพลต"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteTemplate(tpl.id)}
                                className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-red-500"
                                title="ลบเทมเพลต"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-56 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 animate-pulse" />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800 py-16 px-4 text-center">
              <LayoutGrid className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
              <div className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {dashboardTab === 'trash'
                  ? 'ถังขยะว่างเปล่า'
                  : dashboardTab === 'archived'
                    ? 'ยังไม่มีงานที่จัดเก็บเข้าคลัง'
                    : dashboardTab === 'shared_with_me'
                      ? 'ยังไม่มีงานออกแบบที่แชร์กับคุณ'
                      : dashboardTab === 'shared_by_me'
                        ? 'คุณยังไม่ได้แชร์งานออกแบบให้ผู้อื่น'
                        : dashboardTab === 'favorites'
                          ? 'ยังไม่มีรายการโปรด'
                          : 'ยังไม่มีงานออกแบบในหมวดนี้'}
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                {dashboardTab === 'shared_with_me'
                  ? 'เมื่อเจ้าของงานเชิญคุณเข้าร่วมแก้ไข งานจะปรากฏที่นี่'
                  : 'เริ่มต้นด้วยการสร้างแคนวาสส่วนตัวหรือเลือกเทมเพลตที่พร้อมแก้ไข'}
              </p>
              {(dashboardTab === 'my_designs' || dashboardTab === 'recent') && permissions.create && (
                <div className="mt-5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNewDesignModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    สร้างงานออกแบบใหม่
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashboardTab('templates')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  >
                    ดูคลังเทมเพลต
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProjects.map((p) => {
                const isOwner = p.isOwner ?? p.myRole === 'owner';
                const canEdit = isOwner || p.myRole === 'editor';
                const roleBadge = ROLE_BADGE[p.myRole || (isOwner ? 'owner' : 'viewer')];
                return (
                  <div
                    key={p.id}
                    className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors flex flex-col"
                  >
                    <div
                      onClick={() => {
                        if (!p.isDeleted) void openProject(p.id);
                      }}
                      className={`relative aspect-[4/3] bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center p-3 overflow-hidden ${
                        p.isDeleted ? 'opacity-70' : 'cursor-pointer'
                      }`}
                    >
                      {p.thumbnail ? (
                        <img src={p.thumbnail} alt={p.name} className="w-full h-full object-contain rounded shadow-sm" />
                      ) : (
                        <div
                          className="w-4/5 h-4/5 rounded border border-zinc-200 dark:border-zinc-700 shadow-sm flex items-center justify-center text-[11px] text-zinc-400 tabular-nums"
                          style={{ backgroundColor: p.background || '#ffffff' }}
                        >
                          {p.width} × {p.height}
                        </div>
                      )}

                      {/* Ownership / Role / Shared Badges */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                        {!isOwner && roleBadge && (
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium shadow-sm ${roleBadge.cls}`}>
                            {roleBadge.label}
                          </span>
                        )}
                        {isOwner && p.isShared && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-600/90 text-white shadow-sm">
                            <Users className="w-2.5 h-2.5" />
                            แชร์ ({(p.collaboratorCount || 0) + (p.accessMode !== 'private' ? 0 : 0)})
                          </span>
                        )}
                        {isOwner && !p.isShared && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/85 dark:bg-zinc-950/85 text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-800">
                            <Lock className="w-2.5 h-2.5" />
                            ส่วนตัว
                          </span>
                        )}
                      </div>

                      {!p.isDeleted && isOwner && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void updateProjectMeta(p.id, { isFavorite: !p.isFavorite });
                          }}
                          className={`absolute top-2.5 right-2.5 p-1.5 rounded-md bg-white/90 dark:bg-zinc-950/90 border border-zinc-200 dark:border-zinc-800 shadow-sm ${
                            p.isFavorite ? 'text-amber-500' : 'text-zinc-400 opacity-100 md:opacity-0 md:group-hover:opacity-100'
                          }`}
                          title={p.isFavorite ? 'นำออกจากรายการโปรด' : 'เพิ่มเป็นรายการโปรด'}
                        >
                          <Star className="w-3.5 h-3.5" fill={p.isFavorite ? 'currentColor' : 'none'} />
                        </button>
                      )}
                    </div>

                    <div className="p-3 space-y-2">
                      {renamingId === p.id ? (
                        <input
                          autoFocus
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onBlur={() => void commitRenameProject(p)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void commitRenameProject(p);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="w-full px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 focus:outline-none"
                        />
                      ) : (
                        <div
                          className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate cursor-pointer"
                          onClick={() => !p.isDeleted && void openProject(p.id)}
                        >
                          {p.name}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span className="truncate flex items-center gap-1">
                          {isOwner ? (
                            <>
                              <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                              คุณ (เจ้าของ)
                            </>
                          ) : (
                            <>โดย {p.ownerName}</>
                          )}
                        </span>
                        {(p.openCommentCount || 0) > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 dark:text-blue-400 shrink-0">
                            <MessageSquare className="w-3 h-3" />
                            {p.openCommentCount}
                          </span>
                        )}
                      </div>

                      <div className="text-[10px] text-zinc-400 tabular-nums flex items-center justify-between gap-2">
                        <span className="truncate">
                          {p.width}×{p.height} · {p.pageCount} หน้า · {formatRelative(p.updatedAt)}
                        </span>
                        {p.reviewStatus && p.reviewStatus !== 'draft' && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-medium whitespace-nowrap shrink-0 ${
                              REVIEW_STATUS_META[p.reviewStatus]?.cls || ''
                            }`}
                          >
                            {REVIEW_STATUS_META[p.reviewStatus]?.label || p.reviewStatus}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-zinc-100 dark:border-zinc-800">
                        {p.isDeleted ? (
                          isOwner ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void restoreProject(p.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              >
                                <RotateCcw className="w-3 h-3" />
                                กู้คืน
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteProject(p.id, true)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                              >
                                <Trash2 className="w-3 h-3" />
                                ลบถาวร
                              </button>
                            </>
                          ) : (
                            <span className="text-[10px] text-zinc-400">เฉพาะเจ้าของ</span>
                          )
                        ) : p.isArchived ? (
                          isOwner ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void archiveProject(p.id, false)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              >
                                <ArchiveRestore className="w-3 h-3" />
                                นำออกจากคลัง
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteProject(p.id, false)}
                                className="p-1 rounded text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                                title="ย้ายไปถังขยะ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : null
                        ) : (
                          <>
                            {isOwner ? (
                              <select
                                value={p.folderId || ''}
                                onChange={(e) => void updateProjectMeta(p.id, { folderId: e.target.value || null })}
                                className="max-w-[110px] px-1.5 py-1 text-[10px] rounded border border-zinc-200 dark:border-zinc-800 bg-transparent text-zinc-500 focus:outline-none"
                                title="ย้ายโฟลเดอร์"
                              >
                                <option value="">ไม่มีโฟลเดอร์</option>
                                {folders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-[10px] text-zinc-400 truncate">แชร์ร่วมกัน</span>
                            )}
                            <div className="flex items-center gap-0.5">
                              {isOwner && (
                                <button
                                  type="button"
                                  title="แชร์และจัดการสิทธิ์"
                                  onClick={() => openShareModal(p.id)}
                                  className="p-1 rounded text-zinc-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canEdit && (
                                <button
                                  type="button"
                                  title="เปลี่ยนชื่อ"
                                  onClick={() => {
                                    setRenamingId(p.id);
                                    setRenameText(p.name);
                                  }}
                                  className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {permissions.create && (
                                <button
                                  type="button"
                                  title="ทำสำเนาเป็นงานส่วนตัวของคุณ"
                                  onClick={() => void duplicateProject(p.id)}
                                  className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="ดาวน์โหลดไฟล์สำรอง (.edmsdesign.json)"
                                onClick={async () => {
                                  try {
                                    const full = await designApi.getProject(p.id);
                                    downloadProjectEdmsJson(full.project);
                                    notify('ดาวน์โหลดไฟล์ .edmsdesign.json แล้ว', 'success');
                                  } catch (err) {
                                    notify(err instanceof Error ? err.message : 'ดาวน์โหลดไม่สำเร็จ', 'error');
                                  }
                                }}
                                className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              {isOwner && (
                                <button
                                  type="button"
                                  title="จัดเก็บเข้าคลัง"
                                  onClick={() => void archiveProject(p.id, true)}
                                  className="p-1 rounded text-zinc-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isOwner && (
                                <button
                                  type="button"
                                  title="ย้ายไปถังขยะ"
                                  onClick={() => void deleteProject(p.id, false)}
                                  className="p-1 rounded text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Template Preview Modal */}
      {previewTpl && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{previewTpl.name}</h3>
                <p className="text-[11px] text-zinc-500 tabular-nums">
                  {TEMPLATE_CATEGORY_THAI[previewTpl.category] || previewTpl.category} · {previewTpl.width} × {previewTpl.height} px · {previewTpl.pages?.length || 1} หน้า
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center min-h-[240px]">
              {previewTpl.thumbnail ? (
                <img src={previewTpl.thumbnail} alt={previewTpl.name} className="max-h-72 rounded shadow" />
              ) : (
                <div
                  className="w-64 h-44 rounded-lg border border-zinc-300 dark:border-zinc-700 shadow-md flex flex-col items-center justify-center p-4 text-center"
                  style={{ background: previewTpl.background || '#ffffff' }}
                >
                  <div className="text-sm font-semibold text-zinc-900 bg-white/90 px-3 py-1 rounded">
                    {previewTpl.name}
                  </div>
                  <div className="text-xs text-zinc-600 bg-white/85 px-2.5 py-0.5 rounded mt-2 tabular-nums">
                    {previewTpl.width} × {previewTpl.height} px
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-4 flex items-center justify-between gap-4 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {previewTpl.description || 'เทมเพลตพร้อมแก้ไขข้อความ รูปภาพ และสีได้ทุกองค์ประกอบ'}
              </p>
              <button
                type="button"
                onClick={() => {
                  const t = previewTpl;
                  setPreviewTpl(null);
                  void createFromTemplate(t);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 whitespace-nowrap shrink-0"
              >
                ใช้งานเทมเพลตนี้
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Template Modal */}
      {editingTpl && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateTemplate(editingTpl.id, {
                name: editTplName.trim() || editingTpl.name,
                category: editTplCat,
                description: editTplDesc,
                scope: editTplScope,
              });
              setEditingTpl(null);
            }}
            className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">แก้ไขข้อมูลเทมเพลต</h3>
              <button
                type="button"
                onClick={() => setEditingTpl(null)}
                className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">ชื่อเทมเพลต</label>
                <input
                  type="text"
                  required
                  value={editTplName}
                  onChange={(e) => setEditTplName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">หมวดหมู่</label>
                <select
                  value={editTplCat}
                  onChange={(e) => setEditTplCat(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                >
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {TEMPLATE_CATEGORY_THAI[c] || c} ({c})
                    </option>
                  ))}
                </select>
              </div>
              {permissions.manageTemplates && (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">การเผยแพร่</label>
                  <select
                    value={editTplScope}
                    onChange={(e) => setEditTplScope(e.target.value as TemplateScope)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  >
                    <option value="personal">ส่วนตัว (เฉพาะฉัน)</option>
                    <option value="organization">องค์กร (ทุกคนใช้งานได้)</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">คำอธิบาย</label>
                <textarea
                  rows={2}
                  value={editTplDesc}
                  onChange={(e) => setEditTplDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTpl(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90"
              >
                บันทึกการแก้ไข
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
