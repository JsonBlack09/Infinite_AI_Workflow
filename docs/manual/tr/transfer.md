# İhracat, ithalat ve gizlilik

## Doğru dosyayı seçin

| Gol | Aksiyon | Dışarı çıkarıldı |
| --- | --- | --- |
| Hesapları ve tercihleri taşı | İhraç ve ithalat `.octoai` veya JSON | Konuşmalar, tokenler, parolalar ve API anahtarları |
| Okunabilir bir sohbet tut | Konuşmaları Markdown veya JSON'e ihraç et | Eklentin içeriği ve araç logları |
| Güncellemeden önce girişi koru | Farklı bir korunmuş yedekleme yapın ve geri yüklemeyi test edin | Şifre ile korunan ayarların ihracatları bile giriş verilerini dışarıda bırakır |

## Seçenekler

1. Güvenilir bir çalışma alanında, **☰ → Ayarları aç → İhraç Et**'i açın. Kontroller başlıkta, dar panellerde ok olarak görüntülenir.
2. Hesapları, sağlayıcı ve model varsayımları, otomatik devam ve istediğiniz herhangi bir Otopilot profilini seçin. Özel bilgiler için etiketleri ve talimatları inceleyin.
3. Şifre ile korunan bir `.octoai` dosyasını seçiniz. Şifreyi ayrı tut. Okunabilir JSON sadece içeriğe erişimi kontrol ettiğinizde uygundur.
4. Hedef üzerinde **İthalat** seçin ve eklemeleri ve değişiklikleri gözden geçirin. Mevcut hesaplar düzen ve ayarlarını korurlar. Yeni Otopilot profilleri bu çalışma alanında engellenmiş olarak görünmektedir.
5. Her yeni hesap için **Bağlantılar → Oturum aç**'i açın. Model API ayarlarında protokol, son nokta, model ve anahtarı tekrar gir. İzinleri gözden geçirin ve orijinal kurulum hala mevcutken bir [short test](start.md) çalıştırın.

## Hesap gruplarını taşı

Her grubun her üyesini seç. Eğer A B'yi kullanırsa, B'nin tümünü de dahil et. Parçalı ve boş gruplar atlatılacaktır. Model ayarlarını yalnızca ihraç etmek grupları dışarıda bırakır. İhracat, adı, kimliği veya üyeliği kaydedilmiş bir grupla çelişen grupları atlatır. Etkinliği sınırda kontrol edin ve grupları sohbet dizinlerine yeniden atandırın.

## Bir konuşmayı kaydet

Sohbet satırında **⋯ → Sohbet İhraç Et…**'i seçin. Bir parçasını ya da bütün zinciri seç. Dosya, istekler, cevaplar, zaman damgaları ve bağlantı isimlerini içerir. Sohbet JSON ayar olarak ithal edilemez. Dosya paylaşmadan önce özel veri ve kodları kaldır.

## Verilerin yaşadığı yer

Hizmet, sohbet veritabanında kapsadığı son mesajın [önceki mesajların özeti](rotation.md) ve ID'sini depolar. Ayarları ihraç etmek her ikisini de dışarıda bırakır.

Metin bağlantıları sizin VS Code profilinize aittir. Anahtarları ve tarayıcı kimlikleri SecretStorage'ı kullanıyor. Metin ve ACP geçmişi çalışma alanına bağlıdır. Hizmet yerel SQLite'de konuşmalar, kuyruklar ve istatistikleri depolar. Giriş, sistem kimlik deposuna ve ayrı CLI profillerine bağlı olabilir. Bellekte taslak görüntü kapatılınca kaybolabilir.

Üst düzey bir güncelleme sırasında girişi korumak için, hesap listesi, bağlantı politikaları ve her giriş yöntemine uygun kimlik doğrulama malzemesini ayrı ayrı yedekleyin. Yedeklemeyi koru, konuşmaları dışla ve çalışma profilinin dışındaki geri yüklemeyi test et. Doğrulama başarısız olursa orijinal kurulumu bozulmadan tut. İptal edilen oturumlar yeni bir giriş gerektirebilir.
