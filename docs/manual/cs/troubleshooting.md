# Řešení problémů

Otevře aktuální část chatu. Zkontrolujte jeho stav, účet a poslední provedenou akci. V VS Code otevřete **View → Výstup → Infinite AI Workflow**. Před opakováním příkazu zkontrolujte jeho účinky v souborech nebo protokolu.

## Problémy s připojením a odpovědí

| Symptom | Kontrola a další krok |
| --- | --- |
| Žádný **Skupiny** sekce | Zkontrolujte verzi a [Aktualizovat rozšíření](start.md) |
| Chybějící příkazy nebo nespuštění služby | Zkontrolujte aktivní profil, důvěryhodnou složku, platformu VSIX a protokol spuštění. Uložit práci před restartováním všech oken |
| Model chybí | Zkontrolujte stav připojení, přihlášení a přístup modelu v tomto profilu. Pro lokální server zkontrolujte [Přístav a objev](connections.md) |
| Přihlášení vyžaduje místní okno | S SSH, WSL nebo kontejnery, použijte lokální VS Code okno pro přihlášení do prohlížeče |
| Agent spustitelný chybí | Zkontrolujte [Název programu](reference.md) a rozšíření hostitelské PATH. Restart editoru po instalaci |
| Modelka odpovídá bez prohlížení projektu | Zkontrolujte složku, režim chatu, [Oprávnění k souboru](api.md) a podporu modelového nástroje |
| HTTP 401 nebo 403 | Zkontrolujte přihlašovací jméno, klíč a přístup k tomuto konkrétnímu modelu |
| HTTP 404 | Zkontrolujte základnu URL, předponu verze a protokol. Nepoužívejte cestu operace dvakrát. Enter ruční ID modelu, pokud se zjištění nezdaří |
| HTTP 429 | Zkontrolujte čas resetování, další způsobilé účty a akci limitu. Samotný chat s prostým textem neumožňuje rotaci |

## Žádný přepínač účtů

1. Zkontrolujte, zda je strategie povolena a zda není aktivní žádný procentuální rozpočet. U účtů API zkontrolujte rotaci a přístup k dříve použitým nástrojům.
2. Ověřte, že všichni oprávnění členové skupiny jsou na limitu. Problémy s zaneprázdněnými účty a přihlašováním mají různé nápravy.
3. Zaškrtněte políčko [Sdílení trasy](sharing.md). Zkontrolujte akci požadující skupiny a poté strategii a nastavení sdílení vlastní skupiny. Výběrem jednoho konkrétního zdroje se tato hranice zachová.
4. Pokud se kvóta vrátí, zatímco pracuje jiný účet, nechte aktuální úlohu dokončit. Zkontrolujte, který účet přijímá další požadavek.

## Chat se zasekne nebo zmizí

Zkontrolujte [Fronta](queue.md), otevřené editace, [otázky](questions.md), oprávnění, rozpočet a [Podmínky zastavení](autopilot.md). Pro **Dodání není potvrzeno** si nejprve přečtěte historii. Chcete-li zjistit, zda chybí chat, zkontrolujte profil, pracovní prostor, filtry, seznam **Místní** nebo **Cloud** a sbalené části. Databázi ponechte nedotčenou.

## Nahlásit problém

V [Hlášení o chybě](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml) uveďte OS a architekturu, IDE a verze rozšíření, způsob instalace, typ připojení, kroky, očekávané a skutečné výsledky. Připojte dezinfikovaný výpis protokolu bez podrobností o účtu, kódu, přihlašovacích adres URL nebo klíčů.

[Soukromé nahlášení chyby zabezpečení](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Diskuse](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Podpořte autora pomocí Tribute](https://web.tribute.tg/d/Xmp). Dary jsou dobrovolné a neposkytují licenci pro organizaci.
