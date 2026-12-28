# Práce se soubory projektu

## Vyberte složku a model

Použijte ovládací prvek složky vedle tlačítka nového chatu. Začněte v prázdném adresáři, podsložce nebo Git checkout. Rozšíření si ponechá vybranou podsložku a vytvoření úložiště ponechá na vás. Vyberte jednu složku pro nový chat. Po zahájení práce se změnou složek otevře samostatná karta a původní úkol a koncept zůstanou nedotčeny.

Zvolte dostupný model a úroveň uvažování, pokud je podporována. Výběr poskytovatelů se může lišit. Zkontrolujte uvažování po změně modelů. V podporovaném chatu `/status` zobrazuje konfiguraci spuštění.

## Vyberte si přístup

| Mode | Vhodné pro děti |
| --- | --- |
| **Pouze pro čtení** | Prozkoumání kódu a plánování změn |
| **Pracovní prostor** | Úpravy projektu s žádostmi o povolení ke kontrole |
| **Plný přístup** | Důvěryhodné úlohy, které vyžadují příkazy nebo soubory mimo projekt. Běžné výzvy mohou být vynechány |

V místním chatu Codex nebo Claude Code použijte ovládací prvky přístupu vedle komponování nebo zadejte `/permissions read-only`, `/permissions write` nebo `/permissions full-access`. Změna přístupu během spuštění přeruší aktuální krok a obnoví úlohu s novými oprávněními. Dřívější akce zůstávají na místě. Obnovení může používat kvótu.

Profily API mají [Získat další oprávnění](api.md). Pomocí ACP nainstalovaný program řídí přístup. Autopilot zpracovává pouze požadavky, které se skutečně dostanou do chatu.

## Příklad opravy s ověřitelným výsledkem

1. Použijte `git status --short` v testovacím checkoutu pro zaznamenání čekajících změn. Začněte s **Pouze pro čtení**.
2. Zeptejte se „Najděte exportní funkci CSV. Vysvětlete, co se stane s čárkou uvnitř názvu produktu a navrhněte minimální test.“ Ověřte cestu a funkci v projektu.
3. Zkontrolujte plán a přepněte na **Pracovní prostor**. Požádejte o regresní test s `Coffee, whole bean`, reprodukci a opravu. Zkontrolujte navrhovaný testovací příkaz zvlášť.
4. Použijte `/diff` nebo editorův pohled Git. Zkontrolujte, zda analýza CSV vytvoří jedno pole obsahující čárku a zda existující testy prošly. Porovnejte změněné soubory s krokem 1.

Použijte [chat front](queue.md) pro závislé editace v jednom checkout. Vyberte si samostatné pracovní složky pro nezávislou práci. Uložte všechny změny pracovního stromu, které potřebujete před odstraněním starší úkol.
