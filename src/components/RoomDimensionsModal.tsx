import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Layers, Maximize2, Ruler, X } from 'lucide-react';
import { useTwinStore } from '../store/useTwinStore';
import { useI18n } from '../store/useI18nStore';
import { SPACE_TYPE_LIBRARY } from '../data/spaceTypes';
import { SMART_ROOM_TEMPLATES } from '../data/smartRoomTemplates';

type DimensionUnit = 'm' | 'cm' | 'mm' | 'ft' | 'in';

const UNIT_META: Record<
  DimensionUnit,
  {
    symbol: string;
    labelEn: string;
    labelFa: string;
    toMeters: number;
    step: number;
    decimals: number;
    system: 'metric' | 'imperial';
  }
> = {
  m: { symbol: 'm', labelEn: 'Meters', labelFa: 'متر', toMeters: 1, step: 0.5, decimals: 2, system: 'metric' },
  cm: { symbol: 'cm', labelEn: 'Centimeters', labelFa: 'سانتی‌متر', toMeters: 0.01, step: 10, decimals: 0, system: 'metric' },
  mm: { symbol: 'mm', labelEn: 'Millimeters', labelFa: 'میلی‌متر', toMeters: 0.001, step: 100, decimals: 0, system: 'metric' },
  ft: { symbol: 'ft', labelEn: 'Feet', labelFa: 'فوت', toMeters: 0.3048, step: 1, decimals: 2, system: 'imperial' },
  in: { symbol: 'in', labelEn: 'Inches', labelFa: 'اینچ', toMeters: 0.0254, step: 6, decimals: 1, system: 'imperial' },
};

const QUICK_PRESETS_M = [
  { label: '4 × 4', w: 4, d: 4 },
  { label: '6 × 5', w: 6, d: 5 },
  { label: '8 × 6', w: 8, d: 6 },
  { label: '10 × 8', w: 10, d: 8 },
  { label: '14 × 10', w: 14, d: 10 },
];

function metersToUnit(meters: number, unit: DimensionUnit): string {
  const meta = UNIT_META[unit];
  const val = meters / meta.toMeters;
  return Number(val.toFixed(meta.decimals)).toString();
}

function unitToMeters(raw: string, unit: DimensionUnit): number {
  const parsed = parseFloat(raw);
  if (!Number.isFinite(parsed)) return NaN;
  return parsed * UNIT_META[unit].toMeters;
}

