import { create } from 'zustand';
import { designApi, setActiveLinkToken } from '../lib/api';
import { collabClient } from '../lib/collabClient';
import { fixMojibake } from '../lib/stringUtils';
import type {
  CollabPresenceUser,
  DashboardTab,
  DesignAsset,
  DesignFolder,
  DesignPage,
  DesignProject,
  DesignTemplate,
  DesignUnit,
  DesignVersion,
  DesignWorkspace,
  DocumentActivityLog,
  DocumentComment,
  DocumentInvitation,
  DocumentRole,
  LayerItem,
  LeftPanelTab,
  RegisteredUser,
  SelectedObjectProps,
  StudioPermissions,
  StudioUser,
} from '../types';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'unsaved' | 'error';
export type CollabStatus = 'connecting' | 'connected' | 'disconnected' | 'revoked';

export interface ToastMsg {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface CustomFontEntry {
  family: string;
  url?: string;
}

export interface RemoteCursorState {
  clientId: string;
  userId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  pageIndex: number;
  updatedAt: number;
}

export interface RemoteSelectionState {
  clientId: string;
  userId: string;
  name: string;
  color: string;
  objectId: string;
  pageIndex: number;
}

interface StudioState {
  // App mode & UI
  mode: 'dashboard' | 'editor';
  dashboardTab: DashboardTab;
  leftTab: LeftPanelTab;
  rightPanelOpen: boolean;
  layerPanelOpen: boolean;
  darkMode: boolean;
  loading: boolean;
  toasts: ToastMsg[];
  exportModalOpen: boolean;
  versionDrawerOpen: boolean;
  commentsDrawerOpen: boolean;
  shareModalOpen: boolean;
  shareProjectId: string | null;
  newDesignModalOpen: boolean;
  saveTemplateModalOpen: boolean;
  customFonts: CustomFontEntry[];

  // Server data
  user: StudioUser | null;
  workspace: DesignWorkspace | null;
  permissions: StudioPermissions;
  storageMode: string;
  projects: DesignProject[];
  myProjects: DesignProject[];
  sharedWithMe: DesignProject[];
  sharedByMe: DesignProject[];
  archivedProjects: DesignProject[];
  trashProjects: DesignProject[];
  pendingInvitations: DocumentInvitation[];
  registeredUsers: RegisteredUser[];
  folders: DesignFolder[];
  templates: DesignTemplate[];
  assets: DesignAsset[];
  versions: DesignVersion[];
  comments: DocumentComment[];
  activityLogs: DocumentActivityLog[];

  // Active editor document
  activeProject: DesignProject | null;
  pages: DesignPage[];
  activePageIndex: number;
  copiedPage: DesignPage | null;
  canvasVersion: number;

  // Real-time collaboration state
  collabStatus: CollabStatus;
  presence: CollabPresenceUser[];
  remoteCursors: Record<string, RemoteCursorState>;
  remoteSelections: Record<string, RemoteSelectionState>;
  lastRemotePatch: {
    originClientId: string;
    pageIndex: number;
    objects?: Record<string, any>[];
    background?: string;
    pages?: DesignPage[];
    seq: number;
  } | null;

  // Canvas view & tools
  zoom: number;
  toolMode: 'select' | 'pan';
  showGrid: boolean;
  snapToGrid: boolean;
  snapGuides: boolean;
  gridSize: number;

  // Live canvas state
  layers: LayerItem[];
  selectedProps: SelectedObjectProps | null;

  // History
  historyPast: string[];
  historyFuture: string[];

  // Persistence
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  saveError: string | null;
  isDirty: boolean;

  // Actions
  notify: (message: string, type?: ToastMsg['type']) => void;
  dismissToast: (id: string) => void;
  toggleDarkMode: () => void;
  setDarkMode: (dark: boolean) => void;
  setDashboardTab: (tab: DashboardTab) => void;
  setLeftTab: (tab: LeftPanelTab) => void;
  setRightPanelOpen: (open: boolean) => void;
  setLayerPanelOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setVersionDrawerOpen: (open: boolean) => void;
  setCommentsDrawerOpen: (open: boolean) => void;
  openShareModal: (projectId?: string) => void;
  closeShareModal: () => void;
  setNewDesignModalOpen: (open: boolean) => void;
  setSaveTemplateModalOpen: (open: boolean) => void;
  addCustomFont: (font: CustomFontEntry) => void;
  setActiveProjectRole: (role: DocumentRole) => void;

