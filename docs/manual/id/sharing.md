# Dua kelompok dengan akun 6 dan 10

Dua kelompok dapat saling membantu tanpa langkah izin tambahan. Dengan **Pengaturan Lanjutan** off, berbagi sudah diizinkan.

## Atur akses saling

Buka setiap kelompok di bawah **Pengaturan → Grup**. Periksa pengaturan ini pada tab **Putar** dan simpan setiap kelompok.

| Pengaturan | Grup A | Grup B |
| --- | --- | --- |
| Anggota | A1…A6 | B1…B10 |
| Auto-switching | Kuota mingguan tersisa terbanyak | Kuota mingguan tersisa terbanyak |
| Ketika kelompok mencapai batasnya | Gunakan akun yang tersedia | Gunakan akun yang tersedia |
| Pengaturan Lanjutan | Mati | Mati |

Pilih **A** di obrolan. Asumsikan semua anggota terdaftar, mendukung alat yang diperlukan tugas dan hanya ada satu akun yang tersedia. Tinggalkan anggaran mingguan persentase off.

1. Selama A memiliki anggota yang layak dengan kuota, A menggunakan akunnya sendiri. Lebih banyak kuota di B sendiri tidak akan memicu switch.
2. Ketika semua enam akun mencapai batasnya, B menawarkan anggota. Di antara akun yang sama sibuk dengan bacaan, B memilih persentase tertinggi dari kuota mingguan yang tersisa.
3. Bahkan jika semua sepuluh anggota sibuk, anggota yang sesuai dari B dengan kuota dapat memulai tugas lain secara paralel, tergantung pada kapasitas layanan.
4. Jika kuota A diset ulang di tengah tugas, tugas yang berjalan tetap dengan B. Permintaan berikutnya bisa kembali ke A. Ini bekerja di kedua arah.

**Contoh yang berhasil.** Dengan beban yang sama dan tidak ada bacaan mingguan, server tes mengembalikan HTTP 429 untuk setiap anggota kelompok asli. A1 → … → A6 → B1 · B1 → … → B10 → A1. Pesanan sebenarnya bervariasi dengan ketersediaan, beban dan bacaan kuota.

## Ubah satu arah

Aksi di batas kontrol di mana pekerjaan kelompok ini dapat pergi. Sharing mengendalikan apakah kelompok lain dapat menggunakan anggota kelompok ini.

| Ubah dari konfigurasi awal | Bisakah A menggunakan B? | Bisakah B menggunakan A? |
| --- | --- | --- |
| Pertahankan pengaturan awal | Ya | Ya |
| Tetapkan B ke **Tunggu untuk reset** | Ya | Tidak |
| Aktifkan pengaturan canggih di B dan matikan berbagi di sana | Tidak | Ya |
| Tetapkan keduanya ke **Tunggu untuk reset** | Tidak | Tidak |

Tabel ini mengasumsikan strategi aktif di kedua kelompok. Memilih **Nonaktif** di bawah **Auto-switching** di B menghentikan B dari menawarkan calon dan dari beralih secara otomatis ke A.

## Batasi skop

- **Hanya A dan B.** Opsi luas dapat mencakup kelompok ketiga masa depan atau akun yang tidak terkelompok. Tetapkan **Gunakan kelompok lain** di masing-masing dan pilih yang lain dengan nama.
- **Hanya pekerjaan kelompok ini.** Pilih **Tunggu untuk reset** dan matikan berbagi dalam pengaturan canggih. Tanggung kelompok spesifik ini ke obrolan. **Otomatis** memiliki skop yang lebih luas.
- **Bagikan, satu tugas per kali.** Dalam kelompok pemilik, izinkan tugas berganda dan hapus pilihan paralel bersarang. Kosongkan keduanya jika Anda juga ingin menghindari penetapan tugas menunggu ke akun tertentu.

## Jika obrolan sedang menunggu

Periksa [pemilihan akun](groups.md) dan [Tidak ada yang ditemukan](queue.md). Akun sibuk, login gagal dan hak akses tool hilang adalah masalah yang terpisah. Jika semua kuota yang layak habis, periksa [otomatis melanjutkan](rotation.md). Ringkasan dari pekerjaanmu bisa sampai ke penyedia lain.
