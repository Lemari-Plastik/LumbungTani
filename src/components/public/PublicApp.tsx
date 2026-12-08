import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  Filter,
  FlaskConical,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Snowflake,
  Sprout,
  Store,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Truck,
  UserCircle2,
  Warehouse as WarehouseIcon,
  Wind,
  X,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLumbungTani } from '../../context/LumbungTaniContext';
import { APP_IMAGES, BREBES_KECAMATANS } from '../../data/seedData';
import {
  computeKecamatanMatrix,
  computeWeeklyForecast,
  formatNumberID,
  formatRupiah,
  getWarehouseFreeTons,
  getWarehouseUsedPct,
} from '../../lib/forecastEngine';
import type { Commodity, Warehouse } from '../../types/lumbungtani';
import {
  BrandMark,
  CommodityIcon,
  SafeImage,
  StatusBadge,
  SupplyBarChart,
} from '../common/AppPrimitives';
import { TabContentTransition } from '../common/MotionPrimitives';

type PublicTab = 'prakiraan' | 'komoditas' | 'gudang';
type WarehouseFilter = 'all' | 'cold' | 'dryer';

export const PublicApp: React.FC = () => {
  const {
    user,
    userProfile,
    commodities,
    warehouses,
    plantingPlans,
    systemConfig,
    selectedCommodityId,
    setSelectedCommodityId,
    setActiveRole,
    openAuthModal,
    showToast,
  } = useLumbungTani();

  const [activeTab, setActiveTab] = useState<PublicTab>('prakiraan');
  const [selectedKecamatan, setSelectedKecamatan] = useState<string>('Semua Kecamatan');
  const [horizonWeeks, setHorizonWeeks] = useState<4 | 12>(12);
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(4);
  const [detailCommodity, setDetailCommodity] = useState<Commodity | null>(null);

  // Warehouse directory filters
  const [warehouseSearch, setWarehouseSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState<WarehouseFilter>('all');
  const [contactWarehouse, setContactWarehouse] = useState<Warehouse | null>(null);

  const kecamatanSectionRef = useRef<HTMLDivElement | null>(null);

  const activeCommodity = useMemo(
    () => commodities.find((c) => c.id === selectedCommodityId) ?? commodities[0],
    [commodities, selectedCommodityId]
  );

  const forecast = useMemo(
    () =>
      computeWeeklyForecast({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
        kecamatanFilter: selectedKecamatan,
      }),
    [activeCommodity, plantingPlans, selectedKecamatan, systemConfig, warehouses]
  );

  const displayedPoints = useMemo(
    () => (horizonWeeks === 4 ? forecast.points.slice(0, 4) : forecast.points),
    [forecast.points, horizonWeeks]
  );

  const activePoint =
    displayedPoints.find((p) => p.weekIndex === selectedWeekIndex) ??
    displayedPoints[Math.min(displayedPoints.length - 1, 0)] ??
    forecast.peakWeek;

  const kecamatanRows = useMemo(
    () =>
      computeKecamatanMatrix({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
      }),
    [activeCommodity, plantingPlans, systemConfig, warehouses]
  );

  const verifiedWarehouses = useMemo(() => {
    const q = warehouseSearch.trim().toLowerCase();
    return warehouses
      .filter((w) => w.verificationStatus === 'verified')
      .filter((w) => {
        if (warehouseFilter === 'cold') return w.facilityType === 'CAS' || w.facilityType === 'Chiller';
        if (warehouseFilter === 'dryer') return w.facilityType === 'Blower';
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
  }, [warehouseFilter, warehouseSearch, warehouses]);

  const totalPublicFreeTons = useMemo(
    () => verifiedWarehouses.reduce((sum, w) => sum + getWarehouseFreeTons(w), 0),
    [verifiedWarehouses]
  );

  const commodityTrendData = useMemo(() => {
    const target = detailCommodity ?? activeCommodity;
    const basePrice =
      target.id === 'bawang-merah' ? 28000 : target.id === 'cabai-rawit' ? 38000 : 15500;
    return target.weeklyBaseTons.map((tons, idx) => {
      const ratio = tons / target.weeklyCapacityTons;
      const estimatedPrice = Math.round(
        Math.max(basePrice * 0.55, basePrice * (1.28 - ratio * 0.42))
      );
      return {
        week: `M${idx + 1}`,
        pasokanTon: tons,
        hargaKg: estimatedPrice,
      };
    });
  }, [activeCommodity, detailCommodity]);

  const handleCopyPhone = (phone: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(phone);
    }
    showToast(`Nomor kontak ${label} (${phone}) disalin.`, 'success');
  };

  return (
    <div className="min-h-screen bg-surface-canvas text-ink-primary pb-24">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 bg-surface-canvas/95 backdrop-blur-sm border-b border-outline-hairline">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <span className="text-base font-extrabold tracking-tight text-ink-primary block truncate leading-tight">
                LumbungTani
              </span>
              <p className="text-xs text-ink-muted flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-sage-solid shrink-0" />
                <span>Kab. Brebes, Jawa Tengah</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal('farmer_signin')}
              className={`min-h-[42px] px-4 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                user
                  ? 'bg-sage-container text-on-sage hover:bg-sage-base/30'
                  : 'bg-sage-solid text-pure-white hover:bg-primary'
              }`}
            >
              <UserCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {user
                  ? (userProfile?.displayName || user.displayName).split(' ').slice(0, 2).join(' ')
                  : 'Masuk Petani'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        <TabContentTransition tabKey={`${activeTab}-${detailCommodity?.id ?? 'list'}`}>
        {/* TAB 1: PRAKIRAAN */}
        {activeTab === 'prakiraan' && (
          <div className="space-y-5">
            {/* Location Selector & Commodity Chips */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative sm:w-64 shrink-0">
                <MapPin className="w-4 h-4 text-sage-solid absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="Pilih Kecamatan"
                  value={selectedKecamatan}
                  onChange={(e) => setSelectedKecamatan(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-surface-kraft text-sm font-semibold text-ink-primary appearance-none focus:outline-none focus:ring-2 focus:ring-sage-solid"
                >
                  {BREBES_KECAMATANS.map((kec) => (
                    <option key={kec} value={kec}>
                      {kec === 'Semua Kecamatan' ? 'Kab. Brebes — Semua Kecamatan' : `Kec. ${kec}`}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {commodities.map((c) => {
                  const isSelected = c.id === activeCommodity.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCommodityId(c.id)}
                      className={`min-h-[44px] px-3.5 rounded-full text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-slate-container text-on-slate ring-2 ring-slate-solid/40'
                          : 'bg-surface-kraft text-ink-primary hover:bg-surface-kraft-high'
                      }`}
                    >
                      <CommodityIcon iconKey={c.iconKey} className="w-4 h-4 shrink-0" />
                      <span>{c.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                          c.status === 'surplus'
                            ? 'bg-terracotta-container text-on-terracotta'
                            : c.status === 'waspada'
                            ? 'bg-ochre-container text-on-ochre'
                            : 'bg-sage-container text-on-sage'
                        }`}
                      >
                        {c.status === 'surplus' ? 'Surplus' : c.status === 'waspada' ? 'Waspada' : 'Stabil'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hero + Chart Responsive Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* 3-Second Triage Hero Card */}
              <section
                className={`lg:col-span-5 rounded-2xl p-5 space-y-4 ${
                  forecast.peakWeek.status === 'surplus'
                    ? 'bg-terracotta-container'
                    : forecast.peakWeek.status === 'waspada'
                    ? 'bg-ochre-container'
                    : 'bg-sage-container'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={forecast.peakWeek.status} />
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">
                    Puncak {forecast.peakWeek.weekLabel}
                  </span>
                </div>

                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-ink-primary leading-snug">
                    {forecast.peakWeek.status === 'surplus'
                      ? `Panen Raya ${activeCommodity.name} Melimpah pada ${forecast.peakWeek.dateRange}`
                      : forecast.peakWeek.status === 'waspada'
                      ? `Pasokan ${activeCommodity.name} Meningkat di ${forecast.peakWeek.dateRange}`
                      : `Pasokan ${activeCommodity.name} Brebes Terpantau Stabil`}
                  </h1>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-surface-canvas/90 rounded-xl p-3.5">
                    <p className="text-[11px] font-medium text-ink-muted">Perkiraan Panen Puncak</p>
                    <p className="text-2xl font-extrabold text-ink-primary tabular-nums mt-1">
                      {formatNumberID(forecast.peakWeek.totalTons)}{' '}
                      <span className="text-sm font-semibold text-ink-muted">Ton</span>
                    </p>
                    <p className="text-[11px] font-semibold text-terracotta-solid mt-0.5">
                      {forecast.peakWeek.dateRange}
                    </p>
                  </div>

                  <div className="bg-surface-canvas/90 rounded-xl p-3.5">
                    <p className="text-[11px] font-medium text-ink-muted">Daya Serap Gudang</p>
                    <p className="text-2xl font-extrabold text-ink-primary tabular-nums mt-1">
                      {formatNumberID(forecast.peakWeek.capacityTons)}{' '}
                      <span className="text-sm font-semibold text-ink-muted">Ton</span>
                    </p>
                    <p className="text-[11px] font-medium text-ink-muted mt-0.5">
                      Rasio puncak {forecast.peakWeek.ratioPct}%
                    </p>
                  </div>
                </div>

                <div className="bg-surface-canvas/90 rounded-xl p-3.5 flex items-start gap-2.5">
                  {forecast.peakWeek.status === 'surplus' ? (
                    <TrendingDown className="w-4 h-4 text-terracotta-solid shrink-0 mt-0.5" />
                  ) : (
                    <TrendingUp className="w-4 h-4 text-sage-solid shrink-0 mt-0.5" />
                  )}
                  <p className="text-xs text-ink-primary leading-relaxed">
                    <strong className="font-bold">Peluang Pasar: </strong>
                    {forecast.peakWeek.status === 'surplus'
                      ? `Harga grosir berpotensi turun ke ${activeCommodity.priceRiskRange}. Waktu tepat bagi UMKM & pembeli membeli stok langsung dari sentra.`
                      : `Harga relatif stabil di kisaran ${activeCommodity.priceNormalRange}. Pasokan dan kapasitas gudang dalam kondisi seimbang.`}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <ShieldCheck className="w-3.5 h-3.5 text-sage-solid shrink-0" />
                  <span>Data gabungan real-time kelompok tani &amp; gudang Kab. Brebes</span>
                </div>
              </section>

              {/* Interactive Forecast Bar Chart */}
              <section className="lg:col-span-7 bg-surface-kraft rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-sage-solid" />
                      <h2 className="text-base font-bold text-ink-primary">
                        Perkiraan Panen {horizonWeeks} Minggu
                      </h2>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Prediksi panen {activeCommodity.name.toLowerCase()} dibanding kapasitas gudang.
                    </p>
                  </div>

                  <div className="bg-surface-kraft-high p-1 rounded-xl flex items-center shrink-0">
                    {([4, 12] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          setHorizonWeeks(w);
                          if (w === 4 && selectedWeekIndex > 3) setSelectedWeekIndex(3);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          horizonWeeks === w
                            ? 'bg-pure-white text-ink-primary shadow-xs'
                            : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {w} Mgg
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-surface-canvas rounded-xl p-3.5">
                  <SupplyBarChart
                    points={displayedPoints}
                    selectedWeekIndex={activePoint.weekIndex}
                    onSelectWeek={setSelectedWeekIndex}
                    height={210}
                  />
                </div>

                {/* Selected Week Detail Summary */}
                <div className="bg-surface-kraft-high/80 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-surface-canvas text-xs font-extrabold text-ink-primary">
                        Terpilih: {activePoint.weekLabel}
                      </span>
                      <span className="text-sm font-bold text-ink-primary">
                        {activePoint.dateRange}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted mt-1 tabular-nums">
                      Estimasi Panen:{' '}
                      <strong className="text-ink-primary">
                        {formatNumberID(activePoint.totalTons)} Ton
                      </strong>{' '}
                      ({activePoint.ratioPct}% daya tampung)
                    </p>
                  </div>

                  <div className="text-right">
                    {activePoint.surplusTons > 0 ? (
                      <>
                        <p className="text-xs font-extrabold text-terracotta-solid tabular-nums">
                          +{formatNumberID(activePoint.surplusTons)} TON SURPLUS
                        </p>
                        <p className="text-[11px] text-ink-muted">Melampaui daya tampung</p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-extrabold text-sage-solid tabular-nums">
                          Sisa {formatNumberID(activePoint.capacityTons - activePoint.totalTons)} Ton
                        </p>
                        <p className="text-[11px] text-ink-muted">Ruang gudang memadai</p>
                      </>
                    )}
                  </div>
                </div>
              </section>
            </div>

            {/* Absorption Action Cards */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink-primary">Peluang Aksi Penyerapan</h2>
                <span className="text-xs font-semibold text-sage-solid">Tindakan Cepat</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-container rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-pure-white/80 text-slate-solid flex items-center justify-center shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-on-slate/80">
                        Untuk UMKM Kuliner &amp; Olahan
                      </p>
                      <h3 className="text-base font-bold text-ink-primary mt-0.5">
                        Peluang Pembelian Bawang Kupas &amp; Pasta
                      </h3>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                        Amankan stok bahan baku harga grosir langsung dari kecamatan yang memasuki panen raya.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      kecamatanSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                    className="w-full min-h-[46px] rounded-full bg-slate-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
                  >
                    <span>Lihat Daerah Panen</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-sage-container rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-pure-white/80 text-sage-solid flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-on-sage/80">
                        Untuk Pedagang &amp; Pemasok Luar Daerah
                      </p>
                      <h3 className="text-base font-bold text-ink-primary mt-0.5">
                        Koneksi dengan Gudang Agregator Resmi
                      </h3>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                        Stok tonase besar siap kirim dari gudang CAS &amp; Chiller terverifikasi di Larangan, Wanasari, dan Brebes.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('gudang')}
                    className="w-full min-h-[46px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors"
                  >
                    <span>Cari Gudang Pemasok</span>
                    <Search className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* Per-Kecamatan Supply Forecast */}
            <section ref={kecamatanSectionRef} className="space-y-3 scroll-mt-20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-sage-solid" />
                  <h2 className="text-base font-bold text-ink-primary">
                    Prakiraan Pasokan per Kecamatan
                  </h2>
                </div>
                <span className="text-xs text-ink-muted">Wilayah Brebes</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {kecamatanRows.map((row) => (
                  <div
                    key={row.kecamatan}
                    className="bg-surface-kraft rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            row.peakStatus === 'surplus'
                              ? 'text-terracotta-solid'
                              : row.peakStatus === 'waspada'
                              ? 'text-ochre-solid'
                              : 'text-sage-solid'
                          }`}
                        />
                        <h3 className="text-sm font-bold text-ink-primary truncate">
                          Kec. {row.kecamatan}
                        </h3>
                      </div>
                      <StatusBadge status={row.peakStatus} compact />
                    </div>

                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-ink-muted">Estimasi Panen 12 Mgg:</span>
                      <span className="text-base font-extrabold text-ink-primary tabular-nums">
                        {formatNumberID(row.estimatedHarvestTons)}{' '}
                        <span className="text-xs font-medium text-ink-muted">Ton</span>
                      </span>
                    </div>

                    <div className="bg-surface-canvas rounded-xl px-3 py-2 flex items-start gap-2 text-xs text-ink-muted">
                      <Clock className="w-3.5 h-3.5 text-sage-solid shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{row.note}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Open Data Transparency Footer */}
            <section className="bg-surface-kraft rounded-2xl p-5 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-sage-container text-sage-solid mx-auto flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-ink-primary">
                Keterbukaan Data Lumbung Brebes
              </h3>
              <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                Pembaruan otomatis berdasarkan laporan tanam kelompok tani binaan, sensor gudang CAS, dan verifikasi Dinas Pertanian Kabupaten Brebes.
              </p>
            </section>
          </div>
        )}

        {/* TAB 2: KOMODITAS (Catalog + Detail View) */}
        {activeTab === 'komoditas' && !detailCommodity && (
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-extrabold text-ink-primary">
                Katalog Komoditas Strategis Brebes
              </h1>
              <p className="text-xs text-ink-muted mt-0.5">
                Pelajari masa tanam, daya simpan ruang dingin, dan proyeksi harga sebelum membeli atau menyimpan stok.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {commodities.map((c) => {
                const imgSrc =
                  c.imageKey === 'shallot' ? APP_IMAGES.shallotHarvest : APP_IMAGES.chiliPotato;
                return (
                  <article
                    key={c.id}
                    className="bg-surface-kraft rounded-2xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-44 overflow-hidden">
                        <SafeImage
                          src={imgSrc}
                          alt={c.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3">
                          <StatusBadge status={c.status} compact />
                        </div>
                        <div className="absolute bottom-2.5 left-3 right-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ink-primary/75 text-pure-white text-[11px] font-semibold">
                            <MapPin className="w-3 h-3" />
                            <span>{c.sentraLabel}</span>
                          </span>
                        </div>
                      </div>

                      <div className="p-4 space-y-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <CommodityIcon iconKey={c.iconKey} className="w-4 h-4 text-sage-solid" />
                            <h2 className="text-base font-extrabold text-ink-primary">{c.name}</h2>
                          </div>
                          <p className="text-xs italic text-ink-muted mt-0.5">{c.latinName}</p>
                        </div>

                        <p className="text-xs text-ink-muted leading-relaxed">{c.summary}</p>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-surface-canvas rounded-xl p-2.5">
                            <span className="text-[11px] text-ink-muted block">Gudang Biasa</span>
                            <strong className="font-bold text-ink-primary">{c.shelfLifeNormal}</strong>
                          </div>
                          <div className="bg-surface-canvas rounded-xl p-2.5">
                            <span className="text-[11px] text-ink-muted block">Pendingin CAS</span>
                            <strong className="font-bold text-sage-solid">{c.shelfLifeCold}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCommodityId(c.id);
                          setDetailCommodity(c);
                        }}
                        className="w-full min-h-[44px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors"
                      >
                        <span>Lihat Detail &amp; Tren 12 Minggu</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2B: DETAIL KOMODITAS */}
        {activeTab === 'komoditas' && detailCommodity && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDetailCommodity(null)}
                className="min-h-[44px] px-3 rounded-full text-sm font-bold text-ink-primary flex items-center gap-1.5 hover:bg-surface-kraft transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-kraft text-xs font-bold text-sage-solid">
                <ShieldCheck className="w-4 h-4" />
                <span>Data Terverifikasi</span>
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Hero Card */}
              <div className="lg:col-span-6 bg-surface-kraft rounded-2xl p-4 space-y-4">
                <div className="relative h-56 sm:h-64 rounded-xl overflow-hidden">
                  <SafeImage
                    src={
                      detailCommodity.imageKey === 'shallot'
                        ? APP_IMAGES.shallotHarvest
                        : APP_IMAGES.chiliPotato
                    }
                    alt={detailCommodity.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-3 left-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-ink-primary/80 text-pure-white text-xs font-semibold">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{detailCommodity.sentraLabel}</span>
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="text-2xl font-extrabold text-ink-primary">
                      {detailCommodity.name}
                    </h1>
                    <StatusBadge status={detailCommodity.status} />
                  </div>
                  <p className="text-sm italic text-sage-solid font-medium">
                    {detailCommodity.latinName}
                  </p>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    {detailCommodity.summary}
                  </p>
                </div>

                <div className="space-y-2.5 pt-2">
                  <h2 className="text-sm font-bold text-ink-primary flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-sage-solid" />
                    <span>Karakteristik &amp; Daya Simpan</span>
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-xs text-ink-muted block">Masa Tanam</span>
                      <p className="text-lg font-extrabold text-ink-primary tabular-nums mt-0.5">
                        {detailCommodity.cycleDaysMin}–{detailCommodity.cycleDaysMax}{' '}
                        <span className="text-xs font-semibold text-ink-muted">Hari</span>
                      </p>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-xs text-ink-muted block">Hasil Panen</span>
                      <p className="text-lg font-extrabold text-ink-primary tabular-nums mt-0.5">
                        {detailCommodity.yieldPerHaMin}–{detailCommodity.yieldPerHaMax}{' '}
                        <span className="text-xs font-semibold text-ink-muted">Ton/Ha</span>
                      </p>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-xs text-ink-muted block">Gudang Biasa</span>
                      <p className="text-lg font-extrabold text-ink-primary mt-0.5">
                        {detailCommodity.shelfLifeNormal}
                      </p>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-xs text-ink-muted block">Pendingin (CAS)</span>
                      <p className="text-lg font-extrabold text-sage-solid mt-0.5">
                        {detailCommodity.shelfLifeCold}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 12-Week Trend Chart */}
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-ochre-container/60 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-ink-primary">
                        Proyeksi Tren 12 Minggu
                      </h2>
                      <p className="text-xs text-ink-muted">
                        Kab. Brebes · {systemConfig.activeSeason}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-terracotta-container text-on-terracotta text-xs font-bold">
                      Pasokan vs Harga
                    </span>
                  </div>

                  <div className="bg-pure-white rounded-xl p-3" style={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={commodityTrendData} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6DEC4" vertical={false} />
                        <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#575346' }} axisLine={false} tickLine={false} />
                        <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#575346' }} axisLine={false} tickLine={false} />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 10, fill: '#4E7040' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v: number) => `${Math.round(v / 1000)}rb`}
                        />
                        <Tooltip
                          content={({ active, payload, label }) => {
                            if (!active || !payload?.length) return null;
                            const d = payload[0].payload as { pasokanTon: number; hargaKg: number };
                            return (
                              <div className="bg-ink-primary text-pure-white rounded-xl px-3 py-2 text-xs space-y-0.5">
                                <div className="font-bold">Minggu {label}</div>
                                <div className="tabular-nums">Pasokan: {formatNumberID(d.pasokanTon)} Ton</div>
                                <div className="tabular-nums">Estimasi Harga: {formatRupiah(d.hargaKg)}/kg</div>
                              </div>
                            );
                          }}
                        />
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="pasokanTon"
                          fill="#F9DCD8"
                          stroke="#B84B3E"
                          strokeWidth={2.5}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="hargaKg"
                          stroke="#4E7040"
                          strokeWidth={2.5}
                          dot={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex items-center justify-center gap-5 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-1 rounded-full bg-terracotta-solid" />
                      Volume Panen (Ton)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-1 rounded-full bg-sage-solid" />
                      Perkiraan Harga (/kg)
                    </span>
                  </div>

                  <p className="text-xs text-ink-primary leading-relaxed">
                    Kisaran harga normal <strong>{detailCommodity.priceNormalRange}</strong>. Saat puncak panen (Minggu 5–6), harga berpotensi turun ke{' '}
                    <strong>{detailCommodity.priceRiskRange}</strong> sebelum pulih kembali.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('gudang')}
                  className="w-full min-h-[50px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors"
                >
                  <WarehouseIcon className="w-5 h-5" />
                  <span>Lihat Gudang Tersedia</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GUDANG (Public Directory) */}
        {activeTab === 'gudang' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h1 className="text-xl font-extrabold text-ink-primary">
                  Direktori Gudang &amp; Cold Storage Resmi
                </h1>
                <p className="text-xs text-ink-muted mt-0.5">
                  Fasilitas pascapanen terverifikasi Dinas Pertanian Kab. Brebes untuk pasokan stok dan simpan dingin.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sage-container text-on-sage text-xs font-bold self-start">
                <WarehouseIcon className="w-4 h-4" />
                <span className="tabular-nums">
                  {verifiedWarehouses.length} Fasilitas · {formatNumberID(totalPublicFreeTons)} Ton Kosong
                </span>
              </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={warehouseSearch}
                  onChange={(e) => setWarehouseSearch(e.target.value)}
                  placeholder="Cari nama gudang atau kecamatan..."
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-surface-kraft text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-sage-solid"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: 'Semua', icon: Filter },
                    { id: 'cold', label: 'Pendingin', icon: Snowflake },
                    { id: 'dryer', label: 'Pengering', icon: Wind },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = warehouseFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setWarehouseFilter(item.id)}
                      className={`min-h-[44px] px-4 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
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
            </div>

            {/* Facility Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {verifiedWarehouses.map((wh) => {
                const freeTons = getWarehouseFreeTons(wh);
                const usedPct = getWarehouseUsedPct(wh);
                return (
                  <article
                    key={wh.id}
                    className="bg-surface-kraft rounded-2xl p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-container text-on-slate text-xs font-bold">
                          <ShieldCheck className="w-3.5 h-3.5 text-slate-solid" />
                          <span>{wh.badgeLabel}</span>
                        </span>
                        <span className="text-xs font-bold text-sage-solid tabular-nums">
                          {wh.distanceKm} km · Kec. {wh.kecamatan}
                        </span>
                      </div>

                      <div className="flex items-start gap-3">
                        <SafeImage
                          src={APP_IMAGES.coldStorage}
                          alt={wh.name}
                          className="w-16 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <h2 className="text-base font-extrabold text-ink-primary leading-snug">
                            {wh.name}
                          </h2>
                          <p className="text-xs text-ink-muted mt-1 flex items-center gap-1.5">
                            {wh.facilityType === 'Blower' ? (
                              <Wind className="w-3.5 h-3.5 text-ochre-solid shrink-0" />
                            ) : (
                              <Snowflake className="w-3.5 h-3.5 text-slate-solid shrink-0" />
                            )}
                            <span>{wh.facilityTypeLabel}</span>
                          </p>
                          <p className="text-xs text-ink-muted mt-0.5 truncate">{wh.address}</p>
                        </div>
                      </div>

                      {/* Capacity Meter */}
                      <div className="bg-surface-canvas rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-ink-muted">Ruang Kosong</span>
                          <span className="font-extrabold text-ink-primary tabular-nums">
                            {formatNumberID(freeTons)} / {formatNumberID(wh.totalCapacityTons)} Ton
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-surface-kraft-high overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              usedPct >= 80 ? 'bg-ochre-solid' : 'bg-slate-solid'
                            }`}
                            style={{ width: `${usedPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-ink-muted">
                          <span className="flex items-center gap-1">
                            <Thermometer className="w-3 h-3 text-slate-solid" />
                            Suhu {wh.telemetryTempC}°C · RH {wh.telemetryRhPercent}%
                          </span>
                          <span className="font-bold text-sage-solid">Tersedia {freeTons} Ton</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div>
                        <span className="text-[11px] text-ink-muted block">Tarif Sewa</span>
                        <span className="text-sm font-extrabold text-ink-primary tabular-nums">
                          {formatRupiah(wh.tariffPerTon)}
                          <span className="text-xs font-normal text-ink-muted">/ton/bln</span>
                        </span>
                        {wh.subsidyPercent > 0 && (
                          <span className="block text-[11px] font-semibold text-sage-solid">
                            Subsidi Poktan {wh.subsidyPercent}% aktif
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setContactWarehouse(wh)}
                        className="min-h-[44px] px-4 rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center gap-1.5 hover:bg-primary transition-colors whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Kontak &amp; Info</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {verifiedWarehouses.length === 0 && (
              <div className="bg-surface-kraft rounded-2xl p-8 text-center space-y-2">
                <Building2 className="w-8 h-8 text-ink-muted mx-auto" />
                <p className="text-sm font-bold text-ink-primary">Gudang tidak ditemukan</p>
                <p className="text-xs text-ink-muted">
                  Coba ubah kata kunci pencarian atau pilih filter &ldquo;Semua&rdquo;.
                </p>
              </div>
            )}

            {/* Helpful Farmer Handoff CTA */}
            <div className="bg-sage-container rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Sprout className="w-5 h-5 text-sage-solid shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-ink-primary">
                    Anda Petani yang Ingin Pesan Slot Gudang?
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Beralih ke Mode Petani untuk mencatat rencana tanam dan mengajukan booking ruang simpan secara langsung.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveRole('farmer')}
                className="min-h-[44px] px-4 rounded-full bg-sage-solid text-pure-white text-xs font-bold whitespace-nowrap shrink-0 hover:bg-primary transition-colors"
              >
                Buka Mode Petani
              </button>
            </div>
          </div>
        )}
        </TabContentTransition>

        {/* Discreet Footer with Subtle Staff Access Link */}
        <footer className="pt-6 pb-2 border-t border-outline-hairline/40 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-ink-muted/70">
          <span>LumbungTani · Koordinasi Pasokan Hortikultura Kab. Brebes</span>
          <button
            type="button"
            onClick={() => openAuthModal('staff_signin')}
            className="text-[11px] text-ink-muted/55 hover:text-ink-muted focus-visible:text-ink-primary focus-visible:underline transition-colors"
          >
            for admin and warehouse manager
          </button>
        </footer>
      </main>

      {/* Warehouse Contact Modal */}
      {contactWarehouse && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setContactWarehouse(null)}
        >
          <div
            className="w-full sm:max-w-md bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-outline-hairline mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-sage-solid uppercase tracking-wider">
                  Informasi Gudang Pemasok
                </span>
                <h3 className="text-base font-extrabold text-ink-primary mt-0.5">
                  {contactWarehouse.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setContactWarehouse(null)}
                aria-label="Tutup"
                className="min-w-[44px] min-h-[44px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-surface-kraft rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Pengelola / PIC</span>
                <span className="font-bold text-ink-primary">{contactWarehouse.picName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Nomor Telepon</span>
                <span className="font-mono font-bold text-ink-primary">{contactWarehouse.picPhone}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Nomor Izin Dinas</span>
                <span className="font-mono text-ink-primary">{contactWarehouse.permitNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Telemetri Ruang</span>
                <span className="font-semibold text-slate-solid flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5">
                    <Thermometer className="w-3.5 h-3.5" /> {contactWarehouse.telemetryTempC}°C
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Droplets className="w-3.5 h-3.5" /> {contactWarehouse.telemetryRhPercent}%
                  </span>
                </span>
              </div>
              <div className="pt-1 border-t border-outline-hairline">
                <span className="text-ink-muted block">Alamat Lengkap</span>
                <span className="font-medium text-ink-primary">{contactWarehouse.address}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyPhone(contactWarehouse.picPhone, contactWarehouse.picName)}
                className="min-h-[46px] rounded-full bg-surface-kraft text-ink-primary text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-surface-kraft-high transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>Salin Nomor PIC</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setContactWarehouse(null);
                  setActiveRole('farmer');
                }}
                className="min-h-[46px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-primary transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Booking sbg Petani</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile-First Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Publik"
        className="fixed bottom-0 inset-x-0 z-30 bg-surface-canvas/95 backdrop-blur-md border-t border-outline-hairline"
      >
        <div className="max-w-lg mx-auto px-3 h-16 grid grid-cols-3 gap-1 items-center">
          {(
            [
              { id: 'prakiraan', label: 'Prakiraan', icon: TrendingUp },
              { id: 'komoditas', label: 'Komoditas', icon: Sprout },
              { id: 'gudang', label: 'Gudang', icon: WarehouseIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id !== 'komoditas') setDetailCommodity(null);
                }}
                className={`min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'bg-sage-container text-sage-solid' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
