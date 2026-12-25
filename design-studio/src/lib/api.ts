import type {
  AccessMode,
  AiLayoutElement,
  AiPalette,
  AiStatusInfo,
  BrandKit,
  CollabPresenceUser,
  DesignAsset,
  DesignFolder,
  DesignFont,
  DesignFontSource,
  DesignPage,
  DesignProject,
  DesignTemplate,
  DesignVersion,
  DesignWorkspace,
  DocumentActivityLog,
  DocumentComment,
  DocumentInvitation,
  DocumentRole,
  DocumentSharingDetails,
  GoogleFontsQueryResult,
  RegisteredUser,
  ReviewStatus,
  ShareableRole,
  StudioPermissions,
  StudioUser,
  TemplateScope,
  VersionComparisonResult,
} from '../types';

export interface WorkspacePayload {
  user: StudioUser | null;
  workspace: DesignWorkspace | null;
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
  brandKits?: BrandKit[];
  fonts?: DesignFont[];
  permissions: StudioPermissions;
  storageMode: string;
}

export class VersionConflictError extends Error {
  statusCode = 409;
  code = 'VERSION_CONFLICT';
  serverVersion?: number;
  serverProject?: DesignProject;

  constructor(message: string, serverVersion?: number, serverProject?: DesignProject) {
    super(message);
    this.name = 'VersionConflictError';
    this.serverVersion = serverVersion;
    this.serverProject = serverProject;
  }
}

function getActiveLinkToken(): string {
  try {
    return sessionStorage.getItem('edms_design_link_token') || '';
  } catch {
    return '';
  }
}

