# Özel API ve izinler

Aç **Ayarlar → Bağlantılar → Bağlantı ekle → Özel API**. Bilinen bir hizmet için, **Bulut sağlayıcısı** kullanın ve [katalog](catalog.md)'yi kontrol edin. Bir anahtar girmeden önce operatör ve alan adlarını doğrula. Hizmet sağlayıcısı istekler için ücret alabilir.

## Bağlantı için doldur

1. Tanılacak bir etiket seç. Sunucuya uygun API biçimini ayarlayınız.
2. Enter temel URL ile onun sürüm öneki. Uzantı, operasyon yolunu ekler. Tablo bir örnek alan kullanır.
3. Enter model ID'sini veya **Sağlayıcı modellerini yükle**'yi seçin. Anahtarı API anahtarı alanına koy. Kimlik bilgilerini ve sorgu parametrelerini URL'den uzak tut. Uzak sunucuların HTTPS gerektirir. Localhost, HTTP'yi anahtar olmadan kullanabilir.
4. Bağlantı kaydet ve özel veri olmadan kısa bir mesaj gönder. İlk talep model erişimini kontrol eder. Eğer model keşfi başarısız olursa, doğru model ID'sini elle deneyin.

Rotasyonu veya ajan izinlerini etkinleştirmek **Token cinsinden bağlam penceresi (isteğe bağlı)**'i ortaya çıkarır. Model sağlayıcısı tarafından belgelenen, 1,024'den 10,000,000'ye kadar olan tüm pencereyi kullan. Bilinmiyorsa boş bırak. Bu ayarlama hizmete [Konuşma Tarihi](rotation.md) yardımcı olur.

| Düzenle | Temel | Sonuç yolu |
| --- | --- | --- |
| OpenAI Sohbet tamamlandı | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Cevaplar | `https://example.com/v1` | `/v1/responses` |
| Antropolojik Mesajlar | `https://example.com/v1` | `/v1/messages` |

## Sadece ihtiyacınız olan erişimi ver

Yeni bağlantılar mesaj sohbeti olarak başlar. Bağlantı üzerinde **… → İzinler** inceleyin. Eski profiller önceki bağışları koruyabiliyorlar.

![Demo profili, komutların engellendiği dönme ve proje dosyalarına izin verir](../../product/connections/vscode-permissions.png)

| İzin | Ne değişti? |
| --- | --- |
| **Otomatik geçiş** | Bu profil başka bir hesabın görevini devam ettirebilir. Sohbet veya grupta da [geçiş](rotation.md)'i etkinleştir |
| **Proje dosyaları** | Araçları destekleyen bir model, sohbetin erişim seviyesindeki dosyalarla çalışabilir |
| **Komut çalıştırma** | Sağlayıcı, bireysel onay sonrasında komuta çıkışını alabilir. Komutlar dosyaları doğrudan erişilebilir |

Sadece okuma modunda başlat. Agent'e örnek bir dizindeki dosyaları listelemesini ve README başlığını tanımlamasını isteyin. Cevapları editörle karşılaştır. İş alanının yazma erişimi ile bir dosya oluşturabilir veya okuduğu bir dosyada eşsiz bir geçiş değiştirebilir.

Dosya araçları göreceli yolları, mevcut dizinleri ve UTF-8 dosyaları 128 KiB'ye kadar gerektirir. Gizli yol ve simgesel bağlantılar dışarıda bırakılır. Komutlar proje kökünde sınırlı bir çıkışla 60 saniyeye kadar çalışır. Bir dönüş, 40 model talebine ve 80 araç çağrısına izin verir. Her komut tam erişimde bile doğrulama gerektirir.

HTTP 429'den sonra hizmet, eğer sağlanmışsa tekrar deneme zamanı kullanır. Değiştirme, görevin daha önce kullandığı araçlardan yoksun olan API profillerini atlatır. Sunucu dosya içeriklerini, komut çıkışını ve [Konuşma içeriği](rotation.md#bir-sonraki-ajan-ne-alır)'i alabilir. Ham bağlantı içerikleri bu API aktarımından dışarı çıkarılır. [API hataları](troubleshooting.md).
