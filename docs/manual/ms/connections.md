# Sambungan dan model

Buka **☰ → Buka Tetapan → Sambungan → Tambah sambungan**. Tentukan apa yang model perlu lihat.

| Target | Sambungan | Semak |
| --- | --- | --- |
| Jelaskan kod yang dilekatkan | Sembang teks | Hantar perbualan tanpa alat projek |
| Cari dan betulkan pepijat | Agen dipasang atau [Profil API](api.md) dengan alat | Folder kerja, model dan keizinan |
| Teruskan melebihi had kuota | Dua atau lebih akaun yang layak | Keizinan putaran dan alat serasi pada setiap |
| Bekerja melalui program setempat ACP | Agen ACP | Bolehlaksana kelihatan kepada editor dan telah dilog masuk |

![Empat jenis sambungan dalam VS Code](../../product/connections/vscode-add.png)

## Model setempat

1. Mulakan Ollama atau LM Studio, muatkan model dan aktifkan pelayan API.
2. Buka **Model setempat**. Sambungan memeriksa `http://127.0.0.1:11434/v1` untuk Ollama dan `http://127.0.0.1:1234/v1` untuk LM Studio.
3. Untuk port yang berbeza, pilih **Pelayan setempat lain** dan masukkan asas URL. Pilih model yang ditemui atau masukkan ID tepatnya.
4. Untuk senarai kosong, uji penemuan dari hos sambungan. Untuk Ollama dalam PowerShell, jalankan arahan berikut.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Senarai ID mengesahkan akses katalog. Hantar mesej sembang pendek untuk memeriksa kesimpulan. Port ganti `1234` untuk LM Studio.

## Model penyunting dan perkhidmatan awan

- **Cari model VS Code** menunjukkan model yang editor sediakan. Semak sambungan penyedia dan log masuk dalam profil yang sama.
- Untuk **OpenRouter** atau **Wajah Peluk**, log masuk melalui pelayar dari tetingkap setempat VS Code. Jika perlu, masukkan ID aplikasi awam di bawah **Hugging Face Lanjutan**.
- Di bawah **Penyedia awan**, cari mengikut nama atau domain. Untuk alamat yang berbeza, tetapkan [biasa API](api.md).

## Agen yang dipasang

Untuk Codex atau Claude Code, pasang program yang sepadan. Pilih **Ejen dipasang → Log masuk**, selesaikan log masuk dan semak status akaun. Dalam VS Code, **Salin pautan log masuk** di sebelah Codex log masuk membolehkan anda memilih pelayar pada mesin yang sama. Tinggalkan editor terbuka. Salin semula mengembalikan pautan yang sama sehingga selesai, dibatalkan atau tamat tempoh. Jaga pautan ini rahsia.

ACP menyambungkan sembang ke program ejen. Log masuk melalui terminal editor. Google Antigraviti menggunakan `agy acp --login`, Mistral Vibe menggunakan `vibe` dan Kimi Code menggunakan `kimi login`. [fail bolehlaksana untuk sembang](reference.md) boleh berbeza dari arahan log masuk. Mulakan semula editor selepas PATH berubah. Program agen mengawal alat dan keizinan.

## Urus sambungan

Sembang memaparkan sambungan yang diaktifkan. Model bintang yang sering digunakan. Anda boleh simpan model dan tahap pemikiran secara berasingan untuk setiap ejen yang disokong. Tinggalkan medan ini kosong untuk piawai penyedia.

Menjeda menyembunyikan sambungan dan menyimpan kredensial dan sejarahnya. Semak nama sebelum memilih **… → Padam akaun**. Untuk sambungan teks terpaut anda boleh kembali ke mod sembang sahaja sambil menyimpan sambungan teks. Lihat [akses projek](work.md) sebelum bekerja pada fail.
