# Rotasi dan kontinuitas tugas

Ketika sebuah akun mencapai batasnya, ekstensi secara otomatis memilih akun yang tersedia berikutnya dari penyedia yang sama atau lain dan melanjutkan tugas yang sama di tab yang sama. Ini memerlukan rotasi untuk diaktifkan dan tujuan yang layak.

## Aktifkan pergantian otomatis

1. Buka **Pengaturan → Koneksi**. Log masuk ke setidaknya dua akun yang layak. Untuk profil API aktifkan **Rotasi otomatis** dan berikan alat yang diperlukan untuk tugas.
2. Buka **Pengaturan → Grup** dan [tambahkan akun ke sebuah grup](groups.md). Di bawah **Putar**, pilih strategi dan memutuskan apa yang terjadi pada batas. Selamatkan kelompok.
3. Dalam pemilih akun, klik nama kelompok untuk menggunakan anggotanya terlebih dahulu. Gunakan ikon di sebelah nama untuk mengubah strategi. **Nonaktif** mematikan switching.
4. Periksa [anggaran](usage.md). Target token memungkinkan switching. Anggaran persentase mingguan mengikat tugas ke satu akun.

## Bandingkan strategi

Akun pertama sudah mencapai batasnya. Yang kedua memiliki 40% kuota mingguan tersisa dan yang ketiga memiliki 75%. Keduanya tidak aktif dan mendukung tugas.

| Strategi | Akun berikutnya |
| --- | --- |
| **Dalam urutan daftar** | Akun kedua. Pemilihan berputar pada akhir daftar |
| **Kuota mingguan tersisa terbanyak** | Akun ketiga. Ini adalah default untuk obrolan baru. Ties mengikuti urutan daftar |

Akun tanpa bacaan mingguan berada di belakang yang diukur. Tanpa bacaan, urutan daftar berlaku. Perubahan strategi dan follow-up menjaga akun saat ini. Pilih **Otomatis** lagi untuk memilih lagi. Dengan switching dimatikan, **Otomatis** dimulai dengan akun yang tersedia pertama dan tetap di sana.

## Ketika jawaban terakhir menggunakan kuota

Kirim follow-up dalam obrolan yang sama. Akun yang layak mengambil alih. Jika tidak, **Menunggu quota** muncul di samping pesan yang menunggu. Hindari mengirimkannya dua kali. Dengan resumsi otomatis diaktifkan, layanan menunggu reset tercepat yang diketahui. Tanpa waktu reset, interval coba ulang default adalah sepuluh menit. Dalam VS Code cek `octoaiInfinite.autoResumeOnLimitReset`.

Kembangkan **Di batas** untuk waktu reset. Jika kuota tersedia, periksa [akses tool](api.md) dan [akun sibuk](queue.md). Kuota dan biaya penyedia masih berlaku.

## Apa yang agen berikutnya terima

Jika pekerjaan tidak pernah dimulai, permintaan penuh dapat dicoba lagi. Ketika melanjutkan pekerjaan yang Anda otoritas, agen diminta untuk memeriksa hasil dari aksi yang terganggu sebelum mencobanya lagi. Folder kerja dan penyuntingan yang disimpan tetap ada. Pekerjaan yang diantar menunggu tugas saat ini.

Akun berikutnya dapat menerima pesan terbaru Anda, jawaban, keputusan, jalur berkas, kode dan hasil periksa. Layanan ini tidak termasuk log terminal mentah dan bidang formulir yang ditandai rahasia.

**Sebelum memungkinkan rotasi**, pastikan setiap potensi penyedia dapat menerima informasi itu. Penerima dapat mendapatkan seluruh percakapan, termasuk kode dan data yang ditempelkan ke pesan biasa. Untuk memeriksa konteks sendiri sebelum mengirim, gunakan [Chat baru dengan konteks](history.md).

## Bagaimana memori percakapan bekerja

Perubahan akun mempertahankan diskusi sebelum Anda menunjuk pekerjaan apapun. Sebagai contoh, asisten menyarankan dua metode pengelompokan. Anda menjawab “yang kedua” dan bertanya mengapa. Kedua pilihan, jawabanmu dan pertanyaannya berjalan bersama-sama. Asisten diminta untuk menjawab pertanyaan. Bertindak atas proposal memerlukan persetujuanmu.

- **Pertukaran baru-baru ini.** Ekstensi membaca pesan publik dalam urutan di sepanjang cabang yang dipilih, termasuk jawaban asisten dan jawaban publik untuk bentuk. Percakapan singkat berjalan dengan penuh. Pause yang lebih awal mungkin muncul di tempat aslinya sebelum permintaan selanjutnya untuk melanjutkan.
- **Sejarah** Setelah jawaban dalam percakapan panjang koneksi yang sama dapat merumuskan alternatif, alasan, keputusan dan perbaikan. Permintaan latar belakang terpisah ini menghabiskan token. Ekstensi menyimpan ringkasan dan pesan terakhir yang tertutup secara lokal. Update berikutnya menggunakan ringkasan itu dan pertukaran selanjutnya.
- **Negara kerja.** Ketika perangkat berjalan, panggilan terbaru termasuk nama mereka dan apakah mereka berhasil, gagal atau memiliki hasil yang tidak diketahui. Perubahan berkas dan langkah yang belum selesai muncul secara terpisah. Diskusi tanpa tindakan tidak memiliki bagian kerja.

**Apa yang terjadi di switch**

Pertanyaan tetap pertanyaan. Sebuah “lakukan” singkat mengikuti proposal yang dimaksud. Pertanyaan formulir publik menjaga pilihan mereka dalam urutan. Extension menunggumu untuk menjawab formulir terbuka. Jika batas tiba setelah jawaban terakhir yang dikonfirmasi, layanan menunggu pesan berikutnya. Kerja yang dihentikan tetap dihentikan. Gunakan tombol berhenti untuk menghentikan pekerjaan dengan aman. Model menafsirkan instruksi bentuk bebas.

Jika batas mengganggu pekerjaan, agen berikutnya menerima informasi tentang operasi sebelumnya. Periksa hasil yang tidak pasti sebelum mengulangi operasi. Pesan-pesan sejarah dan ringkasan saja tidak memungkinkan tindakan.

**Berapa banyak yang cocok**

Layanan ini memperkirakan ukuran teks dan memungkinkan hingga 60% dari jendela konteks penerima untuk sejarah dan permintaan. Ini meninggalkan ruang untuk instruksi, alat dan jawaban. Anda dapat menentukan jendela untuk [custom API](api.md). Jendela tidak diketahui default ke perkiraan token 8,192 untuk API dan model lokal atau 32,768 untuk sambungan lain. Mengubah model setelah membuka draft dapat memperpendek teks yang lebih tua lagi. Permintaan di akhir tetap utuh.

Pada batas tiba-tiba layanan menggunakan ringkasan yang disimpan dan sejumlah pertukaran berikutnya sebagai fit. Tanpa ringkasan, itu lebih menyukai pertukaran baru-baru ini. Pesan yang sangat panjang dapat dipotong hingga akhir. Tinjau rincian penting di [draft obrolan baru](history.md). Membukanya tidak memanggil model.

Layanan meminta ringkasan antara jawaban dalam sesi host lokal. Dengan anggaran token, itu memeriksa sisa dan rekaman penggunaan yang dilaporkan oleh penyedia. Batas persentase mingguan, batas moneter dan runtime terisolasi mematikan permintaan latar belakang ini. Layanan tidak beralih akun untuk mempersiapkan ringkasan.
