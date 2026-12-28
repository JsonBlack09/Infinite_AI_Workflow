# Custom API dan izin

Buka **Pengaturan → Koneksi → Tambah koneksi → Ukuran Lain API**. Untuk layanan yang diketahui, gunakan **Penyedia cloud** dan periksa [katalog](catalog.md). Verifikasi operator dan domain sebelum memasukkan kunci. Provider dapat membayar untuk permintaan.

## Isikan koneksi

1. Pilih label yang dapat dikenali. Tetapkan format API untuk sesuai dengan server.
2. Enter basis URL dengan prefiks versinya. Ekstensi menambahkan jalur operasi. Tabel menggunakan domain contoh.
3. Enter ID model atau pilih **Muat model penyedia**. Masukkan kunci ke dalam medan kunci API. Jaga kredensial dan parameter pertanyaan di luar URL. Server jauh memerlukan HTTPS. Localhost dapat menggunakan HTTP tanpa kunci.
4. Simpan sambungan dan kirim pesan singkat tanpa data pribadi. Permintaan pertama memeriksa akses model. Jika model penemuan gagal, coba model ID tepat secara manual.

Memungkinkan rotasi atau izin agen mengungkapkan **Jendela konteks dalam token (opsional)**. Gunakan jendela penuh yang didokumentasikan oleh penyedia model, dari token 1,024 ke 10,000,000. Tinggalkan kosong jika tak diketahui. Pengaturan ini membantu layanan [perkirakan berapa banyak sejarah obrolan yang cocok](rotation.md).

| Format | Dasar | Laluan yang dihasilkan |
| --- | --- | --- |
| OpenAI Selesainya Percakapan | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Responses | `https://example.com/v1` | `/v1/responses` |
| Pesan Antropik | `https://example.com/v1` | `/v1/messages` |

## Berikan hanya akses yang Anda butuhkan

Koneksi baru dimulai sebagai obrolan teks. Tinjau **… → Izin** pada sambungan. Profil yang lebih tua dapat mempertahankan hibah sebelumnya.

![Profil demo memungkinkan putaran dan berkas proyek dengan perintah dimatikan](../../product/connections/vscode-permissions.png)

| Keizinan | Apa yang berubah |
| --- | --- |
| **Rotasi otomatis** | Profil ini dapat melanjutkan tugas akun lain. Aktifkan [switching](rotation.md) di obrolan atau kelompok juga |
| **Berkas proyek** | Model yang mendukung alat dapat bekerja dengan berkas dalam tingkat akses obrolan |
| **Jalankan perintah** | Provider dapat menerima output perintah setelah persetujuan individu. Perintah dapat mengakses berkas secara langsung |

Mulai dalam mode hanya baca. Minta agen untuk daftar berkas dalam folder contoh dan mengidentifikasi judul README. Bandingkan jawaban dengan editor. Dengan akses menulis ruang kerja, ia dapat membuat berkas atau menggantikan passage unik dalam berkas yang telah dibaca.

Berkas alat memerlukan jalur relatif, direktori yang ada dan UTF-8 berkas hingga 128 KiB. Laluan tersembunyi dan tautan simbolis dieksklusifkan. Perintah berjalan di root proyek selama 60 detik dengan output terbatas. Sebuah putaran memungkinkan hingga 40 permintaan model dan 80 panggilan tool. Setiap perintah memerlukan konfirmasi bahkan dengan akses penuh.

Setelah HTTP 429 layanan menggunakan waktu retry jika disediakan. Bertukar melewati profil API yang tidak memiliki alat yang sudah digunakan tugas. Provider dapat menerima isi berkas, output perintah dan [Konteks Konversasi](rotation.md#apa-yang-agen-berikutnya-terima). Isi lampiran mentah dieksklusi dari API handoff ini. [API errors](troubleshooting.md).
