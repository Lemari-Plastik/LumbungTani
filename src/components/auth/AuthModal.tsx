import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileImage,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Tractor,
  Upload,
  User,
  Users,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import { useLumbungTani } from '../../context/LumbungTaniContext';
import { BREBES_KECAMATANS } from '../../data/seedData';
import type { FarmerIdType, UserRoleView } from '../../types/lumbungtani';
import { BrandMark } from '../common/AppPrimitives';
import { EASE_ORGANIC } from '../common/MotionPrimitives';

const ID_TYPE_OPTIONS: { id: FarmerIdType; label: string; placeholder: string; hint: string }[] = [
  {
    id: 'ktp',
    label: 'KTP (NIK)',
    placeholder: '332909xxxxxxxxxx (16 digit)',
    hint: 'Masukkan 16 digit NIK sesuai KTP asli.',
  },
  {
    id: 'kartu_tani',
    label: 'Kartu Tani',
    placeholder: 'KT-3329-01-00xxxx',
    hint: 'Nomor Kartu Tani atau kartu anggota Poktan.',
  },
  {
    id: 'simluhtan',
    label: 'ID Simluhtan',
    placeholder: 'SIM-3329-xxxxxx',
    hint: 'Nomor registrasi petani di sistem Simluhtan.',
  },
];

const KECAMATAN_CHOICES = BREBES_KECAMATANS.filter((k) => k !== 'Semua Kecamatan');

