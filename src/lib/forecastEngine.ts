import { KECAMATAN_BASE_METADATA, WEEK_DATE_RANGES } from '../data/seedData';
import type {
  Commodity,
  KecamatanRiskRow,
  PlantingPlan,
  SupplyStatus,
  SystemConfig,
  Warehouse,
  WeeklySupplyPoint,
} from '../types/lumbungtani';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumberID(value: number, decimals = 0): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function getStatusFromRatio(
  ratioPct: number,
  config: SystemConfig
): SupplyStatus {
  if (ratioPct > config.surplusThresholdPct) return 'surplus';
  if (ratioPct >= config.warningThresholdPct) return 'waspada';
  return 'aman';
}

export function getWarehouseFreeTons(wh: Warehouse): number {
  return Math.max(0, wh.totalCapacityTons - wh.occupiedTons - wh.bookedTons);
}

export function getWarehouseUsedPct(wh: Warehouse): number {
  if (wh.totalCapacityTons <= 0) return 0;
  return Math.min(
    100,
    Math.round(((wh.occupiedTons + wh.bookedTons) / wh.totalCapacityTons) * 100)
  );
}

export function computeWeeklyForecast(params: {
  commodity: Commodity;
  warehouses: Warehouse[];
  plantingPlans: PlantingPlan[];
  systemConfig: SystemConfig;
  kecamatanFilter?: string;
  currentFarmerUid?: string;
  scaleFactor?: number;
}): {
  points: WeeklySupplyPoint[];
  peakWeek: WeeklySupplyPoint;
  totalProjectedTons: number;
  verifiedCapacityTons: number;
  surplusWeeksCount: number;
  safeWeeksCount: number;
} {
  const {
    commodity,
    warehouses,
    plantingPlans,
    systemConfig,
    kecamatanFilter = 'Semua Kecamatan',
    currentFarmerUid,
    scaleFactor = 1,
  } = params;

  const isFilteredKec = kecamatanFilter && kecamatanFilter !== 'Semua Kecamatan';
  const kecWeight = isFilteredKec
    ? KECAMATAN_BASE_METADATA[kecamatanFilter]?.shareWeight ?? 0.18
    : 1;

  // Dynamic bonus capacity when new warehouses get verified above initial 420 Ton pilot core
  const verifiedWarehouses = warehouses.filter(
    (w) =>
      w.verificationStatus === 'verified' &&
      (!isFilteredKec || w.kecamatan === kecamatanFilter)
  );
  const verifiedCoreTons = verifiedWarehouses.reduce((sum, w) => sum + w.totalCapacityTons, 0);
  const baselinePilotTons = isFilteredKec ? 100 : 420;
  const extraVerifiedCapacity = Math.max(0, verifiedCoreTons - baselinePilotTons);

  const weeklyCapacity = Math.max(
    40,
    Math.round((commodity.weeklyCapacityTons * kecWeight + extraVerifiedCapacity) * scaleFactor)
  );

  const relevantPlans = plantingPlans.filter(
    (p) =>
      p.commodityId === commodity.id &&
      p.status !== 'selesai' &&
      (!isFilteredKec || p.kecamatan === kecamatanFilter)
  );

  const points: WeeklySupplyPoint[] = commodity.weeklyBaseTons.map((base, idx) => {
    const scaledBase = Math.round(base * kecWeight * scaleFactor);
    const addedPlans = relevantPlans.filter((p) => p.harvestWeekIndex === idx);
    const farmerAddedTons = Math.round(
      addedPlans.reduce((sum, p) => sum + p.estimatedTons, 0)
    );
    const farmerOwnTons = currentFarmerUid
      ? Math.round(
          addedPlans
            .filter(
              (p) =>
                p.farmerUid === currentFarmerUid ||
                p.farmerUid === 'demo-farmer-slamet'
            )
            .reduce((sum, p) => sum + p.estimatedTons, 0)
        )
      : 0;

    const totalTons = scaledBase + farmerAddedTons;
    const ratioPct = Math.round((totalTons / weeklyCapacity) * 100);
    const status = getStatusFromRatio(ratioPct, systemConfig);

    return {
      weekIndex: idx,
      weekLabel: `M${idx + 1}`,
      dateRange: WEEK_DATE_RANGES[idx] ?? `Minggu ${idx + 1}`,
      baseTons: scaledBase,
      farmerAddedTons,
      totalTons,
      farmerOwnTons,
      capacityTons: weeklyCapacity,
      ratioPct,
      status,
      surplusTons: Math.max(0, totalTons - weeklyCapacity),
    };
  });

  const peakWeek = points.reduce(
    (best, curr) => (curr.totalTons > best.totalTons ? curr : best),
    points[0]
  );

  const totalProjectedTons = points.reduce((sum, p) => sum + p.totalTons, 0);
  const surplusWeeksCount = points.filter((p) => p.status === 'surplus').length;
  const safeWeeksCount = points.filter((p) => p.status === 'aman').length;

  return {
    points,
    peakWeek,
    totalProjectedTons,
    verifiedCapacityTons: weeklyCapacity,
    surplusWeeksCount,
    safeWeeksCount,
  };
}

