# Putaran dan kesinambungan tugas

Apabila akaun mencapai hadnya, sambungan secara automatik memilih akaun yang ada seterusnya dari penyedia yang sama atau lain dan meneruskan tugas yang sama dalam tab yang sama. Ini memerlukan putaran untuk diaktifkan dan destinasi yang layak.

## Aktifkan penukaran automatik

1. Buka **Tetapan → Sambungan**. Log masuk ke sekurang-kurangnya dua akaun yang layak. Untuk profil API benarkan **Putaran automatik** dan beri alat yang diperlukan untuk tugas.
2. Buka **Tetapan → Kumpulan** dan [tambah akaun ke kumpulan](groups.md). Di bawah **Putaran**, pilih strategi dan tentukan apa yang berlaku pada had. Selamatkan kumpulan.
3. Dalam pemilih akaun, klik nama kumpulan untuk menggunakan ahlinya terlebih dahulu. Guna ikon di sebelah nama untuk menukar strategi. **Tidak aktif** melumpuhkan pertukaran.
4. Periksa [anggaran](usage.md). Sasaran token membenarkan pertukaran. Peratusan bajet mingguan mengikat tugas ke satu akaun.

## Bandingkan strategi

Akaun pertama sudah sampai hadnya. Yang kedua mempunyai kuota mingguan 40% yang tinggal dan yang ketiga mempunyai 75%. Kedua-duanya tidak aktif dan menyokong tugas.

| Strategi | Akaun seterusnya |
| --- | --- |
| **Dalam tertib senarai** | Akaun kedua. Pemilihan berputar pada hujung senarai |
| **Kuota mingguan tertinggi yang tinggal** | Akaun ketiga. Ini adalah piawai bagi sembang baru. Ikatan ikut tertib senarai |

Akaun tanpa bacaan mingguan diletakkan di belakang yang diukur. Tanpa bacaan, susunan senarai akan digunakan. Perubahan strategi dan pelaksanaan tetapkan akaun semasa. Pilih **Auto** lagi untuk memilih semula. Dengan pertukaran dilumpuhkan, **Auto** bermula dengan akaun yang ada pertama dan kekal di situ.

## Bila jawapan terakhir menggunakan kuota

Hantar tindak balas dalam sembang yang sama. Akaun yang layak mengambil alih. Jika tidak, **Menunggu untuk kuota** muncul di samping mesej menunggu. Jangan hantar dua kali. Dengan auto teruskan diaktifkan, servis menunggu untuk set semula terdahulu yang diketahui. Tanpa masa set semula, selang cubaan semula default adalah sepuluh minit. Dalam VS Code semak `octoaiInfinite.autoResumeOnLimitReset`.

Kembangkan **Pada had** untuk masa reset. Jika kuota ada, semak [akses alat](api.md) dan [akaun sibuk](queue.md). Kuota dan caj penyedia masih terpakai.

## Apa yang ejen seterusnya terima

Jika kerja tidak pernah bermula, permintaan penuh boleh dicuba semula. Apabila meneruskan kerja yang anda benarkan, ejen diminta untuk memeriksa hasil tindakan terganggu sebelum cuba lagi. Folder kerja dan penyuntingan yang disimpan tetap pada tempatnya. Kerja berbaris gilir menunggu tugas semasa.

Akaun seterusnya boleh menerima mesej baru-baru ini, jawapan, keputusan, laluan fail, kod dan hasil semak anda. Servis ini mengecualikan log terminal mentah dan medan borang yang ditanda rahsia.

**Sebelum memungkinkan putaran**, pastikan setiap pembekal yang berpotensi boleh menerima maklumat itu. Penerima boleh mendapatkan keseluruhan perbualan, termasuk kod dan data yang dilekatkan ke dalam mesej biasa. Untuk semak konteks sendiri sebelum menghantar, gunakan [Sembang baharu dengan konteks](history.md).

## Bagaimana memori perbualan berfungsi

Perubahan akaun menyimpan perbincangan sebelum anda menamakan sebarang kerja. Sebagai contoh, pembantu mengesyorkan dua kaedah pengumpulan. Anda menjawab "yang kedua" dan bertanya mengapa. Kedua-dua pilihan, jawapan anda dan soalan bergerak bersama-sama. Pembantu diminta untuk menjawab soalan. Bertindak atas cadangan memerlukan persetujuan anda.

- **Pertukaran baru-baru ini.** Sambungan membaca mesej awam mengikut urutan di sepanjang cabang yang dipilih, termasuk jawapan pembantu dan jawapan awam kepada borang. Perbualan singkat akan membawa kebahagiaan. Jeda terdahulu mungkin muncul di tempat asalnya sebelum permintaan untuk meneruskan kemudian.
- **Sejarah** Selepas jawapan dalam perbualan panjang sambungan yang sama boleh ringkasan alternatif, sebab, keputusan dan pembetulan. Permintaan latar belakang terpisah ini menggunakan token. Sambungan menyimpan ringkasan dan mesej tertutup terakhirnya secara setempat. Kemas kini seterusnya menggunakan ringkasan itu dan pertukaran seterusnya.
- **Keadaan kerja.** Bila alat berjalan, panggilan baru-baru ini termasuk nama mereka dan sama ada mereka berjaya, gagal atau mempunyai hasil yang tidak diketahui. Perubahan fail dan langkah tidak selesai muncul secara berasingan. Perbincangan tanpa tindakan tidak mempunyai bahagian kerja.

**Apa yang berlaku pada suis**

Soalan tetap soalan. Sebuah "lakukan" pendek mengikuti cadangan yang ia merujuk kepada. Soalan bentuk awam menyimpan pilihan mereka dalam urutan. Sambungan menunggu anda untuk menjawab borang terbuka. Jika had tiba selepas jawapan akhir yang disahkan, servis menunggu mesej seterusnya. Kerja yang ditangguhkan tetap ditangguhkan. Guna butang henti untuk menghentikan kerja dengan selamat. Model ini mentafsirkan arahan bentuk bebas.

Jika had mengganggu kerja, ejen seterusnya menerima maklumat mengenai operasi terdahulu. Semak hasil yang tidak pasti sebelum mengulangi operasi. Mesej sejarah dan ringkasan sahaja tidak membenarkan tindakan.

**Berapa banyak yang sesuai**

Servis ini memperkirakan saiz teks dan membenarkan sehingga 60% bagi tetingkap konteks penerima untuk sejarah dan permintaan. Ini meninggalkan ruang untuk arahan, alat dan jawapan. Anda boleh nyatakan tetingkap untuk [biasa API](api.md). Tetingkap tidak diketahui piawai kepada anggaran token 8,192 untuk API dan model setempat atau 32,768 untuk sambungan lain. Mengubah model selepas membuka draf mungkin akan memperpendek teks lama lagi. Permintaan di hujung tetap tidak berubah.

Pada had tiba-tiba, perkhidmatan menggunakan ringkasan yang disimpan dan banyak pertukaran seterusnya yang sesuai. Tanpa ringkasan, ia lebih suka pertukaran baru-baru ini. Mesej yang sangat panjang boleh dipotong ke penghujungnya. Lihat semula perincian penting dalam [Draf Sembang Baru](history.md). Membukanya tidak memanggil model.

Servis meminta ringkasan antara jawapan dalam sesi hos setempat. Dengan anggaran token, ia memeriksa kenaikan yang tinggal dan rekod penggunaan dilaporkan oleh pembekal. Had peratusan mingguan, had wang dan masa berjalan terisolasi melumpuhkan permintaan latar belakang ini. Servis tidak menukar akaun untuk menyediakan ringkasan.
