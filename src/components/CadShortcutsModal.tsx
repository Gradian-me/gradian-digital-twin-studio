import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import { useTwinStore } from '../store/useTwinStore';
import { useI18n } from '../store/useI18nStore';
import { canCurrentUserEditSpatial } from '../store/useAclStore';
import type { ToolMode, TransformMode, ViewMode } from '../types/twin';

type ShortcutCategory = 'all' | 'cad' | 'transform' | 'viewport' | 'walk';

interface ShortcutEntry {
  id: string;
  category: Exclude<ShortcutCategory, 'all'>;
  keys: string[];
  labelEn: string;
  labelFa: string;
  descEn: string;
  descFa: string;
  toolMode?: ToolMode;
  transformMode?: TransformMode;
  viewMode?: ViewMode;
  requiresEdit?: boolean;
}

const SHORTCUTS: ShortcutEntry[] = [
  // CAD Design Tools
  {
    id: 'tool-select',
    category: 'cad',
    keys: ['V'],
    labelEn: 'Select & Inspect',
    labelFa: 'انتخاب و بررسی',
    descEn: 'Select rooms, walls, assets, or flow nodes',
    descFa: 'انتخاب اتاق‌ها، دیوارها، تجهیزات یا نقاط جریان',
    toolMode: 'select',
  },
  {
    id: 'tool-room',
    category: 'cad',
    keys: ['R'],
    labelEn: 'Draw Room',
    labelFa: 'ترسیم اتاق',
    descEn: 'Draw rectangular rooms with automatic walls & door',
    descFa: 'ترسیم اتاق با دیوارهای خودکار و درب ورودی',
    toolMode: 'draw-room',
    requiresEdit: true,
  },
  {
    id: 'tool-wall',
    category: 'cad',
    keys: ['W'],
    labelEn: 'Draw Wall',
    labelFa: 'ترسیم دیوار',
    descEn: 'Sketch continuous chained architectural wall segments',
    descFa: 'ترسیم دیوارهای پیوسته معماری با اسنپ زاویه',
    toolMode: 'draw-wall',
    requiresEdit: true,
  },
  {
    id: 'tool-door',
    category: 'cad',
    keys: ['D'],
    labelEn: 'Place Door',
    labelFa: 'جایگذاری درب',
    descEn: 'Snap cleanroom, airlock, or fire doors onto walls',
    descFa: 'قرار دادن درب کلین‌روم، ایرلاک یا ضدحریق روی دیوار',
    toolMode: 'place-door',
    requiresEdit: true,
  },
  {
    id: 'tool-window',
    category: 'cad',
    keys: ['N'],
    labelEn: 'Place Window',
    labelFa: 'جایگذاری پنجره',
    descEn: 'Insert flush cleanroom glass or observation windows',
    descFa: 'درج پنجره شیشه‌ای کلین‌روم یا پنجره بازدید روی دیوار',
    toolMode: 'place-window',
    requiresEdit: true,
  },
  {
    id: 'tool-staircase',
    category: 'cad',
    keys: ['T'],
    labelEn: 'Place Staircase',
    labelFa: 'جایگذاری راه‌پله',
    descEn: 'Place multi-floor staircases snapped to NavMesh',
    descFa: 'قرار دادن راه‌پله بین طبقات متصل به ناوبری NavMesh',
    toolMode: 'place-staircase',
    requiresEdit: true,
  },
  {
    id: 'tool-equipment',
    category: 'cad',
    keys: ['E'],
    labelEn: 'Place Equipment',
    labelFa: 'جایگذاری تجهیزات',
    descEn: 'Open equipment catalog and place 3D process assets',
    descFa: 'باز کردن کاتالوگ تجهیزات و جایگذاری در نقشه',
    toolMode: 'place-object',
    requiresEdit: true,
  },
  {
    id: 'tool-paint',
    category: 'cad',
    keys: ['B'],
    labelEn: 'Paint Material',
    labelFa: 'اعمال متریال',
    descEn: 'Apply epoxy, stainless, or cleanroom wall finishes',
    descFa: 'اعمال پوشش کف اپوکسی، استیل یا متریال دیوارها',
    toolMode: 'paint-material',
    requiresEdit: true,
  },
  {
    id: 'tool-flow',
    category: 'cad',
    keys: ['F'],
    labelEn: 'Draw Flow Route',
    labelFa: 'ترسیم مسیر جریان',
    descEn: 'Route personnel, material, waste, or air flows',
    descFa: 'طراحی مسیر حرکت پرسنل، مواد، پسماند یا جریان هوا',
    toolMode: 'draw-flow',
    requiresEdit: true,
  },
  {
    id: 'tool-camera',
    category: 'cad',
    keys: ['C'],
    labelEn: 'Place CCTV Camera',
    labelFa: 'جایگذاری دوربین',
    descEn: 'Mount surveillance cameras with live FOV cones',
    descFa: 'نصب دوربین نظارتی با نمایش زاویه دید',
    toolMode: 'place-camera',
    requiresEdit: true,
  },
  {
    id: 'tool-measure',
    category: 'cad',
    keys: ['M'],
    labelEn: 'Tape Measure & Area',
    labelFa: 'متر و محاسبه مساحت',
    descEn: 'Measure multi-point distances and enclosed areas',
    descFa: 'اندازه‌گیری فاصله‌های چندنقطه‌ای و مساحت محصور',
    toolMode: 'measure',
  },

  // Transform & Editing
  {
    id: 'tx-move',
    category: 'transform',
    keys: ['G'],
    labelEn: 'Move Gizmo',
    labelFa: 'ابزار جابجایی',
    descEn: 'Switch 3D transform gizmo to Translate mode',
    descFa: 'تغییر محور سه‌بعدی به حالت جابجایی (Translate)',
    transformMode: 'translate',
    requiresEdit: true,
  },
  {
    id: 'tx-rotate',
    category: 'transform',
    keys: ['Q'],
    labelEn: 'Rotate Gizmo',
    labelFa: 'ابزار چرخش',
    descEn: 'Switch 3D transform gizmo to Rotate mode',
    descFa: 'تغییر محور سه‌بعدی به حالت چرخش (Rotate)',
    transformMode: 'rotate',
    requiresEdit: true,
  },
  {
    id: 'tx-scale',
    category: 'transform',
    keys: ['S'],
    labelEn: 'Scale Gizmo',
    labelFa: 'ابزار تغییر مقیاس',
    descEn: 'Switch 3D transform gizmo to Scale mode',
    descFa: 'تغییر محور سه‌بعدی به حالت تغییر ابعاد (Scale)',
    transformMode: 'scale',
    requiresEdit: true,
  },
  {
    id: 'tx-snap',
    category: 'transform',
    keys: ['X'],
    labelEn: 'Toggle Grid Snap',
    labelFa: 'اسنپ به شبکه',
    descEn: 'Enable or disable precision grid snapping',
    descFa: 'فعال یا غیرفعال کردن چسبندگی دقیق به شبکه',
    requiresEdit: true,
  },
  {
    id: 'edit-undo',
    category: 'transform',
    keys: ['Ctrl / ⌘', 'Z'],
    labelEn: 'Undo',
    labelFa: 'واگرد (Undo)',
    descEn: 'Revert the previous spatial design change',
    descFa: 'بازگشت به مرحله قبل در طراحی',
  },
  {
    id: 'edit-redo',
    category: 'transform',
    keys: ['Ctrl / ⌘', 'Shift', 'Z'],
    labelEn: 'Redo',
    labelFa: 'ازنو (Redo)',
    descEn: 'Re-apply an undone change (also Ctrl / ⌘ + Y)',
    descFa: 'اعمال مجدد تغییر لغوشده (یا Ctrl / ⌘ + Y)',
  },
  {
    id: 'edit-duplicate',
    category: 'transform',
    keys: ['Ctrl / ⌘', 'D'],
    labelEn: 'Duplicate Selected',
    labelFa: 'تکثیر مورد انتخاب‌شده',
    descEn: 'Clone the currently selected asset or element',
    descFa: 'کپی سریع تجهیز یا المان انتخاب‌شده',
    requiresEdit: true,
  },
  {
    id: 'edit-delete',
    category: 'transform',
    keys: ['Del', 'Backspace'],
    labelEn: 'Delete Selected',
    labelFa: 'حذف مورد انتخاب‌شده',
    descEn: 'Remove selected rooms, walls, equipment, or flows',
    descFa: 'حذف اتاق، دیوار، تجهیز یا مسیر انتخاب‌شده',
    requiresEdit: true,
  },
  {
    id: 'edit-save',
    category: 'transform',
    keys: ['Ctrl / ⌘', 'S'],
    labelEn: 'Save & GMP Validate',
    labelFa: 'ذخیره و اعتبارسنجی GMP',
    descEn: 'Run spatial validation and open Save dialog',
    descFa: 'اجرای بررسی انطباق و باز کردن پنجره ذخیره',
  },
  {
    id: 'edit-esc',
    category: 'transform',
    keys: ['Esc'],
    labelEn: 'Cancel / Clear',
    labelFa: 'لغو ابزار / پایان دیوار',
    descEn: 'End active wall chain, close popovers, or reset to Select',
    descFa: 'پایان زنجیره دیوار، بستن پنجره‌ها یا بازگشت به انتخاب',
  },

  // Viewport & Navigation
  {
    id: 'view-2d',
    category: 'viewport',
    keys: ['1'],
    labelEn: '2D Floor Plan',
    labelFa: 'نمای پلان دوبعدی',
    descEn: 'Switch viewport to crisp CAD 2D plan view',
    descFa: 'تغییر نما به نقشه مهندسی دوبعدی',
    viewMode: '2d',
  },
  {
    id: 'view-3d',
    category: 'viewport',
    keys: ['2'],
    labelEn: '3D Perspective',
    labelFa: 'نمای سه‌بعدی پرسپکتیو',
    descEn: 'Switch viewport to full 3D perspective camera',
    descFa: 'تغییر نما به دوربین سه‌بعدی پرسپکتیو',
    viewMode: '3d-perspective',
  },
  {
    id: 'view-ortho',
    category: 'viewport',
    keys: ['3'],
    labelEn: '3D Orthographic',
    labelFa: 'نمای سه‌بعدی ارتوگرافیک',
    descEn: 'Switch viewport to parallel architectural projection',
    descFa: 'تغییر نما به تصویر موازی مهندسی (ایزومتریک)',
    viewMode: '3d-ortho',
  },
  {
    id: 'view-split',
    category: 'viewport',
    keys: ['4'],
    labelEn: 'Split 2D / 3D',
    labelFa: 'نمای همزمان ۲D / ۳D',
    descEn: 'Edit in 2D and inspect in 3D side-by-side',
    descFa: 'ویرایش همزمان در پلان دوبعدی و مدل سه‌بعدی',
    viewMode: 'split',
  },
  {
    id: 'nav-pan',
    category: 'viewport',
    keys: ['Space'],
    labelEn: 'Hold to Pan 2D',
    labelFa: 'جابجایی صفحه دوبعدی',
    descEn: 'Hold Space and drag to pan the 2D floor canvas',
    descFa: 'نگه داشتن Space و کشیدن موس برای جابجایی پلان',
  },
  {
    id: 'nav-shift',
    category: 'viewport',
    keys: ['Shift'],
    labelEn: 'Multi-Select & Ortho Lock',
    labelFa: 'انتخاب چندگانه و قفل زاویه',
    descEn: 'Add to selection or constrain lines to 45° / 90°',
    descFa: 'افزودن به انتخاب یا قفل خطوط در زوایای ۴۵ و ۹۰ درجه',
  },
  {
    id: 'nav-search',
    category: 'viewport',
    keys: ['Ctrl / ⌘', 'K'],
    labelEn: 'Global Quick Search',
    labelFa: 'جستجوی سریع سراسری',
    descEn: 'Jump instantly to any room, asset, flow, or SOP',
    descFa: 'پرش سریع به هر اتاق، تجهیز، مسیر یا SOP',
  },
  {
    id: 'nav-shortcuts',
    category: 'viewport',
    keys: ['?'],
    labelEn: 'Shortcuts Cheat Sheet',
    labelFa: 'راهنمای میانبرها',
    descEn: 'Toggle this CAD keyboard shortcuts overlay',
    descFa: 'باز و بسته کردن همین پنجره راهنمای میانبرها',
  },
  {
    id: 'nav-hub',
    category: 'viewport',
    keys: ['H'],
    labelEn: 'Project Hub',
    labelFa: 'بازگشت به هاب پروژه‌ها',
    descEn: 'Return to the workspace project library screen',
    descFa: 'بازگشت به صفحه مدیریت پروژه‌ها',
  },

  // Walk Mode (First / Third Person)
  {
    id: 'walk-move',
    category: 'walk',
    keys: ['W', 'A', 'S', 'D'],
    labelEn: 'Walk Movement',
    labelFa: 'حرکت در حالت پیاده‌روی',
    descEn: 'Move forward, left, backward, or right along NavMesh',
    descFa: 'حرکت به جلو، عقب و طرفین با تشخیص برخورد دیوارها',
  },
  {
    id: 'walk-sprint',
    category: 'walk',
    keys: ['Shift'],
    labelEn: 'Sprint',
    labelFa: 'حرکت سریع',
    descEn: 'Hold while walking to move faster through corridors',
    descFa: 'نگه داشتن کلید برای افزایش سرعت راه رفتن',
  },
  {
    id: 'walk-jump',
    category: 'walk',
    keys: ['Space'],
    labelEn: 'Jump',
    labelFa: 'پرش',
    descEn: 'Hop vertically while exploring in Walk Mode',
    descFa: 'پرش عمودی در محیط سه‌بعدی',
  },
  {
    id: 'walk-interact',
    category: 'walk',
    keys: ['Enter', 'E'],
    labelEn: 'Interact',
    labelFa: 'تعامل با محیط',
    descEn: 'Open doors, climb stairs, gown up, or inspect equipment',
    descFa: 'باز کردن درب، استفاده از پله، تعویض لباس کلین‌روم یا بررسی تجهیز',
  },
  {
    id: 'walk-cam',
    category: 'walk',
    keys: ['V'],
    labelEn: '1st / 3rd Person Camera',
    labelFa: 'تغییر دوربین اول/سوم شخص',
    descEn: 'Switch between First-Person eyes and 3rd-Person MAYA',
    descFa: 'تغییر بین دید اول‌شخص و نمای سوم‌شخص مایا',
  },
];

