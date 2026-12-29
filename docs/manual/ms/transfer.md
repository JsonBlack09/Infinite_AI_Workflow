# Eksport, import dan privasi

## Pilih fail yang betul

| Target | Aksi | Diketepikan |
| --- | --- | --- |
| Alih akaun dan keutamaan | Eksport dan import `.octoai` atau JSON | Sembang, token, katalaluan dan kekunci API |
| Kekalkan perbualan boleh baca | Eksport sembang ke Markdown atau JSON | Kandungan lampiran dan log alat |
| Simpan logmasuk sebelum mengemas kini | Buat sandaran terlindung terpisah dan uji pemulihan | Eksport tetapan yang dilindungi katalaluan juga mengecualikan data log masuk |

## Alih keutamaan

1. Dalam ruangkerja dipercayai, buka **☰ → Buka Tetapan → Eksport**. Kawalan muncul dalam pengepala, sebagai anak panah dalam panel sempit.
2. Pilih akaun, pembekal dan model default, teruskan automatik dan mana-mana profil Autopilot yang anda mahu. Lihat label dan arahan untuk maklumat peribadi.
3. Pilih fail `.octoai` yang dilindungi kata laluan. Simpan kata laluan terpisah. Boleh baca JSON sesuai hanya bila anda kawal akses ke kandungan.
4. Pada destinasi pilih **_Import** dan semak penambahan dan perubahan. Akaun sedia ada menyimpan arahan dan tetapan mereka. Profil Autopilot baru muncul dilumpuhkan dalam ruangkerja ini.
5. Buka **Sambungan → Log masuk** untuk setiap akaun baru. Masukkan semula protokol, titik akhir, model dan kunci dalam tetapan Model API. Uji keizinan dan jalankan [ujian ringkas](start.md) bila pemasangan asal masih ada.

## Alih kumpulan akaun

Pilih setiap ahli setiap kumpulan. Jika A menggunakan B, masukkan semua B juga. Kumpulan sebahagian dan kosong dilangkau. Eksport tetapan model sahaja mengecualikan kumpulan. Import melepasi kumpulan yang berkonflik mengikut nama, ID atau keanggotaan dengan kumpulan yang disimpan. Sahkan tindakan pada had dan tajuk semula kumpulan ke folder sembang.

## Simpan perbualan

Pilih **⋯ → Eksport Sembang…** pada baris sembang. Pilih satu bahagian atau keseluruhan rantaian. Fail ini termasuk permintaan, jawapan, setem masa dan nama lampiran. Sembang JSON tidak boleh diimport sebagai tetapan. Buang data peribadi dan kod sebelum berkongsi fail.

## Di mana data hidup

Servis menyimpan [ringkasan mesej terdahulu](rotation.md) dan ID mesej terakhir yang ia lindungi dalam pangkalan data sembang. Eksport tetapan mengecualikan kedua-duanya.

Sambungan teks adalah milik profil VS Code anda. Kunci dan maklumat pelayar mereka menggunakan SecretStorage. Teks dan sejarah ACP bergantung pada ruangkerja. Servis menyimpan perbualan, baris gilir dan statistik dalam SQLite setempat. Log masuk mungkin bergantung pada storan kredensial sistem dan profil CLI terpisah. Draf dalam memori boleh hilang bila paparan ditutup.

Untuk menjaga logmasuk semasa penataran, sandar senarai akaun, polisi sambungan dan bahan pengesahan yang sesuai untuk setiap kaedah logmasuk secara berasingan. Lindungi sandaran, keluarkan perbualan dan uji pemulihan di luar profil kerja. Kekalkan pemasangan asal tidak rosak jika pengesahan gagal. Sesi yang dibatalkan mungkin memerlukan log masuk baru.
