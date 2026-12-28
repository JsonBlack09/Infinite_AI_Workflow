# Dönüşüm ve görev devamlılığı

Bir hesap limitine ulaştığında, uzantısı otomatik olarak aynı veya başka bir sağlayıcıdan bir sonraki mevcut hesabı seçer ve aynı sekmede aynı görevi sürdürür. Bu, dönme etkinleştirilmesi ve uygun bir hedef gerektirir.

## Otomatik geçiş etkinleştir

1. Aç **Ayarlar → Bağlantılar**. En az iki uygun hesaba giriş yapın. API profilleri için **Otomatik geçiş**'yi etkinleştir ve görev için gerekli araçları sağla.
2. **Ayarlar → Gruplar** ve [hesapları bir gruba ekle](groups.md)'yi açın. **Dönme** altında, bir strateji seç ve limitte ne olacağına karar ver. Grubu kurtar.
3. Hesap seçicisinde, üyelerini önce kullanmak için grubun adını tıklayın. Strateji değiştirmek için adının yanındaki simgeyi kullanın. **Kapalı** geçişi engeller.
4. [bütçe](usage.md)'i kontrol et. Bir sembolik hedef değişimi sağlar. Haftalık yüzde bütçesi görevi tek bir hesaba bağlar.

## Stratejileri karşılaştır

Birinci hesabın geri kalan kotası yok. İkincisinin haftalık kotası 40% ve üçüncüsü 75%. Her ikisi de boş ve görevi destekler.

| Strateji | Sonraki hesap |
| --- | --- |
| **Liste düzeniyle** | İkinci hesap. Seçim listenin sonunda döndürülür |
| **Haftalık kotanın geri kalanının çoğu** | Üçüncü hesap. Bu yeni sohbetler için varsayılandır. Bağlar liste sırasına göre |

Haftalık okuma olmayan hesaplar ölçülen hesapların gerisinde yer alıyor. Okuma yoksa, liste sırası geçerli. İzleme ve strateji değişiklikleri cari hesabın açık kalmasını sağlar. Yeniden seçmek için **Otomatik**'i tekrar seçin. Değişim engellenmişse, **Otomatik** ilk mevcut hesapla başlar ve orada kalır.

## Son cevap kotayı tükettiğinde

Aynı sohbette takip mesajını gönder. Yasal bir hesap görevi üstlenir. Aksi takdirde **Kota bekleme**, bekleyen mesajın yanında görünecektir. İki kez göndermekten kaçının. Otomatik devam etmeye bağlı olarak, hizmet bilinen en erken geri yüklemeyi bekler. Yeniden başlatma zamanı olmadıkça, varsayılan tekrar denemeler aralığı on dakikadır. VS Code'de `octoaiInfinite.autoResumeOnLimitReset`'yi kontrol edin.

Geri yükleme zamanları için **Limitte**'i genişletin. Eğer kota mevcutsa, [araç erişimi](api.md) ve [meşgul hesaplar](queue.md)'yi kontrol edin. Sağlayıcı kotaları ve ücretleri hâlâ geçerlidir.

## Bir sonraki ajan ne alır?

Eğer çalışma hiç başlatılmamıştır, tam talebi tekrar denebilir. Sizin onayladığınız çalışmaya devam edilirken, ajan tekrar denemeden önce kesilmiş bir eylemin sonucunu kontrol etmesi istenir. Çalışan dizin ve kaydedilmiş düzenlemeler yerinde kalır. Kuyruktaki iş mevcut görevi bekler.

Bir sonraki hesap, son mesajlarınızı, cevaplarınızı, kararlarınızı, dosya yollarınızı, kodlarınızı ve kontrol sonuçlarınızı alabilir. Hizmet ham terminal logları ve gizli olarak işaretlenen form alanlarını dışlamaktadır.

**Çevirmeyi etkinleştirmeden önce**, her potansiyel sağlayıcının bu bilgiyi almasına izin ver. Alıcı, kod ve veri dahil olmak üzere sıradan mesajlara yapıştırılmış tüm konuşmayı alabilir. Göndermeden önce bağlamı kendiniz incelemek için, [Bağlamla yeni sohbet](history.md) kullanın.

