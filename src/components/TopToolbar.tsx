import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AppWindow,
  ArrowLeft,
  Bot,
  Box,
  CalendarClock,
  Camera,
  ChevronDown,
  CloudUpload,
  Columns2,
  DoorOpen,
  Download,
  Droplets,
  FileText,
  Flame,
  Footprints,
  Gauge,
  Glasses,
  Grid3X3,
  History,
  Keyboard,
  Layers,
  LayoutGrid,
  Magnet,
  Maximize2,
  Minimize2,
  Moon,
  MoreHorizontal,
  MousePointer2,
  Move,
  PaintBucket,
  PenTool,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Scale,
  ScanText,
  Scissors,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Thermometer,
  Timer,
  Undo2,
  BookOpen,
  Calendar,
  ClipboardCheck,
  GitBranch,
  Map as MapIcon,
  QrCode,
  Shield,
  TrendingDown,
  Eye,
  Lock,
  Pencil,
  Wand2,
  Waypoints,
  Workflow,
  Wrench,
} from 'lucide-react';
import { useTwinStore } from '../store/useTwinStore';
import { useTelemetryStore } from '../store/useTelemetryStore';
import { useGmpStore } from '../store/useGmpStore';
import { useRiskIncidentStore } from '../store/useRiskIncidentStore';
import { useAclStore, computeEffectivePermissions, getActiveAclUser } from '../store/useAclStore';
import { useAuth } from '../context/AuthContext';
import { UserAvatarMenu } from './UserAvatarMenu';
import { GlobalVoiceCommandListener } from './GlobalVoiceCommandListener';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useI18n } from '../store/useI18nStore';
import type { OrthoPreset, ToolMode } from '../types/twin';

