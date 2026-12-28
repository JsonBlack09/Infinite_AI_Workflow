# Grup akun

Sebuah grup akun menentukan siapa yang dapat menjalankan tugas. Folder obrolan mengatur percakapan. Anda dapat menetapkan kelompok ke folder. Lihat [dua kelompok dengan akun 6 dan 10](sharing.md) untuk contoh lengkap.

## Buat dan pilih sebuah grup

1. Buka **Pengaturan → Koneksi**. Aktifkan akun, selesaikan log masuk dan izinkan [Rotasi otomatis](api.md) pada profil API yang berpartisipasi.
2. Pilih **Pengaturan → Grup → Grup Baru**. Pilih nama unik hingga 60 karakter. Nama tidak sensitif huruf besar.
3. Tambahkan anggota pada tab **Akun**. Setiap akun paling banyak milik satu kelompok. Gunakan **…** pada anggota untuk menyusun ulang atau memindahkan antara kelompok.
4. Di bawah **Putar**, atur strategi dan tindakan yang akan diambil pada batas. Pilih **Simpan kelompok**.
5. Klik **group name** di pemilih akun untuk memilihnya untuk permintaan berikutnya. Ikon di sebelah kiri mengubah strategi kelompok. Periksa nama sebelum mengirim. Anda juga dapat menetapkan kelompok saat membuat atau mengganti nama folder obrolan. **Tidak ada pembatasan kelompok** menghapus tugas itu.

![Tab Akun menunjukkan enam anggota dan menu pada setiap baris](../../product/vscode-groups-members-0928.png)

## Pilih kelompok lain pada batas

![Kelompok pengembangan menggunakan urutan daftar dan dapat beralih ke kelompok terjemahan](../../product/vscode-groups-simple-0928.png)

Screenshot menunjukkan tujuan tertentu. Untuk mengizinkan semua kelompok berbagi, pilih pilihan terakhir di setiap kelompok.

## Bagaimana seorang anggota dipilih

Akun yang bisa dimulai sekarang lebih diutamakan. Dari mereka, layanan lebih suka yang paling tidak sibuk. Strateginya mematahkan ikatan.

| Strategi | Hasil |
| --- | --- |
| **Kuota mingguan tersisa terbanyak** | Persentase mingguan tertinggi yang tersisa menang. Bacaan yang sama mengikuti urutan daftar |
| **Dalam urutan daftar** | Ikuti urutan anggota kelompok |
| **Nonaktif** | Menonaktifkan switching otomatis. Kelompok ini juga berhenti menawarkan kandidat ke kelompok lain |

Dalam obrolan baru, **Otomatis** dapat memilih di antara penyedia yang layak. Seleksi model dapat membatasi penyedia. Ikon di sebelah **Tidak Dikelompokkan** juga mengontrol **Otomatis**. Pilih sebuah kelompok secara eksplisit untuk dimulai dengan anggotanya.

## Membaca jumlah kelompok

![Contoh ramalan kuota dalam 0.9.31 dengan empat tugas pada dua akun](../../product/vscode-account-tasks-0931.png)

**2/6** berarti dua dari enam anggota kelompok tersedia. **2** di sebelah ikon orang ungu berarti keduanya sibuk. Dalam tabel, E menunjukkan **▶ 3** dan F menunjukkan **▶ 1** untuk total empat tugas.

- **Tersedia** menghitung anggota kelompok terhubung yang layak untuk rotasi tanpa batas saat ini, termasuk anggota sibuk. Akun yang dipinjam dari kelompok lain tidak termasuk.
- **ikon orang** menghitung setiap akun sibuk sekali.
- A **biru ▶** menunjukkan jumlah tugas untuk satu akun, termasuk tugas yang menunggu persetujuan. Ikon dan jumlah menghilang ketika akun tidak aktif.
- **Bebas** menghitung anggota yang tersedia tanpa tugas aktif.

