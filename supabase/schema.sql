-- =============================================================================
-- LumbungTani Kabupaten Brebes — Supabase PostgreSQL Schema, RLS, & RPCs
-- =============================================================================
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- It is idempotent and safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. TABLES & INTEGRITY CONSTRAINTS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.users (
  uid uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 160),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 32),
  poktan_name text CHECK (poktan_name IS NULL OR char_length(poktan_name) <= 120),
  kecamatan text CHECK (kecamatan IS NULL OR char_length(kecamatan) <= 80),
  account_role text NOT NULL DEFAULT 'member'
    CHECK (account_role IN ('member', 'warehouse_manager', 'admin')),
  preferred_view text NOT NULL DEFAULT 'public'
    CHECK (preferred_view IN ('public', 'farmer', 'warehouse', 'admin')),
  warehouse_id text CHECK (warehouse_id IS NULL OR char_length(warehouse_id) <= 128),
  farmer_id_type text CHECK (farmer_id_type IS NULL OR farmer_id_type IN ('ktp', 'kartu_tani', 'simluhtan')),
  farmer_id_number text CHECK (farmer_id_number IS NULL OR char_length(farmer_id_number) BETWEEN 6 AND 64),
  farmer_id_doc_url text CHECK (farmer_id_doc_url IS NULL OR char_length(farmer_id_doc_url) <= 2000),
  verification_status text NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verification_notes text CHECK (verification_notes IS NULL OR char_length(verification_notes) <= 400),
  verified_by uuid REFERENCES auth.users(id),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Safe migrations if public.users already existed before farmer verification was added
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS farmer_id_type text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS farmer_id_number text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS farmer_id_doc_url text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS verification_notes text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES auth.users(id);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS verified_at timestamptz;

CREATE TABLE IF NOT EXISTS public.commodities (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_-]+$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  latin_name text CHECK (latin_name IS NULL OR char_length(latin_name) <= 120),
  icon_key text NOT NULL CHECK (icon_key IN ('sprout', 'flame', 'leaf', 'wheat')),
  cycle_days_min integer NOT NULL DEFAULT 60,
  cycle_days_max integer NOT NULL DEFAULT 75,
  yield_per_ha_min double precision NOT NULL DEFAULT 8,
  yield_per_ha_max double precision NOT NULL DEFAULT 12,
  yield_default double precision NOT NULL CHECK (yield_default > 0 AND yield_default <= 100),
  shelf_life_normal text CHECK (shelf_life_normal IS NULL OR char_length(shelf_life_normal) <= 40),
  shelf_life_cold text CHECK (shelf_life_cold IS NULL OR char_length(shelf_life_cold) <= 40),
  status text NOT NULL CHECK (status IN ('aman', 'waspada', 'surplus')),
  summary text NOT NULL CHECK (char_length(summary) <= 400),
  price_normal_range text CHECK (price_normal_range IS NULL OR char_length(price_normal_range) <= 60),
  price_risk_range text CHECK (price_risk_range IS NULL OR char_length(price_risk_range) <= 60),
  sentra_label text CHECK (sentra_label IS NULL OR char_length(sentra_label) <= 120),
  image_key text CHECK (image_key IS NULL OR char_length(image_key) <= 64),
  weekly_base_tons double precision[] NOT NULL CHECK (array_length(weekly_base_tons, 1) = 12),
  weekly_capacity_tons double precision NOT NULL CHECK (weekly_capacity_tons > 0 AND weekly_capacity_tons <= 100000),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.warehouses (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_-]+$'),
  facility_code text CHECK (facility_code IS NULL OR char_length(facility_code) <= 40),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 140),
  operator_type text NOT NULL CHECK (operator_type IN ('BUMDes', 'Koperasi', 'Poktan', 'Swasta')),
  manager_uid text CHECK (manager_uid IS NULL OR char_length(manager_uid) <= 128),
  kecamatan text NOT NULL CHECK (char_length(kecamatan) BETWEEN 2 AND 80),
  address text NOT NULL CHECK (char_length(address) BETWEEN 2 AND 240),
  distance_km double precision NOT NULL DEFAULT 0 CHECK (distance_km >= 0 AND distance_km <= 200),
  facility_type text NOT NULL CHECK (facility_type IN ('CAS', 'Chiller', 'Blower')),
  facility_type_label text CHECK (facility_type_label IS NULL OR char_length(facility_type_label) <= 80),
  total_capacity_tons double precision NOT NULL CHECK (total_capacity_tons > 0 AND total_capacity_tons <= 50000),
  occupied_tons double precision NOT NULL DEFAULT 0 CHECK (occupied_tons >= 0),
  booked_tons double precision NOT NULL DEFAULT 0 CHECK (booked_tons >= 0),
  tariff_per_ton integer NOT NULL DEFAULT 0 CHECK (tariff_per_ton >= 0 AND tariff_per_ton <= 10000000),
  subsidy_percent integer NOT NULL DEFAULT 0 CHECK (subsidy_percent >= 0 AND subsidy_percent <= 100),
  verification_status text NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'needs_renewal')),
  badge_label text CHECK (badge_label IS NULL OR char_length(badge_label) <= 60),
  permit_number text CHECK (permit_number IS NULL OR char_length(permit_number) <= 80),
  supported_commodities text[] NOT NULL DEFAULT ARRAY['Bawang Merah']
    CHECK (array_length(supported_commodities, 1) BETWEEN 1 AND 10),
  telemetry_temp_c double precision NOT NULL DEFAULT 2.2,
  telemetry_rh_percent integer NOT NULL DEFAULT 68,
  telemetry_o2_percent double precision NOT NULL DEFAULT 20.9,
  has_iot boolean NOT NULL DEFAULT false,
  doc_nib_valid boolean NOT NULL DEFAULT false,
  doc_calibration_valid boolean NOT NULL DEFAULT false,
  doc_genset_valid boolean NOT NULL DEFAULT false,
  doc_env_valid boolean NOT NULL DEFAULT false,
  pic_name text CHECK (pic_name IS NULL OR char_length(pic_name) <= 100),
  pic_phone text CHECK (pic_phone IS NULL OR char_length(pic_phone) <= 32),
  submitted_ago_label text CHECK (submitted_ago_label IS NULL OR char_length(submitted_ago_label) <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT warehouses_capacity_check CHECK (occupied_tons + booked_tons <= total_capacity_tons)
);

