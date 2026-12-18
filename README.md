# Web-rumahrapaa

Portofolio personal bergaya teknologi modern, dibuat dengan HTML, CSS, dan JavaScript vanilla. Autentikasi dan penyimpanan foto kenangan menggunakan Supabase.

## Menjalankan

Buka `index.html` langsung di browser, atau gunakan ekstensi server lokal editor Anda.

## Menyiapkan login dan foto privat

1. Buat project di [Supabase](https://supabase.com/dashboard) dan salin Project URL serta anon/publishable key dari **Project Settings → API**.
2. Isi `url` dan `anonKey` di `supabase-config.js`. Kunci `service_role` tidak boleh dimasukkan ke situs.
3. Buka **SQL Editor** di Supabase, lalu jalankan `supabase/setup.sql`.
4. Di **Authentication → URL Configuration**, tambahkan `https://raparaja43-star.github.io/Web-rumahrapaa/` ke daftar Redirect URLs.
5. Di **Storage**, pastikan bucket `kenangan` berstatus private, lalu unggah foto dengan path persis `kelulusan-smp.jpg`.
6. Pastikan konfirmasi email aktif untuk pendaftaran. Semua akun yang berhasil login dapat melihat foto.

Foto tidak lagi berada di root repo pada branch terbaru setelah dipindahkan ke bucket privat. Ingat, siapa pun boleh mendaftar sesuai pengaturan sekarang; gunakan daftar undangan jika foto hanya boleh dilihat orang tertentu.

## Personalisasi

- Ganti deskripsi diri dan konten proyek di `index.html`.
- Perbarui alamat email `halo@contoh.com` pada tautan kontak.
- Sesuaikan warna, tipografi, tata letak, dan breakpoint di `style.css`.
- Interaksi menu, animasi reveal, login, dan galeri foto ada di `script.js` dan `memory-auth.css`.
