# Web-rumahrapaa

Portofolio personal statis dengan ruang arsip privat untuk cerita dan foto. Arsip menggunakan Supabase Edge Function dan bucket privat; PIN dan service-role key tidak dimasukkan ke kode frontend.

## Menyiapkan arsip privat

1. Buat project di [Supabase](https://supabase.com/dashboard).
2. Salin Project URL dan anon/publishable key dari **Project Settings → API** ke `supabase-config.js`. Anon key memang publik; jangan masukkan service-role key.
3. Jalankan `supabase/schema.sql` sekali lewat **SQL Editor**.
4. Di pengaturan **Edge Function secrets**, atur `ARCHIVE_PIN` ke PIN pilihan Anda dan `ARCHIVE_SESSION_SECRET` ke string acak rahasia minimal 32 karakter. Simpan secrets hanya di Supabase, jangan di repo atau chat.
5. Deploy `supabase/functions/archive/index.ts` dengan verifikasi JWT dimatikan (fungsi memiliki sesi HMAC singkat sendiri). Dari Supabase CLI: `supabase functions deploy archive --no-verify-jwt` setelah project di-link.
6. Setelah fungsi siap, buka situs dan unggah foto JPEG lewat arsip. Foto masuk ke bucket `kenangan` yang privat, tidak ke repo publik.

**Perhatian:** PIN enam digit mudah ditebak. Fungsi membatasi 5 kegagalan per alamat IP tiap 15 menit; untuk privasi yang lebih kuat gunakan PIN/frasa panjang. Siapa pun yang mengetahui PIN dapat membaca, menambah, dan menghapus cerita serta mengganti foto. Jangan simpan informasi yang sangat sensitif.

Foto yang sebelumnya pernah masuk ke repo publik masih dapat tersimpan di riwayat commit lama. Menghapusnya sepenuhnya memerlukan penulisan ulang riwayat Git.

## Menjalankan

Buka `index.html` atau gunakan server lokal. Arsip baru aktif setelah Supabase dikonfigurasi dan Edge Function dideploy.
