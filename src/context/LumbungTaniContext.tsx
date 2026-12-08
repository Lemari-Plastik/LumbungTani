import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_BOOKINGS,
  INITIAL_COMMODITIES,
  INITIAL_FARMER_APPLICANTS,
  INITIAL_INTERVENTIONS,
  INITIAL_PLANTING_PLANS,
  INITIAL_SYSTEM_CONFIG,
  INITIAL_WAREHOUSES,
} from '../data/seedData';
import {
  isSupabaseConfigured,
  mapAuthUser,
  mapBookingRow,
  mapCommodityRow,
  mapInterventionRow,
  mapPlantingPlanRow,
  mapSystemConfigRow,
  mapUserRow,
  mapWarehouseRow,
  OperationType,
  supabase,
  testSupabaseConnection,
  toBookingRow,
  toCommodityRow,
  toInterventionRow,
  toPlantingPlanRow,
  toUserRow,
  toWarehouseRow,
  uploadFarmerIdDocument,
  type BookingRow,
  type CommodityRow,
  type InterventionRow,
  type PlantingPlanRow,
  type SystemConfigRow,
  type UserRow,
  type WarehouseRow,
} from '../lib/supabase';
import type {
  AuthUser,
  Booking,
  Commodity,
  FacilityType,
  FarmerIdentitySubmissionInput,
  FarmerRegistrationInput,
  Intervention,
  OperatorType,
  PlantingPlan,
  PlantingStatus,
  SystemConfig,
  ToastMessage,
  UserProfile,
  UserRoleView,
  Warehouse,
} from '../types/lumbungtani';

const ADMIN_BOOTSTRAP_EMAIL = (
  (import.meta.env.VITE_ADMIN_BOOTSTRAP_EMAIL as string | undefined)?.trim() || ''
).toLowerCase();

export type AuthModalView = 'farmer_signin' | 'farmer_signup' | 'staff_signin';

export interface PendingRegistrationReceipt {
  email: string;
  displayName: string;
  farmerIdType: FarmerRegistrationInput['farmerIdType'];
  farmerIdNumber: string;
  poktanName: string;
  kecamatan: string;
  requiresEmailConfirmation: boolean;
}

interface NewPlantingInput {
  plotLabel: string;
  kecamatan: string;
  commodityId: string;
  variety: string;
  areaHa: number;
  plantingDate: string;
  harvestDate: string;
  harvestWeekIndex: number;
  estimatedTons: number;
}

interface NewBookingInput {
  warehouseId: string;
  commodityId: string;
  variety: string;
  tons: number;
  startDate: string;
  endDate: string;
  durationMonths: number;
  farmerPhone: string;
}

interface NewWarehouseInput {
  name: string;
  operatorType: OperatorType;
  kecamatan: string;
  address: string;
  facilityType: FacilityType;
  totalCapacityTons: number;
  tariffPerTon: number;
  subsidyPercent: number;
  picName: string;
  picPhone: string;
}

interface LumbungTaniContextValue {
  // Auth & Role
  isSupabaseReady: boolean;
  user: AuthUser | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  isAdminUser: boolean;
  isWarehouseManagerUser: boolean;
  isVerifiedFarmer: boolean;
  canAccessFarmerPortal: boolean;
  canAccessWarehousePortal: boolean;
  canAccessAdminPortal: boolean;
  activeRole: UserRoleView;
  setActiveRole: (role: UserRoleView) => void;
  roleModalOpen: boolean;
  setRoleModalOpen: (open: boolean) => void;
  authModalView: AuthModalView;
  setAuthModalView: (view: AuthModalView) => void;
  openAuthModal: (view?: AuthModalView) => void;
  pendingReceipt: PendingRegistrationReceipt | null;
  clearPendingReceipt: () => void;

  // Auth Actions
  signInAsFarmer: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  registerFarmer: (input: FarmerRegistrationInput) => Promise<{ ok: boolean; message?: string }>;
  submitFarmerIdentity: (input: FarmerIdentitySubmissionInput) => Promise<boolean>;
  resendVerificationEmail: (email: string) => Promise<boolean>;
  signInAsStaff: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  signOutUser: () => Promise<void>;

  // Live Data
  loadingData: boolean;
  isCloudSeeded: boolean;
  commodities: Commodity[];
  warehouses: Warehouse[];
  plantingPlans: PlantingPlan[];
  bookings: Booking[];
  interventions: Intervention[];
  systemConfig: SystemConfig;
  farmerApplicants: UserProfile[];

  // Cross-role Active Selections
  selectedWarehouseId: string;
  setSelectedWarehouseId: (id: string) => void;
  selectedCommodityId: string;
  setSelectedCommodityId: (id: string) => void;

  // Actions
  seedPilotDataToCloud: () => Promise<void>;
  refreshFarmerApplicants: () => Promise<void>;
  approveFarmer: (farmerUid: string) => Promise<boolean>;
  rejectFarmer: (farmerUid: string, notes: string) => Promise<boolean>;
  createPlantingPlan: (input: NewPlantingInput) => Promise<boolean>;
  updatePlantingPlanStatus: (planId: string, status: PlantingStatus) => Promise<boolean>;
  createBooking: (input: NewBookingInput) => Promise<boolean>;
  cancelBooking: (bookingId: string) => Promise<boolean>;
  approveBooking: (bookingId: string, roomCode: string) => Promise<boolean>;
  rejectBooking: (bookingId: string, reason: string, notes: string) => Promise<boolean>;
  completeBooking: (bookingId: string) => Promise<boolean>;
  updateWarehouseFacility: (
    warehouseId: string,
    patch: Partial<
      Pick<
        Warehouse,
        'occupiedTons' | 'tariffPerTon' | 'picName' | 'picPhone' | 'address' | 'telemetryTempC' | 'telemetryRhPercent'
      >
    >
  ) => Promise<boolean>;
  verifyWarehouse: (warehouseId: string, badgeLabel?: string) => Promise<boolean>;
  updateWarehouseChecklist: (
    warehouseId: string,
    patch: Partial<Pick<Warehouse, 'docNibValid' | 'docCalibrationValid' | 'docGensetValid' | 'docEnvValid'>>
  ) => Promise<boolean>;
  registerWarehouse: (input: NewWarehouseInput) => Promise<boolean>;
  createIntervention: (input: {
    title: string;
    category: Intervention['category'];
    status: Intervention['status'];
    description: string;
    targetTons: number;
    realizedTons: number;
    kecamatanScope: string;
  }) => Promise<boolean>;
  updateSystemThresholds: (warningPct: number, surplusPct: number) => Promise<boolean>;

  // Feedback
  toasts: ToastMessage[];
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const LumbungTaniContext = createContext<LumbungTaniContextValue | null>(null);

function sanitizeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function logSupabaseFailure(error: unknown, operationType: OperationType, path: string): void {
  const errObj =
    typeof error === 'object' && error !== null
      ? (error as { message?: string; code?: string; details?: string })
      : null;
  console.error(
    'Supabase Error:',
    JSON.stringify({
      error: errObj?.message ?? (error instanceof Error ? error.message : String(error)),
      code: errObj?.code ?? null,
      details: errObj?.details ?? null,
      operationType,
      path,
    })
  );
}

export const LumbungTaniProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [hasAdminRecord, setHasAdminRecord] = useState(false);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [profileLoaded, setProfileLoaded] = useState(!isSupabaseConfigured);

  const [activeRole, setActiveRoleState] = useState<UserRoleView>('public');
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [authModalView, setAuthModalView] = useState<AuthModalView>('farmer_signin');
  const [pendingReceipt, setPendingReceipt] = useState<PendingRegistrationReceipt | null>(null);

