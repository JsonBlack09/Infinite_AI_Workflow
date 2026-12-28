# 6 ve 10 hesapları olan iki grup

İki grup birbirlerine ekstra izin adımları olmadan yardım edebilir. **Gelişmiş ayarlamalar** kapalı ise paylaşım zaten izin verilmiştir.

## Karşılıklı erişimi ayarlayınız

Her grubu **Ayarlar → Gruplar** altında açın. Bu ayarları **Dönme** sekmesi üzerinde kontrol edin ve her grubu kaydedin.

| Ayarlama | Grup A | Grup B |
| --- | --- | --- |
| Üyeler | A1…A6 | B1…B10 |
| Otomatik geçiş | Haftalık kotanın geri kalanının çoğu | Haftalık kotanın geri kalanının çoğu |
| Grup sınırlarına ulaştığında | Herhangi bir mevcut hesap kullan | Herhangi bir mevcut hesap kullan |
| Gelişmiş ayarlamalar | Kapalı | Kapalı |

Sohbette **A**'i seçin. Varsayalım ki tüm üyeler giriş yapmış, görevin ihtiyacı olan araçları desteklemiş ve mevcut tek hesaplar olmuştur. Haftalık yüzde bütçesini kapatın.

1. A'nın kotalı bir üyesi olduğu sürece, A kendi hesaplarını kullanır. B'de daha fazla kota sadece bir geçiş tetiklemez.
2. Altı hesap da limitlerine ulaştığında, B üyelik teklif eder. Okumalarıyla eşit derecede meşgul olan hesaplar arasında, B haftalık kotanın geri kalan yüzdesinin en yüksekini seçer.
3. On üyenin hepsi meşgul olsa bile, B'nin kotalı uygun bir üyesi, hizmet kapasitesine bağlı olarak paralel olarak başka bir göreve başlayabilir.
4. Eğer A'nın kotası görevin ortasında yeniden başlatılıyorsa, yürüyen görev B'de kalır. Bir sonraki talep A'ya geri dönebilir. Bu iki yönde de işe yarar.

**İşe yarayan bir örnek.** Eşit yük ve haftalık okuma olmasaydı, bir test sunucusu orijinal grubun her üyesi için HTTP 429 geri döndü. A1 → … → A6 → B1 · B1 → … → B10 → A1. Gerçek sıralama, mevcutluk, yük ve kota okumalarıyla değişir.

## Bir yön değiştir

Limitte yapılan eylem bu grubun çalışmasının nereye gideceğini kontrol eder. Paylaşma, diğer grupların bu grubun üyelerini kullanıp kullanmayacağını kontrol eder.

| Başlangıç ayarından değiştir | A B'yi kullanabilir mi? | B, A'yı kullanabilir mi? |
| --- | --- | --- |
| Başlangıç ayarlarını koru | Evet | Evet |
| B'yi **Geri yüklemeyi bekle**'e ayarla | Evet | Hayır. |
| B'de gelişmiş ayarları etkinleştir ve orada paylaşımı engelle | Hayır. | Evet |
| Her ikisini de **Geri yüklemeyi bekle**'e ayarla | Hayır. | Hayır. |

Bu tablo her iki grupta da aktif bir strateji varsayar. B'de **Otomatik geçiş** altında **Kapalı** seçmek B'yi bir aday sunmasından ve otomatik olarak A'ya geçmesinden durdurur.

## Kapsamı sınırla

- **Sadece A ve B.** Geniş seçenek gelecekteki üçüncü bir grup veya gruplanmamış hesapları içerebilir. Her birine **Başka bir grup kullan** koyun ve diğerini isimle seçin.
- **Sadece bu grubun işi.** **Geri yüklemeyi bekle** seçin ve gelişmiş ayarlarda paylaşımı engelleyin. Bu belirli grubu sohbete takdim et. **Otomatik** daha geniş bir kapsama sahiptir.
- **Bir görevi bir anda paylaş.** Sahip grupta, çoklu görevlere izin ver ve paralel yerleşik seçeneğini temizle. Eğer bekleyen bir görevin belirli bir hesaba atanmasını da önlemek istiyorsanız, her ikisini de temizleyin.

## Konuşma beklediyse

[hesap seçimi](groups.md) ve [Kuyruğu kapatın](queue.md)'yi kontrol edin. Meşgul bir hesap, başarısız bir giriş ve kayıp araç izinleri ayrı sorunlardır. Eğer tüm uygun kotalar tükenmişse, [otomatik devam et](rotation.md) işaretini işaretleyin. İşinizin özeti başka bir sağlayıcıya ulaşabilir.
