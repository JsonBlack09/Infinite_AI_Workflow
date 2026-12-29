# Message Queuing

**Fronta** pod polem pro zprávu ovládá doručení v jednom chatu. Začíná to. Vaše volba přežije restarty a změny účtu.

| Stát | Enter nebo Odeslat | Alt+Enter |
| --- | --- | --- |
| Nečinný chat, prázdný seznam | Začněte nyní | Začněte nyní |
| Pracovní, Fronta off | Vyjasnění aktuálního úkolu | Přesunutí další úlohy do fronty |
| Pracovní, Fronta na | Přesunutí další úlohy do fronty | Vyjasnění aktuálního úkolu |
| Nečinný chat, seznam pozastaven | Přidat, pokud je Fronta zapnutá, jinak začít nyní | Zrušení této akce jednou |

**Shift+Enter** přidá řádek. Vypnutím fronty změníte způsob odesílání nových zpráv a zachováte existující seznam.

## Naplánování úkolů v pořadí

Zatímco agent zapisuje export, zapněte možnost Fronta. Odeslat „Test CSV polí obsahujících čárky“, poté „Aktualizovat příklad v průvodci“. Obě se zobrazí nad polem pro zprávu. Použijte **Alt+Enter** pro okamžité vysvětlení, jako například „Ponechat aktuální názvy sloupců“.

- Změna pořadí, úprava, odeslání nebo odstranění položek v seznamu. **Zpět** je k dispozici po dobu deseti sekund po posledním smazání.
- Úprava řádku má automatické doručení. **Uložit** nebo Enter zachová přílohy s upraveným textem. **Zrušit** nebo Esc zachová originál. Pokud jste při editaci zavřeli záložku, zaškrtněte **Znovu otevřít edit** a **Zrušit editaci**.
- **Pauza** drží seznam a **Pokračovat** ho uvolní. **Zastavit** také zastaví běh a Autopilot. **Pokračovat v úkolu** obnoví aktuální úlohu. **Začít další** spustí první čekající úkol, pokud jej nic neblokuje.
- Pokud agent nemůže provést okamžitou aktualizaci, zvolte **Fronta** nebo **Zastavit a odeslat**. Pro **Dodání není potvrzeno** zkontrolujte, zda agent zprávu před opětovným odesláním obdržel. Neexistuje žádný automatický opakovaný pokus.

## Proč zpráva stále čeká

Další úkol čeká na dokončení aktuálního úkolu. Zkontrolujte otevřené otázky, oprávnění, automatické pokračování, rozpočet a pauzy. Po přepnutí účtu se nejprve obnoví aktuální úloha. Po aktualizaci zkontrolujte **Obnovené zprávy** a poté zvolte **Začít další**.

Pokud během spuštění změníte skupiny nebo vyberete jiný účet, pokus o přidání zprávy do staré fronty ji ponechá v editoru zpráv. Počkejte na dokončení úkolu a odešlete zprávu s novou volbou, nebo přepněte zpět a zprávu zařaďte do fronty.

| Co vidíš | Co čeká |
| --- | --- |
| Zpráva nad polem pro zprávu | Další požadavek v tomto chatu |
| **Čekání na nečinný účet** | Zatím není přiřazen žádný účet. Zkontrolujte, zda je povoleno více úloh |
| **Fronta na účtu** a jméno | Přiřazeno k účtu, jehož skupina má paralelní provádění vypnuté |
| **Čekání na kvótu** | Vyžaduje dostupný účet nebo obnovení kvóty |

[Pokročilé nastavení skupiny](groups.md) ovládání současné práce z různých chatů. U závislých úkolů udržujte požadavky v jednom chatu a zkontrolujte jejich pořadí v seznamu.