CREATE TABLE IF NOT EXISTS public.planting_plans (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_-]+$'),
  farmer_uid text NOT NULL CHECK (char_length(farmer_uid) BETWEEN 1 AND 128 AND farmer_uid ~ '^[a-zA-Z0-9_-]+$'),
  plot_label text NOT NULL CHECK (char_length(plot_label) BETWEEN 1 AND 120),
  poktan_name text CHECK (poktan_name IS NULL OR char_length(poktan_name) <= 120),
  kecamatan text NOT NULL CHECK (char_length(kecamatan) BETWEEN 2 AND 80),
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON UPDATE CASCADE,
  commodity_name text NOT NULL CHECK (char_length(commodity_name) BETWEEN 1 AND 80),
  variety text CHECK (variety IS NULL OR char_length(variety) <= 80),
  area_ha double precision NOT NULL CHECK (area_ha > 0 AND area_ha <= 500),
  planting_date text NOT NULL CHECK (char_length(planting_date) BETWEEN 8 AND 32),
  harvest_date text NOT NULL CHECK (char_length(harvest_date) BETWEEN 8 AND 32),
  harvest_week_index integer NOT NULL CHECK (harvest_week_index BETWEEN 0 AND 11),
  estimated_tons double precision NOT NULL CHECK (estimated_tons > 0 AND estimated_tons <= 10000),
  status text NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'panen', 'selesai')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_-]+$'),
  booking_code text NOT NULL CHECK (char_length(booking_code) BETWEEN 4 AND 32),
  farmer_uid text NOT NULL CHECK (char_length(farmer_uid) BETWEEN 1 AND 128 AND farmer_uid ~ '^[a-zA-Z0-9_-]+$'),
  farmer_name text NOT NULL CHECK (char_length(farmer_name) BETWEEN 1 AND 120),
  poktan_name text CHECK (poktan_name IS NULL OR char_length(poktan_name) <= 120),
  kecamatan text CHECK (kecamatan IS NULL OR char_length(kecamatan) <= 80),
  farmer_phone text CHECK (farmer_phone IS NULL OR char_length(farmer_phone) <= 32),
  warehouse_id text NOT NULL REFERENCES public.warehouses(id) ON UPDATE CASCADE,
  warehouse_manager_uid text CHECK (warehouse_manager_uid IS NULL OR char_length(warehouse_manager_uid) <= 128),
  warehouse_name text NOT NULL CHECK (char_length(warehouse_name) BETWEEN 2 AND 140),
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON UPDATE CASCADE,
  commodity_name text NOT NULL CHECK (char_length(commodity_name) BETWEEN 1 AND 80),
  variety text CHECK (variety IS NULL OR char_length(variety) <= 80),
  tons double precision NOT NULL CHECK (tons > 0 AND tons <= 500),
  sacks integer CHECK (sacks IS NULL OR (sacks >= 0 AND sacks <= 20000)),
  start_date text NOT NULL CHECK (char_length(start_date) BETWEEN 8 AND 32),
  end_date text NOT NULL CHECK (char_length(end_date) BETWEEN 8 AND 32),
  duration_months integer NOT NULL CHECK (duration_months BETWEEN 1 AND 12),
  estimated_cost bigint NOT NULL CHECK (estimated_cost >= 0 AND estimated_cost <= 500000000),
  subsidy_applied boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
  room_code text CHECK (room_code IS NULL OR char_length(room_code) <= 40),
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 200),
  rejection_notes text CHECK (rejection_notes IS NULL OR char_length(rejection_notes) <= 400),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.interventions (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_-]+$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 140),
  category text NOT NULL CHECK (category IN ('subsidi', 'distribusi', 'pengering', 'peringatan_ppl')),
  status text NOT NULL CHECK (status IN ('berjalan', 'negosiasi', 'siap', 'terkirim')),
  description text NOT NULL CHECK (char_length(description) <= 400),
  target_tons double precision NOT NULL DEFAULT 0 CHECK (target_tons >= 0 AND target_tons <= 100000),
  realized_tons double precision NOT NULL DEFAULT 0 CHECK (realized_tons >= 0 AND realized_tons <= 100000),
  kecamatan_scope text CHECK (kecamatan_scope IS NULL OR char_length(kecamatan_scope) <= 140),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.system_config (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_-]+$'),
  seeded boolean NOT NULL DEFAULT false,
  warning_threshold_pct integer NOT NULL DEFAULT 80 CHECK (warning_threshold_pct BETWEEN 50 AND 100),
  surplus_threshold_pct integer NOT NULL DEFAULT 100 CHECK (surplus_threshold_pct BETWEEN 80 AND 200),
  active_season text NOT NULL CHECK (char_length(active_season) BETWEEN 2 AND 80),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Useful Indexes
