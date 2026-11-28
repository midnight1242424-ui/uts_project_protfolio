PORTFOLIO YEDIJA ANINDYA KEVIN - SUPABASE EDITION
=================================================

ISI FOLDER
- index.html            Halaman portfolio berdasarkan HTML awal.
- style.css             Desain cosmic dan tema Crimson/Sakura.
- script.js             Efek bintang/meteor dan highlight fokus karier dari file awal.
- app.js                Galeri, login admin, upload, like, reaksi, rating, musik, tutorial.
- supabase-config.js    Tempat Project URL dan anon/public key Supabase.
- supabase_setup.sql    Tabel, RLS, bucket, dan kebijakan Storage.

LANGKAH 1 - BUKA PROJECT SUPABASE
1. Buka https://supabase.com/dashboard
2. Pilih project Yedija_kevin_supabesh yang terlihat pada screenshot.
3. Jangan tekan Reset project, Delete project, atau ubah database yang sudah ada.
4. Pastikan status project Healthy.

LANGKAH 2 - AMBIL PROJECT URL DAN ANON KEY
1. Di Supabase Dashboard, buka Project Settings (ikon roda gigi) > API.
   Pada dashboard versi baru, cari Project URL dan bagian API Keys / Publishable key.
2. Salin Project URL, bentuknya https://xxxxx.supabase.co.
3. Salin anon/public atau publishable key. JANGAN salin service_role / secret key.
4. Buka supabase-config.js dan ganti dua nilai contoh dengan nilai project milikmu.
   URL dan anon/publishable key memang digunakan di frontend; akses database tetap dilindungi RLS.

LANGKAH 3 - BUAT AKUN ADMIN
1. Dashboard > Authentication > Users.
2. Klik Add user / Create new user.
3. Masukkan email dan password yang hanya kamu gunakan sebagai pemilik.
4. Buat user, lalu salin User UID (UUID) dari baris akun tersebut.
5. Jangan pernah memasukkan password atau service_role key ke file website.

LANGKAH 4 - SIAPKAN DATABASE DAN KEAMANAN
1. Buka SQL Editor > New query.
2. Buka file supabase_setup.sql dari folder ini.
3. Ganti SEMUA teks UUID_ADMIN_DI_SINI dengan User UID dari langkah 3.
   Contoh bentuk UUID: 123e4567-e89b-12d3-a456-426614174000 (gunakan UID asli, bukan contoh).
4. Salin seluruh isi SQL ke SQL Editor dan klik Run.
5. Pastikan query selesai tanpa error. SQL membuat tabel portfolio_items, item_engagement,
   site_settings, bucket Storage portfolio-media, dan kebijakan Row Level Security.
6. Jangan mematikan RLS. Jangan pernah menaruh service_role key pada website.

LANGKAH 5 - JALANKAN WEBSITE DI KOMPUTER
1. Buka folder ini di VS Code.
2. Pasang extension Live Server.
3. Klik kanan index.html > Open with Live Server.
4. Website harus dibuka melalui localhost, bukan file://.
5. Jika galeri belum terhubung, cek supabase-config.js dan Console browser (F12).

LANGKAH 6 - LOGIN DAN UPLOAD KONTEN
1. Klik Admin di kiri bawah.
2. Login menggunakan email/password user Supabase yang dibuat pada langkah 3.
3. Klik Kelola Website.
4. Di tab Konten & Galeri, klik Buat 3 contoh proyek awal jika ingin menambahkan contoh.
5. Isi judul, kategori, tanggal, lokasi, rincian, foto utama, dan file tambahan.
6. Klik Simpan / Update. Foto dan file disimpan ke Storage bucket portfolio-media.
7. Untuk mengubah, klik Edit. Untuk menghapus, klik Hapus.
8. Di tab Musik, unggah audio milik sendiri atau yang memiliki izin penggunaan.
9. Pengunjung perlu menekan tombol Musik untuk memulai audio karena browser membatasi autoplay bersuara.

LANGKAH 7 - DEPLOY
Folder ini belum dipasang ke hosting. Setelah website berjalan di localhost, kita bisa lanjut memilih
Supabase + Netlify, Vercel, atau hosting lain. Supabase sendiri menyediakan database, autentikasi,
dan penyimpanan file; hosting halaman statis bisa dipisahkan.

FITUR
- Tema Purple Cosmic, Crimson Galaxy, Sakura Night; pilihan tema tersimpan per browser.
- Efek bintang/meteor dari script awal dan kelopak sakura pada tema Sakura.
- Tutorial 4 langkah, dapat dilewati atau dilanjutkan.
- Login email/password admin Supabase.
- Admin dapat menambah, mengedit, dan menghapus entri galeri, foto, lampiran, serta musik.
- Pengunjung dapat memberi like, reaction emoji, dan rating 1-5.
- Foto/file/audio disimpan pada Supabase Storage bucket portfolio-media.

CATATAN KEAMANAN DAN BATASAN
- SQL mengunci perubahan konten, pengaturan musik, dan Storage pada UID admin yang kamu masukkan.
- Engagement pengunjung memakai visitor ID di browser agar tidak wajib login. Karena ID browser dapat
  dihapus atau dipalsukan, fitur like/rating ini bukan sistem voting anti-kecurangan. Untuk situs besar,
  tambahkan CAPTCHA, Supabase Edge Function/rate limiting, dan moderasi.
- Bucket portfolio-media bersifat public agar foto dan musik dapat dilihat pengunjung. Hanya UID admin
  yang boleh upload, update, atau delete melalui kebijakan Storage.
- Maksimum file 15 MB per file pada aturan bucket awal.
- Salin file banner "Yedija Kevin_ Neon Mountain Portfolio.png" ke folder website bila ingin banner
  yang sama tampil; file gambar tersebut tidak disertakan pada paket ini.
- Backup database dan file sebelum perubahan besar.
