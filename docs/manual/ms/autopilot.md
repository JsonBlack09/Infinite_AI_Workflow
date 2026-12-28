# Autopilot

Autopilot menghantar arahan kepada model yang dipilih mengikut peraturan anda. Ia tidak menggunakan model tambahan. Jalankan automatik menggunakan kuota pembekal.

## Cuba jalankan yang diawasi

1. Buka gear di sebelah **Autopilot** dalam sembang setempat baru. Ia bermula. Guna **?** untuk contoh.
2. Pilih profil sebelum menyunting prompt. **Pertanyaan sahaja** menjawab borang. **Mod otonom** juga meneruskan tugas. **Malam** hentikan jalankan baru pada masa setempat 08:00 seterusnya.
3. Kekalkan permintaan keizinan ditetapkan untuk bertanyakan anda. Untuk ujian pertama, benarkan dua jalanan automatik dan pilih untuk tunggu bila bantuan diperlukan. Lihat semula arahan yang dihantar dan bukan jawapan anda. Contohnya, "Guna format yang sudah ada dalam projek ini. Berhenti jika anda perlu akses ke sistem luaran."
4. **Simpan** meninggalkan kedudukan suis semasa tidak berubah. **Simpan dan aktifkan** menghidupkannya untuk sembang ini. Jika jawapan sudah lengkap, pilih **Teruskan sekarang**. Penghitung **1 / 2** bermakna satu jalankan automatik digunakan daripada dua.

## Tiga keputusan yang bebas

| Tetapan | Kesan |
| --- | --- |
| Jawapan automatik | Hantar arahan anda untuk membuka dan bentuk baru. Soalan teks biasa tetap dalam sembang |
| Permintaan keizinan | Tunggu anda, izinkan operasi boleh disahkan yang dipilih atau tolak permintaan |
| Auto lanjut | Hantar mesej lain selepas menjawab apabila keadaan dipilih benar |

Tindakan yang dipilih boleh merangkumi bacaan atau penyuntingan sekali-sekala fail projek sedia ada dengan laluan yang boleh disahkan. Arahan, laluan tersembunyi, pautan dan hak istimewa tambahan memerlukan keputusan anda. Peraturan ini juga terpakai kepada permintaan yang menunggu. Agen menyimpan tindakan yang telah dibenarkan oleh sembang.

## Bila ejen memulakan tindak balas baru

- **Pintar** menganggap `CONTINUE` dan langkah rancangan tak selesai.
- **Sampai selesai** berterusan sehingga `DONE`. Isyarat yang hilang boleh menyebabkan permintaan yang lebih lanjut.
- **Selepas setiap jawapan** boleh teruskan walaupun selepas `DONE`. Tugas berbaris gilir mengambil keutamaan apabila tugas semasa selesai.
- Untuk `BLOCKED`, pilih sama ada untuk menghantar arahan untuk cuba pendekatan lain atau tunggu jawapan anda. Semasa menunggu, Enter menghantar jawapan anda dengan segera.

Lengah sambungan default adalah sepuluh saat. Jawapan borang melepasi kelewatan. Perlindungan ulang kaji perubahan fail, hasil arahan, langkah rancangan dan teks jawapan. Ia boleh meminta pendekatan yang berbeza dan menghentikan percubaan berturut-turut tanpa kemajuan.

## Hentikan pelaksanaan

Tetapkan had jalankan keseluruhan, masa henti atau [anggaran](usage.md). Balasan yang sedang diproses boleh tamat selepas tarikh tamat. Kekalkan editor dan servis berjalan. Windows boleh menghalang tidur automatik semasa bekerja. Tidur manual atau menutup penutup boleh mengganggu kerja. Memulakan semula VS Code menghentikan ACP jalanan automatik.

Tutup suis untuk biarkan jawapan semasa berakhir. **Hentikan** mengganggu kerja, melumpuhkan Autopilot dan jeda baris gilir. Profil yang disimpan boleh digunakan semula dalam sembang lain dalam ruangkerja ini. Jauhi rahsia dari prompt kerana ia dihantar ke penyedia apabila peraturan diaktifkan.
