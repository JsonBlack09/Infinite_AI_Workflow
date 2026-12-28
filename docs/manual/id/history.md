# Sejarah dan konteks obrolan

## Cari percakapan

Cari **Manajer Sesi** berdasarkan judul atau permintaan. **Percakapan aktif** menunjukkan tugas kerja dan menunggu. **Draf** menemukan pesan yang belum dikirim. Judul berasal dari permintaan yang berarti pertama secara lokal. **Ubah nama** mengubah seluruh rantai. **Buat judul baru** membangun kembali nama tanpa kuota model. Gunakan folder untuk mengatur obrolan dan [grup akun](groups.md) untuk memilih siapa yang bekerja padanya.

**Lokal** menunjukkan tugas agen yang terinstal dan obrolan server lokal. **Cloud** menunjukkan API eksternal, VS Code model dan tersedia Claude Code sejarah. Mengganti daftar tidak mengunggah berkas proyek. Dengan ekstensi Claude Code yang kompatibel, refresh sejarah awannya untuk akses hanya baca. Hal ini tetap di memori sampai jendela ditutup.

## Gunakan kembali prompt

Klik pada kotak pesan dari agen atau model chat.

1. Tekan **↑** untuk mengingatkan prompt terakhir yang dikirimkan. Tekan lagi untuk kembali ke belakang.
2. Tekan **↓** untuk maju. Satu tekan lagi setelah prompt terbaru akan mengembalikan draft dan posisi kursor.
3. Untuk mengirimkan prompt lagi, edit jika diperlukan dan tekan **Enter**. Anak panah tidak pernah mengirim pesan. Yang asli tetap dalam percakapan.

Dalam pesan multiline, **↑** mengingatkan sebuah prompt pada baris pertama dan **↓** bergerak maju pada baris terakhir. Ini termasuk garis yang melilit untuk cocok dengan jendela. Di tempat lain panah bergerak kursor.

Setiap chat memiliki sejarahnya sendiri. Prompt yang disimpan tetap tersedia setelah restart, termasuk yang dari bagian sebelumnya dari tugas yang sama. Recall hanya membawa kembali teks. Lampirkan berkas yang Anda butuhkan lagi. Draf yang belum dikirim hidup di memori saat tab terbuka.

## Lihat kembali bagian sebelumnya

![Contoh menunjukkan bagian empat di atas tiga obrolan sebelumnya](../../../media/marketplace-chat-tree.png)

Setelah tiga switch, bagian keempat berada di atas. Tiga percakapan sebelumnya muncul di bawah, yang terbaru pertama. Pencarian menemukan bagian yang runtuh. Pilih **Buka obrolan saat ini** di bawah bagian sebelumnya untuk kembali. Perbandingan mereka [statistik](usage.md).

Dalam jawaban panjang klik permintaan yang terpasang di atas untuk membacanya secara lengkap. Anak panah di kanan bergerak antara permintaan. Penghitung membuka daftar dengan pencarian dari sepuluh permintaan yang dimuat ke depan. Salin blok kode atau tabel sendiri, atau gunakan **Salin teks** di bawah jawaban untuk seluruh pesan Markdown.

## Chat baru dengan konteks

Pilih **⋯ → Chat baru dengan konteks** pada baris yang diinginkan. Kau bisa memilih bagian yang lebih awal tanpa membukanya.

![Menu baris obrolan di VS Code](../../product/vscode-chat-context.png)

Lihat konteks percakapan di tab baru dan salinan teks draft dari percakapan terbuka. Hapus rincian yang tidak diinginkan, periksa folder, izin dan akun, dan tambahkan lampiran lagi. Model menerima teks ketika Anda mengirimkannya. Chat terpisah dimulai tanpa baris tunggu dan worktrees asli. Salin draft penting sebelum memuat jendela.

Draf mempertahankan pembicara dan urutan pesan. Jika Anda melihat “pilihan kedua”, periksa apakah jawaban sebelumnya termasuk daftar pilihan. Untuk diskusi panjang, lihat [ringkasan dan pertukaran terbaru](rotation.md).

## Hapus bagian atau rantai

[Ekspor percakapan](transfer.md) dan simpan edit worktree yang berguna terlebih dahulu. Pada obrolan saat ini, **⋯ → Hapus** menunjukkan jumlah bagian. Menghapus semua bagian termasuk obrolan yang terkunci. Menghapus baris sebelumnya hanya mempengaruhi bagian itu. Periksa hitungannya sebelum mengkonfirmasi.
