import React, { useEffect, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  ExternalLink,
  FileText,
  Plus,
  Server,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { Floor, Room, SpatialAsset } from '../types/twin';
import type { EquipmentComplianceRecord, WorkOrder } from '../types/gmp';
import type { LiveSensorSnapshot, SensorDefinition } from '../types/telemetry';
import { useI18n } from '../store/useI18nStore';
import { useTelemetryStore } from '../store/useTelemetryStore';

export interface AssetContextPopoverProps {
  asset: SpatialAsset;
  room: Room | null;
  floor: Floor | null;
  sensors: SensorDefinition[];
  readings?: Record<string, LiveSensorSnapshot>;
  workOrders: WorkOrder[];
  compliance: EquipmentComplianceRecord | null;
  fmeaMaxRpn: number;
  fmeaOpenCount: number;
  onClose: () => void;
  onOpenWorkOrder: (workOrderId?: string) => void;
  onCreateWorkOrder: () => void;
  onOpenDetails: () => void;
  onOpenTrends: () => void;
  onOpenRack?: () => void;
  onFocusAsset: () => void;
}

const STATUS_META: Record<
  SpatialAsset['operationalStatus'],
  { en: string; fa: string; cls: string }
> = {
  running: {
    en: 'Running',
    fa: 'در حال کار',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  },
  standby: {
    en: 'Standby',
    fa: 'آماده‌به‌کار',
    cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
  },
  'maintenance-due': {
    en: 'Maintenance Due',
    fa: 'نیاز به نگهداری',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
  },
  commissioning: {
    en: 'Commissioning',
    fa: 'در حال راه‌اندازی',
    cls: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
  },
  planned: {
    en: 'Planned',
    fa: 'برنامه‌ریزی شده',
    cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35',
  },
  offline: {
    en: 'Offline',
    fa: 'آفلاین',
    cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
  },
};

const WO_STATUS_ORDER: Record<WorkOrder['status'], number> = {
  overdue: 0,
  'in-progress': 1,
  open: 2,
  'waiting-qa': 3,
  completed: 4,
};

export const AssetContextPopover: React.FC<AssetContextPopoverProps> = ({
  asset,
  room,
  floor,
  sensors,
  readings: readingsProp,
  workOrders,
  compliance,
  fmeaMaxRpn,
  fmeaOpenCount,
  onClose,
  onOpenWorkOrder,
  onCreateWorkOrder,
  onOpenDetails,
  onOpenTrends,
  onOpenRack,
  onFocusAsset,
}) => {
  const { language, dir } = useI18n();
  const isFa = language === 'fa';
  const liveReadings = useTelemetryStore((s) => s.readings);
  const readings = readingsProp ?? liveReadings;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const assetSensors = useMemo(() => {
    const direct = sensors.filter((s) => s.targetKind === 'asset' && s.targetId === asset.id);
    if (direct.length > 0) return direct.slice(0, 3);
    if (room) {
      return sensors.filter((s) => s.targetKind === 'room' && s.targetId === room.id).slice(0, 3);
    }
    return [];
  }, [sensors, asset.id, room]);

  const isRoomFallback = useMemo(
    () => !sensors.some((s) => s.targetKind === 'asset' && s.targetId === asset.id) && assetSensors.length > 0,
    [sensors, asset.id, assetSensors.length]
  );

  const relatedWorkOrders = useMemo(() => {
    const codeLower = asset.assetId.toLowerCase();
    return workOrders
      .filter(
        (wo) =>
          wo.targetId === asset.id ||
          (codeLower.length >= 3 && wo.targetName.toLowerCase().includes(codeLower))
      )
      .sort((a, b) => (WO_STATUS_ORDER[a.status] ?? 9) - (WO_STATUS_ORDER[b.status] ?? 9));
  }, [workOrders, asset.id, asset.assetId]);

  const openWoCount = useMemo(
    () => relatedWorkOrders.filter((w) => w.status !== 'completed').length,
    [relatedWorkOrders]
  );

  const overdueWoCount = useMemo(
    () => relatedWorkOrders.filter((w) => w.status === 'overdue').length,
    [relatedWorkOrders]
  );

  const statusMeta = STATUS_META[asset.operationalStatus] ?? STATUS_META.running;

  const calDueText = compliance?.calibration?.nextDueDate ?? null;
  const isCalOverdue = useMemo(() => {
    if (!calDueText) return false;
    return calDueText < new Date().toISOString().slice(0, 10);
  }, [calDueText]);

  const isItRack = asset.archetype === 'server-rack' || Boolean(asset.rackConfig);

  return (
    <div
      dir={dir}
      role="dialog"
      aria-label={`${asset.name} ${isFa ? 'اطلاعات و دستورات کار' : 'Telemetry & Work Orders'}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="w-[min(92vw,344px)] rounded-2xl bg-white dark:bg-[#12121A] border border-zinc-200 dark:border-zinc-700/90 shadow-[0_20px_50px_rgba(0,0,0,0.55)] text-zinc-900 dark:text-zinc-100 overflow-hidden"
    >
      {/* Top Header Strip */}
      <div className="px-3.5 py-2.5 bg-zinc-50 dark:bg-[#171722] border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-mono text-[10px] font-bold text-violet-600 dark:text-violet-400">
              {asset.assetId}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9.5px] font-bold uppercase tracking-wide ${statusMeta.cls}`}
            >
              {asset.operationalStatus === 'offline' || asset.operationalStatus === 'maintenance-due' ? (
                <AlertTriangle className="w-2.5 h-2.5" />
              ) : (
                <CheckCircle2 className="w-2.5 h-2.5" />
              )}
              {isFa ? statusMeta.fa : statusMeta.en}
            </span>
            {fmeaOpenCount > 0 && (
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold ${
                  fmeaMaxRpn >= 100
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                }`}
              >
                <ShieldAlert className="w-2.5 h-2.5" />
                RPN {fmeaMaxRpn}
              </span>
            )}
          </div>
          <h3 className="text-[13px] font-bold text-zinc-900 dark:text-white truncate mt-0.5">
            {asset.name}
          </h3>
          <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400 truncate">
            {room ? `${room.code} · ${room.name}` : floor ? `${floor.code} · ${floor.name}` : asset.category}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onFocusAsset}
            title={isFa ? 'تمرکز دوربین' : 'Focus Camera'}
            aria-label={isFa ? 'تمرکز دوربین' : 'Focus Camera'}
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title={isFa ? 'بستن' : 'Close'}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Telemetry Summary Section */}
      <div className="px-3.5 py-2.5 space-y-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
            <Activity className="w-3 h-3 text-cyan-500" />
            {isRoomFallback
              ? isFa
                ? 'تله‌متری محیط اتاق'
                : 'Zone Telemetry'
              : isFa
                ? 'خلاصه تله‌متری زنده'
                : 'Live Telemetry Summary'}
          </span>
          <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-500" />
            {asset.energyKw} kW
          </span>
        </div>

        {assetSensors.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5">
            {assetSensors.map((s) => {
              const r = readings[s.id];
              const status = r?.status ?? 'normal';
              const valueStr = r
                ? Number.isInteger(r.value)
                  ? String(r.value)
                  : r.value.toFixed(1)
                : '--';
              return (
                <div
                  key={s.id}
                  className={`rounded-xl border px-2 py-1.5 ${
                    status === 'alarm'
                      ? 'bg-rose-500/10 border-rose-500/40'
                      : status === 'warning'
                        ? 'bg-amber-500/10 border-amber-500/40'
                        : 'bg-zinc-50 dark:bg-[#181824] border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-[9.5px] text-zinc-500 dark:text-zinc-400 truncate">
                    {s.name}
                  </div>
                  <div className="font-mono text-xs font-bold tabular-nums text-zinc-900 dark:text-white mt-0.5 truncate">
                    {valueStr}
                    <span className="text-[9.5px] font-normal text-zinc-500 dark:text-zinc-400 ms-0.5">
                      {s.unit}
                    </span>
                  </div>
                  <div
                    className={`text-[9px] font-semibold uppercase mt-0.5 ${
                      status === 'alarm'
                        ? 'text-rose-600 dark:text-rose-400'
                        : status === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {status === 'alarm'
                      ? isFa
                        ? 'هشدار'
                        : 'Alarm'
                      : status === 'warning'
                        ? isFa
                          ? 'احتیاط'
                          : 'Warn'
                        : isFa
                          ? 'نرمال'
                          : 'Nominal'}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
            <div className="rounded-xl bg-zinc-50 dark:bg-[#181824] border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5">
              <div className="text-[9.5px] text-zinc-500 dark:text-zinc-400">
                {isFa ? 'توان مصرفی' : 'Power Load'}
              </div>
              <div className="font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {asset.energyKw} kW
              </div>
            </div>
            <div className="rounded-xl bg-zinc-50 dark:bg-[#181824] border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5">
              <div className="text-[9.5px] text-zinc-500 dark:text-zinc-400">
                {isFa ? 'کالیبراسیون بعدی' : 'Next Calibration'}
              </div>
              <div
                className={`font-mono font-bold tabular-nums ${
                  isCalOverdue
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {calDueText ?? (isFa ? 'تأیید شده' : 'Qualified')}
              </div>
            </div>
          </div>
        )}

        {compliance && assetSensors.length > 0 && (
          <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded-lg bg-zinc-50 dark:bg-[#171722] border border-zinc-200/80 dark:border-zinc-800/80">
            <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              {isFa ? 'انطباق GMP / کالیبراسیون' : 'GMP Cal Due'}
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                isCalOverdue
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-zinc-700 dark:text-zinc-200'
              }`}
            >
              {calDueText ?? '—'}
              {isCalOverdue ? (isFa ? ' · منقضی' : ' · Overdue') : ''}
            </span>
          </div>
        )}
      </div>

      {/* Related Work Orders Quick-Action Links */}
      <div className="px-3.5 py-2.5 space-y-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
            <Wrench className="w-3 h-3 text-amber-500" />
            {isFa ? 'دستورات کار مرتبط' : 'Related Work Orders'}
            <span className="font-mono text-zinc-700 dark:text-zinc-200">
              ({openWoCount})
            </span>
            {overdueWoCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white text-[9px] font-bold">
                {overdueWoCount} {isFa ? 'عقب‌افتاده' : 'OVERDUE'}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={onCreateWorkOrder}
            className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 dark:text-violet-400 hover:text-violet-500 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            {isFa ? 'دستور کار جدید' : 'New WO'}
          </button>
        </div>

        {relatedWorkOrders.length > 0 ? (
          <div className="space-y-1.5 max-h-[144px] overflow-y-auto pe-0.5">
            {relatedWorkOrders.slice(0, 3).map((wo) => {
              const isOverdue = wo.status === 'overdue';
              const isDone = wo.status === 'completed';
              return (
                <button
                  key={wo.id}
                  type="button"
                  onClick={() => onOpenWorkOrder(wo.id)}
                  className={`w-full text-start px-2.5 py-2 rounded-xl border transition flex items-center justify-between gap-2 group cursor-pointer ${
                    isOverdue
                      ? 'bg-rose-500/8 border-rose-500/40 hover:bg-rose-500/15'
                      : 'bg-zinc-50 dark:bg-[#171722] border-zinc-200 dark:border-zinc-800 hover:border-violet-500/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400">
                        {wo.woNumber}
                      </span>
                      <span
                        className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded ${
                          isOverdue
                            ? 'bg-rose-600 text-white'
                            : isDone
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {wo.status}
                      </span>
                      <span className="font-mono text-[9.5px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {wo.dueDate}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 truncate mt-0.5">
                      {wo.title}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-zinc-400 group-hover:text-violet-500 shrink-0" />
                </button>
              );
            })}
            {relatedWorkOrders.length > 3 && (
              <button
                type="button"
                onClick={() => onOpenWorkOrder()}
                className="w-full py-1 text-center text-[10.5px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
              >
                {isFa
                  ? `مشاهده همه ${relatedWorkOrders.length} دستور کار`
                  : `View all ${relatedWorkOrders.length} work orders`}
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-zinc-50 dark:bg-[#171722] border border-dashed border-zinc-300 dark:border-zinc-800 px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {isFa ? 'هیچ دستور کار فعالی ثبت نشده است.' : 'No open work orders for this asset.'}
            </span>
            <button
              type="button"
              onClick={onCreateWorkOrder}
              className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[10px] font-bold shrink-0 cursor-pointer"
            >
              {isFa ? '+ ایجاد' : '+ Create'}
            </button>
          </div>
        )}
      </div>

      {/* Quick Actions Footer */}
      <div className="px-3 py-2 bg-zinc-50/80 dark:bg-[#15151E] flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={onOpenDetails}
          className="flex-1 min-w-[92px] h-8 px-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{isFa ? 'جزئیات و SOP' : 'Details & SOPs'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenTrends}
          className="h-8 px-2.5 rounded-xl bg-white dark:bg-[#1B1B26] border border-zinc-200 dark:border-zinc-700 hover:border-cyan-500 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
        >
          <Activity className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
          <span>{isFa ? 'روندها' : 'Trends'}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenWorkOrder()}
          className="h-8 px-2.5 rounded-xl bg-white dark:bg-[#1B1B26] border border-zinc-200 dark:border-zinc-700 hover:border-amber-500 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
          title={isFa ? 'مدیریت دستورات کار' : 'Open Work Orders Inbox'}
        >
          <ClipboardList className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{isFa ? 'دستورات' : 'WOs'}</span>
        </button>
        {isItRack && onOpenRack && (
          <button
            type="button"
            onClick={onOpenRack}
            className="h-8 px-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <Server className="w-3.5 h-3.5 shrink-0" />
            <span>42U</span>
          </button>
        )}
      </div>
    </div>
  );
};
