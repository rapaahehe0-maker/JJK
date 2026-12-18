# Web-rumahrapaa

Portofolio personal statis dengan ruang arsip privat untuk cerita dan foto. Arsip menggunakan Supabase Edge Function dan bucket privat; PIN dan service-role key tidak dimasukkan ke kode frontend.

## Menyiapkan arsip privat

1. Project Supabase sudah diarahkan dari frontend melalui `supabase-config.js`.
2. Di Supabase Dashboard > **SQL Editor**, jalankan isi `supabase/schema.sql` sekali.
3. Di **Edge Functions > Secrets**, isi `ARCHIVE_PIN` dengan PIN baru yang tidak pernah dipublikasikan, `ARCHIVE_SESSION_SECRET` dengan string acak rahasia minimal 32 karakter, serta pastikan `SUPABASE_SERVICE_ROLE_KEY` tersedia sebagai secret. Jangan commit atau bagikan secrets ini.
4. Deploy Edge Function `archive` dari root repo. Dengan Supabase CLI: login, lalu jalankan `supabase functions deploy archive --no-verify-jwt` (project ref sudah di `supabase/config.toml`).
5. Setelah fungsi aktif, buka situs dan gunakan PIN baru. Unggah foto JPEG lewat form arsip; file akan disimpan di bucket `kenangan` yang privat, bukan di repo.

**Penting:** PIN enam digit mudah ditebak. Ada pembatasan 5 kegagalan per IP setiap 15 menit; untuk privasi lebih kuat gunakan PIN/frasa panjang. Siapa pun yang mengetahui PIN dapat melihat foto, membaca, menambah, dan menghapus cerita, serta mengganti foto. Jangan simpan informasi yang sangat sensitif.

Foto yang sebelumnya pernah masuk ke repo publik masih dapat tersimpan di riwayat commit lama. Menghapusnya sepenuhnya memerlukan penulisan ulang riwayat Git.

## Menjalankan

Buka `index.html` atau gunakan server lokal. Arsip baru aktif setelah SQL dijalankan, Edge Function secrets diatur, dan fungsi dideploy.
