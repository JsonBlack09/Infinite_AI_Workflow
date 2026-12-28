# Dotazy a schválení

Otázka objasňuje vaše pokyny. Schválení uděluje přístup ke konkrétní akci. Před udělením přístupu zkontrolujte provoz, pracovní složku a soubory.

## Odpověď na otázku

V lokálních chatech Codex a Claude Code se formulář zobrazí nad komponujícím. Otevřená otázka přidá **?** vedle chatu a ponechá ho v **Aktivní chaty**. Odpovědět na běžné textové otázky v chatu.

## Přechod mezi otázkami

Formulář zobrazuje jednu otázku najednou.

![Otázka 1 nebo 2 s navigací, tlačítky pro sbalení a zastavení](../../product/vscode-question-first-0933.png)

1. **1/2** znamená otázku jedna ze dvou. Pomocí šipky doprava si přečtete další otázku bez odpovědi. Jděte zpět s šipkou doleva.
2. Výběrem jedné možnosti se přejdete na další nezodpovězenou otázku. Pro vícenásobné volby nebo vlastní text použijte **Další**. Enter v textovém poli aktivuje aktuální tlačítko. Shift+Enter vloží řádek.
3. Vraťte se k přeskočené povinné otázce, zkontrolujte své odpovědi a odešlete formulář.
4. Použijte **×** nebo Esc uvnitř formuláře pro zastavení úkolu. Hlavní koncept chatu zůstane na svém místě.

![Otázka 2 nebo 2 se ptá na název souboru a obsahuje tlačítko pro odeslání](../../product/vscode-question-second-0933.png)

## Sbalte požadavek

Vyberte šipku nahoru vedle **×**. Na jednom řádku se zobrazí **Čekám na odpověď** nebo **Čekání na schválení**. Chat si můžete přečíst, zatímco agent čeká. Pokud se chcete vrátit na stejnou stránku s nedotčeným textem a výběrem, vyberte šipku dolů.

![Sbalená otázka názvu souboru na stránce 2 z 2](../../product/vscode-question-folded-0933.png)

Můžete také sbalit žádosti o schválení, formuláře MCP a výzvy agenta ACP. Tlačítko **×** stále zastaví úlohu, když je požadavek sbalen.

**Odeslat** odpovídá na aktuální požadavek. Zavřením formuláře zastavíte celý úkol v daném chatu, včetně dalších čekajících požadavků. Fronta čeká na vás, abyste ji obnovili. Ostatní chaty pokračují nezávisle. Dřívější sestavení mohla pokračovat v práci poté, co jste zavřeli otázku.

Když je požádán o spuštění příkazu, změnu souboru nebo použití nástroje, **Zamítnout** tuto akci odmítne. Křížek **Stop run** zastaví celý úkol. Změny, které již byly provedeny, zůstanou na disku.

## Odpovědi v chatu

![Dvě odpovědi ukazují formát CSV a zvolený název souboru](../../product/vscode-question-answers.png)

Odeslání formuláře zanechá zprávu v chatu. U každé otázky se zobrazí vybrané možnosti nebo zadaný text. Rozbalte otázku pomocí šipky a zobrazte si její původní možnosti a popisy. Odpovědi můžete zkopírovat.

Znovu otevření chatu také zobrazí odpovědi uložené v předchozích verzích. Pokud starší verze zkrátila dlouhou odpověď, je k dispozici pouze uložená část. Soukromá pole a neodeslané koncepty zůstávají mimo tuto zprávu. Odpovědi na otázky připojené ke zprávě se stále zobrazují jako běžné zprávy chatu.

## Aplikace a MCP formuláře

Když Codex nabídne připojení k aplikaci, zkontrolujte vybraný účet a požadovaný přístup. U formuláře MCP zkontrolujte název serveru a pole. **Odeslat** odešle vaše odpovědi. **Zamítnout** odmítne požadavek. Zavření formuláře MCP nebo poslední záložky chatu s tímto formulářem zastaví úlohu. Tajemství nesdělujte. Před kliknutím na odkaz zkontrolujte cíl.

ACP Formuláře s pevnými volbami nebo více polí vyžadují váš vstup. Automatické odpovědi mohou vyplnit jedno volné textové pole. Pokud formulář zmizí dříve, než můžete odpovědět, zaškrtněte [Nastavení autopilota](autopilot.md).