CREATE INDEX IF NOT EXISTS idx_warehouses_manager_uid ON public.warehouses (manager_uid);
CREATE INDEX IF NOT EXISTS idx_planting_plans_farmer_uid ON public.planting_plans (farmer_uid);
CREATE INDEX IF NOT EXISTS idx_planting_plans_commodity_id ON public.planting_plans (commodity_id);
CREATE INDEX IF NOT EXISTS idx_bookings_farmer_uid ON public.bookings (farmer_uid);
CREATE INDEX IF NOT EXISTS idx_bookings_warehouse_id ON public.bookings (warehouse_id);
CREATE INDEX IF NOT EXISTS idx_bookings_manager_uid ON public.bookings (warehouse_manager_uid);

-- -----------------------------------------------------------------------------
-- 2. SECURITY HELPER FUNCTIONS
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.admins a
    WHERE a.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_warehouse_owner(p_warehouse_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.warehouses w
    WHERE w.id = p_warehouse_id
      AND w.manager_uid = auth.uid()::text
  );
$$;

CREATE OR REPLACE FUNCTION public.is_verified_farmer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM auth.users au
        WHERE au.id = auth.uid()
          AND au.email_confirmed_at IS NOT NULL
      )
      AND EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.uid = auth.uid()
          AND u.verification_status = 'verified'
      )
    )
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. TIMESTAMP & INVARIANT GUARD TRIGGERS (ENFORCING SECURITY SPEC)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_timestamps_with_created()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
    NEW.updated_at := now();
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_updated_at_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Guard: non-admin users cannot escalate account_role, self-verify, or tamper immutable fields
CREATE OR REPLACE FUNCTION public.guard_user_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Reject dangerous URI schemes in farmer_id_doc_url for all callers
  IF NEW.farmer_id_doc_url IS NOT NULL
    AND NEW.farmer_id_doc_url ~* '^\s*(javascript|data|vbscript|file):' THEN
    RAISE EXCEPTION 'Invalid document path or URL scheme'
      USING ERRCODE = '22023';
  END IF;

  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.uid IS DISTINCT FROM OLD.uid
    OR NEW.email IS DISTINCT FROM OLD.email
    OR NEW.account_role IS DISTINCT FROM OLD.account_role
    OR NEW.warehouse_id IS DISTINCT FROM OLD.warehouse_id
    OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
    OR NEW.verification_notes IS DISTINCT FROM OLD.verification_notes
    OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
    OR NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
    RAISE EXCEPTION 'Permission denied: restricted user columns cannot be modified'
      USING ERRCODE = '42501';
  END IF;

  -- Once verified by Admin Dinas Pertanian, farmer ID credentials become immutable
  IF OLD.verification_status = 'verified' AND (
    NEW.farmer_id_type IS DISTINCT FROM OLD.farmer_id_type
    OR NEW.farmer_id_number IS DISTINCT FROM OLD.farmer_id_number
    OR NEW.farmer_id_doc_url IS DISTINCT FROM OLD.farmer_id_doc_url
  ) THEN
    RAISE EXCEPTION 'Permission denied: verified identity documents cannot be altered'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- Guard: warehouse managers can only modify operational fields on their facility
