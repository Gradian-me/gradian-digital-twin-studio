import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Crosshair,
  DollarSign,
  Download,
  Layers,
  Search,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTwinStore } from '../store/useTwinStore';
import { useI18n } from '../store/useI18nStore';
import {
  evaluateFacilityCost5D,
  exportCost5DCsv,
  formatUsdCompact,
  formatUsdFull,
  type AssetCost5DEvaluation,
  type FiveDBudgetFilter,
  type FiveDMetricMode,
} from '../utils/cost5d';

type CostTab = 'assets' | 'rooms' | 'categories';
type SortKey = 'variancePct' | 'varianceUsd' | 'totalCapexUsd' | 'tco5YearUsd' | 'name';

export const FiveDCostPanel: React.FC = () => {
  const { t, dir } = useI18n();
  const fiveDMode = useTwinStore((s) => s.fiveDMode);
  const fiveDPanelOpen = useTwinStore((s) => s.fiveDPanelOpen);
  const fiveDMetric = useTwinStore((s) => s.fiveDMetric);
  const fiveDBudgetFilter = useTwinStore((s) => s.fiveDBudgetFilter);
  const fiveDFacilityBudgetUsd = useTwinStore((s) => s.fiveDFacilityBudgetUsd);
  const fiveDEnergyRatePerKwh = useTwinStore((s) => s.fiveDEnergyRatePerKwh);
  const fiveDGlobalContingencyPct = useTwinStore((s) => s.fiveDGlobalContingencyPct);

  const scene = useTwinStore((s) => s.scene);
  const activeFloorId = useTwinStore((s) => s.activeFloorId);
  const selected = useTwinStore((s) => s.selected);
  const setFiveDPanelOpen = useTwinStore((s) => s.setFiveDPanelOpen);
  const setFiveDMetric = useTwinStore((s) => s.setFiveDMetric);
  const setFiveDBudgetFilter = useTwinStore((s) => s.setFiveDBudgetFilter);
  const updateFiveDSettings = useTwinStore((s) => s.updateFiveDSettings);
  const updateAsset = useTwinStore((s) => s.updateAsset);
  const updateRoom = useTwinStore((s) => s.updateRoom);
  const selectEntity = useTwinStore((s) => s.selectEntity);
  const focusEntity = useTwinStore((s) => s.focusEntity);
  const setActiveFloor = useTwinStore((s) => s.setActiveFloor);
  const setViewMode = useTwinStore((s) => s.setViewMode);
  const viewMode = useTwinStore((s) => s.viewMode);
  const showToast = useTwinStore((s) => s.showToast);

  const [scope, setScope] = useState<'floor' | 'all'>('floor');
  const [activeTab, setActiveTab] = useState<CostTab>('assets');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('variancePct');
  const [sortDesc, setSortDesc] = useState(true);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [showAssumptions, setShowAssumptions] = useState(false);

  const summary = useMemo(
    () =>
      evaluateFacilityCost5D(scene, scope === 'all' ? 'all' : activeFloorId, {
        globalContingencyPct: fiveDGlobalContingencyPct,
        energyRatePerKwh: fiveDEnergyRatePerKwh,
        facilityBudgetUsd: fiveDFacilityBudgetUsd,
      }),
    [
      scene,
      scope,
      activeFloorId,
      fiveDGlobalContingencyPct,
      fiveDEnergyRatePerKwh,
      fiveDFacilityBudgetUsd,
    ]
  );

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = summary.assets.filter((ev) => {
      if (fiveDBudgetFilter !== 'all' && ev.alertLevel !== fiveDBudgetFilter) return false;
      if (!q) return true;
      return (
        ev.asset.name.toLowerCase().includes(q) ||
        ev.asset.assetId.toLowerCase().includes(q) ||
        ev.asset.category.toLowerCase().includes(q) ||
        ev.roomCode.toLowerCase().includes(q) ||
        ev.roomName.toLowerCase().includes(q)
      );
    });
    const mult = sortDesc ? -1 : 1;
    return [...list].sort((a, b) => {
      if (sortKey === 'name') return a.asset.name.localeCompare(b.asset.name) * mult;
      return (a[sortKey] - b[sortKey]) * mult;
    });
  }, [summary.assets, fiveDBudgetFilter, query, sortKey, sortDesc]);

  if (!fiveDMode || !fiveDPanelOpen) return null;

  const selectedAssetId = selected[0]?.type === 'asset' ? selected[0].id : null;

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const handleFocusAsset = (ev: AssetCost5DEvaluation) => {
    if (ev.asset.floorId !== activeFloorId) {
      setActiveFloor(ev.asset.floorId);
    }
    if (viewMode === '2d') {
      setViewMode('3d-perspective');
    }
    selectEntity({ type: 'asset', id: ev.asset.id });
    setTimeout(() => focusEntity({ type: 'asset', id: ev.asset.id }), 60);
  };

  const handleExport = () => {
    exportCost5DCsv(summary);
    showToast(`Exported 5D Cost Ledger (${summary.assetCount} assets)`, 'success');
  };

  const varianceOver = summary.totalVarianceUsd > 0;
  const utilizationPct =
    summary.totalBudgetCapexUsd > 0
      ? Math.round((summary.totalCapexUsd / summary.totalBudgetCapexUsd) * 100)
      : 100;

  return (
    <aside
      dir={dir}
      aria-label={t.fiveD.panelTitle}
      className="fixed bottom-3 right-3 z-40 w-[min(96vw,780px)] max-h-[min(72vh,620px)] flex flex-col rounded-xl bg-white dark:bg-[#111118] border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden text-zinc-900 dark:text-zinc-100"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#15151E]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold tracking-tight truncate">
              {t.fiveD.panelTitle}
            </h2>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate font-mono tabular-nums">
              {summary.scopeLabel} · {summary.assetCount} assets · {summary.roomCount} rooms
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Scope Toggle */}
          <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E14] p-0.5 text-[10px] font-medium">
            <button
              type="button"
              onClick={() => setScope('floor')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'floor'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.fiveD.activeFloor}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'all'
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.fiveD.allFloors}
            </button>
          </div>

          {/* 3D Overlay Metric Selector */}
          <select
            value={fiveDMetric}
            onChange={(e) => setFiveDMetric(e.target.value as FiveDMetricMode)}
            aria-label="5D Overlay Metric"
            className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E14] text-[10px] font-medium text-zinc-700 dark:text-zinc-200 outline-none cursor-pointer"
          >
            <option value="variance">{t.fiveD.metricVariance}</option>
            <option value="capex">{t.fiveD.metricCapex}</option>
            <option value="tco5y">{t.fiveD.metricTco5y}</option>
            <option value="opex">{t.fiveD.metricOpex}</option>
          </select>

          <button
            type="button"
            onClick={() => setShowAssumptions((v) => !v)}
            title="Cost Model Assumptions"
            className={`h-7 px-2 rounded-lg border text-[10px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
              showAssumptions
                ? 'border-violet-500 bg-violet-500/15 text-violet-600 dark:text-violet-300'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E14] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span className="hidden sm:inline">{fiveDGlobalContingencyPct}%</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E14] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[10px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">{t.fiveD.exportCsv}</span>
          </button>

          <button
            type="button"
            onClick={() => setFiveDPanelOpen(false)}
            aria-label={t.common.close}
            className="h-7 w-7 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E14] hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Cost Assumptions Strip */}
      {showAssumptions && (
        <div className="px-3.5 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#14141C] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[10px]">
          <label className="flex items-center justify-between gap-2 bg-white dark:bg-[#0E0E14] px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <span className="text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{t.fiveD.contingency} (%)</span>
            <input
              type="number"
              min={0}
              max={50}
              step={1}
              value={fiveDGlobalContingencyPct}
              onChange={(e) =>
                updateFiveDSettings({ globalContingencyPct: Number(e.target.value) || 0 })
              }
              className="w-16 text-right font-mono tabular-nums bg-transparent border-b border-zinc-300 dark:border-zinc-700 focus:border-violet-500 outline-none"
            />
          </label>
          <label className="flex items-center justify-between gap-2 bg-white dark:bg-[#0E0E14] px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <span className="text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{t.fiveD.energyRate}</span>
            <input
              type="number"
              min={0.02}
              max={1.5}
              step={0.01}
              value={fiveDEnergyRatePerKwh}
              onChange={(e) =>
                updateFiveDSettings({ energyRatePerKwh: Number(e.target.value) || 0.14 })
              }
              className="w-16 text-right font-mono tabular-nums bg-transparent border-b border-zinc-300 dark:border-zinc-700 focus:border-violet-500 outline-none"
            />
          </label>
          <label className="flex items-center justify-between gap-2 bg-white dark:bg-[#0E0E14] px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
            <span className="text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{t.fiveD.targetBudget} ($)</span>
            <input
              type="number"
              min={0}
              step={50000}
              value={fiveDFacilityBudgetUsd || summary.facilityTargetBudgetUsd}
              onChange={(e) =>
                updateFiveDSettings({ facilityBudgetUsd: Number(e.target.value) || 0 })
              }
              className="w-24 text-right font-mono tabular-nums bg-transparent border-b border-zinc-300 dark:border-zinc-700 focus:border-violet-500 outline-none"
            />
          </label>
        </div>
      )}

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-zinc-200 dark:border-zinc-800 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 bg-white dark:bg-[#111118]">
        <div className="px-3.5 py-2.5">
          <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
            {t.fiveD.totalBudget}
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5 text-zinc-900 dark:text-zinc-100">
            {formatUsdCompact(summary.totalBudgetCapexUsd)}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-zinc-400">
            +Fit-out {formatUsdCompact(summary.totalRoomFitoutUsd)}
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
            {t.fiveD.estimatedCapex}
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5 text-zinc-900 dark:text-zinc-100">
            {formatUsdCompact(summary.totalCapexUsd)}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-zinc-400">
            {utilizationPct}% of cap · +{formatUsdCompact(summary.totalContingencyUsd)} cont.
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
            {t.fiveD.variance}
          </div>
          <div
            className={`text-base font-bold font-mono tabular-nums mt-0.5 flex items-center gap-1 ${
              varianceOver
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {varianceOver ? (
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {varianceOver ? '+' : ''}
              {formatUsdCompact(summary.totalVarianceUsd)}
            </span>
          </div>
          <div className="text-[10px] font-mono tabular-nums text-zinc-400">
            {summary.totalVariancePct >= 0 ? '+' : ''}
            {summary.totalVariancePct.toFixed(1)}% vs allocated
          </div>
        </div>

        <div className="px-3.5 py-2.5">
          <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
            {t.fiveD.tco5Year}
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5 text-zinc-900 dark:text-zinc-100">
            {formatUsdCompact(summary.totalTco5YearUsd)}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-zinc-400">
            OPEX {formatUsdCompact(summary.totalAnnualOpexUsd)}/yr · Pwr{' '}
            {formatUsdCompact(summary.totalAnnualEnergyCostUsd)}/yr
          </div>
        </div>
      </div>

      {/* Filter & Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-[#13131B]">
        {/* Sub-tabs */}
        <div className="flex items-center gap-1 text-[11px] font-medium">
          {(
            [
              { id: 'assets', label: t.fiveD.tabAssets, icon: Layers },
              { id: 'rooms', label: t.fiveD.tabRooms, icon: Building2 },
              { id: 'categories', label: t.fiveD.tabCategories, icon: DollarSign },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-7 px-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-3 h-3" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Budget Alert Filter (syncs directly with 3D overlay!) */}
        <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums">
          {(
            [
              { id: 'all', label: t.fiveD.allAssets, count: summary.assetCount, color: 'text-zinc-700 dark:text-zinc-200' },
              { id: 'over', label: t.fiveD.overBudget, count: summary.overCount, color: 'text-red-600 dark:text-red-400' },
              { id: 'warning', label: t.fiveD.nearCap, count: summary.warningCount, color: 'text-amber-600 dark:text-amber-400' },
              { id: 'nominal', label: t.fiveD.onBudget, count: summary.nominalCount, color: 'text-emerald-600 dark:text-emerald-400' },
            ] as { id: FiveDBudgetFilter; label: string; count: number; color: string }[]
          ).map((f) => {
            const active = fiveDBudgetFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiveDBudgetFilter(f.id)}
                className={`h-6 px-2 rounded-md border flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-900/10 dark:bg-zinc-100/12 font-semibold'
                    : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                } ${f.color}`}
              >
                <span>{f.label}</span>
                <span>({f.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search bar for Asset Ledger */}
      {activeTab === 'assets' && (
        <div className="px-3.5 py-1.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 bg-white dark:bg-[#111118]">
          <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.fiveD.searchAssets}
            className="w-full bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Scrollable Ledger Body */}
      <div className="flex-1 overflow-auto min-h-[180px]">
        {activeTab === 'assets' && (
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-[#15151E] border-b border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">
              <tr>
                <th className="py-2 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    Asset <ArrowUpDown className="w-2.5 h-2.5" />
                  </button>
                </th>
                <th className="py-2 px-2 font-medium text-right">{t.fiveD.budgetCap}</th>
                <th className="py-2 px-2 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('totalCapexUsd')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    Est. CAPEX <ArrowUpDown className="w-2.5 h-2.5" />
                  </button>
                </th>
                <th className="py-2 px-2 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('variancePct')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    {t.fiveD.variance} <ArrowUpDown className="w-2.5 h-2.5" />
                  </button>
                </th>
                <th className="py-2 px-2 font-medium text-right hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort('tco5YearUsd')}
                    className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    {t.fiveD.tco5Year} <ArrowUpDown className="w-2.5 h-2.5" />
                  </button>
                </th>
                <th className="py-2 px-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {filteredAssets.map((ev) => {
                const isEditing = editingAssetId === ev.asset.id;
                const isSel = selectedAssetId === ev.asset.id;
                const statusTextClass =
                  ev.alertLevel === 'over'
                    ? 'text-red-600 dark:text-red-400'
                    : ev.alertLevel === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400';

                return (
                  <React.Fragment key={ev.asset.id}>
                    <tr
                      onClick={() => setEditingAssetId(isEditing ? null : ev.asset.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-violet-500/10'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                      }`}
                    >
                      <td className="py-2 px-3 max-w-[220px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: ev.alertColor }}
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {ev.asset.name}
                            </div>
                            <div className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                              {ev.asset.assetId} · {ev.roomCode}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                        {formatUsdCompact(ev.budgetCapexUsd)}
                      </td>

                      <td className="py-2 px-2 text-right font-mono tabular-nums font-medium">
                        {formatUsdCompact(ev.totalCapexUsd)}
                      </td>

                      <td className={`py-2 px-2 text-right font-mono tabular-nums font-semibold ${statusTextClass}`}>
                        <div>
                          {ev.varianceUsd >= 0 ? '+' : ''}
                          {formatUsdCompact(ev.varianceUsd)}
                        </div>
                        <div className="text-[9px] opacity-85">{ev.shortBadge}</div>
                      </td>

                      <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300 hidden md:table-cell">
                        {formatUsdCompact(ev.tco5YearUsd)}
                      </td>

                      <td
                        className="py-2 px-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleFocusAsset(ev)}
                          title={t.fiveD.focus3d}
                          className="h-6 px-2 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-violet-500 hover:text-violet-600 dark:hover:text-violet-400 text-[10px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Crosshair className="w-3 h-3" />
                          <span className="hidden sm:inline">3D</span>
                        </button>
                      </td>
                    </tr>

                    {/* Inline Cost Editor Row */}
                    {isEditing && (
                      <tr className="bg-zinc-50 dark:bg-[#161620]">
                        <td colSpan={6} className="px-3.5 py-2.5">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                            <label className="flex flex-col gap-1">
                              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                                {t.fiveD.budgetCap} ($)
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                value={Math.round(ev.budgetCapexUsd)}
                                onChange={(e) =>
                                  updateAsset(
                                    ev.asset.id,
                                    { budgetCapexUsd: Math.max(0, Number(e.target.value) || 0) },
                                    false
                                  )
                                }
                                className="h-7 px-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#0D0D14] font-mono tabular-nums outline-none focus:border-violet-500"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                                {t.fiveD.actualCapex} ($)
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                value={Math.round(ev.actualCapexUsd)}
                                onChange={(e) =>
                                  updateAsset(
                                    ev.asset.id,
                                    { capexUsd: Math.max(0, Number(e.target.value) || 0) },
                                    false
                                  )
                                }
                                className="h-7 px-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#0D0D14] font-mono tabular-nums outline-none focus:border-violet-500"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                                {t.fiveD.annualOpex} ($)
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={500}
                                value={Math.round(ev.annualOpexUsd)}
                                onChange={(e) =>
                                  updateAsset(
                                    ev.asset.id,
                                    { annualOpexUsd: Math.max(0, Number(e.target.value) || 0) },
                                    false
                                  )
                                }
                                className="h-7 px-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#0D0D14] font-mono tabular-nums outline-none focus:border-violet-500"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                                {t.fiveD.contingency} (%)
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={50}
                                step={1}
                                value={ev.contingencyPct}
                                onChange={(e) =>
                                  updateAsset(
                                    ev.asset.id,
                                    {
                                      contingencyPct: Math.max(
                                        0,
                                        Math.min(50, Number(e.target.value) || 0)
                                      ),
                                    },
                                    false
                                  )
                                }
                                className="h-7 px-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#0D0D14] font-mono tabular-nums outline-none focus:border-violet-500"
                              />
                            </label>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                            <span>
                              Est. Total: {formatUsdFull(ev.totalCapexUsd)} · Energy:{' '}
                              {formatUsdFull(ev.annualEnergyCostUsd)}/yr ({ev.asset.energyKw} kW)
                            </span>
                            <span className={statusTextClass}>
                              {ev.alertLabel} ({Math.round(ev.budgetRatio * 100)}% of budget)
                            </span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredAssets.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-zinc-400">
                    No assets match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'rooms' && (
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-[#15151E] border-b border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-500 dark:text-zinc-400 uppercase">
              <tr>
                <th className="py-2 px-3 font-medium">Room</th>
                <th className="py-2 px-2 font-medium text-right">Area</th>
                <th className="py-2 px-2 font-medium text-right">$/m²</th>
                <th className="py-2 px-2 font-medium text-right">Fit-Out CAPEX</th>
                <th className="py-2 px-2 font-medium text-right">Assets CAPEX</th>
                <th className="py-2 px-3 font-medium text-right">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {summary.rooms.map((rm) => (
                <tr
                  key={rm.room.id}
                  className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                >
                  <td className="py-2 px-3">
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">
                      {rm.room.name}
                    </div>
                    <div className="text-[10px] text-zinc-500 font-mono">
                      {rm.room.code} · {rm.floorName}
                    </div>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                    {rm.areaSqm} m²
                  </td>
                  <td className="py-2 px-2 text-right">
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={Math.round(rm.room.costPerSqm || 0)}
                      onChange={(e) =>
                        updateRoom(rm.room.id, {
                          costPerSqm: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-20 text-right font-mono tabular-nums px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0D0D14] outline-none focus:border-violet-500"
                    />
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums font-medium">
                    {formatUsdCompact(rm.fitoutCapexUsd)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                    {formatUsdCompact(rm.assetsCapexUsd)} ({rm.assetCount})
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {rm.assetsOverBudgetCount > 0 ? (
                      <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                        <AlertTriangle className="w-3 h-3" />
                        {rm.assetsOverBudgetCount}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        OK
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'categories' && (
          <div className="p-3.5 space-y-2.5">
            {summary.categories.map((cat) => {
              const pct =
                cat.budgetCapexUsd > 0
                  ? Math.round((cat.totalCapexUsd / cat.budgetCapexUsd) * 100)
                  : 100;
              const isOver = cat.varianceUsd > 0;
              const barColor =
                pct > 100 ? 'bg-red-500' : pct >= 88 ? 'bg-amber-500' : 'bg-emerald-500';

              return (
                <div
                  key={cat.category}
                  className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-[#15151E]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {cat.category}{' '}
                      <span className="text-[10px] font-normal text-zinc-500 font-mono">
                        ({cat.assetCount})
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] flex items-center gap-2 shrink-0">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        Cap {formatUsdCompact(cat.budgetCapexUsd)}
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {formatUsdCompact(cat.totalCapexUsd)}
                      </span>
                      <span
                        className={
                          isOver
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        }
                      >
                        {isOver ? '+' : ''}
                        {cat.variancePct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    <span>
                      Over: {cat.overCount} · Near Cap: {cat.warningCount} · Nominal: {cat.nominalCount}
                    </span>
                    <span>5Y TCO: {formatUsdCompact(cat.tco5YearUsd)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
