import type { DigitalTwinScene, Room, SpatialAsset } from '../types/twin';

export type FiveDAlertLevel = 'nominal' | 'warning' | 'over';
export type FiveDMetricMode = 'variance' | 'capex' | 'tco5y' | 'opex';
export type FiveDBudgetFilter = 'all' | 'over' | 'warning' | 'nominal';

export interface FiveDCostSettings {
  globalContingencyPct: number; // default 10%
  energyRatePerKwh: number; // default $0.14 / kWh
  facilityBudgetUsd: number; // default editable target
}

export interface AssetCost5DEvaluation {
  asset: SpatialAsset;
  roomCode: string;
  roomName: string;
  floorName: string;
  budgetCapexUsd: number;
  actualCapexUsd: number;
  contingencyPct: number;
  contingencyUsd: number;
  totalCapexUsd: number;
  annualOpexUsd: number;
  annualEnergyCostUsd: number;
  tco5YearUsd: number;
  varianceUsd: number; // positive = over budget, negative = under budget
  variancePct: number; // ((totalCapex - budget) / budget) * 100
  budgetRatio: number; // totalCapex / budget
  alertLevel: FiveDAlertLevel;
  alertColor: string;
  alertLabel: string;
  shortBadge: string;
}

export interface RoomCost5DEvaluation {
  room: Room;
  floorName: string;
  areaSqm: number;
  fitoutCapexUsd: number;
  budgetFitoutUsd: number;
  varianceUsd: number;
  variancePct: number;
  annualEnergyCostUsd: number;
  assetCount: number;
  assetsCapexUsd: number;
  assetsOverBudgetCount: number;
  alertLevel: FiveDAlertLevel;
  alertColor: string;
}

export interface CategoryCost5DRollup {
  category: string;
  assetCount: number;
  budgetCapexUsd: number;
  totalCapexUsd: number;
  annualOpexUsd: number;
  tco5YearUsd: number;
  varianceUsd: number;
  variancePct: number;
  overCount: number;
  warningCount: number;
  nominalCount: number;
}

export interface FacilityCost5DSummary {
  scopeLabel: string;
  assetCount: number;
  roomCount: number;
  totalBudgetCapexUsd: number;
  totalBaseCapexUsd: number;
  totalContingencyUsd: number;
  totalCapexUsd: number;
  totalRoomFitoutUsd: number;
  grandTotalCapexUsd: number;
  facilityTargetBudgetUsd: number;
  totalAnnualOpexUsd: number;
  totalAnnualEnergyCostUsd: number;
  totalTco5YearUsd: number;
  totalVarianceUsd: number;
  totalVariancePct: number;
  overCount: number;
  warningCount: number;
  nominalCount: number;
  assets: AssetCost5DEvaluation[];
  rooms: RoomCost5DEvaluation[];
  categories: CategoryCost5DRollup[];
}

export const FIVE_D_ALERT_HEX: Record<FiveDAlertLevel, string> = {
  nominal: '#10B981', // Emerald - Under/On Budget (<88%)
  warning: '#F59E0B', // Amber - Near Cap (88% - 100%)
  over: '#EF4444', // Crimson - Over Budget (>100%)
};

/**
 * Deterministic string hash used to derive realistic baseline CAPEX budgets
 * when an asset does not yet have an explicit user-entered `budgetCapexUsd`.
 * Produces ~58% nominal, ~24% near-cap warning, and ~18% over-budget assets
 * so 5D Cost Mode immediately highlights realistic budget risk hotspots.
 */
function deterministicUnitHash(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 1000) / 1000;
}