const CATEGORY_META: {
  id: ShortcutCategory;
  en: string;
  fa: string;
}[] = [
  { id: 'all', en: 'All Shortcuts', fa: 'همه میانبرها' },
  { id: 'cad', en: 'CAD Tools', fa: 'ابزارهای CAD' },
  { id: 'transform', en: 'Transform & Edit', fa: 'ویرایش و محورها' },
  { id: 'viewport', en: 'Viewport', fa: 'نما و ناوبری' },
  { id: 'walk', en: 'Walk Mode', fa: 'حالت پیاده‌روی' },
];

export const CadShortcutsModal: React.FC = () => {
  const open = useTwinStore((s) => s.showShortcutsModal);
  const setOpen = useTwinStore((s) => s.setShowShortcutsModal);
  const activeTool = useTwinStore((s) => s.activeTool);
  const transformMode = useTwinStore((s) => s.transformMode);
  const viewMode = useTwinStore((s) => s.viewMode);
  const workspaceMode = useTwinStore((s) => s.workspaceMode);
  const setActiveTool = useTwinStore((s) => s.setActiveTool);
  const setTransformMode = useTwinStore((s) => s.setTransformMode);
  const setViewMode = useTwinStore((s) => s.setViewMode);
  const setWorkspaceMode = useTwinStore((s) => s.setWorkspaceMode);
  const setLeftTab = useTwinStore((s) => s.setLeftTab);
  const setRightTab = useTwinStore((s) => s.setRightTab);

  const { language, dir } = useI18n();
  const isFa = language === 'fa';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ShortcutCategory>('all');
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => searchRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, setOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SHORTCUTS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      const hay = `${item.keys.join(' ')} ${item.labelEn} ${item.labelFa} ${item.descEn} ${item.descFa}`.toLowerCase();
      return hay.includes(q);
    });
  }, [query, category]);

  const grouped = useMemo(() => {
    const order: Exclude<ShortcutCategory, 'all'>[] = ['cad', 'transform', 'viewport', 'walk'];
    return order
      .map((cat) => ({
        cat,
        meta: CATEGORY_META.find((m) => m.id === cat)!,
        items: filtered.filter((s) => s.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  if (!open) return null;

  const canEdit = canCurrentUserEditSpatial();

  const handleActivate = (entry: ShortcutEntry) => {
    if (entry.requiresEdit && !canEdit) return;
    if (entry.toolMode) {
      if (entry.requiresEdit && workspaceMode !== 'design') {
        setWorkspaceMode('design');
      }
      setActiveTool(entry.toolMode);
      if (entry.toolMode === 'draw-room') setLeftTab('spaces');
      if (entry.toolMode === 'place-object') setLeftTab('objects');
      if (entry.toolMode === 'paint-material') setRightTab('materials');
      if (entry.toolMode === 'draw-flow') setRightTab('flows');
      setOpen(false);
      return;
    }
    if (entry.transformMode) {
      if (workspaceMode !== 'design') setWorkspaceMode('design');
      setActiveTool('select');
      setTransformMode(entry.transformMode);
      setOpen(false);
      return;
    }
    if (entry.viewMode) {
      setViewMode(entry.viewMode);
      setOpen(false);
    }
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'راهنمای میانبرهای صفحه‌کلید CAD' : 'CAD Keyboard Shortcuts'}
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-[65] bg-black/60 flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[min(96vw,820px)] max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#121218] border border-zinc-200 dark:border-zinc-800 shadow-[0_24px_64px_rgba(0,0,0,0.5)] text-zinc-900 dark:text-zinc-100 overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-600/12 border border-violet-500/30 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Keyboard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white truncate">
                {isFa ? 'راهنمای میانبرهای صفحه‌کلید CAD' : 'CAD Keyboard Shortcuts'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5 tabular-nums">
                {isFa
                  ? `${SHORTCUTS.length} میانبر فعال · کلید ? برای باز و بسته کردن · روی هر ابزار کلیک کنید`
                  : `${SHORTCUTS.length} shortcuts available · Press ? anytime to toggle · Click any tool to activate`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/80 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Segmented Category Filter */}
        <div className="px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#16161E] flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isFa ? 'جستجو بر اساس کلید یا نام ابزار (مثلاً W یا دیوار)...' : 'Filter by key or action (e.g. W, Wall, Measure)...'}
              className="w-full h-10 ps-9 pe-8 rounded-xl bg-white dark:bg-[#101016] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-violet-500 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={isFa ? 'پاک کردن جستجو' : 'Clear search'}
                className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-[#101016] border border-zinc-200/80 dark:border-zinc-800 overflow-x-auto shrink-0">
            {CATEGORY_META.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  category === cat.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {isFa ? cat.fa : cat.en}
              </button>
            ))}
          </div>
        </div>

        {/* Shortcut Groups Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {grouped.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'هیچ میانبری با این جستجو یافت نشد.' : 'No shortcuts match your filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer"
              >
                {isFa ? 'نمایش همه میانبرها' : 'Reset Filter'}
              </button>
            </div>
          ) : (
            grouped.map((group) => (
              <section key={group.cat} className="space-y-2.5">
                <div className="flex items-baseline justify-between border-b border-zinc-200/80 dark:border-zinc-800/80 pb-1.5">
                  <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {isFa ? group.meta.fa : group.meta.en}
                  </h3>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {group.items.length} {isFa ? 'مورد' : 'items'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {group.items.map((item) => {
                    const isActivatable =
                      Boolean(item.toolMode || item.transformMode || item.viewMode) &&
                      (!item.requiresEdit || canEdit);
                    const isActive =
                      (item.toolMode && activeTool === item.toolMode) ||
                      (item.transformMode && activeTool === 'select' && transformMode === item.transformMode) ||
                      (item.viewMode && viewMode === item.viewMode);

                    const rowClass = `w-full text-start px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                      isActive
                        ? 'border-violet-500/70 bg-violet-500/8 dark:bg-violet-500/12'
                        : 'border-zinc-200/90 dark:border-zinc-800/90 bg-white dark:bg-[#16161F]'
                    } ${
                      isActivatable
                        ? 'hover:border-violet-500/60 hover:bg-violet-500/5 cursor-pointer'
                        : 'cursor-default'
                    }`;

                    const content = (
                      <>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            <span className="truncate">{isFa ? item.labelFa : item.labelEn}</span>
                            {isActive && (
                              <span className="text-[10.5px] font-medium text-violet-600 dark:text-violet-400 shrink-0">
                                · {isFa ? 'فعال' : 'Active'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {isFa ? item.descFa : item.descEn}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" dir="ltr">
                          {item.keys.map((k, idx) => (
                            <React.Fragment key={`${item.id}-${k}-${idx}`}>
                              {idx > 0 && item.keys.length <= 3 && item.id !== 'edit-delete' && item.id !== 'walk-interact' && item.id !== 'walk-move' && (
                                <span className="text-[10px] text-zinc-400 font-mono">+</span>
                              )}
                              <kbd className="min-w-[26px] h-6 px-1.5 rounded-md bg-zinc-100 dark:bg-[#1E1E2A] border border-zinc-300 dark:border-zinc-700 shadow-[0_1px_0_rgba(0,0,0,0.16)] font-mono text-[11px] font-semibold tabular-nums text-zinc-800 dark:text-zinc-100 inline-flex items-center justify-center whitespace-nowrap">
                                {k}
                              </kbd>
                            </React.Fragment>
                          ))}
                        </div>
                      </>
                    );

                    return isActivatable ? (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleActivate(item)}
                        className={rowClass}
                      >
                        {content}
                      </button>
                    ) : (
                      <div key={item.id} className={rowClass}>
                        {content}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#15151D] flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
          <span>
            {isFa
              ? 'نکته: میانبرهای تک‌کلیدی هنگام تایپ در فیلدها یا در حالت پیاده‌روی (Walk Mode) غیرفعال می‌شوند.'
              : 'Tip: Single-key CAD shortcuts automatically pause while typing in inputs or during Walk Mode.'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[11px]" dir="ltr">
              Esc
            </span>
            <span>{isFa ? 'برای بستن' : 'to close'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