interface IconTooltipProps {
  label: string;
  shortcut?: string;
  align?: 'center' | 'left' | 'right';
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

const IconTooltip: React.FC<IconTooltipProps> = ({
  label,
  shortcut,
  align = 'center',
  disabled = false,
  className = '',
  children,
}) => {
  const posCls =
    align === 'left'
      ? 'start-0'
      : align === 'right'
        ? 'end-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div className={`relative group/tip inline-flex items-center ${className}`}>
      {children}
      {!disabled && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute top-full mt-2 ${posCls} z-[80] opacity-0 translate-y-0.5 group-hover/tip:opacity-100 group-hover/tip:translate-y-0 group-focus-within/tip:opacity-100 group-focus-within/tip:translate-y-0 transition-all duration-150 whitespace-nowrap`}
        >
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 dark:bg-zinc-900 text-zinc-100 border border-zinc-700/90 shadow-xl text-[11px] font-medium">
            <span>{label}</span>
            {shortcut && (
              <kbd className="px-1 py-0.2 rounded bg-zinc-800 border border-zinc-700 text-[9.5px] font-mono text-zinc-300">
                {shortcut}
              </kbd>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const TopToolbar: React.FC = () => {
  const { t } = useI18n();
  const scene = useTwinStore((s) => s.scene);
  const requestXrToggle = useTwinStore((s) => s.requestXrToggle);
  const vrMode = useTwinStore((s) => s.vrMode);
  const activeFloorId = useTwinStore((s) => s.activeFloorId);
  const activeBuildingId = useTwinStore((s) => s.activeBuildingId);
  const drillLevel = useTwinStore((s) => s.drillLevel);
  const showAllFloors = useTwinStore((s) => s.showAllFloors);
  const workspaceMode = useTwinStore((s) => s.workspaceMode);
  const viewMode = useTwinStore((s) => s.viewMode);
  const orthoPreset = useTwinStore((s) => s.orthoPreset);
  const activeTool = useTwinStore((s) => s.activeTool);
  const transformMode = useTwinStore((s) => s.transformMode);
  const snap = useTwinStore((s) => s.snap);
  const past = useTwinStore((s) => s.past);
  const future = useTwinStore((s) => s.future);
  const theme = useTwinStore((s) => s.theme);
  const sectionCutEnabled = useTwinStore((s) => s.sectionCutEnabled);
  const sectionCutHeight = useTwinStore((s) => s.sectionCutHeight);
  const sectionCutAxis = useTwinStore((s) => s.sectionCutAxis);
  const sectionCutFlipped = useTwinStore((s) => s.sectionCutFlipped);
  const explodedFactor = useTwinStore((s) => s.explodedFactor);
  const firstPersonMode = useTwinStore((s) => s.firstPersonMode);
  const vrSessionActive = useTwinStore((s) => s.vrSessionActive);
  const lightingMode = useTwinStore((s) => s.lightingMode);
  const showNavMesh = useTwinStore((s) => s.showNavMesh);
  const animateFlows = useTwinStore((s) => s.animateFlows);
  const showFlowLegend = useTwinStore((s) => s.showFlowLegend);
  const validationIssues = useTwinStore((s) => s.validationIssues);
  const autoSaveEnabled = useTwinStore((s) => s.autoSaveEnabled);
  const autoSaveSecondsLeft = useTwinStore((s) => s.autoSaveSecondsLeft);
  const auditLog = useTwinStore((s) => s.auditLog);
  const canvasMaximized = useTwinStore((s) => s.canvasMaximized);
  const showMayaChat = useTwinStore((s) => s.showMayaChat);

  const setScreen = useTwinStore((s) => s.setScreen);
  const setActiveFloor = useTwinStore((s) => s.setActiveFloor);
  const setShowAllFloors = useTwinStore((s) => s.setShowAllFloors);
  const drillInto = useTwinStore((s) => s.drillInto);
  const setWorkspaceMode = useTwinStore((s) => s.setWorkspaceMode);
  const setViewMode = useTwinStore((s) => s.setViewMode);
  const setOrthoPreset = useTwinStore((s) => s.setOrthoPreset);
  const setActiveTool = useTwinStore((s) => s.setActiveTool);
  const setTransformMode = useTwinStore((s) => s.setTransformMode);
  const updateSnap = useTwinStore((s) => s.updateSnap);
  const undo = useTwinStore((s) => s.undo);
  const redo = useTwinStore((s) => s.redo);
  const toggleTheme = useTwinStore((s) => s.toggleTheme);
  const setUnitSystem = useTwinStore((s) => s.setUnitSystem);
  const setSectionCut = useTwinStore((s) => s.setSectionCut);
  const resetSectionCut = useTwinStore((s) => s.resetSectionCut);
  const setExplodedFactor = useTwinStore((s) => s.setExplodedFactor);
  const setFirstPersonMode = useTwinStore((s) => s.setFirstPersonMode);
  const requestVrToggle = useTwinStore((s) => s.requestVrToggle);
  const toggleLightingMode = useTwinStore((s) => s.toggleLightingMode);
  const setShowNavMesh = useTwinStore((s) => s.setShowNavMesh);
  const setAnimateFlows = useTwinStore((s) => s.setAnimateFlows);
  const setShowFlowLegend = useTwinStore((s) => s.setShowFlowLegend);
  const toggleMaximizeCanvas = useTwinStore((s) => s.toggleMaximizeCanvas);
  const setShowExportModal = useTwinStore((s) => s.setShowExportModal);
  const setShowXRModal = useTwinStore((s) => s.setShowXRModal);
  const setShowAIPlannerModal = useTwinStore((s) => s.setShowAIPlannerModal);
  const setShowCadOcrModal = useTwinStore((s) => s.setShowCadOcrModal);
  const setShowModelsGallery = useTwinStore((s) => s.setShowModelsGallery);
  const setShowQuickSearch = useTwinStore((s) => s.setShowQuickSearch);
  const setShowShortcutsModal = useTwinStore((s) => s.setShowShortcutsModal);
  const setShowMayaChat = useTwinStore((s) => s.setShowMayaChat);
  const setShowCameraManager = useTwinStore((s) => s.setShowCameraManager);
  const openRackDesigner = useTwinStore((s) => s.openRackDesigner);
  const setShowSaveValidationModal = useTwinStore((s) => s.setShowSaveValidationModal);
  const setAutoSaveEnabled = useTwinStore((s) => s.setAutoSaveEnabled);
  const setShowAuditTrailModal = useTwinStore((s) => s.setShowAuditTrailModal);
  const refreshValidation = useTwinStore((s) => s.refreshValidation);
  const setRightTab = useTwinStore((s) => s.setRightTab);
  const setLeftTab = useTwinStore((s) => s.setLeftTab);
  const saveProjectToLocal = useTwinStore((s) => s.saveProjectToLocal);
  const createSnapshot = useTwinStore((s) => s.createSnapshot);
  const showToast = useTwinStore((s) => s.showToast);

  const heatmapMetric = useTelemetryStore((s) => s.heatmapMetric);
  const setHeatmapMetric = useTelemetryStore((s) => s.setHeatmapMetric);
  const openDashboard = useTelemetryStore((s) => s.openDashboard);
  const readings = useTelemetryStore((s) => s.readings);

  const activeAlarmCount = Object.values(readings).filter((r) => r.status === 'alarm').length;
  const openGmpModal = useGmpStore((s) => s.openGmpModal);
  const openQrLabelModal = useGmpStore((s) => s.openQrLabelModal);
  const openResourceSchedulingModal = useGmpStore((s) => s.openResourceSchedulingModal);
  const heldSchedulesCount = useGmpStore(
    (s) => s.resourceAssignments.filter((a) => a.status === 'telemetry-hold').length
  );
  const showMiniMap = useGmpStore((s) => s.showMiniMap);
  const setShowMiniMap = useGmpStore((s) => s.setShowMiniMap);
  const overdueWorkOrders = useGmpStore((s) => s.workOrders.filter((w) => w.status === 'overdue').length);
  const selected = useTwinStore((s) => s.selected);
  const openRiskModal = useRiskIncidentStore((s) => s.openRiskModal);
  const openAssetPdfModal = useRiskIncidentStore((s) => s.openAssetPdfModal);
  const openRiskCount = useRiskIncidentStore(
    (s) => s.incidents.filter((i) => i.status === 'open' || i.status === 'investigating').length
  );
  const openAclModal = useAclStore((s) => s.openAclModal);
  const aclUsers = useAclStore((s) => s.users);
  const aclRoles = useAclStore((s) => s.roles);
  const aclGroups = useAclStore((s) => s.groups);
  const activeAclUserId = useAclStore((s) => s.activeAclUserId);
  const aclCanEdit = (() => {
    const activeUser = getActiveAclUser({ users: aclUsers, activeAclUserId });
    if (!activeUser) return true;
    if (activeUser.status === 'suspended') return false;
    return computeEffectivePermissions(activeUser, aclRoles, aclGroups).includes('spatial.edit');
  })();
  const isReadOnly = workspaceMode === 'view' || !aclCanEdit;

  const { user, signInWithGoogle, getIdToken } = useAuth();
  const [savingCloud, setSavingCloud] = useState(false);

  // Clean Hover/Click Popovers (replaces cluttered always-visible toolbars)
  const [openMenu, setOpenMenu] = useState<'none' | 'tools' | 'ortho' | 'inspect' | 'more'>('none');
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu('none');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu('none');
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeFloor = scene.floors.find((f) => f.id === activeFloorId);

  const handleCloudSave = async () => {
    saveProjectToLocal();
    if (!user) {
      showToast('Saved locally. Sign in with Google to synchronize to cloud.', 'info');
      return;
    }
    setSavingCloud(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Missing auth token');
      const res = await fetch(`/api/projects/${encodeURIComponent(scene.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: scene.name,
          code: scene.code,
          description: scene.description,
          industry: scene.industry,
          unitSystem: scene.unitSystem,
          revision: scene.revision,
          sceneData: scene,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      showToast('Synchronized project to Cloud Workspace', 'success');
    } catch {
      showToast('Saved locally. Cloud sync will retry when available.', 'warning');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleQuickSnapshot = async () => {
    const label = `Revision ${scene.revision}.${useTwinStore.getState().snapshots.length + 1}`;
    const snapObj = createSnapshot(label);
    if (user) {
      try {
        const token = await getIdToken();
        if (token) {
          await fetch(`/api/projects/${encodeURIComponent(scene.id)}/snapshots`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              id: snapObj.id,
              versionTag: snapObj.versionTag,
              label: snapObj.label,
              summary: snapObj.summary,
              sceneData: snapObj.sceneData,
            }),
          });
        }
      } catch {
        // local snapshot already created
      }
    }
  };

  const StairIcon = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 shrink-0">
      <path d="M4 20h4v-4h4v-4h4V8h4V4" />
      <path d="M4 12l8-8" />
      <path d="M9 4h3v3" />
    </svg>
  );

