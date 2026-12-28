# Skupiny účtů

Skupina účtů určuje, kdo může úlohu spustit. Složka chatu organizuje konverzace. Skupina může být přiřazena ke složce. Viz [dvě skupiny s účty 6 a 10](sharing.md) pro kompletní příklad.

## Vytvoření a výběr skupiny

1. Otevřete **Nastavení → Připojení**. Povolte účty, dokončete přihlášení a povolte [Automatické střídání](api.md) na zúčastněných profilech API.
2. Vyberte možnost **Nastavení → Skupiny → Nová skupina**. Zvolte jedinečný název až do 60 znaků. Jména jsou nerozlišující velká a malá písmena.
3. Přidejte členy na záložce **Účty**. Každý účet patří maximálně do jedné skupiny. Použijte **…** na členu pro změnu jeho pořadí nebo přesun mezi skupinami.
4. V části **Rotace** nastavte strategii a akci, která se má provést na limitu. Zvolte možnost **Uložit skupinu**.
5. Klikněte na **Název skupiny** ve výběru účtu a vyberte jej pro další požadavek. Ikona vlevo od něj mění strategii skupiny. Před odesláním zkontrolujte název. Skupina může být přiřazena také při vytváření nebo přejmenování složky chatu. **Žádné skupinové omezení** odstraní toto přiřazení.

![Karta Účty zobrazuje šest členů a nabídku na každém řádku](../../product/vscode-groups-members-0928.png)

## Vyberte jinou skupinu na limitu

![Vývojová skupina používá pořadí seznamu a může přepnout do překladatelské skupiny](../../product/vscode-groups-simple-0928.png)

Na snímku obrazovky je zobrazena konkrétní destinace. Pokud chcete povolit sdílení ve všech skupinách, vyberte v každé skupině poslední možnost.

## Jak je člen vybrán

Účty, které mohou začít nyní mají přednost. Z těchto služeb služba preferuje ty nejméně vytížené. Strategie přerušuje vazby.

| Strategie | Výsledek |
| --- | --- |
| **Nejvíce týdenní kvóta zbývající** | Vyhrává hráč s nejvyšším zbývajícím týdenním procentem. Rovnocenné hodnoty následují pořadí seznamu |
| **V pořadí seznamu** | Následuje pořadí členů skupiny |
| **Vypnuto** | Zakáže automatické přepínání. Skupina také přestane nabízet kandidáty jiným skupinám. |

V novém chatu si **Auto** může vybrat mezi způsobilými poskytovateli. Výběr modelu může omezit poskytovatele. Ikona vedle **Neseskupené** také ovládá **Auto**. Výslovně vyberte skupinu, abyste začali s jejími členy.

## Čtení počtu skupin

![Ukázková prognóza kvót v 0.9.31 se čtyřmi úkoly na dvou účtech](../../product/vscode-account-tasks-0931.png)

**2/6** znamená, že jsou k dispozici dva ze šesti členů skupiny. **2** vedle fialové ikony lidí znamená, že oba jsou zaneprázdněni. V tabulce E zobrazuje **▶ 3** a F zobrazuje **▶ 1** pro celkem čtyři úkoly.

- **Dostupné** počítá připojené členy skupiny způsobilé pro rotaci bez aktuálního limitu, včetně zaneprázdněných členů. Účty vypůjčené z jiných skupin jsou vyloučeny.
- **Ikona lidí** počítá každý obsazený účet jednou.
- **modrá ▶** ukazuje počet úkolů pro jeden účet, včetně úkolů čekajících na schválení. Ikona a počet zmizí, když je účet nečinný.
- **Free** počítá dostupné členy bez aktivní úlohy.

