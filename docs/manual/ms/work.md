# Berkerja dengan fail projek

## Pilih folder dan model

Gunakan kawalan folder di sebelah butang sembang baru. Mula dalam direktori kosong, subfolder atau checkout Git. Sambungan ini menyimpan subfolder yang anda pilih dan meninggalkan penciptaan repositori kepada anda. Pilih satu folder untuk sembang baru. Selepas kerja bermula, menukar folder membuka tab terpisah dan meninggalkan tugas asal dan draf tidak berubah.

Pilih model yang ada dan tahap pemikiran jika disokong. Pilihan penyedia boleh berbeza. Semak semula alasan selepas menukar model. Dalam sembang disokong, `/status` menunjukkan konfigurasi jalankan.

## Pilih akses

| Mod | Sesuai untuk |
| --- | --- |
| **Baca sahaja** | Menjelajah kod dan merancang perubahan |
| **Ruang kerja** | Edit projek dengan permintaan keizinan untuk penilaian |
| **Akses penuh** | Tugas dipercayai yang memerlukan arahan atau fail di luar projek. Prompt biasa boleh dilangkau |

Dalam sembang setempat Codex atau Claude Code, gunakan kawalan akses di sebelah ruang mesej atau masukkan `/permissions read-only`, `/permissions write` atau `/permissions full-access`. Mengubah akses semasa pelaksanaan mengganggu langkah semasa dan meneruskan tugas dengan keizinan baru. Tindakan sebelumnya tetap di tempatnya. Memulakan semula boleh menggunakan kuota.

Profil API mempunyai [keizinan tambahan](api.md). Dengan ACP program yang dipasang mengawal akses. Autopilot hanya mengendalikan permintaan yang benar-benar mencapai sembang.

## Penyambungan contoh dengan hasil yang boleh disahkan

1. Guna `git status --short` dalam checkout ujian untuk rekod perubahan menunggu. Mulakan dengan **Baca sahaja**.
2. Tanya "Cari fungsi eksport CSV. Jelaskan apa yang berlaku kepada koma dalam nama produk dan cadangkan ujian minimum. "Semak laluan dan fungsi dalam projek.
3. Lihat semula rancangan dan beralih ke **Ruang kerja**. Minta ujian regresi dengan `Coffee, whole bean`, reproduksi dan pembaikan. Lihat arahan ujian yang dicadangkan secara berasingan.
4. Guna `/diff` atau paparan Git editor. Semak bahawa menghurai CSV menghasilkan medan tunggal yang mengandungi koma dan ujian sedia ada lulus. Bandingkan fail yang diubah dengan langkah pertama.

Guna [chat queue](queue.md) untuk penyuntingan bergantung dalam satu cek keluar. Pilih folder kerja terpisah untuk kerja bebas. Simpan sebarang perubahan pepohon kerja yang anda perlukan sebelum memadam tugas lama.