  const [loadingData, setLoadingData] = useState(isSupabaseConfigured);
  const [isCloudSeeded, setIsCloudSeeded] = useState(false);
  const [commodities, setCommodities] = useState<Commodity[]>(INITIAL_COMMODITIES);
  const [warehouses, setWarehouses] = useState<Warehouse[]>(INITIAL_WAREHOUSES);
  const [plantingPlans, setPlantingPlans] = useState<PlantingPlan[]>(INITIAL_PLANTING_PLANS);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [interventions, setInterventions] = useState<Intervention[]>(INITIAL_INTERVENTIONS);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(INITIAL_SYSTEM_CONFIG);
  const [farmerApplicants, setFarmerApplicants] = useState<UserProfile[]>(
    isSupabaseConfigured ? [] : INITIAL_FARMER_APPLICANTS
  );

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('wh-berkah-tani');
  const [selectedCommodityId, setSelectedCommodityId] = useState<string>('bawang-merah');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const seedAttemptedRef = useRef(false);
  const activeRoleRef = useRef<UserRoleView>(activeRole);
  activeRoleRef.current = activeRole;

  const isAdminUser = Boolean(
    user &&
      (hasAdminRecord ||
        userProfile?.accountRole === 'admin' ||
        (Boolean(ADMIN_BOOTSTRAP_EMAIL) &&
          user.emailVerified &&
          user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL))
  );

  const isWarehouseManagerUser = Boolean(
    user && (userProfile?.accountRole === 'warehouse_manager' || isAdminUser)
  );

  const isVerifiedFarmer = Boolean(
    user &&
      (isAdminUser || (user.emailVerified && userProfile?.verificationStatus === 'verified'))
  );

  const canAccessFarmerPortal = isVerifiedFarmer || isAdminUser;
  const canAccessWarehousePortal = isWarehouseManagerUser;
  const canAccessAdminPortal = isAdminUser;

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openAuthModal = useCallback((view: AuthModalView = 'farmer_signin') => {
    setAuthModalView(view);
    setRoleModalOpen(true);
  }, []);

  const clearPendingReceipt = useCallback(() => {
    setPendingReceipt(null);
  }, []);

  // Startup Supabase connectivity probe
  useEffect(() => {
    if (!supabase) return;
    void testSupabaseConnection();
  }, []);