CREATE OR REPLACE FUNCTION public.guard_warehouse_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.facility_code IS DISTINCT FROM OLD.facility_code
    OR NEW.name IS DISTINCT FROM OLD.name
    OR NEW.operator_type IS DISTINCT FROM OLD.operator_type
    OR NEW.manager_uid IS DISTINCT FROM OLD.manager_uid
    OR NEW.kecamatan IS DISTINCT FROM OLD.kecamatan
    OR NEW.distance_km IS DISTINCT FROM OLD.distance_km
    OR NEW.facility_type IS DISTINCT FROM OLD.facility_type
    OR NEW.facility_type_label IS DISTINCT FROM OLD.facility_type_label
    OR NEW.total_capacity_tons IS DISTINCT FROM OLD.total_capacity_tons
    OR NEW.subsidy_percent IS DISTINCT FROM OLD.subsidy_percent
    OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
    OR NEW.badge_label IS DISTINCT FROM OLD.badge_label
    OR NEW.permit_number IS DISTINCT FROM OLD.permit_number
    OR NEW.supported_commodities IS DISTINCT FROM OLD.supported_commodities
    OR NEW.has_iot IS DISTINCT FROM OLD.has_iot
    OR NEW.doc_nib_valid IS DISTINCT FROM OLD.doc_nib_valid
    OR NEW.doc_calibration_valid IS DISTINCT FROM OLD.doc_calibration_valid
    OR NEW.doc_genset_valid IS DISTINCT FROM OLD.doc_genset_valid
    OR NEW.doc_env_valid IS DISTINCT FROM OLD.doc_env_valid
    OR NEW.submitted_ago_label IS DISTINCT FROM OLD.submitted_ago_label THEN
    RAISE EXCEPTION 'Permission denied: only admin may modify verification or static facility attributes'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- Guard: non-admin planting plan edits locked once status = 'selesai'
CREATE OR REPLACE FUNCTION public.guard_planting_plan_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'selesai' THEN
    RAISE EXCEPTION 'Permission denied: completed planting plan cannot be modified'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.farmer_uid IS DISTINCT FROM OLD.farmer_uid
    OR NEW.poktan_name IS DISTINCT FROM OLD.poktan_name
    OR NEW.kecamatan IS DISTINCT FROM OLD.kecamatan
    OR NEW.commodity_id IS DISTINCT FROM OLD.commodity_id
    OR NEW.commodity_name IS DISTINCT FROM OLD.commodity_name THEN
    RAISE EXCEPTION 'Permission denied: immutable planting plan fields cannot be modified'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- Guard: strict booking state machine & column restrictions
CREATE OR REPLACE FUNCTION public.guard_booking_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_is_farmer boolean;
  v_is_wh_owner boolean;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.booking_code IS DISTINCT FROM OLD.booking_code
    OR NEW.farmer_uid IS DISTINCT FROM OLD.farmer_uid
    OR NEW.farmer_name IS DISTINCT FROM OLD.farmer_name
    OR NEW.poktan_name IS DISTINCT FROM OLD.poktan_name
    OR NEW.kecamatan IS DISTINCT FROM OLD.kecamatan
    OR NEW.farmer_phone IS DISTINCT FROM OLD.farmer_phone
    OR NEW.warehouse_id IS DISTINCT FROM OLD.warehouse_id
    OR NEW.warehouse_manager_uid IS DISTINCT FROM OLD.warehouse_manager_uid
    OR NEW.warehouse_name IS DISTINCT FROM OLD.warehouse_name
    OR NEW.commodity_id IS DISTINCT FROM OLD.commodity_id
    OR NEW.commodity_name IS DISTINCT FROM OLD.commodity_name
    OR NEW.variety IS DISTINCT FROM OLD.variety
    OR NEW.tons IS DISTINCT FROM OLD.tons
    OR NEW.sacks IS DISTINCT FROM OLD.sacks
    OR NEW.start_date IS DISTINCT FROM OLD.start_date
    OR NEW.end_date IS DISTINCT FROM OLD.end_date
    OR NEW.duration_months IS DISTINCT FROM OLD.duration_months
    OR NEW.estimated_cost IS DISTINCT FROM OLD.estimated_cost
    OR NEW.subsidy_applied IS DISTINCT FROM OLD.subsidy_applied THEN
    RAISE EXCEPTION 'Permission denied: immutable booking fields cannot be modified'
      USING ERRCODE = '42501';
  END IF;

  v_is_farmer := (OLD.farmer_uid = auth.uid()::text);
  v_is_wh_owner := public.is_warehouse_owner(OLD.warehouse_id);

  -- Farmer cancelling own pending booking
  IF v_is_farmer
    AND OLD.status = 'pending'
    AND NEW.status = 'cancelled'
    AND NEW.room_code IS NOT DISTINCT FROM OLD.room_code
    AND NEW.rejection_reason IS NOT DISTINCT FROM OLD.rejection_reason
    AND NEW.rejection_notes IS NOT DISTINCT FROM OLD.rejection_notes THEN
    RETURN NEW;
  END IF;

  -- Warehouse owner approving or rejecting pending booking
  IF v_is_wh_owner
    AND OLD.status = 'pending'
    AND NEW.status IN ('approved', 'rejected') THEN
    RETURN NEW;
  END IF;

  -- Warehouse owner completing approved booking
  IF v_is_wh_owner
    AND OLD.status = 'approved'
    AND NEW.status = 'completed'
    AND NEW.room_code IS NOT DISTINCT FROM OLD.room_code
    AND NEW.rejection_reason IS NOT DISTINCT FROM OLD.rejection_reason
    AND NEW.rejection_notes IS NOT DISTINCT FROM OLD.rejection_notes THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Permission denied: invalid booking state transition from % to %', OLD.status, NEW.status
    USING ERRCODE = '42501';
