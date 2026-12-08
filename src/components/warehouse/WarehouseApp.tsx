import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Droplets,
  Edit3,
  Inbox,
  MapPin,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Thermometer,
  TrendingUp,
  UserCircle2,
  Warehouse as WarehouseIcon,
  Wind,
  X,
  XCircle,
} from 'lucide-react';
import { useLumbungTani } from '../../context/LumbungTaniContext';
import { APP_IMAGES } from '../../data/seedData';
import {
  computeKecamatanMatrix,
  computeWeeklyForecast,
  formatNumberID,
  formatRupiah,
  getWarehouseFreeTons,
  getWarehouseUsedPct,
} from '../../lib/forecastEngine';
import type { Booking } from '../../types/lumbungtani';
import {
  BrandMark,
  CommodityIcon,
  SafeImage,
  StatusBadge,
  SupplyBarChart,
} from '../common/AppPrimitives';
import { TabContentTransition } from '../common/MotionPrimitives';

type WarehouseTab = 'inbox' | 'my_warehouse' | 'forecast';

const REJECTION_REASONS = [
  'Kapasitas ruang dingin tidak mencukupi pada tanggal tersebut',
  'Jadwal antrean bongkar-muat sudah penuh di pekan tersebut',
  'Komoditas perlu pengeringan awal sebelum masuk ruang CAS',
  'Jadwal perawatan rutin unit pendingin & genset',
] as const;

