# Autopilot

Autopilot mengirimkan instruksi ke model yang dipilih Anda sesuai dengan aturan Anda. Ini tidak menggunakan model tambahan. Pelaksanaan otomatis menghabiskan kuota provider.

## Coba jalankan dengan pengawasan

1. Buka gear di sebelah **Autopilot** di obrolan lokal baru. Ini dimulai. Gunakan **?** untuk contoh.
2. Pilih profil sebelum menyunting prompt. **Hanya pertanyaan** menjawab formulir. **Otonom** juga melanjutkan tugas. **Malam** menghentikan jalankan baru pada 08:00 waktu lokal berikutnya.
3. Jaga permintaan izin diatur untuk bertanya pada Anda. Untuk tes pertama, izinkan dua jalan otomatis dan pilih untuk menunggu ketika bantuan diperlukan. Lihat instruksi yang dikirimkan dibandingkan jawabanmu. Contohnya, "Gunakan format yang sudah ada di proyek ini. Berhenti jika Anda membutuhkan akses ke sistem eksternal.”
4. **Simpan** meninggalkan posisi switch saat ini tidak berubah. **Simpan dan aktifkan** menyalakan untuk obrolan ini. Jika jawabannya sudah lengkap, pilih **Teruskan sekarang**. Sebuah counter dari **1 / 2** berarti satu run otomatis digunakan dari dua.

## Tiga keputusan independen

| Pengaturan | Efek |
| --- | --- |
| Jawaban otomatis | Mengirimkan instruksi Anda untuk membuka dan bentuk baru. Pertanyaan teks biasa tetap dalam obrolan |
| Permintaan izin | Tunggu Anda, izinkan operasi yang dapat diverifikasi atau tolak permintaan |
| Pelanjutan otomatis | Kirim pesan lain setelah menjawab ketika kondisi yang dipilih benar |

Aksi yang dipilih dapat mencakup bacaan atau penyuntingan berkas proyek yang ada dengan jalur yang dapat diverifikasi. Perintah, jalur tersembunyi, tautan dan hak istimewa tambahan memerlukan keputusan Anda. Aturan ini berlaku untuk permintaan yang masih menunggu juga. Agen mempertahankan aksi yang sudah diizinkan oleh obrolan.

## Ketika putaran lain dimulai

- **Pintar** menganggap `CONTINUE` dan langkah rencana yang belum selesai.
- **Sampai selesai** terus sampai `DONE`. Sinyal yang hilang bisa memicu permintaan lebih lanjut.
- **Setelah setiap jawaban** dapat dilanjutkan bahkan setelah `DONE`. Tugas yang terkirim dalam baris tunggu akan diberi prioritas ketika tugas saat ini selesai.
- Untuk `BLOCKED`, pilih apakah ingin mengirim instruksi untuk mencoba pendekatan yang berbeda atau menunggu jawaban Anda. Sementara menunggu, Enter mengirimkan jawaban Anda dengan segera.

Penundaan dilanjutkan default adalah sepuluh detik. Formulir jawaban melewati penundaan. Perlindungan ulang memeriksa perubahan berkas, hasil perintah, langkah rencana dan teks jawaban. Hal ini dapat meminta pendekatan yang berbeda dan menghentikan upaya-upaya berturut-turut tanpa kemajuan.

## Hentikan larinya

Tetapkan batas jalan total, waktu berhenti atau [anggaran](usage.md). Balasan yang sudah dalam proses dapat berakhir setelah batas waktu. Jaga editor dan layanan berjalan. Windows dapat mencegah tidur otomatis selama bekerja. Tidur manual atau menutup tutup bisa mengganggu pekerjaan. Memulai kembali VS Code menghentikan ACP berjalan otomatis.

Matikan switch untuk membiarkan jawaban saat ini berakhir. **Hentikan** mengganggu pekerjaan, mematikan Autopilot dan menunda baris tunggu. Profil yang disimpan dapat digunakan kembali dalam obrolan lain di ruang kerja ini. Jaga rahasia dari prompt karena mereka dikirim ke provider ketika aturan dinyalakan.
