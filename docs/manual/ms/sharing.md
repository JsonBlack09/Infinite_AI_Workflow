# Dua kumpulan dengan akaun 6 dan 10

Dua kumpulan boleh membantu satu sama lain tanpa langkah kebenaran tambahan. Dengan **Advanced settings** dimatikan, berkongsi sudah dibenarkan.

## Tetapkan akses sesama sendiri

Buka setiap kumpulan di bawah **Settings → Groups**. Semak tetapan ini pada tab **Rotation** dan simpan setiap kumpulan.

| Tetapan | Kumpulan A | Kumpulan B |
| --- | --- | --- |
| Ahli | A1…A6 | B1…B10 |
| Auto-switching | Most weekly quota left | Most weekly quota left |
| When the group reaches its limits | Use any available account | Use any available account |
| Advanced settings | Off | Off |

Pilih **A** dalam sembang. Asumsikan semua ahli telah log masuk, menyokong alat yang diperlukan tugas dan hanya akaun yang ada. Tinggalkan anggaran peratusan mingguan.

1. Selagi A mempunyai ahli yang layak dengan kuota, A menggunakan akaunnya sendiri. Lebih banyak kuota di B sendiri tidak akan memicu switch.
2. Sebaik sahaja semua enam akaun mencapai had mereka, B menawarkan ahli. Di antara akaun yang sibuk dengan bacaan, B memilih peratusan tertinggi kuota mingguan yang tinggal.
3. Walaupun semua sepuluh ahli sibuk, ahli yang sesuai dari B dengan kuota boleh mula tugas lain secara serentak, tertakluk kepada kapasiti perkhidmatan.
4. Jika kuota A diset semula pada tengah tugas, tugas berjalan tetap dengan B. Permintaan seterusnya boleh kembali ke A. Ini berfungsi dalam kedua-dua arah.

**Contoh yang berjaya.** Dengan beban sama dan tiada bacaan mingguan, pelayan ujian mengembalikan HTTP 429 untuk setiap ahli kumpulan asal. A1 → … → A6 → B1 · B1 → … → B10 → A1. Susunan sebenar berbeza dengan kebolehcapaian, beban dan bacaan kuota.

## Ubah satu arah

Tindakan pada had mengawal ke mana kerja kumpulan ini boleh pergi. Perkongsian mengawal sama ada kumpulan lain boleh menggunakan ahli kumpulan ini.

| Ubah dari seting awal | Bolehkah A menggunakan B? | Bolehkah B menggunakan A? |
| --- | --- | --- |
| Kekalkan tetapan awal | Ya | Ya |
| Tetapkan B ke **Wait for reset** | Ya | Tidak |
| Aktifkan tetapan lanjut dalam B dan lumpuhkan berkongsi di sana | Tidak | Ya |
| Tetapkan kedua-duanya ke **Wait for reset** | Tidak | Tidak |

Jadual ini menganggap strategi aktif dalam kedua-dua kumpulan. Memilih **Off** di bawah **Auto-switching** dalam B menghentikan B daripada menawarkan calon dan daripada beralih secara automatik ke A.

## Hadkan skop

- **Hanya A dan B.** Pilihan luas boleh termasuk kumpulan ketiga masa depan atau akaun tak dikumpulkan. Tetapkan **Use another group** pada setiap dan pilih yang lain mengikut nama.
- **Hanya kerja kumpulan ini.** Pilih **Wait for reset** dan lumpuhkan berkongsi dalam tetapan lanjut. Tanggungjawab kumpulan tertentu ini kepada sembang. **Auto** mempunyai skop yang lebih luas.
- **Berkongsi, satu tugas pada satu masa.** Dalam kumpulan pemilikan, izinkan tugas berbilang dan kosongkan pilihan serentak bersarang. Kosongkan kedua-duanya jika anda juga ingin mengelakkan mentakrifkan tugas menunggu ke akaun tertentu.

## Jika sembang sedang menunggu

Semak [Pemilihan Akaun](groups.md) dan [Status Queue](queue.md). Akaun sibuk, log masuk gagal dan keizinan alat hilang adalah isu yang berbeza. Jika semua kuota yang layak telah habis, semak [auto resume](rotation.md). Ringkasan kerja awak boleh sampai kepada pembekal lain.
