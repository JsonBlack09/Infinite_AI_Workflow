# Autopilot

Autopilot posílá pokyny vybranému modelu podle vašich pravidel. Nevyužívá žádný další model. Automatické spouštění spotřebovává kvótu poskytovatele.

## Vyzkoušejte běh s dohledem

1. Otevřete ozubené kolo vedle **Autopilot** v novém místním chatu. Začíná to. Použijte **?** pro příklady.
2. Před úpravou výzev zvolte profil. **Pouze otázky** odpovědi formuláře. **Autonomní** také pokračuje v úkolu. **Noc** zastaví nové běhy v příštím 08:00 místním čase.
3. Nechte žádosti o oprávnění nastavené tak, aby se vás zeptaly. Pro první testování povolte dvě automatické spuštění a zvolte čekat, když je potřeba pomoci. Zkontrolujte instrukce zaslané místo vaší odpovědi. Například „Použijte formát, který je již v tomto projektu. Pokud potřebujete přístup k externímu systému, zastavte se.“
4. **Uložit** ponechá aktuální polohu spínače beze změny. **Uložit a povolit** zapne tuto funkci pro tento chat. Pokud je odpověď již dokončena, zvolte **Pokračovat nyní**. Počítadlo **1 / 2** znamená jeden automatický běh použitý ze dvou.

## Tři nezávislá rozhodnutí

| Nastavení | Efekt |
| --- | --- |
| Automatické odpovědi | Posílá instrukce pro otevřené a nové formuláře. Obyčejné textové otázky zůstávají v chatu |
| Žádosti o povolení | Počkat na vás, povolit vybrané ověřitelné operace nebo zamítnout požadavky |
| Automatické pokračování | Odeslat další zprávu po odpovědi, pokud je splněna zvolená podmínka |

Vybrané akce mohou zahrnovat jednorázové čtení nebo úpravy existujících projektových souborů s ověřitelnými cestami. Příkazy, skryté cesty, odkazy a další oprávnění potřebují vaše rozhodnutí. Pravidlo platí i pro čekající požadavky. Agent si ponechá akce, které již chat povolil.

## Když agent začne novou odpověď

- **Chytrý** bere v úvahu `CONTINUE` a nedokončené kroky plánu.
- **Dokud to neskončí** pokračuje až do `DONE`. Chybějící signály mohou vyvolat další požadavky.
- **Po každé odpovědi** může pokračovat i po `DONE`. Úloha ve frontě má přednost, když je aktuální úloha dokončena.
- Pro `BLOCKED` zvolte, zda chcete poslat instrukce pro vyzkoušení jiného přístupu nebo počkat na vaši odpověď. Během čekání Enter okamžitě odešle vaši odpověď.

Výchozí zpoždění pokračování je deset sekund. Odpovědi formuláře obcházejí zpoždění. Ochrana proti opakování kontroluje změny souborů, výsledky příkazů, plánované kroky a text odpovědi. Může požádat o jiný přístup a zastavit po sobě jdoucí pokusy bez pokroku.

## Zastavit běh

Nastavte celkový limit běhu, čas zastavení nebo [rozpočet](usage.md). Odpověď, která již probíhá, může skončit po uplynutí lhůty. Udržujte editor a službu v chodu. Windows může zabránit automatickému spánku během práce. Ruční spánek nebo zavření víka může přerušit práci. Restartováním VS Code zastavíte automatické běhy ACP.

Chcete-li nechat aktuální odpověď dokončit, vypněte přepínač. **Zastavit** přeruší práci, vypne Autopilota a pozastaví frontu. Uložené profily lze znovu použít v jiných chatech v tomto pracovním prostoru. Tajné hodnoty byste měli z výzev vynechat, protože jsou odesílány zprostředkovateli při spuštění pravidla.
