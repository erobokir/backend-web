# Inventaris Sekretariat KIR EROBO — Backend API

Backend REST API (Express.js) dengan database Supabase (PostgreSQL) untuk sistem
monitoring & pendataan barang sekretariat ekskul, mirip alur POS: scan QR untuk
tambah/cari barang, barang masuk, barang keluar, dan alur peminjaman + persetujuan.

## 1. Setup Supabase

1. Buat project baru di https://supabase.com
2. Buka **SQL Editor** → New query → tempel isi file `supabase/schema.sql` → **Run**.
   Ini akan membuat semua tabel + 1 akun superadmin default:
   - Email: `admin@kirerobo.local`
   - Password: `admin123` (⚠️ segera ganti setelah login pertama)
3. Buka **Project Settings → API**, salin `Project URL` dan `service_role` key.

## 2. Setup Backend

```bash
cd backend
cp .env.example .env
# isi SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET di .env
npm install
npm run dev     # atau: npm start
```

Server berjalan di `http://localhost:4000`.

## 3. Struktur Role & Wewenang

| Role       | Wewenang |
|------------|----------|
| `superadmin` | Wewenang penuh: kelola akun, kelola katalog barang (CRUD + terbitkan QR), barang masuk/keluar langsung, approve/reject/handover/return |
| `ketua`      | ACC / tolak pengajuan peminjaman (barang keluar) |
| `divisi`     | Buat pengajuan peminjaman barang, pendataan barang masuk, serah terima barang keluar (setelah di-ACC), lapor barang kembali |
| `guest`      | Default (tanpa login): hanya monitoring ketersediaan barang & pencarian |

## 4. Alur Barang Keluar (Peminjaman)

```
divisi ajukan (pending)
   -> ketua ACC (approved) / tolak (rejected)
   -> divisi catat serah terima (handed_out)  -- stok berkurang di sini
   -> divisi lapor barang kembali (returned / partial_returned) -- stok bertambah lagi
```

Barang keluar **langsung** (di luar peminjaman, mis. rusak/hilang/dipakai habis)
hanya bisa dilakukan oleh `superadmin` lewat `POST /api/stock/keluar`.

## 5. Endpoint Utama

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/api/auth/login` | Login, mengembalikan JWT |
| POST | `/api/auth/register` | Buat akun baru (superadmin) |
| GET  | `/api/items` | List/cari barang (publik) |
| GET  | `/api/items/code/:code` | Lookup barang dari hasil scan QR |
| GET  | `/api/items/:id/qrcode` | Ambil gambar QR barang (superadmin) |
| POST | `/api/items` | Tambah barang baru (superadmin) |
| POST | `/api/stock/masuk` | Catat barang masuk (superadmin, divisi) |
| POST | `/api/stock/keluar` | Catat barang keluar langsung (superadmin) |
| POST | `/api/borrow` | Ajukan peminjaman barang (divisi) |
| PATCH| `/api/borrow/:id/approve` | ACC pengajuan (ketua) |
| PATCH| `/api/borrow/:id/reject` | Tolak pengajuan (ketua) |
| PATCH| `/api/borrow/:id/handover` | Serah terima barang keluar (divisi) |
| POST | `/api/borrow/:id/return` | Lapor barang kembali (divisi) |
| GET  | `/api/dashboard/summary` | Ringkasan monitoring (publik) |

## 6. Deploy

Backend ini bisa di-deploy terpisah dari frontend Next.js, misalnya ke Railway,
Render, atau Fly.io. Set environment variable yang sama seperti `.env`, lalu
arahkan `NEXT_PUBLIC_INVENTORY_API_URL` di frontend ke URL backend tersebut.
