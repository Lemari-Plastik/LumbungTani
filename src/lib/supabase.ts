import { createClient, type SupabaseClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import type {
  AccountRole,
  AuthUser,
  Booking,
  BookingStatus,
  Commodity,
  CommodityIconKey,
  FacilityType,
  FarmerIdType,
  FarmerVerificationStatus,
  Intervention,
  OperatorType,
  PlantingPlan,
  PlantingStatus,
  SupplyStatus,
  SystemConfig,
  UserProfile,
  UserRoleView,
  VerificationStatus,
  Warehouse,
} from '../types/lumbungtani';

const env = import.meta.env as Record<string, string | undefined>;

const rawUrl = (env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const rawAnonKey = (
  env.VITE_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  ''
).trim();

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  const upper = value.toUpperCase();
  return (
    upper.includes('YOUR_SUPABASE') ||
    upper.includes('YOUR-SUPABASE') ||
    upper.includes('MY_SUPABASE') ||
    upper.includes('YOUR-PROJECT-REF') ||
    upper === 'HTTPS://YOUR-PROJECT.SUPABASE.CO'
  );
}

export const isSupabaseConfigured =
  !isPlaceholder(rawUrl) &&
  !isPlaceholder(rawAnonKey) &&
  /^https?:\/\//i.test(rawUrl);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SupabaseErrorInfo {
  error: string;
  code?: string | null;
  details?: string | null;
  hint?: string | null;
  operationType: OperationType;
  path: string | null;
}