Nama panjang berakhir dengan elips. Beralih ke atas kelompok untuk melihat nama lengkapnya, quota, waktu reset dan obrolan aktif. Ketika semua orang sibuk, [pengaturan canggih](#pengaturan-lanjutan) menentukan kapan tugas berikutnya dapat dimulai.

## Mengurutkan dan memindahkan akun

Buka pemilih akun dan **terangkat ke atas nama kelompok**. Klik nama untuk memilih kelompok untuk obrolan. Dengan keyboard, fokuskan kelompok dan tekan **Tab** untuk mencapai tajuk kolom.

Tabel dibuka di sebelah kanan daftar kelompok, atau di sebelah kiri dalam tata letak kanan-ke-kiri. Panel sempit menjaga tabel di atas atau di bawah menu. Berpindah antara nama untuk membandingkan kelompok. Untuk menyusun atau memindahkan akun, pindahkan langsung ke tabel. Kau bisa bertemu nama-nama kelompok lain di jalan.

![Contoh ramalan kuota dalam 0.9.32 dengan tabel akun di sebelah kanan daftar kelompok](../../product/vscode-group-side-0932.png)

- **Reset** daftar reset terkini yang diketahui pertama. Akun yang telah mencapai dua batas mungkin harus menunggu untuk keduanya. Hari kerja muncul sebelum waktu lokal. Tekan tombol panah di atas waktu untuk tanggal lengkap.
- Klik **Akun**, **Rencana**, **5h**, **Minggu** atau **Reset**. Klik lagi untuk membalikkan urutan. Nilai yang hilang muncul sebagai tanda kurung dan tetap di akhir.
- Mengusir hanya mempengaruhi tampilan. Ubah urutan rotasi di bawah **Pengaturan → Grup → Akun**.

Klik **folder di sebelah kiri ikon penyedia** untuk melihat alamat lengkap dan jumlah ketersediaan untuk kelompok lain. Pilih tujuan, **Tidak Dikelompokkan** atau **Buat grup...**. Perubahan disimpan dengan segera dan akun bergabung dengan akhir daftar tujuan. Tugas yang berjalan terus berjalan dan obrolan mempertahankan kelompok yang dipilih.

Meja tetap terbuka untuk gerakan selanjutnya. Ketika pemilih terbuka, **_Buat ulang** mengembalikan akun terakhir yang dipindahkan ke posisi aslinya. Tekan **Esc** untuk menutup daftar tujuan, kemudian tabel, kemudian pemilih.

![Contoh memindahkan akun ke kelompok lain](../../product/vscode-group-move-0929.png)

Dalam ramalan contoh ini, koneksi demo melaporkan waktu reset saja. Rencana dan persentase kuota tidak diketahui. Setelah perpindahan, tombol batal muncul di sebelah alamat.

![Undo mengembalikan posisi sebelumnya](../../product/vscode-group-undo-0929.png)

## Ketika kelompok mencapai batasnya

Dengan switching diaktifkan, aksi yang dipilih berlaku setelah semua anggota yang layak telah mencapai batas. Sebuah kelompok kosong, kesalahan masuk atau semua anggota sibuk sendirian tidak akan memicu switch.

| Aksi | Dimana layanan terlihat |
| --- | --- |
| **Tunggu untuk reset** | Grup asli setelah reset |
| **Gunakan akun yang tidak dikelompokkan** | Akun yang dipilih atau pilihan strategi Tidak Dikelompokkan |
| **Gunakan kelompok lain** | Satu kelompok tertentu atau semua kelompok yang mengizinkan berbagi |
| **Gunakan akun yang tersedia** | Berbagi kelompok dan akun yang tidak dikelompokkan |

Setiap sumber menawarkan seorang kandidat menggunakan strateginya sendiri. Jika beberapa kandidat memenuhi syarat, kelompok asli membandingkan mereka dengan beban dan strateginya sendiri. Jika Anda menamakan satu sumber, pencarian tetap berada dalam pilihan itu bahkan ketika tidak tersedia. Tinjau [apa yang bisa pergi ke penyedia lain](rotation.md) sebelum mengaktifkan berbagi.

## Pengaturan Lanjutan

Kelompok baru dimulai dengan **Pengaturan Lanjutan** off. Berbagi, tugas ganda dan eksekusi paralel diizinkan. Karya kelompok sendiri tidak memiliki prioritas. Kelompok yang disimpan sebelum switch ini ada mempertahankan pembatasan mereka dengan pengaturan canggih aktif. Mematikannya menerapkan aturan biasa. Menyalakan kembali akan mengembalikan pilihan yang telah Anda simpan.

![Kelompok terjemahan memungkinkan berbagi dan tugas paralel dan memprioritaskan permintaannya sendiri](../../product/vscode-groups-advanced-0928.png)

Periksa kelompok **yang memiliki akun**. Hapus **Izinkan kelompok lain untuk menggunakan akun kelompok ini** untuk berhenti menawarkan anggota ke kelompok lain. Dengan sharing diaktifkan, **Prioritaskan tugas kelompok ini** memberikan prioritas pekerjaan yang menunggu dari pemilik. Agen terus menjalankan tugas yang sudah dimulai.

| Izinkan beberapa tugas pada satu akun | Izinkan tugas untuk berjalan paralel | Ketika semua anggota yang layak sibuk |
| --- | --- | --- |
| Mati | Tersembunyi | Tunggu untuk akun bebas tanpa menetapkan satu |
| On | Mati | Berikan baris tunggu pada akun tertentu sampai bebas |
| On | On | Mulai tugas lain jika kuota dan kapasitas layanan mengizinkan |

Percakapan paralel dapat mengedit berkas yang sama. Gunakan folder kerja terpisah atau jalankan perubahan terkait secara berurutan. [pesan berbaris tunggu](queue.md) mengendalikan permintaan dalam satu obrolan.

## Sunting atau hapus

Buang hubungan obrolan dan folder sebelum menghapus kelompok. Konfirmasi penghapusan meninggalkan penyuntingan yang tidak disimpan ke kelompok lain dalam formulir. Menghapus sebuah sambungan juga menghapus akunnya dari kelompok. Kelompok kosong mempertahankan pengaturan mereka dan dilepas selama [ekspor](transfer.md).
