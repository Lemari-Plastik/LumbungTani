-- =============================================================================
-- LumbungTani Kabupaten Brebes — Optional Pilot Seed Data
-- =============================================================================
-- Run AFTER supabase/schema.sql if you want to pre-populate Brebes pilot data
-- immediately from the SQL Editor (otherwise, signing in as an Admin in the app
-- automatically seeds this data on first login).
-- =============================================================================

INSERT INTO public.commodities (
  id, name, latin_name, icon_key, cycle_days_min, cycle_days_max,
  yield_per_ha_min, yield_per_ha_max, yield_default, shelf_life_normal,
  shelf_life_cold, status, summary, price_normal_range, price_risk_range,
  sentra_label, image_key, weekly_base_tons, weekly_capacity_tons
) VALUES
  (
    'bawang-merah', 'Bawang Merah', 'Allium cepa var. ascalonicum', 'sprout', 55, 65,
    10, 12, 12.4, '3–4 Minggu', '3–6 Bulan', 'surplus',
    'Pasokan panen raya Brebes melonjak di minggu ke-5 dan ke-6. Segera alokasikan sebagian hasil panen ke gudang pendingin CAS atau serapan industri olahan.',
    'Rp26.000–Rp32.000/kg', 'Rp14.000–Rp18.000/kg', 'Wanasari, Larangan & Brebes', 'shallot',
    ARRAY[480, 560, 720, 830, 1450, 1280, 890, 710, 620, 540, 490, 450]::double precision[], 850
  ),
  (
    'cabai-rawit', 'Cabai Rawit', 'Capsicum frutescens', 'flame', 75, 90,
    7, 9, 8.0, '4–6 Hari', '3–5 Minggu', 'waspada',
    'Panen bertahap mulai meningkat menjelang akhir bulan. Disarankan pengeringan parsial atau chiller 8°C untuk menjaga kesegaran kirim antar kota.',
    'Rp34.000–Rp46.000/kg', 'Rp22.000–Rp28.000/kg', 'Bulakamba & Kersana', 'chili_potato',
    ARRAY[220, 250, 310, 420, 460, 430, 360, 290, 260, 240, 210, 200]::double precision[], 480
  ),
  (
    'kentang-granola', 'Kentang Granola', 'Solanum tuberosum', 'leaf', 90, 105,
    14, 18, 16.0, '4–6 Minggu', '4–6 Bulan', 'aman',
    'Pasokan dan daya tampung gudang berada pada posisi seimbang. Harga tingkat petani stabil dan aman untuk pengiriman pasar regional.',
    'Rp14.000–Rp17.500/kg', 'Rp11.500–Rp13.000/kg', 'Brebes Selatan & Paguyangan', 'chili_potato',
    ARRAY[180, 195, 210, 230, 260, 250, 220, 210, 195, 185, 175, 170]::double precision[], 420
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.warehouses (
  id, facility_code, name, operator_type, manager_uid, kecamatan, address, distance_km,
  facility_type, facility_type_label, total_capacity_tons, occupied_tons, booked_tons,
  tariff_per_ton, subsidy_percent, verification_status, badge_label, permit_number,
  supported_commodities, telemetry_temp_c, telemetry_rh_percent, telemetry_o2_percent,
  has_iot, doc_nib_valid, doc_calibration_valid, doc_genset_valid, doc_env_valid,
  pic_name, pic_phone, submitted_ago_label
) VALUES
  (
    'wh-berkah-tani', 'CS-BBS-029', 'Cold Storage BUMDes Berkah Tani', 'BUMDes', 'demo-warehouse-manager',
    'Larangan', 'Jl. Raya Larangan No. 42, Kec. Larangan, Kab. Brebes', 1.2,
    'CAS', 'CAS / Chiller', 100, 35, 20, 250000, 20, 'verified', 'SNI 3154:2013',
    '521.1/DISPER-BBS/2024', ARRAY['Bawang Merah', 'Bawang Putih', 'Cabai Rawit', 'Kentang Granola'],
    2.4, 68, 3.1, true, true, true, true, true, 'Ibu Sri Handayani', '0812-2600-1122', NULL
  ),
  (
    'wh-makmur-bersama', 'CAS-WNS-014', 'Gudang CAS Koperasi Makmur Bersama', 'Koperasi', 'demo-warehouse-manager',
    'Wanasari', 'Jl. Raya Klampok KM 3, Kec. Wanasari, Kab. Brebes', 4.0,
    'CAS', 'Controlled Atmosphere (CAS)', 150, 50, 20, 275000, 0, 'verified', 'Verifikasi Dinas',
    '521.1/DISPER-BBS/2025-08', ARRAY['Bawang Merah', 'Kentang Granola'],
    1.8, 66, 3.0, true, true, true, true, true, 'Pak Harsono', '0813-2700-4455', NULL
  ),
  (
    'wh-krasak-mandiri', 'CS-BBS-031', 'Sentra Pendingin BUMDes Krasak Mandiri', 'BUMDes', 'demo-warehouse-manager',
    'Brebes', 'Desa Krasak RT 04/01, Kec. Brebes, Kab. Brebes', 2.1,
    'Chiller', 'Cold Storage Chiller', 120, 75, 20, 240000, 20, 'verified', 'Verifikasi Dinas',
    '521.1/DISPER-BBS/2024-19', ARRAY['Bawang Merah', 'Cabai Rawit'],
    2.2, 70, 20.9, true, true, true, true, true, 'Pak Tarwono', '0856-4120-8899', NULL
  ),
  (
    'wh-sari-mulyo', 'DRY-BBS-007', 'Gudang Pengering Poktan Sari Mulyo', 'Poktan', 'demo-warehouse-manager',
    'Brebes', 'Kel. Gandasuli, Kec. Brebes, Kab. Brebes', 2.8,
    'Blower', 'Instore Drying & Blower', 50, 10, 0, 150000, 0, 'verified', 'Verifikasi Lokal',
    '521.2/PPL-BBS/2024', ARRAY['Bawang Merah'],
    28.5, 58, 20.9, false, true, false, true, true, 'Pak Rasidi', '0815-6700-3321', NULL
  ),
  (
    'wh-makmur-sejahtera', 'REQ-KRS-001', 'Cold Storage BUMDes Makmur Sejahtera', 'BUMDes', 'demo-warehouse-manager',
    'Kersana', 'Jl. Raya Kersana No. 42, Kec. Kersana, Kab. Brebes', 6.4,
    'CAS', 'CAS Cold Storage', 80, 0, 0, 250000, 20, 'pending', 'Validasi Teknis',
    'NIB: 9120302194', ARRAY['Bawang Merah', 'Cabai Rawit'],
    2.1, 67, 3.2, true, true, true, true, true, 'Pak Supriyanto', '0812-8890-1144', 'Diajukan 2 hari lalu'
  ),
  (
    'wh-tani-jaya', 'REQ-BLK-002', 'Gudang Pengering Ventilasi Poktan Tani Jaya', 'Poktan', 'demo-warehouse-manager',
    'Bulakamba', 'Desa Grinting RT 03/02, Kec. Bulakamba, Kab. Brebes', 5.3,
    'Blower', 'Instore Drying & Blower', 40, 0, 0, 165000, 0, 'pending', 'Uji Genset Pending',
    'BA-PPL-BLK/2026', ARRAY['Bawang Merah'],
    27.8, 60, 20.9, false, true, true, false, true, 'Pak Daryono', '0813-4422-7788', 'Diajukan 4 hari lalu'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.planting_plans (
  id, farmer_uid, plot_label, poktan_name, kecamatan, commodity_id, commodity_name,
  variety, area_ha, planting_date, harvest_date, harvest_week_index, estimated_tons, status
) VALUES
  (
    'plan-slamet-1', 'demo-farmer-slamet', 'Lahan Blok A (Timur Irigasi)', 'Poktan Makmur Sari',
    'Brebes', 'bawang-merah', 'Bawang Merah', 'Bauji Brebes', 0.8, '2026-10-15', '2026-12-14', 4, 10.0, 'aktif'
  ),
  (
    'plan-slamet-2', 'demo-farmer-slamet', 'Lahan Blok B (Dekat Jalan Desa)', 'Poktan Makmur Sari',
    'Larangan', 'bawang-merah', 'Bawang Merah', 'Tajuk Brebes', 0.7, '2026-10-18', '2026-12-18', 4, 8.5, 'aktif'
  ),
  (
    'plan-mahmudin-1', 'demo-farmer-mahmudin', 'Sawah Wanasari Utara', 'Gapoktan Barokah Tani',
    'Wanasari', 'bawang-merah', 'Bawang Merah', 'Bima Brebes', 2.0, '2026-10-20', '2026-12-22', 5, 25.0, 'aktif'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.bookings (
  id, booking_code, farmer_uid, farmer_name, poktan_name, kecamatan, farmer_phone,
  warehouse_id, warehouse_manager_uid, warehouse_name, commodity_id, commodity_name,
  variety, tons, sacks, start_date, end_date, duration_months, estimated_cost,
  subsidy_applied, status, room_code
) VALUES
  (
    'bkg-2611-042', '#BKG-2611-042', 'demo-farmer-slamet', 'Pak Slamet Riyadi', 'Poktan Makmur Sari',
    'Brebes', '0812-3456-7890', 'wh-berkah-tani', 'demo-warehouse-manager',
    'Cold Storage BUMDes Berkah Tani', 'bawang-merah', 'Bawang Merah', 'Tajuk Brebes',
    10, 200, '2026-12-14', '2027-01-14', 1, 2000000, true, 'pending', NULL
  ),
  (
    'bkg-1810-019', '#BKG-1810-019', 'demo-farmer-slamet', 'Pak Slamet Riyadi', 'Poktan Makmur Sari',
    'Brebes', '0812-3456-7890', 'wh-berkah-tani', 'demo-warehouse-manager',
    'Cold Storage BUMDes Berkah Tani', 'bawang-merah', 'Bawang Merah', 'Bauji Brebes',
    5, 100, '2026-12-01', '2027-01-01', 1, 1000000, true, 'approved', 'A-04'
  ),
  (
    'bkg-2611-043', '#BKG-2611-043', 'demo-farmer-mahmudin', 'H. Mahmudin', 'Gapoktan Barokah Tani',
    'Wanasari', '0813-9876-5432', 'wh-berkah-tani', 'demo-warehouse-manager',
    'Cold Storage BUMDes Berkah Tani', 'bawang-merah', 'Bawang Merah', 'Bima Brebes',
    25, 500, '2026-12-18', '2027-02-18', 2, 12500000, false, 'pending', NULL
  ),
  (
    'bkg-2611-045', '#BKG-2611-045', 'demo-farmer-agro', 'CV Agro Tani Sejahtera', 'Agregator Pedagang Brebes',
    'Brebes', '0811-2233-4455', 'wh-berkah-tani', 'demo-warehouse-manager',
    'Cold Storage BUMDes Berkah Tani', 'cabai-rawit', 'Cabai Rawit', 'Rawit Merah',
    50, 1000, '2026-12-15', '2027-01-15', 1, 12500000, false, 'pending', NULL
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.interventions (
  id, title, category, status, description, target_tons, realized_tons, kecamatan_scope
) VALUES
  (
    'int-subsidi-cas', 'Diskon Sewa CAS BUMDes 20%', 'subsidi', 'berjalan',
    'Subsidi APBD Brebes 20% terealisasi Rp480 Juta untuk menekan tarif sewa petani anggota poktan Simluhtan.',
    2000, 1440, 'Larangan, Brebes, Wanasari'
  ),
  (
    'int-pasar-induk', 'Penyerapan Pasar Induk Kramat Jati', 'distribusi', 'negosiasi',
    'Fasilitasi armada logistik BAPANAS siap menyerap 1.200 Ton bawang merah grade B dan C pada puncak panen.',
    1200, 450, 'Kabupaten Brebes'
  ),
  (
    'int-mobile-dryer', 'Siaga 4 Unit Mobile Instore Dryer', 'pengering', 'siap',
    'Unit pengering bergerak ditempatkan di Gapoktan Larangan dan Wanasari untuk mencegah susut bobot saat musim hujan.',
    600, 600, 'Larangan & Wanasari'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.system_config (
  id, seeded, warning_threshold_pct, surplus_threshold_pct, active_season
) VALUES
  (
    'pilot_brebes_v1', true, 80, 100, 'Musim Hujan MT-1 2026/2027'
  )
ON CONFLICT (id) DO NOTHING;
