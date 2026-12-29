# Pemasangan dan chat pertama

## VS Code

1. Dalam VS Code 1.99 atau kemudian, buka **Ekstensi** dan cari [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) dengan **Darklight**. Cari `Darklight.octoai-infinite` dan pilih **Pasang**.
2. Untuk pemasangan manual, unduh **VSIX** dari [Rilis](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) untuk Windows, Linux atau macOS dan arsitektur x64 atau ARM64 yang sesuai. Pilih **Ekstensi → … → Pasang dari VSIX...** dan pilih berkas itu.
3. Buka folder yang dipercaya yang Anda tahu. Pilih ikon gurita di Bar Aktivitas atau jalankan **Infinite AI Workflow: Buka obrolan** di Palet Perintah.
4. Interface dimulai dalam bahasa Inggris. Gunakan globe di samping kolom pesan atau **☰ → Open Settings → General → Interface language**. Pilih **Follow VS Code** untuk cocok dengan editor. Palet Perintah selalu mengikuti bahasa penyunting.

## JetBrains

Dalam versi IDE 2026.1 atau lebih baru, buka **Settings → Plugins → Marketplace**, cari [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) dan pilih **Install**. Untuk pemasangan manual dari 2024.3, unduh plugin JetBrains ZIP untuk platform Anda. Pilih arsip yang masih utuh di **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

Mulai ulang jika diminta. Buka proyek lokal yang dipercaya dan pilih **View → Tool Windows → Infinite AI Workflow → New chat**. Gunakan aksi jendela alat untuk pengaturan dan manajemen lisensi.

## Sebelum kau mengirim

Konfirmasi penggunaanmu. Dalam VS Code jalankan **Infinite AI Workflow: License** (`octoaiInfinite.license`). Pilihan disimpan secara lokal. Individu dapat menggunakan proyek ini secara gratis, termasuk pekerjaan klien komersial. Organisasi memerlukan lisensi berbayar untuk bekerja atas nama mereka. Lihat [istilah proyek](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) atau [meminta lisensi](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Buka **☰ → Buka pengaturan → Koneksi → Tambah koneksi** dan [pilih model atau agen](connections.md).
2. Pilih **Obrolan baru** atau **Simpan dan mulai berbicara**. Untuk menjalankan agen pertama Anda pilih **Hanya baca** dan periksa folder.
3. Tanya "Support dua bidang untuk laporan pesanan." Setelah jawaban tanya "Use those fields in a CSV header." Periksa bahwa nama yang sama kembali. Tes ini tidak memerlukan data pribadi atau akses berkas.
4. Buka ulang percakapan dari daftar. Periksa dua pesan, nama koneksi dan model. Jika jawabannya hilang, lihat [penyelesaian masalah](troubleshooting.md).

![Contoh tugas, sejarah obrolan dan perubahan untuk ditinjau di VS Code](../../../media/marketplace-workbench.png)

## Upgrades

Selesaikan pekerjaan aktif pertama. Ketika menaikkan tingkat dari 0.7.x, matikan ekstensi lama, simpan datanya dan mulai kembali semua jendela VS Code. Verifikasi sejarah dan akun sebelum menghapus instalasi lama. [Pengaturan ekspor](transfer.md) mengecualikan data log-in.