## Konuşma hafızasının nasıl çalıştığını

Hesap değişiklikleri, herhangi bir iş vermeden önce tartışmaları koruyor. Örneğin, yardımcı iki gruplama yöntemi önerir. "İkincisi" diye cevap verir ve nedenini sorarsınız. Her iki seçenek, cevabınız ve soru birlikte hareket ediyor. Yardımcı soruya cevap vermek için çağrılmıştır. Bir öneri üzerine hareket etmek için sizin onayınız gerekiyor.

- **Son zamanlardaki değişimler.** Uzantı, yardımcı cevaplar ve formlara verilen kamuoyu cevapları dahil olmak üzere seçilen dal boyunca düzenli olarak kamu mesajlarını okur. Kısa bir konuşma tam anlamıyla seyahat eder. Daha önceki bir durgunluk, daha sonraki bir devam etme isteği öncesinde orijinal yerinde görünebilir.
- **Tarih** Uzun bir konuşmada bir cevaptan sonra aynı bağlantı alternatifleri, nedenleri, kararları ve düzeltmeleri özetleyebilir. Bu ayrı arka plan isteği tokenler tüketmektedir. Uzantı özeti ve son kapatılan mesajı yerel olarak depolar. Bir sonraki güncelleme bu özeti ve sonraki değişimleri kullanır.
- **İş durumu.** Araçlar çalıştığında, son çağrılar isimlerini ve başarılı olup olmadıklarını, başarısız olup olmadıklarını veya bilinmeyen bir sonucu içermektedir. Dosya değişiklikleri ve bitmeyen adımlar ayrı olarak görüntülenir. Etkinlikler olmadan bir tartışma çalışma bölümü yoktur.

**Bir devre değiştirme noktasında ne olur?**

Soru soru kalacaktır. Kısa bir "yap" sözcüğü, bahsettiği öneriyi takip eder. Halka açık sorular seçeneklerini sıraya koyar. Uzantısı, açık bir formda cevap vermenizi bekliyor. Eğer bir limit doğrulanmış son bir cevaptan sonra gelirse, hizmet bir sonraki mesajı bekler. Durdurulan iş durdurulan kalacaktır. İşi güvenilir bir şekilde durdurmak için dur düğmesini kullanın. Model, serbest biçim talimatlarını yorumlar.

Eğer bir sınır çalışmayı keserlerse, bir sonraki ajan önceki operasyonlar hakkında bilgi alır. İşlemi tekrarlamaktan önce belirsiz bir sonucu kontrol et. Tarihi mesajlar ve özetler tek başlarına eylemleri onaylamaz.

**Ne kadar uygun?**

Hizmet metin büyüklüğünü tahmin eder ve tarih ve talep için alıcının bağlam penceresinin 60%'ine kadar izin verir. Bu, talimatlar, araçlar ve cevap için boşluk bırakır. [özel API](api.md) için pencereyi belirtebilirsiniz. Bilinmeyen pencereler varsayılan olarak API ve yerel modeller için 8,192 tokenlerinin tahminine veya diğer bağlantılar için 32,768'e sahiptir. Taslak açtıktan sonra modeli değiştirmek eski metni tekrar kısaltabilir. Konuşmadaki son talep tamamlanmış olarak kalır.

Ani bir limitte, hizmet kaydedilmiş özeti ve uygun olan birçok sonraki değişimi kullanır. Özetleme olmadan, yakın tarihli değişimleri destekliyor. Çok uzun bir mesaj, sonuna kadar kısaltılmış olabilir. [yeni sohbet taslağı](history.md)'de önemli detayları gözden geçirin. Açtığında model çağırmıyor.

Hizmet yerel bir host oturumundaki cevaplar arasında bir özet talep eder. Bir sembolik bütçe ile, geri kalan ödeneği kontrol eder ve sağlayıcı tarafından bildirilen kullanım kayıtlarını kaydeder. Haftalık yüzde sınırları, parasal sınırlar ve izole çalışma süreleri bu arka plan isteğini engeller. Hizmet bir özet hazırlamak için hesapları değiştirmez.
