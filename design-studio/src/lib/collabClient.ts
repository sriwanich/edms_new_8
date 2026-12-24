import type { CollabPresenceUser, DesignPage, DocumentRole } from '../types';

export interface CollabCallbacks {
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected' | 'revoked') => void;
  onWelcome?: (data: { clientId: string; role: DocumentRole; version: number; presence: CollabPresenceUser[] }) => void;
  onPresenceList?: (presence: CollabPresenceUser[]) => void;
  onUserJoined?: (user: CollabPresenceUser, presence: CollabPresenceUser[]) => void;
  onUserLeft?: (userId: string, name: string, clientId: string, presence: CollabPresenceUser[]) => void;
  onCursorMove?: (data: { clientId: string; userId: string; name: string; color: string; x: number; y: number; pageIndex: number }) => void;
  onSelectionChange?: (data: { clientId: string; userId: string; name: string; color: string; objectId: string | null; pageIndex: number }) => void;
  onRemotePatch?: (data: {
    originClientId: string;
    actorName: string;
    version: number;
    updatedAt: string;
    pageIndex: number;
    objects?: Record<string, any>[];
    background?: string;
    pages?: DesignPage[];
    name?: string;
    width?: number;
    height?: number;
  }) => void;
  onDocAck?: (data: { version: number; updatedAt: string }) => void;
  onDocSaved?: (data: { version: number; updatedAt: string; name?: string }) => void;
  onCommentUpdated?: (data: { action: string; commentId?: string }) => void;
  onPermissionChanged?: (role: DocumentRole) => void;
  onAccessRevoked?: (reason: string) => void;
}

class DesignCollabClient {
  private ws: WebSocket | null = null;
  private projectId: string | null = null;
  private linkToken = '';
  private clientId: string;
  private callbacks: CollabCallbacks = {};
  private manualClose = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private lastCursorSentAt = 0;
  private seq = 0;

  constructor() {
    this.clientId = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  getClientId(): string {
    return this.clientId;
  }

  connect(projectId: string, callbacks: CollabCallbacks, linkToken = '') {
    this.disconnect();
    this.projectId = projectId;
    this.linkToken = linkToken;
    this.callbacks = callbacks;
    this.manualClose = false;
    this.reconnectAttempt = 0;
    this.openSocket();
  }

  private openSocket() {
    if (this.manualClose || !this.projectId || typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      projectId: this.projectId,
      clientId: this.clientId,
    });
    if (this.linkToken) params.set('linkToken', this.linkToken);
    const url = `${proto}//${window.location.host}/ws/design?${params.toString()}`;

    this.callbacks.onStatusChange?.('connecting');
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempt = 0;
        this.callbacks.onStatusChange?.('connected');
      };

      ws.onmessage = (ev) => {
        let msg: any;
        try {
          msg = JSON.parse(String(ev.data || ''));
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object') return;
        switch (msg.type) {
          case 'collab:welcome':
            this.callbacks.onWelcome?.(msg);
            break;
          case 'presence:list':
            this.callbacks.onPresenceList?.(msg.presence || []);
            break;
          case 'presence:joined':
            this.callbacks.onUserJoined?.(msg.user, msg.presence || []);
            break;
          case 'presence:left':
            this.callbacks.onUserLeft?.(msg.userId, msg.name, msg.clientId, msg.presence || []);
            break;
          case 'cursor:move':
            this.callbacks.onCursorMove?.(msg);
            break;
          case 'selection:change':
            this.callbacks.onSelectionChange?.(msg);
            break;
          case 'doc:patch':
            if (msg.originClientId !== this.clientId) {
              this.callbacks.onRemotePatch?.(msg);
            }
            break;
          case 'doc:ack':
            this.callbacks.onDocAck?.(msg);
            break;
          case 'doc:saved':
            this.callbacks.onDocSaved?.(msg);
            break;
          case 'comment:updated':
            this.callbacks.onCommentUpdated?.(msg);
            break;
          case 'permission:changed':
            this.callbacks.onPermissionChanged?.(msg.role);
            break;
          case 'access:revoked':
            this.manualClose = true;
            this.callbacks.onStatusChange?.('revoked');
            this.callbacks.onAccessRevoked?.(msg.reason || 'สิทธิ์การเข้าถึงเอกสารนี้ถูกยกเลิกแล้ว');
            break;
        }
      };

      ws.onclose = (ev) => {
        this.ws = null;
        if (ev.code === 4003 || ev.code === 4004) {
          this.manualClose = true;
          this.callbacks.onStatusChange?.('revoked');
          if (ev.reason) this.callbacks.onAccessRevoked?.(ev.reason);
          return;
        }
        if (this.manualClose) {
          this.callbacks.onStatusChange?.('disconnected');
          return;
        }
        this.callbacks.onStatusChange?.('disconnected');
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      this.callbacks.onStatusChange?.('disconnected');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.manualClose || this.reconnectTimer) return;
    const delay = Math.min(12_000, 1200 * Math.pow(1.6, this.reconnectAttempt));
    this.reconnectAttempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  private send(payload: Record<string, any>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(payload));
    } catch {}
  }

  sendCursor(x: number, y: number, pageIndex: number) {
    const now = Date.now();
    if (now - this.lastCursorSentAt < 45) return;
    this.lastCursorSentAt = now;
    this.send({ type: 'cursor:move', x, y, pageIndex });
  }

  sendSelection(objectId: string | null, pageIndex: number) {
    this.send({ type: 'selection:change', objectId, pageIndex });
  }

  sendPageChange(pageIndex: number) {
    this.send({ type: 'page:change', pageIndex });
  }

  sendPatch(patch: {
    pageIndex: number;
    objects?: Record<string, any>[];
    background?: string;
    pages?: DesignPage[];
    name?: string;
    width?: number;
    height?: number;
  }) {
    this.seq++;
    this.send({ type: 'doc:patch', clientSeq: this.seq, ...patch });
  }

  disconnect() {
    this.manualClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try { this.ws.close(1000, 'Client disconnect'); } catch {}
      this.ws = null;
    }
    this.projectId = null;
  }
}

export const collabClient = new DesignCollabClient();
