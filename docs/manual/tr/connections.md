# Bağlantılar ve Modeller

Aç **☰ → Ayarları aç → Bağlantılar → Bağlantı ekle**. Modelin ne göreceğine karar ver.

| Gol | Bağlantı | Kontrol et. |
| --- | --- | --- |
| Yapıştırılan kodu açıkla | Mesaj sohbet | Konuşmayı proje araçları olmadan gönderir |
| Bir hatayı bul ve düzelt | Kuruluşlu ajan veya [API profili](api.md) araçlarla | Çalışan dizin, model ve izinler |
| Kotraj sınırları içinde devam et | İki veya daha fazla uygun hesap | Dönme izni ve uyumlu araçlar her |
| Yerel bir ACP programı üzerinden çalış | ACP ajan | Uygulanabilir dosya editörün gözünde görünüyor ve giriş yapıldı |

![Dört bağlantı türü VS Code](../../product/connections/vscode-add.png)

## Yerel model

1. Ollama veya LM Studio'yu başlatın, bir model yükleyin ve API sunucusunu etkinleştirin.
2. Aç **Yerel model**. Uzantı, LM Studio için Ollama ve `http://127.0.0.1:1234/v1` için `http://127.0.0.1:11434/v1`'i kontrol eder.
3. Farklı bir port için, **Diğer yerel sunucu** seçin ve taban URL giriniz. Tespit edilmiş bir model seçiniz veya tam kimliğini girin.
4. Boş bir liste için, uzantının hostundan keşif testi yap. Ollama için PowerShell, aşağıdaki komutu çalıştırın.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Bir liste kimlik katalog erişimi doğrular. Sonuçları kontrol etmek için kısa bir sohbet mesajı gönder. LM Studio için yedek port `1234`.

## Editörün modelleri ve bulut hizmetleri

- **VS Code modeli bul** editörün sunduğu modelleri gösterir. Sağlayıcı uzantısını kontrol edin ve aynı profille giriş yapın.
- **OpenRouter** veya **Kucaklayan Yüz** için, yerel bir VS Code penceresinden tarayıcınız üzerinden giriş yapın. Gerekirse, kamu uygulaması ID'sini **Hugging Face · Gelişmiş** altında giriniz.
- **Bulut sağlayıcısı** altında, isim veya alan adı ile arayın. Farklı bir adres için, bir [özel API](api.md) ayarlayınız.

## Kurulan ajanlar

Codex veya Claude Code için, uygun programı yükleyin. **Yüklü ajan → Oturum aç** seçin, girişi tamamlayın ve hesap durumunu doğrulayın. VS Code'de, **Giriş bağlantısını kopyala** yanındaki Codex girişi aynı makinede bir tarayıcıyı seçmenize izin verir. Editörü açık bırak. Tekrar kopyalama, tamamlanana, iptal edilmesine veya sona ermesine kadar aynı bağlantıyı geri verir. Bu bağlantıyı gizli tut.

ACP sohbeti bir ajan programına bağlar. Düzenleyici terminalinden giriş yapın. Google Antigravity `agy acp --login`, Mistral Vibe `vibe` ve Kimi Code `kimi login` kullanır. [sohbet için yürütülenler](reference.md) giriş komutlarından farklı olabilir. PATH değiştikten sonra editörü yeniden başlat. Agent programı, araçlarını ve izinlerini kontrol eder.

## Bağlantı Yönetimi

Sohbet et etkinleştirilmiş bağlantıları gösterir. Yıldız sıklıkla model kullanıyor. Model ve mantık seviyesini her desteklenen ajan için ayrı ayrı kaydedebilirsiniz. Verici varsayımları için bu alanları boş bırakın.

Durdurma bağlantıyı gizler ve kimlik bilgileri ve geçmişini koruyor. **… → Hesap sil** seçmeden önce ismi kontrol edin. Bağlantılı bir metin bağlantısı için, metin bağlantısını korurken sadece sohbet moduna geri dönebilirsiniz. Dosya üzerinde çalışmadan önce [proje erişimi](work.md)'i inceleyin.
