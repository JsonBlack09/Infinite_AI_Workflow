# Hesap grupları

Bir hesap grubu, bir görevi kimlerin yürütebileceğini belirler. Bir sohbet dizini sohbetleri organize eder. Bir grubu bir dizine tanımlayabilirsiniz. Tam bir örnek için [6 ve 10 hesapları olan iki grup](sharing.md)'e bakınız.

## Bir grup oluştur ve seç

1. Aç **Ayarlar → Bağlantılar**. Hesapları etkinleştir, girişi tamamla ve katılımcı API profillerinde [Otomatik geçiş](api.md)'e izin ver.
2. **Ayarlar → Gruplar → Yeni grup** seçin. 60 karaktere kadar eşsiz bir isim seçin. İsimler büyük-küçük ayrımı yapmaz.
3. Üyeleri **Hesaplar** sekmesine ekle. Her hesap en fazla bir gruba aittir. Bir üyeyi yeniden düzenlemek veya gruplar arasında taşımak için **…** kullanın.
4. **Dönme** altında, limitte alınacak strateji ve eylemleri belirleyin. **Grupları kaydet** seçin.
5. Bir sonraki talebiniz için hesabınızı seçmek için hesap seçicisinde **Grup adı**'e tıklayın. Soldaki simge grubun stratejisini değiştirir. Göndermeden önce ismi kontrol et. Bir sohbet dizini oluştururken veya ismini değiştirirken bir grubu da tanımlayabilirsiniz. **Grup kısıtlaması yok** bu görevi kaldırır.

![Hesaplar sekmesi altı üye ve her satırda bir menü gösterir](../../product/vscode-groups-members-0928.png)

## Limitte başka bir grup seç

![Geliştirme grubu liste düzeni kullanır ve çeviri grubuna geçiş yapabilir](../../product/vscode-groups-simple-0928.png)

Ekran görüntüsü belli bir hedefi gösteriyor. Tüm paylaşım gruplarına izin vermek için, her grupta son seçeneği seçin.

## Üye nasıl seçilir?

Şimdi başlayan hesaplar öncelikli. Bu kişilerden, hizmet en az meşgul olanları tercih ediyor. Strateji bağları koparıyor.

| Strateji | Sonuç |
| --- | --- |
| **Haftalık kotanın geri kalanının çoğu** | Geri kalan haftada en yüksek yüzde kazanır. Eşit okuma liste sırasına göredir |
| **Liste düzeniyle** | Grup üyelerinin sırasını takip eder |
| **Kapalı** | Otomatik geçiş etkinleştirildi. Grup ayrıca diğer gruplara da aday vermeyi bıraktı. |

Yeni bir sohbette, **Otomatik** uygun sağlayıcılar arasından seçebilir. Bir model seçimi sağlayıcıyı kısıtlayabilir. **Gruplanmamış** yanındaki simge aynı zamanda **Otomatik**'yi de kontrol eder. Üyeleriyle başlamak için açıkça bir grup seç.

## Grup sayısını oku

