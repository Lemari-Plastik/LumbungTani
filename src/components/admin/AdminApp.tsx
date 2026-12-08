import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileImage,
  FileSpreadsheet,
  LayoutDashboard,
  Mail,
  MapPin,
  Menu,
  Phone,
  Plus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Snowflake,
  Sprout,
  Truck,
  UserCheck,
  UserCircle2,
  Warehouse as WarehouseIcon,
  Wind,
  X,
  XCircle,
} from 'lucide-react';
import { useLumbungTani } from '../../context/LumbungTaniContext';
import { BREBES_KECAMATANS } from '../../data/seedData';
import {
  computeKecamatanMatrix,
  computeWeeklyForecast,
  exportRegionalCsv,
  formatNumberID,
  formatRupiah,
  getWarehouseFreeTons,
  getWarehouseUsedPct,
} from '../../lib/forecastEngine';
import { getSignedFarmerIdUrl } from '../../lib/supabase';
import type {
  FacilityType,
  FarmerVerificationStatus,
  KecamatanRiskRow,
  OperatorType,
  UserProfile,
} from '../../types/lumbungtani';
import {
  BrandMark,
  CommodityIcon,
  StatusBadge,
  SupplyBarChart,
} from '../common/AppPrimitives';
import { TabContentTransition } from '../common/MotionPrimitives';

type AdminSection =
  | 'dashboard'
  | 'reports'
  | 'farmer_verification'
  | 'verification'
  | 'schedule'
  | 'commodities'
  | 'regions'
  | 'thresholds';

type VerificationFilter = 'all' | 'pending' | 'verified' | 'needs_renewal';
type FarmerVerFilter = 'pending' | 'verified' | 'rejected' | 'all';