  const tools: { id: ToolMode; label: string; icon: React.ReactNode; shortcut: string; onPick?: () => void }[] = [
    { id: 'select', label: t.toolbar.select, icon: <MousePointer2 className="w-3.5 h-3.5" />, shortcut: 'V' },
    {
      id: 'draw-room',
      label: t.toolbar.room,
      icon: <Square className="w-3.5 h-3.5" />,
      shortcut: 'R',
      onPick: () => {
        setLeftTab('spaces');
        if (viewMode === '3d-perspective' || viewMode === '3d-ortho') setViewMode('split');
      },
    },
    {
      id: 'draw-wall',
      label: t.toolbar.wall,
      icon: <PenTool className="w-3.5 h-3.5" />,
      shortcut: 'W',
      onPick: () => {
        if (viewMode === '3d-perspective' || viewMode === '3d-ortho') setViewMode('split');
      },
    },
    { id: 'place-door', label: t.toolbar.door, icon: <DoorOpen className="w-3.5 h-3.5" />, shortcut: 'D' },
    { id: 'place-window', label: t.toolbar.window, icon: <AppWindow className="w-3.5 h-3.5" />, shortcut: 'N' },
    { id: 'place-staircase', label: t.toolbar.staircase, icon: StairIcon, shortcut: 'T' },
    {
      id: 'place-object',
      label: t.toolbar.equipment,
      icon: <Box className="w-3.5 h-3.5" />,
      shortcut: 'E',
      onPick: () => setLeftTab('objects'),
    },
    {
      id: 'paint-material',
      label: t.toolbar.paint,
      icon: <PaintBucket className="w-3.5 h-3.5" />,
      shortcut: 'B',
      onPick: () => setRightTab('materials'),
    },
    {
      id: 'draw-flow',
      label: t.toolbar.flowRoute,
      icon: <Waypoints className="w-3.5 h-3.5" />,
      shortcut: 'F',
      onPick: () => {
        setRightTab('flows');
        if (viewMode === '3d-perspective' || viewMode === '3d-ortho') setViewMode('split');
      },
    },
    { id: 'place-camera', label: t.toolbar.camera, icon: <Camera className="w-3.5 h-3.5" />, shortcut: 'C' },
    { id: 'measure', label: t.toolbar.measure, icon: <Ruler className="w-3.5 h-3.5" />, shortcut: 'M' },
  ];

  const currentToolMeta = tools.find((item) => item.id === activeTool) ?? tools[0];
  const orthoOptions: OrthoPreset[] = ['isometric', 'top', 'front', 'back', 'left', 'right', 'bottom'];