function formatDateID(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export const WarehouseApp: React.FC = () => {
  const {
    commodities,
    warehouses,
    plantingPlans,
    bookings,
    systemConfig,
    selectedWarehouseId,
    setSelectedWarehouseId,
    selectedCommodityId,
    setSelectedCommodityId,
    setRoleModalOpen,
    approveBooking,
    rejectBooking,
    completeBooking,
    updateWarehouseFacility,
    showToast,
  } = useLumbungTani();

  const [activeTab, setActiveTab] = useState<WarehouseTab>('inbox');
  const [commodityFilter, setCommodityFilter] = useState<string>('all');
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(4);

  // Approve modal state
  const [approvingBooking, setApprovingBooking] = useState<Booking | null>(null);
  const [roomCodeInput, setRoomCodeInput] = useState<string>('A-05');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Reject bottom sheet state
  const [rejectingBooking, setRejectingBooking] = useState<Booking | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(REJECTION_REASONS[0]);
  const [rejectionNotes, setRejectionNotes] = useState<string>('');

  // Edit warehouse quota/tariff modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editOccupied, setEditOccupied] = useState<number>(35);
  const [editTariff, setEditTariff] = useState<number>(250000);
  const [editTemp, setEditTemp] = useState<number>(2.4);
  const [editRh, setEditRh] = useState<number>(68);
  const [editPicName, setEditPicName] = useState<string>('');
  const [editPicPhone, setEditPicPhone] = useState<string>('');

  const currentWarehouse = useMemo(
    () => warehouses.find((w) => w.id === selectedWarehouseId) ?? warehouses[0],
    [selectedWarehouseId, warehouses]
  );

  const activeCommodity = useMemo(
    () => commodities.find((c) => c.id === selectedCommodityId) ?? commodities[0],
    [commodities, selectedCommodityId]
  );

  const freeTons = getWarehouseFreeTons(currentWarehouse);
  const usedPct = getWarehouseUsedPct(currentWarehouse);
  const physicalPct = Math.round(
    (currentWarehouse.occupiedTons / Math.max(1, currentWarehouse.totalCapacityTons)) * 100
  );
  const bookedPct = Math.round(
    (currentWarehouse.bookedTons / Math.max(1, currentWarehouse.totalCapacityTons)) * 100
  );

  const warehouseBookings = useMemo(
    () => bookings.filter((b) => b.warehouseId === currentWarehouse.id),
    [bookings, currentWarehouse.id]
  );

  const pendingInbox = useMemo(() => {
    return warehouseBookings
      .filter((b) => b.status === 'pending')
      .filter((b) => commodityFilter === 'all' || b.commodityId === commodityFilter);
  }, [commodityFilter, warehouseBookings]);

  const approvedList = useMemo(
    () => warehouseBookings.filter((b) => b.status === 'approved'),
    [warehouseBookings]
  );

  const localForecast = useMemo(
    () =>
      computeWeeklyForecast({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
        kecamatanFilter: currentWarehouse.kecamatan,
      }),
    [activeCommodity, currentWarehouse.kecamatan, plantingPlans, systemConfig, warehouses]
  );

  const regionalMatrix = useMemo(
    () =>
      computeKecamatanMatrix({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
      }),
    [activeCommodity, plantingPlans, systemConfig, warehouses]
  );

  const openEditModal = () => {
    setEditOccupied(currentWarehouse.occupiedTons);
    setEditTariff(currentWarehouse.tariffPerTon);
    setEditTemp(currentWarehouse.telemetryTempC);
    setEditRh(currentWarehouse.telemetryRhPercent);
    setEditPicName(currentWarehouse.picName);
    setEditPicPhone(currentWarehouse.picPhone);
    setEditModalOpen(true);
  };

  const handleSaveFacilityEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const maxPhysical = Math.max(0, currentWarehouse.totalCapacityTons - currentWarehouse.bookedTons);
    const clampedOccupied = Math.max(0, Math.min(maxPhysical, editOccupied));
    const ok = await updateWarehouseFacility(currentWarehouse.id, {
      occupiedTons: clampedOccupied,
      tariffPerTon: Math.max(0, editTariff),
      telemetryTempC: editTemp,
      telemetryRhPercent: Math.max(20, Math.min(100, editRh)),
      picName: editPicName,
      picPhone: editPicPhone,
    });
    if (ok) setEditModalOpen(false);
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingBooking) return;
    setBusyActionId(approvingBooking.id);
    const ok = await approveBooking(approvingBooking.id, roomCodeInput.trim() || 'A-05');
    setBusyActionId(null);
    if (ok) {
      setApprovingBooking(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingBooking) return;
    setBusyActionId(rejectingBooking.id);
    const ok = await rejectBooking(rejectingBooking.id, selectedReason, rejectionNotes);
    setBusyActionId(null);
    if (ok) {
      setRejectingBooking(null);
      setRejectionNotes('');
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas text-ink-primary pb-24">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-surface-canvas/95 backdrop-blur-sm border-b border-outline-hairline">
        <div className="max-w-5xl mx-auto px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandMark size="sm" />
              <div className="min-w-0">
                <span className="text-base font-extrabold tracking-tight text-ink-primary block leading-tight">
                  LumbungTani
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sage-solid">
                  Pengelola Gudang
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRoleModalOpen(true)}
              className="min-h-[42px] px-3.5 rounded-full bg-sage-container text-on-sage text-xs font-bold flex items-center gap-1.5 hover:bg-sage-base/30 transition-colors shrink-0"
            >
              <UserCircle2 className="w-4 h-4" />
              <span>Akun Gudang</span>
            </button>
          </div>

          {/* Active Warehouse Switcher Strip */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <WarehouseIcon className="w-4 h-4 text-sage-solid absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Pilih Fasilitas Gudang"
                value={currentWarehouse.id}
                onChange={(e) => setSelectedWarehouseId(e.target.value)}
                className="w-full min-h-[40px] pl-9 pr-8 rounded-xl bg-surface-kraft text-xs font-bold text-ink-primary appearance-none focus:outline-none focus:ring-2 focus:ring-sage-solid"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} (Kec. {w.kecamatan})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-ink-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <span
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap shrink-0 ${
                currentWarehouse.verificationStatus === 'verified'
                  ? 'bg-sage-container text-on-sage'
                  : 'bg-ochre-container text-on-ochre'
              }`}
            >
              {currentWarehouse.verificationStatus === 'verified' ? 'AKTIF' : 'MENUNGGU'}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        <TabContentTransition tabKey={activeTab}>
        {/* TAB 1: BOOKING MASUK */}
        {activeTab === 'inbox' && (
          <div className="space-y-5">
            {/* 2 Operational KPI Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-kraft rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Menunggu Verifikasi</span>
                  <Clock className="w-4 h-4 text-ochre-solid" />
                </div>
                <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                  {warehouseBookings.filter((b) => b.status === 'pending').length}
                </p>
                <p className="text-[11px] text-ink-muted">Permohonan baru petani</p>
              </div>

              <div className="bg-surface-kraft rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Sisa Kuota Aktif</span>
                  <Snowflake className="w-4 h-4 text-slate-solid" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-sage-solid tabular-nums">
                  {formatNumberID(freeTons)}{' '}
                  <span className="text-xs font-semibold text-ink-muted">
                    / {formatNumberID(currentWarehouse.totalCapacityTons)} T
                  </span>
                </p>
                <div className="w-full h-2 rounded-full bg-surface-kraft-high overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      usedPct >= 85 ? 'bg-terracotta-solid' : usedPct >= 65 ? 'bg-ochre-solid' : 'bg-sage-solid'
                    }`}
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Commodity Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCommodityFilter('all')}
                className={`min-h-[40px] px-4 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                  commodityFilter === 'all'
                    ? 'bg-sage-solid text-pure-white'
                    : 'bg-surface-kraft text-ink-primary'
                }`}
              >
                Semua Komoditas
              </button>
              {commodities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCommodityFilter(c.id)}
                  className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    commodityFilter === c.id
                      ? 'bg-sage-solid text-pure-white'
                      : 'bg-surface-kraft text-ink-primary'
                  }`}
                >
                  <CommodityIcon iconKey={c.iconKey} className="w-3.5 h-3.5" />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>

            {/* Pending Queue */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h1 className="text-base font-extrabold text-ink-primary">
                  Antrean Permohonan Booking ({pendingInbox.length})
                </h1>
                <span className="text-xs text-ink-muted">Validasi kapasitas otomatis</span>
              </div>

              {pendingInbox.length === 0 ? (
                <div className="bg-surface-kraft rounded-2xl p-8 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-sage-solid mx-auto" />
                  <p className="text-sm font-bold text-ink-primary">
                    Semua permohonan booking sudah ditinjau
                  </p>
                  <p className="text-xs text-ink-muted">
                    Permohonan baru dari petani akan langsung muncul di sini secara real-time.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {pendingInbox.map((b) => {
                    const fits = b.tons <= freeTons;
                    const tight = fits && freeTons - b.tons <= currentWarehouse.totalCapacityTons * 0.15;

                    return (
                      <article
                        key={b.id}
                        className="bg-surface-kraft rounded-2xl p-4 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs font-bold text-ink-muted">
                                {b.bookingCode}
                              </span>
                              <h2 className="text-base font-extrabold text-ink-primary">
                                {b.farmerName}
                              </h2>
                              <p className="text-xs text-ink-muted">
                                {b.poktanName} · Kec. {b.kecamatan}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-surface-canvas text-sm font-extrabold text-ink-primary tabular-nums shrink-0">
                              {b.tons} Ton
                            </span>
                          </div>

                          {/* Automatic Capacity Validation Banner */}
                          <div
                            className={`rounded-xl px-3 py-2.5 flex items-start gap-2 text-xs font-semibold ${
                              !fits
                                ? 'bg-terracotta-container text-on-terracotta'
                                : tight
                                ? 'bg-ochre-container text-on-ochre'
                                : 'bg-sage-container text-on-sage'
                            }`}
                          >
                            {!fits ? (
                              <AlertOctagon className="w-4 h-4 text-terracotta-solid shrink-0 mt-0.5" />
                            ) : tight ? (
                              <AlertTriangle className="w-4 h-4 text-ochre-solid shrink-0 mt-0.5" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-sage-solid shrink-0 mt-0.5" />
                            )}
                            <span>
                              {!fits
                                ? `Kapasitas Tidak Cukup — Permintaan ${b.tons} Ton melebihi sisa ruang (${freeTons} Ton).`
                                : tight
                                ? `Kapasitas Menipis — Sisa ruang setelah disetujui tinggal ${freeTons - b.tons} Ton.`
                                : `Aman — Kapasitas Tersedia (sisa ${freeTons - b.tons} Ton setelah disetujui).`}
                            </span>
                          </div>

                          <div className="bg-surface-canvas rounded-xl p-3 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Komoditas</span>
                              <strong className="text-ink-primary">
                                {b.commodityName} ({b.variety})
                              </strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Jadwal Simpan</span>
                              <strong className="text-ink-primary">
                                {formatDateID(b.startDate)} · {b.durationMonths} Bulan
                              </strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Estimasi Pendapatan</span>
                              <strong className="text-sage-solid tabular-nums">
                                {formatRupiah(b.estimatedCost)}
                              </strong>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={busyActionId === b.id}
                            onClick={() => {
                              setRejectingBooking(b);
                              setSelectedReason(
                                !fits ? REJECTION_REASONS[0] : REJECTION_REASONS[1]
                              );
                            }}
                            className="min-h-[44px] rounded-full bg-surface-kraft-high text-on-terracotta text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-terracotta-container transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Tolak...</span>
                          </button>

                          <button
                            type="button"
                            disabled={!fits || busyActionId === b.id}
                            onClick={() => {
                              setApprovingBooking(b);
                              setRoomCodeInput(`A-0${(approvedList.length % 8) + 2}`);
                            }}
                            className="min-h-[44px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-primary transition-colors disabled:opacity-40"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Setujui</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Approved / Scheduled Section */}
            <section className="space-y-3 pt-2">
              <h2 className="text-base font-extrabold text-ink-primary">
                Slot Disetujui &amp; Siap Bongkar ({approvedList.length})
              </h2>

              {approvedList.length === 0 ? (
                <div className="bg-surface-kraft rounded-2xl p-6 text-center text-xs text-ink-muted">
                  Belum ada booking aktif di kamar dingin fasilitas ini.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {approvedList.map((b) => (
                    <div
                      key={b.id}
                      className="bg-sage-container/70 rounded-2xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sage-solid text-pure-white text-[11px] font-bold">
                            Kamar {b.roomCode || 'A-04'}
                          </span>
                          <h3 className="text-sm font-extrabold text-ink-primary mt-1">
                            {b.farmerName} · {b.tons} Ton {b.commodityName}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            {b.bookingCode} · Masuk {formatDateID(b.startDate)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard?.writeText) {
                              void navigator.clipboard.writeText(b.farmerPhone);
                            }
                            showToast(`Nomor HP ${b.farmerName} (${b.farmerPhone}) disalin.`, 'info');
                          }}
                          aria-label="Salin nomor petani"
                          className="min-w-[40px] min-h-[40px] rounded-full bg-pure-white/80 text-sage-solid flex items-center justify-center shrink-0"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void completeBooking(b.id)}
                        className="w-full min-h-[42px] rounded-full bg-surface-canvas text-ink-primary text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-pure-white transition-colors"
                      >
                        <ClipboardCheck className="w-4 h-4 text-sage-solid" />
                        <span>Tandai Selesai Bongkar &amp; Bebaskan Kuota</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: GUDANG SAYA */}
        {activeTab === 'my_warehouse' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Hero + Occupancy + Telemetry */}
            <div className="lg:col-span-6 space-y-5">
              {/* Facility Hero Card */}
              <section className="bg-surface-kraft rounded-2xl p-4 space-y-4">
                <div className="relative h-48 rounded-xl overflow-hidden">
                  <SafeImage
                    src={APP_IMAGES.coldStorage}
                    alt={currentWarehouse.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-primary/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="text-pure-white">
                      <span className="font-mono text-[11px] font-semibold opacity-90 block">
                        ID Fasilitas: {currentWarehouse.facilityCode}
                      </span>
                      <span className="text-xs font-bold">Aktif Beroperasi · {currentWarehouse.operatorType}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-sage-container text-on-sage text-[11px] font-bold flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-sage-solid" />
                      <span>Siap Terima</span>
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h1 className="text-xl font-extrabold text-ink-primary">{currentWarehouse.name}</h1>
                  <p className="text-xs text-ink-muted flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-sage-solid shrink-0 mt-0.5" />
                    <span>{currentWarehouse.address}</span>
                  </p>
                </div>

                <div className="bg-slate-container rounded-xl p-3.5 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-slate-solid shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-extrabold text-ink-primary">
                      {currentWarehouse.verificationStatus === 'verified'
                        ? 'Terverifikasi Resmi Dinas Pertanian Kab. Brebes'
                        : 'Sedang Dalam Proses Verifikasi Dinas'}
                    </p>
                    <p className="text-[11px] text-ink-muted mt-0.5 font-mono">
                      No. Izin: {currentWarehouse.permitNumber} · {currentWarehouse.badgeLabel}
                    </p>
                  </div>
                </div>
              </section>

              {/* Live Cold Room Occupancy & IoT Telemetry */}
              <section className="bg-surface-kraft rounded-2xl p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-sage-container text-sage-solid flex items-center justify-center shrink-0">
                      {currentWarehouse.facilityType === 'Blower' ? (
                        <Wind className="w-5 h-5" />
                      ) : (
                        <Snowflake className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold text-ink-primary">
                        Status Okupansi Ruang Simpan
                      </h2>
                      <p className="text-xs text-ink-muted">{currentWarehouse.facilityTypeLabel}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-ochre-container text-on-ochre text-xs font-extrabold tabular-nums">
                    Terisi {usedPct}%
                  </span>
                </div>

                <div className="bg-surface-canvas rounded-xl p-3.5 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <p className="text-2xl font-extrabold text-ink-primary tabular-nums">
                      {formatNumberID(currentWarehouse.occupiedTons + currentWarehouse.bookedTons)}{' '}
                      <span className="text-sm font-semibold text-ink-muted">
                        / {formatNumberID(currentWarehouse.totalCapacityTons)} Ton
                      </span>
                    </p>
                    <span className="text-xs font-extrabold text-sage-solid tabular-nums">
                      Sisa Ruang: {formatNumberID(freeTons)} Ton
                    </span>
                  </div>

                  {/* 3-Segment Capacity Bar */}
                  <div className="w-full h-3 rounded-full bg-surface-kraft-high overflow-hidden flex">
                    <div
                      className="h-full bg-slate-solid"
                      style={{ width: `${Math.min(100, physicalPct)}%` }}
                      title="Terisi Fisik"
                    />
                    <div
                      className="h-full bg-ochre-solid"
                      style={{ width: `${Math.min(100 - physicalPct, bookedPct)}%` }}
                      title="Booking Disetujui"
                    />
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-ink-muted">
                        <span className="w-2.5 h-2.5 rounded-full bg-sage-solid" />
                        Tersedia untuk Booking Baru
                      </span>
                      <strong className="text-sage-solid tabular-nums">{freeTons} Ton</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-ink-muted">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-solid" />
                        Terisi Fisik di Gudang
                      </span>
                      <strong className="text-slate-solid tabular-nums">
                        {currentWarehouse.occupiedTons} Ton
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-ink-muted">
                        <span className="w-2.5 h-2.5 rounded-full bg-ochre-solid" />
                        Booking Masuk Disetujui
                      </span>
                      <strong className="text-ochre-solid tabular-nums">
                        {currentWarehouse.bookedTons} Ton
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Live IoT Telemetry */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <span>Telemetri Sensor Ruang</span>
                    <span className="text-sage-solid">
                      {currentWarehouse.hasIoT ? 'Sensor IoT Aktif' : 'Pencatatan Manual'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-surface-canvas rounded-xl p-3 text-center">
                      <span className="text-[11px] text-ink-muted flex items-center justify-center gap-1">
                        <Thermometer className="w-3.5 h-3.5 text-slate-solid" /> Suhu
                      </span>
                      <strong className="text-lg font-extrabold text-ink-primary tabular-nums block mt-0.5">
                        {currentWarehouse.telemetryTempC}°C
                      </strong>
                      <span className="text-[10px] text-ink-muted">Optimal</span>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3 text-center">
                      <span className="text-[11px] text-ink-muted flex items-center justify-center gap-1">
                        <Droplets className="w-3.5 h-3.5 text-slate-solid" /> RH Udara
                      </span>
                      <strong className="text-lg font-extrabold text-ink-primary tabular-nums block mt-0.5">
                        {currentWarehouse.telemetryRhPercent}%
                      </strong>
                      <span className="text-[10px] text-ink-muted">Target 65–70%</span>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3 text-center">
                      <span className="text-[11px] text-ink-muted flex items-center justify-center gap-1">
                        <Wind className="w-3.5 h-3.5 text-slate-solid" /> Kadar O₂
                      </span>
                      <strong className="text-lg font-extrabold text-ink-primary tabular-nums block mt-0.5">
                        {currentWarehouse.telemetryO2Percent}%
                      </strong>
                      <span className="text-[10px] text-ink-muted">
                        {currentWarehouse.facilityType === 'CAS' ? 'CAS Aktif' : 'Normal'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openEditModal}
                  className="w-full min-h-[46px] rounded-full bg-slate-container text-on-slate text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-base/30 transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Sesuaikan Kuota Fisik &amp; Telemetri</span>
                </button>
              </section>
            </div>

            {/* Right Column: Local Surge Projection + Tariff */}
            <div className="lg:col-span-6 space-y-5">
              {/* 12-Week Local Harvest Surge */}
              <section className="bg-surface-kraft rounded-2xl p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-ink-primary">
                      Proyeksi Panen Sekitar Gudang
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Rencana tanam Kec. {currentWarehouse.kecamatan} untuk antisipasi lonjakan simpan.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-solid shrink-0">12 Minggu</span>
                </div>

                <div className="bg-surface-canvas rounded-xl p-3">
                  <SupplyBarChart
                    points={localForecast.points}
                    selectedWeekIndex={selectedWeekIndex}
                    onSelectWeek={setSelectedWeekIndex}
                    height={190}
                  />
                </div>

                <div className="bg-terracotta-container rounded-xl p-3.5 flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-terracotta-solid shrink-0 mt-0.5" />
                  <div className="text-xs text-on-terracotta leading-relaxed">
                    <strong className="block font-extrabold">Peringatan Lonjakan Simpan Wilayah</strong>
                    Puncak panen di {localForecast.peakWeek.dateRange} diperkirakan mencapai{' '}
                    <strong className="tabular-nums">{localForecast.peakWeek.ratioPct}% kapasitas</strong>. Pastikan genset cadangan prima dan prioritaskan booking kelompok tani binaan.
                  </div>
                </div>
              </section>

              {/* Supported Commodities & Tariff */}
              <section className="bg-surface-kraft rounded-2xl p-4 space-y-4">
                <h2 className="text-base font-extrabold text-ink-primary">Komoditas &amp; Tarif Sewa</h2>

                <div className="flex flex-wrap gap-2">
                  {currentWarehouse.supportedCommodities.map((name) => (
                    <span
                      key={name}
                      className="px-3 py-1.5 rounded-full bg-slate-container text-on-slate text-xs font-bold"
                    >
                      {name}
                    </span>
                  ))}
                </div>

                <div className="bg-surface-canvas rounded-xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs text-ink-muted block">Tarif Dasar Resmi</span>
                      <p className="text-2xl font-extrabold text-ink-primary tabular-nums">
                        {formatRupiah(currentWarehouse.tariffPerTon)}{' '}
                        <span className="text-xs font-medium text-ink-muted">/ton/bln</span>
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-sage-container text-on-sage text-[11px] font-bold">
                      Termasuk Genset
                    </span>
                  </div>

                  {currentWarehouse.subsidyPercent > 0 && (
                    <div className="bg-ochre-container/70 rounded-xl p-3 text-xs text-on-ochre">
                      <strong className="block font-bold">
                        Subsidi APBD Brebes &amp; BUMDes ({currentWarehouse.subsidyPercent}%):
                      </strong>
                      Tarif efektif petani binaan{' '}
                      <strong className="tabular-nums">
                        {formatRupiah(
                          Math.round(
                            currentWarehouse.tariffPerTon * (1 - currentWarehouse.subsidyPercent / 100)
                          )
                        )}
                        /ton/bulan
                      </strong>{' '}
                      untuk anggota poktan terdaftar Simluhtan.
                    </div>
                  )}

                  <div className="pt-1 border-t border-outline-hairline flex items-center justify-between text-xs">
                    <span className="text-ink-muted">Penanggung Jawab (PIC)</span>
                    <strong className="text-ink-primary">
                      {currentWarehouse.picName} · {currentWarehouse.picPhone}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openEditModal}
                  className="w-full min-h-[46px] rounded-full bg-surface-kraft-high text-ink-primary text-xs font-bold flex items-center justify-center gap-2 hover:bg-surface-dim transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Perbarui Tarif &amp; Kontak Fasilitas</span>
                </button>
              </section>
            </div>
          </div>
        )}

        {/* TAB 3: PRAKIRAAN PANEN */}
        {activeTab === 'forecast' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-ink-primary">
                  Prakiraan Panen Kabupaten Brebes
                </h1>
                <p className="text-xs text-ink-muted mt-0.5">
                  Pantau puncak pasokan lintas kecamatan untuk menyiapkan kamar dingin cadangan.
                </p>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {commodities.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCommodityId(c.id)}
                    className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      c.id === activeCommodity.id
                        ? 'bg-sage-solid text-pure-white'
                        : 'bg-surface-kraft text-ink-primary'
                    }`}
                  >
                    <CommodityIcon iconKey={c.iconKey} className="w-3.5 h-3.5" />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface-kraft rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-ink-primary flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-sage-solid" />
                  <span>Gelombang Panen 12 Minggu · Kec. {currentWarehouse.kecamatan}</span>
                </h2>
                <StatusBadge status={localForecast.peakWeek.status} compact />
              </div>
              <div className="bg-surface-canvas rounded-xl p-3">
                <SupplyBarChart
                  points={localForecast.points}
                  selectedWeekIndex={selectedWeekIndex}
                  onSelectWeek={setSelectedWeekIndex}
                  height={210}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {regionalMatrix.map((row) => (
                <div key={row.kecamatan} className="bg-surface-kraft rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-ink-primary">Kec. {row.kecamatan}</h3>
                    <StatusBadge status={row.peakStatus} compact />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-muted">Estimasi Panen</span>
                    <strong className="tabular-nums">{formatNumberID(row.estimatedHarvestTons)} Ton</strong>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-muted">Gudang Terverifikasi</span>
                    <strong className="text-slate-solid">{row.warehouseSummary}</strong>
                  </div>
                  <p className="text-xs text-ink-muted bg-surface-canvas rounded-xl p-2.5 leading-relaxed">
                    {row.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
        </TabContentTransition>
      </main>

      {/* Approve Booking Room Assignment Modal */}
      {approvingBooking && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setApprovingBooking(null)}
        >
          <form
            onSubmit={handleConfirmApprove}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sage-solid">
                  Konfirmasi Persetujuan Slot
                </span>
                <h3 className="text-base font-extrabold text-ink-primary mt-0.5">
                  {approvingBooking.farmerName} ({approvingBooking.tons} Ton)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setApprovingBooking(null)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-sage-container/70 rounded-xl p-3 text-xs text-on-sage">
              Kuota terpesan gudang akan otomatis bertambah <strong>+{approvingBooking.tons} Ton</strong> dan bukti pesanan resmi langsung terbit di aplikasi petani.
            </div>

            <div>
              <label className="text-xs font-bold text-ink-primary block mb-1">
                Tetapkan Nomor Kamar / Zona Simpan
              </label>
              <input
                type="text"
                required
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value)}
                placeholder="Contoh: A-05 atau Zona CAS-2"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-pure-white border border-outline-hairline text-sm font-bold text-ink-primary"
              />
            </div>

            <button
              type="submit"
              disabled={busyActionId === approvingBooking.id}
              className="w-full min-h-[48px] rounded-full bg-sage-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Setujui &amp; Amankan Kuota</span>
            </button>
          </form>
        </div>
      )}

      {/* Structured Rejection Bottom Sheet */}
      {rejectingBooking && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRejectingBooking(null)}
        >
          <form
            onSubmit={handleConfirmReject}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="w-10 h-1.5 rounded-full bg-outline-hairline mx-auto sm:hidden" />
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-terracotta-solid">
                  Tolak Permohonan Booking
                </span>
                <h3 className="text-base font-extrabold text-ink-primary mt-0.5">
                  {rejectingBooking.bookingCode} · {rejectingBooking.farmerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectingBooking(null)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-ink-primary block">Pilih Alasan Utama</span>
              {REJECTION_REASONS.map((reason) => (
                <label
                  key={reason}
                  className={`flex items-start gap-2.5 p-3 rounded-xl cursor-pointer text-xs transition-colors ${
                    selectedReason === reason
                      ? 'bg-terracotta-container text-on-terracotta font-semibold'
                      : 'bg-surface-kraft text-ink-primary'
                  }`}
                >
                  <input
                    type="radio"
                    name="rejectReason"
                    checked={selectedReason === reason}
                    onChange={() => setSelectedReason(reason)}
                    className="mt-0.5 accent-terracotta-solid"
                  />
                  <span>{reason}</span>
                </label>
              ))}
            </div>

            <div>
              <label className="text-xs font-bold text-ink-primary block mb-1">
                Saran Jadwal Alternatif / Catatan (Opsional)
              </label>
              <textarea
                rows={2}
                value={rejectionNotes}
                onChange={(e) => setRejectionNotes(e.target.value)}
                placeholder="Contoh: Silakan ajukan untuk tanggal 22 Des atau dibagi ke Gudang CAS Wanasari."
                className="w-full p-3 rounded-xl bg-pure-white border border-outline-hairline text-xs text-ink-primary"
              />
            </div>

            <button
              type="submit"
              disabled={busyActionId === rejectingBooking.id}
              className="w-full min-h-[48px] rounded-full bg-terracotta-solid text-pure-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <XCircle className="w-4 h-4" />
              <span>Kirim Penolakan ke Petani</span>
            </button>
          </form>
        </div>
      )}

      {/* Edit Warehouse Quota, Tariff & Telemetry Modal */}
      {editModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditModalOpen(false)}
        >
          <form
            onSubmit={handleSaveFacilityEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface-canvas rounded-t-3xl sm:rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-ink-primary">
                Perbarui Kuota, Tarif &amp; Sensor
              </h3>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">
                  Terisi Fisik (Ton)
                </label>
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, currentWarehouse.totalCapacityTons - currentWarehouse.bookedTons)}
                  value={editOccupied}
                  onChange={(e) => setEditOccupied(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">
                  Tarif / Ton / Bln (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={editTariff}
                  onChange={(e) => setEditTariff(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Suhu Ruang (°C)</label>
                <input
                  type="number"
                  step={0.1}
                  value={editTemp}
                  onChange={(e) => setEditTemp(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Kelembaban (%)</label>
                <input
                  type="number"
                  min={20}
                  max={100}
                  value={editRh}
                  onChange={(e) => setEditRh(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Nama PIC</label>
                <input
                  type="text"
                  value={editPicName}
                  onChange={(e) => setEditPicName(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink-primary block mb-1">Nomor Telepon</label>
                <input
                  type="tel"
                  value={editPicPhone}
                  onChange={(e) => setEditPicPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-full bg-sage-solid text-pure-white text-sm font-bold"
            >
              Simpan Perubahan Fasilitas
            </button>
          </form>
        </div>
      )}

      {/* Mobile-First 3-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Pengelola Gudang"
        className="fixed bottom-0 inset-x-0 z-30 bg-surface-canvas/95 backdrop-blur-md border-t border-outline-hairline"
      >
        <div className="max-w-lg mx-auto px-3 h-16 grid grid-cols-3 gap-1 items-center">
          {(
            [
              { id: 'inbox', label: 'Booking Masuk', icon: Inbox },
              { id: 'my_warehouse', label: 'Gudang Saya', icon: WarehouseIcon },
              { id: 'forecast', label: 'Prakiraan Panen', icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const pendingCount = warehouseBookings.filter((b) => b.status === 'pending').length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'bg-sage-container text-sage-solid' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.id === 'inbox' && pendingCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-terracotta-solid text-pure-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                      {pendingCount}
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