export const RoomDimensionsModal: React.FC = () => {
  const pending = useTwinStore((s) => s.pendingRoomImport);
  const closeModal = useTwinStore((s) => s.closeRoomDimensionsModal);
  const scene = useTwinStore((s) => s.scene);
  const activeFloorId = useTwinStore((s) => s.activeFloorId);
  const addRoom = useTwinStore((s) => s.addRoom);
  const addSmartRoomFromTemplate = useTwinStore((s) => s.addSmartRoomFromTemplate);
  const setUnitSystem = useTwinStore((s) => s.setUnitSystem);

  const { language, dir } = useI18n();
  const isFa = language === 'fa';

  const allSpaceTypes = useMemo(
    () => [...SPACE_TYPE_LIBRARY, ...scene.customSpaceTypes],
    [scene.customSpaceTypes]
  );

  const activeFloor = useMemo(
    () => scene.floors.find((f) => f.id === activeFloorId) ?? scene.floors[0],
    [scene.floors, activeFloorId]
  );

  // Default unit is meters ('m'), changeable by user to cm, mm, ft, in
  const [unit, setUnit] = useState<DimensionUnit>('m');
  const [syncWorkspaceUnit, setSyncWorkspaceUnit] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [roomName, setRoomName] = useState('');
  const [widthInput, setWidthInput] = useState('6');
  const [depthInput, setDepthInput] = useState('5');
  const [heightInput, setHeightInput] = useState('3.2');
  const [placementMode, setPlacementMode] = useState<'auto' | 'custom'>('auto');
  const [posXInput, setPosXInput] = useState('2');
  const [posZInput, setPosZInput] = useState('2');
  const widthInputRef = useRef<HTMLInputElement | null>(null);

  const activeSmartTemplate = useMemo(
    () =>
      pending?.kind === 'smart-room'
        ? SMART_ROOM_TEMPLATES.find((t) => t.id === (selectedTemplateId || pending.templateId)) ??
          SMART_ROOM_TEMPLATES[0]
        : null,
    [pending, selectedTemplateId]
  );

  const activeSpaceType = useMemo(
    () =>
      pending?.kind === 'space-type'
        ? allSpaceTypes.find((s) => s.id === (selectedTemplateId || pending.templateId)) ??
          allSpaceTypes[0]
        : null,
    [pending, selectedTemplateId, allSpaceTypes]
  );

  // Initialize form whenever pendingRoomImport opens
  useEffect(() => {
    if (!pending) return;
    const defaultUnit: DimensionUnit = 'm';
    setUnit(defaultUnit);
    setSyncWorkspaceUnit(false);
    setSelectedTemplateId(pending.templateId);

    if (pending.kind === 'smart-room') {
      const tpl =
        SMART_ROOM_TEMPLATES.find((t) => t.id === pending.templateId) ?? SMART_ROOM_TEMPLATES[0];
      setRoomName(tpl.name);
      setWidthInput(metersToUnit(tpl.width, defaultUnit));
      setDepthInput(metersToUnit(tpl.depth, defaultUnit));
      setHeightInput(metersToUnit(tpl.height, defaultUnit));
    } else {
      const sp = allSpaceTypes.find((s) => s.id === pending.templateId) ?? allSpaceTypes[0];
      const floorRooms = scene.rooms.filter((r) => r.floorId === activeFloorId).length;
      setRoomName(`${sp.name} ${floorRooms + 1}`);
      setWidthInput(metersToUnit(sp.defaultWidth, defaultUnit));
      setDepthInput(metersToUnit(sp.defaultDepth, defaultUnit));
      setHeightInput(metersToUnit(activeFloor?.height ?? sp.defaultHeight, defaultUnit));
    }

    if (pending.dropX !== undefined && pending.dropZ !== undefined) {
      setPlacementMode('custom');
      setPosXInput(metersToUnit(pending.dropX, defaultUnit));
      setPosZInput(metersToUnit(pending.dropZ, defaultUnit));
    } else {
      setPlacementMode('auto');
      setPosXInput(metersToUnit(2, defaultUnit));
      setPosZInput(metersToUnit(2, defaultUnit));
    }

    const timer = window.setTimeout(() => {
      widthInputRef.current?.focus();
      widthInputRef.current?.select();
    }, 45);
    return () => window.clearTimeout(timer);
  }, [pending, allSpaceTypes, activeFloor?.height, activeFloorId, scene.rooms]);

  // Escape key closes modal
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pending, closeModal]);

  const widthM = unitToMeters(widthInput, unit);
  const depthM = unitToMeters(depthInput, unit);
  const heightM = unitToMeters(heightInput, unit);
  const posXM = unitToMeters(posXInput, unit);
  const posZM = unitToMeters(posZInput, unit);

  const validationError = useMemo(() => {
    if (!Number.isFinite(widthM) || widthM < 1.5 || widthM > 150) {
      return isFa
        ? 'عرض اتاق باید بین ۱.۵ تا ۱۵۰ متر باشد.'
        : 'Room width must be between 1.5 m and 150 m.';
    }
    if (!Number.isFinite(depthM) || depthM < 1.5 || depthM > 150) {
      return isFa
        ? 'عمق (طول) اتاق باید بین ۱.۵ تا ۱۵۰ متر باشد.'
        : 'Room depth must be between 1.5 m and 150 m.';
    }
    if (!Number.isFinite(heightM) || heightM < 2.2 || heightM > 20) {
      return isFa
        ? 'ارتفاع سقف باید بین ۲.۲ تا ۲۰ متر باشد.'
        : 'Ceiling height must be between 2.2 m and 20 m.';
    }
    if (placementMode === 'custom' && (!Number.isFinite(posXM) || !Number.isFinite(posZM))) {
      return isFa
        ? 'مختصات X و Z باید مقادیر عددی معتبر باشند.'
        : 'Custom X and Z coordinates must be valid numbers.';
    }
    return null;
  }, [widthM, depthM, heightM, placementMode, posXM, posZM, isFa]);

  const handleUnitChange = (nextUnit: DimensionUnit) => {
    if (nextUnit === unit) return;
    if (Number.isFinite(widthM)) setWidthInput(metersToUnit(widthM, nextUnit));
    if (Number.isFinite(depthM)) setDepthInput(metersToUnit(depthM, nextUnit));
    if (Number.isFinite(heightM)) setHeightInput(metersToUnit(heightM, nextUnit));
    if (Number.isFinite(posXM)) setPosXInput(metersToUnit(posXM, nextUnit));
    if (Number.isFinite(posZM)) setPosZInput(metersToUnit(posZM, nextUnit));
    setUnit(nextUnit);
  };

  const handleTemplateSwitch = (nextId: string) => {
    setSelectedTemplateId(nextId);
    if (!pending) return;
    if (pending.kind === 'smart-room') {
      const tpl = SMART_ROOM_TEMPLATES.find((t) => t.id === nextId);
      if (tpl) {
        setRoomName(tpl.name);
        setWidthInput(metersToUnit(tpl.width, unit));
        setDepthInput(metersToUnit(tpl.depth, unit));
        setHeightInput(metersToUnit(tpl.height, unit));
      }
    } else {
      const sp = allSpaceTypes.find((s) => s.id === nextId);
      if (sp) {
        const floorRooms = scene.rooms.filter((r) => r.floorId === activeFloorId).length;
        setRoomName(`${sp.name} ${floorRooms + 1}`);
        setWidthInput(metersToUnit(sp.defaultWidth, unit));
        setDepthInput(metersToUnit(sp.defaultDepth, unit));
        setHeightInput(metersToUnit(sp.defaultHeight, unit));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending || validationError) return;

    if (syncWorkspaceUnit) {
      setUnitSystem(UNIT_META[unit].system);
    }

    const cleanW = Number(widthM.toFixed(2));
    const cleanD = Number(depthM.toFixed(2));
    const cleanH = Number(heightM.toFixed(2));
    const cleanName = roomName.trim() || undefined;

    if (pending.kind === 'smart-room') {
      addSmartRoomFromTemplate(
        selectedTemplateId || pending.templateId,
        placementMode === 'custom' ? posXM : undefined,
        placementMode === 'custom' ? posZM : undefined,
        {
          width: cleanW,
          depth: cleanD,
          height: cleanH,
          name: cleanName,
        }
      );
    } else {
      addRoom(
        placementMode === 'custom' ? Math.max(0, posXM) : 2,
        placementMode === 'custom' ? Math.max(0, posZM) : 2,
        cleanW,
        cleanD,
        selectedTemplateId || pending.templateId,
        cleanName,
        {
          height: cleanH,
          autoPlace: placementMode === 'auto',
        }
      );
    }

    closeModal();
  };

  if (!pending) return null;

  const safeW = Number.isFinite(widthM) && widthM > 0 ? widthM : 6;
  const safeD = Number.isFinite(depthM) && depthM > 0 ? depthM : 5;
  const safeH = Number.isFinite(heightM) && heightM > 0 ? heightM : 3.2;
  const areaSqm = safeW * safeD;
  const areaSqft = areaSqm * 10.7639;
  const volumeCbm = areaSqm * safeH;
  const accentColor = activeSmartTemplate?.badgeColor ?? activeSpaceType?.color ?? '#7C3AED';
  const unitMeta = UNIT_META[unit];

  // Live proportional footprint box inside 180×120 preview viewport
  const maxDim = Math.max(safeW, safeD, 1);
  const previewW = Math.max(36, Math.round((safeW / maxDim) * 144));
  const previewD = Math.max(28, Math.round((safeD / maxDim) * 92));
  const previewX = Math.round((220 - previewW) / 2);
  const previewY = Math.round((136 - previewD) / 2);

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={isFa ? 'تنظیم ابعاد اتاق قبل از درج' : 'Room Dimensions Before Import'}
      onClick={closeModal}
      className="fixed inset-0 z-[65] bg-black/60 flex items-center justify-center p-3 sm:p-5"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-[min(96vw,580px)] max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#121218] border border-zinc-200 dark:border-zinc-800 shadow-[0_24px_64px_rgba(0,0,0,0.5)] text-zinc-900 dark:text-zinc-100 overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
            >
              <Ruler className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white truncate">
                {pending.kind === 'smart-room'
                  ? isFa
                    ? 'ابعاد اتاق هوشمند قبل از درج'
                    : 'Smart Room Dimensions'
                  : isFa
                    ? 'تعیین ابعاد اتاق قبل از افزودن'
                    : 'Set Room Dimensions'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                {activeFloor ? `${activeFloor.code} · ${activeFloor.name}` : isFa ? 'طبقه فعال' : 'Active Floor'}
                {' · '}
                {pending.kind === 'smart-room'
                  ? isFa
                    ? 'دیوار، تهویه، نورپردازی و تجهیزات متناسب با ابعاد مقیاس می‌شوند'
                    : 'Walls, HVAC, lighting & equipment scale to your dimensions'
                  : isFa
                    ? 'ایجاد اتاق همراه با دیوارهای پیرامونی و درب ورودی'
                    : 'Creates room footprint with perimeter walls & egress door'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Room Type & Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {pending.kind === 'smart-room'
                  ? isFa
                    ? 'قالب اتاق هوشمند'
                    : 'Smart Room Template'
                  : isFa
                    ? 'نوع فضا'
                    : 'Space Type'}
              </span>
              <select
                value={selectedTemplateId || pending.templateId}
                onChange={(e) => handleTemplateSwitch(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-violet-500"
              >
                {pending.kind === 'smart-room'
                  ? SMART_ROOM_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.width}×{tpl.depth}m)
                      </option>
                    ))
                  : allSpaceTypes.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} ({sp.defaultWidth}×{sp.defaultDepth}m)
                      </option>
                    ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'نام اتاق' : 'Room Name'}
              </span>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder={isFa ? 'مثلاً کلین‌روم تزریق ۱' : 'e.g. Filling Suite A'}
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-violet-500"
              />
            </label>
          </div>

          {/* Measurement Unit Switcher (Default Meters, Changeable) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'واحد اندازه‌گیری ابعاد' : 'Dimension Unit'}
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isFa
                  ? `${unitMeta.labelFa} (${unitMeta.symbol}) · تبدیل خودکار هنگام تغییر واحد`
                  : `${unitMeta.labelEn} (${unitMeta.symbol}) · Auto-converts values`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-[#161620] border border-zinc-200 dark:border-zinc-800">
              {(['m', 'cm', 'mm', 'ft', 'in'] as DimensionUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleUnitChange(u)}
                  className={`h-9 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    unit === u
                      ? 'bg-violet-600 text-white shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-white/70 dark:hover:bg-zinc-800'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Width, Depth, Ceiling Height Inputs */}
          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'عرض (X)' : 'Width (X)'}
              </span>
              <div className="relative">
                <input
                  ref={widthInputRef}
                  type="number"
                  step={unitMeta.step}
                  min={0}
                  value={widthInput}
                  onChange={(e) => setWidthInput(e.target.value)}
                  className="w-full h-10 ps-3 pe-9 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 font-mono text-sm font-semibold tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
                <span className="absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-zinc-400 pointer-events-none">
                  {unitMeta.symbol}
                </span>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'عمق / طول (Z)' : 'Depth (Z)'}
              </span>
              <div className="relative">
                <input
                  type="number"
                  step={unitMeta.step}
                  min={0}
                  value={depthInput}
                  onChange={(e) => setDepthInput(e.target.value)}
                  className="w-full h-10 ps-3 pe-9 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 font-mono text-sm font-semibold tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
                <span className="absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-zinc-400 pointer-events-none">
                  {unitMeta.symbol}
                </span>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'ارتفاع سقف (Y)' : 'Height (Y)'}
              </span>
              <div className="relative">
                <input
                  type="number"
                  step={unit === 'm' ? 0.2 : unitMeta.step}
                  min={0}
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  className="w-full h-10 ps-3 pe-9 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 font-mono text-sm font-semibold tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
                <span className="absolute end-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] text-zinc-400 pointer-events-none">
                  {unitMeta.symbol}
                </span>
              </div>
            </label>
          </div>

          {/* Quick Size Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 me-1">
              {isFa ? 'ابعاد پیشنهادی:' : 'Quick presets:'}
            </span>
            {QUICK_PRESETS_M.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setWidthInput(metersToUnit(preset.w, unit));
                  setDepthInput(metersToUnit(preset.d, unit));
                }}
                className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#181822] hover:border-violet-500 text-[11px] font-mono tabular-nums text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                {metersToUnit(preset.w, unit)} × {metersToUnit(preset.d, unit)} {unitMeta.symbol}
              </button>
            ))}
          </div>

          {/* Live Proportional Footprint Blueprint Preview + Summary Metrics */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#15151E] p-3.5 grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-4 items-center">
            <svg
              viewBox="0 0 220 136"
              className="w-full h-[128px] rounded-lg bg-white dark:bg-[#0E0E14] border border-zinc-200/80 dark:border-zinc-800/80"
              aria-hidden="true"
            >
              {/* Subtle CAD grid */}
              <defs>
                <pattern id="room-dim-grid" width="16" height="16" patternUnits="userSpaceOnUse">
                  <path
                    d="M 16 0 L 0 0 0 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.5"
                    className="text-zinc-200 dark:text-zinc-800"
                  />
                </pattern>
              </defs>
              <rect width="220" height="136" fill="url(#room-dim-grid)" />
              {/* Room footprint rectangle */}
              <rect
                x={previewX}
                y={previewY}
                width={previewW}
                height={previewD}
                rx="3"
                fill={`${accentColor}24`}
                stroke={accentColor}
                strokeWidth="2"
              />
              {/* Width label (top) */}
              <text
                x="110"
                y={Math.max(13, previewY - 6)}
                textAnchor="middle"
                className="fill-zinc-700 dark:fill-zinc-200 font-mono text-[10px] font-semibold"
              >
                {Number.isFinite(widthM) ? `${metersToUnit(widthM, unit)} ${unitMeta.symbol}` : '--'}
              </text>
              {/* Depth label (right) */}
              <text
                x={Math.min(208, previewX + previewW + 8)}
                y="72"
                textAnchor="start"
                className="fill-zinc-700 dark:fill-zinc-200 font-mono text-[10px] font-semibold"
              >
                {Number.isFinite(depthM) ? `${metersToUnit(depthM, unit)} ${unitMeta.symbol}` : '--'}
              </text>
              {/* Center area readout */}
              <text
                x="110"
                y="72"
                textAnchor="middle"
                className="fill-zinc-800 dark:fill-zinc-100 font-mono text-[10px] font-bold"
              >
                {areaSqm.toFixed(1)} m²
              </text>
            </svg>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800 pb-1.5">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {isFa ? 'ابعاد متریک (استاندارد)' : 'Metric Equivalent'}
                </span>
                <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-white" dir="ltr">
                  {safeW.toFixed(2)} × {safeD.toFixed(2)} × {safeH.toFixed(2)} m
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800 pb-1.5">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {isFa ? 'مساحت کف' : 'Floor Area'}
                </span>
                <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-white" dir="ltr">
                  {areaSqm.toFixed(1)} m² · {Math.round(areaSqft)} ft²
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {isFa ? 'حجم فضا (تهویه)' : 'Air Volume'}
                </span>
                <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-white" dir="ltr">
                  {volumeCbm.toFixed(1)} m³
                </span>
              </div>
              {activeSmartTemplate && (
                <div className="pt-1 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span>
                    {isFa
                      ? `شامل ${activeSmartTemplate.equipment.length} تجهیز، ${activeSmartTemplate.lights.length} چراغ و سیستم ${activeSmartTemplate.hvac.hepaClass}`
                      : `Includes ${activeSmartTemplate.equipment.length} assets · ${activeSmartTemplate.lights.length} lights · ${activeSmartTemplate.hvac.hepaClass}`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Placement & Workspace Unit Sync */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {isFa ? 'محل قرارگیری در طبقه' : 'Floor Placement'}
              </span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-[#161620] border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPlacementMode('auto')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    placementMode === 'auto'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {isFa ? 'جایگذاری خودکار فضای خالی' : 'Auto Open Spot'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlacementMode('custom')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    placementMode === 'custom'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {isFa ? 'مختصات دلخواه X / Z' : 'Custom X / Z'}
                </button>
              </div>
            </div>

            {placementMode === 'custom' && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isFa ? `مختصات X (${unitMeta.symbol})` : `Position X (${unitMeta.symbol})`}
                  </span>
                  <input
                    type="number"
                    step={unitMeta.step}
                    value={posXInput}
                    onChange={(e) => setPosXInput(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 font-mono text-xs tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isFa ? `مختصات Z (${unitMeta.symbol})` : `Position Z (${unitMeta.symbol})`}
                  </span>
                  <input
                    type="number"
                    step={unitMeta.step}
                    value={posZInput}
                    onChange={(e) => setPosZInput(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-[#181822] border border-zinc-200 dark:border-zinc-800 font-mono text-xs tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-violet-500"
                  />
                </label>
              </div>
            )}

            {unitMeta.system !== scene.unitSystem && (
              <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={syncWorkspaceUnit}
                  onChange={(e) => setSyncWorkspaceUnit(e.target.checked)}
                  className="accent-violet-600 rounded"
                />
                <span>
                  {isFa
                    ? `واحد نمایش کل پروژه نیز به ${unitMeta.system === 'metric' ? 'متریک (m)' : 'امپریال (ft)'} تغییر یابد`
                    : `Also switch workspace display units to ${unitMeta.system === 'metric' ? 'Metric (m)' : 'Imperial (ft)'}`}
                </span>
              </label>
            )}
          </div>

          {validationError && (
            <div
              role="alert"
              className="px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#15151D] flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 min-w-0">
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-mono tabular-nums" dir="ltr">
              {safeW.toFixed(1)}×{safeD.toFixed(1)}m · {areaSqm.toFixed(1)}m²
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={closeModal}
              className="h-10 px-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1B26] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {isFa ? 'انصراف' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={Boolean(validationError)}
              className="h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{isFa ? 'درج اتاق در نقشه' : 'Import Room'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
