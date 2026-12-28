# Připojení a modely

Otevřete **☰ → Otevřete nastavení → Připojení → Přidat připojení**. Rozhodněte se, co by měl model vidět.

| Goal | Připojení | Check |
| --- | --- | --- |
| Vysvětlení vloženého kódu | Textový chat | Odeslání konverzace bez nástrojů projektu |
| Vyhledání a oprava chyby | Nainstalovaný agent nebo [Profil API](api.md) s nástroji | Pracovní složka, model a oprávnění |
| Pokračovat přes limity kvót | Dva nebo více způsobilých účtů | Rotační oprávnění a kompatibilní nástroje na každém |
| Práce s místním ACP programem | ACP agent | Spustitelný soubor je viditelný pro editor a je přihlášen |

![Čtyři typy připojení v VS Code](../../product/connections/vscode-add.png)

## Místní modely

1. Spusťte Ollama nebo LM Studio, načtěte model a zapněte API server.
2. Otevřete **Lokální model**. Rozšíření kontroluje `http://127.0.0.1:11434/v1` pro Ollama a `http://127.0.0.1:1234/v1` pro LM Studio.
3. Pro jiný port zvolte **Jiný lokální server** a zadejte základnu URL. Vyberte objevený model nebo zadejte jeho přesné ID.
4. Pokud chcete prázdný seznam, vyzkoušejte zjišťování z hostitele rozšíření. Pro Ollama v PowerShell spusťte následující příkaz.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Seznam ID potvrzuje přístup do katalogu. Odeslat krátkou chatovou zprávu pro kontrolu závěru. Náhradní port `1234` pro LM Studio.

## Editor modely a cloudové služby

- **Vyhledat VS Code modely** zobrazuje modely, které editor zpřístupnil. Zkontrolujte rozšíření poskytovatele a přihlaste se ve stejném profilu.
- Pro **OpenRouter** nebo **Hugging Face** se přihlaste prostřednictvím prohlížeče z místního okna VS Code. V případě potřeby zadejte veřejné ID aplikace do pole **Hugging Face · Pokročilé vyhledávání**.
- V části **Poskytovatel cloudu** vyhledejte podle názvu nebo domény. Pro jinou adresu nastavte [custom API](api.md).

## Nainstalovaní agenti

Pro Codex nebo Claude Code nainstalujte příslušný program. Vyberte **Nainstalovaný agent → Přihlásit se**, dokončete přihlášení a ověřte stav účtu. V VS Code, **Kopírovat odkaz pro přihlášení** vedle Codex přihlášení umožňuje vybrat prohlížeč na stejném počítači. Nechte editor otevřený. Opětovné kopírování vrací stejný odkaz až do dokončení, zrušení nebo vypršení platnosti. Udržujte tento odkaz soukromý.

ACP připojí chat k programu agenta. Přihlaste se pomocí editoru terminálu. Google Antigravity používá `agy acp --login`, Mistral Vibe používá `vibe` a Kimi Code používá `kimi login`. [Spustitelné soubory pro chat](reference.md) se může lišit od přihlašovacích příkazů. Restartujte editor po změně PATH. Agentský program řídí své nástroje a oprávnění.

## Správa připojení

Chat zobrazuje povolená připojení. Hvězda často používaných modelů. Model a úroveň uvažování můžete uložit samostatně pro každého podporovaného agenta. Pro výchozí nastavení poskytovatele ponechte tato pole prázdná.

Pozastavením se připojení skryje a zachovají se jeho přihlašovací údaje a historie. Zkontrolujte název před výběrem **… → Smazat účet**. U propojeného textového spojení se můžete vrátit do režimu pouze chatu a přitom zachovat textové spojení. Před prací se soubory zkontrolujte [Přístup k projektu](work.md).