  loadWorkspace: () => Promise<void>;
  openProject: (id: string, linkToken?: string) => Promise<void>;
  acceptInvitationByToken: (token: string) => Promise<void>;
  acceptInvitationById: (invId: string) => Promise<void>;
  declineInvitationById: (invId: string) => Promise<void>;
  createNewProject: (opts: {
    name: string;
    width: number;
    height: number;
    unit?: DesignUnit;
    category?: string;
    background?: string;
    folderId?: string | null;
    pages?: DesignPage[];
  }) => Promise<void>;
  createFromTemplate: (tpl: DesignTemplate) => Promise<void>;
  closeEditor: () => void;

  renameActiveProject: (name: string) => void;
  setDocumentSize: (width: number, height: number, unit?: DesignUnit) => void;
  updateProjectMeta: (id: string, patch: Partial<DesignProject>) => Promise<void>;
  archiveProject: (id: string, archived: boolean) => Promise<void>;
  duplicateProject: (id: string) => Promise<void>;
  deleteProject: (id: string, permanent?: boolean) => Promise<void>;
  restoreProject: (id: string) => Promise<void>;

  createFolder: (name: string, color?: string) => Promise<void>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;

  saveAsTemplate: (name: string, category: string, description: string) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;

  uploadAsset: (file: File) => Promise<DesignAsset | null>;
  deleteAsset: (id: string) => Promise<void>;

  // Multi-page ops
  setActivePageIndex: (idx: number) => void;
  syncActivePageSnapshot: (objects: Record<string, any>[], background: string, thumbnail?: string) => void;
  addPage: () => void;
  duplicatePage: (idx: number) => void;
  deletePage: (idx: number) => void;
  movePage: (fromIdx: number, toIdx: number) => void;
  copyPage: (idx: number) => void;
  pastePage: () => void;
  setActivePageBackground: (background: string) => void;

  // Canvas & view state
  setZoom: (zoom: number) => void;
  setToolMode: (mode: 'select' | 'pan') => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;
  toggleSnapGuides: () => void;
  setLayers: (layers: LayerItem[]) => void;
  setSelectedProps: (props: SelectedObjectProps | null) => void;
  bumpCanvasVersion: () => void;

  // Undo/Redo
  pushHistory: (snapshotJson: string) => void;
  popUndo: (currentJson: string) => string | null;
  popRedo: (currentJson: string) => string | null;

