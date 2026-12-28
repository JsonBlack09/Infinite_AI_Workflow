# Penyelesaian Masalah

Buka bahagian semasa sembang. Semak status, akaun dan tindakan terakhir yang selesai. Dalam VS Code buka **Paparan → Output → Infinite AI Workflow**. Sebelum cuba semula arahan, semak kesan pada fail atau log.

## Masalah sambungan dan jawapan

| Gejala | Semak dan langkah seterusnya |
| --- | --- |
| Tiada bahagian **Kumpulan** | Semak versi anda dan [kemaskini sambungan](start.md) |
| Arahan hilang atau servis gagal dimulakan | Semak profil aktif, folder dipercayai, platform VSIX dan log permulaan. Simpan kerja sebelum memulakan semula semua tetingkap |
| Model hilang | Semak status sambungan, log masuk dan akses model dalam profil ini. Untuk pelayan setempat semak [port dan penemuan](connections.md) |
| Log masuk memerlukan tetingkap setempat | Dengan SSH, WSL atau kontena, guna tetingkap setempat VS Code untuk log masuk pelayar |
| Aset bolehlaksana hilang | Semak [program nama](reference.md) dan PATH hos sambungan. Mulakan semula editor selepas pemasangan |
| Model menjawab tanpa melihat projek | Semak folder, mod sembang, [Keizinan](api.md) dan sokongan alat model |
| HTTP 401 atau 403 | Semak log masuk, kunci dan akses ke model spesifik itu |
| HTTP 404 | Semak asas URL, prefiks versi dan protokol. Hindari menambah laluan operasi dua kali. Enter ID model manual jika penemuan gagal |
| HTTP 429 | Semak masa set semula, akaun yang layak lain dan hadkan tindakan. Sembang teks biasa sahaja tidak membenarkan putaran |

## Tiada penukar akaun

1. Semak bahawa strategi diaktifkan dan tiada peratusan bajet aktif. Untuk akaun API semak putaran dan akses ke alat yang digunakan sebelumnya.
2. Sahkan semua ahli kumpulan yang layak berada pada had. Akaun sibuk dan masalah log masuk mempunyai penyelesaian yang berbeza.
3. Semak [arah berkongsi](sharing.md). Lihat semula tindakan kumpulan yang meminta, kemudian strategi kumpulan pemilik dan tetapan berkongsi. Memilih satu sumber tertentu menyimpan sempadan itu.
4. Jika kuota kembali semasa akaun lain bekerja, biarkan tugas semasa selesai. Semak akaun mana yang akan menerima permintaan seterusnya.

## Sembang terhenti atau hilang

Semak [Giliran](queue.md), edit terbuka, [soalan](questions.md), keizinan, bajet dan [keadaan henti](autopilot.md). Untuk **Penghantaran tidak disahkan** baca sejarah dahulu. Untuk sembang hilang, semak profil, ruangkerja, penapis, senarai **Setempat** atau **Awan** dan bahagian yang terkotak. Tinggalkan pangkalan data tidak rosak.

## Laporkan masalah

Dalam [Laporan pepijat](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), masukkan OS dan arsitektur, IDE dan versi sambungan, kaedah pemasangan, jenis sambungan, langkah, hasil dijangka dan sebenar. Lampirkan ekstrak log yang dicuci tanpa perincian akaun, kod, URL log masuk atau kekunci.

[Laporkan kelemahan secara peribadi](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Perbincangan](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Sokongan penulis melalui Tribute](https://web.tribute.tg/d/Xmp). Donasi adalah pilihan dan tidak menyediakan lesen organisasi.