  return (
    <header
      ref={headerRef}
      className="relative h-13 sm:h-14 w-full min-w-0 bg-white dark:bg-[#121216] border-b border-zinc-200 dark:border-zinc-800/90 px-2 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 z-[45]"
    >
      {/* ZONE 1 (Start): Overview + Active Floor + Search + Undo/Redo */}
      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 max-w-[300px] sm:max-w-[340px]">
        <IconTooltip label={t.toolbar.backToHub} align="left">
          <button
            type="button"
            onClick={() => setScreen('hub')}
            aria-label={t.toolbar.backToHub}
            className="flex items-center justify-center h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] text-zinc-700 dark:text-zinc-200 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-300 transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </button>
        </IconTooltip>

        <select
          aria-label="Active Floor or Campus View"
          value={
            drillLevel === 'campus'
              ? '__SITE__'
              : showAllFloors
                ? '__ALL_FLOORS__'
                : activeFloorId
          }
          onChange={(e) => {
            const val = e.target.value;
            if (val === '__SITE__') {
              drillInto('campus');
            } else if (val === '__ALL_FLOORS__') {
              drillInto('building', activeBuildingId);
              setShowAllFloors(true);
            } else {
              setShowAllFloors(false);
              setActiveFloor(val);
            }
          }}
          className="h-9 px-2 text-xs font-medium rounded-xl bg-zinc-100 dark:bg-[#18181F] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 min-w-[74px] flex-1 max-w-[186px] truncate focus:outline-none focus:border-violet-500"
        >
          <option value="__SITE__">{t.toolbar.allBuildingsSite}</option>
          <option value="__ALL_FLOORS__">{t.toolbar.allFloorsBuilding}</option>
          {scene.floors.map((fl) => (
            <option key={fl.id} value={fl.id}>
              {fl.code} — {fl.name}
            </option>
          ))}
        </select>

        {/* Global Ctrl+K Search Icon */}
        <IconTooltip label={t.toolbar.searchQuick} shortcut="⌘K">
          <button
            type="button"
            onClick={() => setShowQuickSearch(true)}
            aria-label={t.toolbar.searchQuick}
            className="flex items-center justify-center gap-1.5 h-9 w-9 2xl:w-auto 2xl:px-2.5 rounded-xl bg-zinc-100 dark:bg-[#18181F] border border-zinc-200 dark:border-zinc-800 hover:border-violet-500/70 text-xs text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4 text-violet-500 shrink-0" />
            <kbd className="hidden 2xl:inline px-1 py-0.5 text-[9.5px] font-mono rounded bg-white dark:bg-[#111116] border border-zinc-200 dark:border-zinc-700 text-zinc-500">
              ⌘K
            </kbd>
          </button>
        </IconTooltip>

        {/* Compact Undo / Redo (also available in More menu on narrower viewports) */}
        <div className="hidden 2xl:flex items-center gap-0.5 ps-1 border-s border-zinc-200 dark:border-zinc-800 shrink-0">
          <IconTooltip label={t.toolbar.undo} shortcut="Ctrl+Z">
            <button
              type="button"
              onClick={undo}
              disabled={past.length === 0}
              aria-label={t.toolbar.undo}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 transition-colors cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
          </IconTooltip>
          <IconTooltip label={t.toolbar.redo} shortcut="Ctrl+Y">
            <button
              type="button"
              onClick={redo}
              disabled={future.length === 0}
              aria-label={t.toolbar.redo}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 transition-colors cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </IconTooltip>
        </div>
      </div>

      {/* ZONE 2 (Center): Responsive Icon Controls — Mode, CAD Tools, View Dim, 3D Inspection, Walkthrough, VR */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Clear Design / View Mode Toggle */}
        <div className="flex items-center bg-zinc-100 dark:bg-[#18181F] p-0.5 rounded-xl border border-zinc-200 dark:border-zinc-800 shrink-0">
          <IconTooltip label={aclCanEdit ? t.toolbar.design : 'ACL Read-Only'}>
            <button
              type="button"
              onClick={() => {
                if (!aclCanEdit) {
                  showToast('ACL Read-Only: active user role cannot enter Design Mode.', 'warning');
                  return;
                }
                setWorkspaceMode('design');
              }}
              aria-label={t.toolbar.design}
              className={`h-8 px-2 xl:px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                !isReadOnly
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              } ${!aclCanEdit ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">{t.toolbar.design}</span>
            </button>
          </IconTooltip>
          <IconTooltip label={t.toolbar.view}>
            <button
              type="button"
              onClick={() => setWorkspaceMode('view')}
              aria-label={t.toolbar.view}
              className={`h-8 px-2 xl:px-2.5 rounded-lg flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isReadOnly
                  ? 'bg-amber-500 text-zinc-950 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {!aclCanEdit ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Eye className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden xl:inline">{t.toolbar.view}</span>
            </button>
          </IconTooltip>
        </div>

        {/* CAD Authoring Tools — Reliable Click-to-Toggle Popover */}
        <div className="relative hidden sm:block">
          <IconTooltip
            label={activeTool === 'select' ? t.toolbar.cadToolsTitle : `${t.toolbar.tools}: ${currentToolMeta.label}`}
            disabled={openMenu === 'tools'}
          >
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'tools' ? 'none' : 'tools'))}
              aria-label={t.toolbar.cadToolsTitle}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'tools'}
              className={`flex items-center justify-center gap-0.5 h-9 px-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                activeTool !== 'select' || openMenu === 'tools'
                  ? 'border-violet-500/70 bg-violet-500/12 text-violet-700 dark:text-violet-300'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#18181F] text-zinc-700 dark:text-zinc-200 hover:border-violet-500/60'
              }`}
            >
              {activeTool === 'select' ? <Wrench className="w-4 h-4 text-violet-500" /> : currentToolMeta.icon}
              <ChevronDown className={`w-3 h-3 opacity-60 transition-transform ${openMenu === 'tools' ? 'rotate-180' : ''}`} />
            </button>
          </IconTooltip>

          {openMenu === 'tools' && (
            <div className="absolute start-0 top-full pt-1.5 z-50">
              <div className="w-72 max-w-[calc(100vw-24px)] max-h-[calc(100vh-80px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#15151C] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-3 space-y-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-900 dark:text-white">{t.toolbar.cadToolsTitle}</span>
                  <span className="font-mono text-zinc-400">A-Z</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {tools.map((toolItem) => {
                    const toolBlocked = isReadOnly && toolItem.id !== 'select' && toolItem.id !== 'measure';
                    return (
                      <button
                        key={toolItem.id}
                        disabled={toolBlocked}
                        onClick={() => {
                          setActiveTool(toolItem.id);
                          toolItem.onPick?.();
                          setOpenMenu('none');
                        }}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                          activeTool === toolItem.id
                            ? 'bg-violet-600 text-white shadow-xs'
                            : toolBlocked
                              ? 'bg-zinc-100/60 dark:bg-[#181820]/60 text-zinc-400 opacity-45 cursor-not-allowed'
                              : 'bg-zinc-50 dark:bg-[#1B1B24] text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/15 hover:text-violet-600 dark:hover:text-violet-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {toolItem.icon}
                          <span className="truncate">{toolItem.label}</span>
                        </span>
                        <kbd
                          className={`text-[9.5px] font-mono px-1 rounded ${
                            activeTool === toolItem.id ? 'bg-white/20 text-white' : 'text-zinc-400'
                          }`}
                        >
                          {toolItem.shortcut}
                        </kbd>
                      </button>
                    );
                  })}
                </div>

                {/* Transform Gizmo + Snap/Grid Quick Row */}
                <div className="pt-2.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'translate', icon: <Move className="w-3.5 h-3.5" />, title: 'Move Gizmo' },
                        { id: 'rotate', icon: <RotateCw className="w-3.5 h-3.5" />, title: 'Rotate Gizmo' },
                        { id: 'scale', icon: <Scale className="w-3.5 h-3.5" />, title: 'Scale Gizmo' },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        onClick={() => {
                          setActiveTool('select');
                          setTransformMode(g.id);
                        }}
                        title={g.title}
                        className={`p-1.5 rounded-lg transition-colors ${
                          transformMode === g.id
                            ? 'bg-violet-600 text-white'
                            : 'bg-zinc-100 dark:bg-[#1B1B24] text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        {g.icon}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => updateSnap({ enabled: !snap.enabled })}
                      title={`Snap (${snap.enabled ? 'On' : 'Off'})`}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 ${
                        snap.enabled
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/40'
                          : 'bg-zinc-100 dark:bg-[#1B1B24] text-zinc-500'
                      }`}
                    >
                      <Magnet className="w-3 h-3" />
                      Snap
                    </button>
                    <button
                      onClick={() => updateSnap({ showGrid: !snap.showGrid })}
                      title="Toggle Architectural Grid"
                      className={`p-1.5 rounded-lg ${
                        snap.showGrid
                          ? 'bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-white'
                          : 'bg-zinc-100 dark:bg-[#1B1B24] text-zinc-400'
                      }`}
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Keyboard Shortcuts Cheat Sheet Link */}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu('none');
                    setShowShortcutsModal(true);
                  }}
                  className="w-full mt-1 pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Keyboard className="w-3.5 h-3.5 text-violet-500" />
                    <span>CAD Shortcuts Cheat Sheet</span>
                  </span>
                  <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                    ?
                  </kbd>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact View Mode Switcher */}
        <div className="relative flex items-center bg-zinc-100 dark:bg-[#18181F] p-0.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <IconTooltip label="2D Architectural Plan">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`h-8 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {t.toolbar.mode2d}
            </button>
          </IconTooltip>
          <IconTooltip label="3D Perspective Digital Twin">
            <button
              type="button"
              onClick={() => setViewMode('3d-perspective')}
              className={`h-8 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '3d-perspective'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {t.toolbar.mode3d}
            </button>
          </IconTooltip>
          <IconTooltip label="3D Orthographic Presets" className="hidden md:inline-flex">
            <button
              type="button"
              onClick={() => {
                setViewMode('3d-ortho');
                setOpenMenu((m) => (m === 'ortho' ? 'none' : 'ortho'));
              }}
              aria-label="3D Orthographic View"
              className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === '3d-ortho'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
            </button>
          </IconTooltip>
          <IconTooltip label="2D + 3D Split View" className="hidden lg:inline-flex">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              aria-label="2D + 3D Split View"
              className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
          </IconTooltip>

          {openMenu === 'ortho' && (
            <div className="absolute end-0 top-full mt-1.5 bg-white dark:bg-[#15151C] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-1.5 w-36 z-50">
              {orthoOptions.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setOrthoPreset(p);
                    setOpenMenu('none');
                  }}
                  className={`w-full text-start px-2.5 py-1.5 rounded-xl text-xs capitalize transition-colors cursor-pointer ${
                    orthoPreset === p
                      ? 'bg-violet-600 text-white font-medium'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3D Inspection, Heatmaps, Section Cut & Decomposition — Reliable Click-to-Toggle Popover */}
        <div className="relative hidden md:block">
          <IconTooltip label={t.toolbar.heatmap} disabled={openMenu === 'inspect'}>
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'inspect' ? 'none' : 'inspect'))}
              aria-label={t.toolbar.heatmap}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'inspect'}
              className={`relative flex items-center justify-center gap-0.5 h-9 px-2 rounded-xl border transition-colors cursor-pointer ${
                heatmapMetric !== 'none' || sectionCutEnabled || explodedFactor > 0 || openMenu === 'inspect'
                  ? 'border-amber-500/70 bg-amber-500/12 text-amber-600 dark:text-amber-300'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#18181F] text-zinc-700 dark:text-zinc-200 hover:border-amber-500/60'
              }`}
            >
              <Thermometer className="w-4 h-4 text-amber-500" />
              <ChevronDown className={`w-3 h-3 opacity-60 transition-transform ${openMenu === 'inspect' ? 'rotate-180' : ''}`} />
              {(heatmapMetric !== 'none' || sectionCutEnabled || explodedFactor > 0) && (
                <span className="absolute -top-0.5 -end-0.5 w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
          </IconTooltip>

          {openMenu === 'inspect' && (
            <div className="absolute end-0 top-full pt-1.5 z-50">
              <div className="w-72 max-w-[calc(100vw-24px)] max-h-[calc(100vh-80px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#15151C] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-3.5 space-y-3.5">
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-900 dark:text-white">
                    {t.toolbar.heatmap}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'none', label: 'Off', icon: null },
                        { id: 'temperature', label: 'Temp', icon: <Thermometer className="w-3 h-3" /> },
                        { id: 'humidity', label: 'RH%', icon: <Droplets className="w-3 h-3" /> },
                        { id: 'pressure', label: 'ΔP', icon: <Gauge className="w-3 h-3" /> },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setHeatmapMetric(m.id)}
                        className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                          heatmapMetric === m.id
                            ? 'bg-amber-500 text-zinc-950 font-semibold'
                            : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        {m.icon}
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-200">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sectionCutEnabled}
                        onChange={(e) =>
                          setSectionCut(
                            e.target.checked,
                            activeFloor?.height ? Number((activeFloor.height * 0.55).toFixed(1)) : 2.2,
                            sectionCutAxis,
                            sectionCutFlipped
                          )
                        }
                        className="accent-violet-500"
                      />
                      <Scissors className="w-3.5 h-3.5 text-violet-500" />
                      <span>Section Cut</span>
                    </label>
                    {sectionCutEnabled && (
                      <button
                        onClick={resetSectionCut}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-violet-600 hover:text-white text-[10px] font-medium"
                      >
                        <RotateCcw className="w-2.5 h-2.5" /> Reset
                      </button>
                    )}
                  </div>
                  {sectionCutEnabled && (
                    <div className="space-y-1.5 pl-1">
                      <div className="flex items-center gap-1">
                        {(['y', 'x', 'z'] as const).map((ax) => (
                          <button
                            key={ax}
                            onClick={() => {
                              const defVal =
                                ax === 'y'
                                  ? Number(((activeFloor?.height ?? 4) * 0.55).toFixed(1))
                                  : ax === 'x'
                                    ? Number(((activeFloor?.width ?? 30) * 0.5).toFixed(1))
                                    : Number(((activeFloor?.depth ?? 20) * 0.5).toFixed(1));
                              setSectionCut(true, defVal, ax, sectionCutFlipped);
                            }}
                            className={`flex-1 py-0.5 rounded-lg font-mono text-[10px] uppercase font-semibold ${
                              sectionCutAxis === ax
                                ? 'bg-violet-600 text-white'
                                : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-500'
                            }`}
                          >
                            {ax}
                          </button>
                        ))}
                        <button
                          onClick={() =>
                            setSectionCut(true, sectionCutHeight, sectionCutAxis, !sectionCutFlipped)
                          }
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-medium ${
                            sectionCutFlipped
                              ? 'bg-amber-500 text-zinc-950 font-semibold'
                              : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-500'
                          }`}
                        >
                          Flip
                        </button>
                      </div>
                      <div className="flex justify-between text-[11px] font-mono text-zinc-500">
                        <span>Plane ({sectionCutAxis.toUpperCase()})</span>
                        <span>{sectionCutHeight.toFixed(1)} m</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={
                          sectionCutAxis === 'y'
                            ? Math.max(6, (activeFloor?.height ?? 4) + 1)
                            : sectionCutAxis === 'x'
                              ? activeFloor?.width ?? 36
                              : activeFloor?.depth ?? 24
                        }
                        step={0.1}
                        value={sectionCutHeight}
                        onChange={(e) =>
                          setSectionCut(true, Number(e.target.value), sectionCutAxis, sectionCutFlipped)
                        }
                        className="w-full accent-violet-500"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[11px] text-zinc-600 dark:text-zinc-300">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Layers className="w-3.5 h-3.5 text-amber-500" /> Floor Decomposition
                      </span>
                      <span className="font-mono tabular-nums text-amber-500 font-semibold">
                        {Math.round(explodedFactor * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={explodedFactor}
                      onChange={(e) => setExplodedFactor(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                    <div className="grid grid-cols-3 gap-1">
                      {[0, 0.5, 1].map((preset) => (
                        <button
                          key={preset}
                          onClick={() => setExplodedFactor(preset)}
                          className={`py-1 rounded-lg text-[10px] font-mono font-semibold transition-colors ${
                            Math.abs(explodedFactor - preset) < 0.04
                              ? 'bg-amber-500 text-zinc-950'
                              : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                          }`}
                        >
                          {preset === 0 ? 'Stacked 0%' : preset === 0.5 ? 'Split 50%' : 'Decomp 100%'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-2 gap-1.5 text-[11px]">
                    <button
                      onClick={toggleLightingMode}
                      className={`py-1.5 px-2 rounded-xl font-medium flex items-center justify-center gap-1 ${
                        lightingMode === 'night'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {lightingMode === 'night' ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                      {lightingMode === 'night' ? t.toolbar.dayMode : t.toolbar.nightMode}
                    </button>
                    <button
                      onClick={() => setShowNavMesh(!showNavMesh)}
                      className={`py-1.5 px-2 rounded-xl font-medium flex items-center justify-center gap-1 ${
                        showNavMesh
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {t.viewport.navMesh} {showNavMesh ? t.common.on : t.common.off}
                    </button>
                    <button
                      onClick={() => setAnimateFlows(!animateFlows)}
                      className={`py-1.5 px-2 rounded-xl font-medium flex items-center justify-center gap-1 ${
                        animateFlows
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {t.panels.flows}
                    </button>
                    <button
                      onClick={() => setShowFlowLegend(!showFlowLegend)}
                      className={`py-1.5 px-2 rounded-xl font-medium flex items-center justify-center gap-1 ${
                        showFlowLegend
                          ? 'bg-zinc-800 text-white dark:bg-zinc-700'
                          : 'bg-zinc-100 dark:bg-[#1D1D26] text-zinc-500'
                      }`}
                    >
                      {showFlowLegend ? t.common.on : t.common.off}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Character Walkthrough Icon (1st / 3rd Person) */}
        <IconTooltip label={t.toolbar.walkthrough}>
          <button
            type="button"
            onClick={() => {
              if (!firstPersonMode && viewMode === '2d') setViewMode('3d-perspective');
              setFirstPersonMode(!firstPersonMode);
            }}
            aria-label={t.toolbar.walkthrough}
            className={`flex items-center justify-center h-9 w-9 rounded-xl border transition-colors cursor-pointer ${
              firstPersonMode
                ? 'border-violet-500 bg-violet-600 text-white shadow-sm'
                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#18181F] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
            }`}
          >
            <Footprints className={`w-4 h-4 ${firstPersonMode ? 'text-white' : 'text-violet-500'}`} />
          </button>
        </IconTooltip>

        {/* WebXR VR Immersion Icon */}
        <IconTooltip
          label={
            vrSessionActive && (vrMode === 'webxr' || vrMode === 'stereo-preview')
              ? t.toolbar.exitVr
              : t.toolbar.vrMode
          }
          className="hidden lg:inline-flex"
        >
          <button
            type="button"
            onClick={() => {
              if (!vrSessionActive && viewMode === '2d') {
                setViewMode('3d-perspective');
                setTimeout(() => requestXrToggle('vr'), 80);
              } else {
                requestXrToggle('vr');
              }
            }}
            aria-label={t.toolbar.vrMode}
            className={`flex items-center justify-center h-9 w-9 rounded-xl border transition-colors cursor-pointer ${
              vrSessionActive && (vrMode === 'webxr' || vrMode === 'stereo-preview')
                ? 'border-cyan-400 bg-cyan-500 text-zinc-950 shadow-sm'
                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#18181F] text-zinc-700 dark:text-zinc-200 hover:border-cyan-500'
            }`}
          >
            <Glasses
              className={`w-4 h-4 ${
                vrSessionActive && (vrMode === 'webxr' || vrMode === 'stereo-preview')
                  ? 'text-zinc-950'
                  : 'text-cyan-500'
              }`}
            />
          </button>
        </IconTooltip>

        {/* WebXR AR Mode Icon */}
        <IconTooltip
          label={
            vrSessionActive && (vrMode === 'webxr-ar' || vrMode === 'ar-passthrough')
              ? t.toolbar.exitAr
              : t.toolbar.arMode
          }
          className="hidden xl:inline-flex"
        >
          <button
            type="button"
            onClick={() => {
              if (!vrSessionActive && viewMode === '2d') {
                setViewMode('3d-perspective');
                setTimeout(() => requestXrToggle('ar'), 80);
              } else {
                requestXrToggle('ar');
              }
            }}
            aria-label={t.toolbar.arMode}
            className={`flex items-center justify-center h-9 px-2 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
              vrSessionActive && (vrMode === 'webxr-ar' || vrMode === 'ar-passthrough')
                ? 'border-emerald-400 bg-emerald-500 text-zinc-950 shadow-sm'
                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#18181F] text-emerald-500 hover:border-emerald-500'
            }`}
          >
            AR
          </button>
        </IconTooltip>
      </div>

      {/* ZONE 3 (End): Minimal Icon Actions with Responsive Collapsing & Full i18n */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Validate & Save */}
        <IconTooltip
          label={validationIssues.length > 0 ? `${t.toolbar.saveValidate} (${validationIssues.length})` : t.toolbar.saveValidate}
          shortcut="Ctrl+S"
          className="hidden sm:inline-flex"
        >
          <button
            type="button"
            onClick={() => {
              refreshValidation();
              setShowSaveValidationModal(true);
            }}
            aria-label={t.toolbar.saveValidate}
            className={`relative flex items-center justify-center h-9 w-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
              validationIssues.length > 0
                ? 'border-amber-500/60 bg-amber-500/12 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20'
                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
            }`}
          >
            <Save className="w-4 h-4" />
            {validationIssues.length > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-zinc-950 font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                {validationIssues.length}
              </span>
            )}
          </button>
        </IconTooltip>

        {/* Auto-save Icon Toggle */}
        <IconTooltip
          label={autoSaveEnabled ? `${t.toolbar.autoSaveOn} (${autoSaveSecondsLeft}s)` : t.toolbar.autoSaveOff}
          className="hidden 2xl:inline-flex"
        >
          <button
            type="button"
            role="switch"
            aria-checked={autoSaveEnabled}
            aria-label={t.toolbar.autoSaveOn}
            onClick={() => setAutoSaveEnabled(!autoSaveEnabled)}
            className={`relative flex items-center justify-center h-9 w-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
              autoSaveEnabled
                ? 'border-violet-500/70 bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25'
                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] text-zinc-500 hover:border-violet-500/50'
            }`}
          >
            <Timer className="w-4 h-4" />
            <span
              className={`absolute bottom-1 end-1 w-2 h-2 rounded-full ${
                autoSaveEnabled ? 'bg-emerald-400' : 'bg-zinc-400 dark:bg-zinc-600'
              }`}
            />
          </button>
        </IconTooltip>

        {/* Global Voice Command Listener ("Maya, ...") */}
        <IconTooltip label={t.toolbar.voiceCommand} className="hidden md:inline-flex">
          <GlobalVoiceCommandListener />
        </IconTooltip>

        {/* Maya AI Icon Button */}
        <IconTooltip label={t.toolbar.mayaAi}>
          <button
            type="button"
            onClick={() => setShowMayaChat(!showMayaChat)}
            aria-label={t.toolbar.mayaAi}
            className="flex items-center justify-center gap-1.5 h-9 w-9 2xl:w-auto 2xl:px-3 rounded-xl gradian-violet-amber text-white text-xs font-semibold shadow-sm hover:opacity-95 transition-opacity shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden 2xl:inline">{t.toolbar.mayaAi}</span>
          </button>
        </IconTooltip>

        {/* MAYA Life Studio Dedicated Page */}
        <IconTooltip label={t.toolbar.mayaLife} className="hidden xl:inline-flex">
          <button
            type="button"
            onClick={() => setScreen('maya-life')}
            aria-label={t.toolbar.mayaLife}
            className="flex items-center justify-center h-9 w-9 rounded-xl border border-violet-500/40 bg-violet-500/12 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 shrink-0 transition-colors cursor-pointer"
          >
            <Bot className="w-4 h-4" />
          </button>
        </IconTooltip>

        {/* Live Telemetry Icon */}
        <IconTooltip label={activeAlarmCount > 0 ? `${t.toolbar.telemetry} (${activeAlarmCount})` : t.toolbar.telemetry} className="hidden lg:inline-flex">
          <button
            type="button"
            onClick={() => openDashboard({ tab: 'trends' })}
            aria-label={t.toolbar.telemetry}
            className="relative flex items-center justify-center h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] hover:border-violet-500 text-zinc-800 dark:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            <Activity className={`w-4 h-4 ${activeAlarmCount > 0 ? 'text-rose-500' : 'text-amber-500'}`} />
            {activeAlarmCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                {activeAlarmCount}
              </span>
            )}
          </button>
        </IconTooltip>

        {/* GMP Ops Icon */}
        <IconTooltip label={t.toolbar.gmpOps} className="hidden xl:inline-flex">
          <button
            type="button"
            onClick={() => openGmpModal({ tab: 'lines' })}
            aria-label={t.toolbar.gmpOps}
            className="relative flex items-center justify-center h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] hover:border-emerald-500 text-zinc-800 dark:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4 text-emerald-500" />
            {overdueWorkOrders > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                {overdueWorkOrders}
              </span>
            )}
          </button>
        </IconTooltip>

        {/* Resource Schedule Icon */}
        <IconTooltip label={t.toolbar.scheduling} className="hidden 2xl:inline-flex">
          <button
            type="button"
            onClick={() => openResourceSchedulingModal(null)}
            aria-label={t.toolbar.scheduling}
            className="relative flex items-center justify-center h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] hover:border-violet-500 text-zinc-800 dark:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            <CalendarClock className="w-4 h-4 text-violet-500" />
            {heldSchedulesCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-zinc-950 font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                {heldSchedulesCount}
              </span>
            )}
          </button>
        </IconTooltip>

        {/* CAD / SVG OCR Icon */}
        <IconTooltip label={t.toolbar.cadOcr} className="hidden 2xl:inline-flex">
          <button
            type="button"
            onClick={() => setShowCadOcrModal(true)}
            aria-label={t.toolbar.cadOcr}
            className="flex items-center justify-center h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] hover:border-cyan-500 text-zinc-800 dark:text-zinc-200 shrink-0 transition-colors cursor-pointer"
          >
            <ScanText className="w-4 h-4 text-cyan-400" />
          </button>
        </IconTooltip>

        {/* QR Scanner Icon */}
        <IconTooltip label={t.toolbar.qrScanner} className="hidden 2xl:inline-flex">
          <button
            type="button"
            onClick={() => openQrLabelModal('scanner')}
            aria-label={t.toolbar.qrScanner}
            className="flex items-center justify-center h-9 w-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] hover:border-amber-500 text-zinc-700 dark:text-zinc-200 transition-colors shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-amber-500" />
          </button>
        </IconTooltip>

        {/* Modern Ellipsis Overflow Menu */}
        <div className="relative">
          <IconTooltip label={t.toolbar.moreTitle} align="right" disabled={openMenu === 'more'}>
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'more' ? 'none' : 'more'))}
              aria-label={t.toolbar.more}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'more'}
              className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                openMenu === 'more'
                  ? 'border-violet-500 bg-violet-500/15 text-violet-500'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] text-zinc-600 dark:text-zinc-300 hover:border-violet-500/60'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </IconTooltip>

          {openMenu === 'more' && (
            <div className="absolute end-0 top-full mt-1.5 w-68 max-w-[calc(100vw-24px)] max-h-[82vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#15151C] border border-zinc-200 dark:border-zinc-800 shadow-2xl p-2 space-y-1 z-50">
              {/* Quick History + Compact Actions Row for narrow viewports */}
              <div className="flex 2xl:hidden items-center gap-1 pb-1.5 mb-1 border-b border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    undo();
                    setOpenMenu('none');
                  }}
                  disabled={past.length === 0}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-[#1D1D26] text-xs font-medium text-zinc-700 dark:text-zinc-200 disabled:opacity-35 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" /> {t.toolbar.undo}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    redo();
                    setOpenMenu('none');
                  }}
                  disabled={future.length === 0}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-[#1D1D26] text-xs font-medium text-zinc-700 dark:text-zinc-200 disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" /> {t.toolbar.redo}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('split');
                    setOpenMenu('none');
                  }}
                  className="lg:hidden px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-[#1D1D26] text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  title={t.toolbar.modeSplit}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {t.toolbar.studiosSection}
              </div>
              <button
                onClick={() => {
                  openDashboard({ tab: 'trends' });
                  setOpenMenu('none');
                }}
                className="w-full flex lg:hidden items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-amber-500/12 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-amber-500" />
                  <span>{t.toolbar.telemetry}</span>
                </span>
                {activeAlarmCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-mono text-[9.5px] font-bold">
                    {activeAlarmCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  refreshValidation();
                  setShowSaveValidationModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex sm:hidden items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-emerald-500/12 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4 text-emerald-500" />
                <span>{t.toolbar.saveValidate}</span>
              </button>
              <button
                onClick={() => {
                  setScreen('maya-life');
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
              >
                <Bot className="w-4 h-4 text-violet-500" />
                <span>{t.toolbar.mayaLife}</span>
              </button>
              <button
                onClick={() => {
                  setShowAIPlannerModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
              >
                <Wand2 className="w-4 h-4 text-violet-500" />
                <span>{t.toolbar.aiFloorPlanner}</span>
              </button>
              <button
                onClick={() => {
                  setShowCadOcrModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-cyan-500/12 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
              >
                <ScanText className="w-4 h-4 text-cyan-400" />
                <span>{t.toolbar.cadOcr}</span>
              </button>
              <button
                onClick={() => {
                  setShowModelsGallery(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <LayoutGrid className="w-4 h-4 text-amber-500" />
                <span>{t.toolbar.modelsGallery}</span>
              </button>
              <button
                onClick={() => {
                  setShowCameraManager(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <Camera className="w-4 h-4 text-emerald-500" />
                <span>{t.toolbar.camerasPanel}</span>
              </button>
              <button
                onClick={() => {
                  const firstRack = scene.assets.find(
                    (a) => a.category === 'IT & Data Center' || a.rackConfig
                  );
                  openRackDesigner(firstRack?.id);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <Server className="w-4 h-4 text-violet-500" />
                <span>{t.toolbar.rackDesigner}</span>
              </button>
              <button
                onClick={() => {
                  setShowXRModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <Glasses className="w-4 h-4 text-cyan-500" />
                <span>{t.toolbar.xrStudio}</span>
              </button>
              <button
                onClick={() => {
                  setShowAuditTrailModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-500" />
                  <span>{t.toolbar.auditTrail}</span>
                </span>
                <span className="font-mono text-[10px] text-zinc-400">{auditLog.length}</span>
              </button>

              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {t.toolbar.gmpSection}
              </div>
              <button
                onClick={() => {
                  openRiskModal({ mode: 'heatmap', floorId: activeFloorId });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-amber-500/12 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Flame className="w-4 h-4 text-amber-500" />
                  <span>{t.toolbar.riskHeatmap}</span>
                </span>
                {openRiskCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500 font-mono text-[9.5px] font-bold tabular-nums">
                    {openRiskCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  const selAsset = selected.find((s) => s.type === 'asset');
                  openAssetPdfModal(selAsset?.id ?? null);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-violet-500" />
                <span>{t.toolbar.assetPdf}</span>
              </button>
              <button
                onClick={() => {
                  openResourceSchedulingModal(null);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <CalendarClock className="w-4 h-4 text-violet-500" />
                  <span>{t.toolbar.scheduling}</span>
                </span>
                {heldSchedulesCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-500 font-mono text-[9.5px] font-bold tabular-nums">
                    {heldSchedulesCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  openGmpModal({ tab: 'lines' });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-emerald-500/12 hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors cursor-pointer"
              >
                <GitBranch className="w-4 h-4 text-emerald-500" />
                <span>{t.toolbar.productionLines}</span>
              </button>
              <button
                onClick={() => {
                  openGmpModal({ tab: 'predictive' });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-rose-500/12 hover:text-rose-500 transition-colors cursor-pointer"
              >
                <TrendingDown className="w-4 h-4 text-rose-500" />
                <span>{t.toolbar.predictiveForecast}</span>
              </button>
              <button
                onClick={() => {
                  openGmpModal({ tab: 'workflows' });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-500 transition-colors cursor-pointer"
              >
                <Workflow className="w-4 h-4 text-violet-500" />
                <span>{t.toolbar.gmpWorkflows}</span>
              </button>
              <button
                onClick={() => {
                  openGmpModal({ tab: 'workorders' });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck className="w-4 h-4 text-amber-500" />
                  <span>{t.toolbar.workOrders}</span>
                </span>
                {overdueWorkOrders > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-mono text-[9.5px] font-bold">
                    {overdueWorkOrders}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  openGmpModal({ tab: 'calendar' });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <Calendar className="w-4 h-4 text-violet-400" />
                <span>{t.toolbar.complianceCalendar}</span>
              </button>
              <button
                onClick={() => {
                  openGmpModal({ tab: 'sops' });
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                <BookOpen className="w-4 h-4 text-sky-400" />
                <span>{t.toolbar.sopsWiki}</span>
              </button>
              <button
                onClick={() => {
                  openQrLabelModal('designer');
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-amber-500/12 hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
              >
                <QrCode className="w-4 h-4 text-amber-500" />
                <span>{t.toolbar.qrDesigner}</span>
              </button>
              <button
                onClick={() => {
                  setShowMiniMap(!showMiniMap);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <MapIcon className="w-4 h-4 text-violet-400" />
                  <span>{t.toolbar.miniMap}</span>
                </span>
                <span className={`font-mono text-[10px] font-semibold ${showMiniMap ? 'text-emerald-400' : 'text-zinc-400'}`}>
                  {showMiniMap ? t.common.on : t.common.off}
                </span>
              </button>

              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {t.toolbar.securitySection}
              </div>
              <button
                onClick={() => {
                  openAclModal('users');
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4 text-violet-500" />
                <span>{t.toolbar.aclRoles}</span>
              </button>
              <button
                onClick={() => setAutoSaveEnabled(!autoSaveEnabled)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Timer className={`w-4 h-4 ${autoSaveEnabled ? 'text-violet-500' : 'text-zinc-400'}`} />
                  <span>{t.toolbar.autoSaveIdle}</span>
                </span>
                <span className={`font-mono text-[10px] font-semibold ${autoSaveEnabled ? 'text-violet-500' : 'text-zinc-400'}`}>
                  {autoSaveEnabled ? `${t.common.on} · ${autoSaveSecondsLeft}s` : t.common.off}
                </span>
              </button>
              <button
                onClick={() => {
                  user ? handleCloudSave() : signInWithGoogle();
                  setOpenMenu('none');
                }}
                disabled={savingCloud}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <CloudUpload className="w-4 h-4 text-emerald-500" />
                <span>{savingCloud ? t.toolbar.syncing : user ? t.toolbar.saveCloud : t.toolbar.signInSync}</span>
              </button>
              <button
                onClick={() => {
                  handleQuickSnapshot();
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <History className="w-4 h-4 text-amber-500" />
                <span>{t.toolbar.captureSnapshot}</span>
              </button>
              <button
                onClick={() => {
                  setShowExportModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <Download className="w-4 h-4 text-zinc-400" />
                <span>{t.toolbar.exportReport}</span>
              </button>

              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
              <div className="px-2.5 py-1.5 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-300">
                <span>{t.toolbar.units}</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => setUnitSystem('metric')}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-medium ${
                      scene.unitSystem === 'metric' ? 'bg-violet-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800'
                    }`}
                  >
                    m
                  </button>
                  <button
                    onClick={() => setUnitSystem('imperial')}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-medium ${
                      scene.unitSystem === 'imperial' ? 'bg-violet-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800'
                    }`}
                  >
                    ft
                  </button>
                </div>
              </div>

              <button
                onClick={() => {
                  toggleTheme();
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-violet-500" />
                )}
                <span>{theme === 'dark' ? t.toolbar.lightTheme : t.toolbar.darkTheme}</span>
              </button>

              <button
                onClick={() => {
                  toggleMaximizeCanvas();
                  setOpenMenu('none');
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                {canvasMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                <span>{canvasMaximized ? t.toolbar.restorePanels : t.toolbar.focusViewport}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowShortcutsModal(true);
                  setOpenMenu('none');
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Keyboard className="w-4 h-4 text-violet-500" />
                  <span>CAD Shortcuts</span>
                </span>
                <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                  ?
                </kbd>
              </button>
            </div>
          )}
        </div>

        {/* Extensible Multi-Language Switcher (EN / فارسی) */}
        <LanguageSwitcher variant="compact" />

        {/* Logged-in User Avatar, Online/Offline Status Indicator & Profile/ACL Menu */}
        <UserAvatarMenu onCloudSync={handleCloudSave} savingCloud={savingCloud} />
      </div>
    </header>
  );
};
