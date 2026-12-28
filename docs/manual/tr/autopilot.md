# Otopilot

Otopilot, kurallarınıza göre seçilen model için talimatlar gönderir. Ek bir model kullanmaz. Otomatik çalışmalar sağlayıcı kotasını tüketiyor.

## Denetim altında bir koşu deneyin

1. Yeni yerel bir sohbette **Otomatik pilot** yanındaki tekerleği açın. Başlıyor. Örnekler için **?** kullanın.
2. Düzenleme sorusuna cevap vermeden önce bir profil seçiniz. **Sadece sorular.** formları cevaplıyor. **Özerk** de görevi devam ettirir. **Gece** yeni çalışmaları bir sonraki 08:00 yerel saatte durdurur.
3. İzin taleplerini size sorması için ayarlanmış tut. İlk test için, iki otomatik çalışmaya izin ver ve yardıma ihtiyaç duyulduğunda beklemeyi seç. Cevap vermek yerine gönderilen talimatı gözden geçirin. Örneğin, "Bu projede mevcut olan biçimi kullan. Dış sistemlere erişime ihtiyacın varsa dur.
4. **Kaydet** mevcut anahtar pozisyonunu değişmeden bırakır. **Kaydet ve etkinleştir** bu sohbet için onu etkinleştirir. Eğer cevap çoktan tamamlanmışsa, **Şimdi devam et.**'i seçin. **1 / 2**'in bir sayıcısı ikiden bir kullanılan bir otomatik yürütme anlamına gelir.

## Üç bağımsız karar

| Ayarlama | Etki |
| --- | --- |
| Otomatik cevaplar | Açık ve yeni formlar için talimatlarınızı gönderir. Normal metin soruları sohbette kalıyor |
| İzin talepleri | Sizin için bekle, seçilen doğrulanabilir işlemlere izin ver veya istekleri reddedin |
| Otomatik devam | Seçilmiş koşulun gerçek olduğunda cevap verildikten sonra başka bir mesaj gönder |

Seçilmiş eylemler, doğrulanabilir yollarla mevcut proje dosyalarının tek seferde okunmasını veya düzenlemesini kapsayabilir. Komutlar, gizli yollar, bağlantılar ve ek ayrıcalıklar sizin kararınıza bağlı. Bu kural bekleyen taleplerde de geçerli. Agent, sohbet tarafından zaten izin verilen eylemleri tutar.

## Bir tur daha başladığında

- **Zeki.** `CONTINUE` ve tamamlanmamış plan adımlarını düşünür.
- **Bittiğinde** `DONE`'ye kadar devam eder. Kayıp sinyaller daha fazla talebi tetikleyebilir.
- **Her cevaptan sonra** `DONE`'den sonra bile devam edebilir. Kuyruktaki bir görev, mevcut görevin bittiği zaman öncelik kazanır.
- `BLOCKED` için, farklı bir yaklaşım denemek için talimat gönderip göndermeyip göndermeyip gönderip göndermeyerek veya cevabınızı bekleyerek gönderip beklemeyerek seç. Beklerken, Enter cevabınızı derhal gönderir.

Varsayılan devam gecikmesi on saniyedir. Form cevapları gecikmeyi atlatır. Tekrar koruma dosya değişiklikleri, komut sonuçları, plan adımlarını ve cevap metnini kontrol eder. Farklı bir yaklaşım isteyebiliyor ve ilerleme kaydetmeyen sürekli girişimleri durdurabiliyor.

## Koşmayı durdur.

Toplam bir çalışma limiti, bir durma zamanı veya bir [bütçe](usage.md) belirleyin. Çalışma halinde olan bir cevap, son tarihten sonra sona erebilir. Editörü ve hizmeti çalıştır. Windows çalışma sırasında otomatik uykuyu engelleyebilir. El uyku veya kapağı kapatma çalışmayı kesebilir. VS Code'i yeniden başlatmak ACP otomatik çalışmalarını durdurur.

Mevcut cevabın bitmesine izin vermek için bu anahtarı kapatın. **Durdur** çalışmayı keserler, Otopilotu etkisiz hale getirir ve kuyruğu durdurur. Kaydedilen profiller bu çalışma alanının diğer sohbetlerinde tekrar kullanılabilir. Bir kural ateşlendiğinde sağlayıcıya gönderildiği için, gizli bilgileri mesajlardan uzak tutun.
