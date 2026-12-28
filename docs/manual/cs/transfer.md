# Export, import a ochrana soukromí

## Vyberte správný soubor

| Goal | Akce | Vyloučeno |
| --- | --- | --- |
| Přesun účtů a předvoleb | Export a import `.octoai` nebo JSON | Chaty, tokeny, hesla a API klíče |
| Udržujte čitelnou konverzaci | Export chat do Markdown nebo JSON | Obsah přílohy a protokoly nástrojů |
| Zachovat přihlášení před aktualizací | Vytvoření samostatné chráněné zálohy a test obnovení | Dokonce i exporty nastavení chráněných heslem vylučují přihlašovací data |

## Přesunout předvolby

1. V důvěryhodném pracovním prostoru otevřete **☰ → Otevřete nastavení → Export dat**. Ovládací prvky se zobrazí v záhlaví jako šipky v úzkých panelech.
2. Vyberte účty, výchozí nastavení poskytovatele a modelu, automatické obnovení a libovolné profily Autopilotu, které chcete. Zkontrolujte štítky a pokyny pro soukromé informace.
3. Vyberte soubor chráněný heslem `.octoai`. Heslo uchovávejte odděleně. Čítatelné JSON je vhodné pouze tehdy, pokud kontrolujete přístup k obsahu.
4. Na cíli zvolte **Import dat** a zkontrolujte doplňky a změny. Existující účty si ponechají své pořadí a nastavení. Nové profily Autopilota se v tomto pracovním prostoru zobrazí jako zakázané.
5. Otevřete **Připojení → Přihlásit se** pro každý nový účet. Znovu zadejte protokol, koncový bod, model a klíč v nastavení Model API. Zkontrolujte oprávnění a spusťte [Krátký test](start.md), zatímco je původní instalace stále k dispozici.

## Přesun skupin účtů

Vyberte všechny členy každé skupiny. Pokud A používá B, zahrňte také všechno z B. Částečné a prázdné skupiny jsou přeskakovány. Exportováním pouze nastavení modelu vyloučíte skupiny. Import přeskočí skupiny, které jsou v konfliktu s uloženou skupinou podle názvu, ID nebo členství. Ověřte akci na limitu a znovu přiřaďte skupiny ke složkám chatu.

## Uložení konverzace

Vyberte **⋯ → Exportovat chat…** na řádku chatu. Vyberte si jednu část nebo celý řetěz. Soubor obsahuje požadavky, odpovědi, časová razítka a názvy příloh. Chat JSON nelze importovat jako nastavení. Před sdílením souboru odstraňte soukromá data a kód.

## Kde data žijí

Služba ukládá [shrnutí dřívějších zpráv](rotation.md) a ID poslední zprávy, kterou pokrývá, v databázi chatu. Exporty nastavení vylučují obojí.

Textové spojení patří k vašemu profilu VS Code. Jejich klíče a přihlašovací údaje prohlížeče používají SecretStorage. Text a historie ACP závisí na pracovní ploše. Služba ukládá konverzace, fronty a statistiky v místním SQLite. Přihlášení může záviset na systémovém úložišti přihlašovacích údajů a samostatných profilech CLI. Koncepty v paměti mohou zmizet při zavření zobrazení.

Chcete-li zachovat přihlášení během upgradu, zálohujte samostatně seznam účtů, zásady připojení a materiály pro ověřování vhodné pro každou metodu přihlášení. Chraňte zálohu, vyloučte konverzace a testujte obnovení mimo pracovní profil. Pokud ověření selže, ponechte původní instalaci neporušenou. Zrušené relace mohou vyžadovat nové přihlášení.
