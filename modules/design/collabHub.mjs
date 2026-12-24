import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';

const PRESENCE_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#4f46e5',
];

function colorForUser(userId) {
  const hash = crypto.createHash('md5').update(String(userId || 'user')).digest();
  return PRESENCE_COLORS[hash[0] % PRESENCE_COLORS.length];
}

function normId(val) {
  return String(val || '').trim().toLowerCase();
}

function safeSend(ws, payload) {
  if (!ws || ws.readyState !== 1) return false;
  try {
    ws.send(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function rejectHttpUpgrade(socket, statusCode, message) {
  if (!socket || socket.destroyed) return;
  try {
    const body = String(message || '');
    socket.write(
      `HTTP/1.1 ${statusCode} ${statusCode === 401 ? 'Unauthorized' : statusCode === 403 ? 'Forbidden' : 'Bad Request'}\r\n` +
      `Content-Type: text/plain; charset=utf-8\r\n` +
      `Content-Length: ${Buffer.byteLength(body)}\r\n` +
      `Connection: close\r\n\r\n${body}`
    );
  } catch {}
  try {
    socket.destroy();
  } catch {}
}

export function createDesignCollabHub(db) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });
  /** @type {Map<string, Set<any>>} */
  const rooms = new Map();
  /** @type {Map<string, { timer: NodeJS.Timeout, lastPatchByActor: any }>} */
  const pendingPersist = new Map();

  function getRoom(projectId) {
    let set = rooms.get(projectId);
    if (!set) {
      set = new Set();
      rooms.set(projectId, set);
    }
    return set;
  }

  function serializePresence(client) {
    return {
      clientId: client.clientId,
      userId: client.userId,
      name: client.name,
      avatar: client.avatar || '',
      role: client.role,
      color: client.color,
      pageIndex: client.pageIndex || 0,
      cursor: client.cursor || null,
      selectedObjectId: client.selectedObjectId || null,
      connectedAt: client.connectedAt,
    };
  }

  function listPresence(projectId) {
    const set = rooms.get(projectId);
    if (!set) return [];
    return Array.from(set).map(serializePresence);
  }

  function broadcast(projectId, payload, excludeClientId = null) {
    const set = rooms.get(projectId);
    if (!set) return;
    for (const client of set) {
      if (excludeClientId && client.clientId === excludeClientId) continue;
      safeSend(client.ws, payload);
    }
  }

  function disconnectClient(client, code = 4003, reason = 'Access revoked') {
    try {
      safeSend(client.ws, { type: 'access:revoked', reason });
    } catch {}
    try {
      client.ws.close(code, reason);
    } catch {
      try { client.ws.terminate(); } catch {}
    }
  }

  function revokeUserAccess(projectId, userId, reason = 'สิทธิ์การเข้าถึงเอกสารนี้ถูกยกเลิกแล้ว') {
    const set = rooms.get(projectId);
    if (!set) return 0;
    const target = normId(userId);
    let count = 0;
    for (const client of Array.from(set)) {
      if (normId(client.userId) === target) {
        disconnectClient(client, 4003, reason);
        set.delete(client);
        count++;
        broadcast(projectId, {
          type: 'presence:left',
          clientId: client.clientId,
          userId: client.userId,
          name: client.name,
          presence: listPresence(projectId),
        });
      }
    }
    if (set.size === 0) rooms.delete(projectId);
    return count;
  }

  function updateUserRole(projectId, userId, nextRole) {
    const set = rooms.get(projectId);
    if (!set) return;
    const target = normId(userId);
    for (const client of set) {
      if (normId(client.userId) === target) {
        client.role = nextRole;
        safeSend(client.ws, {
          type: 'permission:changed',
          projectId,
          role: nextRole,
        });
      }
    }
    broadcast(projectId, {
      type: 'presence:list',
      presence: listPresence(projectId),
    });
  }

  function revokeLinkGuests(projectId, nextAccessMode) {
    const set = rooms.get(projectId);
    if (!set) return;
    for (const client of Array.from(set)) {
      if (!client.viaLink) continue;
      if (nextAccessMode === 'private') {
        disconnectClient(client, 4003, 'เจ้าของเอกสารปิดการแชร์ด้วยลิงก์แล้ว');
        set.delete(client);
        broadcast(projectId, {
          type: 'presence:left',
          clientId: client.clientId,
          userId: client.userId,
          name: client.name,
          presence: listPresence(projectId),
        });
      } else {
        const mapped = nextAccessMode === 'link_edit'
          ? 'editor'
          : nextAccessMode === 'link_comment'
            ? 'commenter'
            : 'viewer';
        client.role = mapped;
        safeSend(client.ws, {
          type: 'permission:changed',
          projectId,
          role: mapped,
        });
      }
    }
    if (set.size === 0) rooms.delete(projectId);
  }

  function disconnectAllForProject(projectId, reason = 'เอกสารถูกลบแล้ว') {
    const set = rooms.get(projectId);
    if (!set) return;
    for (const client of Array.from(set)) {
      disconnectClient(client, 4004, reason);
    }
    rooms.delete(projectId);
  }

  function notifyCommentUpdated(projectId, payload = {}) {
    broadcast(projectId, {
      type: 'comment:updated',
      projectId,
      ...payload,
    });
  }

  function notifyDocumentSaved(projectId, project, originClientId = null) {
    if (!project) return;
    broadcast(projectId, {
      type: 'doc:saved',
      projectId,
      version: project.version,
      updatedAt: project.updatedAt,
      name: project.name,
      originClientId,
    }, originClientId);
  }

  // Heartbeat keep-alive every 30s
  const heartbeat = setInterval(() => {
    for (const [projectId, set] of rooms.entries()) {
      for (const client of Array.from(set)) {
        if (client.isAlive === false) {
          set.delete(client);
          try { client.ws.terminate(); } catch {}
          broadcast(projectId, {
            type: 'presence:left',
            clientId: client.clientId,
            userId: client.userId,
            name: client.name,
            presence: listPresence(projectId),
          });
          continue;
        }
        client.isAlive = false;
        try { client.ws.ping(); } catch {}
      }
      if (set.size === 0) rooms.delete(projectId);
    }
  }, 30_000);
  heartbeat.unref?.();

  async function handleMessage(client, rawData) {
    let msg;
    try {
      msg = JSON.parse(String(rawData || ''));
    } catch {
      safeSend(client.ws, { type: 'error', error: 'Invalid JSON payload' });
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    const type = String(msg.type || '');

    if (type === 'ping') {
      safeSend(client.ws, { type: 'pong', ts: Date.now() });
      return;
    }

    // Re-check current access on every write action
    const rawProject = db.getRawProjectById(client.projectId);
    if (!rawProject || rawProject.isDeleted) {
      disconnectClient(client, 4004, 'ไม่พบเอกสารหรือเอกสารถูกลบแล้ว');
      return;
    }
    const freshRole = db.resolveDocumentAccess(rawProject, client.user, client.linkToken);
    if (!freshRole) {
      revokeUserAccess(client.projectId, client.userId, 'สิทธิ์การเข้าถึงเอกสารถูกยกเลิกแล้ว');
      return;
    }
    if (freshRole !== client.role) {
      client.role = freshRole;
      safeSend(client.ws, { type: 'permission:changed', projectId: client.projectId, role: freshRole });
    }

    if (type === 'cursor:move') {
      const now = Date.now();
      if (now - client.lastCursorAt < 35) return;
      client.lastCursorAt = now;
      const x = Number(msg.x);
      const y = Number(msg.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      client.cursor = { x: Math.round(x), y: Math.round(y), pageIndex: Number(msg.pageIndex || client.pageIndex || 0) };
      client.pageIndex = client.cursor.pageIndex;
      broadcast(client.projectId, {
        type: 'cursor:move',
        clientId: client.clientId,
        userId: client.userId,
        name: client.name,
        color: client.color,
        x: client.cursor.x,
        y: client.cursor.y,
        pageIndex: client.cursor.pageIndex,
      }, client.clientId);
      return;
    }

    if (type === 'selection:change') {
      client.selectedObjectId = msg.objectId ? String(msg.objectId).slice(0, 120) : null;
      client.pageIndex = Number.isFinite(Number(msg.pageIndex)) ? Number(msg.pageIndex) : client.pageIndex;
      broadcast(client.projectId, {
        type: 'selection:change',
        clientId: client.clientId,
        userId: client.userId,
        name: client.name,
        color: client.color,
        objectId: client.selectedObjectId,
        pageIndex: client.pageIndex,
      }, client.clientId);
      return;
    }

    if (type === 'page:change') {
      const pageIndex = Math.max(0, Number(msg.pageIndex) || 0);
      client.pageIndex = pageIndex;
      client.cursor = null;
      broadcast(client.projectId, {
        type: 'page:change',
        clientId: client.clientId,
        userId: client.userId,
        name: client.name,
        color: client.color,
        pageIndex,
      }, client.clientId);
      return;
    }

    if (type === 'doc:patch') {
      if (freshRole !== 'owner' && freshRole !== 'editor') {
        safeSend(client.ws, {
          type: 'error',
          code: 'FORBIDDEN_EDIT',
          error: 'คุณไม่มีสิทธิ์แก้ไขเนื้อหาเอกสารนี้',
        });
        return;
      }

      const pageIndex = Math.max(0, Number(msg.pageIndex) || 0);
      const objects = Array.isArray(msg.objects) ? msg.objects : null;
      const background = typeof msg.background === 'string' ? msg.background : undefined;
      const allPages = Array.isArray(msg.pages) ? msg.pages : null;
      const docName = typeof msg.name === 'string' && msg.name.trim() ? msg.name.trim().slice(0, 200) : undefined;
      const width = Number.isFinite(Number(msg.width)) ? Number(msg.width) : undefined;
      const height = Number.isFinite(Number(msg.height)) ? Number(msg.height) : undefined;

      const patchPayload = {};
      if (allPages) {
        patchPayload.pages = allPages;
      } else if (objects) {
        const curPages = Array.isArray(rawProject.pages) ? structuredClone(rawProject.pages) : [];
        if (curPages[pageIndex]) {
          curPages[pageIndex].objects = objects;
          if (background !== undefined) curPages[pageIndex].background = background;
          patchPayload.pages = curPages;
        }
      }
      if (background !== undefined && pageIndex === 0) patchPayload.background = background;
      if (docName !== undefined) patchPayload.name = docName;
      if (width !== undefined) patchPayload.width = width;
      if (height !== undefined) patchPayload.height = height;

      if (Object.keys(patchPayload).length === 0) return;

      // Update server state authoritatively and broadcast immediately with echo suppression
      const updated = await db.applyRealtimePatch(client.projectId, patchPayload, {
        username: client.userId,
        name: client.name,
      });
      if (!updated) return;

      const version = updated.version;
      safeSend(client.ws, {
        type: 'doc:ack',
        projectId: client.projectId,
        version,
        updatedAt: updated.updatedAt,
        clientSeq: msg.clientSeq ?? null,
      });

      broadcast(client.projectId, {
        type: 'doc:patch',
        projectId: client.projectId,
        originClientId: client.clientId,
        actorUserId: client.userId,
        actorName: client.name,
        version,
        updatedAt: updated.updatedAt,
        pageIndex,
        objects: objects || undefined,
        background,
        pages: allPages || undefined,
        name: docName,
        width,
        height,
      }, client.clientId);

      // Debounce activity log aggregation to avoid flooding logs during live edits
      if (!pendingPersist.has(client.projectId)) {
        const timer = setTimeout(() => {
          const entry = pendingPersist.get(client.projectId);
          pendingPersist.delete(client.projectId);
          if (entry?.lastPatchByActor) {
            db.appendActivityLog(
              client.projectId,
              entry.lastPatchByActor,
              'canvas_edited',
              { via: 'realtime', pageIndex: entry.pageIndex }
            );
          }
        }, 6000);
        timer.unref?.();
        pendingPersist.set(client.projectId, {
          timer,
          pageIndex,
          lastPatchByActor: { username: client.userId, name: client.name },
        });
      } else {
        const entry = pendingPersist.get(client.projectId);
        entry.pageIndex = pageIndex;
        entry.lastPatchByActor = { username: client.userId, name: client.name };
      }
      return;
    }

    if (type === 'doc:meta') {
      if (freshRole !== 'owner' && freshRole !== 'editor') {
        safeSend(client.ws, { type: 'error', code: 'FORBIDDEN_EDIT', error: 'คุณไม่มีสิทธิ์แก้ไขเอกสารนี้' });
        return;
      }
      broadcast(client.projectId, {
        type: 'doc:meta',
        originClientId: client.clientId,
        actorName: client.name,
        name: typeof msg.name === 'string' ? msg.name.slice(0, 200) : undefined,
      }, client.clientId);
    }
  }

  async function handleWsUpgrade(req, socket, head, resolveSessionUser) {
    let urlObj;
    try {
      urlObj = new URL(req.url || '/', 'http://localhost');
    } catch {
      return false;
    }
    if (urlObj.pathname !== '/ws/design') return false;

    const sessionUser = typeof resolveSessionUser === 'function'
      ? resolveSessionUser(req.headers?.cookie || '')
      : null;

    if (!sessionUser || !sessionUser.username) {
      rejectHttpUpgrade(socket, 401, 'Authentication required');
      return true;
    }

    const projectId = String(urlObj.searchParams.get('projectId') || '').trim();
    const linkToken = String(urlObj.searchParams.get('linkToken') || '').trim();
    const clientId = String(urlObj.searchParams.get('clientId') || '').trim().slice(0, 64)
      || `cli_${crypto.randomBytes(6).toString('hex')}`;

    if (!projectId) {
      rejectHttpUpgrade(socket, 400, 'Missing projectId');
      return true;
    }

    const rawProject = db.getRawProjectById(projectId);
    if (!rawProject || rawProject.isDeleted) {
      rejectHttpUpgrade(socket, 404, 'Document not found');
      return true;
    }

    const accessRole = db.resolveDocumentAccess(rawProject, sessionUser, linkToken);
    if (!accessRole) {
      rejectHttpUpgrade(socket, 403, 'Forbidden: no access to this document');
      return true;
    }

    const hasExplicitPerm = db.hasExplicitCollaboratorOrOwner(rawProject, sessionUser);
    const viaLink = !hasExplicitPerm;

    wss.handleUpgrade(req, socket, head, (ws) => {
      const client = {
        ws,
        clientId,
        projectId,
        user: sessionUser,
        userId: sessionUser.username,
        name: sessionUser.name || sessionUser.username,
        avatar: sessionUser.avatar || '',
        role: accessRole,
        viaLink,
        linkToken,
        color: colorForUser(sessionUser.username),
        pageIndex: 0,
        cursor: null,
        selectedObjectId: null,
        connectedAt: new Date().toISOString(),
        lastCursorAt: 0,
        isAlive: true,
      };

      const room = getRoom(projectId);
      room.add(client);

      ws.on('pong', () => { client.isAlive = true; });

      ws.on('message', (data) => {
        void handleMessage(client, data);
      });

      ws.on('close', () => {
        room.delete(client);
        if (room.size === 0) rooms.delete(projectId);
        broadcast(projectId, {
          type: 'presence:left',
          clientId: client.clientId,
          userId: client.userId,
          name: client.name,
          presence: listPresence(projectId),
        });
      });

      ws.on('error', () => {
        room.delete(client);
        if (room.size === 0) rooms.delete(projectId);
      });

      safeSend(ws, {
        type: 'collab:welcome',
        projectId,
        clientId: client.clientId,
        role: client.role,
        version: Number(rawProject.version || 1),
        updatedAt: rawProject.updatedAt,
        color: client.color,
        presence: listPresence(projectId),
      });

      broadcast(projectId, {
        type: 'presence:joined',
        user: serializePresence(client),
        presence: listPresence(projectId),
      }, client.clientId);
    });

    return true;
  }

  function dispose() {
    clearInterval(heartbeat);
    for (const entry of pendingPersist.values()) {
      clearTimeout(entry.timer);
    }
    pendingPersist.clear();
    for (const set of rooms.values()) {
      for (const client of set) {
        try { client.ws.close(1001, 'Server reloading'); } catch {}
      }
    }
    rooms.clear();
    try { wss.close(); } catch {}
  }

  return {
    handleWsUpgrade,
    revokeUserAccess,
    revokeLinkGuests,
    updateUserRole,
    disconnectAllForProject,
    notifyCommentUpdated,
    notifyDocumentSaved,
    listPresence,
    dispose,
  };
}
