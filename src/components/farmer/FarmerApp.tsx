import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Home,
  Info,
  MapPin,
  Minus,
  Phone,
  Plus,
  QrCode,
  Save,
  Search,
  ShieldCheck,
  Snowflake,
  Sprout,
  Thermometer,
  Warehouse as WarehouseIcon,
  Wind,
  X,
} from 'lucide-react';
import { useLumbungTani } from '../../context/LumbungTaniContext';
import { APP_IMAGES, BREBES_KECAMATANS, WEEK_DATE_RANGES } from '../../data/seedData';
import {
  computeWeeklyForecast,
  formatNumberID,
  formatRupiah,
  getStatusFromRatio,
  getWarehouseFreeTons,
  getWarehouseUsedPct,
} from '../../lib/forecastEngine';
import type { Booking, PlantingPlan, Warehouse } from '../../types/lumbungtani';
import {
  BrandMark,
  CommodityIcon,
  SafeImage,
  StatusBadge,
  SupplyBarChart,
} from '../common/AppPrimitives';
import { TabContentTransition } from '../common/MotionPrimitives';

type FarmerTab = 'beranda' | 'tanam' | 'gudang' | 'pesanan';
type BookingTab = 'pending' | 'approved' | 'done';
type WarehouseFilter = 'all' | 'cold' | 'dryer' | 'verified';

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '2026-12-20';
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

function addMonthsIso(baseIso: string, months: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '2027-01-20';
  dt.setMonth(dt.getMonth() + months);
  return dt.toISOString().slice(0, 10);
}

function formatDateID(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

// Deterministic crisp SVG QR pattern for Gate Entry Pass
const GatePassQrSvg: React.FC<{ code: string }> = ({ code }) => {
  const size = 21;
  const cells: boolean[][] = [];
  let hash = 7;
  for (let i = 0; i < code.length; i++) {
    hash = (hash * 31 + code.charCodeAt(i)) % 9973;
  }

  const isFinder = (r: number, c: number) => {
    const topLeft = r < 7 && c < 7;
    const topRight = r < 7 && c >= size - 7;
    const bottomLeft = r >= size - 7 && c < 7;
    if (!topLeft && !topRight && !bottomLeft) return null;
    const lr = r < 7 ? r : r - (size - 7);
    const lc = c < 7 ? c : c - (size - 7);
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      const finder = isFinder(r, c);
      if (finder !== null) {
        row.push(finder);
      } else {
        const val = (hash + r * 17 + c * 29 + r * c * 7) % 11;
        row.push(val % 2 === 0 || val === 3);
      }
    }
    cells.push(row);
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-44 h-44 mx-auto bg-pure-white p-2 rounded-xl border border-outline-hairline"
      role="img"
      aria-label={`Kode QR ${code}`}
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#24221C" /> : null
        )
      )}
    </svg>
  );
};

