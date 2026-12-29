# Pemasangan dan sembang pertama

## VS Code

1. Dalam VS Code 1.99 atau kemudian, buka **Sambungan** dan cari [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) dengan **Darklight**. Cari `Darklight.octoai-infinite` dan pilih **Pasang**.
2. Untuk pemasangan manual, muat turun **VSIX** dari [Rilis](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) untuk Windows, Linux atau macOS dan rekabentuk x64 atau ARM64 yang sepadan. Pilih **Sambungan → … → Pasang dari VSIX...** dan pilih fail itu.
3. Buka folder dipercayai yang anda tahu. Pilih ikon sotong dalam Bar Aktiviti atau jalankan **Infinite AI Workflow: Buka sembang** dalam Palet Arahan.
4. Antara muka bermula dalam bahasa Inggeris. Guna glob di sebelah ruang mesej atau **☰ → Open Settings → General → Interface language**. Pilih **Follow VS Code** untuk sepadan dengan editor. Palet Arahan sentiasa mengikut bahasa editor.

## JetBrains

Dalam versi IDE 2026.1 atau lebih baru, buka **Settings → Plugins → Marketplace**, cari [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) dan pilih **Install**. Untuk pemasangan manual dari 2024.3, muat turun ZIP plugin JetBrains untuk platform anda. Pilih arkib yang tidak rosak dalam **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

Mula semula jika diminta. Buka projek setempat dipercayai dan pilih **View → Tool Windows → Infinite AI Workflow → New chat**. Guna tindakan tetingkap alat untuk tetapan dan pengurusan lesen.

## Sebelum anda menghantar

Pastikan penggunaan anda. Dalam VS Code jalankan **Infinite AI Workflow: License** (`octoaiInfinite.license`). Pilihan disimpan secara setempat. Individu boleh menggunakan projek ini secara percuma, termasuk kerja klien komersial. Organisasi memerlukan lesen berbayar untuk bekerja atas nama mereka. Lihat [terma projek](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) atau [minta lesen](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Buka **☰ → Buka Tetapan → Sambungan → Tambah sambungan** dan [pilih model atau ejen](connections.md).
2. Pilih **Sembang baharu** atau **Simpan dan mula sembang**. Untuk ejen pertama anda jalankan pilih **Baca sahaja** dan semak folder.
3. Tanya "Susunkan dua medan untuk laporan arahan." Selepas jawapan tanya "Gunakan medan- medan itu dalam pengepala CSV." Semak bahawa nama yang sama kembali. Ujian ini tidak memerlukan data peribadi atau akses fail.
4. Buka semula perbualan dari senarai. Semak dua mesej, nama sambungan dan model. Jika jawapan hilang, lihat [penyelesaian masalah](troubleshooting.md).

![Contoh tugas, sejarah sembang dan perubahan untuk dinilai dalam VS Code](../../../media/marketplace-workbench.png)

## Naik taraf

Selesai kerja aktif terlebih dahulu. Apabila menaik taraf dari 0.7.x, nyahaktifkan sambungan lama, simpan datanya dan mulakan semula semua tetingkap VS Code. Semak sejarah dan akaun sebelum membuang pemasangan lama. [Tetapan eksport](transfer.md) mengecualikan data logmasuk.
