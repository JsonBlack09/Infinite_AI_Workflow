# Sohbet geçmişi ve bağlam

## Konuşmayı bul

Başlık veya talep ile **Oturuş Yöneticisi** ara. **Aktif sohbetler** çalışma ve bekleme görevlerini gösterir. **Taslak** gönderilmemiş mesajları bulur. Başlıklar yerel olarak ilk anlamlı talepte bulunur. **Adı Değiştir** tüm zinciri değiştirir. **Başlık Yeniden Oluştur** modeli kotasız yeniden inşa eder. Konuşmaları düzenlemek için dizinleri kullanın ve üzerinde çalışanları seçmek için [hesap grupları](groups.md).

**Yerel** kurulu ajanların görevlerini ve yerel sunucu sohbetlerini gösterir. **Bulut** dış API'leri, VS Code modelleri ve mevcut Claude Code geçmişini gösterir. Listeleri değiştirmek proje dosyalarını yüklemez. Uygun bir Claude Code uzantısı ile, sadece okuma erişimi için bulut tarihini yenileyin. Pencere kapanana kadar bellekte kalır.

## Soru tekrar kullan

Bir ajan veya modelin sohbetindeki mesaj kutusuna tıklayın.

1. Son gönderdiğiniz mesajı hatırlatmak için **↑**'e basın. Daha geri gitmek için tekrar basın.
2. İleri gitmek için **↓**'e basın. En yeni uyardan sonra bir kez daha basıldığında taslağınız ve işaretleyici konumunuz geri getirilir.
3. Soruları tekrar göndermek için, gerektiğinde düzenle ve **Enter**'e basın. Okların hiçbir mesajı yoktur. Orijinal konuşmada kalır.

Çok satırlı bir mesajda, **↑** ilk satırdaki bir uyarı hatırlatır ve **↓** son satırda ileriye doğru hareket eder. Bu pencereye uyum sağlayacak şekilde sarkan çizgileri içerir. Diğer yerlerde ok işareti hareket ettirir.

Her sohbetin kendi tarihi var. Kaydedilmiş mesajlar, aynı görevin daha önceki bölümleri de dahil olmak üzere yeniden başlatmadan sonra da mevcut kalırlar. Geri çağırma sadece metni geri getirir. İstediğiniz dosyaları tekrar ekleyin. Gönderilmemiş taslaklar, sekme açıkken bellekte yaşarlar.

## Önceki bölümü tekrarla

![Örnek, dörtüncü bölümü gösteren üç önceki sohbetin üstünde](../../../media/marketplace-chat-tree.png)

Üç defa değiştirdikten sonra dördüncü bölüm üstte. Üç önceki sohbet, en yenisi ilk olarak aşağıda görüntülenir. Araştırma çökmüş parçalar buldu. Geri dönmek için önceki bir bölümün alt kısmındaki **Mevcut sohbeti aç**'i seçin. Onların yaptıklarını karşılaştır. [istatistikler](usage.md).

Uzun cevaplarda, tamamını okumak için üstte sabitlenmiş isteği tıklayın. Sağdaki okların istekler arasında hareket etmesini sağlar. Sandık, on yüklü talepte arama ile bir liste açar. Kod bloku veya tabloyu kendi başına kopyala, veya tüm Markdown mesajı için cevabın altındaki **Metin kopyala**'i kullan.

## Bağlamla yeni sohbet

İstenilen satırda **⋯ → Bağlamla yeni sohbet** seçin. Daha önceki bölümü açmadan seçebilirsin.

![VS Code'de sohbet satırı menüsü](../../product/vscode-chat-context.png)

Yeni sekmedeki sohbet bağlamını ve açık bir sohbetten taslak metin kopyasını gözden geçirin. İstenmeyen detayları kaldır, dizini, izinleri ve hesabı kontrol et ve bağlantıları tekrar ekle. Model mesajı gönderdiğinizde alacaktır. Farklı sohbet, orijinal kuyruk ve iş ağaçları olmadan başlar. Pencereyi yeniden yüklemeden önce önemli taslakları kopyala.

Taslak konuşmacılar ve mesaj düzenini koruyor. Eğer "ikinci seçenek" görürseniz, önceki cevabın seçenek listesini içerdiğini kontrol edin. Uzun bir tartışma için [özet ve son değişimler](rotation.md) inceleyin.

## Bir parça veya zincir sil

[Konuşmayı ihraç et](transfer.md) ve önce yararlı iş ağacı düzenlemelerini kaydet. Mevcut sohbette, **⋯ → Sil** parça sayısını gösterir. Tüm parçaları silme, küçültülmüş sohbetleri de içerir. Daha önceki bir satırı silmek sadece o kısmı etkiler. İtiraf etmeden önce sayıyı kontrol et.