export function computeKecamatanMatrix(params: {
  commodity: Commodity;
  warehouses: Warehouse[];
  plantingPlans: PlantingPlan[];
  systemConfig: SystemConfig;
}): KecamatanRiskRow[] {
  const { commodity, warehouses, plantingPlans, systemConfig } = params;

  return Object.entries(KECAMATAN_BASE_METADATA).map(([kecamatan, meta]) => {
    const kecWarehouses = warehouses.filter(
      (w) => w.kecamatan === kecamatan && w.verificationStatus === 'verified'
    );
    const kecPlans = plantingPlans.filter(
      (p) => p.kecamatan === kecamatan && p.commodityId === commodity.id && p.status !== 'selesai'
    );

    const addedArea = kecPlans.reduce((sum, p) => sum + p.areaHa, 0);
    const addedTons = kecPlans.reduce((sum, p) => sum + p.estimatedTons, 0);

    const baseHarvestTotal = Math.round(
      commodity.weeklyBaseTons.reduce((s, v) => s + v, 0) * meta.shareWeight
    );
    const estimatedHarvestTons = Math.round(baseHarvestTotal + addedTons);

    const verifiedCap = kecWarehouses.reduce((sum, w) => sum + w.totalCapacityTons, 0);
    const effectiveWeeklyCap = Math.max(
      70,
      Math.round(commodity.weeklyCapacityTons * meta.shareWeight + verifiedCap * 0.45)
    );

    // 6-week ratios M1..M6
    const weeklyRatios = commodity.weeklyBaseTons.slice(0, 6).map((base, wIdx) => {
      const planBoost = kecPlans
        .filter((p) => p.harvestWeekIndex === wIdx)
        .reduce((s, p) => s + p.estimatedTons, 0);
      const weekTons = base * meta.shareWeight * (kecamatan === 'Wanasari' || kecamatan === 'Larangan' ? 1.18 : 0.85) + planBoost;
      return Math.round((weekTons / effectiveWeeklyCap) * 100);
    });

    const maxRatio = Math.max(...weeklyRatios);
    const peakStatus = getStatusFromRatio(maxRatio, systemConfig);

    const casCount = kecWarehouses.filter((w) => w.facilityType !== 'Blower').length;
    const totalCount = kecWarehouses.length;
    const warehouseSummary =
      totalCount > 0
        ? `${totalCount} ${casCount > 0 ? 'CAS/Gudang' : 'Gudang'} (${formatNumberID(verifiedCap)} T)`
        : 'Belum ada terverifikasi';

    return {
      kecamatan,
      villagesCount: meta.villagesCount,
      poktanCount: meta.poktanCount,
      areaHa: Number((meta.baseAreaHa + addedArea).toFixed(1)),
      estimatedHarvestTons,
      warehouseSummary,
      warehouseCapacityTons: verifiedCap,
      weeklyRatios,
      peakStatus,
      note: meta.note,
    };
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportRegionalCsv(rows: KecamatanRiskRow[], commodityName: string): void {
  const headers = [
    'Kecamatan',
    'Komoditas',
    'Luas Tanam (Ha)',
    'Estimasi Panen (Ton)',
    'Fasilitas Gudang',
    'Rasio M1 (%)',
    'Rasio M2 (%)',
    'Rasio M3 (%)',
    'Rasio M4 (%)',
    'Rasio M5 (%)',
    'Rasio M6 (%)',
    'Status Puncak',
  ];

  const csvRows = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        escapeCsvCell(r.kecamatan),
        escapeCsvCell(commodityName),
        r.areaHa,
        r.estimatedHarvestTons,
        escapeCsvCell(r.warehouseSummary),
        ...r.weeklyRatios,
        escapeCsvCell(r.peakStatus.toUpperCase()),
      ].join(',')
    ),
  ];

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeFileSlug = commodityName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'komoditas';
  link.setAttribute('download', `lumbungtani-brebes-${safeFileSlug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