export function handleSupabaseError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errObj =
    typeof error === 'object' && error !== null
      ? (error as { message?: string; code?: string; details?: string; hint?: string })
      : null;

  const errInfo: SupabaseErrorInfo = {
    error: errObj?.message ?? (error instanceof Error ? error.message : String(error)),
    code: errObj?.code ?? null,
    details: errObj?.details ?? null,
    hint: errObj?.hint ?? null,
    operationType,
    path,
  };
  console.error('Supabase Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testSupabaseConnection(): Promise<boolean> {
  if (!supabase) {
    return false;
  }
  try {
    const { error } = await supabase
      .from('system_config')
      .select('id')
      .limit(1);

    if (error) {
      console.warn('Pemeriksaan koneksi Supabase:', error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Koneksi Supabase gagal. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.', error);
    return false;
  }
}

export function mapAuthUser(sbUser: SupabaseAuthUser | null): AuthUser | null {
  if (!sbUser) return null;
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (typeof meta.display_name === 'string' && meta.display_name) ||
    sbUser.email?.split('@')[0] ||
    'Petani Brebes';

  return {
    id: sbUser.id,
    uid: sbUser.id,
    email: sbUser.email ?? '',
    displayName: fullName.slice(0, 120),
    emailVerified: Boolean(sbUser.email_confirmed_at || sbUser.confirmed_at),
  };
}

// --- Database Row Interfaces (snake_case) & Domain Mappers (camelCase) ---

export interface UserRow {
  uid: string;
  display_name: string;
  email: string;
  phone: string | null;
  poktan_name: string | null;
  kecamatan: string | null;
  account_role: AccountRole;
  preferred_view: UserRoleView;
  warehouse_id: string | null;
  farmer_id_type: FarmerIdType | null;
  farmer_id_number: string | null;
  farmer_id_doc_url: string | null;
  verification_status: FarmerVerificationStatus | null;
  verification_notes: string | null;
  email_verified?: boolean | null;
  verified_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CommodityRow {
  id: string;
  name: string;
  latin_name: string | null;
  icon_key: CommodityIconKey;
  cycle_days_min: number;
  cycle_days_max: number;
  yield_per_ha_min: number;
  yield_per_ha_max: number;
  yield_default: number;
  shelf_life_normal: string | null;
  shelf_life_cold: string | null;
  status: SupplyStatus;
  summary: string;
  price_normal_range: string | null;
  price_risk_range: string | null;
  sentra_label: string | null;
  image_key: 'shallot' | 'chili_potato' | null;
  weekly_base_tons: number[];
  weekly_capacity_tons: number;
  updated_at?: string;
}

export interface WarehouseRow {
  id: string;
  facility_code: string | null;
  name: string;
  operator_type: OperatorType;
  manager_uid: string | null;
  kecamatan: string;
  address: string;
  distance_km: number;
  facility_type: FacilityType;
  facility_type_label: string | null;
  total_capacity_tons: number;
  occupied_tons: number;
  booked_tons: number;
  tariff_per_ton: number;
  subsidy_percent: number;
  verification_status: VerificationStatus;
  badge_label: string | null;
  permit_number: string | null;
  supported_commodities: string[] | null;
  telemetry_temp_c: number;
  telemetry_rh_percent: number;
  telemetry_o2_percent: number;
  has_iot: boolean;
  doc_nib_valid: boolean;
  doc_calibration_valid: boolean;
  doc_genset_valid: boolean;
  doc_env_valid: boolean;
  pic_name: string | null;
  pic_phone: string | null;
  submitted_ago_label: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PlantingPlanRow {
  id: string;
  farmer_uid: string;
  plot_label: string;
  poktan_name: string | null;
  kecamatan: string;
  commodity_id: string;
  commodity_name: string;
  variety: string | null;
  area_ha: number;
  planting_date: string;
  harvest_date: string;
  harvest_week_index: number;
  estimated_tons: number;
  status: PlantingStatus;
  created_at?: string;
  updated_at?: string;
}

export interface BookingRow {
  id: string;
  booking_code: string;
  farmer_uid: string;
  farmer_name: string;
  poktan_name: string | null;
  kecamatan: string | null;
  farmer_phone: string | null;
  warehouse_id: string;
  warehouse_manager_uid: string | null;
  warehouse_name: string;
  commodity_id: string;
  commodity_name: string;
  variety: string | null;
  tons: number;
  sacks: number | null;
  start_date: string;
  end_date: string;
  duration_months: number;
  estimated_cost: number;
  subsidy_applied: boolean;
  status: BookingStatus;
  room_code: string | null;
  rejection_reason: string | null;
  rejection_notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface InterventionRow {
  id: string;
  title: string;
  category: Intervention['category'];
  status: Intervention['status'];
  description: string;
  target_tons: number;
  realized_tons: number;
  kecamatan_scope: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SystemConfigRow {
  id: string;
  seeded: boolean;
  warning_threshold_pct: number;
  surplus_threshold_pct: number;
  active_season: string;
  updated_at?: string;
}

export function mapUserRow(row: UserRow): UserProfile {
  return {
    uid: row.uid,
    displayName: row.display_name,
    email: row.email,
    phone: row.phone ?? undefined,
    poktanName: row.poktan_name ?? undefined,
    kecamatan: row.kecamatan ?? undefined,
    accountRole: row.account_role,
    preferredView: row.preferred_view,
    warehouseId: row.warehouse_id ?? undefined,
    farmerIdType: row.farmer_id_type ?? undefined,
    farmerIdNumber: row.farmer_id_number ?? undefined,
    farmerIdDocUrl: row.farmer_id_doc_url ?? undefined,
    verificationStatus: row.verification_status ?? 'pending',
    verificationNotes: row.verification_notes ?? undefined,
    emailVerified: typeof row.email_verified === 'boolean' ? row.email_verified : undefined,
    createdAt: row.created_at ?? undefined,
    verifiedAt: row.verified_at ?? undefined,
  };
}

export function toUserRow(
  profile: UserProfile
): Omit<UserRow, 'created_at' | 'updated_at' | 'email_verified' | 'verified_at'> {
  return {
    uid: profile.uid,
    display_name: profile.displayName,
    email: profile.email,
    phone: profile.phone ?? null,
    poktan_name: profile.poktanName ?? null,
    kecamatan: profile.kecamatan ?? null,
    account_role: profile.accountRole,
    preferred_view: profile.preferredView,
    warehouse_id: profile.warehouseId ?? null,
    farmer_id_type: profile.farmerIdType ?? null,
    farmer_id_number: profile.farmerIdNumber ?? null,
    farmer_id_doc_url: profile.farmerIdDocUrl ?? null,
    verification_status: profile.verificationStatus ?? 'pending',
    verification_notes: profile.verificationNotes ?? null,
  };
}

export const FARMER_ID_BUCKET = 'farmer-ids';

const ALLOWED_ID_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_ID_FILE_BYTES = 5 * 1024 * 1024;
const SAFE_STORAGE_PATH_RE = /^[a-zA-Z0-9_-]{8,128}\/id-[0-9]{10,20}\.(jpg|jpeg|png|webp|pdf)$/;

export async function uploadFarmerIdDocument(
  userId: string,
  file: File
): Promise<{ path: string | null; error?: string }> {
  if (!supabase) {
    return { path: null };
  }
  if (!ALLOWED_ID_MIME_TYPES.has(file.type)) {
    return { path: null, error: 'Format file tidak didukung. Gunakan JPG, PNG, WebP, atau PDF.' };
  }
  if (file.size <= 0 || file.size > MAX_ID_FILE_BYTES) {
    return { path: null, error: 'Ukuran file maksimal 5 MB.' };
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
  };
  const safeExt = extMap[file.type] || 'jpg';
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = `${safeUid}/id-${Date.now()}.${safeExt}`;

  const { error } = await supabase.storage
    .from(FARMER_ID_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    });

  if (error) {
    return { path: null, error: error.message };
  }
  return { path: filePath };
}

export async function getSignedFarmerIdUrl(pathOrUrl: string): Promise<string | null> {
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;

  // Reject unsafe schemes; only permit HTTPS URLs or strict storage bucket relative paths
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (!SAFE_STORAGE_PATH_RE.test(trimmed)) {
    return null;
  }
  if (!supabase) return null;

  const { data, error } = await supabase.storage
    .from(FARMER_ID_BUCKET)
    .createSignedUrl(trimmed, 300);

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export function mapCommodityRow(row: CommodityRow): Commodity {
  return {
    id: row.id,
    name: row.name,
    latinName: row.latin_name ?? '',
    iconKey: row.icon_key,
    cycleDaysMin: Number(row.cycle_days_min ?? 60),
    cycleDaysMax: Number(row.cycle_days_max ?? 75),
    yieldPerHaMin: Number(row.yield_per_ha_min ?? 8),
    yieldPerHaMax: Number(row.yield_per_ha_max ?? 12),
    yieldDefault: Number(row.yield_default),
    shelfLifeNormal: row.shelf_life_normal ?? '',
    shelfLifeCold: row.shelf_life_cold ?? '',
    status: row.status,
    summary: row.summary,
    priceNormalRange: row.price_normal_range ?? '',
    priceRiskRange: row.price_risk_range ?? '',
    sentraLabel: row.sentra_label ?? '',
    imageKey: row.image_key === 'chili_potato' ? 'chili_potato' : 'shallot',
    weeklyBaseTons: Array.isArray(row.weekly_base_tons)
      ? row.weekly_base_tons.map((v) => Number(v))
      : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    weeklyCapacityTons: Number(row.weekly_capacity_tons),
  };
}

export function toCommodityRow(c: Commodity): Omit<CommodityRow, 'updated_at'> {
  return {
    id: c.id,
    name: c.name,
    latin_name: c.latinName,
    icon_key: c.iconKey,
    cycle_days_min: c.cycleDaysMin,
    cycle_days_max: c.cycleDaysMax,
    yield_per_ha_min: c.yieldPerHaMin,
    yield_per_ha_max: c.yieldPerHaMax,
    yield_default: c.yieldDefault,
    shelf_life_normal: c.shelfLifeNormal,
    shelf_life_cold: c.shelfLifeCold,
    status: c.status,
    summary: c.summary,
    price_normal_range: c.priceNormalRange,
    price_risk_range: c.priceRiskRange,
    sentra_label: c.sentraLabel,
    image_key: c.imageKey,
    weekly_base_tons: c.weeklyBaseTons,
    weekly_capacity_tons: c.weeklyCapacityTons,
  };
}

export function mapWarehouseRow(row: WarehouseRow): Warehouse {
  return {
    id: row.id,
    facilityCode: row.facility_code ?? '',
    name: row.name,
    operatorType: row.operator_type,
    managerUid: row.manager_uid ?? undefined,
    kecamatan: row.kecamatan,
    address: row.address,
    distanceKm: Number(row.distance_km ?? 0),
    facilityType: row.facility_type,
    facilityTypeLabel: row.facility_type_label ?? row.facility_type,
    totalCapacityTons: Number(row.total_capacity_tons),
    occupiedTons: Number(row.occupied_tons),
    bookedTons: Number(row.booked_tons),
    tariffPerTon: Number(row.tariff_per_ton),
    subsidyPercent: Number(row.subsidy_percent),
    verificationStatus: row.verification_status,
    badgeLabel: row.badge_label ?? '',
    permitNumber: row.permit_number ?? '',
    supportedCommodities: Array.isArray(row.supported_commodities)
      ? row.supported_commodities
      : ['Bawang Merah'],
    telemetryTempC: Number(row.telemetry_temp_c ?? 2.2),
    telemetryRhPercent: Number(row.telemetry_rh_percent ?? 68),
    telemetryO2Percent: Number(row.telemetry_o2_percent ?? 20.9),
    hasIoT: Boolean(row.has_iot),
    docNibValid: Boolean(row.doc_nib_valid),
    docCalibrationValid: Boolean(row.doc_calibration_valid),
    docGensetValid: Boolean(row.doc_genset_valid),
    docEnvValid: Boolean(row.doc_env_valid),
    picName: row.pic_name ?? '',
    picPhone: row.pic_phone ?? '',
    submittedAgoLabel: row.submitted_ago_label ?? undefined,
  };
}

export function toWarehouseRow(w: Warehouse): Omit<WarehouseRow, 'created_at' | 'updated_at'> {
  return {
    id: w.id,
    facility_code: w.facilityCode,
    name: w.name,
    operator_type: w.operatorType,
    manager_uid: w.managerUid ?? null,
    kecamatan: w.kecamatan,
    address: w.address,
    distance_km: w.distanceKm,
    facility_type: w.facilityType,
    facility_type_label: w.facilityTypeLabel,
    total_capacity_tons: w.totalCapacityTons,
    occupied_tons: w.occupiedTons,
    booked_tons: w.bookedTons,
    tariff_per_ton: w.tariffPerTon,
    subsidy_percent: w.subsidyPercent,
    verification_status: w.verificationStatus,
    badge_label: w.badgeLabel,
    permit_number: w.permitNumber,
    supported_commodities: w.supportedCommodities,
    telemetry_temp_c: w.telemetryTempC,
    telemetry_rh_percent: w.telemetryRhPercent,
    telemetry_o2_percent: w.telemetryO2Percent,
    has_iot: w.hasIoT,
    doc_nib_valid: w.docNibValid,
    doc_calibration_valid: w.docCalibrationValid,
    doc_genset_valid: w.docGensetValid,
    doc_env_valid: w.docEnvValid,
    pic_name: w.picName,
    pic_phone: w.picPhone,
    submitted_ago_label: w.submittedAgoLabel ?? null,
  };
}

export function mapPlantingPlanRow(row: PlantingPlanRow): PlantingPlan {
  return {
    id: row.id,
    farmerUid: row.farmer_uid,
    plotLabel: row.plot_label,
    poktanName: row.poktan_name ?? 'Poktan Makmur Sari',
    kecamatan: row.kecamatan,
    commodityId: row.commodity_id,
    commodityName: row.commodity_name,
    variety: row.variety ?? '',
    areaHa: Number(row.area_ha),
    plantingDate: row.planting_date,
    harvestDate: row.harvest_date,
    harvestWeekIndex: Number(row.harvest_week_index),
    estimatedTons: Number(row.estimated_tons),
    status: row.status,
  };
}

export function toPlantingPlanRow(p: PlantingPlan): Omit<PlantingPlanRow, 'created_at' | 'updated_at'> {
  return {
    id: p.id,
    farmer_uid: p.farmerUid,
    plot_label: p.plotLabel,
    poktan_name: p.poktanName,
    kecamatan: p.kecamatan,
    commodity_id: p.commodityId,
    commodity_name: p.commodityName,
    variety: p.variety,
    area_ha: p.areaHa,
    planting_date: p.plantingDate,
    harvest_date: p.harvestDate,
    harvest_week_index: p.harvestWeekIndex,
    estimated_tons: p.estimatedTons,
    status: p.status,
  };
}

export function mapBookingRow(row: BookingRow): Booking {
  return {
    id: row.id,
    bookingCode: row.booking_code,
    farmerUid: row.farmer_uid,
    farmerName: row.farmer_name,
    poktanName: row.poktan_name ?? '',
    kecamatan: row.kecamatan ?? '',
    farmerPhone: row.farmer_phone ?? '',
    warehouseId: row.warehouse_id,
    warehouseManagerUid: row.warehouse_manager_uid ?? undefined,
    warehouseName: row.warehouse_name,
    commodityId: row.commodity_id,
    commodityName: row.commodity_name,
    variety: row.variety ?? '',
    tons: Number(row.tons),
    sacks: Number(row.sacks ?? Math.round(Number(row.tons) * 20)),
    startDate: row.start_date,
    endDate: row.end_date,
    durationMonths: Number(row.duration_months),
    estimatedCost: Number(row.estimated_cost),
    subsidyApplied: Boolean(row.subsidy_applied),
    status: row.status,
    roomCode: row.room_code ?? undefined,
    rejectionReason: row.rejection_reason ?? undefined,
    rejectionNotes: row.rejection_notes ?? undefined,
  };
}

export function toBookingRow(b: Booking): Omit<BookingRow, 'created_at' | 'updated_at'> {
  return {
    id: b.id,
    booking_code: b.bookingCode,
    farmer_uid: b.farmerUid,
    farmer_name: b.farmerName,
    poktan_name: b.poktanName,
    kecamatan: b.kecamatan,
    farmer_phone: b.farmerPhone,
    warehouse_id: b.warehouseId,
    warehouse_manager_uid: b.warehouseManagerUid ?? null,
    warehouse_name: b.warehouseName,
    commodity_id: b.commodityId,
    commodity_name: b.commodityName,
    variety: b.variety,
    tons: b.tons,
    sacks: b.sacks,
    start_date: b.startDate,
    end_date: b.endDate,
    duration_months: b.durationMonths,
    estimated_cost: b.estimatedCost,
    subsidy_applied: b.subsidyApplied,
    status: b.status,
    room_code: b.roomCode ?? null,
    rejection_reason: b.rejectionReason ?? null,
    rejection_notes: b.rejectionNotes ?? null,
  };
}

export function mapInterventionRow(row: InterventionRow): Intervention {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    status: row.status,
    description: row.description,
    targetTons: Number(row.target_tons ?? 0),
    realizedTons: Number(row.realized_tons ?? 0),
    kecamatanScope: row.kecamatan_scope ?? '',
  };
}

export function toInterventionRow(item: Intervention): Omit<InterventionRow, 'created_at' | 'updated_at'> {
  return {
    id: item.id,
    title: item.title,
    category: item.category,
    status: item.status,
    description: item.description,
    target_tons: item.targetTons,
    realized_tons: item.realizedTons,
    kecamatan_scope: item.kecamatanScope,
  };
}

export function mapSystemConfigRow(row: SystemConfigRow): SystemConfig {
  return {
    seeded: Boolean(row.seeded),
    warningThresholdPct: Number(row.warning_threshold_pct),
    surplusThresholdPct: Number(row.surplus_threshold_pct),
    activeSeason: row.active_season,
  };
}
