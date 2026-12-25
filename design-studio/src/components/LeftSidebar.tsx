import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutTemplate,
  Shapes,
  Type,
  Upload,
  Image as ImageIcon,
  Palette,
  FolderOpen,
  Sparkles,
  Search,
  Trash2,
  Plus,
  LayoutGrid,
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyStart,
  X,
  Briefcase,
  FileCode2,
  AlertTriangle,
  CheckCircle2,
  Bookmark,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  BUILTIN_FONTS,
  COLOR_SWATCHES,
  ELEMENT_CATEGORIES,
  ELEMENT_LIBRARY,
  GRADIENT_PRESETS,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_THAI,
  normalizeTemplateCategory,
} from '../lib/constants';
import { SERIALIZE_PROPS } from '../lib/canvasHelpers';
import { readFileAsText } from '../lib/importEngine';
import { designApi } from '../lib/api';
import type { AiLayoutElement, AiPalette, LeftPanelTab, TemplateScope } from '../types';
import type { CanvasController } from './CanvasStage';

interface LeftSidebarProps {
  controllerRef: React.RefObject<CanvasController | null>;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

const RAIL_ITEMS: Array<{ id: LeftPanelTab; label: string; icon: React.ReactNode }> = [
  { id: 'templates', label: 'เทมเพลต', icon: <LayoutTemplate className="w-4 h-4" /> },
  { id: 'elements', label: 'องค์ประกอบ', icon: <Shapes className="w-4 h-4" /> },
  { id: 'text', label: 'ข้อความ', icon: <Type className="w-4 h-4" /> },
  { id: 'uploads', label: 'อัปโหลด', icon: <Upload className="w-4 h-4" /> },
  { id: 'photos', label: 'คลังภาพ', icon: <ImageIcon className="w-4 h-4" /> },
  { id: 'background', label: 'พื้นหลัง', icon: <Palette className="w-4 h-4" /> },
  { id: 'brand', label: 'แบรนด์คิท', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'projects', label: 'โปรเจกต์', icon: <FolderOpen className="w-4 h-4" /> },
  { id: 'ai', label: 'AI ช่วยออกแบบ', icon: <Sparkles className="w-4 h-4" /> },
];

const STOCK_PHOTOS = [
  { name: 'Abstract Blue Geometric', url: '/design-app/stock/abstract-blue.jpg' },
  { name: 'Modern City Minimal', url: '/design-app/stock/modern-city.jpg' },
  { name: 'Clean Desk Flatlay', url: '/design-app/stock/desk-flatlay.jpg' },
  { name: 'Warm Poster Background', url: '/design-app/stock/warm-poster.jpg' },
  { name: 'ตราครุฑราชการ', url: '/garuda-authentic-clean.png' },
  { name: 'โลโก้ ปภ.', url: '/ddpm-logo.svg' },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  controllerRef,
  drawerOpen,
  onCloseDrawer,
}) => {
  const leftTab = useStudioStore((s) => s.leftTab);
  const setLeftTab = useStudioStore((s) => s.setLeftTab);
  const templates = useStudioStore((s) => s.templates);
  const assets = useStudioStore((s) => s.assets);
  const projects = useStudioStore((s) => s.projects);
  const pages = useStudioStore((s) => s.pages);
  const activePageIndex = useStudioStore((s) => s.activePageIndex);
  const activeProject = useStudioStore((s) => s.activeProject);
  const brandKits = useStudioStore((s) => s.brandKits);
  const aiStatus = useStudioStore((s) => s.aiStatus);
  const uploadAsset = useStudioStore((s) => s.uploadAsset);
  const deleteAsset = useStudioStore((s) => s.deleteAsset);
  const openProject = useStudioStore((s) => s.openProject);
  const customFonts = useStudioStore((s) => s.customFonts);
  const addCustomFont = useStudioStore((s) => s.addCustomFont);
  const createBrandKit = useStudioStore((s) => s.createBrandKit);
  const updateBrandKit = useStudioStore((s) => s.updateBrandKit);
  const deleteBrandKit = useStudioStore((s) => s.deleteBrandKit);
  const notify = useStudioStore((s) => s.notify);
  const permissions = useStudioStore((s) => s.permissions);

  const [tplSearch, setTplSearch] = useState('');
  const [tplCat, setTplCat] = useState('All');
  const [tplScope, setTplScope] = useState<'all' | TemplateScope>('all');
  const [elSearch, setElSearch] = useState('');
  const [elCat, setElCat] = useState('ทั้งหมด');
  const [svgPasteOpen, setSvgPasteOpen] = useState(false);
  const [svgCode, setSvgCode] = useState('');
  const [bgHex, setBgHex] = useState('#ffffff');
  const [gradStart, setGradStart] = useState('#0f172a');
  const [gradEnd, setGradEnd] = useState('#1e3a8a');
  const [gradAngle, setGradAngle] = useState(135);

  const [fontName, setFontName] = useState('');
  const [fontUrl, setFontUrl] = useState('');
  const fontFileRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const svgFileRef = useRef<HTMLInputElement>(null);

  // Brand Kit UI state
  const [newKitName, setNewKitName] = useState('');
  const [newKitScope, setNewKitScope] = useState<TemplateScope>('personal');
  const [newBrandColor, setNewBrandColor] = useState('#1d4ed8');
  const [selectedBrandFont, setSelectedBrandFont] = useState('Anuphan');

  // AI assistant state
  const [aiMode, setAiMode] = useState<'layout' | 'palette' | 'copy' | 'infographic' | 'svg_background' | 'critique'>('layout');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<{
    title?: string;
    background?: string;
    rationale?: string;
    elements?: AiLayoutElement[];
    palettes?: AiPalette[];
    headlines?: string[];
    subheadings?: string[];
    body?: string;
    cta?: string;
    stats?: Array<{ label: string; value: string; delta?: string; color?: string }>;
    svg?: string;
    name?: string;
    description?: string;
    score?: number;
    strengths?: string[];
    improvements?: string[];
  } | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return templates.filter((t) => {
      const norm = normalizeTemplateCategory(t.category);
      if (tplCat !== 'All' && norm !== tplCat && t.category !== tplCat) return false;
      if (tplScope === 'personal' && (t.scope || 'organization') !== 'personal') return false;
      if (tplScope === 'organization' && (t.scope || 'organization') !== 'organization') return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [templates, tplSearch, tplCat, tplScope]);

  const filteredElements = useMemo(() => {
    const q = elSearch.trim().toLowerCase();
    return ELEMENT_LIBRARY.filter((e) => {
      if (elCat !== 'ทั้งหมด' && e.category !== elCat) return false;
      if (q && !e.label.toLowerCase().includes(q) && !e.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [elSearch, elCat]);

  const setDragData = (e: React.DragEvent, payload: any) => {
    e.dataTransfer.setData('application/x-edms-design', JSON.stringify(payload));
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      await uploadAsset(file);
    }
  };

  const registerFontFromUrl = async () => {
    const fam = fontName.trim();
    const url = fontUrl.trim();
    if (!fam || !url) {
      notify('กรุณากรอกชื่อฟอนต์และลิงก์ไฟล์ฟอนต์ (.woff2/.ttf)', 'info');
      return;
    }
    try {
      const face = new FontFace(fam, `url(${url})`);
      await face.load();
      document.fonts.add(face);
      addCustomFont({ family: fam, url });
      setFontName('');
      setFontUrl('');
      notify(`ลงทะเบียนฟอนต์ "${fam}" แล้ว`, 'success');
    } catch {
      notify('ไม่สามารถโหลดไฟล์ฟอนต์จากลิงก์นี้ได้', 'error');
    }
  };

  const registerFontFromFile = async (file: File | null) => {
    if (!file) return;
    const fam = fontName.trim() || file.name.replace(/\.(ttf|otf|woff2?)$/i, '');
    try {
      const buf = await file.arrayBuffer();
      const face = new FontFace(fam, buf);
      await face.load();
      document.fonts.add(face);
      addCustomFont({ family: fam });
      setFontName('');
      notify(`โหลดฟอนต์ "${fam}" เรียบร้อยแล้ว`, 'success');
    } catch {
      notify('ไฟล์ฟอนต์ไม่ถูกต้องหรือไม่รองรับ', 'error');
    }
  };

  const runAiSuggest = async () => {
    if (!aiPrompt.trim() && aiMode !== 'critique') {
      setAiError('กรุณาพิมพ์รายละเอียดงานออกแบบที่ต้องการ');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const curPage = pages[activePageIndex];
      const objectsSummary = (curPage?.objects || [])
        .slice(0, 30)
        .map((o: any) => ({
          type: o.type,
          text: o.text ? String(o.text).slice(0, 40) : undefined,
          left: Math.round(Number(o.left || 0)),
          top: Math.round(Number(o.top || 0)),
        }));
      const res = await designApi.aiSuggest({
        mode: aiMode,
        prompt: aiPrompt.trim() || 'วิเคราะห์และแนะนำการปรับปรุงเลย์เอาต์ปัจจุบัน',
        width: activeProject?.width || 1080,
        height: activeProject?.height || 1080,
        objectsSummary,
      });
      setAiResult(res.result);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อบริการ AI ได้');
    } finally {
      setAiLoading(false);
    }
  };

  const closeDrawerOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onCloseDrawer();
    }
  };

  return (
    <>
      {drawerOpen && (
        <div
          onClick={onCloseDrawer}
          className="fixed inset-0 top-12 sm:top-14 z-40 bg-black/40 md:hidden"
        />
      )}
      <div
        className={`${
          drawerOpen
            ? 'fixed top-12 sm:top-14 bottom-0 left-0 z-50 flex shadow-2xl max-w-full'
            : 'hidden md:flex md:h-full'
        } shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950`}
      >
        {/* Icon Rail */}
        <nav className="w-[58px] sm:w-[62px] shrink-0 border-r border-zinc-200 dark:border-zinc-800 flex flex-col items-center py-2 gap-1 overflow-y-auto studio-scroll">
          {RAIL_ITEMS.map((item) => {
            const active = leftTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLeftTab(item.id)}
                className={`w-11 sm:w-12 py-2 rounded-lg flex flex-col items-center gap-1 transition-colors ${
                  active
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
                title={item.label}
              >
                {item.icon}
                <span className="text-[9px] font-medium leading-none truncate max-w-full px-0.5">
                  {item.id === 'ai' ? 'AI' : item.label.slice(0, 6)}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Drawer Content */}
        <div className="w-[min(17rem,calc(100vw-58px))] md:w-[272px] flex flex-col h-full min-h-0">
          <div className="h-10 px-3 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {RAIL_ITEMS.find((i) => i.id === leftTab)?.label}
            </span>
            <button
              type="button"
              onClick={onCloseDrawer}
              className="md:hidden p-1 rounded text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-3">
          {/* Templates */}
          {leftTab === 'templates' && (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tplSearch}
                  onChange={(e) => setTplSearch(e.target.value)}
                  placeholder="ค้นหาเทมเพลต..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10px]">
                {[
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'organization', label: 'องค์กร' },
                  { id: 'personal', label: 'ส่วนตัว' },
                ].map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setTplScope(sc.id as any)}
                    className={`py-1 rounded border font-medium ${
                      tplScope === sc.id
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
              <select
                value={tplCat}
                onChange={(e) => setTplCat(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
              >
                <option value="All">ทุกหมวดหมู่ (14 ประเภท)</option>
                {TEMPLATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {TEMPLATE_CATEGORY_THAI[c] || c}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                {filteredTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const pg = tpl.pages?.[0];
                      if (pg) {
                        void controllerRef.current?.applyTemplatePage(pg.background || tpl.background, pg.objects || []);
                        closeDrawerOnMobile();
                      }
                    }}
                    className="group rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden text-left hover:border-zinc-900 dark:hover:border-zinc-100 transition-colors"
                    title="คลิกเพื่อใช้เทมเพลตนี้กับหน้าปัจจุบัน"
                  >
                    <div
                      className="aspect-[4/3] flex items-center justify-center p-1.5 text-center relative"
                      style={{ background: tpl.background || '#f4f4f5' }}
                    >
                      {tpl.thumbnail ? (
                        <img src={tpl.thumbnail} alt={tpl.name} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-[9px] font-medium bg-white/85 text-zinc-800 px-1.5 py-0.5 rounded line-clamp-2">
                          {tpl.name}
                        </span>
                      )}
                      {tpl.scope === 'personal' && (
                        <span className="absolute top-1 right-1 px-1 py-0.5 rounded text-[8px] font-medium bg-zinc-900/80 text-white">
                          ส่วนตัว
                        </span>
                      )}
                    </div>
                    <div className="px-1.5 py-1 text-[10px] truncate text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-950">
                      {tpl.name}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Elements */}
          {leftTab === 'elements' && (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={elSearch}
                  onChange={(e) => setElSearch(e.target.value)}
                  placeholder="ค้นหารูปทรง ไอคอน กราฟ QR..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 focus:outline-none"
                />
              </div>
              <select
                value={elCat}
                onChange={(e) => setElCat(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
              >
                {ELEMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSvgPasteOpen((v) => !v)}
                className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-[11px] font-medium flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                แทรก Custom SVG (วางโค้ด / อัปโหลดไฟล์)
              </button>

              {svgPasteOpen && (
                <div className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-2">
                  <textarea
                    rows={3}
                    value={svgCode}
                    onChange={(e) => setSvgCode(e.target.value)}
                    placeholder="<svg xmlns='...' viewBox='0 0 100 100'>...</svg>"
                    className="w-full px-2 py-1.5 text-[11px] font-mono rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 resize-none"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!svgCode.trim()) return;
                        void controllerRef.current?.addCustomSvg(svgCode, 'Custom SVG');
                        setSvgCode('');
                        setSvgPasteOpen(false);
                      }}
                      className="flex-1 py-1 text-[11px] font-medium rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    >
                      แทรกโค้ด SVG
                    </button>
                    <button
                      type="button"
                      onClick={() => svgFileRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                    >
                      เลือกไฟล์
                    </button>
                    <input
                      ref={svgFileRef}
                      type="file"
                      accept=".svg,image/svg+xml"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const txt = await readFileAsText(f);
                        await controllerRef.current?.addCustomSvg(txt, f.name.replace(/\.svg$/i, ''));
                        setSvgPasteOpen(false);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              )}

              <p className="text-[10px] text-zinc-400">คลิกหรือลากวางลงบนแคนวาส</p>
              <div className="grid grid-cols-2 gap-2">
                {filteredElements.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    draggable
                    onDragStart={(e) => setDragData(e, { type: 'element', def })}
                    onClick={() => {
                      void controllerRef.current?.addElement(def);
                      closeDrawerOnMobile();
                    }}
                    className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 hover:border-zinc-900 dark:hover:border-zinc-100 transition-colors flex flex-col items-center gap-1.5"
                  >
                    {def.svg ? (
                      <div
                        className="w-10 h-10 flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full"
                        dangerouslySetInnerHTML={{ __html: def.svg }}
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 border border-zinc-400/50 ${
                          def.kind === 'circle' || def.kind === 'frameCircle'
                            ? 'rounded-full'
                            : def.kind === 'roundRect'
                              ? 'rounded-lg'
                              : def.kind === 'line' || def.kind === 'dashedLine'
                                ? 'h-0.5 mt-4 mb-3 border-t-2 border-zinc-800 dark:border-zinc-200'
                                : 'rounded-sm'
                        }`}
                        style={{
                          background:
                            def.kind === 'frameRect' || def.kind === 'frameCircle' || def.kind === 'line' || def.kind === 'dashedLine'
                              ? 'transparent'
                              : def.fill || '#3f3f46',
                        }}
                      />
                    )}
                    <span className="text-[10px] font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-full">
                      {def.label}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Text */}
          {leftTab === 'text' && (
            <div className="space-y-3">
              <div className="space-y-2">
                {[
                  { kind: 'heading' as const, label: 'เพิ่มหัวข้อหลัก', cls: 'text-base font-bold' },
                  { kind: 'subheading' as const, label: 'เพิ่มหัวข้อรอง', cls: 'text-sm font-semibold' },
                  { kind: 'body' as const, label: 'เพิ่มข้อความเนื้อหา', cls: 'text-xs font-normal' },
                  { kind: 'official' as const, label: 'หัวข้อราชการ (TH Sarabun New)', cls: 'text-xs font-medium' },
                ].map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => setDragData(e, { type: 'text', kind: item.kind })}
                    onClick={() => {
                      void controllerRef.current?.addText(item.kind);
                      closeDrawerOnMobile();
                    }}
                    className={`w-full px-3 py-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:border-zinc-900 dark:hover:border-zinc-100 text-left text-zinc-900 dark:text-zinc-100 transition-colors ${item.cls}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">นำเข้าฟอนต์เพิ่มเติม</div>
                <input
                  type="text"
                  value={fontName}
                  onChange={(e) => setFontName(e.target.value)}
                  placeholder="ชื่อฟอนต์ เช่น MyCustomThai"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                />
                <input
                  type="url"
                  value={fontUrl}
                  onChange={(e) => setFontUrl(e.target.value)}
                  placeholder="URL ไฟล์ .woff2 / .ttf"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void registerFontFromUrl()}
                    className="flex-1 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  >
                    โหลดจาก URL
                  </button>
                  <button
                    type="button"
                    onClick={() => fontFileRef.current?.click()}
                    className="flex-1 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800"
                  >
                    เลือกไฟล์ฟอนต์
                  </button>
                  <input
                    ref={fontFileRef}
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    className="hidden"
                    onChange={(e) => void registerFontFromFile(e.target.files?.[0] || null)}
                  />
                </div>
                {customFonts.length > 0 && (
                  <div className="text-[11px] text-zinc-500 pt-1">
                    ฟอนต์ที่โหลดแล้ว: {customFonts.map((f) => f.family).join(', ')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Uploads */}
          {leftTab === 'uploads' && (
            <div className="space-y-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleUploadFiles(e.dataTransfer.files);
                }}
                className="border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-4 text-center cursor-pointer hover:border-zinc-900 dark:hover:border-zinc-100 transition-colors"
              >
                <Upload className="w-5 h-5 mx-auto mb-1.5 text-zinc-400" />
                <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">อัปโหลดรูปภาพ</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">PNG, JPG, WEBP, SVG สูงสุด 15MB</div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUploadFiles(e.target.files)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {assets.map((a) => (
                  <div
                    key={a.id}
                    className="group relative rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-900"
                  >
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => setDragData(e, { type: 'image', url: a.url, name: a.name })}
                      onClick={() => {
                        void controllerRef.current?.addImageUrl(a.url, a.name);
                        closeDrawerOnMobile();
                      }}
                      className="w-full aspect-square flex items-center justify-center p-1"
                      title={a.name}
                    >
                      <img src={a.url} alt={a.name} className="max-w-full max-h-full object-contain" />
                    </button>
                    <div className="px-1.5 py-1 text-[10px] truncate text-zinc-600 dark:text-zinc-400 border-t border-zinc-100 dark:border-zinc-800" title={a.name}>
                      {a.name}
                    </div>
                    {permissions.delete && (
                      <button
                        type="button"
                        onClick={() => void deleteAsset(a.id)}
                        className="absolute top-1 right-1 p-1 rounded bg-white/90 dark:bg-zinc-950/90 text-zinc-500 hover:text-red-500 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                        title="ลบสื่อ"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
                {assets.length === 0 && (
                  <div className="col-span-2 text-center py-6 text-[11px] text-zinc-400">ยังไม่มีไฟล์ที่อัปโหลด</div>
                )}
              </div>
            </div>
          )}

          {/* Stock Photos */}
          {leftTab === 'photos' && (
            <div className="grid grid-cols-2 gap-2">
              {STOCK_PHOTOS.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  draggable
                  onDragStart={(e) => setDragData(e, { type: 'image', url: p.url, name: p.name })}
                  onClick={() => {
                    void controllerRef.current?.addImageUrl(p.url, p.name);
                    closeDrawerOnMobile();
                  }}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-900 hover:border-zinc-900 dark:hover:border-zinc-100 transition-colors"
                >
                  <div className="aspect-square flex items-center justify-center p-1 bg-zinc-100 dark:bg-zinc-900">
                    <img src={p.url} alt={p.name} className="w-full h-full object-cover rounded-sm" />
                  </div>
                  <div className="px-1.5 py-1 text-[10px] truncate text-zinc-600 dark:text-zinc-400">{p.name}</div>
                </button>
              ))}
            </div>
          )}

          {/* Background */}
          {leftTab === 'background' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">สีพื้นหลังทึบ</div>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="color"
                    value={bgHex}
                    onChange={(e) => {
                      setBgHex(e.target.value);
                      controllerRef.current?.setSolidBackground(e.target.value);
                    }}
                    className="w-8 h-8 rounded cursor-pointer border border-zinc-200 dark:border-zinc-700"
                  />
                  <input
                    type="text"
                    value={bgHex}
                    onChange={(e) => setBgHex(e.target.value)}
                    onBlur={() => /^#[0-9a-fA-F]{6}$/.test(bgHex) && controllerRef.current?.setSolidBackground(bgHex)}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  />
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setBgHex(c);
                        controllerRef.current?.setSolidBackground(c);
                      }}
                      className="h-7 rounded border border-zinc-300/60 dark:border-zinc-700 hover:scale-105 transition-transform"
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">สีไล่ระดับ (Gradient)</div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                    <input type="color" value={gradStart} onChange={(e) => setGradStart(e.target.value)} className="w-6 h-6" />
                    เริ่มต้น
                  </label>
                  <label className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                    <input type="color" value={gradEnd} onChange={(e) => setGradEnd(e.target.value)} className="w-6 h-6" />
                    สิ้นสุด
                  </label>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-zinc-500 mb-1">
                    <span>มุมไล่สี</span>
                    <span className="tabular-nums">{gradAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={gradAngle}
                    onChange={(e) => setGradAngle(Number(e.target.value))}
                    className="studio-range"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.setGradientBackground(gradStart, gradEnd, gradAngle)}
                  className="w-full py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                >
                  ใช้พื้นหลังไล่สี
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  {GRADIENT_PRESETS.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      onClick={() => {
                        setGradStart(g.start);
                        setGradEnd(g.end);
                        setGradAngle(g.angle);
                        controllerRef.current?.setGradientBackground(g.start, g.end, g.angle);
                      }}
                      className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[10px] font-medium text-white shadow-inner flex items-end justify-start px-2 pb-1"
                      style={{ background: `linear-gradient(${g.angle}deg, ${g.start}, ${g.end})` }}
                    >
                      <span className="drop-shadow">{g.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">เปลี่ยนภาพพื้นหลัง (Background Replace)</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {STOCK_PHOTOS.slice(0, 4).map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => void controllerRef.current?.setImageBackground(p.url)}
                      className="h-14 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-100"
                    >
                      <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <label className="w-full py-1.5 px-2.5 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <Upload className="w-3.5 h-3.5" /> อัปโหลดภาพเป็นพื้นหลัง
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const up = await uploadAsset(f);
                      if (up) await controllerRef.current?.setImageBackground(up.url);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Brand Kit */}
          {leftTab === 'brand' && (
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 space-y-2">
                <div className="text-[11px] font-semibold">สร้าง Brand Kit ใหม่</div>
                <input
                  type="text"
                  value={newKitName}
                  onChange={(e) => setNewKitName(e.target.value)}
                  placeholder="ชื่อ Brand เช่น ปภ. โทนหลัก"
                  className="w-full px-2 py-1.5 text-xs rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newKitScope}
                    onChange={(e) => setNewKitScope(e.target.value as TemplateScope)}
                    className="px-2 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                  >
                    <option value="personal">ส่วนตัว</option>
                    {permissions.manageTemplates && <option value="organization">องค์กร</option>}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newKitName.trim()) return;
                      await createBrandKit({
                        name: newKitName.trim(),
                        scope: newKitScope,
                        colors: ['#0f172a', '#1d4ed8', '#f59e0b', '#f8fafc'],
                        palettes: [{ name: 'ชุดสีหลัก', colors: ['#f8fafc', '#0f172a', '#1d4ed8', '#f59e0b'] }],
                        fonts: [{ role: 'heading', family: 'Anuphan' }, { role: 'body', family: 'Sarabun' }],
                      });
                      setNewKitName('');
                    }}
                    className="flex-1 py-1 text-xs font-medium rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  >
                    + สร้าง
                  </button>
                </div>
              </div>

              {brandKits.map((bk) => (
                <div key={bk.id} className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{bk.name}</div>
                      <div className="text-[10px] text-zinc-500">{bk.scope === 'organization' ? 'ชุดแบรนด์องค์กร' : 'ชุดแบรนด์ส่วนตัว'}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteBrandKit(bk.id)}
                      className="p-1 text-zinc-400 hover:text-red-500"
                      title="ลบ Brand Kit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Colors */}
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-1">
                      <span>สีประจำแบรนด์ (คลิกใส่สีพื้น/วัตถุ)</span>
                      <div className="flex items-center gap-1">
                        <input type="color" value={newBrandColor} onChange={(e) => setNewBrandColor(e.target.value)} className="w-4 h-4" />
                        <button
                          type="button"
                          onClick={() =>
                            void updateBrandKit(bk.id, {
                              colors: bk.colors.includes(newBrandColor) ? bk.colors : [...bk.colors, newBrandColor],
                            })
                          }
                          className="text-[10px] font-medium text-zinc-900 dark:text-zinc-100 underline"
                        >
                          + เพิ่ม
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {bk.colors.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            const act = controllerRef.current?.getCanvas()?.getActiveObject();
                            if (act) controllerRef.current?.updateSelectedProp({ fill: c });
                            else controllerRef.current?.setSolidBackground(c);
                          }}
                          className="w-6 h-6 rounded border border-zinc-300 dark:border-zinc-700"
                          style={{ backgroundColor: c }}
                          title={`ใช้สี ${c}`}
                        />
                      ))}
                    </div>
                    {bk.colors.length >= 4 && (
                      <button
                        type="button"
                        onClick={() =>
                          controllerRef.current?.applyPalette({
                            name: bk.name,
                            description: 'Brand Palette',
                            colors: {
                              bg: bk.colors[3] || '#ffffff',
                              surface: '#ffffff',
                              text: bk.colors[0] || '#09090b',
                              muted: '#71717a',
                              accent: bk.colors[1] || '#1d4ed8',
                            },
                          })
                        }
                        className="mt-1.5 w-full py-1 text-[10px] font-medium rounded border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      >
                        ใช้เป็นชุดสีทั้งหน้า
                      </button>
                    )}
                  </div>

                  {/* Fonts */}
                  <div>
                    <div className="text-[10px] text-zinc-500 mb-1">ฟอนต์ประจำแบรนด์</div>
                    <div className="space-y-1">
                      {bk.fonts.map((f, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            const act = controllerRef.current?.getCanvas()?.getActiveObject();
                            if (act && String(act.type || '').toLowerCase().includes('text')) {
                              controllerRef.current?.updateSelectedProp({ fontFamily: f.family });
                            } else {
                              void controllerRef.current?.addText('heading');
                              setTimeout(() => controllerRef.current?.updateSelectedProp({ fontFamily: f.family }), 80);
                            }
                          }}
                          className="w-full px-2 py-1 rounded border border-zinc-200 dark:border-zinc-800 text-left text-[11px] hover:bg-zinc-50 dark:hover:bg-zinc-900 flex justify-between"
                          style={{ fontFamily: f.family }}
                        >
                          <span>{f.family}</span>
                          <span className="text-[10px] text-zinc-400">{f.role}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1 mt-1">
                      <select
                        value={selectedBrandFont}
                        onChange={(e) => setSelectedBrandFont(e.target.value)}
                        className="flex-1 min-w-0 px-1.5 py-1 text-[10px] rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                      >
                        {BUILTIN_FONTS.map((bf) => (
                          <option key={bf.family} value={bf.family}>{bf.family}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          void updateBrandKit(bk.id, {
                            fonts: [...bk.fonts, { role: 'custom', family: selectedBrandFont }],
                          })
                        }
                        className="px-2 py-1 text-[10px] rounded border border-zinc-200 dark:border-zinc-800"
                      >
                        + ฟอนต์
                      </button>
                    </div>
                  </div>

                  {/* Brand Logos */}
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-1">
                      <span>โลโก้และตราสัญลักษณ์</span>
                      <label className="cursor-pointer text-zinc-900 dark:text-zinc-100 underline">
                        + อัปโหลดโลโก้
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const up = await uploadAsset(f);
                            if (up) {
                              await updateBrandKit(bk.id, {
                                logos: [...(bk.logos || []), { id: up.id, name: up.name, url: up.url }],
                              });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(bk.logos || []).map((lg) => (
                        <button
                          key={lg.id}
                          type="button"
                          onClick={() => void controllerRef.current?.addImageUrl(lg.url, lg.name)}
                          className="aspect-square p-1 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center"
                          title={lg.name}
                        >
                          <img src={lg.url} alt={lg.name} className="max-w-full max-h-full object-contain" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Reusable Components */}
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-1">
                      <span>คอมโพเนนต์ใช้ซ้ำ ({bk.components?.length || 0})</span>
                      <button
                        type="button"
                        onClick={() => {
                          const act = controllerRef.current?.getCanvas()?.getActiveObject();
                          if (!act) {
                            notify('กรุณาเลือกวัตถุบนแคนวาสก่อน', 'info');
                            return;
                          }
                          const objJson = act.toObject(SERIALIZE_PROPS);
                          void updateBrandKit(bk.id, {
                            components: [
                              ...(bk.components || []),
                              { id: `cmp_${Date.now().toString(36)}`, name: (act as any).customName || 'Component', objectJson: objJson },
                            ],
                          });
                          notify('บันทึกคอมโพเนนต์ลง Brand Kit แล้ว', 'success');
                        }}
                        className="text-zinc-900 dark:text-zinc-100 underline"
                      >
                        + บันทึกที่เลือก
                      </button>
                    </div>
                    <div className="space-y-1">
                      {(bk.components || []).map((comp) => (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => void controllerRef.current?.insertReusableComponent(comp.objectJson)}
                          className="w-full px-2 py-1 rounded border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-[11px] flex items-center gap-1.5 text-left"
                        >
                          <Bookmark className="w-3 h-3 shrink-0 text-zinc-400" />
                          <span className="truncate">{comp.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Projects quick switcher */}
          {leftTab === 'projects' && (
            <div className="space-y-2">
              {projects
                .filter((p) => !p.isDeleted)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      controllerRef.current?.flushActivePage();
                      void openProject(p.id);
                    }}
                    className={`w-full p-2 rounded-lg border flex items-center gap-2.5 text-left transition-colors ${
                      p.id === activeProject?.id
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-100 dark:bg-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                    }`}
                  >
                    <div className="w-11 h-9 rounded bg-zinc-200 dark:bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {p.thumbnail ? (
                        <img src={p.thumbnail} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[9px] text-zinc-400 tabular-nums">{p.pageCount}P</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{p.name}</div>
                      <div className="text-[10px] text-zinc-500 tabular-nums">
                        {p.width}×{p.height} · {p.pageCount} หน้า
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          )}

          {/* AI Design Assistant */}
          {leftTab === 'ai' && (
            <div className="space-y-3">
              {/* Honest AI Capability Status */}
              {aiStatus && (
                <div className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 space-y-1 text-[10px]">
                  <div className="flex items-center gap-1.5 font-medium">
                    {aiStatus.geminiConfigured ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="text-emerald-700 dark:text-emerald-400">เชื่อมต่อ AI ({aiStatus.geminiModel})</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="text-amber-700 dark:text-amber-300">ยังไม่ตั้งค่า GEMINI_API_KEY</span>
                      </>
                    )}
                  </div>
                  <div className="text-zinc-500">
                    {aiStatus.rasterImageGen.configured
                      ? `สร้างภาพ Raster: ${aiStatus.rasterImageGen.provider}`
                      : 'สร้างภาพ Raster (AI Image): ยังไม่พร้อมใช้งาน (ใช้โหมดเวกเตอร์ SVG หรืออัปโหลดภาพแทน)'}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                {[
                  { id: 'layout' as const, label: 'เลย์เอาต์' },
                  { id: 'palette' as const, label: 'ชุดสี' },
                  { id: 'copy' as const, label: 'ข้อความ' },
                  { id: 'infographic' as const, label: 'อินโฟฯ' },
                  { id: 'svg_background' as const, label: 'พื้น SVG' },
                  { id: 'critique' as const, label: 'ตรวจงาน' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setAiMode(m.id);
                      setAiResult(null);
                      setAiError(null);
                    }}
                    className={`py-1.5 text-[10px] font-medium rounded-md transition-colors ${
                      aiMode === m.id
                        ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm'
                        : 'text-zinc-500'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder={
                  aiMode === 'critique'
                    ? 'ระบุจุดประสงค์ของงาน หรือกดปุ่มเพื่อวิเคราะห์เลย์เอาต์ปัจจุบันทันที'
                    : aiMode === 'infographic'
                      ? 'เช่น สรุปตัวเลขสถิติการป้องกันภัยพิบัติปี 2569'
                      : aiMode === 'svg_background'
                        ? 'เช่น ลวดลายเรขาคณิตสีน้ำเงินทองสำหรับหน้าปก'
                        : 'เช่น โปสเตอร์ประชาสัมพันธ์กิจกรรมองค์กร โทนทันสมัย'
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-200 resize-none"
              />

              <button
                type="button"
                disabled={aiLoading || !permissions.aiAssist}
                onClick={() => void runAiSuggest()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiLoading ? 'กำลังประมวลผล AI...' : aiMode === 'critique' ? 'วิเคราะห์งานออกแบบ' : 'สร้างด้วย AI'}
              </button>

              {aiError && (
                <div className="p-2.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-[11px] text-red-700 dark:text-red-300 leading-relaxed">
                  {aiError}
                </div>
              )}

              {aiResult && aiMode === 'layout' && aiResult.elements && (
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-2">
                  <div className="text-xs font-semibold">{aiResult.title || 'เลย์เอาต์แนะนำ'}</div>
                  {aiResult.rationale && <p className="text-[11px] text-zinc-500">{aiResult.rationale}</p>}
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.insertAiLayout(aiResult.elements!, aiResult.background)}
                    className="w-full inline-flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    แทรกลงแคนวาส ({aiResult.elements.length} วัตถุ)
                  </button>
                </div>
              )}

              {aiResult && aiMode === 'infographic' && (
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-2">
                  <div className="text-xs font-semibold">{aiResult.title || 'ข้อมูลอินโฟกราฟิก'}</div>
                  {aiResult.elements && aiResult.elements.length > 0 && (
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.insertAiLayout(aiResult.elements!, aiResult.background)}
                      className="w-full py-1.5 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    >
                      แทรกเลย์เอาต์อินโฟกราฟิก
                    </button>
                  )}
                  {aiResult.stats && aiResult.stats.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void controllerRef.current?.addChart({
                          chartType: 'bar',
                          title: aiResult.title || 'สถิติสำคัญ',
                          bgColor: '#ffffff',
                          textColor: '#09090b',
                          accentColor: '#1d4ed8',
                          showValues: true,
                          items: aiResult.stats!.slice(0, 5).map((st, idx) => ({
                            label: st.label.slice(0, 14),
                            value: parseFloat(String(st.value).replace(/[^0-9.]/g, '')) || (idx + 1) * 20,
                            color: st.color || COLOR_SWATCHES[(idx + 9) % COLOR_SWATCHES.length],
                          })),
                        });
                      }}
                      className="w-full py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                    >
                      สร้างเป็นกราฟแท่งจากตัวเลขนี้
                    </button>
                  )}
                </div>
              )}

              {aiResult && aiMode === 'svg_background' && aiResult.svg && (
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-2">
                  <div className="text-xs font-semibold">{aiResult.name || 'พื้นหลัง SVG'}</div>
                  <div
                    className="h-24 rounded border border-zinc-200 dark:border-zinc-800 overflow-hidden [&>svg]:w-full [&>svg]:h-full"
                    dangerouslySetInnerHTML={{ __html: aiResult.svg }}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void controllerRef.current?.setImageBackground(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(aiResult.svg!)}`)
                      }
                      className="py-1.5 text-[11px] font-medium rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    >
                      ใช้เป็นพื้นหลัง
                    </button>
                    <button
                      type="button"
                      onClick={() => void controllerRef.current?.addCustomSvg(aiResult.svg!, aiResult.name || 'SVG Background')}
                      className="py-1.5 text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                    >
                      แทรกเป็นวัตถุ
                    </button>
                  </div>
                </div>
              )}

              {aiResult && aiMode === 'critique' && (
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">คะแนนการออกแบบ</span>
                    <span className="px-2 py-0.5 rounded bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-bold tabular-nums">
                      {aiResult.score ?? '-'}/100
                    </span>
                  </div>
                  {aiResult.strengths && aiResult.strengths.length > 0 && (
                    <div>
                      <div className="font-medium text-emerald-700 dark:text-emerald-400 mb-0.5">จุดแข็ง</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-zinc-600 dark:text-zinc-300">
                        {aiResult.strengths.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                  {aiResult.improvements && aiResult.improvements.length > 0 && (
                    <div>
                      <div className="font-medium text-amber-700 dark:text-amber-400 mb-0.5">ข้อเสนอแนะปรับปรุง</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-zinc-600 dark:text-zinc-300">
                        {aiResult.improvements.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {aiResult && aiMode === 'palette' && aiResult.palettes && (
                <div className="space-y-2">
                  {aiResult.palettes.map((pal, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => controllerRef.current?.applyPalette(pal)}
                      className="w-full p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-100 text-left space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium">{pal.name}</span>
                        <span className="text-[10px] text-zinc-400">คลิกใช้</span>
                      </div>
                      <div className="flex h-5 rounded overflow-hidden border border-zinc-200 dark:border-zinc-700">
                        {Object.values(pal.colors).map((hex, i) => (
                          <div key={i} className="flex-1" style={{ backgroundColor: hex }} title={hex} />
                        ))}
                      </div>
                      <div className="text-[10px] text-zinc-500">{pal.description}</div>
                    </button>
                  ))}
                </div>
              )}

              {aiResult && aiMode === 'copy' && (
                <div className="space-y-2">
                  {aiResult.headlines?.map((h, i) => (
                    <button
                      key={`h${i}`}
                      type="button"
                      onClick={() =>
                        controllerRef.current?.insertAiLayout([
                          { kind: 'text', left: 80, top: 80, width: 640, fill: '#09090b', text: h, fontSize: 44, fontWeight: 'bold' },
                        ])
                      }
                      className="w-full p-2 text-left text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-100"
                    >
                      {h}
                    </button>
                  ))}
                  {aiResult.subheadings?.map((s, i) => (
                    <button
                      key={`s${i}`}
                      type="button"
                      onClick={() =>
                        controllerRef.current?.insertAiLayout([
                          { kind: 'text', left: 80, top: 180, width: 640, fill: '#3f3f46', text: s, fontSize: 26, fontWeight: '600' },
                        ])
                      }
                      className="w-full p-2 text-left text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-100"
                    >
                      {s}
                    </button>
                  ))}
                  {aiResult.body && (
                    <button
                      type="button"
                      onClick={() =>
                        controllerRef.current?.insertAiLayout([
                          { kind: 'text', left: 80, top: 260, width: 600, fill: '#27272a', text: aiResult.body!, fontSize: 20, fontWeight: 'normal' },
                        ])
                      }
                      className="w-full p-2 text-left text-[11px] rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-100 text-zinc-600 dark:text-zinc-300"
                    >
                      {aiResult.body}
                    </button>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">จัดเรียงอัตโนมัติ</div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.autoArrange('grid')}
                    className="py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-1 text-[10px] hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    กริด
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.autoArrange('row')}
                    className="py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-1 text-[10px] hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <AlignHorizontalJustifyStart className="w-3.5 h-3.5" />
                    แนวนอน
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.autoArrange('column')}
                    className="py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-1 text-[10px] hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  >
                    <AlignVerticalJustifyStart className="w-3.5 h-3.5" />
                    แนวตั้ง
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
};
