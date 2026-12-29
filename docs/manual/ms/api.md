# Custom API dan keizinan

Buka **Tetapan → Sambungan → Tambah sambungan → Tersendiri API**. Untuk servis yang diketahui, gunakan **Penyedia awan** dan semak [katalog](catalog.md). Semak operator dan domain sebelum memasukkan kekunci. Penyedia mungkin membayar untuk permintaan.

## Isikan sambungan

1. Pilih label yang boleh dikenali. Tetapkan format API untuk sepadan dengan pelayan.
2. Enter asas URL dengan prefiks versinya. Sambungan menambah laluan operasi. Jadual menggunakan domain contoh.
3. Enter ID model atau pilih **Muatkan model penyedia**. Masukkan kekunci ke dalam medan kekunci API. Kekalkan kredensial dan parameter pertanyaan di luar URL. Pelayan jauh memerlukan HTTPS. Hos setempat boleh menggunakan HTTP tanpa kekunci.
4. Simpan sambungan dan hantar mesej pendek tanpa data peribadi. Permintaan pertama memeriksa akses model. Jika penemuan model gagal, cuba ID model tepat secara manual.

Menghidupkan putaran atau keizinan agen menampakkan **Tetingkap konteks dalam token (pilihan)**. Guna tetingkap penuh yang didokumentasikan oleh pembekal model, dari token 1,024 ke 10,000,000. Tinggalkan ia kosong jika tidak diketahui. Tetapan ini membantu servis [kira berapa banyak sejarah sembang yang sesuai](rotation.md).

| Format | Asas | Laluan Hasil |
| --- | --- | --- |
| OpenAI Chat Completions | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Responses | `https://example.com/v1` | `/v1/responses` |
| Anthropic Messages | `https://example.com/v1` | `/v1/messages` |

## Berikan hanya akses yang anda perlukan

Sambungan baru bermula sebagai sembang teks. Ujian **… → Kebenaran** pada sambungan. Profil lama boleh menyimpan pemberian sebelumnya.

![Profil demo membenarkan putaran dan fail projek dengan arahan dilumpuhkan](../../product/connections/vscode-permissions.png)

| Keizinan | Apa yang berubah |
| --- | --- |
| **Putaran automatik** | Profil ini boleh meneruskan tugas akaun lain. Benarkan [menukar](rotation.md) dalam sembang atau kumpulan juga |
| **Fail Projek** | Model yang menyokong alat boleh bekerja dengan fail dalam aras akses sembang |
| **Jalankan arahan** | Penyedia boleh menerima output arahan selepas kelulusan individu. Arahan boleh akses fail secara langsung |

Mula dalam mod baca-sahaja. Minta agen untuk senaraikan fail dalam folder contoh dan mengenal pasti tajuk README. Bandingkan jawapan dengan editor. Dengan akses menulis ruang kerja ia boleh cipta fail atau menggantikan laluan unik dalam fail yang ia baca.

Alat fail memerlukan laluan relatif, direktori sedia ada dan fail UTF-8 sehingga 128 KiB. Laluan tersembunyi dan pautan simbolik dikecualikan. Perintah dilaksanakan pada akar projek sehingga 60 saat dengan output terhad. Satu pusingan membenarkan sehingga 40 permintaan model dan 80 panggilan alat. Setiap arahan memerlukan pengesahan walaupun dengan akses penuh.

Selepas HTTP 429 servis menggunakan masa cubaan semula jika dibekalkan. Tukar melepasi profil API yang kurang alat tugas telah digunakan. Penyedia boleh menerima kandungan fail, output arahan dan [Konteks Konversasi](rotation.md#apa-yang-ejen-seterusnya-terima). Kandungan lampiran mentah dikecualikan daripada penghantaran API ini. [Ralat API](troubleshooting.md).
