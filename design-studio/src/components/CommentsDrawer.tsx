import React, { useMemo, useState } from 'react';
import {
  X,
  MessageSquare,
  Send,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Reply,
  Pin,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { designApi } from '../lib/api';

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '';
  }
}

export const CommentsDrawer: React.FC = () => {
  const open = useStudioStore((s) => s.commentsDrawerOpen);
  const setOpen = useStudioStore((s) => s.setCommentsDrawerOpen);
  const activeProject = useStudioStore((s) => s.activeProject);
  const activePageIndex = useStudioStore((s) => s.activePageIndex);
  const selectedProps = useStudioStore((s) => s.selectedProps);
  const comments = useStudioStore((s) => s.comments);
  const loadComments = useStudioStore((s) => s.loadComments);
  const registeredUsers = useStudioStore((s) => s.registeredUsers);
  const user = useStudioStore((s) => s.user);
  const notify = useStudioStore((s) => s.notify);

  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [content, setContent] = useState('');
  const [pinToSelected, setPinToSelected] = useState(false);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const myRole = activeProject?.myRole || 'owner';
  const canComment = myRole === 'owner' || myRole === 'editor' || myRole === 'commenter';

  const threads = useMemo(() => {
    const roots = comments.filter((c) => !c.parentCommentId);
    const repliesMap = new Map<string, typeof comments>();
    for (const c of comments) {
      if (c.parentCommentId) {
        const list = repliesMap.get(c.parentCommentId) || [];
        list.push(c);
        repliesMap.set(c.parentCommentId, list);
      }
    }
    return roots
      .filter((r) => {
        if (filter === 'open') return !r.isResolved;
        if (filter === 'resolved') return r.isResolved;
        return true;
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((root) => ({ root, replies: repliesMap.get(root.id) || [] }));
  }, [comments, filter]);

  if (!open || !activeProject) return null;

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !canComment) return;
    setSubmitting(true);
    try {
      await designApi.addComment(activeProject.id, {
        content: content.trim(),
        pageIndex: activePageIndex,
        objectId: pinToSelected && selectedProps?.id ? selectedProps.id : null,
      });
      setContent('');
      await loadComments();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'เพิ่มความคิดเห็นไม่สำเร็จ', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (parentId: string) => {
    if (!replyText.trim() || !canComment) return;
    setSubmitting(true);
    try {
      await designApi.addComment(activeProject.id, {
        content: replyText.trim(),
        parentCommentId: parentId,
        pageIndex: activePageIndex,
      });
      setReplyText('');
      setReplyToId(null);
      await loadComments();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ตอบกลับไม่สำเร็จ', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleResolve = async (commentId: string, nextResolved: boolean) => {
    try {
      await designApi.updateComment(activeProject.id, commentId, { isResolved: nextResolved });
      await loadComments();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'เปลี่ยนสถานะไม่สำเร็จ', 'error');
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await designApi.deleteComment(activeProject.id, commentId);
      await loadComments();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ลบความคิดเห็นไม่สำเร็จ', 'error');
    }
  };

  const insertMention = (username: string) => {
    setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${username} `);
  };

  return (
    <div className="fixed inset-0 z-[95] flex justify-end bg-black/30 backdrop-blur-[1px]">
      <div className="w-full max-w-sm bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              ความคิดเห็น ({comments.filter((c) => !c.parentCommentId && !c.isResolved).length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter tabs */}
        <div className="flex border-b border-zinc-200 dark:border-zinc-800 text-xs">
          {[
            { id: 'open', label: 'ยังไม่ปิด' },
            { id: 'resolved', label: 'ปิดแล้ว' },
            { id: 'all', label: 'ทั้งหมด' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as 'open' | 'resolved' | 'all')}
              className={`flex-1 py-2 font-medium border-b-2 transition-colors ${
                filter === t.id
                  ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Add comment form */}
        {canComment ? (
          <form onSubmit={handleAddComment} className="p-3.5 border-b border-zinc-200 dark:border-zinc-800 space-y-2">
            <textarea
              rows={2}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="พิมพ์ความคิดเห็น หรือใช้ @ชื่อผู้ใช้ เพื่อกล่าวถึง..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-200 resize-none"
            />
            {registeredUsers.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                <span className="text-[10px] text-zinc-400 shrink-0">กล่าวถึง:</span>
                {registeredUsers.slice(0, 5).map((u) => (
                  <button
                    key={u.username}
                    type="button"
                    onClick={() => insertMention(u.username)}
                    className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 shrink-0"
                  >
                    @{u.username}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              {selectedProps?.id ? (
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinToSelected}
                    onChange={(e) => setPinToSelected(e.target.checked)}
                    className="rounded"
                  />
                  <Pin className="w-3 h-3" />
                  ปักหมุดกับวัตถุที่เลือก
                </label>
              ) : (
                <span className="text-[10px] text-zinc-400">หน้า {activePageIndex + 1}</span>
              )}
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-40"
              >
                <Send className="w-3 h-3" />
                ส่ง
              </button>
            </div>
          </form>
        ) : (
          <div className="px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
            สิทธิ์ของคุณคือดูอย่างเดียว (Viewer) ไม่สามารถเพิ่มความคิดเห็นได้
          </div>
        )}

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-2.5">
          {threads.length === 0 ? (
            <div className="text-center py-12 text-xs text-zinc-400">ยังไม่มีความคิดเห็นในหมวดนี้</div>
          ) : (
            threads.map(({ root, replies }) => {
              const isAuthorOrOwner =
                myRole === 'owner' ||
                (user?.id && String(root.authorUserId).toLowerCase() === String(user.id).toLowerCase());
              return (
                <div
                  key={root.id}
                  className={`p-3 rounded-xl border ${
                    root.isResolved
                      ? 'border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/70 dark:bg-zinc-900/20 opacity-80'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50'
                  } space-y-2`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{root.authorName}</div>
                      <div className="text-[10px] text-zinc-400">
                        หน้า {root.pageIndex + 1} · {formatTime(root.createdAt)}
                        {root.objectId && (
                          <span className="ml-1 inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400">
                            <Pin className="w-2.5 h-2.5" /> ปักหมุดวัตถุ
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {(isAuthorOrOwner || myRole === 'editor') && (
                        <button
                          type="button"
                          onClick={() => void handleToggleResolve(root.id, !root.isResolved)}
                          className={`p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                            root.isResolved ? 'text-emerald-600' : 'text-zinc-400'
                          }`}
                          title={root.isResolved ? 'เปิดความคิดเห็นอีกครั้ง' : 'ทำเครื่องหมายว่าแก้ไขแล้ว'}
                        >
                          {root.isResolved ? <RotateCcw className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      {isAuthorOrOwner && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(root.id)}
                          className="p-1 rounded text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="ลบความคิดเห็น"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-zinc-700 dark:text-zinc-200 whitespace-pre-wrap break-words">{root.content}</p>
                  {root.isResolved && root.resolvedByName && (
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      แก้ไขแล้วโดย {root.resolvedByName}
                    </div>
                  )}

                  {/* Replies */}
                  {replies.length > 0 && (
                    <div className="pl-3 border-l-2 border-zinc-200 dark:border-zinc-700 space-y-2 pt-1">
                      {replies.map((rep) => (
                        <div key={rep.id} className="text-xs space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-zinc-800 dark:text-zinc-200 text-[11px]">{rep.authorName}</span>
                            <span className="text-[10px] text-zinc-400">{formatTime(rep.createdAt)}</span>
                          </div>
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap">{rep.content}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Reply button / box */}
                  {canComment && (
                    replyToId === root.id ? (
                      <div className="flex gap-1.5 pt-1">
                        <input
                          autoFocus
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleReply(root.id);
                          }}
                          placeholder="ตอบกลับ..."
                          className="flex-1 px-2.5 py-1 text-[11px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReply(root.id)}
                          className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                        >
                          ส่ง
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyToId(root.id);
                          setReplyText('');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                      >
                        <Reply className="w-3 h-3" />
                        ตอบกลับ
                      </button>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