  // Save, versions, comments, activity
  markDirty: () => void;
  saveProjectNow: (opts?: { createVersion?: boolean; versionLabel?: string }) => Promise<void>;
  loadVersions: () => Promise<void>;
  loadComments: () => Promise<void>;
  loadActivityLogs: () => Promise<void>;
  restoreVersion: (versionId: string) => Promise<void>;
}

const DEFAULT_PERMS: StudioPermissions = {
  view: true,
  create: true,
  edit: true,
  delete: true,
  manageTemplates: true,
  aiAssist: true,
};

const RECOVERY_KEY_PREFIX = 'edms_design_recovery_';
let remotePatchSeq = 0;

export const useStudioStore = create<StudioState>((set, get) => ({
  mode: 'dashboard',
  dashboardTab: 'my_designs',
  leftTab: 'templates',
  rightPanelOpen: true,
  layerPanelOpen: false,
  darkMode: typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  loading: true,
  toasts: [],
  exportModalOpen: false,
  versionDrawerOpen: false,
  commentsDrawerOpen: false,
  shareModalOpen: false,
  shareProjectId: null,
  newDesignModalOpen: false,
  saveTemplateModalOpen: false,
  customFonts: [],

  user: null,
  workspace: null,
  permissions: DEFAULT_PERMS,
  storageMode: 'json',
  projects: [],
  myProjects: [],
  sharedWithMe: [],
  sharedByMe: [],
  archivedProjects: [],
  trashProjects: [],
  pendingInvitations: [],
  registeredUsers: [],
  folders: [],
  templates: [],
  assets: [],
  versions: [],
  comments: [],
  activityLogs: [],

  activeProject: null,
  pages: [],
  activePageIndex: 0,
  copiedPage: null,
  canvasVersion: 0,

  collabStatus: 'disconnected',
  presence: [],
  remoteCursors: {},
  remoteSelections: {},
  lastRemotePatch: null,

  zoom: 0.65,
  toolMode: 'select',
  showGrid: false,
  snapToGrid: true,
  snapGuides: true,
  gridSize: 20,

  layers: [],
  selectedProps: null,

  historyPast: [],
  historyFuture: [],

  saveStatus: 'idle',
  lastSavedAt: null,
  saveError: null,
  isDirty: false,

  notify: (message, type = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3400);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setDarkMode: (dark) => {
    const next = Boolean(dark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    }
    try {
      localStorage.setItem('appTheme', next ? 'dark' : 'light');
      localStorage.setItem('theme', next ? 'dark' : 'light');
      localStorage.setItem('edms_theme', next ? 'dark' : 'light');
    } catch {}
    set({ darkMode: next });
  },

  toggleDarkMode: () => {
    get().setDarkMode(!get().darkMode);
  },

  setDashboardTab: (tab) => set({ dashboardTab: tab }),
  setLeftTab: (tab) => set({ leftTab: tab }),
  setRightPanelOpen: (open) => set({ rightPanelOpen: open }),
  setLayerPanelOpen: (open) => set({ layerPanelOpen: open }),
  setExportModalOpen: (open) => set({ exportModalOpen: open }),
  setVersionDrawerOpen: (open) => {
    set({ versionDrawerOpen: open, ...(open ? { commentsDrawerOpen: false } : {}) });
    if (open) {
      void get().loadVersions();
      void get().loadActivityLogs();
    }
  },
  setCommentsDrawerOpen: (open) => {
    set({ commentsDrawerOpen: open, ...(open ? { versionDrawerOpen: false } : {}) });
    if (open) void get().loadComments();
  },
  openShareModal: (projectId) => {
    set((s) => ({
      shareModalOpen: true,
      shareProjectId: projectId || s.activeProject?.id || null,
    }));
  },
  closeShareModal: () => set({ shareModalOpen: false, shareProjectId: null }),
  setNewDesignModalOpen: (open) => set({ newDesignModalOpen: open }),
  setSaveTemplateModalOpen: (open) => set({ saveTemplateModalOpen: open }),
  addCustomFont: (font) =>
    set((s) => ({
      customFonts: s.customFonts.some((f) => f.family === font.family)
        ? s.customFonts
        : [...s.customFonts, font],
    })),
  setActiveProjectRole: (role) =>
    set((s) => ({
      activeProject: s.activeProject
        ? { ...s.activeProject, myRole: role, isOwner: role === 'owner' }
        : null,
    })),

  loadWorkspace: async () => {
    set({ loading: true });
    try {
      const data = await designApi.workspace();
      set({
        user: data.user,
        workspace: data.workspace || null,
        permissions: data.permissions || DEFAULT_PERMS,
        storageMode: data.storageMode || 'json',
        projects: data.projects || [],
        myProjects: data.myProjects || [],
        sharedWithMe: data.sharedWithMe || [],
        sharedByMe: data.sharedByMe || [],
        archivedProjects: data.archivedProjects || [],
        trashProjects: data.trashProjects || [],
        pendingInvitations: data.pendingInvitations || [],
        registeredUsers: data.registeredUsers || [],
        folders: data.folders || [],
        templates: data.templates || [],
        assets: (data.assets || []).map((a) => ({ ...a, name: fixMojibake(a.name) })),
        loading: false,
      });
    } catch (err) {
      set({ loading: false });
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้', 'error');
    }
  },

  acceptInvitationByToken: async (token) => {
    try {
      const { project } = await designApi.acceptInvitationByToken(token);
      get().notify(`เข้าร่วมเอกสาร "${project.name}" เรียบร้อยแล้ว`, 'success');
      await get().loadWorkspace();
      await get().openProject(project.id);
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถตอบรับคำเชิญได้', 'error');
    }
  },

  acceptInvitationById: async (invId) => {
    try {
      const { project } = await designApi.acceptInvitationById(invId);
      get().notify(`เข้าร่วมเอกสาร "${project.name}" เรียบร้อยแล้ว`, 'success');
      await get().loadWorkspace();
      set({ dashboardTab: 'shared_with_me' });
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถตอบรับคำเชิญได้', 'error');
    }
  },

  declineInvitationById: async (invId) => {
    try {
      await designApi.declineInvitationById(invId);
      set((s) => ({
        pendingInvitations: s.pendingInvitations.filter((i) => i.id !== invId),
      }));
      get().notify('ปฏิเสธคำเชิญแล้ว', 'info');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถปฏิเสธคำเชิญได้', 'error');
    }
  },

  openProject: async (id, linkToken) => {
    try {
      if (linkToken) setActiveLinkToken(linkToken);
      const { project, myRole, presence } = await designApi.getProject(id, linkToken);
      const resolvedRole: DocumentRole = myRole || project.myRole || 'owner';
      const normalizedProject: DesignProject = {
        ...project,
        myRole: resolvedRole,
        isOwner: resolvedRole === 'owner',
      };
      let pages = Array.isArray(normalizedProject.pages) && normalizedProject.pages.length > 0
        ? normalizedProject.pages
        : [{ id: 'p1', name: 'หน้า 1', background: normalizedProject.background || '#ffffff', objects: [] }];

      // Check local recovery backup only for editors/owners
      if (resolvedRole === 'owner' || resolvedRole === 'editor') {
        try {
          const rawRec = localStorage.getItem(`${RECOVERY_KEY_PREFIX}${id}`);
          if (rawRec) {
            const rec = JSON.parse(rawRec);
            if (rec?.savedAt && Date.parse(rec.savedAt) > Date.parse(normalizedProject.updatedAt) + 5000 && Array.isArray(rec.pages)) {
              pages = rec.pages;
              get().notify('กู้คืนข้อมูลล่าสุดที่ยังไม่บันทึกจากเครื่องของคุณแล้ว', 'info');
            }
          }
        } catch {}
      }

      set((s) => ({
        mode: 'editor',
        activeProject: normalizedProject,
        pages,
        activePageIndex: 0,
        canvasVersion: s.canvasVersion + 1,
        historyPast: [],
        historyFuture: [],
        selectedProps: null,
        layers: [],
        saveStatus: 'saved',
        lastSavedAt: normalizedProject.updatedAt,
        saveError: null,
        isDirty: false,
        leftTab: 'elements',
        presence: presence || [],
        remoteCursors: {},
        remoteSelections: {},
        comments: [],
        activityLogs: [],
      }));

      void get().loadComments();

      // Connect real-time WebSocket collaboration hub
      const activeToken = linkToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('edms_design_link_token') || '' : '');
      collabClient.connect(
        id,
        {
          onStatusChange: (status) => set({ collabStatus: status }),
          onWelcome: (data) => {
            set((s) => ({
              presence: data.presence || [],
              activeProject: s.activeProject
                ? { ...s.activeProject, myRole: data.role, isOwner: data.role === 'owner' }
                : null,
            }));
          },
          onPresenceList: (pList) => set({ presence: pList }),
          onUserJoined: (joined, pList) => {
            set({ presence: pList });
            if (joined?.userId && joined.userId !== get().user?.id) {
              get().notify(`${joined.name} เข้าร่วมเอกสารนี้`, 'info');
            }
          },
          onUserLeft: (userId, name, clientId, pList) => {
            set((s) => {
              const cursors = { ...s.remoteCursors };
              const sels = { ...s.remoteSelections };
              delete cursors[clientId];
              delete sels[clientId];
              return { presence: pList, remoteCursors: cursors, remoteSelections: sels };
            });
            if (userId && userId !== get().user?.id) {
              get().notify(`${name} ออกจากเอกสารแล้ว`, 'info');
            }
          },
          onCursorMove: (cData) => {
            set((s) => ({
              remoteCursors: {
                ...s.remoteCursors,
                [cData.clientId]: { ...cData, updatedAt: Date.now() },
              },
            }));
          },
          onSelectionChange: (selData) => {
            set((s) => {
              const next = { ...s.remoteSelections };
              if (!selData.objectId) delete next[selData.clientId];
              else next[selData.clientId] = { ...selData, objectId: selData.objectId };
              return { remoteSelections: next };
            });
          },
          onRemotePatch: (patch) => {
            remotePatchSeq++;
            set((s) => {
              const nextPages = patch.pages
                ? patch.pages
                : patch.objects
                  ? s.pages.map((pg, idx) =>
                      idx === patch.pageIndex
                        ? { ...pg, objects: patch.objects!, ...(patch.background !== undefined ? { background: patch.background } : {}) }
                        : pg
                    )
                  : s.pages;
              return {
                pages: nextPages,
                activeProject: s.activeProject
                  ? {
                      ...s.activeProject,
                      version: patch.version,
                      updatedAt: patch.updatedAt,
                      ...(patch.name !== undefined ? { name: patch.name } : {}),
                      ...(patch.width !== undefined ? { width: patch.width } : {}),
                      ...(patch.height !== undefined ? { height: patch.height } : {}),
                    }
                  : null,
                lastSavedAt: patch.updatedAt,
                saveStatus: s.isDirty ? s.saveStatus : 'saved',
                lastRemotePatch: {
                  originClientId: patch.originClientId,
                  pageIndex: patch.pageIndex,
                  objects: patch.objects,
                  background: patch.background,
                  pages: patch.pages,
                  seq: remotePatchSeq,
                },
              };
            });
          },
          onDocAck: (ack) => {
            set((s) => ({
              saveStatus: 'saved',
              lastSavedAt: ack.updatedAt,
              isDirty: false,
              activeProject: s.activeProject ? { ...s.activeProject, version: ack.version, updatedAt: ack.updatedAt } : null,
            }));
          },
          onDocSaved: (saved) => {
            set((s) => ({
              lastSavedAt: saved.updatedAt,
              activeProject: s.activeProject
                ? {
                    ...s.activeProject,
                    version: saved.version,
                    updatedAt: saved.updatedAt,
                    ...(saved.name ? { name: saved.name } : {}),
                  }
                : null,
            }));
          },
          onCommentUpdated: () => {
            void get().loadComments();
          },
          onPermissionChanged: (nextRole) => {
            set((s) => ({
              activeProject: s.activeProject
                ? { ...s.activeProject, myRole: nextRole, isOwner: nextRole === 'owner' }
                : null,
            }));
            get().notify(`สิทธิ์ของคุณในเอกสารนี้ถูกเปลี่ยนเป็น ${nextRole.toUpperCase()}`, 'info');
          },
          onAccessRevoked: (reason) => {
            get().notify(reason || 'สิทธิ์การเข้าถึงเอกสารถูกยกเลิกแล้ว', 'error');
            get().closeEditor();
          },
        },
        activeToken
      );
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถเปิดโปรเจกต์ได้', 'error');
    }
  },

  createNewProject: async (opts) => {
    try {
      const { project } = await designApi.createProject({
        name: opts.name.trim() || 'งานออกแบบใหม่',
        width: opts.width,
        height: opts.height,
        unit: opts.unit || 'px',
        category: opts.category || 'Social Media',
        background: opts.background || '#ffffff',
        folderId: opts.folderId || null,
        pages: opts.pages || [
          { id: `pg_${Date.now().toString(36)}`, name: 'หน้า 1', background: opts.background || '#ffffff', objects: [] },
        ],
      });
      set((s) => ({
        projects: [project, ...s.projects],
        myProjects: [project, ...s.myProjects],
        newDesignModalOpen: false,
      }));
      await get().openProject(project.id);
      get().notify('สร้างงานออกแบบส่วนตัวแล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถสร้างงานออกแบบได้', 'error');
    }
  },

  createFromTemplate: async (tpl) => {
    await get().createNewProject({
      name: tpl.name,
      width: tpl.width,
      height: tpl.height,
      unit: tpl.unit || 'px',
      category: tpl.category,
      background: tpl.background || '#ffffff',
      pages: structuredClone(tpl.pages || []),
    });
  },

  closeEditor: () => {
    collabClient.disconnect();
    setActiveLinkToken('');
    set({
      mode: 'dashboard',
      activeProject: null,
      selectedProps: null,
      layers: [],
      versionDrawerOpen: false,
      commentsDrawerOpen: false,
      shareModalOpen: false,
      shareProjectId: null,
      exportModalOpen: false,
      collabStatus: 'disconnected',
      presence: [],
      remoteCursors: {},
      remoteSelections: {},
      lastRemotePatch: null,
    });
    void get().loadWorkspace();
  },

  renameActiveProject: (name) => {
    const clean = name.trim();
    const role = get().activeProject?.myRole || 'owner';
    if (!clean || (role !== 'owner' && role !== 'editor')) return;
    set((s) => ({
      activeProject: s.activeProject ? { ...s.activeProject, name: clean } : null,
      isDirty: true,
      saveStatus: 'unsaved',
    }));
  },

  setDocumentSize: (width, height, unit) => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set((s) => {
      if (!s.activeProject) return {};
      const nextW = Math.max(50, Math.min(8000, Math.round(width)));
      const nextH = Math.max(50, Math.min(8000, Math.round(height)));
      collabClient.sendPatch({ pageIndex: s.activePageIndex, width: nextW, height: nextH });
      return {
        activeProject: {
          ...s.activeProject,
          width: nextW,
          height: nextH,
          unit: unit || s.activeProject.unit,
        },
        canvasVersion: s.canvasVersion + 1,
        isDirty: true,
        saveStatus: 'unsaved',
      };
    });
  },

  updateProjectMeta: async (id, patch) => {
    try {
      const { project } = await designApi.updateProject(id, patch);
      set((s) => ({
        projects: s.projects.map((p) => (p.id === id ? { ...p, ...project } : p)),
        myProjects: s.myProjects.map((p) => (p.id === id ? { ...p, ...project } : p)),
        sharedByMe: s.sharedByMe.map((p) => (p.id === id ? { ...p, ...project } : p)),
        sharedWithMe: s.sharedWithMe.map((p) => (p.id === id ? { ...p, ...project } : p)),
        activeProject: s.activeProject?.id === id ? { ...s.activeProject, ...project } : s.activeProject,
      }));
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'อัปเดตโปรเจกต์ไม่สำเร็จ', 'error');
    }
  },

