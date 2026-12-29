# Eksport, impor dan privasi

## Pilih berkas yang benar

| Target | Aksi | Diketepikan |
| --- | --- | --- |
| Pindah akun dan preferensi | Eksport dan impor `.octoai` atau JSON | Percakapan, token, sandi dan kunci API |
| Jaga percakapan yang dapat dibaca | Eksport obrolan ke Markdown atau JSON | Isi lampiran dan log alat |
| Pertahankan login sebelum memperbarui | Buat salinan cadangan terlindung terpisah dan uji pemulihan | Bahkan ekspor pengaturan yang terlindungi sandi mengecualikan data log masuk |

## Pindah Preferensi

1. Di ruang kerja yang dipercaya, buka **☰ → Buka pengaturan → Eksport**. Kontrol muncul di header, sebagai panah di panel sempit.
2. Pilih akun, provider dan model default, resume otomatis dan profil Autopilot apapun yang Anda inginkan. Tinjau label dan instruksi untuk informasi pribadi.
3. Pilih berkas `.octoai` yang terlindungi sandi. Simpan sandi terpisah. Bisa dibaca JSON hanya cocok jika Anda mengontrol akses ke isinya.
4. Pada tujuan pilih **Impor** dan cek tambahan dan perubahan. Akun yang ada tetap mempertahankan urutan dan pengaturannya. Profil Autopilot baru terlihat dimatikan di ruang kerja ini.
5. Buka **Koneksi → Masuk** untuk setiap akun baru. Masukkan kembali protokol, titik akhir, model dan kunci dalam pengaturan Model API. Tinjau izin dan jalankan [uji singkat](start.md) sementara instalasi asli masih tersedia.

## Pindahkan kelompok akun

Pilih setiap anggota dari setiap kelompok. Jika A menggunakan B, masukkan semua B juga. Kelompok parsial dan kosong dilewatkan. Eksport pengaturan model sendirian mengecualikan kelompok. Impor melewati kelompok yang berkonflik dengan nama, ID atau keanggotaan dengan kelompok yang disimpan. Verifikasi aksi pada batas dan tangguhkan kembali kelompok ke folder obrolan.

## Simpan percakapan

Pilih **⋯ → Eksport Percakapan…** pada baris obrolan. Pilih satu bagian atau seluruh rantai. Berkas ini termasuk permintaan, jawaban, timestamp dan nama lampiran. Chat JSON tidak dapat diimpor sebagai pengaturan. Hapus data pribadi dan kode sebelum berbagi berkas.

## Dimana data hidup

Layanan menyimpan [ringkasan pesan sebelumnya](rotation.md) dan ID dari pesan terakhir yang meliputi dalam database obrolan. Eksport pengaturan mengecualikan keduanya.

Koneksi teks milik profil VS Code Anda. Kunci dan kredensial browser mereka menggunakan SecretStorage. Teks dan sejarah ACP tergantung pada ruang kerja. Layanan ini menyimpan percakapan, baris tunggu dan statistik di SQLite lokal. Log masuk mungkin tergantung pada penyimpanan kredensial sistem dan profil CLI terpisah. Draf dalam memori dapat menghilang ketika tampilan ditutup.

Untuk mempertahankan login selama upgrade, sandar secara terpisah daftar akun, kebijakan sambungan dan material otentikasi yang sesuai untuk setiap metode login. Melindungi salinan cadangan, mengecualikan percakapan dan menguji pemulihan di luar profil kerja. Simpan pemasangan aslinya tidak berubah jika verifikasi gagal. Sesi yang dibatalkan mungkin memerlukan login baru.
