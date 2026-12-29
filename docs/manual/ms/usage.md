# Kuota, bajet dan statistik

## Kira masa sehingga jeda

Buka **Penggunaan Akaun** untuk melihat kuota lima jam dan mingguan yang tinggal dan masa set semula bila diketahui. Guna **Semua Akaun** untuk membandingkan mereka. Akaun sedia ada mungkin tidak mempunyai bacaan lagi. Log masuk berulang dengan penyedia dan emel yang sama dikira sekali.

![Contoh ramalan dan kuota lima jam dan mingguan yang tinggal](../../../media/marketplace-account-quota.png)

Contoh ini memperkirakan 1 h 30 min pada akaun ini sahaja dan 14 h 48 min sehingga jeda pertama dengan penukaran. Kembangkan ramalan untuk masa meneruskan setempat dan bahagian kerja seterusnya. Perkiraan berubah dengan penggunaan.

Putaran boleh melintasi pembekal. Ramalan menggunakan pengukuran dari pembekal semasa. **Mengukur** memerlukan sekurang-kurangnya sepuluh minit pengukuran aktif dan perubahan kuota. Benarkan 15–30 minit aktif untuk perkiraan yang lebih berguna. Menunggu untuk satu borang tidak dikira sebagai kerja aktif.

## Tetapkan anggaran tugas

Buka meter anggaran di sebelah ruang mesej. Sasaran merangkumi tugas dan pelaksanaan. Pemeriksaan berlaku pada sempadan tindak balas, jadi tindak balas mungkin berakhir di atas sasaran. Gunakan kawalan penyedia untuk membatasi caj sebenar.

| Mod | Bila untuk menggunakannya |
| --- | --- |
| **Tiada had** | Hentikan secara manual. Had penyedia masih ada |
| Token | Jejak beberapa pusingan dan menukar akaun. Model API memerlukan kiraan token input dan output dilaporkan |
| Peratusan mingguan | Jejak perubahan pada akaun tunggal tanpa menukar |

Sasaran peratusan tersedia untuk Codex dengan ChatGPT log masuk dan tetingkap tujuh hari dilaporkan. Tetingkap lima jam tidak boleh dipilih.

Bermula pada 35% digunakan, tambahan 5% bermakna jeda sekitar 40% digunakan. Sembang lain pada akaun itu boleh alihkan bacaan yang sama. Periksa bajet dan baris gilir sebelum meneruskan.

## Baca statistik

Buka **☰ → Buka Tetapan → Umum**. Hidupkan **Tunjukkan token dalam senarai sembang** di bawah pemilih bahasa. Ini terpakai kepada setiap sembang di seluruh ruangkerja dalam profil VS Code yang sama. Selepas penataran, ruangkerja pertama yang anda buka dengan keutamaan yang disimpan menyediakan nilai awal.

Klik kanan pada nama sembang dan pilih **Statistik**.

Untuk perincian, pilih satu sembang atau **Seluruh rangkaian sembang**. Periksa token input dan output, masa agen, mesej, panggilan alat dan fail diubah apabila tersedia. Kecilkan rantaian untuk jumlah atau kembangkannya untuk membandingkan bahagian.

- **—** bermakna tiada laporan, **≥** jumlah sebahagian dan **≈** masa kira-kira.
- Input sudah termasuk token cache. Output termasuk token penalaran. Hindari menambah subjumlah dua kali.
- Sembang Codex lama boleh pulihkan laporan setempat yang sepadan tanpa permintaan model. Jika profil dan laporan hilang, sambungan tidak dapat pulihkan penggunaan dari panjang perbualan.

Cuba [contoh tiga-chat interaktif](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) untuk membandingkan satu bahagian dan keseluruhan tugas.