export const FarmerApp: React.FC = () => {
  const {
    user,
    userProfile,
    commodities,
    warehouses,
    plantingPlans,
    bookings,
    systemConfig,
    selectedCommodityId,
    setSelectedCommodityId,
    setRoleModalOpen,
    createPlantingPlan,
    updatePlantingPlanStatus,
    createBooking,
    cancelBooking,
    showToast,
  } = useLumbungTani();

  const [activeTab, setActiveTab] = useState<FarmerTab>('beranda');
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(4);

  // Planting logger 3-step state
  const [plantCommodityId, setPlantCommodityId] = useState<string>('bawang-merah');
  const [plantAreaHa, setPlantAreaHa] = useState<string>('0.5');
  const [plantKecamatan, setPlantKecamatan] = useState<string>('Brebes');
  const [plantVariety, setPlantVariety] = useState<string>('Tajuk Brebes');
  const [plantDateMode, setPlantDateMode] = useState<'today' | 'next_week' | 'custom'>('today');
  const [customPlantDate, setCustomPlantDate] = useState<string>('2026-10-25');
  const [savingPlan, setSavingPlan] = useState(false);

  // Warehouse search & booking sheet state
  const [whSearch, setWhSearch] = useState('');
  const [whFilter, setWhFilter] = useState<WarehouseFilter>('all');
  const [bookingWarehouse, setBookingWarehouse] = useState<Warehouse | null>(null);
  const [bookingCommodityId, setBookingCommodityId] = useState<string>('bawang-merah');
  const [bookingVariety, setBookingVariety] = useState<string>('Tajuk Brebes');
  const [bookingTons, setBookingTons] = useState<number>(10);
  const [bookingStartDate, setBookingStartDate] = useState<string>('2026-12-14');
  const [bookingDuration, setBookingDuration] = useState<number>(1);
  const [bookingPhone, setBookingPhone] = useState<string>('0812-3456-7890');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Orders tab state
  const [bookingTab, setBookingTab] = useState<BookingTab>('pending');
  const [qrBooking, setQrBooking] = useState<Booking | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [sopModalOpen, setSopModalOpen] = useState(false);
  const [helpContactModal, setHelpContactModal] = useState<{
    name: string;
    role: string;
    phone: string;
    note: string;
  } | null>(null);

  const farmerDisplayName = userProfile?.displayName || user?.displayName || 'Pak Slamet';
  const farmerPoktan = userProfile?.poktanName || 'Kelompok Tani Makmur Sari';

  const activeCommodity = useMemo(
    () => commodities.find((c) => c.id === selectedCommodityId) ?? commodities[0],
    [commodities, selectedCommodityId]
  );

  // Farmer's own planting plans
  const myPlans = useMemo(() => {
    const uid = user?.uid;
    return plantingPlans.filter(
      (p) => (uid ? p.farmerUid === uid || p.farmerUid === 'demo-farmer-slamet' : p.farmerUid === 'demo-farmer-slamet')
    );
  }, [plantingPlans, user?.uid]);

  const activePlans = useMemo(() => myPlans.filter((p) => p.status !== 'selesai'), [myPlans]);

  const totalActiveHa = useMemo(
    () => activePlans.reduce((sum, p) => sum + p.areaHa, 0),
    [activePlans]
  );

  const nearestPlan = useMemo(() => {
    if (activePlans.length === 0) return null;
    return [...activePlans].sort((a, b) => a.harvestDate.localeCompare(b.harvestDate))[0];
  }, [activePlans]);

  // Regional forecast for Beranda
  const forecast = useMemo(
    () =>
      computeWeeklyForecast({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
        currentFarmerUid: user?.uid || 'demo-farmer-slamet',
      }),
    [activeCommodity, plantingPlans, systemConfig, user?.uid, warehouses]
  );

  const selectedPoint = forecast.points[selectedWeekIndex] ?? forecast.peakWeek;

  const criticalWeeks = useMemo(
    () => forecast.points.filter((p) => p.status !== 'aman').slice(0, 3),
    [forecast.points]
  );

  // Farmer's bookings
  const myBookings = useMemo(() => {
    const uid = user?.uid;
    return bookings.filter((b) =>
      uid ? b.farmerUid === uid || b.farmerUid === 'demo-farmer-slamet' : b.farmerUid === 'demo-farmer-slamet'
    );
  }, [bookings, user?.uid]);

  const pendingBookings = useMemo(
    () => myBookings.filter((b) => b.status === 'pending'),
    [myBookings]
  );
  const approvedBookings = useMemo(
    () => myBookings.filter((b) => b.status === 'approved'),
    [myBookings]
  );
  const doneBookings = useMemo(
    () =>
      myBookings.filter(
        (b) => b.status === 'completed' || b.status === 'rejected' || b.status === 'cancelled'
      ),
    [myBookings]
  );

  // Live preview for 3-step planting logger
  const plantCommodity = useMemo(
    () => commodities.find((c) => c.id === plantCommodityId) ?? commodities[0],
    [commodities, plantCommodityId]
  );

  const plantingPreview = useMemo(() => {
    const parsedArea = Math.max(0.05, Number(plantAreaHa.replace(',', '.')) || 0.5);
    const todayIso = '2026-10-20';
    const plantingDate =
      plantDateMode === 'today'
        ? todayIso
        : plantDateMode === 'next_week'
        ? addDaysIso(todayIso, 7)
        : customPlantDate;

    const avgCycle = Math.round((plantCommodity.cycleDaysMin + plantCommodity.cycleDaysMax) / 2);
    const harvestDate = addDaysIso(plantingDate, avgCycle);
    const estimatedTons = Number((parsedArea * plantCommodity.yieldDefault).toFixed(1));

    // Map harvest date to 0..11 week index (starting mid Nov 2026)
    const startRef = new Date('2026-11-17T00:00:00').getTime();
    const harvMs = new Date(`${harvestDate}T00:00:00`).getTime();
    const diffWeeks = Math.floor((harvMs - startRef) / (7 * 24 * 60 * 60 * 1000));
    const harvestWeekIndex = Math.max(0, Math.min(11, Number.isNaN(diffWeeks) ? 5 : diffWeeks));

    const previewForecast = computeWeeklyForecast({
      commodity: plantCommodity,
      warehouses,
      plantingPlans,
      systemConfig,
    });
    const targetPoint = previewForecast.points[harvestWeekIndex] ?? previewForecast.points[5];
    const nextRatio = Math.round(
      ((targetPoint.totalTons + estimatedTons) / targetPoint.capacityTons) * 100
    );
    const status = getStatusFromRatio(nextRatio, systemConfig);

    return {
      parsedArea,
      plantingDate,
      harvestDate,
      estimatedTons,
      harvestWeekIndex,
      weekLabel: WEEK_DATE_RANGES[harvestWeekIndex] ?? 'Des 2026',
      status,
      nextRatio,
    };
  }, [
    customPlantDate,
    plantAreaHa,
    plantCommodity,
    plantDateMode,
    plantingPlans,
    systemConfig,
    warehouses,
  ]);

  // Filtered warehouses for farmer booking
  const filteredWarehouses = useMemo(() => {
    const q = whSearch.trim().toLowerCase();
    return warehouses
      .filter((w) => {
        if (whFilter === 'cold') return w.facilityType === 'CAS' || w.facilityType === 'Chiller';
        if (whFilter === 'dryer') return w.facilityType === 'Blower';
        if (whFilter === 'verified') return w.verificationStatus === 'verified';
        return true;
      })
      .filter((w) => {
        if (!q) return true;
        return (
          w.name.toLowerCase().includes(q) ||
          w.kecamatan.toLowerCase().includes(q) ||
          w.address.toLowerCase().includes(q)
        );
      });
  }, [warehouses, whFilter, whSearch]);

  const totalFreeFilteredTons = useMemo(
    () => filteredWarehouses.reduce((sum, w) => sum + getWarehouseFreeTons(w), 0),
    [filteredWarehouses]
  );

  const openBookingSheet = (wh: Warehouse, prefillPlan?: PlantingPlan) => {
    const freeTons = getWarehouseFreeTons(wh);
    const desiredTons = prefillPlan
      ? Math.min(freeTons, Math.max(1, Math.round(prefillPlan.estimatedTons)))
      : Math.min(freeTons, Math.max(1, Math.round(nearestPlan?.estimatedTons || 10)));
    setBookingWarehouse(wh);
    setBookingCommodityId(prefillPlan?.commodityId || activeCommodity.id);
    setBookingVariety(prefillPlan?.variety || nearestPlan?.variety || 'Tajuk Brebes');
    setBookingTons(Math.max(1, desiredTons));
    setBookingStartDate(prefillPlan?.harvestDate || nearestPlan?.harvestDate || '2026-12-14');
    setBookingDuration(1);
  };

  const handleSavePlantingPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlan(true);
    const ok = await createPlantingPlan({
      plotLabel: `Lahan ${plantCommodity.name} Kec. ${plantKecamatan}`,
      kecamatan: plantKecamatan,
      commodityId: plantCommodity.id,
      variety: plantVariety,
      areaHa: plantingPreview.parsedArea,
      plantingDate: plantingPreview.plantingDate,
      harvestDate: plantingPreview.harvestDate,
      harvestWeekIndex: plantingPreview.harvestWeekIndex,
      estimatedTons: plantingPreview.estimatedTons,
    });
    setSavingPlan(false);
    if (ok) {
      setSelectedCommodityId(plantCommodity.id);
      setSelectedWeekIndex(plantingPreview.harvestWeekIndex);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingWarehouse) return;
    setSubmittingBooking(true);
    const endDate = addMonthsIso(bookingStartDate, bookingDuration);
    const ok = await createBooking({
      warehouseId: bookingWarehouse.id,
      commodityId: bookingCommodityId,
      variety: bookingVariety,
      tons: bookingTons,
      startDate: bookingStartDate,
      endDate,
      durationMonths: bookingDuration,
      farmerPhone: bookingPhone,
    });
    setSubmittingBooking(false);
    if (ok) {
      setBookingWarehouse(null);
      setActiveTab('pesanan');
      setBookingTab('pending');
    }
  };

  const handleCopyPhone = (phone: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(phone);
    }
    showToast(`Nomor ${label} (${phone}) disalin.`, 'success');
  };

  return (
    <div className="min-h-screen bg-surface-canvas text-ink-primary pb-24">
      {/* Compact Mobile-First Header */}
      <header className="sticky top-0 z-30 bg-surface-canvas/95 backdrop-blur-sm border-b border-outline-hairline">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-ink-primary truncate">
                  LumbungTani
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-sage-container text-on-sage text-[11px] font-bold">
                  Aplikasi Petani
                </span>
              </div>
              <p className="text-xs text-ink-muted flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-sage-solid shrink-0" />
                <span>Kec. Brebes, Kab. Brebes</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRoleModalOpen(true)}
            className="flex items-center gap-2 min-h-[44px] pl-1.5 pr-3 rounded-full bg-surface-kraft hover:bg-surface-kraft-high transition-colors shrink-0"
            aria-label="Akun Petani"
          >
            <SafeImage
              src={APP_IMAGES.farmerAvatar}
              alt={farmerDisplayName}
              className="w-8 h-8 rounded-full object-cover"
            />
            <span className="text-xs font-bold text-ink-primary hidden sm:inline">Akun Petani</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        <TabContentTransition tabKey={activeTab}>
        {/* TAB 1: BERANDA PETANI */}
        {activeTab === 'beranda' && (
          <div className="space-y-5">
            {/* Greeting Row */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-ink-primary tracking-tight">
                  Halo, {farmerDisplayName}
                </h1>
                <p className="text-xs text-ink-muted mt-0.5 flex items-center gap-1.5">
                  <Sprout className="w-3.5 h-3.5 text-sage-solid" />
                  <span>{farmerPoktan}</span>
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-sage-container text-on-sage text-[11px] font-bold whitespace-nowrap shrink-0">
                Musim Hujan 2026
              </span>
            </div>

            {/* Commodity Filter Chips (Zero Emojis — Icons Only) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {commodities.map((c) => {
                const selected = c.id === activeCommodity.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCommodityId(c.id)}
                    className={`min-h-[44px] px-4 rounded-full text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                      selected
                        ? 'bg-sage-solid text-pure-white'
                        : 'bg-surface-kraft text-ink-primary hover:bg-surface-kraft-high'
                    }`}
                  >
                    <CommodityIcon iconKey={c.iconKey} className="w-4 h-4 shrink-0" />
                    <span>{c.name}</span>
                    {selected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Hero + KPIs Desktop Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Early Warning Surplus Card */}
              <section
                className={`lg:col-span-6 rounded-2xl p-5 space-y-4 ${
                  forecast.peakWeek.status === 'surplus'
                    ? 'bg-terracotta-container'
                    : forecast.peakWeek.status === 'waspada'
                    ? 'bg-ochre-container'
                    : 'bg-sage-container'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-extrabold ${
                      forecast.peakWeek.status === 'surplus'
                        ? 'bg-terracotta-solid text-pure-white'
                        : forecast.peakWeek.status === 'waspada'
                        ? 'bg-ochre-solid text-pure-white'
                        : 'bg-sage-solid text-pure-white'
                    }`}
                  >
                    {forecast.peakWeek.status === 'surplus' ? (
                      <AlertOctagon className="w-3.5 h-3.5" />
                    ) : forecast.peakWeek.status === 'waspada' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {forecast.peakWeek.status === 'surplus'
                        ? 'SURPLUS (BAHAYA)'
                        : forecast.peakWeek.status === 'waspada'
                        ? 'WASPADA (MULAI PENUH)'
                        : 'AMAN (STABIL)'}
                    </span>
                  </span>
                  <span className="text-xs font-bold text-ink-primary flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{forecast.peakWeek.dateRange}</span>
                  </span>
                </div>

                <div>
                  <h2 className="text-xl font-extrabold text-ink-primary leading-snug">
                    {forecast.peakWeek.status === 'surplus'
                      ? `Panen Melebihi Kapasitas Gudang (${forecast.peakWeek.ratioPct}%)`
                      : forecast.peakWeek.status === 'waspada'
                      ? `Gudang Mendekati Penuh (${forecast.peakWeek.ratioPct}%)`
                      : `Kapasitas Gudang Masih Aman (${forecast.peakWeek.ratioPct}%)`}
                  </h2>
                  <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                    {forecast.peakWeek.status === 'surplus'
                      ? `Panen ${activeCommodity.name} Brebes melonjak. Segera amankan slot gudang pendingin agar harga jual tetap terjaga.`
                      : `Pantau terus jadwal panen dan pesan ruang simpan lebih awal jika ingin menyimpan hasil panen.`}
                  </p>
                </div>

                <div className="bg-surface-canvas/90 rounded-xl p-3.5 grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[11px] text-ink-muted block">Panen Wilayah</span>
                    <strong className="text-base font-extrabold text-ink-primary tabular-nums">
                      {formatNumberID(forecast.peakWeek.totalTons)} T
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-muted block">Kapasitas Muat</span>
                    <strong className="text-base font-extrabold text-ink-primary tabular-nums">
                      {formatNumberID(forecast.peakWeek.capacityTons)} T
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-muted block">
                      {forecast.peakWeek.surplusTons > 0 ? 'Kelebihan' : 'Sisa Ruang'}
                    </span>
                    <strong
                      className={`text-base font-extrabold tabular-nums ${
                        forecast.peakWeek.surplusTons > 0 ? 'text-terracotta-solid' : 'text-sage-solid'
                      }`}
                    >
                      {forecast.peakWeek.surplusTons > 0
                        ? `+${formatNumberID(forecast.peakWeek.surplusTons)} T`
                        : `${formatNumberID(forecast.peakWeek.capacityTons - forecast.peakWeek.totalTons)} T`}
                    </strong>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('gudang')}
                    className={`w-full min-h-[48px] rounded-full text-pure-white text-sm font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 ${
                      forecast.peakWeek.status === 'surplus' ? 'bg-terracotta-solid' : 'bg-sage-solid'
                    }`}
                  >
                    <WarehouseIcon className="w-4 h-4" />
                    <span>Pesan Gudang Sekarang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('tanam')}
                    className="w-full min-h-[46px] rounded-full bg-surface-canvas text-ink-primary text-sm font-bold flex items-center justify-center gap-2 hover:bg-surface-kraft transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Catat / Atur Jadwal Tanam</span>
                  </button>
                </div>
              </section>

              {/* Farmer Quick Status Cards */}
              <div className="lg:col-span-6 space-y-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('tanam')}
                  className="w-full text-left bg-surface-kraft rounded-2xl p-4 flex items-center justify-between gap-3 hover:bg-surface-kraft-high transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-sage-container text-sage-solid flex items-center justify-center shrink-0">
                      <Sprout className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs text-ink-muted block">Lahan Aktif Anda</span>
                      <p className="text-base font-extrabold text-ink-primary tabular-nums">
                        {activePlans.length} Lahan · {formatNumberID(totalActiveHa, 1)} Hektar
                      </p>
                      <p className="text-xs text-ink-muted truncate mt-0.5">
                        {activePlans.length > 0
                          ? activePlans.map((p) => `${p.variety} (${p.areaHa} Ha)`).join(' · ')
                          : 'Belum ada catatan tanam aktif — ketuk untuk mencatat'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-ink-muted shrink-0" />
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-surface-kraft rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Panen Terdekat</span>
                      <Clock className="w-4 h-4 text-ochre-solid" />
                    </div>
                    <p className="text-xl font-extrabold text-ink-primary">
                      {nearestPlan ? formatDateID(nearestPlan.harvestDate).slice(0, 6) : 'Belum ada'}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {nearestPlan
                        ? `± ${formatNumberID(nearestPlan.estimatedTons, 1)} Ton (${nearestPlan.commodityName})`
                        : 'Catat tanam dahulu'}
                    </p>
                    {nearestPlan && (
                      <span className="inline-block px-2 py-0.5 rounded-md bg-ochre-container text-on-ochre text-[11px] font-bold">
                        Siap Panen Segera
                      </span>
                    )}
                  </div>

                  <div className="bg-surface-kraft rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Status 12 Minggu</span>
                      <BarChart3 className="w-4 h-4 text-sage-solid" />
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="px-2.5 py-1 rounded-lg bg-terracotta-container text-on-terracotta text-xs font-bold flex items-center gap-1.5">
                        <AlertOctagon className="w-3.5 h-3.5 text-terracotta-solid shrink-0" />
                        <span>{forecast.surplusWeeksCount} Minggu Surplus</span>
                      </div>
                      <div className="px-2.5 py-1 rounded-lg bg-sage-container text-on-sage text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-sage-solid shrink-0" />
                        <span>{forecast.safeWeeksCount} Minggu Aman</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 12-Week Simulation Chart */}
            <section className="bg-surface-kraft rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">
                  Perkiraan Panen &amp; Daya Tampung
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Simulasi 12 Minggu ke depan ({activeCommodity.name} · Kab. Brebes)
                </p>
              </div>

              <div className="bg-surface-canvas rounded-xl p-3.5">
                <SupplyBarChart
                  points={forecast.points}
                  selectedWeekIndex={selectedPoint.weekIndex}
                  onSelectWeek={setSelectedWeekIndex}
                  height={200}
                />
              </div>

              <div className="bg-surface-canvas rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-ink-primary">
                    Minggu {selectedPoint.weekIndex + 1} ({selectedPoint.dateRange})
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {selectedPoint.status === 'surplus'
                      ? 'Panen wilayah melebihi kapasitas gudang.'
                      : 'Kapasitas gudang masih mencukupi.'}{' '}
                    Panen Anda di pekan ini:{' '}
                    <strong className="text-ink-primary tabular-nums">
                      {formatNumberID(selectedPoint.farmerOwnTons, 1)} Ton
                    </strong>
                    .
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums ${
                    selectedPoint.status === 'surplus'
                      ? 'bg-terracotta-container text-on-terracotta'
                      : selectedPoint.status === 'waspada'
                      ? 'bg-ochre-container text-on-ochre'
                      : 'bg-sage-container text-on-sage'
                  }`}
                >
                  {formatNumberID(selectedPoint.totalTons)} Ton ({selectedPoint.ratioPct}%)
                </span>
              </div>
            </section>

            {/* Critical Weeks Action List */}
            {criticalWeeks.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-ink-primary">Pekan Perlu Perhatian</h2>
                  <span className="text-xs font-bold text-terracotta-solid">
                    {criticalWeeks.length} Pekan Kritis
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {criticalWeeks.map((pt) => (
                    <div
                      key={pt.weekLabel}
                      className="bg-surface-kraft rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-ink-primary">
                            Minggu {pt.weekIndex + 1}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-terracotta-container text-on-terracotta text-[11px] font-extrabold tabular-nums">
                            {(pt.ratioPct / 100).toFixed(1)}x KAPASITAS
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted">{pt.dateRange}</p>
                        <p className="text-xs text-ink-primary tabular-nums">
                          Panen Anda: <strong>{formatNumberID(pt.farmerOwnTons, 1)} Ton</strong>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('gudang')}
                        className="min-h-[44px] px-4 rounded-full bg-slate-container text-on-slate text-xs font-bold flex items-center gap-1.5 hover:bg-slate-base/30 transition-colors whitespace-nowrap shrink-0"
                      >
                        <WarehouseIcon className="w-4 h-4" />
                        <span>Booking Gudang</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: CATAT TANAM 3 LANGKAH */}
        {activeTab === 'tanam' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold text-ink-primary">Catat Tanam Baru</h1>
              <p className="text-xs text-ink-muted mt-0.5">
                Isi 3 langkah mudah untuk melihat perkiraan panen dan langsung memperbarui neraca wilayah.
              </p>
            </div>

            <form onSubmit={handleSavePlantingPlan} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                {/* Step 1: Choose Commodity */}
                <div className="bg-surface-kraft rounded-2xl p-4 space-y-3">
                  <label className="text-sm font-bold text-ink-primary block">
                    1. Pilih Tanaman
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {commodities.map((c) => {
                      const selected = plantCommodityId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setPlantCommodityId(c.id);
                            setPlantVariety(
                              c.id === 'bawang-merah'
                                ? 'Tajuk Brebes'
                                : c.id === 'cabai-rawit'
                                ? 'Rawit Merah'
                                : 'Granola Kembang'
                            );
                          }}
                          className={`min-h-[88px] rounded-2xl p-3 flex flex-col items-center justify-center gap-2 text-center transition-all ${
                            selected
                              ? 'bg-sage-container text-on-sage ring-2 ring-sage-solid'
                              : 'bg-surface-canvas text-ink-primary hover:bg-surface-kraft-high'
                          }`}
                        >
                          <CommodityIcon iconKey={c.iconKey} className="w-6 h-6" />
                          <span className="text-xs font-bold leading-tight">{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Land Area */}
                <div className="bg-surface-kraft rounded-2xl p-4 space-y-3">
                  <label className="text-sm font-bold text-ink-primary block">
                    2. Berapa Luas Lahan?
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {['0.25', '0.5', '1', '2'].map((preset) => {
                      const active = plantAreaHa === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPlantAreaHa(preset)}
                          className={`min-h-[44px] rounded-full text-xs font-bold transition-colors ${
                            active
                              ? 'bg-sage-container text-on-sage ring-2 ring-sage-solid'
                              : 'bg-surface-canvas text-ink-primary hover:bg-surface-kraft-high'
                          }`}
                        >
                          {preset.replace('.', ',')} Ha
                        </button>
                      );
                    })}
                  </div>

                  <div className="bg-pure-white rounded-xl px-4 py-2.5 flex items-center justify-between border border-outline-hairline focus-within:ring-2 focus-within:ring-sage-solid">
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      max="100"
                      value={plantAreaHa}
                      onChange={(e) => setPlantAreaHa(e.target.value)}
                      aria-label="Luas lahan dalam hektare"
                      className="w-full text-2xl font-extrabold text-ink-primary bg-transparent focus:outline-none tabular-nums"
                    />
                    <span className="text-sm font-semibold text-ink-muted whitespace-nowrap">
                      Hektare (Ha)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <span className="text-[11px] font-semibold text-ink-muted block mb-1">
                        Lokasi Kecamatan
                      </span>
                      <select
                        value={plantKecamatan}
                        onChange={(e) => setPlantKecamatan(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-surface-canvas text-xs font-bold text-ink-primary focus:outline-none focus:ring-2 focus:ring-sage-solid"
                      >
                        {BREBES_KECAMATANS.filter((k) => k !== 'Semua Kecamatan').map((kec) => (
                          <option key={kec} value={kec}>
                            Kec. {kec}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold text-ink-muted block mb-1">
                        Varietas Bibit
                      </span>
                      <input
                        type="text"
                        value={plantVariety}
                        onChange={(e) => setPlantVariety(e.target.value)}
                        placeholder="Contoh: Tajuk Brebes"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-surface-canvas text-xs font-bold text-ink-primary focus:outline-none focus:ring-2 focus:ring-sage-solid"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 3: Start Planting Date */}
                <div className="bg-surface-kraft rounded-2xl p-4 space-y-3">
                  <label className="text-sm font-bold text-ink-primary block">
                    3. Kapan Mulai Tanam?
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'today', label: 'Hari Ini' },
                        { id: 'next_week', label: 'Minggu Depan' },
                        { id: 'custom', label: 'Pilih Tanggal' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPlantDateMode(opt.id)}
                        className={`min-h-[44px] rounded-full text-xs font-bold transition-colors ${
                          plantDateMode === opt.id
                            ? 'bg-sage-container text-on-sage ring-2 ring-sage-solid'
                            : 'bg-surface-canvas text-ink-primary hover:bg-surface-kraft-high'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {plantDateMode === 'custom' && (
                    <input
                      type="date"
                      value={customPlantDate}
                      onChange={(e) => setCustomPlantDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-pure-white border border-outline-hairline text-sm font-semibold text-ink-primary"
                    />
                  )}
                </div>
              </div>

              {/* Live Harvest Preview + Submit */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-pure-white rounded-2xl p-5 border border-outline-hairline space-y-3.5">
                  <span className="text-xs font-semibold text-ink-muted">Perkiraan Panen Otomatis</span>
                  <h2 className="text-xl font-extrabold text-ink-primary leading-snug tabular-nums">
                    Panen: {formatDateID(plantingPreview.harvestDate)} (±
                    {formatNumberID(plantingPreview.estimatedTons, 1)} Ton)
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Masuk ke jadwal panen <strong>Minggu {plantingPreview.harvestWeekIndex + 1}</strong> ({plantingPreview.weekLabel}) dengan perkiraan okupansi gudang wilayah{' '}
                    <strong className="tabular-nums">{plantingPreview.nextRatio}%</strong>.
                  </p>

                  <div
                    className={`rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold ${
                      plantingPreview.status === 'aman'
                        ? 'bg-sage-container text-on-sage'
                        : plantingPreview.status === 'waspada'
                        ? 'bg-ochre-container text-on-ochre'
                        : 'bg-terracotta-container text-on-terracotta'
                    }`}
                  >
                    {plantingPreview.status === 'aman' ? (
                      <CheckCircle2 className="w-4 h-4 text-sage-solid shrink-0" />
                    ) : plantingPreview.status === 'waspada' ? (
                      <AlertTriangle className="w-4 h-4 text-ochre-solid shrink-0" />
                    ) : (
                      <AlertOctagon className="w-4 h-4 text-terracotta-solid shrink-0" />
                    )}
                    <span>
                      {plantingPreview.status === 'aman'
                        ? 'Aman — Gudang Masih Cukup'
                        : plantingPreview.status === 'waspada'
                        ? 'Waspada — Sebaiknya Pesan Gudang Lebih Awal'
                        : 'Surplus — Segera Pesan Slot Gudang Pendingin'}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingPlan}
                  className="w-full min-h-[52px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingPlan ? 'Menyimpan...' : 'Simpan Catatan Tanam'}</span>
                </button>
              </div>
            </form>

            {/* Farmer Active Plots List */}
            <section className="space-y-3 pt-2">
              <h2 className="text-base font-bold text-ink-primary">
                Daftar Catatan Tanam Anda ({myPlans.length})
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {myPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="bg-surface-kraft rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-sage-solid">
                          {plan.commodityName} · {plan.variety}
                        </span>
                        <h3 className="text-sm font-extrabold text-ink-primary mt-0.5">
                          {plan.plotLabel}
                        </h3>
                        <p className="text-xs text-ink-muted">
                          Kec. {plan.kecamatan} · {formatNumberID(plan.areaHa, 2)} Ha
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          plan.status === 'selesai'
                            ? 'bg-surface-kraft-high text-ink-muted'
                            : 'bg-sage-container text-on-sage'
                        }`}
                      >
                        {plan.status === 'aktif'
                          ? 'Sedang Tumbuh'
                          : plan.status === 'panen'
                          ? 'Masa Panen'
                          : 'Selesai'}
                      </span>
                    </div>

                    <div className="bg-surface-canvas rounded-xl p-3 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-ink-muted block">Perkiraan Panen</span>
                        <strong className="text-ink-primary">{formatDateID(plan.harvestDate)}</strong>
                      </div>
                      <div className="text-right">
                        <span className="text-ink-muted block">Estimasi Hasil</span>
                        <strong className="text-sage-solid tabular-nums">
                          ± {formatNumberID(plan.estimatedTons, 1)} Ton
                        </strong>
                      </div>
                    </div>

                    {plan.status !== 'selesai' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const bestWh =
                              warehouses.find(
                                (w) => w.verificationStatus === 'verified' && getWarehouseFreeTons(w) > 0
                              ) ?? warehouses[0];
                            setActiveTab('gudang');
                            if (bestWh) openBookingSheet(bestWh, plan);
                          }}
                          className="min-h-[42px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <WarehouseIcon className="w-3.5 h-3.5" />
                          <span>Pesan Gudang</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void updatePlantingPlanStatus(plan.id, 'selesai')}
                          className="min-h-[42px] rounded-full bg-surface-kraft-high text-ink-primary text-xs font-bold"
                        >
                          Tandai Selesai
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: CARI & PESAN GUDANG */}
        {activeTab === 'gudang' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={whSearch}
                onChange={(e) => setWhSearch(e.target.value)}
                placeholder="Cari nama gudang atau desa..."
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-surface-kraft text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-sage-solid"
              />
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: 'all', label: 'Semua', icon: WarehouseIcon },
                  { id: 'cold', label: 'Pendingin', icon: Snowflake },
                  { id: 'dryer', label: 'Pengering', icon: Wind },
                  { id: 'verified', label: 'Resmi Dinas', icon: ShieldCheck },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = whFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setWhFilter(item.id)}
                    className={`min-h-[42px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-slate-container text-on-slate ring-2 ring-slate-solid/40'
                        : 'bg-surface-kraft text-ink-primary hover:bg-surface-kraft-high'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Summary Strip */}
            <div className="bg-surface-kraft rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-container text-slate-solid flex items-center justify-center shrink-0">
                  <WarehouseIcon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-ink-primary">
                    {filteredWarehouses.length} Fasilitas Tersedia
                  </p>
                  <p className="text-xs text-ink-muted">Kec. Brebes &amp; sekitarnya</p>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-sage-container text-right">
                <span className="text-sm font-extrabold text-on-sage tabular-nums block">
                  {formatNumberID(totalFreeFilteredTons)} Ton
                </span>
                <span className="text-[10px] font-semibold text-on-sage/80">Sisa Aktif</span>
              </div>
            </div>

            {/* Warehouse Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredWarehouses.map((wh) => {
                const freeTons = getWarehouseFreeTons(wh);
                const usedPct = getWarehouseUsedPct(wh);
                const isVerified = wh.verificationStatus === 'verified';

                return (
                  <article
                    key={wh.id}
                    className="bg-surface-kraft rounded-2xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            isVerified
                              ? 'bg-slate-container text-on-slate'
                              : 'bg-ochre-container text-on-ochre'
                          }`}
                        >
                          {isVerified ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-slate-solid" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-ochre-solid" />
                          )}
                          <span>{isVerified ? 'Resmi Dinas' : 'Menunggu Verifikasi Dinas'}</span>
                        </span>
                        <span className="text-xs font-bold text-sage-solid tabular-nums">
                          {wh.distanceKm} km
                        </span>
                      </div>

                      <div>
                        <h2 className="text-base font-extrabold text-ink-primary">{wh.name}</h2>
                        <p className="text-xs text-ink-muted mt-1 flex items-center gap-1.5">
                          {wh.facilityType === 'Blower' ? (
                            <Wind className="w-3.5 h-3.5 text-ochre-solid" />
                          ) : (
                            <Snowflake className="w-3.5 h-3.5 text-slate-solid" />
                          )}
                          <span>
                            {wh.facilityTypeLabel} · Kec. {wh.kecamatan}
                          </span>
                        </p>
                      </div>

                      {/* Capacity Box */}
                      <div className="bg-surface-canvas rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-ink-muted font-medium">Ruang Kosong</span>
                          <span className="font-extrabold text-ink-primary tabular-nums">
                            {formatNumberID(freeTons)} / {formatNumberID(wh.totalCapacityTons)} Ton
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-surface-kraft-high overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              usedPct >= 85 ? 'bg-terracotta-solid' : usedPct >= 65 ? 'bg-ochre-solid' : 'bg-slate-solid'
                            }`}
                            style={{ width: `${usedPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-ink-muted">
                          <span className="flex items-center gap-1">
                            <Thermometer className="w-3 h-3" />
                            {wh.facilityType === 'Blower'
                              ? 'Pengeringan sebelum simpan'
                              : `Kondisi Suhu: ${wh.telemetryTempC}°C · RH ${wh.telemetryRhPercent}%`}
                          </span>
                          <span className="font-bold text-sage-solid">Tersedia {freeTons} Ton</span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] text-ink-muted block">Biaya Simpan</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-lg font-extrabold text-ink-primary tabular-nums">
                            {formatRupiah(wh.tariffPerTon)}
                          </span>
                          <span className="text-xs text-ink-muted">/ton/bulan</span>
                        </div>
                        {wh.subsidyPercent > 0 && (
                          <p className="text-xs font-semibold text-sage-solid flex items-center gap-1 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Subsidi APBD/Poktan {wh.subsidyPercent}% aktif</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={freeTons <= 0}
                      onClick={() => openBookingSheet(wh)}
                      className="w-full min-h-[48px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors disabled:opacity-50"
                    >
                      <CalendarCheck2 className="w-4 h-4" />
                      <span>{freeTons > 0 ? 'Pesan Gudang Ini' : 'Kuota Penuh'}</span>
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Quality Guarantee Note */}
            <div className="bg-sage-container rounded-2xl p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-sage-solid shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-ink-primary">Jaminan Mutu Panen Petani</h3>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                  Gudang berstatus Resmi Dinas sudah memenuhi standar suhu, kelembaban, dan genset cadangan agar bobot panen Anda tetap terjaga selama masa simpan.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PESANAN / BOOKING PETANI */}
        {activeTab === 'pesanan' && (
          <div className="space-y-5">
            {/* Summary Banner */}
            <div className="bg-ochre-container rounded-2xl p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 text-ochre-solid shrink-0 mt-0.5" />
              <div>
                <h1 className="text-base font-extrabold text-ink-primary">
                  {pendingBookings.length > 0
                    ? `${pendingBookings.length} Pengajuan Sedang Diproses`
                    : `${approvedBookings.length} Slot Gudang Sudah Diamankan`}
                </h1>
                <p className="text-xs text-ink-muted mt-0.5">
                  Pantau status alokasi gudang dan tunjukkan kode QR saat truk panen tiba di gerbang gudang.
                </p>
              </div>
            </div>

            {/* Segmented Status Tabs */}
            <div className="bg-surface-kraft-high p-1 rounded-2xl grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'pending', label: `Menunggu (${pendingBookings.length})` },
                  { id: 'approved', label: `Disetujui (${approvedBookings.length})` },
                  { id: 'done', label: `Selesai (${doneBookings.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBookingTab(t.id)}
                  className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors ${
                    bookingTab === t.id
                      ? 'bg-pure-white text-ink-primary shadow-xs'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Pending Bookings */}
            {bookingTab === 'pending' && (
              <div className="space-y-4">
                {pendingBookings.length === 0 ? (
                  <div className="bg-surface-kraft rounded-2xl p-8 text-center space-y-3">
                    <CalendarCheck2 className="w-8 h-8 text-ink-muted mx-auto" />
                    <p className="text-sm font-bold text-ink-primary">
                      Tidak ada pengajuan yang sedang menunggu
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('gudang')}
                      className="min-h-[44px] px-5 rounded-full bg-sage-solid text-pure-white text-xs font-bold"
                    >
                      Cari Gudang Sekarang
                    </button>
                  </div>
                ) : (
                  pendingBookings.map((b) => {
                    const wh = warehouses.find((w) => w.id === b.warehouseId);
                    return (
                      <article
                        key={b.id}
                        className="bg-ochre-container/60 rounded-2xl p-4 space-y-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-pure-white text-on-ochre text-xs font-bold">
                            <Clock className="w-3.5 h-3.5 text-ochre-solid" />
                            <span>Menunggu Verifikasi</span>
                          </span>
                          <span className="font-mono text-xs font-bold text-ink-muted">
                            {b.bookingCode}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={APP_IMAGES.coldStorage}
                            alt={b.warehouseName}
                            className="w-14 h-14 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-on-ochre">
                              Fasilitas Tujuan
                            </span>
                            <h2 className="text-base font-extrabold text-ink-primary truncate">
                              {b.warehouseName}
                            </h2>
                            <p className="text-xs text-ink-muted flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span>Kec. {wh?.kecamatan || b.kecamatan}, Brebes</span>
                            </p>
                          </div>
                        </div>

                        <div className="bg-pure-white rounded-xl p-3.5 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[11px] text-ink-muted block">Komoditas Panen</span>
                              <strong className="text-sm font-extrabold text-ink-primary">
                                {b.commodityName}
                              </strong>
                              <span className="text-xs text-ink-muted block">{b.variety}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[11px] text-ink-muted block">Jumlah Panen</span>
                              <strong className="text-2xl font-extrabold text-sage-solid tabular-nums">
                                {b.tons} <span className="text-sm">Ton</span>
                              </strong>
                              <span className="text-[11px] text-sage-solid block tabular-nums">
                                ± {formatNumberID(b.sacks)} Karung Jaring
                              </span>
                            </div>
                          </div>

                          <div className="border-t border-outline-hairline pt-2.5 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-ink-muted">Jadwal Simpan</span>
                              <strong className="text-ink-primary">
                                {formatDateID(b.startDate)} – {formatDateID(b.endDate)}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-ink-muted">Lama Simpan</span>
                              <strong className="text-ink-primary">
                                {b.durationMonths} Bulan Kalender
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-ink-muted">Perkiraan Biaya</span>
                              <div className="text-right">
                                <strong className="text-ink-primary tabular-nums">
                                  {formatRupiah(b.estimatedCost)}
                                </strong>
                                {b.subsidyApplied && (
                                  <span className="block text-[11px] font-semibold text-sage-solid">
                                    Subsidi Poktan 20% aktif
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="bg-ochre-container rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-on-ochre">
                          <Info className="w-4 h-4 shrink-0" />
                          <span>BUMDes memverifikasi slot Anda dalam kurang dari 24 jam kerja.</span>
                        </div>

                        {confirmCancelId === b.id ? (
                          <div className="bg-terracotta-container rounded-xl p-3 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-on-terracotta">
                              Yakin batalkan booking ini?
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="px-3 py-1.5 rounded-full bg-surface-canvas text-xs font-bold"
                              >
                                Tidak
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void cancelBooking(b.id);
                                  setConfirmCancelId(null);
                                }}
                                className="px-3 py-1.5 rounded-full bg-terracotta-solid text-pure-white text-xs font-bold"
                              >
                                Ya, Batalkan
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(b.id)}
                              className="min-h-[44px] rounded-full bg-surface-kraft-high text-ink-primary text-xs font-bold flex items-center justify-center gap-1.5"
                            >
                              <X className="w-4 h-4" />
                              <span>Batalkan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setHelpContactModal({
                                  name: wh?.picName || 'Pengelola Gudang',
                                  role: b.warehouseName,
                                  phone: wh?.picPhone || '0812-2600-1122',
                                  note: `Hubungi PIC gudang untuk konfirmasi antrean bongkar kode ${b.bookingCode}.`,
                                })
                              }
                              className="min-h-[44px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-1.5"
                            >
                              <Phone className="w-4 h-4" />
                              <span>Hubungi PIC</span>
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* Approved Bookings */}
            {bookingTab === 'approved' && (
              <div className="space-y-4">
                {approvedBookings.length === 0 ? (
                  <div className="bg-surface-kraft rounded-2xl p-8 text-center text-sm text-ink-muted">
                    Belum ada booking yang disetujui.
                  </div>
                ) : (
                  approvedBookings.map((b) => (
                    <article
                      key={b.id}
                      className="bg-sage-container rounded-2xl p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sage-solid text-pure-white text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Disetujui — Slot Diamankan</span>
                        </span>
                        <span className="font-mono text-xs font-bold text-on-sage">
                          {b.bookingCode}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-sage-solid/20 text-sage-solid flex items-center justify-center shrink-0">
                          <Snowflake className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-base font-extrabold text-ink-primary truncate">
                            {b.warehouseName}
                          </h2>
                          <p className="text-xs text-on-sage font-semibold mt-0.5">
                            Kamar Dingin <strong>{b.roomCode || 'A-04'}</strong> · Suhu 2°C – 5°C
                          </p>
                        </div>
                      </div>

                      <div className="bg-pure-white/90 rounded-xl p-3.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="text-ink-muted block">Komoditas &amp; Muatan</span>
                          <strong className="text-sm font-extrabold text-ink-primary">
                            {b.commodityName} · {b.tons} Ton
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-ink-muted block">Tanggal Masuk</span>
                          <strong className="text-sm font-extrabold text-sage-solid">
                            {formatDateID(b.startDate)}
                          </strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setQrBooking(b)}
                        className="w-full min-h-[48px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>Tunjukkan Bukti Pesanan (QR)</span>
                      </button>
                    </article>
                  ))
                )}
              </div>
            )}

            {/* Done / Rejected / Cancelled Bookings */}
            {bookingTab === 'done' && (
              <div className="space-y-3">
                {doneBookings.length === 0 ? (
                  <div className="bg-surface-kraft rounded-2xl p-8 text-center text-sm text-ink-muted">
                    Belum ada riwayat pesanan selesai atau dibatalkan.
                  </div>
                ) : (
                  doneBookings.map((b) => (
                    <article key={b.id} className="bg-surface-kraft rounded-2xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                            b.status === 'completed'
                              ? 'bg-sage-container text-on-sage'
                              : b.status === 'rejected'
                              ? 'bg-terracotta-container text-on-terracotta'
                              : 'bg-surface-kraft-high text-ink-muted'
                          }`}
                        >
                          {b.status === 'completed'
                            ? 'Selesai Disimpan'
                            : b.status === 'rejected'
                            ? 'Ditolak Pengelola'
                            : 'Dibatalkan'}
                        </span>
                        <span className="font-mono text-xs text-ink-muted">{b.bookingCode}</span>
                      </div>
                      <h3 className="text-sm font-extrabold text-ink-primary">{b.warehouseName}</h3>
                      <p className="text-xs text-ink-muted">
                        {b.commodityName} · {b.tons} Ton · {formatDateID(b.startDate)}
                      </p>
                      {b.rejectionReason && (
                        <div className="bg-terracotta-container/70 rounded-xl p-2.5 text-xs text-on-terracotta">
                          <strong>Alasan: </strong>
                          {b.rejectionReason}
                          {b.rejectionNotes ? ` — ${b.rejectionNotes}` : ''}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}

            {/* Field Notes & SOP */}
            <div className="bg-slate-container rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                <BookOpen className="w-4 h-4 text-slate-solid" />
                <span>Catatan Lapangan &amp; Prosedur Masuk</span>
              </div>
              <ul className="space-y-1.5 text-xs text-ink-primary/90 list-disc pl-5">
                <li>
                  Angin-anginkan bawang merah <strong>3 hari</strong> sebelum masuk ruang pendingin.
                </li>
                <li>
                  Pastikan kulit luar kering dan kadar air aman agar tahan hingga <strong>4 bulan</strong>.
                </li>
              </ul>
              <button
                type="button"
                onClick={() => setSopModalOpen(true)}
                className="text-xs font-bold text-slate-solid flex items-center gap-1.5 hover:underline pt-1"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Baca Standar Operasional Gudang</span>
              </button>
            </div>

            {/* Mantri Gudang Help Card (Matches Generated Avatar: Ibu Sri Handayani) */}
            <div className="bg-surface-kraft rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <SafeImage
                  src={APP_IMAGES.officerAvatar}
                  alt="Ibu Sri Handayani"
                  className="w-12 h-12 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
                    Butuh Bantuan Alokasi?
                  </span>
                  <p className="text-sm font-extrabold text-ink-primary truncate">
                    Ibu Sri Handayani
                  </p>
                  <p className="text-xs text-ink-muted truncate">
                    Penyuluh &amp; Mantri Gudang Brebes
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setHelpContactModal({
                    name: 'Ibu Sri Handayani',
                    role: 'Penyuluh Pertanian Lapangan & Mantri Gudang Brebes',
                    phone: '0812-2600-1122',
                    note: 'Siap membantu koordinasi subsidi APBD 20% dan alokasi darurat saat panen raya.',
                  })
                }
                aria-label="Hubungi Mantri Gudang"
                className="min-w-[44px] min-h-[44px] rounded-full bg-sage-container text-sage-solid flex items-center justify-center hover:bg-sage-base/30 transition-colors shrink-0"
              >
                <Phone className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
        </TabContentTransition>
      </main>

      {/* Floating Quick-Add Planting CTA (Visible on non-Tanam tabs) */}
      {activeTab !== 'tanam' && (
        <button
          type="button"
          onClick={() => setActiveTab('tanam')}
          aria-label="Catat Tanam Baru"
          className="fixed bottom-20 right-4 z-30 w-13 h-13 rounded-2xl bg-sage-solid text-pure-white shadow-lg flex items-center justify-center hover:bg-primary transition-colors"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Booking Bottom Sheet Modal */}
      {bookingWarehouse && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setBookingWarehouse(null)}
        >
          <form
            onSubmit={handleConfirmBooking}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="w-10 h-1.5 rounded-full bg-outline-hairline mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sage-solid">
                  Ajukan Booking Ruang Simpan
                </span>
                <h3 className="text-base font-extrabold text-ink-primary mt-0.5">
                  {bookingWarehouse.name}
                </h3>
                <p className="text-xs text-ink-muted">
                  Sisa ruang tersedia:{' '}
                  <strong className="text-sage-solid tabular-nums">
                    {formatNumberID(getWarehouseFreeTons(bookingWarehouse))} Ton
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingWarehouse(null)}
                aria-label="Tutup form booking"
                className="min-w-[44px] min-h-[44px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Komoditas</label>
                <select
                  value={bookingCommodityId}
                  onChange={(e) => setBookingCommodityId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-kraft text-xs font-bold text-ink-primary"
                >
                  {commodities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Varietas</label>
                <input
                  type="text"
                  value={bookingVariety}
                  onChange={(e) => setBookingVariety(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-kraft text-xs font-bold text-ink-primary"
                />
              </div>
            </div>

            {/* Tonnage Stepper */}
            <div className="bg-surface-kraft rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-ink-primary">Jumlah Muatan (Ton)</label>
                <span className="text-xs text-ink-muted tabular-nums">
                  ± {formatNumberID(bookingTons * 20)} Karung Jaring
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setBookingTons((t) => Math.max(1, t - 1))}
                  className="w-11 h-11 rounded-full bg-surface-canvas flex items-center justify-center text-ink-primary"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, getWarehouseFreeTons(bookingWarehouse))}
                  value={bookingTons}
                  onChange={(e) => {
                    const max = Math.max(1, getWarehouseFreeTons(bookingWarehouse));
                    const v = Math.max(1, Math.min(max, Number(e.target.value) || 1));
                    setBookingTons(v);
                  }}
                  className="w-24 text-center text-2xl font-extrabold text-ink-primary bg-pure-white rounded-xl py-1.5 border border-outline-hairline tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    setBookingTons((t) =>
                      Math.min(Math.max(1, getWarehouseFreeTons(bookingWarehouse)), t + 1)
                    )
                  }
                  className="w-11 h-11 rounded-full bg-surface-canvas flex items-center justify-center text-ink-primary"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Date & Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Tanggal Masuk</label>
                <input
                  type="date"
                  value={bookingStartDate}
                  onChange={(e) => setBookingStartDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-kraft text-xs font-bold text-ink-primary"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Nomor HP Aktif</label>
                <input
                  type="tel"
                  value={bookingPhone}
                  onChange={(e) => setBookingPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-kraft text-xs font-bold text-ink-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-ink-primary block mb-1.5">Lama Simpan</label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 6].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBookingDuration(m)}
                    className={`min-h-[42px] rounded-full text-xs font-bold ${
                      bookingDuration === m
                        ? 'bg-sage-container text-on-sage ring-2 ring-sage-solid'
                        : 'bg-surface-kraft text-ink-primary'
                    }`}
                  >
                    {m} Bln
                  </button>
                ))}
              </div>
            </div>

            {/* Cost Summary */}
            {(() => {
              const rate = bookingWarehouse.tariffPerTon;
              const disc = bookingWarehouse.subsidyPercent;
              const effectiveRate = Math.round(rate * (1 - disc / 100));
              const total = effectiveRate * bookingTons * bookingDuration;
              return (
                <div className="bg-sage-container/70 rounded-xl p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">Tarif Dasar</span>
                    <span className="tabular-nums font-semibold">
                      {formatRupiah(rate)}/ton/bln
                    </span>
                  </div>
                  {disc > 0 && (
                    <div className="flex items-center justify-between text-sage-solid font-semibold">
                      <span>Potongan Subsidi Poktan ({disc}%)</span>
                      <span className="tabular-nums">
                        {formatRupiah(effectiveRate)}/ton/bln
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1.5 border-t border-sage-base/30 text-sm font-extrabold text-ink-primary">
                    <span>Perkiraan Total</span>
                    <span className="tabular-nums">{formatRupiah(total)}</span>
                  </div>
                </div>
              );
            })()}

            <button
              type="submit"
              disabled={submittingBooking}
              className="w-full min-h-[50px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors disabled:opacity-60"
            >
              <CalendarCheck2 className="w-4 h-4" />
              <span>{submittingBooking ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Booking'}</span>
            </button>
          </form>
        </div>
      )}

      {/* QR Gate Entry Pass Modal */}
      {qrBooking && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQrBooking(null)}
        >
          <div
            className="w-full max-w-sm bg-surface-canvas rounded-3xl p-5 space-y-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sage-container text-on-sage text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-sage-solid" />
                <span>Tiket Masuk Gerbang</span>
              </span>
              <button
                type="button"
                onClick={() => setQrBooking(null)}
                aria-label="Tutup QR"
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-ink-primary">{qrBooking.warehouseName}</h3>
              <p className="font-mono text-sm font-bold text-sage-solid">{qrBooking.bookingCode}</p>
            </div>

            <GatePassQrSvg code={`${qrBooking.bookingCode}-${qrBooking.roomCode || 'A04'}`} />

            <div className="bg-surface-kraft rounded-xl p-3.5 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-ink-muted">Kamar Dingin</span>
                <strong className="text-ink-primary">{qrBooking.roomCode || 'A-04'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Petani / Poktan</span>
                <strong className="text-ink-primary">{qrBooking.farmerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Muatan</span>
                <strong className="text-ink-primary tabular-nums">
                  {qrBooking.commodityName} · {qrBooking.tons} Ton
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Jadwal Masuk</span>
                <strong className="text-ink-primary">{formatDateID(qrBooking.startDate)}</strong>
              </div>
            </div>

            <p className="text-[11px] text-ink-muted">
              Tunjukkan layar ini kepada petugas timbangan saat bongkar muat di lokasi gudang.
            </p>
          </div>
        </div>
      )}

      {/* SOP Modal */}
      {sopModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSopModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-ink-primary">
                Standar Operasional Masuk Gudang
              </h3>
              <button
                type="button"
                onClick={() => setSopModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-ink-primary list-decimal pl-5 leading-relaxed">
              <li>
                <strong>Pengeringan Awal:</strong> Bawang merah diangin-anginkan minimal 3 hari hingga daun leher mengering dan kadar air sekitar 80–85%.
              </li>
              <li>
                <strong>Sortasi Mutu:</strong> Pisahkan umbi memar atau busuk agar tidak menular di ruang pendingin CAS.
              </li>
              <li>
                <strong>Kemasan Waring:</strong> Gunakan karung jaring (waring) kapasitas 50 kg agar sirkulasi udara dingin merata.
              </li>
              <li>
                <strong>Verifikasi Gerbang:</strong> Tunjukkan kode QR Pesanan untuk penimbangan masuk dan pencatatan nomor kamar.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setSopModalOpen(false)}
              className="w-full min-h-[44px] rounded-full bg-sage-solid text-pure-white text-xs font-bold"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {/* Contact PIC / Officer Modal */}
      {helpContactModal && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setHelpContactModal(null)}
        >
          <div
            className="w-full sm:max-w-sm bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-ink-primary">{helpContactModal.name}</h3>
                <p className="text-xs text-ink-muted">{helpContactModal.role}</p>
              </div>
              <button
                type="button"
                onClick={() => setHelpContactModal(null)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-ink-primary leading-relaxed">{helpContactModal.note}</p>
            <div className="bg-surface-kraft rounded-xl p-3 flex items-center justify-between">
              <span className="text-xs text-ink-muted">Telepon / WhatsApp</span>
              <span className="font-mono text-sm font-bold text-ink-primary">
                {helpContactModal.phone}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                handleCopyPhone(helpContactModal.phone, helpContactModal.name);
                setHelpContactModal(null);
              }}
              className="w-full min-h-[46px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Phone className="w-4 h-4" />
              <span>Salin Nomor Kontak</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile-First 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Petani"
        className="fixed bottom-0 inset-x-0 z-30 bg-surface-canvas/95 backdrop-blur-md border-t border-outline-hairline"
      >
        <div className="max-w-lg mx-auto px-2 h-16 grid grid-cols-4 gap-1 items-center">
          {(
            [
              { id: 'beranda', label: 'Beranda', icon: Home },
              { id: 'tanam', label: 'Tanam', icon: Sprout },
              { id: 'gudang', label: 'Gudang', icon: WarehouseIcon },
              { id: 'pesanan', label: 'Pesanan', icon: CalendarCheck2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'bg-sage-container text-sage-solid' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.id === 'pesanan' && pendingBookings.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-terracotta-solid text-pure-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                      {pendingBookings.length}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