  // Auth listener (synchronous state update inside callback per Supabase v2 best practices)
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      setProfileLoaded(true);
      return;
    }

    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const mapped = mapAuthUser(data.session?.user ?? null);
      setUser(mapped);
      if (!mapped) setProfileLoaded(true);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const mapped = mapAuthUser(session?.user ?? null);
      setUser(mapped);
      if (!mapped) {
        setUserProfile(null);
        setHasAdminRecord(false);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Sync user profile & admin status whenever authenticated user changes + listen for live verification approval
  useEffect(() => {
    if (!supabase || !user) {
      setUserProfile(null);
      setHasAdminRecord(false);
      setProfileLoaded(true);
      return;
    }

    let cancelled = false;
    const sb = supabase;

    const loadProfile = async () => {
      try {
        const [{ data: adminRow }, { data: profileRow, error: profileError }] = await Promise.all([
          sb.from('admins').select('user_id').eq('user_id', user.uid).maybeSingle(),
          sb.from('users').select('*').eq('uid', user.uid).maybeSingle(),
        ]);

        if (cancelled) return;
        const isListedAdmin = Boolean(adminRow);
        setHasAdminRecord(isListedAdmin);

        let resolvedProfile: UserProfile | null = null;
        if (profileRow) {
          resolvedProfile = mapUserRow(profileRow as UserRow);
          setUserProfile(resolvedProfile);
        } else if (!profileError) {
          const isBootAdmin =
            isListedAdmin ||
            (Boolean(ADMIN_BOOTSTRAP_EMAIL) &&
              user.emailVerified &&
              user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL);
          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: (user.displayName || 'Petani Brebes').slice(0, 120),
            email: (user.email || '').slice(0, 160),
            phone: '',
            poktanName: '',
            kecamatan: 'Brebes',
            accountRole: isBootAdmin ? 'admin' : 'member',
            preferredView: 'public',
            verificationStatus: isBootAdmin ? 'verified' : 'pending',
          };
          const { error: insertError } = await sb.from('users').insert(toUserRow(newProfile));
          if (insertError) {
            const { data: retryRow } = await sb
              .from('users')
              .select('*')
              .eq('uid', user.uid)
              .maybeSingle();
            if (!cancelled && retryRow) {
              resolvedProfile = mapUserRow(retryRow as UserRow);
              setUserProfile(resolvedProfile);
            }
          } else if (!cancelled) {
            resolvedProfile = newProfile;
            setUserProfile(newProfile);
          }
        }

        if (cancelled) return;
        setProfileLoaded(true);
      } catch (error) {
        console.error('Gagal menyinkronkan profil pengguna:', error);
        if (!cancelled) setProfileLoaded(true);
      }
    };

    void loadProfile();

    // Realtime subscription for own profile (so farmer immediately sees approval status changes)
    const channel = sb
      .channel(`lumbungtani-user-profile-${user.uid}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'users', filter: `uid=eq.${user.uid}` },
        (payload) => {
          if (cancelled || !payload.new) return;
          const updated = mapUserRow(payload.new as UserRow);
          setUserProfile(updated);
          if (updated.verificationStatus === 'verified') {
            showToast(
              'Selamat! Akun petani Anda telah diverifikasi oleh Admin Dinas Pertanian.',
              'success'
            );
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void sb.removeChannel(channel);
    };
  }, [showToast, user]);

  // Enforce strict portal guard whenever auth/profile settles
  useEffect(() => {
    if (!authReady || !profileLoaded) return;
    if (activeRole === 'admin' && !canAccessAdminPortal) {
      setActiveRoleState('public');
    } else if (activeRole === 'warehouse' && !canAccessWarehousePortal) {
      setActiveRoleState('public');
    } else if (activeRole === 'farmer' && !canAccessFarmerPortal) {
      setActiveRoleState('public');
    }
  }, [
    activeRole,
    authReady,
    canAccessAdminPortal,
    canAccessFarmerPortal,
    canAccessWarehousePortal,
    profileLoaded,
  ]);

  // Helper fetchers for public tables
  const fetchCommodities = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('commodities').select('*').limit(20);
    if (error) {
      console.error('Fetch commodities:', error.message);
      return;
    }
    if (data && data.length > 0) {
      setCommodities((data as CommodityRow[]).map(mapCommodityRow));
      setIsCloudSeeded(true);
    }
  }, []);

  const fetchWarehouses = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('warehouses')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) {
      console.error('Fetch warehouses:', error.message);
      return;
    }
    if (data && data.length > 0) {
      setWarehouses((data as WarehouseRow[]).map(mapWarehouseRow));
    }
  }, []);

  const fetchPlantingPlans = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('planting_plans')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(60);
    if (error) {
      console.error('Fetch planting_plans:', error.message);
      return;
    }
    if (data && data.length > 0) {
      setPlantingPlans((data as PlantingPlanRow[]).map(mapPlantingPlanRow));
    }
  }, []);

  const fetchInterventions = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('interventions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) {
      console.error('Fetch interventions:', error.message);
      return;
    }
    if (data && data.length > 0) {
      setInterventions((data as InterventionRow[]).map(mapInterventionRow));
    }
  }, []);

  const fetchSystemConfig = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('system_config')
      .select('*')
      .eq('id', 'pilot_brebes_v1')
      .maybeSingle();
    if (error) {
      console.error('Fetch system_config:', error.message);
      return;
    }
    if (data) {
      const mapped = mapSystemConfigRow(data as SystemConfigRow);
      setSystemConfig(mapped);
      setIsCloudSeeded(Boolean(mapped.seeded));
    }
  }, []);

  const fetchBookings = useCallback(async () => {
    if (!supabase || !user) return;
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      logSupabaseFailure(error, OperationType.LIST, 'bookings');
      return;
    }

    if (data && data.length > 0) {
      setBookings((data as BookingRow[]).map(mapBookingRow));
    } else if (!isCloudSeeded) {
      setBookings(INITIAL_BOOKINGS);
    } else {
      setBookings([]);
    }
  }, [isCloudSeeded, user]);

  // Admin-only farmer applicants fetcher
  const refreshFarmerApplicants = useCallback(async () => {
    if (!supabase || !isAdminUser) return;

    const { data: rpcData, error: rpcError } = await supabase.rpc('list_farmer_applicants');
    if (!rpcError && Array.isArray(rpcData)) {
      setFarmerApplicants((rpcData as UserRow[]).map(mapUserRow));
      return;
    }

    // Fallback if schema.sql RPC hasn't been run yet
    const { data: rows, error: tableError } = await supabase
      .from('users')
      .select('*')
      .eq('account_role', 'member')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!tableError && Array.isArray(rows)) {
      setFarmerApplicants((rows as UserRow[]).map(mapUserRow));
    }
  }, [isAdminUser]);

  useEffect(() => {
    if (!supabase || !isAdminUser) {
      if (isSupabaseConfigured) setFarmerApplicants([]);
      return;
    }

    const sb = supabase;
    void refreshFarmerApplicants();

    const channel = sb
      .channel('lumbungtani-admin-farmers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        void refreshFarmerApplicants();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [isAdminUser, refreshFarmerApplicants]);

  // One-time cloud seeding for Brebes pilot data when admin signs in
  const seedPilotDataToCloud = useCallback(async () => {
    if (!supabase) {
      showToast('Konfigurasi Supabase belum diisi. Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.', 'warning');
      return;
    }
    if (!user || !isAdminUser) {
      showToast('Masuk menggunakan akun Admin untuk menyinkronkan data awal ke Supabase.', 'warning');
      return;
    }

    try {
      const { data: existingConfig } = await supabase
        .from('system_config')
        .select('seeded')
        .eq('id', 'pilot_brebes_v1')
        .maybeSingle();

      if (existingConfig?.seeded === true) {
        setIsCloudSeeded(true);
        return;
      }

      const { error: commErr } = await supabase
        .from('commodities')
        .upsert(INITIAL_COMMODITIES.map(toCommodityRow), { onConflict: 'id' });
      if (commErr) throw commErr;

      const { error: whErr } = await supabase.from('warehouses').upsert(
        INITIAL_WAREHOUSES.map((w) => toWarehouseRow({ ...w, managerUid: user.uid })),
        { onConflict: 'id' }
      );
      if (whErr) throw whErr;

      const { error: planErr } = await supabase.from('planting_plans').upsert(
        INITIAL_PLANTING_PLANS.map((p) =>
          toPlantingPlanRow({
            ...p,
            farmerUid: p.farmerUid === 'demo-farmer-slamet' ? user.uid : p.farmerUid,
          })
        ),
        { onConflict: 'id' }
      );
      if (planErr) throw planErr;

      const { error: bkgErr } = await supabase.from('bookings').upsert(
        INITIAL_BOOKINGS.map((b) =>
          toBookingRow({
            ...b,
            farmerUid: b.farmerUid === 'demo-farmer-slamet' ? user.uid : b.farmerUid,
            warehouseManagerUid: user.uid,
          })
        ),
        { onConflict: 'id' }
      );
      if (bkgErr) throw bkgErr;

      const { error: intErr } = await supabase
        .from('interventions')
        .upsert(INITIAL_INTERVENTIONS.map(toInterventionRow), { onConflict: 'id' });
      if (intErr) throw intErr;

      const { error: cfgErr } = await supabase.from('system_config').upsert(
        {
          id: 'pilot_brebes_v1',
          seeded: true,
          warning_threshold_pct: INITIAL_SYSTEM_CONFIG.warningThresholdPct,
          surplus_threshold_pct: INITIAL_SYSTEM_CONFIG.surplusThresholdPct,
          active_season: INITIAL_SYSTEM_CONFIG.activeSeason,
        },
        { onConflict: 'id' }
      );
      if (cfgErr) throw cfgErr;

      setIsCloudSeeded(true);
      await Promise.all([
        fetchCommodities(),
        fetchWarehouses(),
        fetchPlantingPlans(),
        fetchInterventions(),
        fetchSystemConfig(),
        fetchBookings(),
      ]);
      showToast('Data pilot Kabupaten Brebes berhasil disinkronkan ke Supabase.', 'success');
    } catch (error) {
      logSupabaseFailure(error, OperationType.WRITE, 'system_config/pilot_brebes_v1');
      showToast('Gagal menyinkronkan data awal ke Supabase. Pastikan schema.sql sudah dijalankan.', 'error');
    }
  }, [
    fetchBookings,
    fetchCommodities,
    fetchInterventions,
    fetchPlantingPlans,
    fetchSystemConfig,
    fetchWarehouses,
    isAdminUser,
    showToast,
    user,
  ]);

  // Trigger guarded one-time seed when admin signs in
  useEffect(() => {
    if (isSupabaseConfigured && authReady && user && isAdminUser && !seedAttemptedRef.current) {
      seedAttemptedRef.current = true;
      void seedPilotDataToCloud();
    }
  }, [authReady, isAdminUser, seedPilotDataToCloud, user]);

  // Public real-time Supabase listeners (non-PII tables)
  useEffect(() => {
    if (!supabase) {
      setLoadingData(false);
      return;
    }

    const sb = supabase;
    let active = true;

    void Promise.all([
      fetchCommodities(),
      fetchWarehouses(),
      fetchPlantingPlans(),
      fetchInterventions(),
      fetchSystemConfig(),
    ]).finally(() => {
      if (active) setLoadingData(false);
    });

    const channel = sb
      .channel('lumbungtani-public-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commodities' }, () => {
        void fetchCommodities();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'warehouses' }, () => {
        void fetchWarehouses();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planting_plans' }, () => {
        void fetchPlantingPlans();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'interventions' }, () => {
        void fetchInterventions();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'system_config' }, () => {
        void fetchSystemConfig();
      })
      .subscribe();

    return () => {
      active = false;
      void sb.removeChannel(channel);
    };
  }, [fetchCommodities, fetchInterventions, fetchPlantingPlans, fetchSystemConfig, fetchWarehouses]);

  // Scoped Bookings fetch + realtime listener (strictly obeys RLS PII isolation)
  useEffect(() => {
    if (!supabase || !authReady || !user) {
      setBookings(INITIAL_BOOKINGS);
      return;
    }

    const sb = supabase;
    void fetchBookings();

    const channel = sb
      .channel(`lumbungtani-bookings-${user.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void fetchBookings();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [authReady, fetchBookings, user]);

  const setActiveRole = useCallback(
    (role: UserRoleView) => {
      if (role === 'public') {
        setActiveRoleState('public');
        return;
      }

      if (role === 'farmer') {
        if (!canAccessFarmerPortal) {
          setAuthModalView('farmer_signin');
          setRoleModalOpen(true);
          if (!user) {
            showToast('Silakan masuk dengan akun petani terverifikasi untuk membuka Portal Petani.', 'info');
          } else if (!user.emailVerified) {
            showToast('Verifikasi email Anda terlebih dahulu sebelum masuk ke Portal Petani.', 'warning');
          } else {
            showToast('Akun petani Anda sedang menunggu persetujuan Admin Dinas Pertanian.', 'warning');
          }
          return;
        }
      }

      if (role === 'warehouse') {
        if (!canAccessWarehousePortal) {
          setAuthModalView('staff_signin');
          setRoleModalOpen(true);
          showToast('Akses Pengelola Gudang memerlukan akun pengelola terdaftar.', 'warning');
          return;
        }
      }

      if (role === 'admin') {
        if (!canAccessAdminPortal) {
          setAuthModalView('staff_signin');
          setRoleModalOpen(true);
          showToast('Akses Dasbor Dinas memerlukan akun Admin Dinas Pertanian.', 'warning');
          return;
        }
      }

      setActiveRoleState(role);
      if (supabase && user) {
        void supabase
          .from('users')
          .update({ preferred_view: role })
          .eq('uid', user.uid)
          .then(({ error }) => {
            if (error) {
              // Ignore non-critical view preference sync error
            }
          });
      }
    },
    [canAccessAdminPortal, canAccessFarmerPortal, canAccessWarehousePortal, showToast, user]
  );

  // --- Auth Actions ---

  const signInAsFarmer = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; message?: string }> => {
      if (!supabase) {
        const msg = 'Supabase belum dikonfigurasi. Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.local.';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          const lower = error.message.toLowerCase();
          if (lower.includes('email not confirmed')) {
            const msg = 'Email Anda belum diverifikasi. Silakan klik tautan verifikasi di kotak masuk email Anda terlebih dahulu.';
            showToast(msg, 'warning');
            return { ok: false, message: msg };
          }
          const msg = 'Email atau kata sandi tidak sesuai. Silakan periksa kembali.';
          showToast(msg, 'error');
          return { ok: false, message: msg };
        }

        const sbUser = data.user;
        const mappedUser = mapAuthUser(sbUser);
        setUser(mappedUser);
        setPendingReceipt(null);

        const [{ data: adminRow }, { data: profileRow }] = await Promise.all([
          supabase.from('admins').select('user_id').eq('user_id', sbUser.id).maybeSingle(),
          supabase.from('users').select('*').eq('uid', sbUser.id).maybeSingle(),
        ]);

        const profile = profileRow ? mapUserRow(profileRow as UserRow) : null;
        const isListedAdmin = Boolean(adminRow);
        const isEffAdmin =
          isListedAdmin ||
          profile?.accountRole === 'admin' ||
          (Boolean(ADMIN_BOOTSTRAP_EMAIL) &&
            Boolean(mappedUser?.emailVerified) &&
            (mappedUser?.email.toLowerCase() ?? '') === ADMIN_BOOTSTRAP_EMAIL);

        setHasAdminRecord(isListedAdmin);
        if (profile) setUserProfile(profile);
        setProfileLoaded(true);

        if (isEffAdmin || (mappedUser?.emailVerified && profile?.verificationStatus === 'verified')) {
          setActiveRoleState('farmer');
          setRoleModalOpen(false);
          showToast(`Selamat datang, ${profile?.displayName || mappedUser?.displayName}.`, 'success');
          return { ok: true };
        }

        setActiveRoleState('public');
        if (profile?.verificationStatus === 'rejected') {
          const msg =
            profile.verificationNotes ||
            'Pendaftaran petani Anda ditolak oleh Admin Dinas Pertanian. Silakan perbarui data identitas Anda.';
          showToast(msg, 'error');
          return { ok: true, message: msg };
        }

        const msg =
          'Akun Anda berhasil masuk, namun masih menunggu verifikasi identitas oleh Admin Dinas Pertanian Kab. Brebes.';
        showToast(msg, 'info');
        return { ok: true, message: msg };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal masuk ke akun petani.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [showToast]
  );

  const registerFarmer = useCallback(
    async (input: FarmerRegistrationInput): Promise<{ ok: boolean; message?: string }> => {
      const cleanName = input.displayName.trim().slice(0, 120);
      const cleanEmail = input.email.trim().toLowerCase();
      const cleanIdNumber = input.farmerIdNumber.trim().replace(/\s+/g, '');
      const cleanPhone = input.phone.trim().slice(0, 32);
      const cleanPoktan = input.poktanName.trim().slice(0, 120);

      if (!cleanName || !cleanEmail || input.password.length < 8) {
        return { ok: false, message: 'Lengkapi nama, email aktif, dan kata sandi minimal 8 karakter.' };
      }
      if (!/[A-Za-z]/.test(input.password) || !/\d/.test(input.password)) {
        return {
          ok: false,
          message: 'Kata sandi harus mengandung kombinasi huruf dan angka demi keamanan akun.',
        };
      }
      if (input.farmerIdType === 'ktp' && !/^\d{16}$/.test(cleanIdNumber)) {
        return { ok: false, message: 'NIK KTP harus terdiri dari 16 digit angka.' };
      }
      if (cleanIdNumber.length < 6 || cleanIdNumber.length > 64) {
        return { ok: false, message: 'Nomor identitas petani harus 6 hingga 64 karakter.' };
      }
      if (!cleanPoktan) {
        return { ok: false, message: 'Masukkan nama Kelompok Tani (Poktan) atau Gapoktan Anda.' };
      }

      if (!supabase) {
        const mockApplicant: UserProfile = {
          uid: sanitizeDocId('farmer'),
          displayName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          poktanName: cleanPoktan,
          kecamatan: input.kecamatan,
          accountRole: 'member',
          preferredView: 'public',
          farmerIdType: input.farmerIdType,
          farmerIdNumber: cleanIdNumber,
          verificationStatus: 'pending',
          emailVerified: false,
          createdAt: new Date().toISOString(),
        };
        setFarmerApplicants((prev) => [mockApplicant, ...prev]);
        setPendingReceipt({
          email: cleanEmail,
          displayName: cleanName,
          farmerIdType: input.farmerIdType,
          farmerIdNumber: cleanIdNumber,
          poktanName: cleanPoktan,
          kecamatan: input.kecamatan,
          requiresEmailConfirmation: true,
        });
        showToast('Pengajuan pendaftaran petani tercatat (mode pratinjau). Menunggu verifikasi Admin Dinas.', 'info');
        return { ok: true };
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: input.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: cleanName,
              phone: cleanPhone,
              poktan_name: cleanPoktan,
              kecamatan: input.kecamatan,
              farmer_id_type: input.farmerIdType,
              farmer_id_number: cleanIdNumber,
            },
          },
        });

        if (error) throw error;

        const signedUpUser = data.user;
        const hasSession = Boolean(data.session && signedUpUser);

        if (hasSession && signedUpUser) {
          let docPath: string | null = null;
          if (input.idFile) {
            const uploaded = await uploadFarmerIdDocument(signedUpUser.id, input.idFile);
            if (uploaded.path) {
              docPath = uploaded.path;
            }
          }

          await supabase
            .from('users')
            .update({
              display_name: cleanName,
              phone: cleanPhone,
              poktan_name: cleanPoktan,
              kecamatan: input.kecamatan,
              farmer_id_type: input.farmerIdType,
              farmer_id_number: cleanIdNumber,
              ...(docPath ? { farmer_id_doc_url: docPath } : {}),
            })
            .eq('uid', signedUpUser.id);
        }

        setPendingReceipt({
          email: cleanEmail,
          displayName: cleanName,
          farmerIdType: input.farmerIdType,
          farmerIdNumber: cleanIdNumber,
          poktanName: cleanPoktan,
          kecamatan: input.kecamatan,
          requiresEmailConfirmation: !hasSession,
        });

        showToast(
          !hasSession
            ? 'Pendaftaran diterima! Verifikasi email Anda lalu tunggu persetujuan Admin Dinas Pertanian.'
            : 'Pendaftaran diterima! Akun Anda kini menunggu verifikasi identitas oleh Admin Dinas Pertanian.',
          'info'
        );
        return { ok: true };
      } catch (error) {
        logSupabaseFailure(error, OperationType.CREATE, 'auth/signup-farmer');
        const msg = error instanceof Error ? error.message : 'Gagal mendaftarkan akun petani.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [showToast]
  );

  const submitFarmerIdentity = useCallback(
    async (input: FarmerIdentitySubmissionInput): Promise<boolean> => {
      if (!supabase || !user) return false;

      const cleanIdNumber = input.farmerIdNumber.trim().replace(/\s+/g, '');
      if (input.farmerIdType === 'ktp' && !/^\d{16}$/.test(cleanIdNumber)) {
        showToast('NIK KTP harus terdiri dari 16 digit angka.', 'warning');
        return false;
      }
      if (cleanIdNumber.length < 6 || cleanIdNumber.length > 64) {
        showToast('Nomor identitas petani tidak valid (6–64 karakter).', 'warning');
        return false;
      }

      try {
        let docPath = userProfile?.farmerIdDocUrl;
        if (input.idFile) {
          const uploaded = await uploadFarmerIdDocument(user.uid, input.idFile);
          if (uploaded.error) {
            showToast(`Gagal mengunggah foto identitas: ${uploaded.error}`, 'error');
            return false;
          }
          if (uploaded.path) docPath = uploaded.path;
        }

        const { data, error } = await supabase
          .from('users')
          .update({
            display_name: input.displayName.trim().slice(0, 120) || user.displayName,
            phone: input.phone.trim().slice(0, 32),
            poktan_name: input.poktanName.trim().slice(0, 120),
            kecamatan: input.kecamatan.slice(0, 80),
            farmer_id_type: input.farmerIdType,
            farmer_id_number: cleanIdNumber,
            farmer_id_doc_url: docPath ?? null,
          })
          .eq('uid', user.uid)
          .select('*')
          .single();

        if (error) throw error;
        if (data) setUserProfile(mapUserRow(data as UserRow));
        showToast(
          'Dokumen identitas petani tersimpan. Menunggu verifikasi Admin Dinas Pertanian.',
          'success'
        );
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `users/${user.uid}`);
        showToast('Gagal menyimpan data identitas petani.', 'error');
        return false;
      }
    },
    [showToast, user, userProfile?.farmerIdDocUrl]
  );

  const resendVerificationEmail = useCallback(
    async (email: string): Promise<boolean> => {
      if (!supabase || !email.trim()) return false;
      try {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        showToast(`Email verifikasi dikirim ulang ke ${email.trim()}.`, 'success');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal mengirim ulang email verifikasi.';
        showToast(msg, 'error');
        return false;
      }
    },
    [showToast]
  );

  const signInAsStaff = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; message?: string }> => {
      if (!supabase) {
        const msg = 'Portal Admin & Pengelola Gudang memerlukan koneksi Supabase aktif (.env.local).';
        showToast(msg, 'warning');
        return { ok: false, message: msg };
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          const msg = 'Kredensial internal tidak valid.';
          showToast(msg, 'error');
          return { ok: false, message: msg };
        }

        const sbUser = data.user;
        const mappedUser = mapAuthUser(sbUser);

        const [{ data: adminRow }, { data: profileRow }] = await Promise.all([
          supabase.from('admins').select('user_id').eq('user_id', sbUser.id).maybeSingle(),
          supabase.from('users').select('*').eq('uid', sbUser.id).maybeSingle(),
        ]);

        const profile = profileRow ? mapUserRow(profileRow as UserRow) : null;
        const isListedAdmin = Boolean(adminRow);
        const isEffAdmin =
          isListedAdmin ||
          profile?.accountRole === 'admin' ||
          (Boolean(ADMIN_BOOTSTRAP_EMAIL) &&
            Boolean(mappedUser?.emailVerified) &&
            (mappedUser?.email.toLowerCase() ?? '') === ADMIN_BOOTSTRAP_EMAIL);
        const isEffWarehouseMgr = profile?.accountRole === 'warehouse_manager';

        if (!isEffAdmin && !isEffWarehouseMgr) {
          await supabase.auth.signOut();
          setUser(null);
          setUserProfile(null);
          setHasAdminRecord(false);
          setActiveRoleState('public');
          const msg = 'Kredensial internal tidak valid.';
          showToast(msg, 'error');
          return { ok: false, message: msg };
        }

        setUser(mappedUser);
        setHasAdminRecord(isListedAdmin);
        if (profile) setUserProfile(profile);
        setProfileLoaded(true);

        if (isEffAdmin) {
          setActiveRoleState('admin');
          setRoleModalOpen(false);
          showToast('Masuk ke Dasbor Admin Dinas Pertanian Kab. Brebes.', 'success');
        } else {
          if (profile?.warehouseId) {
            setSelectedWarehouseId(profile.warehouseId);
          }
          setActiveRoleState('warehouse');
          setRoleModalOpen(false);
          showToast('Masuk ke Portal Pengelola Gudang.', 'success');
        }

        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal memverifikasi akses internal.';
        showToast(msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [showToast]
  );

  const signOutUser = useCallback(async () => {
    setPendingReceipt(null);
    setActiveRoleState('public');
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      seedAttemptedRef.current = false;
      showToast('Anda telah keluar dari akun.', 'info');
    } catch {
      showToast('Gagal keluar dari sesi.', 'error');
    }
  }, [showToast]);

  // --- Admin Farmer Verification Actions ---

  const approveFarmer = useCallback(
    async (farmerUid: string): Promise<boolean> => {
      if (!supabase || !user || !isAdminUser) {
        setFarmerApplicants((prev) =>
          prev.map((f) =>
            f.uid === farmerUid
              ? {
                  ...f,
                  verificationStatus: 'verified',
                  verificationNotes: undefined,
                  verifiedAt: new Date().toISOString(),
                }
              : f
          )
        );
        showToast('Akun petani disetujui (mode pratinjau).', 'success');
        return true;
      }

      try {
        const nowIso = new Date().toISOString();
        const { error } = await supabase
          .from('users')
          .update({
            verification_status: 'verified',
            verification_notes: null,
            verified_by: user.uid,
            verified_at: nowIso,
          })
          .eq('uid', farmerUid);

        if (error) throw error;

        setFarmerApplicants((prev) =>
          prev.map((f) =>
            f.uid === farmerUid
              ? { ...f, verificationStatus: 'verified', verificationNotes: undefined, verifiedAt: nowIso }
              : f
          )
        );
        showToast('Petani berhasil diverifikasi dan kini dapat masuk ke Portal Petani.', 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `users/${farmerUid}`);
        showToast('Gagal menyetujui verifikasi petani.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, user]
  );

  const rejectFarmer = useCallback(
    async (farmerUid: string, notes: string): Promise<boolean> => {
      const cleanNotes =
        notes.trim().slice(0, 400) ||
        'Data identitas atau keanggotaan Poktan belum sesuai. Mohon periksa kembali dan ajukan ulang.';

      if (!supabase || !user || !isAdminUser) {
        setFarmerApplicants((prev) =>
          prev.map((f) =>
            f.uid === farmerUid
              ? { ...f, verificationStatus: 'rejected', verificationNotes: cleanNotes }
              : f
          )
        );
        showToast('Pendaftaran petani ditolak (mode pratinjau).', 'warning');
        return true;
      }

      try {
        const { error } = await supabase
          .from('users')
          .update({
            verification_status: 'rejected',
            verification_notes: cleanNotes,
            verified_by: user.uid,
            verified_at: null,
          })
          .eq('uid', farmerUid);

        if (error) throw error;

        setFarmerApplicants((prev) =>
          prev.map((f) =>
            f.uid === farmerUid
              ? { ...f, verificationStatus: 'rejected', verificationNotes: cleanNotes }
              : f
          )
        );
        showToast('Status verifikasi petani diperbarui menjadi Ditolak.', 'warning');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `users/${farmerUid}`);
        showToast('Gagal memperbarui penolakan petani.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, user]
  );

  // --- CRUD Actions ---

  const createPlantingPlan = useCallback(
    async (input: NewPlantingInput): Promise<boolean> => {
      const commodity = commodities.find((c) => c.id === input.commodityId);
      if (!commodity) return false;

      const planId = sanitizeDocId('plan');
      const newPlan: PlantingPlan = {
        id: planId,
        farmerUid: user?.uid || 'demo-farmer-slamet',
        plotLabel: input.plotLabel.trim().slice(0, 120) || 'Lahan Bawang Merah',
        poktanName: userProfile?.poktanName || 'Poktan Makmur Sari',
        kecamatan: input.kecamatan.slice(0, 80),
        commodityId: commodity.id,
        commodityName: commodity.name,
        variety: input.variety.trim().slice(0, 80) || 'Varietas Unggul',
        areaHa: Math.max(0.05, Math.min(500, Number(input.areaHa))),
        plantingDate: input.plantingDate,
        harvestDate: input.harvestDate,
        harvestWeekIndex: Math.max(0, Math.min(11, input.harvestWeekIndex)),
        estimatedTons: Math.max(0.1, Math.min(10000, Number(input.estimatedTons))),
        status: 'aktif',
      };

      if (!supabase || !user) {
        setPlantingPlans((prev) => [newPlan, ...prev]);
        showToast('Catatan tanam ditambahkan (mode pratinjau). Masuk akun untuk menyimpan permanen ke Supabase.', 'info');
        return true;
      }

      try {
        const { error } = await supabase.from('planting_plans').insert(toPlantingPlanRow(newPlan));
        if (error) throw error;
        setPlantingPlans((prev) => [newPlan, ...prev]);
        showToast(`Catatan tanam ${commodity.name} (${newPlan.estimatedTons} Ton) tersimpan ke Supabase.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.CREATE, `planting_plans/${planId}`);
        showToast('Gagal menyimpan catatan tanam. Pastikan akun petani Anda sudah terverifikasi.', 'error');
        return false;
      }
    },
    [commodities, showToast, user, userProfile?.poktanName]
  );

  const updatePlantingPlanStatus = useCallback(
    async (planId: string, status: PlantingStatus): Promise<boolean> => {
      if (!supabase || !user) {
        setPlantingPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, status } : p)));
        showToast('Status lahan diperbarui (mode pratinjau).', 'info');
        return true;
      }

      try {
        const { error } = await supabase
          .from('planting_plans')
          .update({ status })
          .eq('id', planId);
        if (error) throw error;
        setPlantingPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, status } : p)));
        showToast('Status rencana tanam berhasil diperbarui.', 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `planting_plans/${planId}`);
        showToast('Gagal memperbarui status rencana tanam.', 'error');
        return false;
      }
    },
    [showToast, user]
  );

  const createBooking = useCallback(
    async (input: NewBookingInput): Promise<boolean> => {
      const wh = warehouses.find((w) => w.id === input.warehouseId);
      const commodity = commodities.find((c) => c.id === input.commodityId);
      if (!wh || !commodity) return false;

      const freeTons = Math.max(0, wh.totalCapacityTons - wh.occupiedTons - wh.bookedTons);
      if (input.tons > freeTons) {
        showToast(`Muatan melebihi sisa kapasitas gudang (${freeTons} Ton).`, 'warning');
        return false;
      }

      const bookingId = sanitizeDocId('bkg');
      const codeNum = Math.floor(100 + Math.random() * 899);
      const bookingCode = `#BKG-2612-${codeNum}`;
      const subsidyApplied = wh.subsidyPercent > 0;
      const effectiveRate = subsidyApplied
        ? Math.round(wh.tariffPerTon * (1 - wh.subsidyPercent / 100))
        : wh.tariffPerTon;
      const estimatedCost = Math.round(effectiveRate * input.tons * input.durationMonths);

      const newBooking: Booking = {
        id: bookingId,
        bookingCode,
        farmerUid: user?.uid || 'demo-farmer-slamet',
        farmerName: (userProfile?.displayName || user?.displayName || 'Pak Slamet Riyadi').slice(0, 120),
        poktanName: (userProfile?.poktanName || 'Poktan Makmur Sari').slice(0, 120),
        kecamatan: (userProfile?.kecamatan || 'Brebes').slice(0, 80),
        farmerPhone: (input.farmerPhone || userProfile?.phone || '0812-3456-7890').slice(0, 32),
        warehouseId: wh.id,
        warehouseManagerUid: wh.managerUid || user?.uid || 'demo-warehouse-manager',
        warehouseName: wh.name,
        commodityId: commodity.id,
        commodityName: commodity.name,
        variety: input.variety.slice(0, 80),
        tons: Number(input.tons),
        sacks: Math.round(Number(input.tons) * 20),
        startDate: input.startDate,
        endDate: input.endDate,
        durationMonths: Math.max(1, Math.min(12, input.durationMonths)),
        estimatedCost,
        subsidyApplied,
        status: 'pending',
      };

      if (!supabase || !user) {
        setBookings((prev) => [newBooking, ...prev]);
        showToast(`Pengajuan ${bookingCode} tercatat (mode pratinjau). Masuk akun untuk menyimpan ke Supabase.`, 'info');
        return true;
      }

      try {
        const { error } = await supabase.from('bookings').insert(toBookingRow(newBooking));
        if (error) throw error;
        setBookings((prev) => [newBooking, ...prev]);
        showToast(`Booking ${bookingCode} berhasil dikirim ke ${wh.name}.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.CREATE, `bookings/${bookingId}`);
        showToast('Gagal mengirim pengajuan booking. Pastikan akun petani Anda sudah terverifikasi.', 'error');
        return false;
      }
    },
    [commodities, showToast, user, userProfile, warehouses]
  );

  const cancelBooking = useCallback(
    async (bookingId: string): Promise<boolean> => {
      if (!supabase || !user) {
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)));
        showToast('Pengajuan booking dibatalkan (mode pratinjau).', 'info');
        return true;
      }

      try {
        const { error } = await supabase
          .from('bookings')
          .update({ status: 'cancelled' })
          .eq('id', bookingId);
        if (error) throw error;
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)));
        showToast('Pengajuan booking berhasil dibatalkan.', 'info');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `bookings/${bookingId}`);
        showToast('Gagal membatalkan booking.', 'error');
        return false;
      }
    },
    [showToast, user]
  );

  const approveBooking = useCallback(
    async (bookingId: string, roomCode: string): Promise<boolean> => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return false;
      const wh = warehouses.find((w) => w.id === target.warehouseId);
      if (!wh) return false;

      const freeTons = Math.max(0, wh.totalCapacityTons - wh.occupiedTons - wh.bookedTons);
      if (target.tons > freeTons) {
        showToast(`Kapasitas tidak cukup. Sisa ruang hanya ${freeTons} Ton.`, 'error');
        return false;
      }

      const nextBooked = wh.bookedTons + target.tons;

      if (!supabase || !user) {
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, status: 'approved', roomCode } : b))
        );
        setWarehouses((prev) =>
          prev.map((w) => (w.id === wh.id ? { ...w, bookedTons: nextBooked } : w))
        );
        showToast(`Permohonan ${target.bookingCode} disetujui (${roomCode}) — mode pratinjau.`, 'success');
        return true;
      }

      try {
        const { error } = await supabase.rpc('approve_booking_with_quota', {
          p_booking_id: bookingId,
          p_room_code: roomCode.slice(0, 40),
        });
        if (error) throw error;
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, status: 'approved', roomCode: roomCode.slice(0, 40) } : b))
        );
        setWarehouses((prev) =>
          prev.map((w) => (w.id === wh.id ? { ...w, bookedTons: nextBooked } : w))
        );
        showToast(`Permohonan ${target.bookingCode} disetujui dan kuota ${target.tons} Ton diamankan.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.WRITE, `bookings/${bookingId}`);
        showToast('Gagal menyetujui permohonan booking. Pastikan Anda pengelola gudang atau admin.', 'error');
        return false;
      }
    },
    [bookings, showToast, user, warehouses]
  );

  const rejectBooking = useCallback(
    async (bookingId: string, reason: string, notes: string): Promise<boolean> => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return false;

      if (!supabase || !user) {
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? { ...b, status: 'rejected', rejectionReason: reason, rejectionNotes: notes }
              : b
          )
        );
        showToast(`Permohonan ${target.bookingCode} ditolak (mode pratinjau).`, 'warning');
        return true;
      }

      try {
        const { error } = await supabase
          .from('bookings')
          .update({
            status: 'rejected',
            rejection_reason: reason.slice(0, 200),
            rejection_notes: notes.slice(0, 400),
          })
          .eq('id', bookingId);
        if (error) throw error;
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'rejected',
                  rejectionReason: reason.slice(0, 200),
                  rejectionNotes: notes.slice(0, 400),
                }
              : b
          )
        );
        showToast(`Penolakan ${target.bookingCode} telah dikirim ke petani.`, 'warning');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `bookings/${bookingId}`);
        showToast('Gagal menolak permohonan booking.', 'error');
        return false;
      }
    },
    [bookings, showToast, user]
  );

  const completeBooking = useCallback(
    async (bookingId: string): Promise<boolean> => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return false;
      const wh = warehouses.find((w) => w.id === target.warehouseId);

      if (!supabase || !user) {
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: 'completed' } : b)));
        if (wh) {
          setWarehouses((prev) =>
            prev.map((w) =>
              w.id === wh.id ? { ...w, bookedTons: Math.max(0, w.bookedTons - target.tons) } : w
            )
          );
        }
        showToast(`Tiket ${target.bookingCode} selesai dan ruang gudang dibebaskan.`, 'success');
        return true;
      }

      try {
        const { error } = await supabase.rpc('complete_booking_and_release_quota', {
          p_booking_id: bookingId,
        });
        if (error) throw error;
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: 'completed' } : b)));
        if (wh) {
          setWarehouses((prev) =>
            prev.map((w) =>
              w.id === wh.id ? { ...w, bookedTons: Math.max(0, w.bookedTons - target.tons) } : w
            )
          );
        }
        showToast(`Penyimpanan ${target.bookingCode} ditandai selesai.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.WRITE, `bookings/${bookingId}`);
        showToast('Gagal menyelesaikan tiket booking.', 'error');
        return false;
      }
    },
    [bookings, showToast, user, warehouses]
  );

  const updateWarehouseFacility = useCallback(
    async (
      warehouseId: string,
      patch: Partial<
        Pick<
          Warehouse,
          'occupiedTons' | 'tariffPerTon' | 'picName' | 'picPhone' | 'address' | 'telemetryTempC' | 'telemetryRhPercent'
        >
      >
    ): Promise<boolean> => {
      if (!supabase || !user) {
        setWarehouses((prev) => prev.map((w) => (w.id === warehouseId ? { ...w, ...patch } : w)));
        showToast('Informasi fasilitas gudang diperbarui (mode pratinjau).', 'success');
        return true;
      }

      const dbPatch: Record<string, unknown> = {};
      if (patch.occupiedTons !== undefined) dbPatch.occupied_tons = patch.occupiedTons;
      if (patch.tariffPerTon !== undefined) dbPatch.tariff_per_ton = patch.tariffPerTon;
      if (patch.picName !== undefined) dbPatch.pic_name = patch.picName;
      if (patch.picPhone !== undefined) dbPatch.pic_phone = patch.picPhone;
      if (patch.address !== undefined) dbPatch.address = patch.address;
      if (patch.telemetryTempC !== undefined) dbPatch.telemetry_temp_c = patch.telemetryTempC;
      if (patch.telemetryRhPercent !== undefined) dbPatch.telemetry_rh_percent = patch.telemetryRhPercent;

      try {
        const { error } = await supabase.from('warehouses').update(dbPatch).eq('id', warehouseId);
        if (error) throw error;
        setWarehouses((prev) => prev.map((w) => (w.id === warehouseId ? { ...w, ...patch } : w)));
        showToast('Data fasilitas gudang berhasil disimpan ke Supabase.', 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `warehouses/${warehouseId}`);
        showToast('Gagal menyimpan perubahan gudang. Pastikan Anda pengelola gudang atau admin.', 'error');
        return false;
      }
    },
    [showToast, user]
  );

  const verifyWarehouse = useCallback(
    async (warehouseId: string, badgeLabel = 'Verifikasi Dinas'): Promise<boolean> => {
      const wh = warehouses.find((w) => w.id === warehouseId);
      if (!wh) return false;
      const permitNumber = `521.1/DISPER-BBS/2026-${Math.floor(10 + Math.random() * 89)}`;

      if (!supabase || !user || !isAdminUser) {
        setWarehouses((prev) =>
          prev.map((w) =>
            w.id === warehouseId
              ? {
                  ...w,
                  verificationStatus: 'verified',
                  badgeLabel,
                  permitNumber,
                  docNibValid: true,
                  docCalibrationValid: true,
                  docGensetValid: true,
                  docEnvValid: true,
                }
              : w
          )
        );
        showToast(`Lencana resmi disematkan pada ${wh.name} (mode pratinjau).`, 'success');
        return true;
      }

      try {
        const { error } = await supabase
          .from('warehouses')
          .update({
            verification_status: 'verified',
            badge_label: badgeLabel,
            permit_number: permitNumber,
            doc_nib_valid: true,
            doc_calibration_valid: true,
            doc_genset_valid: true,
            doc_env_valid: true,
          })
          .eq('id', warehouseId);
        if (error) throw error;
        setWarehouses((prev) =>
          prev.map((w) =>
            w.id === warehouseId
              ? {
                  ...w,
                  verificationStatus: 'verified',
                  badgeLabel,
                  permitNumber,
                  docNibValid: true,
                  docCalibrationValid: true,
                  docGensetValid: true,
                  docEnvValid: true,
                }
              : w
          )
        );
        showToast(`${wh.name} kini terverifikasi resmi Dinas Pertanian Kab. Brebes.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `warehouses/${warehouseId}`);
        showToast('Gagal memverifikasi fasilitas gudang di Supabase.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, user, warehouses]
  );

  const updateWarehouseChecklist = useCallback(
    async (
      warehouseId: string,
      patch: Partial<Pick<Warehouse, 'docNibValid' | 'docCalibrationValid' | 'docGensetValid' | 'docEnvValid'>>
    ): Promise<boolean> => {
      if (!supabase || !user || !isAdminUser) {
        setWarehouses((prev) => prev.map((w) => (w.id === warehouseId ? { ...w, ...patch } : w)));
        showToast('Status kelengkapan dokumen diperbarui.', 'info');
        return true;
      }

      const dbPatch: Record<string, boolean> = {};
      if (patch.docNibValid !== undefined) dbPatch.doc_nib_valid = patch.docNibValid;
      if (patch.docCalibrationValid !== undefined) dbPatch.doc_calibration_valid = patch.docCalibrationValid;
      if (patch.docGensetValid !== undefined) dbPatch.doc_genset_valid = patch.docGensetValid;
      if (patch.docEnvValid !== undefined) dbPatch.doc_env_valid = patch.docEnvValid;

      try {
        const { error } = await supabase.from('warehouses').update(dbPatch).eq('id', warehouseId);
        if (error) throw error;
        setWarehouses((prev) => prev.map((w) => (w.id === warehouseId ? { ...w, ...patch } : w)));
        showToast('Daftar periksa dokumen berhasil diperbarui.', 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.UPDATE, `warehouses/${warehouseId}`);
        showToast('Gagal memperbarui daftar periksa dokumen.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, user]
  );

  const registerWarehouse = useCallback(
    async (input: NewWarehouseInput): Promise<boolean> => {
      const id = sanitizeDocId('wh');
      const typeLabelMap: Record<FacilityType, string> = {
        CAS: 'Controlled Atmosphere (CAS)',
        Chiller: 'Cold Storage Chiller',
        Blower: 'Instore Drying & Blower',
      };

      const newWh: Warehouse = {
        id,
        facilityCode: `REG-BBS-${Math.floor(100 + Math.random() * 899)}`,
        name: input.name.trim().slice(0, 140),
        operatorType: input.operatorType,
        managerUid: user?.uid || 'demo-warehouse-manager',
        kecamatan: input.kecamatan,
        address: input.address.trim().slice(0, 240),
        distanceKm: Number((1.5 + Math.random() * 6).toFixed(1)),
        facilityType: input.facilityType,
        facilityTypeLabel: typeLabelMap[input.facilityType],
        totalCapacityTons: Math.max(10, Math.min(50000, Number(input.totalCapacityTons))),
        occupiedTons: 0,
        bookedTons: 0,
        tariffPerTon: Math.max(0, Number(input.tariffPerTon)),
        subsidyPercent: Math.max(0, Math.min(100, Number(input.subsidyPercent))),
        verificationStatus: 'pending',
        badgeLabel: 'Pengajuan Baru',
        permitNumber: 'Menunggu Verifikasi',
        supportedCommodities: ['Bawang Merah', 'Cabai Rawit'],
        telemetryTempC: input.facilityType === 'Blower' ? 27.5 : 2.2,
        telemetryRhPercent: 68,
        telemetryO2Percent: input.facilityType === 'CAS' ? 3.1 : 20.9,
        hasIoT: input.facilityType !== 'Blower',
        docNibValid: true,
        docCalibrationValid: input.facilityType !== 'Blower',
        docGensetValid: true,
        docEnvValid: true,
        picName: input.picName.trim().slice(0, 100) || 'Pengelola Fasilitas',
        picPhone: input.picPhone.trim().slice(0, 32) || '0812-0000-0000',
        submittedAgoLabel: 'Baru saja diajukan',
      };

      if (!supabase || !user || !isAdminUser) {
        setWarehouses((prev) => [newWh, ...prev]);
        showToast(`${newWh.name} masuk antrean verifikasi (mode pratinjau).`, 'success');
        return true;
      }

      try {
        const { error } = await supabase.from('warehouses').insert(toWarehouseRow(newWh));
        if (error) throw error;
        setWarehouses((prev) => [newWh, ...prev]);
        showToast(`Fasilitas ${newWh.name} berhasil didaftarkan ke antrean verifikasi.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.CREATE, `warehouses/${id}`);
        showToast('Gagal mendaftarkan fasilitas gudang baru.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, user]
  );

  const createIntervention = useCallback(
    async (input: {
      title: string;
      category: Intervention['category'];
      status: Intervention['status'];
      description: string;
      targetTons: number;
      realizedTons: number;
      kecamatanScope: string;
    }): Promise<boolean> => {
      const id = sanitizeDocId('int');
      const newItem: Intervention = {
        id,
        title: input.title.trim().slice(0, 140),
        category: input.category,
        status: input.status,
        description: input.description.trim().slice(0, 400),
        targetTons: Math.max(0, input.targetTons),
        realizedTons: Math.max(0, input.realizedTons),
        kecamatanScope: input.kecamatanScope.slice(0, 140),
      };

      if (!supabase || !user || !isAdminUser) {
        setInterventions((prev) => [newItem, ...prev]);
        showToast(`Aksi "${newItem.title}" dicatat (mode pratinjau).`, 'success');
        return true;
      }

      try {
        const { error } = await supabase.from('interventions').insert(toInterventionRow(newItem));
        if (error) throw error;
        setInterventions((prev) => [newItem, ...prev]);
        showToast(`Tindakan "${newItem.title}" berhasil dipublikasikan ke Supabase.`, 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.CREATE, `interventions/${id}`);
        showToast('Gagal menyimpan intervensi ke Supabase.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, user]
  );

  const updateSystemThresholds = useCallback(
    async (warningPct: number, surplusPct: number): Promise<boolean> => {
      const next: SystemConfig = {
        ...systemConfig,
        warningThresholdPct: Math.max(50, Math.min(95, warningPct)),
        surplusThresholdPct: Math.max(85, Math.min(180, surplusPct)),
      };

      if (!supabase || !user || !isAdminUser) {
        setSystemConfig(next);
        showToast('Ambang batas peringatan diperbarui (mode pratinjau).', 'success');
        return true;
      }

      try {
        const { error } = await supabase.from('system_config').upsert(
          {
            id: 'pilot_brebes_v1',
            seeded: next.seeded,
            warning_threshold_pct: next.warningThresholdPct,
            surplus_threshold_pct: next.surplusThresholdPct,
            active_season: next.activeSeason,
          },
          { onConflict: 'id' }
        );
        if (error) throw error;
        setSystemConfig(next);
        showToast('Parameter ambang batas wilayah tersimpan ke Supabase.', 'success');
        return true;
      } catch (error) {
        logSupabaseFailure(error, OperationType.WRITE, 'system_config/pilot_brebes_v1');
        showToast('Gagal menyimpan ambang batas ke Supabase.', 'error');
        return false;
      }
    },
    [isAdminUser, showToast, systemConfig, user]
  );

  const value = useMemo<LumbungTaniContextValue>(
    () => ({
      isSupabaseReady: isSupabaseConfigured,
      user,
      userProfile,
      authReady,
      isAdminUser,
      isWarehouseManagerUser,
      isVerifiedFarmer,
      canAccessFarmerPortal,
      canAccessWarehousePortal,
      canAccessAdminPortal,
      activeRole,
      setActiveRole,
      roleModalOpen,
      setRoleModalOpen,
      authModalView,
      setAuthModalView,
      openAuthModal,
      pendingReceipt,
      clearPendingReceipt,
      signInAsFarmer,
      registerFarmer,
      submitFarmerIdentity,
      resendVerificationEmail,
      signInAsStaff,
      signOutUser,
      loadingData,
      isCloudSeeded,
      commodities,
      warehouses,
      plantingPlans,
      bookings,
      interventions,
      systemConfig,
      farmerApplicants,
      selectedWarehouseId,
      setSelectedWarehouseId,
      selectedCommodityId,
      setSelectedCommodityId,
      seedPilotDataToCloud,
      refreshFarmerApplicants,
      approveFarmer,
      rejectFarmer,
      createPlantingPlan,
      updatePlantingPlanStatus,
      createBooking,
      cancelBooking,
      approveBooking,
      rejectBooking,
      completeBooking,
      updateWarehouseFacility,
      verifyWarehouse,
      updateWarehouseChecklist,
      registerWarehouse,
      createIntervention,
      updateSystemThresholds,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      user,
      userProfile,
      authReady,
      isAdminUser,
      isWarehouseManagerUser,
      isVerifiedFarmer,
      canAccessFarmerPortal,
      canAccessWarehousePortal,
      canAccessAdminPortal,
      activeRole,
      setActiveRole,
      roleModalOpen,
      authModalView,
      openAuthModal,
      pendingReceipt,
      clearPendingReceipt,
      signInAsFarmer,
      registerFarmer,
      submitFarmerIdentity,
      resendVerificationEmail,
      signInAsStaff,
      signOutUser,
      loadingData,
      isCloudSeeded,
      commodities,
      warehouses,
      plantingPlans,
      bookings,
      interventions,
      systemConfig,
      farmerApplicants,
      selectedWarehouseId,
      selectedCommodityId,
      seedPilotDataToCloud,
      refreshFarmerApplicants,
      approveFarmer,
      rejectFarmer,
      createPlantingPlan,
      updatePlantingPlanStatus,
      createBooking,
      cancelBooking,
      approveBooking,
      rejectBooking,
      completeBooking,
      updateWarehouseFacility,
      verifyWarehouse,
      updateWarehouseChecklist,
      registerWarehouse,
      createIntervention,
      updateSystemThresholds,
      toasts,
      showToast,
      dismissToast,
    ]
  );

  return <LumbungTaniContext.Provider value={value}>{children}</LumbungTaniContext.Provider>;
};

export function useLumbungTani(): LumbungTaniContextValue {
  const ctx = useContext(LumbungTaniContext);
  if (!ctx) {
    throw new Error('useLumbungTani harus digunakan di dalam LumbungTaniProvider');
  }
  return ctx;
}
