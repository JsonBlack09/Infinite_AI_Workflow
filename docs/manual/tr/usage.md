# Kotular, bütçeler ve istatistikler

## Durdurulana kadar geçen zaman tahmini

Geri kalan beş saatlik ve haftalık kotaları görmek ve bilindiği zaman yeniden başlatma zamanlarını görmek için **Hesap & Kullanımı**'i açın. Karşılaştırmak için **Tüm hesaplar** kullanın. Hazır hesapların henüz okumaları olmamaktadır. Aynı sağlayıcı ve e-posta ile tekrarlanan girişler bir kez sayılır.

![Örnek tahmin ve geri kalan beş saatlik ve haftalık kotalar](../../../media/marketplace-account-quota.png)

Örnek, yalnızca bu hesap üzerinde 1 h 30 min ve 14 h 48 min'i, geçişle ilk durağa kadar tahmin eder. Yerel devam zamanı ve bir sonraki çalışma süresi için tahmini genişletin. Tahminler kullanıma göre değişir.

Rotasyon sağlayıcıları geçebilir. Tahmin, mevcut sağlayıcıdan ölçümleri kullanır. **Ölçülüyor** en az on dakika aktif ölçüm ve bir kota değişikliği gerektirir. Daha yararlı bir tahmin için 15–30 aktif dakikaya izin verin. Formu beklemek aktif çalışma sayılmaz.

## Bir görev bütçesi ayarla

Mesaj kutusunun yanındaki bütçe göstergesini aç. Hedef görevi ve takipleri kapsar. Kontroller cevap sınırlarında meydana gelir, böylece bir cevap hedef üzerinde sona erebilir. Gerçek ücretleri sınırlamak için sağlayıcı kontrollerini kullanın.

| Mod | Ne zaman kullanılır? |
| --- | --- |
| **Sınır yok** | El ile durdur. Sağlayıcı limitleri devam ediyor |
| Tokenler | Çok sayıda dönüş ve hesap değişimini takip et. Model API raporlanan giriş ve çıkış token sayılarını gerektirir |
| Haftalık yüzde | Tek bir hesap üzerindeki değişiklikleri değiştirmeden takip et |

Percentil hedefleri Codex için ChatGPT girişi ve raporlanan yedi günlük bir pencere ile mevcuttur. Beş saatlik pencere seçilemez.

35% kullanılarak başlayan, ek bir 5% kullanılarak 40% etrafında durma anlamına gelir. Bu hesaptaki diğer sohbetler aynı okumayı hareket ettirebilir. Devam etmeden önce bütçe ve kuyruğu kontrol edin.

## İstatistikleri okuyun

Aç **☰ → Ayarları aç → Genel**. Dil seçicisinin altındaki **Sohbet listesinde tokenları göster**'i etkinleştirin. Bu, aynı VS Code profilinde çalışma alanları arasındaki her sohbete uygulanır. Bir yükseltme sonrasında, kaydedilmiş bir tercihle açtığınız ilk çalışma alanı başlangıç değerini sağlar.

Bir sohbet adına sağ tıklayın ve **İstatistikler** seçin.

Detaylar için, bir sohbet veya **Tüm sohbet zinciri** seçin. Giriş ve çıkış tokenleri, ajan zamanı, mesajlar, araç çağrıları ve değiştirilmiş dosyaları mevcut olduğunda inceleyin. Toplam için zinciri küçültün veya parçaları karşılaştırmak için genişletin.

- **—** rapor yok, **≥** kısmi toplam ve **≈** tahmini zaman anlamına gelir.
- Giriş önceden önbelleklenmiş tokenleri içeriyor. Çıkış mantıksal tokenleri içerir. Alt toplamları iki kez eklemekten kaçının.
- Eski Codex sohbetler, model talebi olmadan eşleşen yerel bir raporu geri alabilir. Profil ve raporlar yoksa, uzantının konuşma uzunluğundan kullanımı geri alamaz.

Bir parça ile bütün görevi karşılaştırmak için [interaktif üç-chat örneği](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics)' i deneyin.