export function getEffectiveAssetBudgetUsd(
  asset: SpatialAsset,
  globalContingencyPct: number
): number {
  if (typeof asset.budgetCapexUsd === 'number' && Number.isFinite(asset.budgetCapexUsd) && asset.budgetCapexUsd > 0) {
    return asset.budgetCapexUsd;
  }
  const baseCapex = Math.max(1000, asset.capexUsd || 15000);
  const contPct = asset.contingencyPct ?? globalContingencyPct;
  const estTotal = baseCapex * (1 + contPct / 100);
  const u = deterministicUnitHash(asset.id + ':' + asset.assetId);

  // Realistic capital project distribution:
  // ~18% over budget (budget is 76%–95% of estimated total)
  // ~24% near-cap warning (budget is 101%–112% of estimated total)
  // ~58% nominal on-budget (budget is 115%–142% of estimated total)
  let factor: number;
  if (u < 0.18 || asset.operationalStatus === 'maintenance-due') {
    factor = 0.78 + (u / 0.18) * 0.16; // ratio ~1.06 to 1.28 -> OVER
  } else if (u < 0.42 || asset.criticality === 'gmp-critical') {
    factor = 1.02 + ((u - 0.18) / 0.24) * 0.1; // ratio ~0.89 to 0.98 -> WARNING
  } else {
    factor = 1.18 + ((u - 0.42) / 0.58) * 0.24; // ratio ~0.70 to 0.85 -> NOMINAL
  }
  // Round to nearest $500 for clean financial reporting
  return Math.max(1000, Math.round((estTotal * factor) / 500) * 500);
}

export function classifyBudgetRatio(ratio: number): FiveDAlertLevel {
  if (ratio > 1.0) return 'over';
  if (ratio >= 0.88) return 'warning';
  return 'nominal';
}

export function evaluateAssetCost5D(
  asset: SpatialAsset,
  settings: FiveDCostSettings,
  roomLookup?: Map<string, Room>,
  floorLookup?: Map<string, string>
): AssetCost5DEvaluation {
  const actualCapexUsd = Math.max(0, Number(asset.capexUsd) || 0);
  const contingencyPct =
    typeof asset.contingencyPct === 'number' && Number.isFinite(asset.contingencyPct)
      ? Math.max(0, asset.contingencyPct)
      : Math.max(0, settings.globalContingencyPct);
  const contingencyUsd = Math.round(actualCapexUsd * (contingencyPct / 100));
  const totalCapexUsd = actualCapexUsd + contingencyUsd;
  const budgetCapexUsd = getEffectiveAssetBudgetUsd(asset, settings.globalContingencyPct);

  const annualOpexUsd = Math.max(0, Number(asset.annualOpexUsd) || 0);
  // 24/7 pharma/industrial duty cycle weighted by utilization (min 35% standby draw)
  const dutyFactor = Math.max(0.35, Math.min(1, (asset.utilizationPct || 70) / 100));
  const annualEnergyCostUsd = Math.round(
    Math.max(0, asset.energyKw || 0) * 8760 * dutyFactor * Math.max(0.01, settings.energyRatePerKwh)
  );
  const tco5YearUsd = totalCapexUsd + (annualOpexUsd + annualEnergyCostUsd) * 5;

  const varianceUsd = totalCapexUsd - budgetCapexUsd;
  const budgetRatio = budgetCapexUsd > 0 ? totalCapexUsd / budgetCapexUsd : 1;
  const variancePct = (budgetRatio - 1) * 100;
  const alertLevel = classifyBudgetRatio(budgetRatio);
  const alertColor = FIVE_D_ALERT_HEX[alertLevel];

  const alertLabel =
    alertLevel === 'over'
      ? 'Over Budget'
      : alertLevel === 'warning'
        ? 'Near Cap'
        : 'On Budget';

  const signedPct = `${variancePct >= 0 ? '+' : ''}${Math.round(variancePct)}%`;
  const shortBadge =
    alertLevel === 'over'
      ? `OVER ${signedPct}`
      : alertLevel === 'warning'
        ? `${Math.round(budgetRatio * 100)}% CAP`
        : `${signedPct} OK`;

  const room = asset.roomId ? roomLookup?.get(asset.roomId) : undefined;
  const floorName = floorLookup?.get(asset.floorId) ?? asset.floorId;

  return {
    asset,
    roomCode: room?.code ?? '—',
    roomName: room?.name ?? 'Unassigned',
    floorName,
    budgetCapexUsd,
    actualCapexUsd,
    contingencyPct,
    contingencyUsd,
    totalCapexUsd,
    annualOpexUsd,
    annualEnergyCostUsd,
    tco5YearUsd,
    varianceUsd,
    variancePct,
    budgetRatio,
    alertLevel,
    alertColor,
    alertLabel,
    shortBadge,
  };
}

