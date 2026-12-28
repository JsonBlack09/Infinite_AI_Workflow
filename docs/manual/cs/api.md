# Custom API a oprávnění

Otevřete **Nastavení → Připojení → Přidat připojení → Vlastní API**. Pro známou službu použijte **Poskytovatel cloudu** a zaškrtněte [katalog](catalog.md). Před zadáním klíče ověřte operátora a doménu. Poskytovatel může za žádosti účtovat poplatek.

## Vyplňte připojení

1. Vyberte si rozpoznatelný štítek. Nastavte formát API tak, aby odpovídal serveru.
2. Enter základní URL s jeho předponou verze. Rozšíření přidá cestu operace. Tabulka používá ukázkové domény.
3. Enter ID modelu nebo zvolte **Modely poskytovatelů nákladu**. Vložte klíč do pole klíče API. Uchovávejte přihlašovací údaje a parametry dotazu mimo URL. Vzdálené servery vyžadují HTTPS. Localhost může používat HTTP bez klíče.
4. Uložte spojení a odešlete krátkou zprávu bez soukromých dat. První požadavek kontroluje přístup k modelu. Pokud se zjištění modelu nezdaří, zkuste přesné ID modelu zadat ručně.

Povolení rotace nebo oprávnění agenta odhalí **Kontextové okno v tokenech (volitelné)**. Použijte celé okno dokumentované poskytovatelem modelu, od tokenů 1,024 do 10,000,000. Pokud není známo, nechte prázdné. Toto nastavení pomáhá službě [odhadnout, kolik historie chatu se vejde](rotation.md).

| Formát | Základna | Výsledná cesta |
| --- | --- | --- |
| OpenAI Dokončování chatu | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Odpovědi na otázky | `https://example.com/v1` | `/v1/responses` |
| Anthropic Messages | `https://example.com/v1` | `/v1/messages` |

## Udělte pouze přístup, který potřebujete

Nové spojení začíná jako textový chat. Zkontrolujte **… → Oprávnění** na připojení. Starší profily si mohou ponechat předchozí granty.

![Demo profil umožňuje otáčení a projektování souborů s vypnutými příkazy](../../product/connections/vscode-permissions.png)

| Povolení | Co se změní |
| --- | --- |
| **Automatické střídání** | Tento profil může pokračovat v úkolu jiného účtu. Povolit [přepínání](rotation.md) v chatu nebo skupině také |
| **Soubory projektu** | Model, který podporuje nástroje, může pracovat se soubory v rámci úrovně přístupu chatu |
| **Spouštění příkazů** | Poskytovatel může přijímat výstup příkazů po individuálním schválení. Příkazy mohou přímo přistupovat k souborům |

Spusťte v režimu jen pro čtení. Požádejte agenta, aby uvedl soubory v ukázkové složce a identifikoval název README. Porovnejte odpověď s editorem. S oprávněním pro zápis do pracovního prostoru může vytvořit soubor nebo nahradit jedinečnou pasáž v souboru, který přečetl.

Souborové nástroje vyžadují relativní cesty, existující adresáře a UTF-8 soubory až do 128 KiB. Skryté cesty a symbolické odkazy jsou vyloučeny. Příkazy se spouštějí v kořenovém adresáři projektu až po dobu 60 sekund s omezeným výstupem. Jeden otáček umožňuje až 40 požadavků na model a 80 volání nástrojů. Každý příkaz vyžaduje potvrzení i s plným přístupem.

Po HTTP 429 služba použije čas opakování, pokud je zadán. Přepnutí přeskočí profily API, které postrádají nástroje, které úloha již použila. Provider může přijímat obsah souboru, výstup příkazu a [Kontext konverzace](rotation.md#co-obdrží-další-agent). Nezpracovaný obsah přílohy je z tohoto předání API vyloučen. [API chyby](troubleshooting.md).
