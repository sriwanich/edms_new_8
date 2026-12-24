import type {
  AccessMode,
  AiLayoutElement,
  AiPalette,
  CollabPresenceUser,
  DesignAsset,
  DesignFolder,
  DesignProject,
  DesignTemplate,
  DesignVersion,
  DesignWorkspace,
  DocumentActivityLog,
  DocumentComment,
  DocumentInvitation,
  DocumentRole,
  DocumentSharingDetails,
  RegisteredUser,
  ShareableRole,
  StudioPermissions,
  StudioUser,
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
  permissions: StudioPermissions;
  storageMode: string;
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
    payload: Partial<DesignProject> & { createVersion?: boolean; versionLabel?: string; clientId?: string }
  ) =>
    reqJson<{ ok: true; project: DesignProject }>(`/api/design/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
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

  // Activity Logs (Read-only immutable)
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
  createTemplate: (payload: Partial<DesignTemplate>) =>
    reqJson<{ ok: true; template: DesignTemplate }>('/api/design/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTemplate: (id: string) =>
    reqJson<{ ok: true }>(`/api/design/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),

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

  removeBg: (dataUrl: string, tolerance = 36) =>
    reqJson<{ ok: true; dataUrl: string; width: number; height: number }>('/api/design/images/remove-bg', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, tolerance }),
    }),

  aiSuggest: (payload: {
    mode: 'layout' | 'palette' | 'copy';
    prompt: string;
    width?: number;
    height?: number;
    currentText?: string;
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
      };
    }>('/api/design/ai/suggest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
