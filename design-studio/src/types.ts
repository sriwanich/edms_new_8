export type DesignUnit = 'px' | 'mm' | 'cm' | 'in';

export type DocumentRole = 'owner' | 'editor' | 'commenter' | 'viewer';
export type ShareableRole = 'editor' | 'commenter' | 'viewer';
export type AccessMode = 'private' | 'link_view' | 'link_comment' | 'link_edit';
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';

export type TemplateCategory =
  | 'Infographics'
  | 'Posters'
  | 'Presentations'
  | 'Social Media'
  | 'Reports'
  | 'Documents'
  | 'Certificates'
  | 'Banners'
  | 'Business Cards'
  | 'Invitations'
  | 'Announcements'
  | 'Educational Materials';

export type LeftPanelTab =
  | 'templates'
  | 'elements'
  | 'text'
  | 'uploads'
  | 'photos'
  | 'background'
  | 'projects'
  | 'ai';

export type DashboardTab =
  | 'recent'
  | 'my_designs'
  | 'shared_with_me'
  | 'shared_by_me'
  | 'favorites'
  | 'templates'
  | 'archived'
  | 'trash';

export interface DesignPage {
  id: string;
  name: string;
  background: string;
  backgroundImage?: string;
  objects: Record<string, any>[];
  thumbnail?: string;
}

export interface DesignWorkspace {
  id: string;
  ownerUserId: string;
  name: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DesignFolder {
  id: string;
  workspaceId?: string | null;
  name: string;
  color: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CollaboratorPreview {
  userId: string;
  name: string;
  avatar?: string;
  role: ShareableRole;
}

export interface DesignProject {
  id: string;
  workspaceId?: string | null;
  name: string;
  category: string;
  folderId: string | null;
  ownerId: string;
  ownerName: string;
  ownerAvatar?: string;
  accessMode: AccessMode;
  hasLinkToken?: boolean;
  width: number;
  height: number;
  unit: DesignUnit;
  background: string;
  pages?: DesignPage[];
  assets?: string[];
  thumbnail: string;
  pageCount: number;
  version: number;
  isFavorite: boolean;
  isArchived?: boolean;
  archivedAt?: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  myRole?: DocumentRole;
  isOwner?: boolean;
  isShared?: boolean;
  collaboratorCount?: number;
  pendingInvitationCount?: number;
  collaboratorsPreview?: CollaboratorPreview[];
  commentCount?: number;
  openCommentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RegisteredUser {
  id: string;
  username: string;
  name: string;
  email: string;
  avatar: string;
  role: string;
}

export interface DocumentCollaborator {
  id: string;
  documentId: string;
  userId: string;
  name: string;
  email: string;
  avatar: string;
  role: ShareableRole;
  grantedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentInvitation {
  id: string;
  documentId: string;
  documentName?: string;
  documentThumbnail?: string;
  documentWidth?: number;
  documentHeight?: number;
  invitedByUserId: string;
  invitedByName: string;
  recipientUserId: string | null;
  recipientEmail: string;
  recipientName: string;
  role: ShareableRole;
  status: InvitationStatus;
  message: string;
  expiresAt: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentSharingDetails {
  documentId: string;
  documentName: string;
  owner: RegisteredUser;
  myRole: DocumentRole;
  accessMode: AccessMode;
  hasLinkToken: boolean;
  collaborators: DocumentCollaborator[];
  invitations: DocumentInvitation[];
}

export interface DocumentComment {
  id: string;
  documentId: string;
  parentCommentId: string | null;
  pageIndex: number;
  objectId: string | null;
  authorUserId: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  mentions: string[];
  isResolved: boolean;
  resolvedById: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentActivityLog {
  id: string;
  documentId: string;
  actorUserId: string;
  actorName: string;
  actionType: string;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface CollabPresenceUser {
  clientId: string;
  userId: string;
  name: string;
  avatar?: string;
  role: DocumentRole;
  color: string;
  pageIndex: number;
  cursor: { x: number; y: number; pageIndex: number } | null;
  selectedObjectId: string | null;
  connectedAt: string;
}

export interface DesignTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  width: number;
  height: number;
  unit: DesignUnit;
  background: string;
  pages: DesignPage[];
  thumbnail: string;
  pageCount?: number;
  isBuiltin: boolean;
  createdBy: string;
  createdAt: string;
}

export interface DesignVersion {
  id: string;
  projectId: string;
  versionNumber: number;
  label: string;
  diffSummary?: string;
  thumbnail: string;
  pageCount: number;
  createdById?: string;
  createdBy: string;
  createdAt: string;
}

export interface VersionComparisonResult {
  from: { id: string; versionNumber: number; label: string; createdAt: string; createdBy: string };
  to: { id: string; versionNumber: number; label: string; createdAt: string; createdBy: string };
  diff: {
    summary: string;
    nameChanged: boolean;
    sizeChanged: boolean;
    fromSize: { width: number; height: number };
    toSize: { width: number; height: number };
    fromPageCount: number;
    toPageCount: number;
    totalAdded: number;
    totalRemoved: number;
    totalModified: number;
    pageDiffs: Array<{
      pageIndex: number;
      name: string;
      status: 'added' | 'removed' | 'modified' | 'unchanged';
      added: number;
      removed: number;
      modified: number;
      bgChanged: boolean;
    }>;
  };
}

export interface DesignAsset {
  id: string;
  name: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  url: string;
  ownerId: string;
  isStock?: boolean;
  createdAt: string;
}

export interface StudioPermissions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  manageTemplates: boolean;
  aiAssist: boolean;
}

export interface StudioUser {
  id: string;
  username?: string;
  name: string;
  email?: string;
  avatar?: string;
  role: string;
}

export interface LayerItem {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  locked: boolean;
  selected: boolean;
  opacity: number;
  zIndex: number;
}

export interface SelectedObjectProps {
  count: number;
  id: string;
  name: string;
  type: string;
  left: number;
  top: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  angle: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  fill: string;
  stroke: string;
  strokeWidth: number;
  rx: number;
  flipX: boolean;
  flipY: boolean;
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  fontStyle?: string;
  underline?: boolean;
  linethrough?: boolean;
  textAlign?: string;
  lineHeight?: number;
  charSpacing?: number;
  textBackgroundColor?: string;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  blur?: number;
  grayscale?: boolean;
  sepia?: boolean;
  invert?: boolean;
  maskShape?: string;
  isGroup?: boolean;
  isActiveSelection?: boolean;
}

export interface ExportOptions {
  format: 'png' | 'jpg' | 'webp' | 'svg' | 'pdf' | 'print-pdf';
  scope: 'current' | 'all' | 'selection';
  scale: number;
  dpi: number;
  transparentBg: boolean;
  quality: number;
  pdfSize: 'match' | 'a4' | 'a3' | 'letter';
  bleedMm: number;
  cropMarks: boolean;
}

export interface AiLayoutElement {
  kind: 'rect' | 'circle' | 'line' | 'text';
  name?: string;
  left: number;
  top: number;
  width?: number;
  height?: number;
  radius?: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  rx?: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  textAlign?: string;
}

export interface AiPalette {
  name: string;
  description: string;
  colors: {
    bg: string;
    surface: string;
    text: string;
    muted: string;
    accent: string;
  };
}
