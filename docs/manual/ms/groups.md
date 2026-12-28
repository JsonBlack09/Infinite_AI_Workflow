# Kumpulan Akaun

Kumpulan akaun menentukan siapa yang boleh menjalankan tugas. Folder sembang mengatur perbualan. Anda boleh tentukan kumpulan ke folder. Lihat [dua kumpulan dengan akaun 6 dan 10](sharing.md) untuk contoh lengkap.

## Cipta dan pilih kumpulan

1. Buka **Tetapan → Sambungan**. Benarkan akaun, selesaikan log masuk dan benarkan [Putaran automatik](api.md) pada profil API yang terlibat.
2. Pilih **Tetapan → Kumpulan → Kumpulan baru**. Pilih nama unik sehingga 60 aksara. Nama tidak sensitif huruf besar.
3. Tambah ahli pada tab **Akaun**. Setiap akaun tergolong dalam satu kumpulan. Guna **…** pada ahli untuk menyusun semula atau alih ia antara kumpulan.
4. Di bawah **Putaran**, tetapkan strategi dan tindakan untuk diambil pada had. Pilih **Simpan kumpulan**.
5. Klik **group name** pada pemilih akaun untuk memilihnya untuk permintaan seterusnya. Ikon di sebelah kiri mengubah strategi kumpulan. Semak nama sebelum menghantar. Anda juga boleh tentukan kumpulan bila mencipta atau menamakan semula folder sembang. **Tiada had kumpulan** membuang tugasan itu.

![Tab Akaun memaparkan enam ahli dan menu pada setiap baris](../../product/vscode-groups-members-0928.png)

## Pilih kumpulan lain pada had

![Kumpulan pembangunan menggunakan susunan senarai dan boleh beralih ke kumpulan terjemahan](../../product/vscode-groups-simple-0928.png)

Skrin tangkapan menunjukkan destinasi tertentu. Untuk membenarkan semua kumpulan berkongsi, pilih pilihan terakhir dalam setiap kumpulan.

## Bagaimana ahli dipilih

Akaun yang boleh dimulakan sekarang mengambil keutamaan. Daripada mereka, perkhidmatan lebih suka yang kurang sibuk. Strateginya merosakkan hubungan.

| Strategi | Hasil |
| --- | --- |
| **Kuota mingguan tertinggi yang tinggal** | Peratusan mingguan tertinggi yang tinggal menang. Bacaan yang sama ikut urutan senarai |
| **Dalam tertib senarai** | Ikut urutan ahli kumpulan |
| **Tidak aktif** | Lumpuhkan penukaran automatik. Kumpulan juga berhenti menawarkan calon kepada kumpulan lain |

Dalam sembang baru, **Auto** boleh memilih antara penyedia yang layak. Pemilihan model boleh membatasi pembekal. Ikon di sebelah **Tidak Dikumpulkan** juga mengawal **Auto**. Pilih kumpulan secara eksplisit untuk bermula dengan ahlinya.

## Membaca kiraan kumpulan

![Ramalan kuota sampel dalam 0.9.31 dengan empat tugas pada dua akaun](../../product/vscode-account-tasks-0931.png)

**2/6** bermakna dua daripada enam ahli kumpulan tersedia. **2** di sebelah ikon orang ungu bermakna kedua-duanya sibuk. Dalam jadual, E menunjukkan **▶ 3** dan F menunjukkan **▶ 1** untuk jumlah empat tugas.

- **Ada** mengira ahli kumpulan tersambung layak untuk putaran tanpa had semasa, termasuklah ahli sibuk. Akaun yang dipinjam dari kumpulan lain dikecualikan.
- **ikon orang** mengira setiap akaun sibuk sekali.
- A **biru** menunjukkan kiraan tugas bagi satu akaun, termasuk tugas menunggu kelulusan. Ikon dan kiraan hilang bila akaun tidak aktif.
- **Bebas** mengira ahli yang ada tanpa tugas aktif.

