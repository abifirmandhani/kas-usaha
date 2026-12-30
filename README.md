# Kas usaha

Halaman statis (`public/`) + dua fungsi serverless (`api/`) + Postgres (Neon).

## Deploy ke Vercel

1. Di folder ini jalankan `npx vercel`, lalu ikuti pertanyaannya sampai proyek terbentuk.
2. Di dashboard Vercel, buka proyeknya, tab **Storage**, buat database **Neon** (Postgres), lalu hubungkan ke proyek. `DATABASE_URL` terisi otomatis.
3. **Settings > Environment Variables**: tambah `APP_PASSWORD`, minimal 8 karakter. Pakai kata sandi yang panjang dan tidak dipakai di tempat lain.
4. Jalankan `npx vercel --prod`.

Tabel dibuat sendiri saat pertama kali dipakai.

## Catatan

- Satu kata sandi untuk semua orang yang mencatat. Mengganti `APP_PASSWORD` (lalu deploy ulang) mengeluarkan semua sesi.
- 10 kali salah kata sandi dalam 15 menit mengunci login sementara.
- Backup: unduh CSV dari halaman Laporan, atau `pg_dump` dari Neon.
