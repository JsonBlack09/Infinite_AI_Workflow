# Kuota, anggaran dan statistik

## Perkirakan waktu sampai jeda

Buka **Penggunaan akun** untuk melihat kuota lima jam dan mingguan yang tersisa dan waktu reset bila diketahui. Gunakan **Semua akun** untuk membandingkannya. Akun siap mungkin belum memiliki bacaan. Login berulang dengan penyedia dan alamat email yang sama dihitung sekali.

![Contoh ramalan dan kuota lima jam dan mingguan yang tersisa](../../../media/marketplace-account-quota.png)

Contohnya memperkirakan 1 h 30 min pada akun ini sendiri dan 14 h 48 min sampai pause pertama dengan switching. Memperluas ramalan untuk waktu reset lokal dan pekerjaan berikutnya. Perkiraan berubah dengan penggunaan.

Rotasi bisa melintasi penyedia. Ramalan menggunakan pengukuran dari penyedia saat ini. **Mengukur** membutuhkan setidaknya sepuluh menit pengukuran aktif dan perubahan kuota. Izinkan 15–30 menit aktif untuk perkiraan yang lebih berguna. Menanti formulir tidak dihitung sebagai pekerjaan aktif.

## Tetapkan anggaran tugas

Buka meter anggaran di dekat kolom pesan. Target mencakup tugas dan pelaksanaan. Pemeriksaan terjadi pada batas respons, sehingga respons dapat berakhir di atas target. Gunakan kontrol penyedia untuk membatasi biaya sebenarnya.

| Mode | Kapan untuk menggunakannya |
| --- | --- |
| **Tidak ada batasan** | Hentikan secara manual. Batas penyedia tetap ada |
| Token | Melacak beberapa putaran dan pergantian akun. Model API memerlukan laporan input dan output token count |
| Persentase mingguan | Ikuti perubahan pada akun tunggal tanpa berpindah |

Target persentase tersedia untuk Codex dengan ChatGPT log-in dan jendela tujuh hari dilaporkan. Jendela lima jam tidak dapat dipilih.

Mulai dari 35% digunakan, tambahan 5% berarti pause sekitar 40% digunakan. Percakapan lain pada akun itu dapat memindahkan bacaan yang sama. Periksa anggaran dan baris tunggu sebelum melanjutkan.

## Baca statistiknya

Buka **☰ → Buka pengaturan → Umum**. Aktifkan **Tampilkan token di daftar obrolan** di bawah pemilih bahasa. Ini berlaku untuk setiap obrolan di seluruh workspace dalam profil VS Code yang sama. Setelah upgrade, workspace pertama yang Anda buka dengan preferensi yang disimpan menyediakan nilai awal.

Klik kanan pada nama obrolan dan pilih **Statistik**.

Untuk rincian, pilih satu obrolan atau **Seluruh rangkaian obrolan**. Periksa token masukan dan keluaran, waktu agen, pesan, panggilan tool dan file yang diubah di mana tersedia. Menggulung rantai untuk total atau mengembangkannya untuk membandingkan bagian.

- **—** berarti tidak ada laporan, **≥** total parsial dan **≈** waktu perkiraan.
- Input sudah termasuk token cache. Output termasuk token penalaran. Hindari menambahkan subtotal dua kali.
- Percakapan Codex yang lebih tua dapat mengembalikan laporan lokal yang cocok tanpa permintaan model. Jika profil dan laporan hilang, ekstensi tidak dapat mengembalikan penggunaan dari panjang percakapan.

Coba [contoh tiga-chat interaktif](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) untuk membandingkan satu bagian dan seluruh tugas.