END;
$$;

-- Auto-create public.users profile when a new Supabase Auth user registers
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_display_name text;
  v_id_type text;
  v_id_number text;
BEGIN
  v_display_name := left(
    coalesce(
      nullif(NEW.raw_user_meta_data ->> 'full_name', ''),
      nullif(NEW.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''),
      'Petani Brebes'
    ),
    120
  );

  v_id_type := nullif(NEW.raw_user_meta_data ->> 'farmer_id_type', '');
  IF v_id_type NOT IN ('ktp', 'kartu_tani', 'simluhtan') THEN
    v_id_type := NULL;
  END IF;

  v_id_number := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'farmer_id_number', '')), '');
  IF v_id_number IS NOT NULL AND (char_length(v_id_number) < 6 OR char_length(v_id_number) > 64) THEN
    v_id_number := NULL;
  END IF;

  INSERT INTO public.users (
    uid,
    display_name,
    email,
    phone,
    poktan_name,
    kecamatan,
    account_role,
    preferred_view,
    farmer_id_type,
    farmer_id_number,
    farmer_id_doc_url,
    verification_status,
    verified_at
  )
  VALUES (
    NEW.id,
    v_display_name,
    left(coalesce(NEW.email, 'user@lumbungtani.local'), 160),
    left(coalesce(nullif(NEW.raw_user_meta_data ->> 'phone', ''), '0812-3456-7890'), 32),
    left(coalesce(nullif(NEW.raw_user_meta_data ->> 'poktan_name', ''), 'Kelompok Tani Makmur Sari'), 120),
    left(coalesce(nullif(NEW.raw_user_meta_data ->> 'kecamatan', ''), 'Brebes'), 80),
    'member',
    'public',
    v_id_type,
    v_id_number,
    left(nullif(NEW.raw_user_meta_data ->> 'farmer_id_doc_url', ''), 2000),
    'pending',
    NULL
  )
  ON CONFLICT (uid) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Attach triggers idempotently
DROP TRIGGER IF EXISTS trg_users_timestamps ON public.users;
CREATE TRIGGER trg_users_timestamps
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.enforce_timestamps_with_created();

DROP TRIGGER IF EXISTS trg_users_guard ON public.users;
CREATE TRIGGER trg_users_guard
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_update();

DROP TRIGGER IF EXISTS trg_commodities_timestamps ON public.commodities;
CREATE TRIGGER trg_commodities_timestamps
  BEFORE INSERT OR UPDATE ON public.commodities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_updated_at_only();

DROP TRIGGER IF EXISTS trg_warehouses_timestamps ON public.warehouses;
CREATE TRIGGER trg_warehouses_timestamps
  BEFORE INSERT OR UPDATE ON public.warehouses
  FOR EACH ROW EXECUTE FUNCTION public.enforce_timestamps_with_created();

DROP TRIGGER IF EXISTS trg_warehouses_guard ON public.warehouses;
CREATE TRIGGER trg_warehouses_guard
  BEFORE UPDATE ON public.warehouses
  FOR EACH ROW EXECUTE FUNCTION public.guard_warehouse_update();

