# Instalace a první chat

## VS Code

1. V VS Code 1.99 nebo později otevřete **Rozšíření** a najděte [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) pomocí **Darklight**. Vyhledejte položku `Darklight.octoai-infinite` a zvolte **Instalace**.
2. Pro ruční instalaci stáhněte **VSIX** z [Vydání](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) pro Windows, Linux nebo macOS a odpovídající architekturu x64 nebo ARM64. Zvolte **Rozšíření → … → Instalace z VSIX...** a vyberte tento soubor.
3. Otevřete důvěryhodnou složku, kterou znáte. Vyberte ikonu chobotnice v panelu aktivit nebo spusťte **Infinite AI Workflow: Otevřít chat** v paletě příkazů.
4. Rozhraní začíná v angličtině. Použijte glóbus vedle pole pro zprávu nebo **☰ → Open Settings → General → Interface language**. Zvolte **Follow VS Code** pro přizpůsobení editoru. Paleta příkazů vždy sleduje jazyk editoru.

## JetBrains

V IDE verzi 2026.1 nebo novější, otevřete **Settings → Plugins → Marketplace**, najděte [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) a zvolte **Install**. Pro manuální instalaci z 2024.3, stáhněte si JetBrains plugin ZIP pro vaši platformu. Vyberte neporušený archiv v **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

Pokud se zobrazí výzva, restartujte počítač. Otevřete důvěryhodný lokální projekt a zvolte **View → Tool Windows → Infinite AI Workflow → New chat**. Akce v okně nástroje slouží k nastavení a správě licencí.

## Než odešlete

Potvrďte své použití. V VS Code spusťte **Infinite AI Workflow: License** (`octoaiInfinite.license`). Volba je uložena lokálně. Jednotlivci mohou projekt využívat zdarma, včetně komerční klientské práce. Organizace potřebují placenou licenci pro práci v jejich zastoupení. Viz [Podmínky projektu](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) nebo [požádat o licenci](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Otevřete **☰ → Otevřete nastavení → Připojení → Přidat připojení** a [Vyberte si modelku nebo agenta](connections.md).
2. Zvolte **Nový chat** nebo **Uložit a začít chatovat**. Pro první spuštění agenta zvolte **Pouze pro čtení** a zkontrolujte složku.
3. Zeptejte se „Navrhněte dvě pole pro sestavu objednávek.“ Po odpovědi se zeptejte „Použijte tato pole v záhlaví CSV.“ Zkontrolujte, zda se vrací stejné názvy. Tento test nevyžaduje žádná soukromá data nebo přístup k souborům.
4. Znovu otevřete konverzaci ze seznamu. Zkontrolujte dvě zprávy, název připojení a model. Pokud odpověď chybí, viz [Troubleshooting](troubleshooting.md).

![Příklad úlohy, historie chatu a změny pro kontrolu v VS Code](../../../media/marketplace-workbench.png)

## Upgrady

Dokončete aktivní práci jako první. Při upgradu z 0.7.x zakázat staré rozšíření, ponechat jeho data a restartovat všechna okna VS Code. Před odstraněním staré instalace zkontrolujte historii a účty. [Export nastavení](transfer.md) vylučuje přihlašovací údaje.
