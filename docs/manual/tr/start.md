# Kurulum ve ilk sohbet

## VS Code

1. VS Code 1.99 veya daha sonra, **Uzantılar**'ü açın ve [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)'ü **Darklight** ile bulun. `Darklight.octoai-infinite` için ara ve **Kurul** seçin.
2. El ile kurulum için, **VSIX**'i [Yayınlanmalar](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest)'den Windows, Linux veya macOS için ve eşleşen x64 veya ARM64 mimarisini indirin. **Uzantılar → … → VSIX'ten Kurulum...**'i seçin ve dosyayı seçin.
3. Bilidiğiniz güvenilir bir klasörü açın. Aktivite Çubuğu' nda ahtapot simgesini seçin veya Komut Paleti' nde **Infinite AI Workflow: Sohbeti aç**' i çalıştırın.
4. Arayüz İngilizce başlar. Mesaj kutusunun yanındaki küre veya **☰ → Open Settings → General → Interface language**'i kullanın. Düzenleyiciye eşleşmek için **Follow VS Code** seçin. Komut Paleti her zaman editör dilini izler.

## JetBrains

IDE sürümü 2026.1 veya daha sonraki bir sürümde, **Settings → Plugins → Marketplace** açın, [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) bul ve **Install** seçin. 2024.3'den el ile kurulum için, platformunuz için JetBrains eklenti ZIP'ini indirin. **Settings → Plugins → ⚙ → Install Plugin from Disk…**'de bozulmadan arşivi seç.

Sorun çıkarsa yeniden başlat. Güvenilir bir yerel projeyi açın ve **View → Tool Windows → Infinite AI Workflow → New chat** seçin. Ayarlamalar ve lisans yönetimi için araç penceresinin eylemlerini kullanın.

## Göndermeden önce

Kullanımını doğrula. VS Code'de **Infinite AI Workflow: License** (`octoaiInfinite.license`)'yi çalıştır. Seçim yerel olarak depolanıyor. Bireysel kullanıcılar projeyi ücretsiz olarak kullanabilirler, ticari müşteri çalışmaları da dahil. Örgütler, kendi adına çalışmak için ücretli bir lisansa ihtiyaç duyarlar. [proje şartı](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) veya [lisans iste](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml)'ye bakınız.

1. **☰ → Ayarları aç → Bağlantılar → Bağlantı ekle** ve [Model veya ajan seç](connections.md)'yi açın.
2. **Yeni sohbet** veya **Kaydet ve sohbete başla** seçin. İlk ajanınızı çalıştırmak için **Salt okunur** seçin ve dizini kontrol edin.
3. Sorun "Bir sipariş raporu için iki alan öner." Cevaptan sonra sor "Bu alanları bir CSV başlığında kullan." Aynı isimlerin geri geldiğini kontrol edin. Bu test özel veri veya dosya erişimine ihtiyaç duymaz.
4. Listeden konuşmayı yeniden açın. İki mesajı kontrol et, bağlantı adı ve modeli. Eğer cevap eksikse, [sorun çözme](troubleshooting.md)'e bakınız.

![Örnek görev, sohbet geçmişi ve incelenmek üzere değişiklikler VS Code](../../../media/marketplace-workbench.png)

## Yenileme

Önce aktif çalışmayı bitir. 0.7.x'den yükselttiğinizde, eski uzantıyı etkisiz hale getirin, verilerini koruyun ve tüm VS Code pencerelerini yeniden başlatın. Eski kurulumu silmeden önce geçmişi ve hesapları kontrol edin. [Ayarları ihraç et](transfer.md) giriş verilerini dışarıda bırakır.
