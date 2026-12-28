# Historie a kontext chatu

## Vyhledání konverzace

Hledat **Správce relací** podle názvu nebo požadavku. **Aktivní chaty** ukazuje pracující a čekající úlohy. **Návrhy** najde neodeslané zprávy. Názvy pocházejí z prvního smysluplného požadavku lokálně. **Přejmenovat** změní celý řetězec. **Regenerovat titul** přestaví název bez modelové kvóty. Použijte složky k uspořádání chatů a [Skupiny účtů](groups.md) pro výběr, kdo na nich pracuje.

**Místní** zobrazuje úkoly nainstalovaných agentů a chaty lokálního serveru. **Cloud** zobrazuje externí API, VS Code modely a dostupnou Claude Code historii. Přepínání seznamů nenahrává soubory projektu. S kompatibilním rozšířením Claude Code obnovte historii cloudu pro přístup pouze pro čtení. Zůstane v paměti, dokud se okno nezavře.

## Opětovné použití výzvy

Klikněte do pole zprávy agenta nebo modelky v chatu.

1. Stisknutím **↑** vyvoláte poslední odeslanou výzvu. Stiskněte ji znovu pro návrat zpět.
2. Stiskněte **↓** pro pohyb vpřed. Další stisknutí po nejnovější výzvě obnoví váš koncept a pozici kurzoru.
3. Chcete-li znovu odeslat výzvu, upravte ji podle potřeby a stiskněte tlačítko **Enter**. Šipky nikdy neposílají zprávu. Originál zůstává v konverzaci.

V víceřádkové zprávě **↑** vyvolává výzvu na prvním řádku a **↓** se posune vpřed na posledním řádce. To zahrnuje čáry, které se zavírají tak, aby se vešly do okna. Jinde šipky pohybují kurzorem.

Každý chat má svou vlastní historii. Uložené výzvy zůstanou k dispozici i po restartování, včetně výzev z předchozích částí stejné úlohy. Recall přinese zpět pouze text. Připojte všechny soubory, které potřebujete znovu. Neodeslané koncepty žijí v paměti, dokud je karta otevřena.

## Znovu zobrazit předchozí část

![Příklad zobrazující část čtyři nad třemi předchozími chaty](../../../media/marketplace-chat-tree.png)

Po třech přepínačích je část čtyři nahoře. Tři starší chaty se zobrazí níže, nejnovější jako první. Hledání najde sbalené části. Zvolte **Otevření aktuálního chatu** v dolní části předchozí části pro návrat. Porovnejte jejich [statistiky](usage.md).

V dlouhých odpovědích klikněte na připnutou žádost nahoře, abyste si ji přečetli v plném znění. Šipky na pravé straně se pohybují mezi požadavky. Počítadlo otevře seznam s vyhledávání od deseti načtených požadavků dále. Zkopírujte blok kódu nebo tabulku samostatně, nebo použijte **Kopírovat text** pod odpovědí pro celou Markdown zprávu.

## Nový chat s kontextem

Vyberte **⋯ → Nový chat s kontextem** na požadovaném řádku. Můžete si vybrat dřívější část, aniž byste ji otevřeli.

![Menu řádku chatu v VS Code](../../product/vscode-chat-context.png)

Zkontrolujte kontext konverzace na nové kartě a kopii konceptu textu z otevřeného chatu. Odstraňte nežádoucí podrobnosti, zkontrolujte složku, oprávnění a účet a znovu přidejte přílohy. Model obdrží text, když jej odešlete. Samostatný chat se spustí bez původní fronty a worktrees. Zkopírujte důležité koncepty před opětovným načtením okna.

Koncepce zachovává řečníky a pořadí zpráv. Pokud vidíte „druhou možnost“, zkontrolujte, zda předchozí odpověď obsahuje seznam možností. Pro dlouhou diskusi si přečtěte [shrnutí a nedávné výměny](rotation.md).

## Odstranění části nebo řetězu

[Export konverzace](transfer.md) a nejprve uložte užitečné úpravy worktree. V aktuálním chatu **⋯ → Odstranit** zobrazuje počet dílů. Odstranění všech částí zahrnuje sbalené chaty. Odstranění dřívějšího řádku ovlivní pouze tuto část. Před potvrzením zkontrolujte počet.