DROP TRIGGER IF EXISTS trg_planting_plans_timestamps ON public.planting_plans;
CREATE TRIGGER trg_planting_plans_timestamps
  BEFORE INSERT OR UPDATE ON public.planting_plans
  FOR EACH ROW EXECUTE FUNCTION public.enforce_timestamps_with_created();

DROP TRIGGER IF EXISTS trg_planting_plans_guard ON public.planting_plans;
CREATE TRIGGER trg_planting_plans_guard
  BEFORE UPDATE ON public.planting_plans
  FOR EACH ROW EXECUTE FUNCTION public.guard_planting_plan_update();

-- Server-authoritative booking insert integrity (prevents cost forgery & spoofed manager UID)
CREATE OR REPLACE FUNCTION public.enforce_booking_insert_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wh public.warehouses%ROWTYPE;
  v_free double precision;
  v_effective_rate double precision;
BEGIN
  SELECT * INTO v_wh
  FROM public.warehouses
  WHERE id = NEW.warehouse_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Gudang tujuan tidak ditemukan' USING ERRCODE = '23503';
  END IF;

  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') AND NOT public.is_admin() THEN
    IF v_wh.verification_status <> 'verified' THEN
      RAISE EXCEPTION 'Gudang belum terverifikasi Dinas Pertanian' USING ERRCODE = '42501';
    END IF;

    v_free := GREATEST(0, v_wh.total_capacity_tons - v_wh.occupied_tons - v_wh.booked_tons);
    IF NEW.tons > v_free THEN
      RAISE EXCEPTION 'Muatan melebihi sisa kapasitas gudang' USING ERRCODE = '23514';
    END IF;

    NEW.warehouse_manager_uid := v_wh.manager_uid;
    NEW.warehouse_name := v_wh.name;
    NEW.subsidy_applied := (v_wh.subsidy_percent > 0);
    v_effective_rate := CASE
      WHEN v_wh.subsidy_percent > 0
      THEN ROUND(v_wh.tariff_per_ton * (1 - v_wh.subsidy_percent::double precision / 100.0))
      ELSE v_wh.tariff_per_ton
    END;
    NEW.estimated_cost := ROUND(v_effective_rate * NEW.tons * NEW.duration_months)::bigint;
    NEW.sacks := ROUND(NEW.tons * 20)::integer;
    NEW.room_code := NULL;
    NEW.rejection_reason := NULL;
    NEW.rejection_notes := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bookings_timestamps ON public.bookings;
CREATE TRIGGER trg_bookings_timestamps
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_timestamps_with_created();

DROP TRIGGER IF EXISTS trg_bookings_insert_integrity ON public.bookings;
CREATE TRIGGER trg_bookings_insert_integrity
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_insert_integrity();

DROP TRIGGER IF EXISTS trg_bookings_guard ON public.bookings;
CREATE TRIGGER trg_bookings_guard
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking_update();

DROP TRIGGER IF EXISTS trg_interventions_timestamps ON public.interventions;
CREATE TRIGGER trg_interventions_timestamps
  BEFORE INSERT OR UPDATE ON public.interventions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_timestamps_with_created();