  archiveProject: async (id, archived) => {
    try {
      await designApi.archiveProject(id, archived);
      get().notify(archived ? 'จัดเก็บเข้าคลังแล้ว' : 'นำออกจากคลังแล้ว', 'success');
      await get().loadWorkspace();
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ไม่สามารถดำเนินการได้', 'error');
    }
  },

  duplicateProject: async (id) => {
    try {
      const { project } = await designApi.duplicateProject(id);
      get().notify('ทำสำเนางานออกแบบเป็นไฟล์ส่วนตัวของคุณแล้ว', 'success');
      await get().loadWorkspace();
      if (project?.id) set({ dashboardTab: 'my_designs' });
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ทำสำเนาไม่สำเร็จ', 'error');
    }
  },

  deleteProject: async (id, permanent = false) => {
    try {
      await designApi.deleteProject(id, permanent);
      get().notify(permanent ? 'ลบงานออกแบบถาวรแล้ว' : 'ย้ายไปยังถังขยะแล้ว', 'success');
      await get().loadWorkspace();
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ลบไม่สำเร็จ', 'error');
    }
  },

  restoreProject: async (id) => {
    try {
      await designApi.restoreProject(id);
      get().notify('กู้คืนงานออกแบบแล้ว', 'success');
      await get().loadWorkspace();
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'กู้คืนไม่สำเร็จ', 'error');
    }
  },

  createFolder: async (name, color = '#18181b') => {
    try {
      const { folder } = await designApi.createFolder(name, color);
      set((s) => ({ folders: [...s.folders, folder] }));
      get().notify('สร้างโฟลเดอร์แล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'สร้างโฟลเดอร์ไม่สำเร็จ', 'error');
    }
  },

  renameFolder: async (id, name) => {
    try {
      const { folder } = await designApi.updateFolder(id, { name });
      set((s) => ({ folders: s.folders.map((f) => (f.id === id ? folder : f)) }));
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'แก้ไขโฟลเดอร์ไม่สำเร็จ', 'error');
    }
  },

  deleteFolder: async (id) => {
    try {
      await designApi.deleteFolder(id);
      set((s) => ({
        folders: s.folders.filter((f) => f.id !== id),
        myProjects: s.myProjects.map((p) => (p.folderId === id ? { ...p, folderId: null } : p)),
        projects: s.projects.map((p) => (p.folderId === id ? { ...p, folderId: null } : p)),
      }));
      get().notify('ลบโฟลเดอร์แล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ลบโฟลเดอร์ไม่สำเร็จ', 'error');
    }
  },

  saveAsTemplate: async (name, category, description) => {
    const s = get();
    if (!s.activeProject) return;
    try {
      const { template } = await designApi.createTemplate({
        name,
        category,
        description,
        width: s.activeProject.width,
        height: s.activeProject.height,
        unit: s.activeProject.unit,
        background: s.pages[0]?.background || s.activeProject.background || '#ffffff',
        pages: structuredClone(s.pages),
        thumbnail: s.pages[0]?.thumbnail || s.activeProject.thumbnail || '',
      });
      set((st) => ({
        templates: [template, ...st.templates],
        saveTemplateModalOpen: false,
      }));
      get().notify('บันทึกเป็นเทมเพลตเรียบร้อยแล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'บันทึกเทมเพลตไม่สำเร็จ', 'error');
    }
  },

  deleteTemplate: async (id) => {
    try {
      await designApi.deleteTemplate(id);
      set((s) => ({ templates: s.templates.filter((t) => t.id !== id) }));
      get().notify('ลบเทมเพลตแล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ลบเทมเพลตไม่สำเร็จ', 'error');
    }
  },

  uploadAsset: async (file) => {
    try {
      const { asset } = await designApi.uploadAsset(file);
      const cleanName = fixMojibake(asset.name) || file.name.replace(/\.[^/.]+$/, '');
      const cleanAsset = { ...asset, name: cleanName };
      set((s) => ({ assets: [cleanAsset, ...s.assets] }));
      get().notify(`อัปโหลด "${cleanAsset.name}" แล้ว`, 'success');
      return cleanAsset;
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ', 'error');
      return null;
    }
  },

  deleteAsset: async (id) => {
    try {
      await designApi.deleteAsset(id);
      set((s) => ({ assets: s.assets.filter((a) => a.id !== id) }));
      get().notify('ลบสื่อเรียบร้อยแล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'ลบสื่อไม่สำเร็จ', 'error');
    }
  },

  // ── Multi-page management ──
  setActivePageIndex: (idx) => {
    set((s) => {
      const clamped = Math.max(0, Math.min(s.pages.length - 1, idx));
      if (clamped === s.activePageIndex) return {};
      collabClient.sendPageChange(clamped);
      return {
        activePageIndex: clamped,
        canvasVersion: s.canvasVersion + 1,
        selectedProps: null,
        layers: [],
        historyPast: [],
        historyFuture: [],
      };
    });
  },

  syncActivePageSnapshot: (objects, background, thumbnail) => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set((s) => {
      const pages = s.pages.map((p, i) =>
        i === s.activePageIndex
          ? { ...p, objects, background, ...(thumbnail !== undefined ? { thumbnail } : {}) }
          : p
      );
      if (s.activeProject) {
        try {
          localStorage.setItem(
            `${RECOVERY_KEY_PREFIX}${s.activeProject.id}`,
            JSON.stringify({ savedAt: new Date().toISOString(), pages })
          );
        } catch {}
      }
      return { pages };
    });
  },

  addPage: () => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set((s) => {
      const newPage: DesignPage = {
        id: `pg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: `หน้า ${s.pages.length + 1}`,
        background: '#ffffff',
        objects: [],
      };
      const pages = [...s.pages, newPage];
      collabClient.sendPatch({ pageIndex: pages.length - 1, pages });
      return {
        pages,
        activePageIndex: pages.length - 1,
        canvasVersion: s.canvasVersion + 1,
        isDirty: true,
        saveStatus: 'unsaved',
      };
    });
  },

  duplicatePage: (idx) => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set((s) => {
      const src = s.pages[idx];
      if (!src) return {};
      const clone: DesignPage = {
        ...structuredClone(src),
        id: `pg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: `${src.name} (สำเนา)`,
      };
      const pages = [...s.pages.slice(0, idx + 1), clone, ...s.pages.slice(idx + 1)];
      collabClient.sendPatch({ pageIndex: idx + 1, pages });
      return {
        pages,
        activePageIndex: idx + 1,
        canvasVersion: s.canvasVersion + 1,
        isDirty: true,
        saveStatus: 'unsaved',
      };
    });
  },

  deletePage: (idx) => {
    const s = get();
    const role = s.activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    if (s.pages.length <= 1) {
      s.notify('ต้องมีอย่างน้อย 1 หน้าในเอกสาร', 'info');
      return;
    }
    const pages = s.pages.filter((_, i) => i !== idx);
    const nextIdx = Math.max(0, Math.min(pages.length - 1, s.activePageIndex >= idx ? s.activePageIndex - 1 : s.activePageIndex));
    collabClient.sendPatch({ pageIndex: nextIdx, pages });
    set({
      pages,
      activePageIndex: nextIdx,
      canvasVersion: s.canvasVersion + 1,
      isDirty: true,
      saveStatus: 'unsaved',
    });
  },

  movePage: (fromIdx, toIdx) => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set((s) => {
      if (fromIdx === toIdx || toIdx < 0 || toIdx >= s.pages.length) return {};
      const pages = [...s.pages];
      const [moved] = pages.splice(fromIdx, 1);
      pages.splice(toIdx, 0, moved);
      collabClient.sendPatch({ pageIndex: toIdx, pages });
      return {
        pages,
        activePageIndex: toIdx,
        canvasVersion: s.canvasVersion + 1,
        isDirty: true,
        saveStatus: 'unsaved',
      };
    });
  },

  copyPage: (idx) => {
    const src = get().pages[idx];
    if (!src) return;
    set({ copiedPage: structuredClone(src) });
    get().notify(`คัดลอก "${src.name}" แล้ว`, 'info');
  },

  pastePage: () => {
    const s = get();
    const role = s.activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    if (!s.copiedPage) {
      s.notify('ยังไม่มีหน้าที่คัดลอกไว้', 'info');
      return;
    }
    const clone: DesignPage = {
      ...structuredClone(s.copiedPage),
      id: `pg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${s.copiedPage.name} (วาง)`,
    };
    const pages = [...s.pages.slice(0, s.activePageIndex + 1), clone, ...s.pages.slice(s.activePageIndex + 1)];
    collabClient.sendPatch({ pageIndex: s.activePageIndex + 1, pages });
    set({
      pages,
      activePageIndex: s.activePageIndex + 1,
      canvasVersion: s.canvasVersion + 1,
      isDirty: true,
      saveStatus: 'unsaved',
    });
    s.notify('วางหน้าใหม่เรียบร้อยแล้ว', 'success');
  },

  setActivePageBackground: (background) => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set((s) => ({
      pages: s.pages.map((p, i) => (i === s.activePageIndex ? { ...p, background } : p)),
      isDirty: true,
      saveStatus: 'unsaved',
    }));
  },

  setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(4, Number(zoom.toFixed(2)))) }),
  setToolMode: (toolMode) => set({ toolMode }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleSnapToGrid: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  toggleSnapGuides: () => set((s) => ({ snapGuides: !s.snapGuides })),
  setLayers: (layers) => set({ layers }),
  setSelectedProps: (selectedProps) => set({ selectedProps }),
  bumpCanvasVersion: () => set((s) => ({ canvasVersion: s.canvasVersion + 1 })),

  pushHistory: (snapshotJson) =>
    set((s) => {
      if (s.historyPast[s.historyPast.length - 1] === snapshotJson) return {};
      return {
        historyPast: [...s.historyPast.slice(-49), snapshotJson],
        historyFuture: [],
      };
    }),

  popUndo: (currentJson) => {
    const s = get();
    if (s.historyPast.length === 0) return null;
    const prev = s.historyPast[s.historyPast.length - 1];
    set({
      historyPast: s.historyPast.slice(0, -1),
      historyFuture: [currentJson, ...s.historyFuture.slice(0, 49)],
      isDirty: true,
      saveStatus: 'unsaved',
    });
    return prev;
  },

  popRedo: (currentJson) => {
    const s = get();
    if (s.historyFuture.length === 0) return null;
    const next = s.historyFuture[0];
    set({
      historyFuture: s.historyFuture.slice(1),
      historyPast: [...s.historyPast.slice(-49), currentJson],
      isDirty: true,
      saveStatus: 'unsaved',
    });
    return next;
  },

  markDirty: () => {
    const role = get().activeProject?.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set({ isDirty: true, saveStatus: 'unsaved', saveError: null });
  },

  saveProjectNow: async (opts = {}) => {
    const s = get();
    if (!s.activeProject) return;
    const role = s.activeProject.myRole || 'owner';
    if (role !== 'owner' && role !== 'editor') return;
    set({ saveStatus: 'saving', saveError: null });
    try {
      const thumb = s.pages[0]?.thumbnail || s.activeProject.thumbnail || '';
      const { project } = await designApi.updateProject(s.activeProject.id, {
        name: s.activeProject.name,
        width: s.activeProject.width,
        height: s.activeProject.height,
        unit: s.activeProject.unit,
        background: s.pages[0]?.background || s.activeProject.background || '#ffffff',
        pages: s.pages,
        thumbnail: thumb,
        createVersion: opts.createVersion,
        versionLabel: opts.versionLabel,
        clientId: collabClient.getClientId(),
      });
      try {
        localStorage.removeItem(`${RECOVERY_KEY_PREFIX}${s.activeProject.id}`);
      } catch {}
      set((st) => ({
        saveStatus: 'saved',
        lastSavedAt: project.updatedAt,
        isDirty: false,
        activeProject: { ...project, myRole: project.myRole || role, pages: st.pages },
        projects: st.projects.map((p) => (p.id === project.id ? { ...p, ...project } : p)),
      }));
      get().notify('บันทึกงานเรียบร้อยแล้ว', 'success');
      if (opts.createVersion) {
        get().notify('บันทึกเวอร์ชันเรียบร้อยแล้ว', 'success');
        void get().loadVersions();
        void get().loadActivityLogs();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ';
      set({ saveStatus: 'error', saveError: msg });
      get().notify(msg, 'error');
    }
  },

  loadVersions: async () => {
    const id = get().activeProject?.id;
    if (!id) return;
    try {
      const { versions } = await designApi.listVersions(id);
      set({ versions });
    } catch {}
  },

  loadComments: async () => {
    const id = get().activeProject?.id;
    if (!id) return;
    try {
      const { comments } = await designApi.listComments(id);
      set({ comments });
    } catch {}
  },

  loadActivityLogs: async () => {
    const id = get().activeProject?.id;
    if (!id) return;
    try {
      const { activityLogs } = await designApi.listActivity(id, 150);
      set({ activityLogs });
    } catch {}
  },

  restoreVersion: async (versionId) => {
    const id = get().activeProject?.id;
    if (!id) return;
    try {
      const { project, versions } = await designApi.restoreVersion(id, versionId);
      set((s) => ({
        activeProject: { ...project, myRole: project.myRole || s.activeProject?.myRole },
        pages: project.pages || s.pages,
        activePageIndex: 0,
        versions,
        canvasVersion: s.canvasVersion + 1,
        saveStatus: 'saved',
        lastSavedAt: project.updatedAt,
        isDirty: false,
      }));
      void get().loadActivityLogs();
      get().notify('กู้คืนเวอร์ชันที่เลือกเรียบร้อยแล้ว', 'success');
    } catch (err) {
      get().notify(err instanceof Error ? err.message : 'กู้คืนเวอร์ชันไม่สำเร็จ', 'error');
    }
  },
}));
