# Koneksi dan model

Buka **☰ → Buka pengaturan → Koneksi → Tambah koneksi**. Tentukan apa yang model harus melihat.

| Target | Sambungan | Periksa |
| --- | --- | --- |
| Jelaskan kode yang ditempel | Chat teks | Mengirimkan percakapan tanpa alat proyek |
| Cari dan perbaiki bug | Agent yang terpasang atau [Profil API](api.md) dengan tools | Folder kerja, model dan izin |
| Lanjutkan melewati batas kuota | Dua atau lebih akun yang layak | Keizinan rotasi dan alat kompatibel pada masing-masing |
| Bekerja melalui program lokal ACP | ACP agen | Executable terlihat oleh penyunting dan telah didaftarkan |

![Empat jenis sambungan dalam VS Code](../../product/connections/vscode-add.png)

## Model Lokal

1. Mulai Ollama atau LM Studio, muat model dan aktifkan server API.
2. Buka **Model Lokal**. Ekstensi ini memeriksa `http://127.0.0.1:11434/v1` untuk Ollama dan `http://127.0.0.1:1234/v1` untuk LM Studio.
3. Untuk port yang berbeda, pilih **Server lokal lain** dan masukkan basis URL. Pilih model yang ditemukan atau masukkan ID yang tepat.
4. Untuk daftar kosong, uji penemuan dari host ekstensi. Untuk Ollama di PowerShell, jalankan perintah berikut.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Sebuah daftar ID mengkonfirmasi akses katalog. Kirim pesan chat singkat untuk memeriksa inferensi. Port pengganti `1234` untuk LM Studio.

## Editor model dan layanan awan

- **Cari model VS Code** menunjukkan model yang editor buat tersedia. Periksa ekstensi penyedia dan masuk ke profil yang sama.
- Untuk **OpenRouter** atau **Wajah Peluk**, masuk melalui browser dari jendela lokal VS Code. Jika perlu, masukkan ID aplikasi publik di bawah **Hugging Face · Lanjutan**.
- Di bawah **Penyedia cloud**, cari dengan nama atau domain. Untuk alamat yang berbeda, atur [custom API](api.md).

## Agen yang terpasang

Untuk Codex atau Claude Code, pasang program yang sesuai. Pilih **Agen terinstal → Masuk**, selesaikan login dan verifikasi status akun. Dalam VS Code, **Salin tautan masuk** di samping Codex log-in memungkinkan Anda memilih peramban pada mesin yang sama. Biarkan editor terbuka. Salin lagi mengembalikan tautan yang sama sampai selesai, dibatalkan atau habis. Jaga link ini pribadi.

ACP menghubungkan chat ke program agen. Log masuk melalui terminal penyunting. Google Antigravity menggunakan `agy acp --login`, Mistral Vibe menggunakan `vibe` dan Kimi Code menggunakan `kimi login`. [executables untuk chat](reference.md) dapat berbeda dari perintah login. Mulai ulang penyunting setelah perubahan PATH. Program agen mengendalikan alat dan izinnya.

## Manajemen Koneksi

Chat menunjukkan koneksi yang diaktifkan. Model bintang sering digunakan. Anda dapat menyimpan model dan tingkat penalaran secara terpisah untuk setiap agen yang didukung. Biarkan medan- medan ini kosong untuk default penyedia.

Menyatakan sebentar menyembunyikan sambungan dan mempertahankan kredensial dan sejarahnya. Periksa nama sebelum memilih **… → Hapus akun**. Untuk sambungan teks terhubung, Anda dapat kembali ke mode hanya bercakap sambil mempertahankan sambungan teks. Tinjau [akses proyek](work.md) sebelum bekerja pada berkas.
