# Rotace a kontinuita úkolů

Když účet dosáhne svého limitu, rozšíření automaticky vybere další dostupný účet od stejného nebo jiného poskytovatele a pokračuje ve stejné úloze na stejné kartě. To vyžaduje, aby bylo povoleno otáčení a způsobilé cílové místo.

## Povolit automatické přepínání

1. Otevřete **Nastavení → Připojení**. Přihlaste se alespoň ke dvěma způsobilým účtům. Pro profily API povolte **Automatické střídání** a udělte nástroje potřebné pro úkol.
2. Otevřete **Nastavení → Skupiny** a [přidání účtů do skupiny](groups.md). V části **Rotace** zvolte strategii a rozhodněte, co se stane na limitu. Uložte skupinu.
3. Ve výběru účtu klikněte na název skupiny, abyste nejdřív použili její členy. Použijte ikonu vedle názvu pro změnu strategie. **Vypnuto** deaktivuje přepínání.
4. Zkontrolujte [rozpočet](usage.md). Token target umožňuje přepínání. Týdenní procentuální rozpočet připne úkol k jednomu účtu.

## Porovnejte strategie

První účet je na svém limitu. Druhý má 40% týdenní kvótu zbývající a třetí má 75%. Oba jsou nečinné a podporují úkol.

| Strategie | Další účet |
| --- | --- |
| **V pořadí seznamu** | Druhý účet. Zalomení výběru na konci seznamu |
| **Nejvíce týdenní kvóta zbývající** | Třetí účet. Toto je výchozí nastavení pro nové chaty. Kravaty následují pořadí seznamu |

Účty bez týdenních odečtů se řadí za měřené. Pokud nejsou žádné čtení, platí pořadí seznamu. Následné kroky a změny strategie udržují běžný účet. Vyberte znovu **Auto** pro nový výběr. Pokud je přepínání zakázáno, **Auto** začne s prvním dostupným účtem a zůstane tam.

## Když poslední odpověď vyčerpala kvótu

Odeslat návaznost ve stejném chatu. Převezme ho způsobilý účet. V opačném případě se vedle čekající zprávy zobrazí **Čekání na kvótu**. Neposílejte jej dvakrát. Pokud je zapnuté automatické obnovení, služba čeká na nejbližší známé obnovení. Pokud není nastavena žádná doba obnovení, je výchozí interval opakování deset minut. V VS Code zaškrtněte `octoaiInfinite.autoResumeOnLimitReset`.

Rozbalte **Na hranici** pro časy resetování. Pokud je kvóta k dispozici, zaškrtněte [Přístup k nástroji](api.md) a [Zaměstnané účty](queue.md). Kvóta a poplatky poskytovatele stále platí.

## Co obdrží další agent

Pokud práce nebyla nikdy zahájena, lze celý požadavek opakovat. Při obnovení práce, kterou jste autorizovali, je agent požádán, aby před opakováním přerušené akce zkontroloval její výsledek. Pracovní složka a uložené úpravy zůstanou na svém místě. Práce ve frontě čeká na aktuální úkol.

Další účet může přijímat vaše poslední zprávy, odpovědi, rozhodnutí, cesty k souborům, kód a výsledky kontroly. Služba vylučuje surové protokoly terminálů a pole formulářů označená jako tajná.

**Před povolením rotace**, ujistěte se, že každý potenciální poskytovatel může obdržet tyto informace. Příjemce může získat celou konverzaci, včetně kódu a dat vložených do běžných zpráv. Chcete-li si sami zkontrolovat kontext před odesláním, použijte [Nový chat s kontextem](history.md).

## Jak funguje paměť konverzace

Změny účtu zachovají diskuse před přiřazením jakékoli práce. Průvodce například navrhne dvě metody seskupení. Odpověděl jste „druhý“ a ptáte se proč. Obě možnosti, vaše odpověď a otázka cestují společně. Asistent je požádán, aby odpověděl na otázku. Konání na základě návrhu vyžaduje váš souhlas.

- **Nedávné výměny.** Rozšíření čte veřejné zprávy v pořadí podél vybrané větve, včetně odpovědí asistenta a veřejných odpovědí na formuláře. Krátký rozhovor cestuje v plné výši. Dříve pozastavené přehrávání se může zobrazit na původním místě před pozdější žádostí o obnovení.
- **Historie** Po odpovědi v dlouhé konverzaci může stejné spojení shrnout alternativy, důvody, rozhodnutí a opravy. Tento samostatný požadavek na pozadí spotřebovává tokeny. Rozšíření ukládá shrnutí a jeho poslední pokrytou zprávu lokálně. Další aktualizace používá tento souhrn a následné výměny.
- **Pracovní stav.** Když byly nástroje spuštěny, poslední volání zahrnují jejich jména a zda byly úspěšné, neúspěšné nebo mají neznámý výsledek. Změny souborů a nedokončené kroky se zobrazují samostatně. Diskuse bez akcí nemá žádnou pracovní sekci.

**Co se stane na přepínači**

Otázka zůstává otázkou. Krátké „do it“ následuje návrh, na který se vztahuje. Otázky veřejného formuláře udržují možnosti v pořadí. Rozšíření čeká na vás, abyste odpověděli na otevřený formulář. Pokud limit dosáhne po potvrzení konečné odpovědi, služba čeká na další zprávu. Pozastavená práce zůstane pozastavená. Pomocí tlačítka Stop spolehlivě zastavíte práci. Model interpretuje instrukce volného tvaru.

Pokud limit přeruší práci, další agent obdrží informace o předchozích operacích. Nejistý výsledek zkontrolujte před opakováním operace. Historické zprávy a shrnutí samy o sobě neautorizují akce.

**Kolik se vejde**

Služba odhaduje velikost textu a umožňuje až 60% kontextového okna příjemce pro historii a požadavek. Zbývá tak prostor pro instrukce, nástroje a odpověď. Okno pro [custom API](api.md) můžete určit. Neznámá okna jsou standardně nastavena na odhad tokenů 8,192 pro API a lokální modely nebo 32,768 pro ostatní spojení. Změna modelu po otevření konceptu může znovu zkrátit starší text. Požadavek na konci zůstává nedotčen.

Při náhlém limitu služba použije uložený souhrn a tolik následných výměn, kolik bude potřeba. Bez shrnutí upřednostňuje nedávné výměny. Velmi dlouhá zpráva může být zkrácena na konec. Zkontrolujte důležité detaily v [Nový chatový koncept](history.md). Otevřením se model nezvolá.

Služba požaduje souhrn mezi odpověďmi v relaci místního hostitele. S tokenovým rozpočtem kontroluje zbývající kvótu a zaznamenává využití oznámené poskytovatelem. Týdenní procentuální limity, peněžní limity a izolované runtime tento požadavek na pozadí deaktivují. Služba nepřepíná účty za účelem přípravy souhrnu.
