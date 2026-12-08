import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Info,
  Leaf,
  Sprout,
  Wheat,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLumbungTani } from '../../context/LumbungTaniContext';
import { formatNumberID } from '../../lib/forecastEngine';
import type {
  CommodityIconKey,
  SupplyStatus,
  WeeklySupplyPoint,
} from '../../types/lumbungtani';

export const BrandMark: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'sm' }) => {
  const dim = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  return (
    <div
      className={`${dim} rounded-xl bg-sage-container text-sage-solid flex items-center justify-center shrink-0 border border-sage-base/30`}
      aria-hidden="true"
    >
      <Sprout className={size === 'sm' ? 'w-5 h-5' : 'w-6 h-6'} strokeWidth={2.2} />
    </div>
  );
};

export const CommodityIcon: React.FC<{
  iconKey: CommodityIconKey;
  className?: string;
}> = ({ iconKey, className = 'w-5 h-5' }) => {
  switch (iconKey) {
    case 'flame':
      return <Flame className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'wheat':
      return <Wheat className={className} />;
    case 'sprout':
    default:
      return <Sprout className={className} />;
  }
};

export const StatusBadge: React.FC<{
  status: SupplyStatus;
  compact?: boolean;
}> = ({ status, compact = false }) => {
  if (status === 'surplus') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-terracotta-container text-on-terracotta text-xs font-bold whitespace-nowrap shrink-0">
        <AlertOctagon className="w-3.5 h-3.5 text-terracotta-solid shrink-0" />
        <span>{compact ? 'Surplus' : 'Surplus (Melimpah)'}</span>
      </span>
    );
  }
  if (status === 'waspada') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ochre-container text-on-ochre text-xs font-bold whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3.5 h-3.5 text-ochre-solid shrink-0" />
        <span>{compact ? 'Waspada' : 'Waspada (Mulai Penuh)'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sage-container text-on-sage text-xs font-bold whitespace-nowrap shrink-0">
      <CheckCircle2 className="w-3.5 h-3.5 text-sage-solid shrink-0" />
      <span>{compact ? 'Aman' : 'Aman (Stabil)'}</span>
    </span>
  );
};

export const SafeImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = '', fallbackLabel = 'LumbungTani Brebes' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} bg-surface-kraft-high flex flex-col items-center justify-center text-ink-muted gap-1.5`}
      >
        <Sprout className="w-6 h-6 text-sage-solid" />
        <span className="text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const SupplyBarChart: React.FC<{
  points: WeeklySupplyPoint[];
  selectedWeekIndex: number;
  onSelectWeek: (weekIndex: number) => void;
  height?: number;
}> = ({ points, selectedWeekIndex, onSelectWeek, height = 210 }) => {
  const capacityTons = points[0]?.capacityTons ?? 850;
  const maxVal = Math.max(
    capacityTons * 1.25,
    ...points.map((p) => p.totalTons * 1.12)
  );

  const getBarColor = (status: SupplyStatus) => {
    if (status === 'surplus') return '#E07366';
    if (status === 'waspada') return '#ECC95E';
    return '#82AB70';
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
        <div className="flex items-center gap-2 text-slate-solid font-semibold">
          <span className="w-4 border-t-2 border-dashed border-slate-solid inline-block" />
          <span className="tabular-nums">
            Batas Kapasitas Gudang: {formatNumberID(capacityTons)} Ton
          </span>
        </div>
        <span className="text-ink-muted">Ketuk batang untuk detail pekan</span>
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            margin={{ top: 12, right: 6, left: -18, bottom: 0 }}
            onClick={(state) => {
              if (state && typeof state.activeTooltipIndex === 'number') {
                const target = points[state.activeTooltipIndex];
                if (target) onSelectWeek(target.weekIndex);
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC4" vertical={false} />
            <XAxis
              dataKey="weekLabel"
              tick={{ fill: '#575346', fontSize: 11, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, Math.ceil(maxVal / 100) * 100]}
              tick={{ fill: '#575346', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${v}`}
            />
            <Tooltip
              cursor={{ fill: '#E6DEC4', opacity: 0.45 }}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const d = payload[0].payload as WeeklySupplyPoint;
                return (
                  <div className="bg-ink-primary text-pure-white rounded-xl px-3 py-2 text-xs shadow-lg space-y-0.5">
                    <div className="font-bold">
                      {d.weekLabel} ({d.dateRange})
                    </div>
                    <div className="tabular-nums">
                      Estimasi Panen: <strong>{formatNumberID(d.totalTons)} Ton</strong>
                    </div>
                    <div className="tabular-nums text-pure-white/80">
                      Kapasitas: {formatNumberID(d.capacityTons)} Ton ({d.ratioPct}%)
                    </div>
                  </div>
                );
              }}
            />
            <ReferenceLine
              y={capacityTons}
              stroke="#4A6075"
              strokeDasharray="5 4"
              strokeWidth={2}
            />
            <Bar dataKey="totalTons" radius={[6, 6, 0, 0]} maxBarSize={32}>
              {points.map((entry) => {
                const isSelected = entry.weekIndex === selectedWeekIndex;
                return (
                  <Cell
                    key={entry.weekLabel}
                    fill={getBarColor(entry.status)}
                    stroke={isSelected ? '#24221C' : 'none'}
                    strokeWidth={isSelected ? 2 : 0}
                    className="cursor-pointer"
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 pt-3 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-sage-base" />
          Aman
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-ochre-base" />
          Waspada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-terracotta-base" />
          Surplus
        </span>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useLumbungTani();

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md space-y-2 pointer-events-none">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === 'success'
              ? CheckCircle2
              : toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'error'
              ? AlertOctagon
              : Info;

          const iconTone =
            toast.tone === 'success'
              ? 'text-sage-base'
              : toast.tone === 'warning'
              ? 'text-ochre-base'
              : toast.tone === 'error'
              ? 'text-terracotta-base'
              : 'text-slate-base';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto bg-ink-primary text-pure-white rounded-xl px-4 py-3 shadow-xl flex items-start gap-2.5 text-xs leading-relaxed"
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconTone}`} />
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Tutup notifikasi"
                className="text-pure-white/70 hover:text-pure-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