export function setActiveLinkToken(token: string) {
  try {
    if (token) sessionStorage.setItem('edms_design_link_token', token);
    else sessionStorage.removeItem('edms_design_link_token');
  } catch {}
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const linkToken = getActiveLinkToken();
  const baseHeaders: Record<string, string> = {};
  if (!(init?.body instanceof FormData)) {
    baseHeaders['Content-Type'] = 'application/json';
  }
  if (linkToken) {
    baseHeaders['x-design-link-token'] = linkToken;
  }
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...baseHeaders,
      ...((init?.headers as Record<string, string>) || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data?.code === 'VERSION_CONFLICT') {
    throw new VersionConflictError(
      data?.error || 'พบเวอร์ชันใหม่กว่าบนเซิร์ฟเวอร์',
      data?.serverVersion,
      data?.serverProject
    );
  }
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const designApi = {
  workspace: () => reqJson<WorkspacePayload>('/api/design/workspace'),
  listUsers: () => reqJson<{ ok: true; users: RegisteredUser[] }>('/api/design/users'),

  getProject: (id: string, linkToken?: string) =>
    reqJson<{ ok: true; project: DesignProject; myRole: DocumentRole; presence: CollabPresenceUser[] }>(
      `/api/design/projects/${encodeURIComponent(id)}${linkToken ? `?linkToken=${encodeURIComponent(linkToken)}` : ''}`
    ),

  createProject: (payload: Partial<DesignProject>) =>
    reqJson<{ ok: true; project: DesignProject }>('/api/design/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (
    id: string,
    payload: Partial<DesignProject> & {
      createVersion?: boolean;
      versionLabel?: string;
      clientId?: string;
      expectedVersion?: number;
    }
  ) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateProjectReview: (id: string, reviewStatus: ReviewStatus, reviewNote = '') =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}/review`, {
      method: 'PUT',
      body: JSON.stringify({ reviewStatus, reviewNote }),
    }),

  duplicateProject: (id: string) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    }),

  archiveProject: (id: string, archived: boolean) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
      body: JSON.stringify({ archived }),
    }),

  restoreProject: (id: string) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
    }),

  transferOwnership: (id: string, targetUserId: string) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}/transfer-ownership`, {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    }),

  deleteProject: (id: string, permanent = false) =>
    reqJson<{ ok: true; permanent: boolean }>(
      `/api/design/projects/${encodeURIComponent(id)}${permanent ? '?permanent=1' : ''}`,
      { method: 'DELETE' }
    ),

  // Sharing & Collaboration
  getSharing: (id: string) =>
    reqJson<{ ok: true } & DocumentSharingDetails>(`/api/design/projects/${encodeURIComponent(id)}/sharing`),

  updateLinkSharing: (id: string, accessMode: AccessMode, regenerateToken = false) =>
    reqJson<{ ok: true; accessMode: AccessMode; hasLinkToken: boolean; shareUrl: string | null }>(
      `/api/design/projects/${encodeURIComponent(id)}/sharing/link`,
      {
        method: 'PUT',
        body: JSON.stringify({ accessMode, regenerateToken }),
      }
    ),

  createInvitation: (
    id: string,
    payload: { userId?: string; email?: string; role: ShareableRole; expiresInDays?: number | null; message?: string }
  ) =>
    reqJson<{ ok: true; invitation: DocumentInvitation; inviteUrl: string }>(
      `/api/design/projects/${encodeURIComponent(id)}/invitations`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  resendInvitation: (invId: string, expiresInDays = 7) =>
    reqJson<{ ok: true; invitation: DocumentInvitation; inviteUrl: string }>(
      `/api/design/invitations/${encodeURIComponent(invId)}/resend`,
      {
        method: 'POST',
        body: JSON.stringify({ expiresInDays }),
      }
    ),

  revokeInvitation: (invId: string) =>
    reqJson<{ ok: true; invitation: DocumentInvitation }>(
      `/api/design/invitations/${encodeURIComponent(invId)}/revoke`,
      { method: 'POST' }
    ),

  acceptInvitationByToken: (token: string) =>
    reqJson<{ ok: true; project: DesignProject }>('/api/design/invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  acceptInvitationById: (invId: string) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/invitations/${encodeURIComponent(invId)}/accept`, {
      method: 'POST',
    }),

  declineInvitationById: (invId: string) =>
    reqJson<{ ok: true; id: string; status: string }>(`/api/design/invitations/${encodeURIComponent(invId)}/decline`, {
      method: 'POST',
    }),

  updateCollaboratorRole: (projectId: string, userId: string, role: ShareableRole) =>
    reqJson<{ ok: true } & DocumentSharingDetails>(
      `/api/design/projects/${encodeURIComponent(projectId)}/collaborators/${encodeURIComponent(userId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ role }),
      }
    ),

  removeCollaborator: (projectId: string, userId: string) =>
    reqJson<{ ok: true; disconnected: number }>(
      `/api/design/projects/${encodeURIComponent(projectId)}/collaborators/${encodeURIComponent(userId)}`,
      { method: 'DELETE' }
    ),

  // Comments
  listComments: (projectId: string) =>
    reqJson<{ ok: true; comments: DocumentComment[] }>(`/api/design/projects/${encodeURIComponent(projectId)}/comments`),

  addComment: (
    projectId: string,
    payload: { content: string; pageIndex?: number; objectId?: string | null; parentCommentId?: string | null; mentions?: string[] }
  ) =>
    reqJson<{ ok: true; comment: DocumentComment }>(`/api/design/projects/${encodeURIComponent(projectId)}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateComment: (projectId: string, commentId: string, payload: { content?: string; isResolved?: boolean }) =>
    reqJson<{ ok: true; comment: DocumentComment }>(
      `/api/design/projects/${encodeURIComponent(projectId)}/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteComment: (projectId: string, commentId: string) =>
    reqJson<{ ok: true }>(
      `/api/design/projects/${encodeURIComponent(projectId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' }
    ),

  // Activity Logs
  listActivity: (projectId: string, limit = 150) =>
    reqJson<{ ok: true; activityLogs: DocumentActivityLog[] }>(
      `/api/design/projects/${encodeURIComponent(projectId)}/activity?limit=${limit}`
    ),

  // Versions
  listVersions: (projectId: string) =>
    reqJson<{ ok: true; versions: DesignVersion[] }>(`/api/design/projects/${encodeURIComponent(projectId)}/versions`),

  compareVersions: (projectId: string, fromId: string, toId = 'current') =>
    reqJson<{ ok: true } & VersionComparisonResult>(
      `/api/design/projects/${encodeURIComponent(projectId)}/versions/compare?from=${encodeURIComponent(fromId)}&to=${encodeURIComponent(toId)}`
    ),

  createVersion: (projectId: string, label: string, snapshotPayload: Partial<DesignProject>) =>
    reqJson<{ ok: true; project: DesignProject; versions: DesignVersion[] }>(
      `/api/design/projects/${encodeURIComponent(projectId)}/versions`,
      {
        method: 'POST',
        body: JSON.stringify({ ...snapshotPayload, label }),
      }
    ),

  restoreVersion: (projectId: string, versionId: string) =>
    reqJson<{ ok: true; project: DesignProject; versions: DesignVersion[] }>(
      `/api/design/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: 'POST' }
    ),

  // Folders
  createFolder: (name: string, color = '#18181b') =>
    reqJson<{ ok: true; folder: DesignFolder }>('/api/design/folders', {
      method: 'POST',
      body: JSON.stringify({ name, color }),
    }),

  updateFolder: (id: string, payload: { name?: string; color?: string }) =>
    reqJson<{ ok: true; folder: DesignFolder }>(`/api/design/folders/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteFolder: (id: string) =>
    reqJson<{ ok: true }>(`/api/design/folders/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Templates
  createTemplate: (payload: Partial<DesignTemplate> & { scope?: TemplateScope }) =>
    reqJson<{ ok: true; template: DesignTemplate }>('/api/design/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTemplate: (id: string, payload: Partial<DesignTemplate> & { scope?: TemplateScope }) =>
    reqJson<{ ok: true; template: DesignTemplate }>(`/api/design/templates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTemplate: (id: string) =>
    reqJson<{ ok: true }>(`/api/design/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Brand Kits
  listBrandKits: () => reqJson<{ ok: true; brandKits: BrandKit[] }>('/api/design/brand-kits'),

  createBrandKit: (payload: Partial<BrandKit>) =>
    reqJson<{ ok: true; brandKit: BrandKit }>('/api/design/brand-kits', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBrandKit: (id: string, payload: Partial<BrandKit>) =>
    reqJson<{ ok: true; brandKit: BrandKit }>(`/api/design/brand-kits/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteBrandKit: (id: string) =>
    reqJson<{ ok: true }>(`/api/design/brand-kits/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Assets
  uploadAsset: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('name', file.name);
    return reqJson<{ ok: true; asset: DesignAsset }>('/api/design/assets', {
      method: 'POST',
      body: fd,
    });
  },

  deleteAsset: (id: string) =>
    reqJson<{ ok: true }>(`/api/design/assets/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Fonts (Google Fonts Catalog & External Font Import)
  listFonts: () => reqJson<{ ok: true; fonts: DesignFont[] }>('/api/design/fonts'),

  queryGoogleFonts: (params: {
    q?: string;
    category?: string;
    subset?: string;
    sort?: 'popularity' | 'alpha' | 'thai_first';
    offset?: number;
    limit?: number;
    refresh?: boolean;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.category) sp.set('category', params.category);
    if (params.subset) sp.set('subset', params.subset);
    if (params.sort) sp.set('sort', params.sort);
    if (params.offset !== undefined) sp.set('offset', String(params.offset));
    if (params.limit !== undefined) sp.set('limit', String(params.limit));
    if (params.refresh) sp.set('refresh', '1');
    const qs = sp.toString();
    return reqJson<{ ok: true } & GoogleFontsQueryResult>(`/api/design/fonts/google${qs ? `?${qs}` : ''}`);
  },

  uploadFont: (payload: {
    file: File;
    family: string;
    weight?: string;
    style?: 'normal' | 'italic';
    category?: string;
    scope?: TemplateScope;
  }) => {
    const fd = new FormData();
    fd.append('file', payload.file);
    fd.append('family', payload.family);
    if (payload.weight) fd.append('weight', payload.weight);
    if (payload.style) fd.append('style', payload.style);
    if (payload.category) fd.append('category', payload.category);
    if (payload.scope) fd.append('scope', payload.scope);
    return reqJson<{ ok: true; font: DesignFont }>('/api/design/fonts/upload', {
      method: 'POST',
      body: fd,
    });
  },

  registerFontUrl: (payload: {
    family: string;
    source: Extract<DesignFontSource, 'url' | 'stylesheet' | 'google'>;
    fileUrl?: string;
    stylesheetUrl?: string;
    weight?: string;
    style?: 'normal' | 'italic';
    category?: string;
    variants?: string[];
    subsets?: string[];
    scope?: TemplateScope;
  }) =>
    reqJson<{ ok: true; font: DesignFont }>('/api/design/fonts/url', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteFont: (id: string) =>
    reqJson<{ ok: true }>(`/api/design/fonts/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  removeBg: (dataUrl: string, tolerance = 36) =>
    reqJson<{ ok: true; dataUrl: string; width: number; height: number }>('/api/design/images/remove-bg', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, tolerance }),
    }),

  // AI & Magic Resize
  getAiStatus: () => reqJson<{ ok: true } & AiStatusInfo>('/api/design/ai/status'),

  magicResize: (payload: {
    sourceWidth: number;
    sourceHeight: number;
    targetWidth: number;
    targetHeight: number;
    pages: DesignPage[];
    createNewCopy?: boolean;
    sourceProjectId?: string;
    targetCategory?: string;
  }) =>
    reqJson<{
      ok: true;
      width: number;
      height: number;
      pages: DesignPage[];
      duplicatedProject?: DesignProject;
    }>('/api/design/ai/magic-resize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  aiSuggest: (payload: {
    mode: 'layout' | 'palette' | 'copy' | 'infographic' | 'svg_background' | 'critique';
    prompt: string;
    width?: number;
    height?: number;
    currentText?: string;
    objectsSummary?: any[];
  }) =>
    reqJson<{
      ok: true;
      mode: string;
      result: {
        title?: string;
        background?: string;
        rationale?: string;
        elements?: AiLayoutElement[];
        palettes?: AiPalette[];
        headlines?: string[];
        subheadings?: string[];
        body?: string;
        cta?: string;
        stats?: Array<{ label: string; value: string; note?: string }>;
        svg?: string;
        score?: number;
        summary?: string;
        strengths?: string[];
        improvements?: string[];
      };
    }>('/api/design/ai/suggest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
