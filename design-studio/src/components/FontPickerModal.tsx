import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Search,
  Globe,
  Upload,
  Link2,
  Bookmark,
  Trash2,
  Check,
  Loader2,
  Sparkles,
  FileCode2,
  Type,
  RefreshCw,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { BUILTIN_FONTS } from '../lib/constants';
import { designApi } from '../lib/api';
import { ensureFontLoaded, preloadGooglePreviewBatch, refreshCanvasFonts } from '../lib/fontLoader';
import type { CanvasController } from './CanvasStage';
import type { DesignFont, GoogleFontMeta, TemplateScope } from '../types';

interface FontPickerModalProps {
  controllerRef: React.RefObject<CanvasController | null>;
}

const GOOGLE_CATEGORIES = [
  { id: '', label: 'ทุกหมวดหมู่' },
  { id: 'Sans Serif', label: 'Sans Serif (ไม่มีเชิง)' },
  { id: 'Serif', label: 'Serif (มีเชิง)' },
  { id: 'Display', label: 'Display (พาดหัว/ตกแต่ง)' },
  { id: 'Handwriting', label: 'Handwriting (ลายมือ)' },
  { id: 'Monospace', label: 'Monospace (พิมพ์ดีด)' },
];

export const FontPickerModal: React.FC<FontPickerModalProps> = ({ controllerRef }) => {
  const open = useStudioStore((s) => s.fontPickerOpen);
  const initialTab = useStudioStore((s) => s.fontPickerInitialTab);
  const closeFontPicker = useStudioStore((s) => s.closeFontPicker);
  const fonts = useStudioStore((s) => s.fonts);
  const selectedProps = useStudioStore((s) => s.selectedProps);
  const permissions = useStudioStore((s) => s.permissions);
  const user = useStudioStore((s) => s.user);
  const uploadFont = useStudioStore((s) => s.uploadFont);
  const importFontUrl = useStudioStore((s) => s.importFontUrl);
  const deleteFont = useStudioStore((s) => s.deleteFont);
  const notify = useStudioStore((s) => s.notify);

  const [tab, setTab] = useState<'all' | 'google' | 'import'>(initialTab || 'google');
  const [sampleText, setSampleText] = useState('สวัสดี Graphic Studio Pro • AaBbCc 0123');
  const [applyingFamily, setApplyingFamily] = useState<string | null>(null);

  // Google catalog query state
  const [gSearch, setGSearch] = useState('');
  const [gSubset, setGSubset] = useState<'' | 'thai' | 'latin'>('');
  const [gCategory, setGCategory] = useState('');
  const [gSort, setGSort] = useState<'popularity' | 'alpha' | 'thai_first'>('popularity');
  const [gItems, setGItems] = useState<GoogleFontMeta[]>([]);
  const [gTotal, setGTotal] = useState(0);
  const [gCatalogTotal, setGCatalogTotal] = useState(0);
  const [gThaiCount, setGThaiCount] = useState(0);
  const [gHasMore, setGHasMore] = useState(false);
  const [gLoading, setGLoading] = useState(false);
  const [gLoadingMore, setGLoadingMore] = useState(false);
  const [gError, setGError] = useState<string | null>(null);

  // Local filter for "all" tab
  const [localSearch, setLocalSearch] = useState('');

  // External import form state
  const [importMethod, setImportMethod] = useState<'upload' | 'url' | 'stylesheet'>('upload');
  const [impFile, setImpFile] = useState<File | null>(null);
  const [impFamily, setImpFamily] = useState('');
  const [impUrl, setImpUrl] = useState('');
  const [impWeight, setImpWeight] = useState('400');
  const [impStyle, setImpStyle] = useState<'normal' | 'italic'>('normal');
  const [impCategory, setImpCategory] = useState('Sans Serif');
  const [impScope, setImpScope] = useState<TemplateScope>('personal');
  const [impBusy, setImpBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab || 'google');
    }
  }, [open, initialTab]);

  const fetchGoogleCatalog = useCallback(
    async (opts: { reset?: boolean; offset?: number; refresh?: boolean } = {}) => {
      const reset = opts.reset !== false;
      const offset = reset ? 0 : (opts.offset ?? gItems.length);
      if (reset) setGLoading(true);
      else setGLoadingMore(true);
      setGError(null);

      try {
        const res = await designApi.queryGoogleFonts({
          q: gSearch.trim(),
          category: gCategory,
          subset: gSubset,
          sort: gSort,
          offset,
          limit: 60,
          refresh: Boolean(opts.refresh),
        });
        setGItems((prev) => (reset ? res.items : [...prev, ...res.items]));
        setGTotal(res.total);
        setGCatalogTotal(res.totalCatalog);
        setGThaiCount(res.thaiCount);
        setGHasMore(res.hasMore);
        preloadGooglePreviewBatch(res.items.map((item) => item.family));
      } catch (err) {
        setGError(err instanceof Error ? err.message : 'ไม่สามารถโหลดคลัง Google Fonts ได้');
      } finally {
        setGLoading(false);
        setGLoadingMore(false);
      }
    },
    [gSearch, gCategory, gSubset, gSort, gItems.length]
  );

  useEffect(() => {
    if (!open || tab !== 'google') return;
    const timer = setTimeout(() => {
      void fetchGoogleCatalog({ reset: true });
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, gSearch, gCategory, gSubset, gSort]);

  const savedGoogleSet = useMemo(() => {
    return new Set(fonts.map((f) => f.family.toLowerCase()));
  }, [fonts]);

  const applyFontToCanvas = async (family: string, variants?: string[]) => {
    const c = controllerRef.current;
    if (!c) return;
    setApplyingFamily(family);
    try {
      await ensureFontLoaded(family, { variants, fontsRegistry: fonts });
      const canvas = c.getCanvas();
      const active = canvas?.getActiveObject();
      const isTextSelected = active && String(active.type || '').toLowerCase().includes('text');
      if (isTextSelected) {
        c.updateSelectedProp({ fontFamily: family });
      } else {
        await c.addText('heading');
        c.updateSelectedProp({ fontFamily: family });
      }
      if (canvas) {
        refreshCanvasFonts(canvas, [family]);
      }
      closeFontPicker();
    } finally {
      setApplyingFamily(null);
    }
  };

  const handleBookmarkGoogleFont = async (item: GoogleFontMeta) => {
    await importFontUrl({
      family: item.family,
      source: 'google',
      category: item.category,
      variants: item.variants,
      subsets: item.subsets,
      scope: 'personal',
    });
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFamily = impFamily.trim();
    if (!cleanFamily) {
      notify('กรุณาระบุชื่อฟอนต์ (Font Family)', 'info');
      return;
    }
    setImpBusy(true);
    try {
      let created: DesignFont | null = null;
      if (importMethod === 'upload') {
        if (!impFile) {
          notify('กรุณาเลือกไฟล์ฟอนต์ (.ttf, .otf, .woff, .woff2)', 'info');
          setImpBusy(false);
          return;
        }
        created = await uploadFont({
          file: impFile,
          family: cleanFamily,
          weight: impWeight,
          style: impStyle,
          category: impCategory,
          scope: impScope,
        });
      } else if (importMethod === 'url') {
        if (!impUrl.trim()) {
          notify('กรุณากรอก URL ของไฟล์ฟอนต์', 'info');
          setImpBusy(false);
          return;
        }
        created = await importFontUrl({
          family: cleanFamily,
          source: 'url',
          fileUrl: impUrl.trim(),
          weight: impWeight,
          style: impStyle,
          category: impCategory,
          scope: impScope,
        });
      } else {
        if (!impUrl.trim()) {
          notify('กรุณากรอก URL ของ CSS Stylesheet', 'info');
          setImpBusy(false);
          return;
        }
        created = await importFontUrl({
          family: cleanFamily,
          source: 'stylesheet',
          stylesheetUrl: impUrl.trim(),
          weight: impWeight,
          style: impStyle,
          category: impCategory,
          scope: impScope,
        });
      }

      if (created) {
        setImpFile(null);
        setImpFamily('');
        setImpUrl('');
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } finally {
      setImpBusy(false);
    }
  };

  if (!open) return null;

  const currentFont = selectedProps?.fontFamily || '';
  const qLocal = localSearch.trim().toLowerCase();
  const filteredSavedFonts = fonts.filter(
    (f) => !qLocal || f.family.toLowerCase().includes(qLocal) || f.category.toLowerCase().includes(qLocal)
  );
  const filteredBuiltin = BUILTIN_FONTS.filter(
    (f) => !qLocal || f.family.toLowerCase().includes(qLocal) || f.label.toLowerCase().includes(qLocal)
  );

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 sm:p-5">
      <div className="w-full max-w-4xl h-[min(86vh,760px)] rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden text-zinc-900 dark:text-zinc-100">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
              <Type className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold truncate">คลังฟอนต์ Google Fonts และนำเข้าฟอนต์ภายนอก</h2>
              <p className="text-[11px] text-zinc-500 truncate tabular-nums">
                {gCatalogTotal > 0 ? `${gCatalogTotal.toLocaleString()} ฟอนต์จาก Google Fonts (${gThaiCount} ฟอนต์ภาษาไทย)` : 'รองรับ Google Fonts ทั้งหมด และไฟล์ .ttf / .otf / .woff / .woff2 / URL'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeFontPicker}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            title="ปิด"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs + Specimen Preview Input */}
        <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setTab('google')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'google'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Google Fonts ทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'all'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              ฟอนต์ที่บันทึก & ระบบ ({fonts.length + BUILTIN_FONTS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'import'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              นำเข้าฟอนต์ภายนอก
            </button>
          </div>

          <input
            type="text"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            placeholder="พิมพ์ข้อความทดสอบตัวอย่างฟอนต์..."
            className="flex-1 min-w-[200px] max-w-xs px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 focus:outline-none focus:border-zinc-400"
          />
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* TAB 1: All Google Fonts */}
          {tab === 'google' && (
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Filter Bar */}
              <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2 shrink-0">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={gSearch}
                    onChange={(e) => setGSearch(e.target.value)}
                    placeholder="ค้นหาชื่อฟอนต์ เช่น Noto, Sarabun, Prompt, Inter, Roboto..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  {[
                    { id: '', label: 'ทั้งหมด' },
                    { id: 'thai', label: 'ภาษาไทย' },
                    { id: 'latin', label: 'Latin' },
                  ].map((s) => (
                    <button
                      key={s.id || 'all'}
                      type="button"
                      onClick={() => setGSubset(s.id as '' | 'thai' | 'latin')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                        gSubset === s.id
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <select
                  value={gCategory}
                  onChange={(e) => setGCategory(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                >
                  {GOOGLE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>

                <select
                  value={gSort}
                  onChange={(e) => setGSort(e.target.value as 'popularity' | 'alpha' | 'thai_first')}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                >
                  <option value="popularity">เรียงตามความนิยม</option>
                  <option value="thai_first">ฟอนต์ไทยขึ้นก่อน</option>
                  <option value="alpha">เรียงตามตัวอักษร A-Z</option>
                </select>

                <button
                  type="button"
                  onClick={() => void fetchGoogleCatalog({ reset: true, refresh: true })}
                  disabled={gLoading}
                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40"
                  title="อัปเดตรายชื่อ Google Fonts ล่าสุด"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Font Catalog List */}
              <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-2">
                {gLoading && gItems.length === 0 ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-zinc-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    กำลังโหลดรายชื่อฟอนต์ทั้งหมดจาก Google Fonts...
                  </div>
                ) : gError ? (
                  <div className="p-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
                    <span>{gError}</span>
                    <button
                      type="button"
                      onClick={() => void fetchGoogleCatalog({ reset: true })}
                      className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px]"
                    >
                      ลองใหม่
                    </button>
                  </div>
                ) : gItems.length === 0 ? (
                  <div className="py-16 text-center text-xs text-zinc-500">
                    ไม่พบฟอนต์ที่ตรงกับคำค้นหา "{gSearch}"
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 pb-1 tabular-nums">
                      <span>แสดง {gItems.length.toLocaleString()} จาก {gTotal.toLocaleString()} ฟอนต์ที่ตรงเงื่อนไข</span>
                      <span>คลิกที่แถวเพื่อใช้งานกับข้อความทันที</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {gItems.map((item) => {
                        const isActive = currentFont.toLowerCase() === item.family.toLowerCase();
                        const isBookmarked = savedGoogleSet.has(item.family.toLowerCase());
                        const isBusy = applyingFamily === item.family;
                        return (
                          <div
                            key={item.family}
                            className={`group rounded-lg border p-3 transition-colors flex flex-col justify-between gap-2 ${
                              isActive
                                ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900/70'
                                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 bg-white dark:bg-zinc-950'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => void applyFontToCanvas(item.family, item.variants)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-semibold truncate">{item.family}</span>
                                  {item.hasThai && (
                                    <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[9px] font-medium text-zinc-700 dark:text-zinc-300 shrink-0">
                                      TH
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-zinc-500 tabular-nums">
                                  {item.category} • {item.variants.length} น้ำหนัก
                                </div>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleBookmarkGoogleFont(item)}
                                  className={`p-1.5 rounded-md border text-xs transition-colors ${
                                    isBookmarked
                                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300'
                                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                                  }`}
                                  title={isBookmarked ? 'บันทึกไว้ในรายการโปรดแล้ว' : 'บันทึกไว้ใช้ด่วน'}
                                >
                                  <Bookmark className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void applyFontToCanvas(item.family, item.variants)}
                                  disabled={isBusy}
                                  className="px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-medium whitespace-nowrap hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : isActive ? (
                                    <Check className="w-3 h-3" />
                                  ) : null}
                                  {isActive ? 'ใช้อยู่' : 'ใช้งาน'}
                                </button>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => void applyFontToCanvas(item.family, item.variants)}
                              className="text-left text-base leading-snug text-zinc-800 dark:text-zinc-200 truncate pt-1 border-t border-zinc-100 dark:border-zinc-900"
                              style={{ fontFamily: `"${item.family}", "Anuphan", sans-serif` }}
                            >
                              {sampleText || item.family}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {gHasMore && (
                      <div className="pt-3 flex justify-center">
                        <button
                          type="button"
                          onClick={() => void fetchGoogleCatalog({ reset: false, offset: gItems.length })}
                          disabled={gLoadingMore}
                          className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-2"
                        >
                          {gLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          โหลดเพิ่มอีก ({Math.min(60, gTotal - gItems.length)} ฟอนต์)
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Saved, Uploaded & System Fonts */}
          {tab === 'all' && (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 shrink-0">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    placeholder="กรองฟอนต์ที่บันทึกไว้และฟอนต์ระบบ..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setTab('import')}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  นำเข้าฟอนต์เพิ่ม
                </button>
              </div>

              <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
                {/* Custom Uploaded / External / Bookmarked Fonts */}
                <section className="space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                    ฟอนต์ที่นำเข้าและบันทึกไว้ ({filteredSavedFonts.length})
                  </div>
                  {filteredSavedFonts.length === 0 ? (
                    <div className="p-4 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 flex items-center justify-between gap-3">
                      <span>ยังไม่มีฟอนต์ที่นำเข้าหรือบันทึกไว้</span>
                      <button
                        type="button"
                        onClick={() => setTab('import')}
                        className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        + นำเข้าฟอนต์ภายนอก
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {filteredSavedFonts.map((f) => {
                        const isActive = currentFont.toLowerCase() === f.family.toLowerCase();
                        const canDelete =
                          f.scope === 'organization'
                            ? permissions.manageTemplates || f.ownerId === user?.username
                            : f.ownerId === user?.username || user?.role === 'admin';
                        const sourceLabel =
                          f.source === 'upload'
                            ? 'อัปโหลด'
                            : f.source === 'url'
                              ? 'URL ฟอนต์'
                              : f.source === 'stylesheet'
                                ? 'CSS URL'
                                : 'Google Fonts';
                        return (
                          <div
                            key={f.id}
                            className={`rounded-lg border p-3 flex flex-col gap-1.5 ${
                              isActive
                                ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900/70'
                                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{f.family}</div>
                                <div className="text-[10px] text-zinc-500">
                                  {sourceLabel} · {f.scope === 'organization' ? 'กลางองค์กร' : 'ส่วนตัว'} · W{f.weight}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteFont(f.id)}
                                    className="p-1.5 rounded border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-red-500"
                                    title="ลบฟอนต์"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void applyFontToCanvas(f.family, f.variants)}
                                  className="px-2.5 py-1 rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-medium whitespace-nowrap"
                                >
                                  {isActive ? 'ใช้อยู่' : 'ใช้งาน'}
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void applyFontToCanvas(f.family, f.variants)}
                              className="text-left text-base truncate pt-1 border-t border-zinc-100 dark:border-zinc-900"
                              style={{ fontFamily: `"${f.family}", "Anuphan", sans-serif` }}
                            >
                              {sampleText || f.family}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Built-in Curated Fonts */}
                <section className="space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                    ฟอนต์มาตรฐานและฟอนต์ราชการ ({filteredBuiltin.length})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {filteredBuiltin.map((bf) => {
                      const isActive = currentFont.toLowerCase() === bf.family.toLowerCase();
                      return (
                        <button
                          key={bf.family}
                          type="button"
                          onClick={() => void applyFontToCanvas(bf.family)}
                          className={`rounded-lg border p-3 text-left transition-colors flex flex-col gap-1 ${
                            isActive
                              ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900/70'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="text-xs font-semibold">{bf.label}</span>
                            <span className="text-[10px] text-zinc-400">{bf.lang} · {bf.category}</span>
                          </div>
                          <div
                            className="text-base text-zinc-800 dark:text-zinc-200 truncate w-full"
                            style={{ fontFamily: `"${bf.family}", sans-serif` }}
                          >
                            {sampleText}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 3: External Font Import */}
          {tab === 'import' && (
            <div className="flex-1 overflow-y-auto studio-scroll p-4 sm:p-5 space-y-5">
              <form onSubmit={(e) => void handleImportSubmit(e)} className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-4 bg-zinc-50/50 dark:bg-zinc-900/30">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-semibold">นำเข้าฟอนต์จากภายนอก (บันทึกลงระบบถาวร)</div>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setImportMethod('upload')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        importMethod === 'upload'
                          ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                      อัปโหลดไฟล์
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMethod('url')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        importMethod === 'url'
                          ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Link2 className="w-3 h-3" />
                      URL ไฟล์ฟอนต์
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMethod('stylesheet')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        importMethod === 'stylesheet'
                          ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      <FileCode2 className="w-3 h-3" />
                      CSS Stylesheet URL
                    </button>
                  </div>
                </div>

                {importMethod === 'upload' ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-5 text-center cursor-pointer hover:border-zinc-900 dark:hover:border-zinc-100 transition-colors bg-white dark:bg-zinc-950"
                  >
                    <Upload className="w-5 h-5 mx-auto mb-1.5 text-zinc-400" />
                    <div className="text-xs font-medium">
                      {impFile ? `ไฟล์ที่เลือก: ${impFile.name} (${Math.round(impFile.size / 1024)} KB)` : 'คลิกเพื่อเลือกไฟล์ฟอนต์จากเครื่อง'}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">รองรับ .ttf, .otf, .woff, .woff2 สูงสุด 10 MB</div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".ttf,.otf,.woff,.woff2"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setImpFile(f);
                        if (f && !impFamily.trim()) {
                          setImpFamily(f.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_-]+/g, ' ').trim());
                        }
                      }}
                    />
                  </div>
                ) : (
                  <label className="block text-[11px] text-zinc-500 space-y-1">
                    <span>
                      {importMethod === 'url'
                        ? 'ลิงก์ไฟล์ฟอนต์โดยตรง (.woff2, .woff, .ttf, .otf)'
                        : 'ลิงก์ CSS Stylesheet (เช่น CDN CSS หรือ Google Fonts CSS2 URL)'}
                    </span>
                    <input
                      type="url"
                      value={impUrl}
                      onChange={(e) => setImpUrl(e.target.value)}
                      placeholder={
                        importMethod === 'url'
                          ? 'https://example.com/fonts/MyCustomFont.woff2'
                          : 'https://cdn.example.com/fonts/custom-family.css'
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <label className="sm:col-span-2 text-[11px] text-zinc-500 space-y-1">
                    <span>ชื่อ Font Family *</span>
                    <input
                      type="text"
                      required
                      value={impFamily}
                      onChange={(e) => setImpFamily(e.target.value)}
                      placeholder="เช่น FC Minimal หรือ MyBrandSans"
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="text-[11px] text-zinc-500 space-y-1">
                    <span>น้ำหนัก (Weight)</span>
                    <select
                      value={impWeight}
                      onChange={(e) => setImpWeight(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="300">Light (300)</option>
                      <option value="400">Regular (400)</option>
                      <option value="500">Medium (500)</option>
                      <option value="600">SemiBold (600)</option>
                      <option value="700">Bold (700)</option>
                      <option value="800">ExtraBold (800)</option>
                    </select>
                  </label>
                  <label className="text-[11px] text-zinc-500 space-y-1">
                    <span>สไตล์</span>
                    <select
                      value={impStyle}
                      onChange={(e) => setImpStyle(e.target.value as 'normal' | 'italic')}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="normal">ปกติ (Normal)</option>
                      <option value="italic">เอียง (Italic)</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <select
                      value={impCategory}
                      onChange={(e) => setImpCategory(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                    >
                      <option value="Sans Serif">Sans Serif</option>
                      <option value="Serif">Serif</option>
                      <option value="Display">Display</option>
                      <option value="Handwriting">Handwriting</option>
                      <option value="Monospace">Monospace</option>
                    </select>
                    <select
                      value={impScope}
                      onChange={(e) => setImpScope(e.target.value as TemplateScope)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                    >
                      <option value="personal">ฟอนต์ส่วนตัว</option>
                      {permissions.manageTemplates && <option value="organization">ฟอนต์กลางองค์กร</option>}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={impBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    {impBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    บันทึกและนำเข้าฟอนต์
                  </button>
                </div>
              </form>

              {/* Imported fonts list */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                  ฟอนต์ที่นำเข้าแล้ว ({fonts.length})
                </div>
                {fonts.length === 0 ? (
                  <div className="text-xs text-zinc-400 py-4 text-center">ยังไม่มีฟอนต์ที่นำเข้าในระบบ</div>
                ) : (
                  <div className="space-y-1.5">
                    {fonts.map((f) => {
                      const canDelete =
                        f.scope === 'organization'
                          ? permissions.manageTemplates || f.ownerId === user?.username
                          : f.ownerId === user?.username || user?.role === 'admin';
                      return (
                        <div
                          key={f.id}
                          className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 bg-white dark:bg-zinc-950"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold truncate">{f.family}</span>
                              <span className="text-[10px] text-zinc-400">
                                {f.source} · {f.scope === 'organization' ? 'องค์กร' : 'ส่วนตัว'}
                              </span>
                            </div>
                            <div
                              className="text-sm text-zinc-700 dark:text-zinc-300 truncate mt-0.5"
                              style={{ fontFamily: `"${f.family}", sans-serif` }}
                            >
                              {sampleText}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void applyFontToCanvas(f.family, f.variants)}
                              className="px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-medium whitespace-nowrap"
                            >
                              ใช้งาน
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void deleteFont(f.id)}
                                className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-red-500"
                                title="ลบฟอนต์"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
