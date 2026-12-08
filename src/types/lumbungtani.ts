export type UserRoleView = 'public' | 'farmer' | 'warehouse' | 'admin';

export type AccountRole = 'member' | 'warehouse_manager' | 'admin';

export type SupplyStatus = 'aman' | 'waspada' | 'surplus';

export type CommodityIconKey = 'sprout' | 'flame' | 'leaf' | 'wheat';

export type FacilityType = 'CAS' | 'Chiller' | 'Blower';

export type OperatorType = 'BUMDes' | 'Koperasi' | 'Poktan' | 'Swasta';

export type VerificationStatus = 'pending' | 'verified' | 'needs_renewal';

export type FarmerIdType = 'ktp' | 'kartu_tani' | 'simluhtan';

export type FarmerVerificationStatus = 'pending' | 'verified' | 'rejected';

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';

export type PlantingStatus = 'aktif' | 'panen' | 'selesai';

export interface AuthUser {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  poktanName?: string;
  kecamatan?: string;
  accountRole: AccountRole;
  preferredView: UserRoleView;
  warehouseId?: string;
  farmerIdType?: FarmerIdType;
  farmerIdNumber?: string;
  farmerIdDocUrl?: string;
  verificationStatus: FarmerVerificationStatus;
  verificationNotes?: string;
  emailVerified?: boolean;
  createdAt?: string;
  verifiedAt?: string;
}

export interface FarmerRegistrationInput {
  displayName: string;
  email: string;
  password: string;
  phone: string;
  poktanName: string;
  kecamatan: string;
  farmerIdType: FarmerIdType;
  farmerIdNumber: string;
  idFile?: File | null;
}

export interface FarmerIdentitySubmissionInput {
  displayName: string;
  phone: string;
  poktanName: string;
  kecamatan: string;
  farmerIdType: FarmerIdType;
  farmerIdNumber: string;
  idFile?: File | null;
}

export interface Commodity {
  id: string;
  name: string;
  latinName: string;
  iconKey: CommodityIconKey;
  cycleDaysMin: number;
  cycleDaysMax: number;
  yieldPerHaMin: number;
  yieldPerHaMax: number;
  yieldDefault: number;
  shelfLifeNormal: string;
  shelfLifeCold: string;
  status: SupplyStatus;
  summary: string;
  priceNormalRange: string;
  priceRiskRange: string;
  sentraLabel: string;
  imageKey: 'shallot' | 'chili_potato';
  weeklyBaseTons: number[];
  weeklyCapacityTons: number;
}

export interface Warehouse {
  id: string;
  facilityCode: string;
  name: string;
  operatorType: OperatorType;
  managerUid?: string;
  kecamatan: string;
  address: string;
  distanceKm: number;
  facilityType: FacilityType;
  facilityTypeLabel: string;
  totalCapacityTons: number;
  occupiedTons: number;
  bookedTons: number;
  tariffPerTon: number;
  subsidyPercent: number;
  verificationStatus: VerificationStatus;
  badgeLabel: string;
  permitNumber: string;
  supportedCommodities: string[];
  telemetryTempC: number;
  telemetryRhPercent: number;
  telemetryO2Percent: number;
  hasIoT: boolean;
  docNibValid: boolean;
  docCalibrationValid: boolean;
  docGensetValid: boolean;
  docEnvValid: boolean;
  picName: string;
  picPhone: string;
  submittedAgoLabel?: string;
}

export interface PlantingPlan {
  id: string;
  farmerUid: string;
  plotLabel: string;
  poktanName: string;
  kecamatan: string;
  commodityId: string;
  commodityName: string;
  variety: string;
  areaHa: number;
  plantingDate: string;
  harvestDate: string;
  harvestWeekIndex: number;
  estimatedTons: number;
  status: PlantingStatus;
}

export interface Booking {
  id: string;
  bookingCode: string;
  farmerUid: string;
  farmerName: string;
  poktanName: string;
  kecamatan: string;
  farmerPhone: string;
  warehouseId: string;
  warehouseManagerUid?: string;
  warehouseName: string;
  commodityId: string;
  commodityName: string;
  variety: string;
  tons: number;
  sacks: number;
  startDate: string;
  endDate: string;
  durationMonths: number;
  estimatedCost: number;
  subsidyApplied: boolean;
  status: BookingStatus;
  roomCode?: string;
  rejectionReason?: string;
  rejectionNotes?: string;
}

export interface Intervention {
  id: string;
  title: string;
  category: 'subsidi' | 'distribusi' | 'pengering' | 'peringatan_ppl';
  status: 'berjalan' | 'negosiasi' | 'siap' | 'terkirim';
  description: string;
  targetTons: number;
  realizedTons: number;
  kecamatanScope: string;
}

export interface SystemConfig {
  seeded: boolean;
  warningThresholdPct: number;
  surplusThresholdPct: number;
  activeSeason: string;
}

export interface WeeklySupplyPoint {
  weekIndex: number;
  weekLabel: string;
  dateRange: string;
  baseTons: number;
  farmerAddedTons: number;
  totalTons: number;
  farmerOwnTons: number;
  capacityTons: number;
  ratioPct: number;
  status: SupplyStatus;
  surplusTons: number;
}

export interface KecamatanRiskRow {
  kecamatan: string;
  villagesCount: number;
  poktanCount: number;
  areaHa: number;
  estimatedHarvestTons: number;
  warehouseSummary: string;
  warehouseCapacityTons: number;
  weeklyRatios: number[];
  peakStatus: SupplyStatus;
  note: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}