export function evaluateFacilityCost5D(
  scene: DigitalTwinScene,
  floorFilterId: string | 'all',
  settings: FiveDCostSettings
): FacilityCost5DSummary {
  const roomLookup = new Map<string, Room>();
  for (const r of scene.rooms) roomLookup.set(r.id, r);

  const floorLookup = new Map<string, string>();
  for (const f of scene.floors) floorLookup.set(f.id, f.name);

  const scopedAssets =
    floorFilterId === 'all'
      ? scene.assets
      : scene.assets.filter((a) => a.floorId === floorFilterId);

  const scopedRooms =
    floorFilterId === 'all'
      ? scene.rooms
      : scene.rooms.filter((r) => r.floorId === floorFilterId);

  const assetEvals = scopedAssets.map((a) =>
    evaluateAssetCost5D(a, settings, roomLookup, floorLookup)
  );

  // Aggregate per-room asset metrics
  const roomAssetAgg = new Map<string, { count: number; capex: number; overCount: number }>();
  for (const ev of assetEvals) {
    if (!ev.asset.roomId) continue;
    const prev = roomAssetAgg.get(ev.asset.roomId) ?? { count: 0, capex: 0, overCount: 0 };
    prev.count += 1;
    prev.capex += ev.totalCapexUsd;
    if (ev.alertLevel === 'over') prev.overCount += 1;
    roomAssetAgg.set(ev.asset.roomId, prev);
  }

  const roomEvals: RoomCost5DEvaluation[] = scopedRooms.map((room) => {
    const areaSqm = Math.max(1, Number((room.width * room.depth).toFixed(1)));
    const fitoutCapexUsd = Math.round(areaSqm * Math.max(0, room.costPerSqm || 0));
    const u = deterministicUnitHash(`rm:${room.id}`);
    const budgetFactor = u < 0.2 ? 0.92 : u < 0.45 ? 1.06 : 1.18;
    const budgetFitoutUsd = Math.max(1000, Math.round((fitoutCapexUsd * budgetFactor) / 500) * 500);
    const varianceUsd = fitoutCapexUsd - budgetFitoutUsd;
    const ratio = budgetFitoutUsd > 0 ? fitoutCapexUsd / budgetFitoutUsd : 1;
    const variancePct = (ratio - 1) * 100;
    const alertLevel = classifyBudgetRatio(ratio);
    const annualEnergyCostUsd = Math.round(
      Math.max(0, room.energyKw || 0) * 8760 * 0.65 * Math.max(0.01, settings.energyRatePerKwh)
    );
    const agg = roomAssetAgg.get(room.id) ?? { count: 0, capex: 0, overCount: 0 };

    return {
      room,
      floorName: floorLookup.get(room.floorId) ?? room.floorId,
      areaSqm,
      fitoutCapexUsd,
      budgetFitoutUsd,
      varianceUsd,
      variancePct,
      annualEnergyCostUsd,
      assetCount: agg.count,
      assetsCapexUsd: agg.capex,
      assetsOverBudgetCount: agg.overCount,
      alertLevel,
      alertColor: FIVE_D_ALERT_HEX[alertLevel],
    };
  });

  let totalBudgetCapexUsd = 0;
  let totalBaseCapexUsd = 0;
  let totalContingencyUsd = 0;
  let totalCapexUsd = 0;
  let totalAnnualOpexUsd = 0;
  let totalAnnualEnergyCostUsd = 0;
  let totalTco5YearUsd = 0;
  let overCount = 0;
  let warningCount = 0;
  let nominalCount = 0;

  const catMap = new Map<string, CategoryCost5DRollup>();

  for (const ev of assetEvals) {
    totalBudgetCapexUsd += ev.budgetCapexUsd;
    totalBaseCapexUsd += ev.actualCapexUsd;
    totalContingencyUsd += ev.contingencyUsd;
    totalCapexUsd += ev.totalCapexUsd;
    totalAnnualOpexUsd += ev.annualOpexUsd;
    totalAnnualEnergyCostUsd += ev.annualEnergyCostUsd;
    totalTco5YearUsd += ev.tco5YearUsd;

    if (ev.alertLevel === 'over') overCount += 1;
    else if (ev.alertLevel === 'warning') warningCount += 1;
    else nominalCount += 1;

    const cat = ev.asset.category || 'Uncategorized';
    const existing = catMap.get(cat) ?? {
      category: cat,
      assetCount: 0,
      budgetCapexUsd: 0,
      totalCapexUsd: 0,
      annualOpexUsd: 0,
      tco5YearUsd: 0,
      varianceUsd: 0,
      variancePct: 0,
      overCount: 0,
      warningCount: 0,
      nominalCount: 0,
    };
    existing.assetCount += 1;
    existing.budgetCapexUsd += ev.budgetCapexUsd;
    existing.totalCapexUsd += ev.totalCapexUsd;
    existing.annualOpexUsd += ev.annualOpexUsd;
    existing.tco5YearUsd += ev.tco5YearUsd;
    if (ev.alertLevel === 'over') existing.overCount += 1;
    else if (ev.alertLevel === 'warning') existing.warningCount += 1;
    else existing.nominalCount += 1;
    catMap.set(cat, existing);
  }

  const categories: CategoryCost5DRollup[] = Array.from(catMap.values())
    .map((c) => {
      const varianceUsd = c.totalCapexUsd - c.budgetCapexUsd;
      const variancePct = c.budgetCapexUsd > 0 ? (varianceUsd / c.budgetCapexUsd) * 100 : 0;
      return { ...c, varianceUsd, variancePct };
    })
    .sort((a, b) => b.totalCapexUsd - a.totalCapexUsd);

  const totalRoomFitoutUsd = roomEvals.reduce((sum, r) => sum + r.fitoutCapexUsd, 0);
  const grandTotalCapexUsd = totalCapexUsd + totalRoomFitoutUsd;
  const totalVarianceUsd = totalCapexUsd - totalBudgetCapexUsd;
  const totalVariancePct =
    totalBudgetCapexUsd > 0 ? (totalVarianceUsd / totalBudgetCapexUsd) * 100 : 0;

  const scopeLabel =
    floorFilterId === 'all'
      ? scene.name || 'Full Facility'
      : floorLookup.get(floorFilterId) ?? 'Active Floor';

  const facilityTargetBudgetUsd =
    settings.facilityBudgetUsd > 0
      ? settings.facilityBudgetUsd
      : Math.round((totalBudgetCapexUsd + totalRoomFitoutUsd) / 10_000) * 10_000;

  return {
    scopeLabel,
    assetCount: assetEvals.length,
    roomCount: roomEvals.length,
    totalBudgetCapexUsd,
    totalBaseCapexUsd,
    totalContingencyUsd,
    totalCapexUsd,
    totalRoomFitoutUsd,
    grandTotalCapexUsd,
    facilityTargetBudgetUsd,
    totalAnnualOpexUsd,
    totalAnnualEnergyCostUsd,
    totalTco5YearUsd,
    totalVarianceUsd,
    totalVariancePct,
    overCount,
    warningCount,
    nominalCount,
    assets: assetEvals,
    rooms: roomEvals,
    categories,
  };
}

export function formatUsdCompact(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

export function formatUsdFull(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.round(Math.abs(amount)).toLocaleString('en-US')}`;
}

export function exportCost5DCsv(summary: FacilityCost5DSummary): void {
  const header = [
    'Asset Code',
    'Asset Name',
    'Category',
    'Floor',
    'Room',
    'Budget CAPEX (USD)',
    'Base CAPEX (USD)',
    'Contingency (%)',
    'Total Est. CAPEX (USD)',
    'Variance (USD)',
    'Variance (%)',
    'Status',
    'Annual OPEX (USD)',
    'Annual Energy (USD)',
    '5Y TCO (USD)',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const rows = summary.assets.map((ev) => [
    ev.asset.assetId,
    ev.asset.name,
    ev.asset.category,
    ev.floorName,
    `${ev.roomCode} ${ev.roomName}`.trim(),
    ev.budgetCapexUsd,
    ev.actualCapexUsd,
    ev.contingencyPct,
    ev.totalCapexUsd,
    ev.varianceUsd,
    ev.variancePct.toFixed(1),
    ev.alertLabel,
    ev.annualOpexUsd,
    ev.annualEnergyCostUsd,
    ev.tco5YearUsd,
  ]);

  const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gradian-5d-cost-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