Nama panjang berakhir dengan elips. Tolak ke atas kumpulan untuk melihat nama penuh, kuota, masa set semula dan sembang aktif. Apabila semua orang sibuk, [Tetapan Lanjutan](#tetapan-lanjutan) tentukan bila tugas seterusnya boleh bermula.

## Mengisih dan memindahkan akaun

Buka pemilih akaun dan **togol di atas nama kumpulan**. Klik nama untuk memilih kumpulan untuk sembang. Dengan papan kekunci, fokuskan kumpulan dan tekan **Tab** untuk mencapai pengepala lajur.

Jadual dibuka di sebelah kanan senarai kumpulan, atau di sebelah kiri dalam rekabentuk kanan-ke-kiri. Panel sempit menyimpan jadual di atas atau di bawah menu. Alih antara nama untuk membandingkan kumpulan. Untuk isihan atau alih akaun, alih terus ke jadual. Awak boleh bertemu nama kumpulan lain di jalan.

![Ramalan kuota sampel dalam 0.9.32 dengan jadual akaun di sebelah kanan senarai kumpulan](../../product/vscode-group-side-0932.png)

- **Set semula** senaraikan reset terdahulu yang diketahui akan datang pertama. Akaun yang telah mencapai dua had mungkin perlu menunggu untuk kedua-duanya. Hari minggu muncul sebelum masa setempat. Tolak ke atas masa untuk tarikh penuh.
- Klik **Akaun**, **Jadual**, **5h**, **Minggu** atau **Set semula**. Klik lagi untuk membalikkan isihan. Nilai yang hilang muncul sebagai tanda kurung dan tinggal di hujung.
- Isihan hanya mempengaruhi paparan. Ubah tertib putaran di bawah **Tetapan → Kumpulan → Akaun**.

Klik **folder di sebelah kiri ikon pembekal** untuk melihat alamat penuh dan kiraan ketersediaan bagi kumpulan lain. Pilih destinasi, **Tidak Dikumpulkan** atau **Cipta kumpulan**. Perubahan disimpan dengan serta-merta dan akaun menyertai akhir senarai destinasi. Tugas berjalan berterusan dan sembang menyimpan kumpulan yang dipilih.

Meja tetap terbuka untuk pergerakan seterusnya. Semasa pemilih dibuka, **_Buat asal** mengembalikan akaun terakhir yang dipindah ke kedudukan asalnya. Tekan **Esc** untuk tutup senarai destinasi, kemudian jadual, kemudian pemilih.

![Contoh untuk memindahkan akaun ke kumpulan lain](../../product/vscode-group-move-0929.png)

Dalam ramalan contoh ini, sambungan demo hanya melaporkan masa reset. Pelan dan peratusan kuota tidak diketahui. Selepas pergerakan, butang batal muncul di sebelah alamat.

![Nyahcarakan mengembalikan kedudukan sebelumnya](../../product/vscode-group-undo-0929.png)

## Apabila kumpulan mencapai hadnya

Dengan pertukaran dibenarkan, tindakan dipilih akan dilaksanakan apabila semua ahli layak telah mencapai had. Kumpulan kosong, ralat log masuk atau semua ahli sibuk sendirian tidak akan memicu suis.

| Aksi | Di mana servis kelihatan |
| --- | --- |
| **Tunggu untuk reset** | Kumpulan asal selepas menetapkan semula |
| **Guna akaun tak dikumpulkan** | Akaun yang dipilih atau pilihan strategi Tidak Dikumpulkan |
| **Guna kumpulan lain** | Satu kumpulan tertentu atau semua kumpulan yang membenarkan berkongsi |
| **Gunakan akaun yang ada** | Berkongsi kumpulan dan akaun tak dikumpulkan |

Setiap sumber menawarkan calon menggunakan strateginya sendiri. Jika beberapa calon layak, kumpulan asal membandingkan mereka dengan beban dan strategi sendiri. Jika anda menamakan sumber tunggal, carian kekal dalam pilihan itu walaupun ia tidak tersedia. Ujian [apa yang boleh pergi ke penyedia lain](rotation.md) sebelum mengaktifkan berkongsi.

## Tetapan Lanjutan

Kumpulan baru bermula dengan **Tetapan Lanjutan** dimatikan. Perkongsian, tugas berbilang dan pelaksanaan serentak dibenarkan. Kerja kumpulan sendiri tidak mempunyai keutamaan. Kumpulan yang disimpan sebelum togol ini wujud menyimpan sekatan mereka dengan tetapan maju diaktifkan. Mematikannya akan melaksanakan peraturan biasa. Menyambung semula ia akan memadamkan pilihan yang disimpan.

![Kumpulan terjemahan membenarkan berkongsi dan tugas selari dan mengutamakan permintaannya sendiri](../../product/vscode-groups-advanced-0928.png)

Semak kumpulan **yang mempunyai akaun**. Kosongkan **Benarkan kumpulan lain untuk menggunakan akaun kumpulan ini** untuk berhenti menawarkan ahli kepada kumpulan lain. Dengan berkongsi dihidupkan, **Prioritikan tugas kumpulan ini** memberi keutamaan kepada kerja menunggu dari pemilik. Tugas berjalan teruskan.

| Benarkan tugas berbilang pada satu akaun | Benarkan tugas untuk berjalan serentak | Apabila semua ahli layak sibuk |
| --- | --- | --- |
| Mati | Tersembunyi | Tunggu untuk akaun bebas tanpa menetapkan satu |
| Di | Mati | Baris gilir pada akaun tertentu sehingga ia bebas |
| Di | Di | Mulakan tugas lain jika kuota dan kapasiti perkhidmatan membenarkan |

Sembang selari boleh menyunting fail yang sama. Guna folder kerja terpisah atau jalankan perubahan berkaitan mengikut urutan. [baris gilir mesej](queue.md) mengawal permintaan dalam satu sembang.

## Edit atau padam

Nyahpaut sembang dan folder sebelum memadam kumpulan. Mengesahkan penghapusan meninggalkan penyuntingan yang tidak disimpan kepada kumpulan lain dalam bentuk. Membuang sambungan juga membuang akaunnya dari kumpulan. Kumpulan kosong menyimpan tetapan mereka dan dilangkau semasa [eksport](transfer.md).
