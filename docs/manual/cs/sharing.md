# Dvě skupiny s účty 6 a 10

Dvě skupiny si mohou navzájem pomáhat bez dalšího kroku oprávnění. Pokud je **Pokročilá nastavení** vypnuté, sdílení je již povoleno.

## Nastavení vzájemného přístupu

Otevřete každou skupinu pod **Nastavení → Skupiny**. Zkontrolujte tato nastavení na záložce **Rotace** a uložte každou skupinu.

| Nastavení | Skupina A | Skupina B |
| --- | --- | --- |
| Členové | A1…A6 | B1…B10 |
| Auto-switching | Nejvíce týdenní kvóta zbývající | Nejvíce týdenní kvóta zbývající |
| Když skupina dosáhne svých limitů | Použijte jakýkoli dostupný účet | Použijte jakýkoli dostupný účet |
| Pokročilá nastavení | Off | Off |

V chatu vyberte **A**. Předpokládejme, že jsou přihlášeni všichni členové, podporují nástroje, které úkol potřebuje, a jsou jedinými dostupnými účty. Nechte týdenní rozpočet v procentech vypnutý.

1. Pokud má A oprávněného člena s kvótovým přístupem, používá A své vlastní účty. Více kvót v B samo o sobě nespustí přepínač.
2. Jakmile všech šest účtů dosáhne svých limitů, B nabídne člena. Mezi stejně vytíženými účty s odečty vybere B nejvyšší procento zbývající týdenní kvóty.
3. I když jsou všichni členové obsazeni, může vhodný člen skupiny B s kvótou spustit paralelně další úkol, a to v závislosti na kapacitě služby.
4. Pokud se kvóta uživatele A obnoví uprostřed úkolu, spuštěný úkol zůstane u uživatele B. Další požadavek se může vrátit na A. To funguje v obou směrech.

**Pracovní příklad.** Při stejném zatížení a bez týdenních odečtů vrátil testovací server HTTP 429 pro každého člena původní skupiny. A1 → … → A6 → B1 · B1 → … → B10 → A1. Skutečná objednávka se liší podle dostupnosti, zatížení a odečtů kvót.

## Změna jednoho směru

Akce na limitu řídí, kam může práce této skupiny jít. Sdílení určuje, zda ostatní skupiny mohou používat členy této skupiny.

| Změna z počátečního nastavení | Může A použít B? | Může B použít A? |
| --- | --- | --- |
| Zachovat počáteční nastavení | Ano | Ano |
| Nastavte B na **Počkejte na reset** | Ano | Ne |
| Povolit pokročilé nastavení v B a zakázat sdílení tam | Ne | Ano |
| Nastavte oba na **Počkejte na reset** | Ne | Ne |

Tato tabulka předpokládá aktivní strategii v obou skupinách. Volba **Vypnuto** pod **Auto-switching** v B zastaví B od nabízení kandidáta a od automatického přepnutí na A.

## Omezení rozsahu

- **Jen A a B.** Široká možnost může zahrnovat budoucí třetí skupinu nebo neseskupené účty. Nastavte **Použití jiné skupiny** v každém a vyberte druhý podle jména.
- **Jen práce této skupiny.** Vyberte **Počkejte na reset** a vypněte sdílení v pokročilých nastaveních. Přiřaďte tuto konkrétní skupinu k chatu. **Auto** má širší rozsah.
- **Sdílejte, jeden úkol najednou.** Ve skupině vlastníků povolte více úloh a zrušte zaškrtnutí možnosti vnořených paralel. Pokud se chcete vyhnout přiřazení čekající úlohy k určitému účtu, zrušte zaškrtnutí obou políček.

## Pokud chat čeká

Zkontrolujte [Výběr účtu](groups.md) a [Zobrazit frontu](queue.md). Zatížený účet, neúspěšné přihlášení a chybějící oprávnění nástroje jsou samostatné problémy. Pokud jsou vyčerpány všechny způsobilé kvóty, zaškrtněte [Automatické obnovení](rotation.md). Shrnutí vaší práce může dosáhnout jiného poskytovatele.
