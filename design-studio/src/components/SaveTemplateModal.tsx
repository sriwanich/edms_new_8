import React, { useState, useEffect } from 'react';
import { X, LayoutTemplate } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { TEMPLATE_CATEGORIES, TEMPLATE_CATEGORY_THAI, normalizeTemplateCategory } from '../lib/constants';
import type { TemplateScope } from '../types';

export const SaveTemplateModal: React.FC = () => {
  const open = useStudioStore((s) => s.saveTemplateModalOpen);
  const setOpen = useStudioStore((s) => s.setSaveTemplateModalOpen);
  const activeProject = useStudioStore((s) => s.activeProject);
  const permissions = useStudioStore((s) => s.permissions);
  const saveAsTemplate = useStudioStore((s) => s.saveAsTemplate);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Poster');
  const [scope, setScope] = useState<TemplateScope>('personal');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && activeProject) {
      setName(activeProject.name);
      setCategory(normalizeTemplateCategory(activeProject.category));
      setScope(permissions.manageTemplates ? 'organization' : 'personal');
      setDescription('');
    }
  }, [open, activeProject, permissions.manageTemplates]);

  if (!open || !activeProject) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await saveAsTemplate(name.trim(), category, description.trim(), scope);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">บันทึกเป็นเทมเพลต</h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ชื่อเทมเพลต</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">ขอบเขตคลังเทมเพลต</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope('personal')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border text-left ${
                  scope === 'personal'
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                เทมเพลตส่วนตัว
                <span className="block text-[10px] font-normal text-zinc-500">ใช้เฉพาะบัญชีของคุณ</span>
              </button>
              <button
                type="button"
                disabled={!permissions.manageTemplates}
                onClick={() => setScope('organization')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border text-left disabled:opacity-40 disabled:cursor-not-allowed ${
                  scope === 'organization'
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                เทมเพลตองค์กร
                <span className="block text-[10px] font-normal text-zinc-500">แบ่งปันทั้งหน่วยงาน</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">หมวดหมู่</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200"
            >
              {TEMPLATE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {TEMPLATE_CATEGORY_THAI[c] || c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">คำอธิบาย (ถ้ามี)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="อธิบายการใช้งานของเทมเพลตนี้"
              className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-200 resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกเทมเพลต'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