Dlouhá jména končí trojčíslím. Najeďte myší na skupinu a zobrazí se její úplný název, kvóty, časy obnovení a aktivní chaty. Když jsou všichni zaneprázdněni, [Pokročilá nastavení](#pokročilá-nastavení) určí, kdy může začít další úkol.

## Třídění a přesouvání účtů

Otevřete výběr účtu a **umístěte kurzor myši nad název skupiny**. Kliknutím na název vyberete skupinu pro chat. Pomocí klávesnice zaměřte skupinu a stisknutím klávesy **Tab** se dostanete k záhlaví sloupců.

Tabulka se otevře vpravo od seznamu skupin nebo vlevo v rozložení zprava doleva. Úzké panely udržují tabulku nad nebo pod nabídkou. Přesuňte se mezi názvy pro porovnání skupin. Chcete-li seřadit nebo přesunout účet, přejděte přímo do tabulky. Můžete překročit další názvy skupin na cestě.

![Ukázková prognóza kvót v 0.9.32 s tabulkou účtů vpravo od seznamu skupin](../../product/vscode-group-side-0932.png)

- **Reset** zobrazí nejdříve nejbližší známý nadcházející reset. Účet, který dosáhl dvou limitů, může čekat na oba limity. Před místním časem se zobrazí den v týdnu. Najeďte myší na čas, abyste viděli celé datum.
- Klikněte na **Účet**, **Plán**, **5h**, **Týden** nebo **Reset**. Kliknutím znovu seřadíte obráceně. Chybějící hodnoty se zobrazí jako pomlčky a zůstanou na konci.
- Třídění ovlivňuje pouze zobrazení. Změňte pořadí otáčení pod **Nastavení → Skupiny → Účty**.

Kliknutím na **složka nalevo od ikony poskytovatele** zobrazíte úplnou adresu a počet dostupných skupin. Vyberte cíl, **Neseskupené** nebo **Vytvořit skupinu...**. Změna se uloží okamžitě a účet se připojí na konec cílového seznamu. Běh úlohy pokračuje a chat si ponechá vybranou skupinu.

Stůl zůstává otevřený pro další pohyby. Pokud je výběr otevřený, **Zpět** obnoví poslední přesunutý účet na původní pozici. Stisknutím **Esc** zavřete seznam cílů, poté tabulku a poté výběr.

![Příklad přesunutí účtu do jiné skupiny](../../product/vscode-group-move-0929.png)

V této ukázkové prognóze demo připojení hlásí pouze časy resetování. Plán a procenta kvót nejsou známy. Po přesunutí se vedle adresy zobrazí tlačítko Zpět.

![Undo obnoví předchozí pozici](../../product/vscode-group-undo-0929.png)

## Když skupina dosáhne svých limitů

Pokud je přepínání povoleno, zvolená akce se použije, jakmile všichni oprávnění členové dosáhnou limitu. Prázdná skupina, chyba při přihlášení nebo všichni členové, kteří jsou zaneprázdněni sami, nespustí přepínač.

| Akce | Kde služba vypadá |
| --- | --- |
| **Počkejte na reset** | Původní skupina po resetování |
| **Použití neseskupeného účtu** | Vybraný účet nebo volba strategie Neseskupené |
| **Použití jiné skupiny** | Jedna konkrétní skupina nebo všechny skupiny, které umožňují sdílení |
| **Použijte jakýkoli dostupný účet** | Sdílení skupin a neseskupených účtů |

Každý zdroj nabízí kandidáta pomocí vlastní strategie. Pokud se kvalifikuje více kandidátů, původní skupina je porovnává podle zatížení a vlastní strategie. Pokud jste pojmenovali jediný zdroj, hledání zůstane v rámci této volby, i když není k dispozici. Před povolením sdílení zkontrolujte [co může jít k jinému poskytovateli](rotation.md).

## Pokročilá nastavení

Nové skupiny začínají s vypnutým **Pokročilá nastavení**. Sdílení, více úloh a paralelní provádění jsou povoleny. Vlastní práce skupiny nemá žádnou prioritu. Skupiny uložené před tím, než tento přepínač existoval, si zachovají omezení se zapnutým pokročilým nastavením. Vypnutím se použijí běžná pravidla. Zapnutím zpět obnovíte uložené volby.

![Překladatelská skupina umožňuje sdílení a paralelní úkoly a prioritizuje vlastní požadavky](../../product/vscode-groups-advanced-0928.png)

Zaškrtněte skupinu **která vlastní účet**. Zrušte **Povolit jiným skupinám používat účty této skupiny** pro ukončení nabízení členů do jiných skupin. Pokud je povoleno sdílení, **Určení priority úkolů této skupiny** dává přednost čekající práci od vlastníka. Běh úloh pokračuje.

| Povolit více úloh na jednom účtu | Povolit paralelní spuštění úloh | Když jsou všichni oprávnění členové zaneprázdněni |
| --- | --- | --- |
| Off | Skryté | Počkejte na bezplatný účet bez přiřazení jednoho |
| On | Off | Fronta na konkrétním účtu, dokud není volný |
| On | On | Spuštění další úlohy, pokud to kvóta a kapacita služby dovolují |

Paralelní chaty mohou upravovat stejné soubory. Používejte samostatné pracovní složky nebo spouštějte související změny postupně. [Message Queue](queue.md) ovládá požadavky v rámci jednoho chatu.

## Upravit nebo smazat

Před odstraněním skupiny zrušte propojení chatů a složek. Potvrzení odstranění ponechá neuložené změny v jiných skupinách ve formuláři. Odebráním připojení odeberete ze skupiny také jeho účet. Prázdné skupiny si zachovávají nastavení a jsou přeskočeny během [export](transfer.md).