DROP TRIGGER IF EXISTS trg_system_config_timestamps ON public.system_config;
CREATE TRIGGER trg_system_config_timestamps
  BEFORE INSERT OR UPDATE ON public.system_config
  FOR EACH ROW EXECUTE FUNCTION public.enforce_updated_at_only();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 4. ATOMIC RPC FUNCTIONS (SECURITY INVOKER — RESPECTS RLS)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.approve_booking_with_quota(
  p_booking_id text,
  p_room_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_wh public.warehouses%ROWTYPE;
BEGIN
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking tidak ditemukan';
  END IF;

  IF v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Hanya booking berstatus pending yang dapat disetujui';
  END IF;

  SELECT * INTO v_wh
  FROM public.warehouses
  WHERE id = v_booking.warehouse_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Gudang tidak ditemukan';
  END IF;

  IF (v_wh.occupied_tons + v_wh.booked_tons + v_booking.tons) > v_wh.total_capacity_tons THEN
    RAISE EXCEPTION 'Kapasitas gudang tidak mencukupi untuk menyetujui booking ini';
  END IF;

  UPDATE public.bookings
  SET status = 'approved',
      room_code = left(p_room_code, 40)
  WHERE id = p_booking_id;

  UPDATE public.warehouses
  SET booked_tons = v_wh.booked_tons + v_booking.tons
  WHERE id = v_wh.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_booking_and_release_quota(
  p_booking_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking tidak ditemukan';
  END IF;

  IF v_booking.status <> 'approved' THEN
    RAISE EXCEPTION 'Hanya booking berstatus approved yang dapat diselesaikan';
  END IF;

  UPDATE public.bookings
  SET status = 'completed'
  WHERE id = p_booking_id;

  UPDATE public.warehouses
  SET booked_tons = GREATEST(0, booked_tons - v_booking.tons)
  WHERE id = v_booking.warehouse_id;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_booking_with_quota(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.complete_booking_and_release_quota(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_booking_with_quota(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_booking_and_release_quota(text) TO authenticated;

-- Admin-only RPC: lists farmer accounts together with real auth.users email verification state
CREATE OR REPLACE FUNCTION public.list_farmer_applicants()
RETURNS TABLE (
  uid uuid,
  display_name text,
  email text,
  phone text,
  poktan_name text,
  kecamatan text,
  account_role text,
  preferred_view text,
  warehouse_id text,
  farmer_id_type text,
  farmer_id_number text,
  farmer_id_doc_url text,
  verification_status text,
  verification_notes text,
  email_verified boolean,
  verified_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Permission denied: admin only' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    u.uid,
    u.display_name,
    u.email,
    u.phone,
    u.poktan_name,
    u.kecamatan,
    u.account_role,
    u.preferred_view,
    u.warehouse_id,
    u.farmer_id_type,
    u.farmer_id_number,
    u.farmer_id_doc_url,
    u.verification_status,
    u.verification_notes,
    (au.email_confirmed_at IS NOT NULL) AS email_verified,
    u.verified_at,
    u.created_at,
    u.updated_at
  FROM public.users u
  LEFT JOIN auth.users au ON au.id = u.uid
  WHERE u.account_role = 'member'
  ORDER BY
    CASE u.verification_status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END,
    u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_farmer_applicants() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_farmer_applicants() TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES — DEFAULT DENY
-- -----------------------------------------------------------------------------

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commodities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planting_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

-- admins (read own or admin; no client writes)
DROP POLICY IF EXISTS "admins_select" ON public.admins;
CREATE POLICY "admins_select" ON public.admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- users (PII isolated to owner or admin)
DROP POLICY IF EXISTS "users_select" ON public.users;
CREATE POLICY "users_select" ON public.users
  FOR SELECT TO authenticated
  USING (uid = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "users_insert" ON public.users;
CREATE POLICY "users_insert" ON public.users
  FOR INSERT TO authenticated
  WITH CHECK (
    (uid = auth.uid() AND account_role = 'member' AND verification_status = 'pending')
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "users_update" ON public.users;
CREATE POLICY "users_update" ON public.users
  FOR UPDATE TO authenticated
  USING (uid = auth.uid() OR public.is_admin())
  WITH CHECK (uid = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "users_delete" ON public.users;
CREATE POLICY "users_delete" ON public.users
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- commodities (public read; admin write)
DROP POLICY IF EXISTS "commodities_select" ON public.commodities;
CREATE POLICY "commodities_select" ON public.commodities
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "commodities_insert" ON public.commodities;
CREATE POLICY "commodities_insert" ON public.commodities
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "commodities_update" ON public.commodities;
CREATE POLICY "commodities_update" ON public.commodities
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "commodities_delete" ON public.commodities;
CREATE POLICY "commodities_delete" ON public.commodities
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- warehouses (public read; admin create/delete; admin or manager update)
DROP POLICY IF EXISTS "warehouses_select" ON public.warehouses;
CREATE POLICY "warehouses_select" ON public.warehouses
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "warehouses_insert" ON public.warehouses;
CREATE POLICY "warehouses_insert" ON public.warehouses
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "warehouses_update" ON public.warehouses;
CREATE POLICY "warehouses_update" ON public.warehouses
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR manager_uid = auth.uid()::text)
  WITH CHECK (public.is_admin() OR manager_uid = auth.uid()::text);

DROP POLICY IF EXISTS "warehouses_delete" ON public.warehouses;
CREATE POLICY "warehouses_delete" ON public.warehouses
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- planting_plans (public aggregate-safe read; farmer owner or admin write)
DROP POLICY IF EXISTS "planting_plans_select" ON public.planting_plans;
CREATE POLICY "planting_plans_select" ON public.planting_plans
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "planting_plans_insert" ON public.planting_plans;
CREATE POLICY "planting_plans_insert" ON public.planting_plans
  FOR INSERT TO authenticated
  WITH CHECK (
    (farmer_uid = auth.uid()::text AND public.is_verified_farmer())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "planting_plans_update" ON public.planting_plans;
CREATE POLICY "planting_plans_update" ON public.planting_plans
  FOR UPDATE TO authenticated
  USING ((farmer_uid = auth.uid()::text AND public.is_verified_farmer()) OR public.is_admin())
  WITH CHECK ((farmer_uid = auth.uid()::text AND public.is_verified_farmer()) OR public.is_admin());

DROP POLICY IF EXISTS "planting_plans_delete" ON public.planting_plans;
CREATE POLICY "planting_plans_delete" ON public.planting_plans
  FOR DELETE TO authenticated
  USING ((farmer_uid = auth.uid()::text AND public.is_verified_farmer()) OR public.is_admin());

-- bookings (PII restricted to booking farmer, warehouse owner/manager, or admin)
DROP POLICY IF EXISTS "bookings_select" ON public.bookings;
CREATE POLICY "bookings_select" ON public.bookings
  FOR SELECT TO authenticated
  USING (
    farmer_uid = auth.uid()::text
    OR warehouse_manager_uid = auth.uid()::text
    OR public.is_warehouse_owner(warehouse_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "bookings_insert" ON public.bookings;
CREATE POLICY "bookings_insert" ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    (farmer_uid = auth.uid()::text AND status = 'pending' AND public.is_verified_farmer())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "bookings_update" ON public.bookings;
CREATE POLICY "bookings_update" ON public.bookings
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (farmer_uid = auth.uid()::text AND status = 'pending')
    OR (public.is_warehouse_owner(warehouse_id) AND status IN ('pending', 'approved'))
  )
  WITH CHECK (
    public.is_admin()
    OR (farmer_uid = auth.uid()::text AND status = 'cancelled')
    OR (public.is_warehouse_owner(warehouse_id) AND status IN ('approved', 'rejected', 'completed'))
  );

DROP POLICY IF EXISTS "bookings_delete" ON public.bookings;
CREATE POLICY "bookings_delete" ON public.bookings
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- interventions (public read; admin write)
DROP POLICY IF EXISTS "interventions_select" ON public.interventions;
CREATE POLICY "interventions_select" ON public.interventions
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "interventions_insert" ON public.interventions;
CREATE POLICY "interventions_insert" ON public.interventions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "interventions_update" ON public.interventions;
CREATE POLICY "interventions_update" ON public.interventions
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "interventions_delete" ON public.interventions;
CREATE POLICY "interventions_delete" ON public.interventions
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- system_config (public read; admin insert/update; no delete)
DROP POLICY IF EXISTS "system_config_select" ON public.system_config;
CREATE POLICY "system_config_select" ON public.system_config
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "system_config_insert" ON public.system_config;
CREATE POLICY "system_config_insert" ON public.system_config
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "system_config_update" ON public.system_config;
CREATE POLICY "system_config_update" ON public.system_config
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 6. SUPABASE REALTIME PUBLICATION
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'users',
    'commodities',
    'warehouses',
    'planting_plans',
    'bookings',
    'interventions',
    'system_config'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6B. PRIVATE STORAGE BUCKET FOR FARMER ID DOCUMENTS (KTP / KARTU TANI)
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'farmer-ids',
  'farmer-ids',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "farmer_ids_upload_own" ON storage.objects;
CREATE POLICY "farmer_ids_upload_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'farmer-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "farmer_ids_read_own_or_admin" ON storage.objects;
CREATE POLICY "farmer_ids_read_own_or_admin" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'farmer-ids'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "farmer_ids_update_own" ON storage.objects;
CREATE POLICY "farmer_ids_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'farmer-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'farmer-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "farmer_ids_delete_own_or_admin" ON storage.objects;
CREATE POLICY "farmer_ids_delete_own_or_admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'farmer-ids'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- -----------------------------------------------------------------------------
-- 7. OPTIONAL: GRANT ADMIN OR WAREHOUSE MANAGER ROLE BY EMAIL
-- -----------------------------------------------------------------------------
-- After signing up with your own email, run in Supabase SQL Editor:
--
-- [Admin Dinas Pertanian]
-- INSERT INTO public.admins (user_id, email)
-- SELECT id, email FROM auth.users WHERE lower(email) = 'admin@brebes.go.id'
-- ON CONFLICT (user_id) DO NOTHING;
--
-- UPDATE public.users
-- SET account_role = 'admin', verification_status = 'verified', verified_at = now()
-- WHERE lower(email) = 'admin@brebes.go.id';
--
-- [Pengelola Gudang (Warehouse Manager)]
-- UPDATE public.users
-- SET account_role = 'warehouse_manager',
--     verification_status = 'verified',
--     verified_at = now(),
--     warehouse_id = 'wh-berkah-tani'
-- WHERE lower(email) = 'gudang@bumdes.id';
--
-- UPDATE public.warehouses
-- SET manager_uid = (SELECT id::text FROM auth.users WHERE lower(email) = 'gudang@bumdes.id')
-- WHERE id = 'wh-berkah-tani';
