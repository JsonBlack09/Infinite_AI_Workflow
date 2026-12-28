# Penyelesaian Masalah

Buka bagian saat ini dari obrolan. Periksa statusnya, akun dan aksi terakhir yang selesai. Di VS Code buka **Tampilan → Keluaran → Infinite AI Workflow**. Sebelum mencoba perintah lagi, periksa efeknya di berkas atau log.

## Masalah sambungan dan jawaban

| Gejala | Periksa dan langkah berikutnya |
| --- | --- |
| Tidak ada **Grup** bagian | Periksa versi Anda dan [update the extension](start.md) |
| Perintah hilang atau layanan gagal dimulai | Periksa profil aktif, folder dipercaya, platform VSIX dan log peluncuran. Simpan pekerjaan sebelum memulai kembali semua jendela |
| Model hilang | Periksa status sambungan, login dan akses model pada profil ini. Untuk server lokal periksa [port dan penemuan](connections.md) |
| Login memerlukan jendela lokal | Dengan SSH, WSL atau kontener, gunakan jendela lokal VS Code untuk login peramban |
| Agent executable hilang | Verifikasi [program name](reference.md) dan PATH host ekstensi. Mulai ulang penyunting setelah pemasangan |
| Model menjawab tanpa melihat proyek | Periksa folder, mode chatting, [hakfile](api.md) dan dukungan alat model |
| HTTP 401 atau 403 | Periksa login, kunci dan akses ke model spesifik itu |
| HTTP 404 | Periksa basis URL, prefiks versi dan protokol. Hindari menambahkan jalur operasi dua kali. Enter ID model manual jika penemuan gagal |
| HTTP 429 | Periksa waktu reset, akun yang layak dan batas aksi. Percakapan teks biasa saja tidak memungkinkan rotasi |

## Tidak ada pengganti akun

1. Periksa apakah strategi telah diaktifkan dan tidak ada persentase anggaran yang aktif. Untuk akun API periksa rotasi dan akses ke alat yang sebelumnya digunakan.
2. Verifikasi semua anggota kelompok yang layak berada pada batas. Akun sibuk dan masalah login memiliki solusi yang berbeda.
3. Periksa [sharing directions](sharing.md). Tinjau tindakan kelompok yang meminta, lalu strategi kelompok pemilik dan pengaturan berbagi. Memilih satu sumber tertentu menjaga batas itu.
4. Jika kuota kembali saat akun lain bekerja, biarkan tugas saat ini selesai. Periksa akun mana yang menerima permintaan berikutnya.

## Sebuah obrolan terhenti atau menghilang

Periksa [Antrean](queue.md), edit terbuka, [pertanyaan](questions.md), izin, anggaran dan [kondisi berhenti](autopilot.md). Untuk **Pengiriman tidak dikonfirmasi** baca sejarah pertama. Untuk obrolan yang hilang periksa profil, ruang kerja, filter, daftar **Lokal** atau **Cloud** dan bagian yang terkunci. Biarkan database tidak terpengaruh.

## Laporkan masalah

Dalam [Laporan Bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), masukkan OS dan arsitektur, IDE dan versi ekstensi, metode instalasi, jenis koneksi, langkah, hasil yang diharapkan dan sebenarnya. Lampirkan catatan log yang telah dicuci tanpa rincian akun, kode, URL masuk atau kunci.

[Laporkan kelemahan secara pribadi](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Diskusi](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Dukungan penulis melalui Tribute](https://web.tribute.tg/d/Xmp). Donasi adalah pilihan dan tidak memberikan lisensi organisasi.
