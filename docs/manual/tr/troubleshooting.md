# Sorun Çözme

Sohbetin mevcut kısmını aç. Durumu, hesabı ve son tamamlanan eylemi kontrol et. VS Code'de **Görüntü → Çıktı → Infinite AI Workflow**'yi açın. Bir komutu tekrar denemeden önce, etkilerini dosya veya log'da kontrol edin.

## Bağlantı ve cevap sorunları

| Semptomlar | Kontrol et ve bir sonraki adım |
| --- | --- |
| **Gruplar** bölümü yok | Sürümünü kontrol et ve [uzantıyı güncelle](start.md) |
| Komut eksik ya da hizmet başlatılamadı | Aktif profili, güvenilir klasörü, VSIX platformunu ve başlatma log'unu kontrol et. Tüm pencereleri yeniden başlatmadan önce çalışmayı kaydet |
| Model eksik | Bu profilde bağlantı durumunu, girişi ve model erişimini kontrol et. Yerel sunucu için kontrol [Liman ve keşif](connections.md) |
| Giriş yerel bir pencere gerektirir | SSH, WSL veya konteynerlerle, tarayıcı girişi için yerel bir VS Code penceresi kullan |
| Agent yürütülen kayıp | [program adı](reference.md) ve uzantının host PATH'ini kontrol edin. Kurulumdan sonra düzenleyiciyi yeniden başlat |
| Model projeyi görmeden cevap veriyor | Dizini, sohbet modunu, [Dosya izinleri](api.md) ve model araç desteğini kontrol et |
| HTTP 401 veya 403 | Giriş, anahtar ve belirli modelin erişimini kontrol et |
| HTTP 404 | Temel URL, sürüm öneki ve protokolü kontrol edin. İşlem yolunu iki kez eklemekten kaçının. Enter keşif başarısız olursa el model ID |
| HTTP 429 | Geri yükleme zamanı, diğer uygun hesaplar ve sınırlama eylemlerini kontrol et. Sadece sade metin sohbet döndürmeyi etkinleştirmez |

## Hesap değiştirme yok

1. Stratejin etkinleştirilmiş ve yüzde bütçesinin aktif olmadığından emin olun. API hesapları için, önceden kullanılan araçlara rotasyon ve erişimi kontrol edin.
2. Tüm uygun grup üyelerinin limitte olduğunu kontrol edin. Meşgul hesaplar ve giriş sorunları farklı çözümlere sahiptir.
3. [paylaşım yönleri](sharing.md)'i kontrol et. İsteyen grubun eylemlerini, sonra sahip grubun stratejisini ve paylaşım ayarlarını gözden geçirin. Belirli bir kaynak seçmek bu sınırı koruyor.
4. Eğer quota başka bir hesap çalıştığı sırada geri gelirse, mevcut görevin bitmesine izin ver. Hangi hesabın bir sonraki talebi aldığını kontrol et.

## Bir sohbet kesildi veya kaybolduName

[Kuyruk](queue.md), açık düzenlemeler, [sorular](questions.md), izinler, bütçe ve [durdur koşulları](autopilot.md)'ü kontrol edin. **Teslimat doğrulanmadı** için önce geçmişi oku. Kayıp bir sohbet için profil, çalışma alanları, filtreler, **Yerel** veya **Bulut** listesi ve küçültülmüş bölümleri kontrol edin. Veritabanı'nı bozulmadan bırak.

## Bir sorunu rapor et

Bir [hata raporu](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml)'de, OS ve mimari, IDE ve uzantısı sürümleri, kurulum yöntemi, bağlantı türü, adımlar, beklenen ve gerçek sonuçları içermektedir. Hesap detayları, kod, giriş URL'leri veya anahtarları olmadan temizlenmiş bir log kısmını ekleyin.

[Güvenlik açığı özel olarak raporla](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Tartışmalar](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Yazarı Tribute ile destekleyin](https://web.tribute.tg/d/Xmp). Bağış seçeneklidir ve bir organizasyon lisansı sağlamaz.