export const AuthModal: React.FC = () => {
  const {
    isSupabaseReady,
    roleModalOpen,
    setRoleModalOpen,
    authModalView,
    setAuthModalView,
    activeRole,
    setActiveRole,
    user,
    userProfile,
    isAdminUser,
    isWarehouseManagerUser,
    canAccessFarmerPortal,
    canAccessWarehousePortal,
    canAccessAdminPortal,
    pendingReceipt,
    clearPendingReceipt,
    signInAsFarmer,
    registerFarmer,
    submitFarmerIdentity,
    resendVerificationEmail,
    signInAsStaff,
    signOutUser,
  } = useLumbungTani();

  // Sign In state (shared between farmer & staff)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(0);
  const [lockoutSecondsLeft, setLockoutSecondsLeft] = useState(0);

  // Farmer 2-step Sign Up state
  const [signupStep, setSignupStep] = useState<1 | 2>(1);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [regIdType, setRegIdType] = useState<FarmerIdType>('ktp');
  const [regIdNumber, setRegIdNumber] = useState('');
  const [regPoktan, setRegPoktan] = useState('');
  const [regKecamatan, setRegKecamatan] = useState<string>('Brebes');
  const [regFile, setRegFile] = useState<File | null>(null);
  const [regFilePreview, setRegFilePreview] = useState<string | null>(null);
  const [regError, setRegError] = useState<string | null>(null);

  // Inline identity completion for logged-in unverified farmers (e.g. Google signup or rejected resubmit)
  const [showIdentityEditor, setShowIdentityEditor] = useState(false);
  const [idEditName, setIdEditName] = useState('');
  const [idEditPhone, setIdEditPhone] = useState('');
  const [idEditPoktan, setIdEditPoktan] = useState('');
  const [idEditKec, setIdEditKec] = useState('Brebes');
  const [idEditType, setIdEditType] = useState<FarmerIdType>('ktp');
  const [idEditNumber, setIdEditNumber] = useState('');
  const [idEditFile, setIdEditFile] = useState<File | null>(null);

  useEffect(() => {
    if (!roleModalOpen) {
      setLoginError(null);
      setRegError(null);
    }
  }, [roleModalOpen]);

  useEffect(() => {
    if (userProfile) {
      setIdEditName(userProfile.displayName || user?.displayName || '');
      setIdEditPhone(userProfile.phone || '');
      setIdEditPoktan(userProfile.poktanName || '');
      setIdEditKec(userProfile.kecamatan || 'Brebes');
      setIdEditType(userProfile.farmerIdType || 'ktp');
      setIdEditNumber(userProfile.farmerIdNumber || '');
    }
  }, [user?.displayName, userProfile]);

  useEffect(() => {
    return () => {
      if (regFilePreview && regFilePreview.startsWith('blob:')) {
        URL.revokeObjectURL(regFilePreview);
      }
    };
  }, [regFilePreview]);

  // Progressive cooldown timer after repeated failed login attempts
  useEffect(() => {
    if (lockoutUntil <= Date.now()) {
      setLockoutSecondsLeft(0);
      return;
    }
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockoutSecondsLeft(remaining);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 500);
    return () => window.clearInterval(timer);
  }, [lockoutUntil]);

  const isLockedOut = lockoutSecondsLeft > 0;

  const recordFailedAttempt = () => {
    const next = failedAttempts + 1;
    setFailedAttempts(next);
    if (next >= 5) {
      setLockoutUntil(Date.now() + 30_000);
      setFailedAttempts(0);
    }
  };

  const isStaffView = authModalView === 'staff_signin';
  const hasAnyVerifiedPortal =
    canAccessFarmerPortal || canAccessWarehousePortal || canAccessAdminPortal;
  const isUnverifiedSignedInFarmer = Boolean(user && !hasAnyVerifiedPortal);

  const selectedIdMeta =
    ID_TYPE_OPTIONS.find((opt) => opt.id === regIdType) ?? ID_TYPE_OPTIONS[0];

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'signup' | 'edit'
  ) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setRegError('Ukuran file maksimal 5 MB (JPG, PNG, WebP, atau PDF).');
      return;
    }
    setRegError(null);
    if (target === 'signup') {
      if (regFilePreview && regFilePreview.startsWith('blob:')) {
        URL.revokeObjectURL(regFilePreview);
      }
      setRegFile(file);
      if (file.type.startsWith('image/')) {
        setRegFilePreview(URL.createObjectURL(file));
      } else {
        setRegFilePreview(null);
      }
    } else {
      setIdEditFile(file);
    }
  };

  const handleFarmerLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (isLockedOut) {
      setLoginError(`Terlalu banyak percobaan gagal. Coba lagi dalam ${lockoutSecondsLeft} detik.`);
      return;
    }
    if (!loginEmail.trim() || !loginPassword) return;
    setSubmitting(true);
    try {
      const res = await signInAsFarmer(loginEmail, loginPassword);
      if (!res.ok) {
        recordFailedAttempt();
        setLoginError(res.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.');
      } else {
        setFailedAttempts(0);
        setLoginPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (isLockedOut) {
      setLoginError(`Terlalu banyak percobaan gagal. Coba lagi dalam ${lockoutSecondsLeft} detik.`);
      return;
    }
    if (!loginEmail.trim() || !loginPassword) return;
    setSubmitting(true);
    try {
      const res = await signInAsStaff(loginEmail, loginPassword);
      if (!res.ok) {
        recordFailedAttempt();
        setLoginError(res.message || 'Kredensial internal tidak valid.');
      } else {
        setFailedAttempts(0);
        setLoginPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextSignupStep = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!regName.trim() || !regEmail.trim()) {
      setRegError('Nama lengkap dan email aktif wajib diisi.');
      return;
    }
    if (regPassword.length < 8 || !/[A-Za-z]/.test(regPassword) || !/\d/.test(regPassword)) {
      setRegError('Kata sandi minimal 8 karakter dengan kombinasi huruf dan angka.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setRegError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setSignupStep(2);
  };

  const handleFarmerRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    const cleanId = regIdNumber.trim().replace(/\s+/g, '');
    if (regIdType === 'ktp' && !/^\d{16}$/.test(cleanId)) {
      setRegError('NIK KTP harus terdiri dari tepat 16 digit angka.');
      return;
    }
    if (cleanId.length < 6) {
      setRegError('Nomor identitas petani minimal 6 karakter.');
      return;
    }
    if (!regPoktan.trim()) {
      setRegError('Masukkan nama Kelompok Tani (Poktan) atau Gapoktan Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerFarmer({
        displayName: regName,
        email: regEmail,
        password: regPassword,
        phone: regPhone,
        poktanName: regPoktan,
        kecamatan: regKecamatan,
        farmerIdType: regIdType,
        farmerIdNumber: cleanId,
        idFile: regFile,
      });
      if (!res.ok) {
        setRegError(res.message || 'Gagal mengajukan pendaftaran petani.');
      } else {
        setRegPassword('');
        setRegConfirmPassword('');
        setSignupStep(1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleIdentityResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ok = await submitFarmerIdentity({
        displayName: idEditName,
        phone: idEditPhone,
        poktanName: idEditPoktan,
        kecamatan: idEditKec,
        farmerIdType: idEditType,
        farmerIdNumber: idEditNumber,
        idFile: idEditFile,
      });
      if (ok) {
        setShowIdentityEditor(false);
        setIdEditFile(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (emailToResend: string) => {
    setResendingEmail(true);
    try {
      await resendVerificationEmail(emailToResend);
    } finally {
      setResendingEmail(false);
    }
  };

  // Authorized portals for signed-in verified users ONLY
  const authorizedPortals: {
    role: UserRoleView;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    toneClass: string;
  }[] = [
    {
      role: 'public',
      title: 'Portal Publik & UMKM',
      subtitle: 'Prakiraan panen, harga acuan & direktori gudang',
      icon: Users,
      toneClass: 'bg-slate-container text-on-slate',
    },
    ...(canAccessFarmerPortal
      ? [
          {
            role: 'farmer' as const,
            title: 'Portal Petani Terverifikasi',
            subtitle: 'Catat tanam, pantau panen & booking ruang dingin',
            icon: Tractor,
            toneClass: 'bg-sage-container text-on-sage',
          },
        ]
      : []),
    ...(canAccessWarehousePortal
      ? [
          {
            role: 'warehouse' as const,
            title: 'Portal Pengelola Gudang',
            subtitle: 'Persetujuan booking masuk, kapasitas & telemetri',
            icon: WarehouseIcon,
            toneClass: 'bg-ochre-container text-on-ochre',
          },
        ]
      : []),
    ...(canAccessAdminPortal
      ? [
          {
            role: 'admin' as const,
            title: 'Dasbor Admin Dinas Pertanian',
            subtitle: 'Verifikasi petani, verifikasi gudang & neraca wilayah',
            icon: Building2,
            toneClass: 'bg-terracotta-container text-on-terracotta',
          },
        ]
      : []),
  ];

  const closeModal = () => {
    setRoleModalOpen(false);
    setLoginError(null);
    setRegError(null);
  };

  return (
    <AnimatePresence>
      {roleModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-ink-primary/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closeModal}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.26, ease: EASE_ORGANIC }}
            className={`w-full ${
              !user && !pendingReceipt ? 'sm:max-w-3xl' : 'sm:max-w-lg'
            } bg-surface-canvas rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[92vh] flex flex-col shadow-[0_24px_60px_rgba(36,34,28,0.28)] border border-outline-hairline/70`}
            onClick={(e) => e.stopPropagation()}
          >
        {/* Mobile grab handle */}
        <div className="pt-2.5 pb-1 sm:hidden flex justify-center bg-surface-canvas">
          <div className="w-10 h-1.5 rounded-full bg-outline-hairline" />
        </div>

        <div className="overflow-y-auto flex-1">
          {/* ============================================================== */}
          {/* VIEW A: SIGNED-IN VERIFIED USER ACCOUNT PANEL                  */}
          {/* ============================================================== */}
          {user && hasAnyVerifiedPortal ? (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark size="md" />
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sage-solid">
                      <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isAdminUser
                          ? 'Admin Dinas Pertanian'
                          : isWarehouseManagerUser
                          ? 'Pengelola Gudang Resmi'
                          : 'Petani Terverifikasi'}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-ink-primary truncate">
                      {userProfile?.displayName || user.displayName}
                    </h2>
                    <p className="text-xs text-ink-muted truncate">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Tutup jendela akun"
                  className="min-w-[42px] min-h-[42px] rounded-full bg-surface-kraft text-ink-primary flex items-center justify-center hover:bg-surface-kraft-high transition-colors shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {userProfile?.farmerIdNumber && (
                <div className="bg-surface-kraft rounded-2xl p-3.5 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-ink-muted block text-[11px]">Identitas Petani</span>
                    <span className="font-mono font-bold text-ink-primary">
                      {userProfile.farmerIdNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-ink-muted block text-[11px]">Poktan / Wilayah</span>
                    <span className="font-bold text-ink-primary truncate block">
                      {userProfile.poktanName || 'Brebes'} · {userProfile.kecamatan || 'Brebes'}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted px-1">
                  Portal Tersedia Untuk Akun Anda
                </p>
                {authorizedPortals.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeRole === item.role;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => {
                        setActiveRole(item.role);
                        closeModal();
                      }}
                      className={`w-full text-left rounded-2xl p-3.5 transition-all flex items-center gap-3.5 ${
                        isActive
                          ? 'bg-sage-container ring-2 ring-sage-solid'
                          : 'bg-surface-kraft hover:bg-surface-kraft-high'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.toneClass}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-ink-primary">{item.title}</span>
                          {isActive && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-sage-solid text-pure-white">
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-outline-hairline flex items-center justify-between gap-3">
                <span className="text-[11px] text-ink-muted">
                  Sesi terenkripsi · Supabase Auth
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    closeModal();
                  }}
                  className="min-h-[42px] px-4 rounded-full bg-terracotta-container text-on-terracotta text-xs font-bold flex items-center gap-1.5 hover:bg-terracotta-base/30 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          ) : /* ============================================================== */
          /* VIEW B: PENDING / REJECTED FARMER VERIFICATION GATE            */
          /* ============================================================== */
          isUnverifiedSignedInFarmer || pendingReceipt ? (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  {userProfile?.verificationStatus === 'rejected' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-terracotta-container text-on-terracotta text-[11px] font-bold">
                      <AlertOctagon className="w-3.5 h-3.5 text-terracotta-solid" />
                      <span>Verifikasi Ditolak — Perlu Perbaikan</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-ochre-container text-on-ochre text-[11px] font-bold">
                      <Clock className="w-3.5 h-3.5 text-ochre-solid" />
                      <span>Menunggu Verifikasi Admin Dinas Pertanian</span>
                    </span>
                  )}
                  <h2 className="text-lg font-extrabold text-ink-primary">
                    Verifikasi Keanggotaan Petani
                  </h2>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Untuk memastikan seluruh data tanam dan kuota gudang berasal dari petani asli, akun Anda baru dapat masuk ke Portal Petani setelah email dan identitas disetujui Admin Dinas Pertanian Kab. Brebes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Tutup"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-surface-kraft text-ink-primary flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 2-Step Verification Checklist */}
              <div className="space-y-2.5">
                {/* Step 1: Email Verification */}
                <div className="bg-surface-kraft rounded-2xl p-3.5 flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      user?.emailVerified
                        ? 'bg-sage-container text-sage-solid'
                        : 'bg-ochre-container text-ochre-solid'
                    }`}
                  >
                    {user?.emailVerified ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Mail className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-ink-primary">
                        1. Verifikasi Email Aktif
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          user?.emailVerified
                            ? 'bg-sage-container text-on-sage'
                            : 'bg-ochre-container text-on-ochre'
                        }`}
                      >
                        {user?.emailVerified ? 'Terverifikasi' : 'Menunggu Konfirmasi'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted truncate">
                      {user?.email || pendingReceipt?.email}
                    </p>
                    {!user?.emailVerified && isSupabaseReady && (
                      <button
                        type="button"
                        disabled={resendingEmail}
                        onClick={() =>
                          void handleResend(user?.email || pendingReceipt?.email || '')
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sage-solid hover:underline pt-0.5 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${resendingEmail ? 'animate-spin' : ''}`} />
                        <span>
                          {resendingEmail ? 'Mengirim ulang...' : 'Kirim ulang tautan verifikasi email'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Step 2: Admin Dinas ID Approval */}
                <div className="bg-surface-kraft rounded-2xl p-3.5 flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      userProfile?.verificationStatus === 'rejected'
                        ? 'bg-terracotta-container text-terracotta-solid'
                        : 'bg-ochre-container text-ochre-solid'
                    }`}
                  >
                    {userProfile?.verificationStatus === 'rejected' ? (
                      <AlertOctagon className="w-4 h-4" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-ink-primary">
                        2. Verifikasi ID oleh Admin Dinas Pertanian
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          userProfile?.verificationStatus === 'rejected'
                            ? 'bg-terracotta-container text-on-terracotta'
                            : 'bg-ochre-container text-on-ochre'
                        }`}
                      >
                        {userProfile?.verificationStatus === 'rejected'
                          ? 'Ditolak'
                          : 'Dalam Antrean'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {(userProfile?.farmerIdNumber || pendingReceipt?.farmerIdNumber) ? (
                        <>
                          Identitas:{' '}
                          <span className="font-mono font-bold text-ink-primary">
                            {userProfile?.farmerIdNumber || pendingReceipt?.farmerIdNumber}
                          </span>{' '}
                          · {userProfile?.poktanName || pendingReceipt?.poktanName || 'Poktan'} (Kec.{' '}
                          {userProfile?.kecamatan || pendingReceipt?.kecamatan || 'Brebes'})
                        </>
                      ) : (
                        'Anda belum melengkapi NIK KTP / Kartu Tani. Lengkapi identitas di bawah agar Admin Dinas dapat menyetujui akun Anda.'
                      )}
                    </p>
                    {userProfile?.verificationNotes && (
                      <div className="mt-1.5 p-2.5 rounded-xl bg-terracotta-container/70 text-on-terracotta text-xs">
                        <strong>Catatan Admin Dinas:</strong> {userProfile.verificationNotes}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Inline Identity Submission / Upload (for Google users, missing ID photo, or rejected farmers) */}
              {user && (!userProfile?.farmerIdNumber || !userProfile?.farmerIdDocUrl || userProfile?.verificationStatus === 'rejected' || showIdentityEditor) && (
                <div className="bg-surface-kraft-high/60 border border-outline-hairline rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold text-ink-primary">
                      {userProfile?.farmerIdNumber
                        ? 'Unggah Foto ID / Perbarui Data Identitas'
                        : 'Lengkapi Identitas Petani (Wajib)'}
                    </p>
                    {showIdentityEditor && userProfile?.farmerIdNumber && (
                      <button
                        type="button"
                        onClick={() => setShowIdentityEditor(false)}
                        className="text-[11px] font-bold text-ink-muted hover:text-ink-primary"
                      >
                        Tutup
                      </button>
                    )}
                  </div>

                  <form onSubmit={(e) => void handleIdentityResubmit(e)} className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {ID_TYPE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setIdEditType(opt.id)}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-colors ${
                            idEditType === opt.id
                              ? 'bg-sage-solid text-pure-white'
                              : 'bg-surface-canvas text-ink-primary border border-outline-hairline'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      required
                      value={idEditNumber}
                      onChange={(e) => setIdEditNumber(e.target.value)}
                      placeholder="Nomor NIK KTP / Kartu Tani"
                      className="w-full h-10 px-3 rounded-xl bg-surface-canvas border border-outline-hairline text-xs font-mono text-ink-primary focus:outline-none focus:ring-2 focus:ring-sage-solid"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={idEditPoktan}
                        onChange={(e) => setIdEditPoktan(e.target.value)}
                        placeholder="Nama Poktan / Gapoktan"
                        className="w-full h-10 px-3 rounded-xl bg-surface-canvas border border-outline-hairline text-xs text-ink-primary focus:outline-none focus:ring-2 focus:ring-sage-solid"
                      />
                      <select
                        value={idEditKec}
                        onChange={(e) => setIdEditKec(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-surface-canvas border border-outline-hairline text-xs text-ink-primary focus:outline-none focus:ring-2 focus:ring-sage-solid"
                      >
                        {KECAMATAN_CHOICES.map((k) => (
                          <option key={k} value={k}>
                            Kec. {k}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-canvas border border-dashed border-outline-hairline cursor-pointer hover:border-sage-solid transition-colors">
                      <Upload className="w-4 h-4 text-sage-solid shrink-0" />
                      <span className="text-xs text-ink-muted truncate flex-1">
                        {idEditFile
                          ? idEditFile.name
                          : userProfile?.farmerIdDocUrl
                          ? 'Foto identitas sudah terunggah (klik untuk ganti)'
                          : 'Unggah foto KTP / Kartu Tani (JPG/PNG/PDF, maks 5MB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={(e) => handleFileChange(e, 'edit')}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[42px] rounded-full bg-sage-solid text-pure-white text-xs font-bold hover:bg-primary transition-colors disabled:opacity-60"
                    >
                      {submitting ? 'Menyimpan...' : 'Kirim Data Identitas ke Dinas'}
                    </button>
                  </form>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {user && !showIdentityEditor && userProfile?.farmerIdNumber && userProfile?.farmerIdDocUrl && (
                  <button
                    type="button"
                    onClick={() => setShowIdentityEditor(true)}
                    className="text-xs font-bold text-sage-solid hover:underline"
                  >
                    Perbarui Data Identitas
                  </button>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  {pendingReceipt && !user && (
                    <button
                      type="button"
                      onClick={() => {
                        clearPendingReceipt();
                        setAuthModalView('farmer_signin');
                      }}
                      className="min-h-[42px] px-4 rounded-full bg-surface-kraft text-ink-primary text-xs font-bold hover:bg-surface-kraft-high transition-colors"
                    >
                      Ke Halaman Masuk
                    </button>
                  )}
                  {user && (
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="min-h-[42px] px-4 rounded-full bg-surface-kraft text-ink-primary text-xs font-bold flex items-center gap-1.5 hover:bg-surface-kraft-high transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeModal}
                    className="min-h-[42px] px-5 rounded-full bg-sage-solid text-pure-white text-xs font-bold hover:bg-primary transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================== */
            /* VIEW C: REDESIGNED SPLIT-PANEL LOGIN & FARMER REGISTRATION     */
            /* ============================================================== */
            <div className="grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
              {/* Left Editorial Brand Column */}
              <div
                className={`md:col-span-5 p-6 flex flex-col justify-between gap-6 text-pure-white relative overflow-hidden ${
                  isStaffView
                    ? 'bg-gradient-to-br from-[#1F272E] via-[#2B3742] to-[#1A2026]'
                    : 'bg-gradient-to-br from-[#2B4A22] via-[#3D6331] to-[#233D1B]'
                }`}
              >
                {/* Decorative organic radial glow */}
                <div
                  className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full opacity-20 blur-2xl"
                  style={{
                    background: isStaffView ? '#A6B7C7' : '#ECC95E',
                  }}
                />
                <div className="relative space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-pure-white/15 border border-pure-white/20 flex items-center justify-center">
                        {isStaffView ? (
                          <Lock className="w-4 h-4 text-pure-white" />
                        ) : (
                          <Sprout className="w-5 h-5 text-pure-white" />
                        )}
                      </div>
                      <div>
                        <span className="text-sm font-extrabold tracking-tight block leading-tight">
                          LumbungTani
                        </span>
                        <span className="text-[11px] text-pure-white/75 block">
                          Kabupaten Brebes
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={closeModal}
                      aria-label="Tutup"
                      className="md:hidden min-w-[38px] min-h-[38px] rounded-full bg-pure-white/15 text-pure-white flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {isStaffView ? (
                    <div className="space-y-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pure-white/12 text-[10px] font-bold uppercase tracking-wider text-pure-white/90">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Akses Internal Terbatas</span>
                      </span>
                      <h2 className="text-xl font-extrabold leading-snug">
                        Portal Admin Dinas &amp; Pengelola Gudang
                      </h2>
                      <p className="text-xs text-pure-white/80 leading-relaxed">
                        Halaman ini khusus untuk petugas resmi Dinas Pertanian Kab. Brebes dan pengelola fasilitas gudang terverifikasi. Hak akses diverifikasi langsung oleh server.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pure-white/12 text-[10px] font-bold uppercase tracking-wider text-pure-white/90">
                        <Tractor className="w-3.5 h-3.5" />
                        <span>Portal Resmi Petani</span>
                      </span>
                      <h2 className="text-xl font-extrabold leading-snug">
                        {authModalView === 'farmer_signup'
                          ? 'Daftar Akun Petani Terverifikasi'
                          : 'Masuk ke Portal Petani Brebes'}
                      </h2>
                      <p className="text-xs text-pure-white/80 leading-relaxed">
                        Catat jadwal tanam lahan Anda, pantau risiko panen raya 12 minggu, dan pesan kuota gudang pendingin bersubsidi.
                      </p>
                    </div>
                  )}
                </div>

                {/* Bottom Trust Steps (Hidden on small mobile to keep form immediately visible) */}
                <div className="relative hidden md:block space-y-2.5 pt-4 border-t border-pure-white/15">
                  {isStaffView ? (
                    <div className="space-y-2 text-[11px] text-pure-white/80">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-sage-base shrink-0" />
                        <span>Validasi peran berbasis RLS &amp; tabel otorisasi</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-sage-base shrink-0" />
                        <span>Akun petani/publik tidak dapat mengakses portal ini</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 text-[11px] text-pure-white/85">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-pure-white/60">
                        Alur Verifikasi Petani Asli
                      </p>
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-ochre-base shrink-0" />
                        <span>1. Konfirmasi alamat email aktif Anda</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-3.5 h-3.5 text-ochre-base shrink-0" />
                        <span>2. Sertakan NIK KTP / Kartu Tani &amp; foto ID</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <BadgeCheck className="w-3.5 h-3.5 text-ochre-base shrink-0" />
                        <span>3. Disetujui Admin Dinas Pertanian Kab. Brebes</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Interactive Form Column */}
              <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 bg-surface-canvas">
                <div className="space-y-4">
                  {/* Top Bar: Close button + Mode Switcher */}
                  <div className="flex items-center justify-between gap-2">
                    {isStaffView ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthModalView('farmer_signin');
                          setLoginError(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink-primary transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Kembali ke Login Petani</span>
                      </button>
                    ) : (
                      <div className="inline-flex p-1 rounded-full bg-surface-kraft border border-outline-hairline/60">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthModalView('farmer_signin');
                            setLoginError(null);
                            setRegError(null);
                          }}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                            authModalView === 'farmer_signin'
                              ? 'bg-sage-solid text-pure-white shadow-xs'
                              : 'text-ink-muted hover:text-ink-primary'
                          }`}
                        >
                          Masuk Petani
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthModalView('farmer_signup');
                            setSignupStep(1);
                            setLoginError(null);
                            setRegError(null);
                          }}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                            authModalView === 'farmer_signup'
                              ? 'bg-sage-solid text-pure-white shadow-xs'
                              : 'text-ink-muted hover:text-ink-primary'
                          }`}
                        >
                          Daftar Petani
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={closeModal}
                      aria-label="Tutup jendela masuk"
                      className="hidden md:flex min-w-[38px] min-h-[38px] rounded-full bg-surface-kraft text-ink-primary items-center justify-center hover:bg-surface-kraft-high transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {!isSupabaseReady && (
                    <div className="rounded-2xl bg-ochre-container/80 p-3 flex items-start gap-2.5 text-xs text-on-ochre">
                      <AlertTriangle className="w-4 h-4 text-ochre-solid shrink-0 mt-0.5" />
                      <p className="leading-relaxed">
                        <strong>Supabase belum dikonfigurasi:</strong> Isi{' '}
                        <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                        <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> (atau{' '}
                        <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>) di{' '}
                        <code className="font-mono">.env.local</code> lalu restart server.
                      </p>
                    </div>
                  )}

                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${authModalView}-${signupStep}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE_ORGANIC }}
                    >
                  {/* -------- TAB 1: FARMER SIGN IN -------- */}
                  {authModalView === 'farmer_signin' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-base font-extrabold text-ink-primary">
                          Masuk dengan Akun Petani
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          Gunakan email yang sudah diverifikasi dan disetujui Admin Dinas Pertanian.
                        </p>
                      </div>

                      <form onSubmit={(e) => void handleFarmerLoginSubmit(e)} className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-ink-primary block">
                            Email Petani
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="email"
                              required
                              autoComplete="email"
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              placeholder="contoh: slamet@poktanbrebes.id"
                              className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-ink-primary block">
                            Kata Sandi
                          </label>
                          <div className="relative">
                            <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type={showLoginPw ? 'text' : 'password'}
                              required
                              autoComplete="current-password"
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Masukkan kata sandi"
                              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                            />
                            <button
                              type="button"
                              onClick={() => setShowLoginPw((v) => !v)}
                              aria-label="Tampilkan atau sembunyikan kata sandi"
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                            >
                              {showLoginPw ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {loginError && (
                          <div className="rounded-xl bg-terracotta-container p-3 text-xs text-on-terracotta space-y-1.5">
                            <div className="flex items-start gap-2">
                              <AlertOctagon className="w-4 h-4 text-terracotta-solid shrink-0 mt-0.5" />
                              <span>{loginError}</span>
                            </div>
                            {loginError.toLowerCase().includes('belum diverifikasi') && loginEmail && (
                              <button
                                type="button"
                                disabled={resendingEmail}
                                onClick={() => void handleResend(loginEmail)}
                                className="text-[11px] font-bold underline pl-6"
                              >
                                {resendingEmail ? 'Mengirim ulang...' : 'Kirim ulang email verifikasi'}
                              </button>
                            )}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submitting || !isSupabaseReady || isLockedOut}
                          className="w-full min-h-[46px] rounded-full bg-sage-solid text-pure-white text-xs font-extrabold hover:bg-primary transition-colors disabled:opacity-55 flex items-center justify-center gap-2"
                        >
                          <span>
                            {isLockedOut
                              ? `Tunggu ${lockoutSecondsLeft} detik...`
                              : submitting
                              ? 'Memeriksa akun...'
                              : 'Masuk sebagai Petani'}
                          </span>
                          {!submitting && !isLockedOut && <ArrowRight className="w-4 h-4" />}
                        </button>
                      </form>

                      <p className="text-center text-xs text-ink-muted pt-1">
                        Belum terdaftar sebagai petani?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setAuthModalView('farmer_signup');
                            setSignupStep(1);
                          }}
                          className="font-bold text-sage-solid hover:underline"
                        >
                          Ajukan Pendaftaran Petani
                        </button>
                      </p>
                    </div>
                  )}

                  {/* -------- TAB 2: FARMER 2-STEP REGISTRATION -------- */}
                  {authModalView === 'farmer_signup' && (
                    <div className="space-y-3.5">
                      {/* Step Indicator */}
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold text-ink-primary">
                            {signupStep === 1
                              ? 'Langkah 1: Data Akun & Email'
                              : 'Langkah 2: Verifikasi Identitas Petani'}
                          </h3>
                          <p className="text-xs text-ink-muted">
                            {signupStep === 1
                              ? 'Email akan diverifikasi untuk mengonfirmasi kepemilikan akun.'
                              : 'Identitas akan ditinjau Admin Dinas Pertanian sebelum akun aktif.'}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-sage-container text-on-sage text-[11px] font-extrabold shrink-0">
                          {signupStep} / 2
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-surface-kraft overflow-hidden">
                        <div
                          className="h-full bg-sage-solid transition-all duration-300"
                          style={{ width: signupStep === 1 ? '50%' : '100%' }}
                        />
                      </div>

                      {signupStep === 1 ? (
                        <form onSubmit={handleNextSignupStep} className="space-y-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-ink-primary block">
                              Nama Lengkap (sesuai KTP)
                            </label>
                            <div className="relative">
                              <User className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                required
                                value={regName}
                                onChange={(e) => setRegName(e.target.value)}
                                placeholder="Mis. Slamet Riyadi"
                                className="w-full h-10 pl-10 pr-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-ink-primary block">
                                Email Aktif
                              </label>
                              <div className="relative">
                                <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="email"
                                  required
                                  value={regEmail}
                                  onChange={(e) => setRegEmail(e.target.value)}
                                  placeholder="petani@email.com"
                                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                                />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-ink-primary block">
                                No. HP / WhatsApp
                              </label>
                              <div className="relative">
                                <Phone className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="tel"
                                  required
                                  value={regPhone}
                                  onChange={(e) => setRegPhone(e.target.value)}
                                  placeholder="0812-xxxx-xxxx"
                                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-ink-primary block">
                                Kata Sandi (min. 8 karakter)
                              </label>
                              <div className="relative">
                                <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type={showRegPw ? 'text' : 'password'}
                                  required
                                  minLength={8}
                                  value={regPassword}
                                  onChange={(e) => setRegPassword(e.target.value)}
                                  placeholder="Min. 8 karakter"
                                  className="w-full h-10 pl-9 pr-9 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowRegPw((v) => !v)}
                                  aria-label="Toggle kata sandi"
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                                >
                                  {showRegPw ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-ink-primary block">
                                Konfirmasi Kata Sandi
                              </label>
                              <input
                                type={showRegPw ? 'text' : 'password'}
                                required
                                minLength={8}
                                value={regConfirmPassword}
                                onChange={(e) => setRegConfirmPassword(e.target.value)}
                                placeholder="Ulangi kata sandi"
                                className="w-full h-10 px-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                              />
                            </div>
                          </div>

                          {regError && (
                            <div className="rounded-xl bg-terracotta-container p-2.5 text-xs text-on-terracotta flex items-start gap-2">
                              <AlertOctagon className="w-4 h-4 text-terracotta-solid shrink-0 mt-0.5" />
                              <span>{regError}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            className="w-full min-h-[46px] rounded-full bg-sage-solid text-pure-white text-xs font-extrabold hover:bg-primary transition-colors flex items-center justify-center gap-2"
                          >
                            <span>Lanjut ke Verifikasi Identitas</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={(e) => void handleFarmerRegisterSubmit(e)} className="space-y-3">
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-ink-primary block">
                              Jenis Identitas Petani
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {ID_TYPE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setRegIdType(opt.id)}
                                  className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-colors ${
                                    regIdType === opt.id
                                      ? 'bg-sage-solid text-pure-white'
                                      : 'bg-surface-kraft text-ink-primary hover:bg-surface-kraft-high'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-ink-primary block">
                              Nomor {selectedIdMeta.label}
                            </label>
                            <div className="relative">
                              <CreditCard className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                required
                                value={regIdNumber}
                                onChange={(e) => setRegIdNumber(e.target.value)}
                                placeholder={selectedIdMeta.placeholder}
                                className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs font-mono text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                              />
                            </div>
                            <p className="text-[11px] text-ink-muted">{selectedIdMeta.hint}</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-ink-primary block">
                                Kelompok Tani (Poktan)
                              </label>
                              <input
                                type="text"
                                required
                                value={regPoktan}
                                onChange={(e) => setRegPoktan(e.target.value)}
                                placeholder="Mis. Poktan Makmur Sari"
                                className="w-full h-10 px-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-ink-primary block">
                                Kecamatan Lahan
                              </label>
                              <div className="relative">
                                <MapPin className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <select
                                  value={regKecamatan}
                                  onChange={(e) => setRegKecamatan(e.target.value)}
                                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-sage-solid"
                                >
                                  {KECAMATAN_CHOICES.map((k) => (
                                    <option key={k} value={k}>
                                      Kec. {k}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* ID Photo Upload */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-ink-primary block">
                              Foto {selectedIdMeta.label} (untuk pengecekan Dinas)
                            </label>
                            <label className="flex items-center gap-3 p-3 rounded-xl bg-surface-kraft/60 border border-dashed border-outline-hairline cursor-pointer hover:border-sage-solid transition-colors">
                              {regFilePreview ? (
                                <img
                                  src={regFilePreview}
                                  alt="Pratinjau dokumen identitas"
                                  className="w-12 h-9 rounded-lg object-cover border border-outline-hairline shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-sage-container text-sage-solid flex items-center justify-center shrink-0">
                                  <FileImage className="w-5 h-5" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-ink-primary truncate">
                                  {regFile ? regFile.name : 'Pilih foto KTP / Kartu Tani'}
                                </p>
                                <p className="text-[11px] text-ink-muted">
                                  JPG, PNG, WebP, atau PDF · Maks. 5 MB · Tersimpan privat
                                </p>
                              </div>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                onChange={(e) => handleFileChange(e, 'signup')}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <div className="rounded-xl bg-ochre-container/75 p-2.5 text-[11px] text-on-ochre flex items-start gap-2 leading-relaxed">
                            <Clock className="w-4 h-4 text-ochre-solid shrink-0 mt-0.5" />
                            <span>
                              Akun <strong>tidak langsung aktif</strong>. Setelah Anda mengonfirmasi email, <strong>Admin Dinas Pertanian</strong> akan memverifikasi identitas Anda terlebih dahulu.
                            </span>
                          </div>

                          {regError && (
                            <div className="rounded-xl bg-terracotta-container p-2.5 text-xs text-on-terracotta flex items-start gap-2">
                              <AlertOctagon className="w-4 h-4 text-terracotta-solid shrink-0 mt-0.5" />
                              <span>{regError}</span>
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSignupStep(1);
                                setRegError(null);
                              }}
                              className="min-h-[44px] px-4 rounded-full bg-surface-kraft text-ink-primary text-xs font-bold hover:bg-surface-kraft-high transition-colors"
                            >
                              Kembali
                            </button>
                            <button
                              type="submit"
                              disabled={submitting}
                              className="flex-1 min-h-[44px] px-4 rounded-full bg-sage-solid text-pure-white text-xs font-extrabold hover:bg-primary transition-colors disabled:opacity-55"
                            >
                              {submitting ? 'Mengirim Pengajuan...' : 'Ajukan Pendaftaran & Verifikasi'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* -------- TAB 3: SECURE STAFF LOGIN (ADMIN & WAREHOUSE MANAGER) -------- */}
                  {isStaffView && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-base font-extrabold text-ink-primary">
                          Masuk Petugas Internal
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          Masukkan kredensial resmi Admin Dinas Pertanian atau Pengelola Gudang. Pendaftaran publik dinonaktifkan di jalur ini.
                        </p>
                      </div>

                      <form onSubmit={(e) => void handleStaffLoginSubmit(e)} className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-ink-primary block">
                            Email Resmi Instansi / Pengelola
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="email"
                              required
                              autoComplete="email"
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              placeholder="nama@dinaspertanian.brebes.go.id"
                              className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-slate-solid"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-ink-primary block">
                            Kata Sandi
                          </label>
                          <div className="relative">
                            <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type={showLoginPw ? 'text' : 'password'}
                              required
                              autoComplete="current-password"
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Kata sandi akun internal"
                              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface-kraft/70 border border-outline-hairline text-xs text-ink-primary focus:bg-pure-white focus:outline-none focus:ring-2 focus:ring-slate-solid"
                            />
                            <button
                              type="button"
                              onClick={() => setShowLoginPw((v) => !v)}
                              aria-label="Toggle kata sandi"
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                            >
                              {showLoginPw ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {loginError && (
                          <div className="rounded-xl bg-terracotta-container p-3 text-xs text-on-terracotta flex items-start gap-2">
                            <AlertOctagon className="w-4 h-4 text-terracotta-solid shrink-0 mt-0.5" />
                            <span>{loginError}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submitting || !isSupabaseReady || isLockedOut}
                          className="w-full min-h-[46px] rounded-full bg-slate-solid text-pure-white text-xs font-extrabold hover:bg-on-slate transition-colors disabled:opacity-55 flex items-center justify-center gap-2"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>
                            {isLockedOut
                              ? `Tunggu ${lockoutSecondsLeft} detik...`
                              : submitting
                              ? 'Memverifikasi Otoritas...'
                              : 'Masuk Portal Internal'}
                          </span>
                        </button>
                      </form>
                    </div>
                  )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Discreet, accessible footer link for Admin & Warehouse Manager */}
                {!isStaffView && (
                  <div className="pt-3 border-t border-outline-hairline/50 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-ink-muted/60">
                      LumbungTani · Brebes
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthModalView('staff_signin');
                        setLoginError(null);
                      }}
                      className="text-[11px] text-ink-muted/65 hover:text-ink-primary focus-visible:text-ink-primary focus-visible:underline transition-colors inline-flex items-center gap-1"
                    >
                      <Lock className="w-3 h-3 opacity-70" />
                      <span>for admin and warehouse manager</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
