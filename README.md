# Web-rumahrapaa

Portofolio personal statis dengan ruang arsip privat untuk cerita dan foto. Arsip menggunakan Supabase Edge Function dan bucket privat; PIN dan service-role key tidak dimasukkan ke kode frontend.

## Menyiapkan arsip privat

1. Buat project di [Supabase](https://supabase.com/dashboard).
2. Salin Project URL dan anon/publishable key dari **Project Settings → API** ke `supabase-config.js`. Anon key memang publik; jangan masukkan `service_role` key.
3. Jalankan `supabase/schema.sql` sekali lewat **SQL Editor**.
4. Di pengaturan **Edge Function secrets**, atur `ARCHIVE_PIN` menjadi `191529` dan `ARCHIVE_SESSION_SECRET` menjadi string acak rahasia minimal 32 karakter. Jangan masukkan secret ini ke repo atau bagikan di chat.
5. Deploy fungsi `archive` dari `supabase/functions/archive/index.ts` dengan opsi verifikasi JWT dimatikan (fungsi memiliki sesi HMAC singkat sendiri). Dari Supabase CLI: `supabase functions deploy archive --no-verify-jwt` setelah project di-link.
6. Setelah fungsi siap, buka situs, masukkan PIN, lalu unggah foto JPEG dari perangkat. Foto akan disimpan di bucket `kenangan` yang privat; unggahan dari form arsip tidak masuk ke repo publik.

**Perhatian:** PIN enam digit relatif mudah ditebak. Fungsi membatasi 5 kegagalan per alamat IP tiap 15 menit, tetapi untuk privasi yang lebih kuat gunakan PIN/frasa panjang yang hanya diketahui orang tepercaya. Siapa pun yang memegang PIN dapat membaca, menambah, dan menghapus cerita serta mengganti foto. Jangan simpan informasi yang sangat sensitif.

## Menjalankan

Buka `index.html` atau gunakan server lokal. Login dan arsip baru aktif setelah Supabase dikonfigurasi dan Edge Function dideploy.
