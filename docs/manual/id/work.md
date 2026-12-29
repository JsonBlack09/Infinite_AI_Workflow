# Bekerja dengan berkas proyek

## Pilih folder dan model

Gunakan kendali folder di samping tombol obrolan baru. Mulai dalam direktori kosong, subfolder atau Git checkout. Ekstensi ini menyimpan subfolder yang Anda pilih dan meninggalkan penciptaan repositori untuk Anda. Pilih satu folder untuk obrolan baru. Setelah pekerjaan dimulai, mengganti folder membuka tab terpisah dan meninggalkan tugas asli dan draft tidak berubah.

Pilih model dan tingkat penalaran yang tersedia jika didukung. Pilihan penyedia dapat berbeda. Periksa ulang penalaran setelah mengganti model. Dalam obrolan yang didukung, `/status` menunjukkan konfigurasi jalankan.

## Pilih akses

| Mode | Cocok untuk |
| --- | --- |
| **Hanya baca** | Menjelajahi kode dan merencanakan perubahan |
| **Ruang kerja** | Proyek mengedit dengan permintaan izin untuk tinjauan |
| **Akses penuh** | Tugas yang dipercaya yang memerlukan perintah atau berkas di luar proyek. Prompt biasa dapat diabaikan |

Dalam obrolan lokal Codex atau Claude Code, gunakan kontrol akses di samping kolom pesan atau masukkan `/permissions read-only`, `/permissions write` atau `/permissions full-access`. Mengubah akses selama berjalan mengganggu langkah saat ini dan melanjutkan tugas dengan izin baru. Tindakan sebelumnya tetap berlaku. Melanjutkan bisa menggunakan kuota.

Profil API memiliki [keizinan tambahan](api.md). Dengan ACP program yang terinstal mengendalikan akses. Autopilot hanya menangani permintaan yang benar-benar mencapai obrolan.

## Contoh perbaikan dengan hasil yang dapat diverifikasi

1. Gunakan `git status --short` dalam checkout uji untuk merekam perubahan yang menunggu. Mulai dengan **Hanya baca**.
2. Tanya "Temukan fungsi ekspor CSV. Jelaskan apa yang terjadi pada koma di dalam nama produk dan sarankan tes minimal.” Verifikasi jalur dan fungsi dalam proyek.
3. Tinjau rencana dan beralih ke **Ruang kerja**. Minta uji regresi dengan `Coffee, whole bean`, reproduksi dan perbaikan. Tinjau perintah uji yang diusulkan secara terpisah.
4. Gunakan `/diff` atau tampilan Git editor. Periksa bahwa pembacaan CSV menghasilkan satu bidang yang berisi koma dan bahwa tes yang ada melewati. Bandingkan berkas yang diubah dengan langkah pertama.

Gunakan [chat queue](queue.md) untuk penyuntingan tergantung dalam satu checkout. Pilih folder kerja terpisah untuk pekerjaan independen. Simpan perubahan worktree yang Anda butuhkan sebelum menghapus tugas lama.
