# Proje dosyalarıyla çalışma

## Dizini ve modeli seç

Yeni sohbet düğmesinin yanındaki dizin kontrolünü kullanın. Boş bir dizin, alt dizin veya Git checkout'ta başla. Uzantı seçtiğiniz alt dizini koruyor ve depo yaratmayı size bırakıyor. Yeni bir sohbet için bir klasör seçin. İşe başladıktan sonra, dizinleri değiştirmek ayrı bir sekme açar ve orijinal görev ve taslağı bozulmadan bırakır.

Yapılabilir bir model ve destekleniyorsa mantık seviyesini seçin. Sağlayıcı seçimleri farklı olabilir. Model değiştirdikten sonra mantıkları tekrar kontrol edin. Desteklenen bir sohbette, `/status` yürütme yapılandırmasını gösterir.

## Erişimi seç

| Mod | Uygun |
| --- | --- |
| **Salt okunur** | Kod ve plan değişikliklerini keşfetme |
| **Çalışma alanı** | Proje düzenlemeleri inceleme için izin isteğiyle |
| **Tam erişim** | Proje dışındaki komut veya dosyaları gerektiren güvenilir görevler. Normal sorular atlatılabilir |

Yerel bir Codex veya Claude Code sohbette, yazıcının yanındaki erişim kontrolünü kullanın veya `/permissions read-only`, `/permissions write` veya `/permissions full-access` giriniz. Bir çalışma sırasında erişimi değiştirmek, mevcut adımı kesecek ve görevi yeni izinlerle devam ettirecek. Daha önceki eylemler geçerliliğini koruyor. Başlamada kota kullanılabilir.

API profilleri [ek izinler](api.md)'ye sahiptir. ACP ile kurulu program erişimi kontrol eder. Otomatik pilot sadece gerçekten sohbete ulaşan talepleri yönetir.

## Doğrulanabilir bir sonuçla örnek düzeltme

1. Beklenen değişiklikleri kaydetmek için test kontrolünde `git status --short` kullanın. **Salt okunur** ile başla.
2. Sor “CSV ihracat fonksiyonunu bul. Ürün adı içindeki bir virgül için ne olduğunu açıklayın ve minimal bir test önerin. "Projede yol ve fonksiyonu doğrulayın.
3. Planı gözden geçir ve **Çalışma alanı**'e geçin. `Coffee, whole bean` ile bir gerileme testi, bir tekrarlama ve bir düzeltme isteyin. Önerilen test komutu ayrı ayrı incelenmelidir.
4. `/diff` veya editörün Git görüntüsünü kullanın. CSV'in analizinin virgül içeren tek bir alan ürettiğini ve mevcut testlerin geçerli olduğunu kontrol edin. Değişen dosyaları ilk adımla karşılaştır.

Tek bir kontrolde bağımlı düzenlemeler için [chat queue](queue.md) kullanın. Bağımsız çalışmalar için ayrı çalışma dizinleri seç. Daha eski bir görevi silmeden önce ihtiyacınız olan çalışma ağacı değişikliklerini kaydet.