export const AdminApp: React.FC = () => {
  const {
    user,
    commodities,
    warehouses,
    plantingPlans,
    bookings,
    interventions,
    systemConfig,
    farmerApplicants,
    selectedCommodityId,
    setSelectedCommodityId,
    setRoleModalOpen,
    approveFarmer,
    rejectFarmer,
    verifyWarehouse,
    updateWarehouseChecklist,
    registerWarehouse,
    createIntervention,
    updateSystemThresholds,
    showToast,
  } = useLumbungTani();

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(4);
  const [matrixSearch, setMatrixSearch] = useState('');
  const [detailKecamatan, setDetailKecamatan] = useState<KecamatanRiskRow | null>(null);

  // Verification filters
  const [verFilter, setVerFilter] = useState<VerificationFilter>('all');
  const [verSearch, setVerSearch] = useState('');
  const [verKecFilter, setVerKecFilter] = useState('Semua Kecamatan');

  // Farmer Verification queue state
  const [farmerVerFilter, setFarmerVerFilter] = useState<FarmerVerFilter>('pending');
  const [farmerVerSearch, setFarmerVerSearch] = useState('');
  const [rejectingFarmer, setRejectingFarmer] = useState<UserProfile | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [previewDocModal, setPreviewDocModal] = useState<{
    farmerName: string;
    idNumber: string;
    url: string;
  } | null>(null);
  const [loadingDocUid, setLoadingDocUid] = useState<string | null>(null);

  // Booking schedule filter
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<string>('all');

  // Register new facility modal
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [newWhName, setNewWhName] = useState('');
  const [newWhOperator, setNewWhOperator] = useState<OperatorType>('BUMDes');
  const [newWhKec, setNewWhKec] = useState('Brebes');
  const [newWhAddress, setNewWhAddress] = useState('');
  const [newWhType, setNewWhType] = useState<FacilityType>('CAS');
  const [newWhCap, setNewWhCap] = useState(80);
  const [newWhTariff, setNewWhTariff] = useState(250000);
  const [newWhSubsidy, setNewWhSubsidy] = useState(20);
  const [newWhPicName, setNewWhPicName] = useState('');
  const [newWhPicPhone, setNewWhPicPhone] = useState('');

  // Quick intervention modal
  const [interventionModalOpen, setInterventionModalOpen] = useState(false);
  const [intTitle, setIntTitle] = useState('Peringatan Dini Panen Raya ke 42 PPL Brebes');
  const [intScope, setIntScope] = useState('Wanasari, Larangan & Brebes');
  const [intTargetTons, setIntTargetTons] = useState(1200);
  const [intDesc, setIntDesc] = useState(
    'Instruksi percepatan pendampingan booking cold storage bersubsidi APBD 20% dan koordinasi pasar induk.'
  );

  // Threshold editor state
  const [warnDraft, setWarnDraft] = useState<number>(systemConfig.warningThresholdPct);
  const [surplusDraft, setSurplusDraft] = useState<number>(systemConfig.surplusThresholdPct);

  const activeCommodity = useMemo(
    () => commodities.find((c) => c.id === selectedCommodityId) ?? commodities[0],
    [commodities, selectedCommodityId]
  );

  const regionalForecast = useMemo(
    () =>
      computeWeeklyForecast({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
      }),
    [activeCommodity, plantingPlans, systemConfig, warehouses]
  );

  const kecMatrix = useMemo(
    () =>
      computeKecamatanMatrix({
        commodity: activeCommodity,
        warehouses,
        plantingPlans,
        systemConfig,
      }),
    [activeCommodity, plantingPlans, systemConfig, warehouses]
  );

  const filteredMatrix = useMemo(() => {
    const q = matrixSearch.trim().toLowerCase();
    if (!q) return kecMatrix;
    return kecMatrix.filter((r) => r.kecamatan.toLowerCase().includes(q));
  }, [kecMatrix, matrixSearch]);

  const surplusKecCount = useMemo(
    () => kecMatrix.filter((r) => r.peakStatus === 'surplus').length,
    [kecMatrix]
  );

  const totalActiveAreaHa = useMemo(
    () => kecMatrix.reduce((sum, r) => sum + r.areaHa, 0),
    [kecMatrix]
  );

  const pendingWarehouses = useMemo(
    () => warehouses.filter((w) => w.verificationStatus === 'pending'),
    [warehouses]
  );

  const pendingFarmers = useMemo(
    () => farmerApplicants.filter((f) => f.verificationStatus === 'pending'),
    [farmerApplicants]
  );

  const filteredFarmerApplicants = useMemo(() => {
    const q = farmerVerSearch.trim().toLowerCase();
    return farmerApplicants
      .filter((f) => farmerVerFilter === 'all' || f.verificationStatus === farmerVerFilter)
      .filter((f) => {
        if (!q) return true;
        return (
          f.displayName.toLowerCase().includes(q) ||
          f.email.toLowerCase().includes(q) ||
          (f.farmerIdNumber || '').toLowerCase().includes(q) ||
          (f.poktanName || '').toLowerCase().includes(q) ||
          (f.kecamatan || '').toLowerCase().includes(q)
        );
      });
  }, [farmerApplicants, farmerVerFilter, farmerVerSearch]);

  const handleOpenFarmerDoc = async (farmer: UserProfile) => {
    if (!farmer.farmerIdDocUrl) {
      showToast('Petani ini belum mengunggah foto dokumen identitas.', 'info');
      return;
    }
    setLoadingDocUid(farmer.uid);
    try {
      const signed = await getSignedFarmerIdUrl(farmer.farmerIdDocUrl);
      if (!signed) {
        showToast('Gagal memuat dokumen identitas dari penyimpanan privat.', 'error');
        return;
      }
      setPreviewDocModal({
        farmerName: farmer.displayName,
        idNumber: farmer.farmerIdNumber || '-',
        url: signed,
      });
    } finally {
      setLoadingDocUid(null);
    }
  };

  const handleConfirmRejectFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingFarmer) return;
    const ok = await rejectFarmer(rejectingFarmer.uid, rejectReasonInput);
    if (ok) {
      setRejectingFarmer(null);
      setRejectReasonInput('');
    }
  };

  const verifiedWarehouses = useMemo(
    () => warehouses.filter((w) => w.verificationStatus === 'verified'),
    [warehouses]
  );

  const totalVerifiedCapacityTons = useMemo(
    () => verifiedWarehouses.reduce((sum, w) => sum + w.totalCapacityTons, 0),
    [verifiedWarehouses]
  );

  const totalUsedVerifiedTons = useMemo(
    () => verifiedWarehouses.reduce((sum, w) => sum + w.occupiedTons + w.bookedTons, 0),
    [verifiedWarehouses]
  );

  const avgOccupancyPct =
    totalVerifiedCapacityTons > 0
      ? Math.round((totalUsedVerifiedTons / totalVerifiedCapacityTons) * 100)
      : 0;

  const iotCompliancePct =
    warehouses.length > 0
      ? Math.round((warehouses.filter((w) => w.hasIoT).length / warehouses.length) * 100)
      : 0;

  const filteredDirectoryWarehouses = useMemo(() => {
    const q = verSearch.trim().toLowerCase();
    return warehouses
      .filter((w) => {
        if (verFilter === 'pending') return w.verificationStatus === 'pending';
        if (verFilter === 'verified') return w.verificationStatus === 'verified';
        if (verFilter === 'needs_renewal') return w.verificationStatus === 'needs_renewal';
        return true;
      })
      .filter((w) => verKecFilter === 'Semua Kecamatan' || w.kecamatan === verKecFilter)
      .filter((w) => {
        if (!q) return true;
        return (
          w.name.toLowerCase().includes(q) ||
          w.kecamatan.toLowerCase().includes(q) ||
          w.operatorType.toLowerCase().includes(q)
        );
      });
  }, [verFilter, verKecFilter, verSearch, warehouses]);

  const filteredScheduleBookings = useMemo(() => {
    if (scheduleStatusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === scheduleStatusFilter);
  }, [bookings, scheduleStatusFilter]);

  const handleExportSummary = () => {
    exportRegionalCsv(kecMatrix, activeCommodity.name);
    showToast(`Laporan CSV neraca ${activeCommodity.name} berhasil diunduh.`, 'success');
  };

  const handleRegisterWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhName.trim()) return;
    const ok = await registerWarehouse({
      name: newWhName,
      operatorType: newWhOperator,
      kecamatan: newWhKec,
      address: newWhAddress || `Kec. ${newWhKec}, Kab. Brebes`,
      facilityType: newWhType,
      totalCapacityTons: newWhCap,
      tariffPerTon: newWhTariff,
      subsidyPercent: newWhSubsidy,
      picName: newWhPicName || 'Pengelola BUMDes',
      picPhone: newWhPicPhone || '0812-3000-4000',
    });
    if (ok) {
      setRegisterModalOpen(false);
      setNewWhName('');
      setNewWhAddress('');
      setSection('verification');
    }
  };

  const handleCreateIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await createIntervention({
      title: intTitle,
      category: 'peringatan_ppl',
      status: 'terkirim',
      description: intDesc,
      targetTons: intTargetTons,
      realizedTons: 0,
      kecamatanScope: intScope,
    });
    if (ok) {
      setInterventionModalOpen(false);
    }
  };

  const navGroups: {
    groupLabel: string;
    items: {
      id: AdminSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }[];
  }[] = [
    {
      groupLabel: 'PEMANTAUAN',
      items: [
        { id: 'dashboard', label: 'Dasbor Wilayah', icon: LayoutDashboard },
        { id: 'reports', label: 'Laporan & Ekspor', icon: FileSpreadsheet },
      ],
    },
    {
      groupLabel: 'OPERASIONAL',
      items: [
        {
          id: 'farmer_verification',
          label: 'Verifikasi Petani',
          icon: UserCheck,
          badge: pendingFarmers.length,
        },
        {
          id: 'verification',
          label: 'Verifikasi Gudang',
          icon: ShieldCheck,
          badge: pendingWarehouses.length,
        },
        { id: 'schedule', label: 'Jadwal Bongkar-Muat', icon: Truck },
      ],
    },
    {
      groupLabel: 'DATA MASTER & PARAMETER',
      items: [
        { id: 'commodities', label: 'Komoditas', icon: Sprout },
        { id: 'regions', label: 'Wilayah & Sentra', icon: MapPin },
        { id: 'thresholds', label: 'Ambang Status', icon: Sliders },
      ],
    },
  ];

  const sectionTitleMap: Record<AdminSection, string> = {
    dashboard: 'Dasbor Wilayah',
    reports: 'Laporan & Ekspor',
    farmer_verification: 'Verifikasi Petani',
    verification: 'Verifikasi Gudang',
    schedule: 'Jadwal Bongkar-Muat',
    commodities: 'Data Master Komoditas',
    regions: 'Wilayah & Sentra Brebes',
    thresholds: 'Parameter Ambang Status',
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-container text-on-sage text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-sage-solid" />
            <span>Pemerintah Kab. Brebes</span>
          </span>
          <div className="flex items-center gap-2.5">
            <BrandMark size="md" />
            <div>
              <span className="text-base font-extrabold text-ink-primary block leading-tight">
                LumbungTani Dinas
              </span>
              <span className="text-[11px] text-ink-muted block">
                Dinas Pertanian &amp; Ketahanan Pangan
              </span>
            </div>
          </div>
        </div>

        <nav className="space-y-5" aria-label="Menu Admin Dinas">
          {navGroups.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <p className="px-3 text-[10px] font-extrabold tracking-widest text-ink-muted uppercase">
                {group.groupLabel}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-sage-container text-on-sage'
                        : 'text-ink-primary/80 hover:bg-surface-kraft-high'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-ochre-container text-on-ochre text-[10px] font-extrabold tabular-nums">
                        {item.badge} Baru
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Officer Profile + Role Switch Trigger */}
      <button
        type="button"
        onClick={() => setRoleModalOpen(true)}
        className="w-full text-left bg-surface-kraft-high/80 hover:bg-surface-kraft-high rounded-xl p-3 flex items-center gap-2.5 transition-colors"
      >
        <div className="w-9 h-9 rounded-full bg-sage-solid text-pure-white flex items-center justify-center shrink-0">
          <UserCircle2 className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold text-ink-primary truncate">
            {user?.displayName || 'Ir. Bambang S., M.Si'}
          </p>
          <p className="text-[11px] text-ink-muted truncate">Kabid Hortikultura · Akun Admin</p>
        </div>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-canvas text-ink-primary flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-surface-kraft border-r border-outline-hairline sticky top-0 h-screen overflow-y-auto">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 lg:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] bg-surface-kraft h-full overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-canvas flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-surface-canvas/95 backdrop-blur-sm border-b border-outline-hairline">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden min-w-[42px] min-h-[42px] rounded-xl bg-surface-kraft flex items-center justify-center"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <span className="hidden sm:inline">Dinas Pertanian Brebes</span>
                  <span className="hidden sm:inline">/</span>
                  <strong className="text-ink-primary font-bold truncate">
                    {sectionTitleMap[section]}
                  </strong>
                </div>
                <p className="text-[11px] text-ink-muted hidden sm:block">
                  {systemConfig.activeSeason} · Kabupaten Brebes
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportSummary}
                className="min-h-[40px] px-3.5 rounded-full bg-surface-kraft text-ink-primary text-xs font-bold flex items-center gap-1.5 hover:bg-surface-kraft-high transition-colors"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Unduh Ringkasan</span>
              </button>
              <button
                type="button"
                onClick={() => setRoleModalOpen(true)}
                className="min-h-[40px] px-3.5 rounded-full bg-sage-container text-on-sage text-xs font-bold flex items-center gap-1.5 hover:bg-sage-base/30 transition-colors"
              >
                <UserCircle2 className="w-4 h-4" />
                <span>Akun Admin</span>
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl w-full mx-auto px-4 lg:px-6 py-5 space-y-6">
          <TabContentTransition tabKey={section}>
          {/* SECTION 1: DASBOR WILAYAH */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* Early Warning Surplus Banner */}
              {surplusKecCount > 0 && (
                <section className="bg-terracotta-container rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-terracotta-solid text-pure-white flex items-center justify-center shrink-0">
                      <AlertOctagon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-terracotta-solid text-pure-white text-[10px] font-extrabold uppercase tracking-wider">
                        Peringatan Surplus Wilayah
                      </span>
                      <h1 className="text-base sm:text-lg font-extrabold text-ink-primary">
                        {surplusKecCount} Kecamatan Terdeteksi Risiko Panen Melimpah Melebihi Kapasitas Gudang
                      </h1>
                      <p className="text-xs text-on-terracotta/90 leading-relaxed max-w-3xl">
                        Proyeksi lonjakan produksi {activeCommodity.name} mencapai{' '}
                        <strong className="tabular-nums">
                          {formatNumberID(regionalForecast.peakWeek.totalTons)} Ton
                        </strong>{' '}
                        pada {regionalForecast.peakWeek.weekLabel} ({regionalForecast.peakWeek.dateRange}). Rekomendasi: koordinasi penyerapan pasar induk dan aktivasi subsidi sewa CAS BUMDes.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInterventionModalOpen(true)}
                    className="min-h-[46px] px-5 rounded-full bg-terracotta-solid text-pure-white text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>Ambil Tindakan Tanggap</span>
                  </button>
                </section>
              )}

              {/* Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <span className="text-xs font-bold text-ink-muted mr-1">KOMODITAS:</span>
                  {commodities.map((c) => {
                    const selected = c.id === activeCommodity.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCommodityId(c.id)}
                        className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          selected
                            ? 'bg-pure-white text-ink-primary ring-2 ring-sage-solid'
                            : 'bg-surface-kraft text-ink-primary hover:bg-surface-kraft-high'
                        }`}
                      >
                        <CommodityIcon iconKey={c.iconKey} className="w-3.5 h-3.5 text-sage-solid" />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-2 rounded-xl bg-surface-kraft text-xs font-semibold text-ink-primary flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-sage-solid" />
                    <span>{systemConfig.activeSeason}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleExportSummary}
                    className="min-h-[40px] px-4 rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center gap-1.5 hover:bg-primary transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Ekspor Data (CSV)</span>
                  </button>
                </div>
              </div>

              {/* 4 Hero KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-surface-kraft rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
                    <span>TOTAL LUAS TANAM AKTIF</span>
                    <Sprout className="w-4 h-4 text-sage-solid" />
                  </div>
                  <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                    {formatNumberID(totalActiveAreaHa, 0)}{' '}
                    <span className="text-sm font-semibold text-ink-muted">Ha</span>
                  </p>
                  <p className="text-xs text-sage-solid font-semibold">
                    {plantingPlans.length} catatan tanam lapangan terhubung
                  </p>
                </div>

                <div className="bg-surface-kraft rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
                    <span>PROYEKSI PANEN 12 MINGGU</span>
                    <BarChart3 className="w-4 h-4 text-ochre-solid" />
                  </div>
                  <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                    {formatNumberID(regionalForecast.totalProjectedTons)}{' '}
                    <span className="text-sm font-semibold text-ink-muted">Ton</span>
                  </p>
                  <p className="text-xs text-terracotta-solid font-semibold tabular-nums">
                    Puncak {regionalForecast.peakWeek.weekLabel}:{' '}
                    {formatNumberID(regionalForecast.peakWeek.totalTons)} Ton
                  </p>
                </div>

                <div className="bg-surface-kraft rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
                    <span>KAPASITAS GUDANG RESMI</span>
                    <WarehouseIcon className="w-4 h-4 text-slate-solid" />
                  </div>
                  <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                    {formatNumberID(totalVerifiedCapacityTons)}{' '}
                    <span className="text-sm font-semibold text-ink-muted">Ton</span>
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {verifiedWarehouses.length} Fasilitas Resmi · Terisi {avgOccupancyPct}%
                  </p>
                </div>

                <div
                  className={`rounded-2xl p-4 space-y-2 ${
                    regionalForecast.peakWeek.status === 'surplus'
                      ? 'bg-terracotta-container'
                      : regionalForecast.peakWeek.status === 'waspada'
                      ? 'bg-ochre-container'
                      : 'bg-sage-container'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-ink-primary">
                    <span>RASIO NERACA PUNCAK</span>
                    <AlertTriangle className="w-4 h-4 text-terracotta-solid" />
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-3xl font-extrabold text-ink-primary tabular-nums">
                      {(regionalForecast.peakWeek.ratioPct / 100).toFixed(2)}x
                    </p>
                    <StatusBadge status={regionalForecast.peakWeek.status} compact />
                  </div>
                  <p className="text-xs text-ink-primary/80 tabular-nums">
                    {regionalForecast.peakWeek.surplusTons > 0
                      ? `Defisit simpan puncak: -${formatNumberID(regionalForecast.peakWeek.surplusTons)} Ton`
                      : 'Kapasitas mingguan masih mencukupi'}
                  </p>
                </div>
              </div>

              {/* 12-Week Chart + Field Interventions Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <section className="xl:col-span-8 bg-surface-kraft rounded-2xl p-5 space-y-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sage-solid">
                      Simulasi Neraca Mingguan
                    </span>
                    <h2 className="text-lg font-extrabold text-ink-primary">
                      Proyeksi Neraca Pasokan {activeCommodity.name} Brebes (12 Minggu)
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Perbandingan estimasi panen lapangan terhadap daya serap ruang dingin dan pasar terbuka.
                    </p>
                  </div>

                  <div className="bg-pure-white rounded-xl p-4">
                    <SupplyBarChart
                      points={regionalForecast.points}
                      selectedWeekIndex={selectedWeekIndex}
                      onSelectWeek={setSelectedWeekIndex}
                      height={250}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-[11px] text-ink-muted block">Estimasi Risiko Harga</span>
                      <strong className="text-sm font-extrabold text-terracotta-solid block mt-1">
                        {activeCommodity.priceRiskRange}
                      </strong>
                      <span className="text-[11px] text-ink-muted">Jika tanpa alokasi dingin</span>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-[11px] text-ink-muted block">Defisit Puncak ({regionalForecast.peakWeek.weekLabel})</span>
                      <strong className="text-sm font-extrabold text-ink-primary tabular-nums block mt-1">
                        {formatNumberID(regionalForecast.peakWeek.surplusTons)} Ton
                      </strong>
                      <span className="text-[11px] text-ink-muted">Perlu dialihkan antar sentra</span>
                    </div>
                    <div className="bg-surface-canvas rounded-xl p-3.5">
                      <span className="text-[11px] text-ink-muted block">Program Intervensi Aktif</span>
                      <strong className="text-sm font-extrabold text-sage-solid tabular-nums block mt-1">
                        {interventions.length} Program Berjalan
                      </strong>
                      <span className="text-[11px] text-ink-muted">Subsidi, distribusi &amp; pengering</span>
                    </div>
                  </div>
                </section>

                {/* Right Column: Interventions + Quick Policy Actions */}
                <div className="xl:col-span-4 space-y-4">
                  <section className="bg-surface-kraft rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-extrabold text-ink-primary">
                        Status Intervensi Lapangan
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-slate-container text-on-slate text-[11px] font-bold">
                        {interventions.length} Aktif
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {interventions.slice(0, 4).map((item) => {
                        const pct =
                          item.targetTons > 0
                            ? Math.min(100, Math.round((item.realizedTons / item.targetTons) * 100))
                            : 100;
                        return (
                          <div key={item.id} className="bg-surface-canvas rounded-xl p-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-xs font-extrabold text-ink-primary">{item.title}</h3>
                              <span className="px-2 py-0.5 rounded-md bg-sage-container text-on-sage text-[10px] font-bold uppercase shrink-0">
                                {item.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-muted leading-relaxed">
                              {item.description}
                            </p>
                            {item.targetTons > 0 && (
                              <div className="space-y-1">
                                <div className="w-full h-1.5 rounded-full bg-surface-kraft-high overflow-hidden">
                                  <div
                                    className="h-full bg-sage-solid rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <div className="flex justify-between text-[10px] text-ink-muted tabular-nums">
                                  <span>Realisasi {pct}%</span>
                                  <span>
                                    {formatNumberID(item.realizedTons)} / {formatNumberID(item.targetTons)} Ton
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="bg-surface-kraft rounded-2xl p-4 space-y-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted block">
                      Keputusan Strategis · Rekomendasi Cepat
                    </span>
                    <button
                      type="button"
                      onClick={() => setInterventionModalOpen(true)}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-terracotta-solid text-pure-white text-xs font-bold flex items-center justify-between hover:opacity-95 transition-opacity"
                    >
                      <span className="flex items-center gap-2">
                        <Send className="w-4 h-4" />
                        <span>Kirim Peringatan ke 42 PPL</span>
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('verification')}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-slate-container text-on-slate text-xs font-bold flex items-center justify-between hover:bg-slate-base/30 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verifikasi Gudang Baru ({pendingWarehouses.length})</span>
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('thresholds')}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-surface-canvas text-ink-primary text-xs font-bold flex items-center justify-between hover:bg-surface-kraft-high transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Sliders className="w-4 h-4" />
                        <span>Atur Ambang Peringatan</span>
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </section>
                </div>
              </div>

              {/* Regional Risk Matrix Table */}
              <section className="bg-surface-kraft rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sage-solid">
                      Pemantauan Spasial 6 Pekan Terdekat
                    </span>
                    <h2 className="text-lg font-extrabold text-ink-primary">
                      Matriks Sebaran Status Risiko per Kecamatan
                    </h2>
                  </div>
                  <div className="relative sm:w-64">
                    <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={matrixSearch}
                      onChange={(e) => setMatrixSearch(e.target.value)}
                      placeholder="Cari nama kecamatan..."
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-surface-canvas text-xs text-ink-primary"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto bg-surface-canvas rounded-xl">
                  <table className="w-full text-left border-collapse min-w-[760px]">
                    <thead>
                      <tr className="border-b border-outline-hairline text-[11px] font-extrabold text-ink-muted uppercase">
                        <th className="py-3 px-4">Kecamatan</th>
                        <th className="py-3 px-3 text-right">Luas (Ha)</th>
                        <th className="py-3 px-3 text-right">Est. Panen</th>
                        <th className="py-3 px-3">Fasilitas Gudang</th>
                        {['M1', 'M2', 'M3', 'M4', 'M5', 'M6'].map((m) => (
                          <th key={m} className="py-3 px-2 text-center">
                            {m}
                          </th>
                        ))}
                        <th className="py-3 px-4 text-right">Tindakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-hairline text-xs">
                      {filteredMatrix.map((row) => (
                        <tr key={row.kecamatan} className="hover:bg-surface-kraft/50">
                          <td className="py-3 px-4">
                            <p className="font-extrabold text-ink-primary">Kec. {row.kecamatan}</p>
                            <p className="text-[11px] text-ink-muted">
                              {row.villagesCount} Desa · {row.poktanCount} Poktan
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums">
                            {formatNumberID(row.areaHa, 0)}
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                            {formatNumberID(row.estimatedHarvestTons)} T
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-container text-on-slate text-[11px] font-semibold">
                              <WarehouseIcon className="w-3 h-3" />
                              {row.warehouseSummary}
                            </span>
                          </td>
                          {row.weeklyRatios.map((ratio, idx) => {
                            const isSurplus = ratio > systemConfig.surplusThresholdPct;
                            const isWarn =
                              !isSurplus && ratio >= systemConfig.warningThresholdPct;
                            return (
                              <td key={idx} className="py-3 px-1.5 text-center">
                                <span
                                  className={`inline-block min-w-[54px] px-2 py-1 rounded-lg text-[11px] font-bold tabular-nums ${
                                    isSurplus
                                      ? 'bg-terracotta-container text-on-terracotta'
                                      : isWarn
                                      ? 'bg-ochre-container text-on-ochre'
                                      : 'bg-sage-container text-on-sage'
                                  }`}
                                >
                                  {isSurplus ? `${ratio}%` : isWarn ? `${ratio}%` : 'Aman'}
                                </span>
                              </td>
                            );
                          })}
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setDetailKecamatan(row)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap ${
                                row.peakStatus === 'surplus'
                                  ? 'bg-terracotta-solid text-pure-white'
                                  : 'bg-surface-kraft text-ink-primary hover:bg-surface-kraft-high'
                              }`}
                            >
                              {row.peakStatus === 'surplus' ? 'Intervensi Penuh' : 'Detail Wilayah'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* SECTION 2: VERIFIKASI GUDANG */}
          {section === 'verification' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-container text-on-sage text-[11px] font-bold mb-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-sage-solid" />
                    <span>Otoritas Sertifikasi &amp; Standardisasi Pascapanen</span>
                  </span>
                  <h1 className="text-2xl font-extrabold text-ink-primary">
                    Verifikasi Fasilitas Gudang &amp; Cold Storage
                  </h1>
                  <p className="text-xs text-ink-muted mt-1 max-w-2xl">
                    Pemeriksaan legalitas, sertifikasi SNI/CAS, kapasitas ruang dingin, dan penyematan lencana resmi Dinas Pertanian Kab. Brebes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setRegisterModalOpen(true)}
                  className="min-h-[46px] px-5 rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-primary transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Daftarkan Fasilitas BUMDes/Swasta Baru</span>
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: 'Semua Fasilitas', count: warehouses.length },
                    { id: 'pending', label: 'Menunggu Verifikasi', count: pendingWarehouses.length },
                    { id: 'verified', label: 'Terverifikasi Resmi', count: verifiedWarehouses.length },
                    {
                      id: 'needs_renewal',
                      label: 'Perlu Pembaruan Izin',
                      count: warehouses.filter((w) => w.verificationStatus === 'needs_renewal').length,
                    },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setVerFilter(t.id)}
                    className={`min-h-[40px] px-4 rounded-full text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      verFilter === t.id
                        ? 'bg-sage-container text-on-sage ring-2 ring-sage-solid/40'
                        : 'bg-surface-kraft text-ink-primary'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-pure-white/80 text-[10px] font-extrabold tabular-nums">
                      {t.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* 3 Verification KPIs */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-surface-kraft rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <ShieldCheck className="w-5 h-5 text-sage-solid" />
                    <span className="px-2 py-0.5 rounded-md bg-sage-container text-on-sage text-[11px] font-bold">
                      {verifiedWarehouses.length} Fasilitas Aktif
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-ink-primary tabular-nums">
                    {formatNumberID(totalVerifiedCapacityTons)}{' '}
                    <span className="text-sm font-semibold text-ink-muted">Ton</span>
                  </p>
                  <p className="text-xs font-bold text-ink-primary">Daya Tampung Bersertifikasi</p>
                  <p className="text-[11px] text-ink-muted">
                    Tingkat keterisian rata-rata {avgOccupancyPct}% (Aman)
                  </p>
                </div>

                <div className="bg-ochre-container/60 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <ClipboardList className="w-5 h-5 text-ochre-solid" />
                    <span className="px-2 py-0.5 rounded-md bg-ochre-container text-on-ochre text-[11px] font-bold">
                      Prioritas Review
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-ink-primary tabular-nums">
                    {pendingWarehouses.length}{' '}
                    <span className="text-sm font-semibold text-ink-muted">Pengajuan</span>
                  </p>
                  <p className="text-xs font-bold text-ink-primary">Menunggu Pemeriksaan Lapangan</p>
                  <p className="text-[11px] text-ink-muted">
                    Validasi berkas fisik, izin genset, dan kalibrasi sensor CAS.
                  </p>
                </div>

                <div className="bg-slate-container/60 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Radio className="w-5 h-5 text-slate-solid" />
                    <span className="px-2 py-0.5 rounded-md bg-slate-container text-on-slate text-[11px] font-bold">
                      Telemetri IoT
                    </span>
                  </div>
                  <p className="text-2xl font-extrabold text-ink-primary tabular-nums">
                    {iotCompliancePct}%{' '}
                    <span className="text-sm font-semibold text-ink-muted">Terhubung</span>
                  </p>
                  <p className="text-xs font-bold text-ink-primary">Kepatuhan Sensor IoT Ruang</p>
                  <p className="text-[11px] text-ink-muted">
                    Pemantauan suhu &amp; RH untuk mencegah susut bobot panen.
                  </p>
                </div>
              </div>

              {/* Pending Verification Queue Cards */}
              {pendingWarehouses.length > 0 && (
                <section className="space-y-3">
                  <div>
                    <h2 className="text-base font-extrabold text-ink-primary">
                      Antrean Pengajuan Verifikasi Baru ({pendingWarehouses.length})
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Centang kelengkapan berkas teknis lalu sematkan Lencana Resmi Dinas agar langsung tampil di aplikasi petani.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {pendingWarehouses.map((wh) => {
                      const allChecksValid =
                        wh.docNibValid && wh.docCalibrationValid && wh.docGensetValid && wh.docEnvValid;
                      return (
                        <article
                          key={wh.id}
                          className="bg-surface-kraft rounded-2xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <div className="w-11 h-11 rounded-xl bg-slate-container text-slate-solid flex items-center justify-center shrink-0">
                                  {wh.facilityType === 'Blower' ? (
                                    <Wind className="w-5 h-5" />
                                  ) : (
                                    <Snowflake className="w-5 h-5" />
                                  )}
                                </div>
                                <div>
                                  <h3 className="text-base font-extrabold text-ink-primary">{wh.name}</h3>
                                  <p className="text-xs text-ink-muted mt-0.5">
                                    {wh.operatorType} · {wh.address}
                                  </p>
                                  {wh.submittedAgoLabel && (
                                    <span className="text-[11px] text-sage-solid font-semibold">
                                      {wh.submittedAgoLabel}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                                  allChecksValid
                                    ? 'bg-sage-container text-on-sage'
                                    : 'bg-ochre-container text-on-ochre'
                                }`}
                              >
                                {allChecksValid ? 'Siap Disahkan' : 'Perlu Cek Berkas'}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2 bg-surface-canvas rounded-xl p-3 text-xs">
                              <div>
                                <span className="text-[11px] text-ink-muted block">Tipe</span>
                                <strong className="text-ink-primary">{wh.facilityType}</strong>
                              </div>
                              <div>
                                <span className="text-[11px] text-ink-muted block">Kapasitas</span>
                                <strong className="text-ink-primary tabular-nums">
                                  {wh.totalCapacityTons} Ton
                                </strong>
                              </div>
                              <div>
                                <span className="text-[11px] text-ink-muted block">Kecamatan</span>
                                <strong className="text-ink-primary">{wh.kecamatan}</strong>
                              </div>
                            </div>

                            {/* Interactive Document Verification Checklist */}
                            <div className="space-y-2">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted block">
                                Status Dokumen &amp; Kalibrasi (Ketuk untuk verifikasi)
                              </span>
                              {(
                                [
                                  {
                                    key: 'docNibValid' as const,
                                    label: 'Nomor Induk Berusaha (NIB) / Rekomendasi PPL',
                                    val: wh.docNibValid,
                                  },
                                  {
                                    key: 'docCalibrationValid' as const,
                                    label: 'Sertifikat Kalibrasi Sensor Suhu & Kelembaban',
                                    val: wh.docCalibrationValid,
                                  },
                                  {
                                    key: 'docGensetValid' as const,
                                    label: 'Uji Beban Listrik & Genset Cadangan Otomatis',
                                    val: wh.docGensetValid,
                                  },
                                  {
                                    key: 'docEnvValid' as const,
                                    label: 'Izin Lingkungan & Kepemilikan Lahan Bangunan',
                                    val: wh.docEnvValid,
                                  },
                                ] as const
                              ).map((docItem) => (
                                <button
                                  key={docItem.key}
                                  type="button"
                                  onClick={() =>
                                    void updateWarehouseChecklist(wh.id, {
                                      [docItem.key]: !docItem.val,
                                    })
                                  }
                                  className="w-full text-left bg-surface-canvas hover:bg-pure-white rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors"
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <CheckCircle2
                                      className={`w-4 h-4 shrink-0 ${
                                        docItem.val ? 'text-sage-solid' : 'text-terracotta-solid'
                                      }`}
                                    />
                                    <span className="truncate font-medium text-ink-primary">
                                      {docItem.label}
                                    </span>
                                  </span>
                                  <span
                                    className={`text-[11px] font-bold shrink-0 ${
                                      docItem.val ? 'text-sage-solid' : 'text-terracotta-solid'
                                    }`}
                                  >
                                    {docItem.val ? 'Lengkap' : 'Belum'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void verifyWarehouse(wh.id, 'Verifikasi Dinas')}
                            className={`w-full min-h-[46px] rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                              allChecksValid
                                ? 'bg-sage-solid text-pure-white hover:bg-primary'
                                : 'bg-ochre-solid text-pure-white hover:opacity-95'
                            }`}
                          >
                            <Award className="w-4 h-4" />
                            <span>
                              {allChecksValid
                                ? 'Setujui & Sematkan Lencana Resmi'
                                : 'Sahkan & Lengkapi Secara Administratif'}
                            </span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Verified Facilities Table */}
              <section className="bg-surface-kraft rounded-2xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-ink-primary">
                      Daftar Fasilitas Penyimpanan ({filteredDirectoryWarehouses.length})
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Pantau okupansi live, kepatuhan tarif subsidi APBD, dan status lencana.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={verSearch}
                        onChange={(e) => setVerSearch(e.target.value)}
                        placeholder="Cari gudang..."
                        className="min-h-[40px] pl-9 pr-3 rounded-xl bg-surface-canvas text-xs text-ink-primary"
                      />
                    </div>
                    <select
                      value={verKecFilter}
                      onChange={(e) => setVerKecFilter(e.target.value)}
                      className="min-h-[40px] px-3 rounded-xl bg-surface-canvas text-xs font-semibold text-ink-primary"
                    >
                      {BREBES_KECAMATANS.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto bg-surface-canvas rounded-xl">
                  <table className="w-full text-left border-collapse min-w-[780px]">
                    <thead>
                      <tr className="border-b border-outline-hairline text-[11px] font-extrabold text-ink-muted uppercase">
                        <th className="py-3 px-4">Fasilitas &amp; Lokasi</th>
                        <th className="py-3 px-3">Tipe</th>
                        <th className="py-3 px-3 text-right">Kapasitas</th>
                        <th className="py-3 px-3">Okupansi Live</th>
                        <th className="py-3 px-3">Tarif &amp; Subsidi</th>
                        <th className="py-3 px-3">Telemetri</th>
                        <th className="py-3 px-4">Lencana</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-hairline text-xs">
                      {filteredDirectoryWarehouses.map((wh) => {
                        const used = wh.occupiedTons + wh.bookedTons;
                        const pct = getWarehouseUsedPct(wh);
                        const free = getWarehouseFreeTons(wh);
                        return (
                          <tr key={wh.id} className="hover:bg-surface-kraft/50">
                            <td className="py-3 px-4">
                              <p className="font-extrabold text-ink-primary">{wh.name}</p>
                              <p className="text-[11px] text-ink-muted">
                                Kec. {wh.kecamatan} · {wh.operatorType}
                              </p>
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-solid">
                              {wh.facilityTypeLabel}
                            </td>
                            <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                              {formatNumberID(wh.totalCapacityTons)} T
                            </td>
                            <td className="py-3 px-3 min-w-[160px]">
                              <div className="flex justify-between text-[11px] mb-1 tabular-nums">
                                <span className="font-bold">
                                  {used} T ({pct}%)
                                </span>
                                <span className="text-sage-solid font-semibold">Sisa {free} T</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-surface-kraft-high overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct >= 80 ? 'bg-terracotta-solid' : 'bg-sage-solid'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-bold tabular-nums block">
                                {formatRupiah(wh.tariffPerTon)}/bln
                              </span>
                              {wh.subsidyPercent > 0 ? (
                                <span className="text-[10px] font-bold text-sage-solid">
                                  Subsidi APBD {wh.subsidyPercent}%
                                </span>
                              ) : (
                                <span className="text-[10px] text-ink-muted">Non-Subsidi</span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-[11px] tabular-nums">
                              {wh.hasIoT
                                ? `${wh.telemetryTempC}°C · RH ${wh.telemetryRhPercent}%`
                                : 'Manual / Blower'}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${
                                  wh.verificationStatus === 'verified'
                                    ? 'bg-slate-container text-on-slate'
                                    : 'bg-ochre-container text-on-ochre'
                                }`}
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>{wh.badgeLabel}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* SECTION 2B: VERIFIKASI PETANI */}
          {section === 'farmer_verification' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-ink-primary">
                    Antrean Verifikasi Petani Asli
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Periksa keabsahan email, NIK KTP / Kartu Tani, dan Poktan sebelum mengaktifkan akses Portal Petani.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-xl bg-ochre-container text-on-ochre text-xs font-extrabold tabular-nums">
                    {pendingFarmers.length} Menunggu Persetujuan
                  </span>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="bg-surface-kraft rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'pending', label: 'Menunggu' },
                      { id: 'verified', label: 'Terverifikasi' },
                      { id: 'rejected', label: 'Ditolak' },
                      { id: 'all', label: 'Semua' },
                    ] as { id: FarmerVerFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFarmerVerFilter(tab.id)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                        farmerVerFilter === tab.id
                          ? 'bg-sage-solid text-pure-white'
                          : 'bg-surface-canvas text-ink-primary hover:bg-surface-kraft-high'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-72">
                  <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={farmerVerSearch}
                    onChange={(e) => setFarmerVerSearch(e.target.value)}
                    placeholder="Cari nama, NIK, email, atau Poktan..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-canvas border border-outline-hairline text-xs text-ink-primary focus:outline-none focus:ring-2 focus:ring-sage-solid"
                  />
                </div>
              </div>

              {/* Applicants List */}
              {filteredFarmerApplicants.length === 0 ? (
                <div className="bg-surface-kraft rounded-2xl p-8 text-center space-y-2">
                  <UserCheck className="w-8 h-8 text-sage-solid mx-auto" />
                  <p className="text-sm font-bold text-ink-primary">
                    Tidak ada pengajuan petani pada kategori ini
                  </p>
                  <p className="text-xs text-ink-muted">
                    Seluruh pengajuan petani baru yang mendaftar melalui portal akan muncul otomatis di sini.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredFarmerApplicants.map((farmer) => {
                    const statusBadge: Record<
                      FarmerVerificationStatus,
                      { label: string; cls: string }
                    > = {
                      pending: {
                        label: 'Menunggu Verifikasi',
                        cls: 'bg-ochre-container text-on-ochre',
                      },
                      verified: {
                        label: 'Petani Terverifikasi',
                        cls: 'bg-sage-container text-on-sage',
                      },
                      rejected: {
                        label: 'Ditolak',
                        cls: 'bg-terracotta-container text-on-terracotta',
                      },
                    };
                    const badge = statusBadge[farmer.verificationStatus] ?? statusBadge.pending;
                    const idTypeLabel =
                      farmer.farmerIdType === 'ktp'
                        ? 'KTP (NIK)'
                        : farmer.farmerIdType === 'kartu_tani'
                        ? 'Kartu Tani'
                        : farmer.farmerIdType === 'simluhtan'
                        ? 'ID Simluhtan'
                        : 'Belum diisi';

                    return (
                      <div
                        key={farmer.uid}
                        className="bg-surface-kraft rounded-2xl p-5 space-y-4 border border-outline-hairline/50"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-extrabold text-ink-primary truncate">
                              {farmer.displayName}
                            </h3>
                            <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5 truncate">
                              <Mail className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{farmer.email}</span>
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 bg-surface-canvas rounded-xl p-3 text-xs">
                          <div>
                            <span className="text-[11px] text-ink-muted block">
                              Identitas ({idTypeLabel})
                            </span>
                            <span className="font-mono font-bold text-ink-primary flex items-center gap-1 mt-0.5">
                              <CreditCard className="w-3.5 h-3.5 text-sage-solid shrink-0" />
                              <span className="truncate">{farmer.farmerIdNumber || '—'}</span>
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-ink-muted block">Status Email</span>
                            <span
                              className={`inline-flex items-center gap-1 font-bold mt-0.5 ${
                                farmer.emailVerified === false
                                  ? 'text-ochre-solid'
                                  : 'text-sage-solid'
                              }`}
                            >
                              {farmer.emailVerified === false ? (
                                <>
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>Belum Konfirmasi</span>
                                </>
                              ) : (
                                <>
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                  <span>Email Terverifikasi</span>
                                </>
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-ink-muted block">Kelompok Tani</span>
                            <span className="font-bold text-ink-primary block truncate mt-0.5">
                              {farmer.poktanName || '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-ink-muted block">Wilayah &amp; Kontak</span>
                            <span className="font-semibold text-ink-primary flex items-center gap-1 mt-0.5 truncate">
                              <Phone className="w-3 h-3 text-ink-muted shrink-0" />
                              <span className="truncate">
                                {farmer.kecamatan || 'Brebes'} · {farmer.phone || '—'}
                              </span>
                            </span>
                          </div>
                        </div>

                        {farmer.verificationNotes && (
                          <div className="rounded-xl bg-terracotta-container/70 p-2.5 text-xs text-on-terracotta">
                            <strong>Catatan Penolakan:</strong> {farmer.verificationNotes}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {farmer.farmerIdDocUrl ? (
                            <button
                              type="button"
                              disabled={loadingDocUid === farmer.uid}
                              onClick={() => void handleOpenFarmerDoc(farmer)}
                              className="min-h-[38px] px-3.5 rounded-full bg-surface-canvas border border-outline-hairline text-ink-primary text-xs font-bold inline-flex items-center gap-1.5 hover:bg-surface-kraft-high transition-colors"
                            >
                              <FileImage className="w-3.5 h-3.5 text-sage-solid" />
                              <span>
                                {loadingDocUid === farmer.uid ? 'Memuat...' : 'Lihat Foto ID'}
                              </span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-ink-muted">
                              Foto ID belum dilampirkan
                            </span>
                          )}

                          {farmer.verificationStatus !== 'verified' && (
                            <div className="flex items-center gap-2 ml-auto">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingFarmer(farmer);
                                  setRejectReasonInput(farmer.verificationNotes || '');
                                }}
                                className="min-h-[40px] px-3.5 rounded-full bg-terracotta-container text-on-terracotta text-xs font-bold inline-flex items-center gap-1.5 hover:bg-terracotta-base/30 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Tolak</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void approveFarmer(farmer.uid)}
                                className="min-h-[40px] px-4 rounded-full bg-sage-solid text-pure-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-primary transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Setujui Petani</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Reject Farmer Modal */}
              {rejectingFarmer && (
                <div
                  className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4"
                  onClick={() => setRejectingFarmer(null)}
                >
                  <form
                    onSubmit={(e) => void handleConfirmRejectFarmer(e)}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md bg-surface-canvas rounded-2xl p-5 space-y-4 shadow-2xl"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-extrabold text-ink-primary">
                          Tolak Verifikasi Petani
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {rejectingFarmer.displayName} ({rejectingFarmer.email})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRejectingFarmer(null)}
                        className="min-w-[36px] min-h-[36px] rounded-full bg-surface-kraft flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-ink-primary block">
                        Alasan Penolakan (ditampilkan kepada pendaftar)
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={rejectReasonInput}
                        onChange={(e) => setRejectReasonInput(e.target.value)}
                        placeholder="Contoh: NIK KTP tidak sesuai nama pendaftar atau foto Kartu Tani buram."
                        className="w-full p-3 rounded-xl bg-surface-kraft border border-outline-hairline text-xs text-ink-primary focus:outline-none focus:ring-2 focus:ring-terracotta-solid"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectingFarmer(null)}
                        className="min-h-[40px] px-4 rounded-full bg-surface-kraft text-ink-primary text-xs font-bold"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="min-h-[40px] px-5 rounded-full bg-terracotta-solid text-pure-white text-xs font-extrabold"
                      >
                        Konfirmasi Penolakan
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Signed ID Photo Preview Modal */}
              {previewDocModal && (
                <div
                  className="fixed inset-0 z-50 bg-ink-primary/65 backdrop-blur-xs flex items-center justify-center p-4"
                  onClick={() => setPreviewDocModal(null)}
                >
                  <div
                    className="w-full max-w-lg bg-surface-canvas rounded-2xl p-5 space-y-3 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-ink-primary">
                          Dokumen Identitas — {previewDocModal.farmerName}
                        </h3>
                        <p className="text-xs font-mono text-ink-muted">
                          No. ID: {previewDocModal.idNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewDocModal(null)}
                        className="min-w-[36px] min-h-[36px] rounded-full bg-surface-kraft flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="rounded-xl overflow-hidden bg-surface-kraft border border-outline-hairline">
                      <img
                        src={previewDocModal.url}
                        alt={`Dokumen identitas ${previewDocModal.farmerName}`}
                        className="w-full max-h-[60vh] object-contain"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: JADWAL BONGKAR-MUAT */}
          {section === 'schedule' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold text-ink-primary">
                    Jadwal Bongkar-Muat Lintas Gudang
                  </h1>
                  <p className="text-xs text-ink-muted">
                    Rekapitulasi seluruh booking petani dan alokasi kamar dingin di Kabupaten Brebes.
                  </p>
                </div>
                <select
                  value={scheduleStatusFilter}
                  onChange={(e) => setScheduleStatusFilter(e.target.value)}
                  className="min-h-[42px] px-3.5 rounded-xl bg-surface-kraft text-xs font-bold text-ink-primary"
                >
                  <option value="all">Semua Status ({bookings.length})</option>
                  <option value="pending">Menunggu Verifikasi</option>
                  <option value="approved">Disetujui</option>
                  <option value="completed">Selesai</option>
                  <option value="rejected">Ditolak</option>
                </select>
              </div>

              <div className="bg-surface-kraft rounded-2xl p-4 overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-outline-hairline text-[11px] font-extrabold text-ink-muted uppercase">
                      <th className="py-3 px-3">Kode</th>
                      <th className="py-3 px-3">Petani &amp; Poktan</th>
                      <th className="py-3 px-3">Gudang Tujuan</th>
                      <th className="py-3 px-3">Komoditas</th>
                      <th className="py-3 px-3 text-right">Muatan</th>
                      <th className="py-3 px-3">Jadwal Masuk</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-hairline text-xs">
                    {filteredScheduleBookings.map((b) => (
                      <tr key={b.id}>
                        <td className="py-3 px-3 font-mono font-bold">{b.bookingCode}</td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-ink-primary">{b.farmerName}</p>
                          <p className="text-[11px] text-ink-muted">
                            {b.poktanName} · Kec. {b.kecamatan}
                          </p>
                        </td>
                        <td className="py-3 px-3 font-semibold">{b.warehouseName}</td>
                        <td className="py-3 px-3">
                          {b.commodityName} ({b.variety})
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                          {b.tons} Ton
                        </td>
                        <td className="py-3 px-3 tabular-nums">{b.startDate}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase ${
                              b.status === 'approved'
                                ? 'bg-sage-container text-on-sage'
                                : b.status === 'pending'
                                ? 'bg-ochre-container text-on-ochre'
                                : b.status === 'rejected'
                                ? 'bg-terracotta-container text-on-terracotta'
                                : 'bg-surface-kraft-high text-ink-muted'
                            }`}
                          >
                            {b.status === 'approved'
                              ? `Disetujui (${b.roomCode || 'A-04'})`
                              : b.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 4: LAPORAN & EKSPOR */}
          {section === 'reports' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-ink-primary">Laporan &amp; Ekspor Data</h1>
                <p className="text-xs text-ink-muted">
                  Unduh ringkasan neraca panen mingguan untuk rapat koordinasi pimpinan daerah dan TPID.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {commodities.map((c) => (
                  <div key={c.id} className="bg-surface-kraft rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <CommodityIcon iconKey={c.iconKey} className="w-6 h-6 text-sage-solid" />
                      <StatusBadge status={c.status} compact />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-ink-primary">
                        Laporan Neraca {c.name}
                      </h2>
                      <p className="text-xs text-ink-muted mt-1">
                        Data matriks risiko 6 kecamatan, luas tanam, dan rasio kapasitas gudang.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const rows = computeKecamatanMatrix({
                          commodity: c,
                          warehouses,
                          plantingPlans,
                          systemConfig,
                        });
                        exportRegionalCsv(rows, c.name);
                        showToast(`File CSV ${c.name} berhasil diunduh.`, 'success');
                      }}
                      className="w-full min-h-[44px] rounded-full bg-sage-solid text-pure-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>Unduh CSV {c.name}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 5: DATA MASTER KOMODITAS */}
          {section === 'commodities' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-extrabold text-ink-primary">Data Master Komoditas</h1>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {commodities.map((c) => (
                  <div key={c.id} className="bg-surface-kraft rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-extrabold text-ink-primary">{c.name}</h2>
                      <StatusBadge status={c.status} compact />
                    </div>
                    <p className="text-xs italic text-ink-muted">{c.latinName}</p>
                    <div className="bg-surface-canvas rounded-xl p-3 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Masa Tanam</span>
                        <strong>
                          {c.cycleDaysMin}–{c.cycleDaysMax} hari
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Produktivitas</span>
                        <strong>
                          {c.yieldPerHaMin}–{c.yieldPerHaMax} Ton/Ha
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Simpan Pendingin</span>
                        <strong className="text-sage-solid">{c.shelfLifeCold}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-muted">Rentang Harga Normal</span>
                        <strong>{c.priceNormalRange}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 6: WILAYAH & SENTRA */}
          {section === 'regions' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-extrabold text-ink-primary">
                Wilayah &amp; Sentra Hortikultura Brebes
              </h1>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {kecMatrix.map((row) => (
                  <div key={row.kecamatan} className="bg-surface-kraft rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-extrabold text-ink-primary">
                        Kec. {row.kecamatan}
                      </h2>
                      <StatusBadge status={row.peakStatus} compact />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-surface-canvas rounded-xl p-2.5">
                        <span className="text-ink-muted block">Desa / Poktan</span>
                        <strong>
                          {row.villagesCount} Desa · {row.poktanCount} Poktan
                        </strong>
                      </div>
                      <div className="bg-surface-canvas rounded-xl p-2.5">
                        <span className="text-ink-muted block">Luas Tanam</span>
                        <strong className="tabular-nums">{formatNumberID(row.areaHa)} Ha</strong>
                      </div>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{row.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 7: PARAMETER AMBANG STATUS */}
          {section === 'thresholds' && (
            <div className="max-w-xl space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-ink-primary">
                  Parameter Ambang Batas Risiko
                </h1>
                <p className="text-xs text-ink-muted mt-1">
                  Sesuaikan persentase rasio panen terhadap kapasitas gudang untuk memicu status Waspada dan Surplus secara otomatis di seluruh aplikasi.
                </p>
              </div>

              <div className="bg-surface-kraft rounded-2xl p-5 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>Ambang Status Waspada (Kuning)</span>
                    <span className="px-2.5 py-1 rounded-lg bg-ochre-container text-on-ochre tabular-nums">
                      {warnDraft}% Kapasitas
                    </span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={95}
                    value={warnDraft}
                    onChange={(e) => setWarnDraft(Number(e.target.value))}
                    className="w-full accent-ochre-solid"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>Ambang Status Surplus Kritis (Merah)</span>
                    <span className="px-2.5 py-1 rounded-lg bg-terracotta-container text-on-terracotta tabular-nums">
                      {surplusDraft}% Kapasitas
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.max(85, warnDraft + 5)}
                    max={140}
                    value={surplusDraft}
                    onChange={(e) => setSurplusDraft(Number(e.target.value))}
                    className="w-full accent-terracotta-solid"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void updateSystemThresholds(warnDraft, surplusDraft)}
                  className="w-full min-h-[48px] rounded-full bg-sage-solid text-pure-white text-sm font-bold hover:bg-primary transition-colors"
                >
                  Simpan Parameter Ambang ke Supabase
                </button>
              </div>
            </div>
          )}
          </TabContentTransition>
        </main>
      </div>

      {/* Kecamatan Detail Modal */}
      {detailKecamatan && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailKecamatan(null)}
        >
          <div
            className="w-full max-w-md bg-surface-canvas rounded-2xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-ink-primary">
                  Kecamatan {detailKecamatan.kecamatan}
                </h3>
                <p className="text-xs text-ink-muted">
                  {detailKecamatan.villagesCount} Desa · {detailKecamatan.poktanCount} Kelompok Tani
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailKecamatan(null)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-surface-kraft rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-muted">Luas Tanam Aktif</span>
                <strong className="tabular-nums">{formatNumberID(detailKecamatan.areaHa)} Ha</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Proyeksi Panen 12 Minggu</span>
                <strong className="tabular-nums">
                  {formatNumberID(detailKecamatan.estimatedHarvestTons)} Ton
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Kapasitas Gudang Lokal</span>
                <strong>{detailKecamatan.warehouseSummary}</strong>
              </div>
            </div>
            <p className="text-xs text-ink-primary leading-relaxed">{detailKecamatan.note}</p>
            <button
              type="button"
              onClick={() => {
                setIntScope(`Kec. ${detailKecamatan.kecamatan}`);
                setIntTitle(`Intervensi Serapan Panen Kec. ${detailKecamatan.kecamatan}`);
                setDetailKecamatan(null);
                setInterventionModalOpen(true);
              }}
              className="w-full min-h-[46px] rounded-full bg-terracotta-solid text-pure-white text-xs font-bold"
            >
              Buat Tindakan Tanggap untuk Kec. {detailKecamatan.kecamatan}
            </button>
          </div>
        </div>
      )}

      {/* Quick Intervention Modal */}
      {interventionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInterventionModalOpen(false)}
        >
          <form
            onSubmit={handleCreateIntervention}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-canvas rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-ink-primary">
                Terbitkan Tindakan Tanggap &amp; Peringatan PPL
              </h3>
              <button
                type="button"
                onClick={() => setInterventionModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold block mb-1">Judul Tindakan</label>
                <input
                  type="text"
                  required
                  value={intTitle}
                  onChange={(e) => setIntTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-bold block mb-1">Cakupan Wilayah</label>
                  <input
                    type="text"
                    required
                    value={intScope}
                    onChange={(e) => setIntScope(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">Target Serapan (Ton)</label>
                  <input
                    type="number"
                    min={0}
                    value={intTargetTons}
                    onChange={(e) => setIntTargetTons(Number(e.target.value) || 0)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Instruksi Lapangan</label>
                <textarea
                  rows={3}
                  required
                  value={intDesc}
                  onChange={(e) => setIntDesc(e.target.value)}
                  className="w-full p-3 rounded-xl bg-pure-white border border-outline-hairline text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[46px] rounded-full bg-terracotta-solid text-pure-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Publikasikan Tindakan Tanggap</span>
            </button>
          </form>
        </div>
      )}

      {/* Register New Warehouse Modal */}
      {registerModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-primary/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRegisterModalOpen(false)}
        >
          <form
            onSubmit={handleRegisterWarehouse}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-canvas rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-sage-solid" />
                <h3 className="text-base font-extrabold text-ink-primary">
                  Daftarkan Fasilitas Gudang Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRegisterModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold block mb-1">Nama Fasilitas</label>
                <input
                  type="text"
                  required
                  value={newWhName}
                  onChange={(e) => setNewWhName(e.target.value)}
                  placeholder="Contoh: Cold Storage BUMDes Jatibarang Maju"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Pengelola</label>
                <select
                  value={newWhOperator}
                  onChange={(e) => setNewWhOperator(e.target.value as OperatorType)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                >
                  <option value="BUMDes">BUMDes</option>
                  <option value="Koperasi">Koperasi</option>
                  <option value="Poktan">Poktan</option>
                  <option value="Swasta">Swasta</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Kecamatan</label>
                <select
                  value={newWhKec}
                  onChange={(e) => setNewWhKec(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                >
                  {BREBES_KECAMATANS.filter((k) => k !== 'Semua Kecamatan').map((k) => (
                    <option key={k} value={k}>
                      Kec. {k}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Tipe Fasilitas</label>
                <select
                  value={newWhType}
                  onChange={(e) => setNewWhType(e.target.value as FacilityType)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold"
                >
                  <option value="CAS">CAS Cold Storage</option>
                  <option value="Chiller">Cold Storage Chiller</option>
                  <option value="Blower">Instore Drying &amp; Blower</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Kapasitas Total (Ton)</label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={newWhCap}
                  onChange={(e) => setNewWhCap(Number(e.target.value) || 50)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Tarif Sewa / Ton / Bln (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={newWhTariff}
                  onChange={(e) => setNewWhTariff(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Subsidi APBD (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={newWhSubsidy}
                  onChange={(e) => setNewWhSubsidy(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs font-bold tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-bold block mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  value={newWhAddress}
                  onChange={(e) => setNewWhAddress(e.target.value)}
                  placeholder="Jl. Raya Desa ..."
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Nama PIC</label>
                <input
                  type="text"
                  value={newWhPicName}
                  onChange={(e) => setNewWhPicName(e.target.value)}
                  placeholder="Pak / Ibu ..."
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">Telepon PIC</label>
                <input
                  type="tel"
                  value={newWhPicPhone}
                  onChange={(e) => setNewWhPicPhone(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-pure-white border border-outline-hairline text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-full bg-sage-solid text-pure-white text-sm font-bold"
            >
              Masukkan ke Antrean Verifikasi
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