![İki hesapta dört görevle 0.9.31'de örnek kota tahmini](../../product/vscode-account-tasks-0931.png)

**2/6** altı grup üyesinden ikisinin mevcut olduğu anlamına gelir. Mor insan simgesinin yanındaki **2** her ikisinin de meşgul olduğu anlamına gelir. Tabloda, E toplam dört görev için **▶ 3** ve F **▶ 1** gösterir.

- **Kullanabilir** meşgul üyeler dahil olmak üzere, mevcut sınır olmadan rotasyona uygun bağlantılı grup üyelerini sayar. Diğer gruplardan borçlanan hesaplar dışarıda bırakılır.
- **insan simgesi** her meşgul hesabı bir kez saymaktadır.
- A **mavi** onay bekleyen görevler dahil olmak üzere bir hesap için görev sayısını gösterir. İkon ve sayı hesap boş olduğunda ortadan kaybolur.
- **Özgür** aktif görevi olmayan mevcut üyeleri saymaktadır.

Uzun isimler ellipsis ile sona erer. Grup üzerindeki işareti, tam adını, kotalarını, geri yükleme zamanlarını ve aktif sohbetleri görmek için kullanın. Herkes meşgul olduğunda, [gelişmiş ayarlamalar](#gelişmiş-ayarlamalar) bir sonraki görevin ne zaman başlayacağını belirler.

## Hesapları sıralamak ve taşımak

Hesap seçicisini açın ve **grup adının üzerine geçin**. Adına tıklayarak sohbet için grup seçer. Klavye ile, gruba odaklanın ve sütun başlıklarına ulaşmak için **Tab** tuşuna basın.

Tablo grup listesinin sağında veya sağdan sola bir düzenlemede solda açılır. Dar paneller, menünün üstünde veya altındaki tabloyu tutar. Grupları karşılaştırmak için isimler arasında hareket et. Hesapları sıralamak veya taşımak için, doğrudan tabloya gidin. Yolda başka grupların adlarını da görebilirsin.

![Grup listesinin sağında hesap tablosu ile 0.9.32'de örnek kota tahmini](../../product/vscode-group-side-0932.png)

- **Geri Yükle** bilinen en erken gelecek geri yüklemeyi ilk sıralar. İki limite ulaşan bir hesap, her ikisini de beklemek zorunda kalabilir. Hafta günü yerel saatten önce görünür. Tam tarih için zamanın üzerine geçin.
- **Hesap**, **Plan**, **5h**, **Hafta** veya **Geri Yükle**'e tıklayın. Sıralamayı tersine çevirmek için tekrar tıklayın. Eksik değerler çizgiler olarak görüntülenir ve sonunda kalır.
- Sıralama sadece görüntüyü etkiler. **Ayarlar → Gruplar → Hesaplar** altında dönme sırasını değiştir.

Diğer gruplar için tam adres ve mevcut sayıları görmek için **sağlayıcı simgesinin sol tarafındaki dizin**'e tıklayın. Bir hedef seç, **Gruplanmamış** veya **Grup Yarat**. Değişiklik derhal kaydediliyor ve hesap hedef listesinin sonuna katılıyor. Çalışan bir görev devam eder ve sohbet seçilen grubu tutar.

Masa daha sonraki hamleler için açık kalır. Seçeneğin açık olduğu sürece, **Geri Al** son hareketli hesabı orijinal konuma geri getirir. Hedef listesini, sonra tabloyu, sonra seçiciyi kapatmak için **Esc**'e basın.

![Bir hesap başka bir gruba taşınma örneği](../../product/vscode-group-move-0929.png)

Bu örnek tahminde, demo bağlantıları sadece geri yükleme zamanlarını rapor eder. Plan ve kota yüzdeleri bilinmiyor. Hareketten sonra, geri al düğmesi adresin yanında görüntülenir.

![Geri al önceki konumda](../../product/vscode-group-undo-0929.png)

## Grup sınırlarına ulaştığında

Değişim etkinleştirildiğinde, seçilen eylem tüm uygun üyeler bir limite ulaştığında uygulanır. Boş bir grup, bir giriş hatası veya tüm üyelerin yalnızca meşgul olması bir geçiş tetiklemez.

| Aksiyon | Hizmetin nereye baktığına bak. |
| --- | --- |
| **Geri yüklemeyi bekle** | Geri yüklemeden sonraki orijinal grup |
| **Gruplanmamış bir hesap kullan** | Seçilen bir hesap ya da Gruplanmamış strateji seçimi |
| **Başka bir grup kullan** | Bir grup veya paylaşmaya izin veren tüm gruplar |
| **Herhangi bir mevcut hesap kullan** | Gruplar ve gruplanmamış hesaplar paylaşılır |

Her kaynak kendi stratejisini kullanarak bir aday sunuyor. Birden fazla aday kayıt yaptırdığında, orijinal grup onları yük ve kendi stratejisi ile karşılaştırır. Tek bir kaynak adı vermişseniz, arama bu seçenek içinde kalır, mevcut olmasa bile. Paylaşmayı etkinleştirmeden önce [başka bir sağlayıcıya gidebilir.](rotation.md)'i inceleyin.

## Gelişmiş ayarlamalar

Yeni gruplar **Gelişmiş ayarlamalar** kapalı olarak başlar. Paylaşma, çoklu görevler ve paralel yürütme izin verilmektedir. Grup kendi çalışmalarının öncelikli olmadığını söylüyor. Bu geçiş varlığından önce kaydedilen gruplar, ileri düzenlemeler ile kısıtlamalarını korurlar. Kapatmak normal kurallar uygulanır. Bunu tekrar etkinleştirmek kaydedilmiş seçimlerinizi geri getirir.

![Çeviri grubu paylaşım ve paralel görevlere izin verir ve kendi isteğine öncelik verir](../../product/vscode-groups-advanced-0928.png)

Grup **Hesap sahibidir.**'i kontrol edin. Üyeleri diğer gruplara sunmayı durdurmak için **Diğer grupların bu grubun hesaplarını kullanmalarına izin ver**'i temizleyin. Paylaşma etkinleştirildiğinde, **Bu grubun görevlerini önceliklendir** sahibinden bekleyen çalışmalara öncelik verir. Çalışan görevler devam ediyor.

| Tek hesapta birden fazla göreve izin ver | Görevlerin paralel olarak çalışmasına izin ver | Tüm uygun üyeler meşgul olduğunda |
| --- | --- | --- |
| Kapalı | Gizli | Bir hesap tanımlamadan boş bir hesap için bekle |
| Etkinleştirildi | Kapalı | Belirli bir hesap boş olana kadar kuyruğa gir |
| Etkinleştirildi | Etkinleştirildi | Kota ve hizmet kapasitesi izin verirse başka bir görev başlat |

Paralel sohbetler aynı dosyaları düzenleyebilir. Farklı çalışma dizinleri kullanın veya ilgili değişiklikleri sırayla yürütün. [mesaj kuyruğu](queue.md) bir sohbet içindeki istekleri kontrol eder.

## Düzenle veya sil

Bir grubu silmeden önce sohbetleri ve klasörleri bağla. Silmeyi doğrulamak, formdaki diğer gruplara kaydetmemiş değişiklikleri bırakır. Bir bağlantıyı silmek aynı zamanda grubun hesabını da silmektedir. Boş gruplar ayarlarını korurlar ve [ihraç](transfer.md) sırasında atlatılar.
