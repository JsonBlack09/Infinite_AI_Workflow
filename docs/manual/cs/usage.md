# Kvóty, rozpočty a statistiky

## Odhad času do pauzy

Otevřete **Účet & použití** pro zobrazení zbývajících pětihodinových a týdenních kvót a časů resetování, pokud jsou známy. Použijte **Všechny účty** pro jejich porovnání. Připravené účty nemusí mít zatím žádné odečty. Opakované přihlášení se stejným poskytovatelem a e-mailem se počítá jednou.

![Příklad prognózy a zbývající pětihodinové a týdenní kvóty](../../../media/marketplace-account-quota.png)

Příklad odhaduje 1 h 30 min na tomto účtu a 14 h 48 min do první pauzy se spínáním. Rozbalte prognózu pro místní čas obnovení a další úsek práce. Odhady se mění s využitím.

Rotace může probíhat mezi poskytovateli. Prognóza používá měření od aktuálního poskytovatele. **Měření** potřebuje alespoň deset minut aktivního měření a změnu kvóty. Pro užitečnější odhad povolte 15–30 aktivních minut. Čekání na formulář se nepočítá jako aktivní práce.

## Nastavení rozpočtu úkolu

Otevřete měřič rozpočtu u pole pro zprávu. Cíl zahrnuje úkol a následné kroky. Kontroly se vyskytují na hranicích odpovědi, takže odpověď může skončit nad cílem. Použijte ovládací prvky poskytovatele k omezení skutečných poplatků.

| Mode | Kdy ji použít |
| --- | --- |
| **Bez limitu** | Zastavte ručně. Limity poskytovatele zůstávají |
| Token | Sledujte více tahů a přepnutí účtu. Model API vyžaduje hlášené počty vstupních a výstupních tokenů |
| Týdenní procento | Sledování změn v jednom účtu bez přepínání |

Procentuální cíle jsou k dispozici pro Codex s přihlášením ChatGPT a vykazovaným sedmidenním oknem. Pětihodinové okno nelze vybrat.

Začínáme na 35% použité, extra 5% znamená pozastavení kolem 40% použité. Ostatní chaty na tomto účtu mohou přesunout stejné čtení. Než budete pokračovat, zkontrolujte rozpočet a frontu.

## Přečtěte si statistiky

Otevřete **☰ → Otevřete nastavení → Obecné**. Zapněte **Zobrazovat tokeny v seznamu chatů** pod voličem jazyka. To platí pro všechny chaty v pracovních prostorech ve stejném profilu VS Code. Po upgradu poskytne první pracovní plocha, kterou otevřete s uloženou předvolbou, počáteční hodnotu.

Klikněte pravým tlačítkem myši na název chatu a vyberte **Statistiky**.

Pro podrobnosti zvolte chat nebo **Celý řetězec chatů**. Kontrolujte vstupní a výstupní tokeny, čas agenta, zprávy, volání nástrojů a změněné soubory, pokud jsou k dispozici. Sbalte řetězec pro celkovou částku nebo jej rozbalte pro porovnání částí.

- **—** znamená žádnou zprávu, **≥** částečný součet a **≈** přibližný čas.
- Vstup již obsahuje cache tokeny. Výstup zahrnuje argumentační tokeny. Vyhněte se přidávání mezisoučty dvakrát.
- Starší chaty Codex mohou obnovit odpovídající místní zprávu bez požadavku na model. Pokud profil a přehledy zmizí, rozšíření nemůže obnovit využití z délky konverzace.

Zkuste [interaktivní tří-chat příklad](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) pro porovnání jedné části a celého úkolu.
