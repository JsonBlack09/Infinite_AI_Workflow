# Rotatie en taakcontinuïteit

Wanneer een account zijn limiet bereikt, kiest de extensie automatisch het volgende beschikbare account van dezelfde of een andere provider en gaat dezelfde taak op hetzelfde tabblad verder. Hiervoor moet rotatie zijn ingeschakeld en moet er een geschikte bestemming zijn.

## Automatisch schakelen inschakelen

1. Open de **Instellingen → Verbindingen**. Meld u aan bij ten minste twee in aanmerking komende accounts. Voor API profielen schakel **Automatisch wisselen** in en geef de tools die nodig zijn voor de taak.
2. Open **Instellingen → Groepen** en [De accounts toevoegen aan een groep](groups.md). Kies onder **Draaien** een strategie en bepaal wat er gebeurt bij de limiet. Sla de groep op.
3. Klik in de accountkiezer op de groepsnaam om eerst de leden te gebruiken. Gebruik het icoon naast de naam om de strategie te veranderen. **Uit** schakelt schakelen uit.
4. Controleer de [begroting](usage.md). Een token target maakt schakelen mogelijk. Een wekelijks percentagebudget pint de taak aan één account.

## Vergelijk strategieën met elkaar

De eerste rekening is aan zijn limiet. De tweede heeft 40% wekelijkse quota over en de derde heeft 75%. Beide zijn inactief en ondersteunen de taak.

| Strategie | Volgende account |
| --- | --- |
| **In lijstvolgorde** | Het tweede account. Selectie loopt om aan het einde van de lijst |
| **Meest wekelijkse quota over** | Het derde verhaal. Dit is de standaardinstelling voor nieuwe chats. Banden volgen lijstvolgorde |

Rekeningen zonder wekelijkse metingen staan achter gemeten rekeningen. Bij geen lezingen geldt de volgorde van de lijst. Opvolging en strategiewijzigingen houden de lopende rekening. Selecteer **Auto** nogmaals om opnieuw te kiezen. Als switching is uitgeschakeld, begint **Auto** met het eerste beschikbare account en blijft daar.

## Wanneer het laatste antwoord het quotum heeft opgebruikt

Verstuur de follow-up in dezelfde chat. Een geschikt account neemt de leiding over. Anders verschijnt **Wachten op quota** naast het bericht in behandeling. Vermijd het twee keer te versturen. Als automatisch hervatten is ingeschakeld, wacht de service op de vroegst bekende reset. Als er geen resettijd is, is het standaardinterval voor opnieuw proberen tien minuten. In VS Code vink je `octoaiInfinite.autoResumeOnLimitReset` aan.

Vouw **Op de limiet** uit voor resettijden. Als quota beschikbaar is, vink dan [Toegang tot gereedschap](api.md) en [Bezig met drukke accounts](queue.md) aan. Quota en kosten van providers zijn nog steeds van toepassing.

## Wat de volgende agent ontvangt

Als het werk nooit is gestart, kan het volledige verzoek opnieuw worden geprobeerd. Bij het hervatten van werk dat u hebt geautoriseerd, wordt de agent gevraagd de uitkomst van een onderbroken actie te controleren voordat deze opnieuw wordt geprobeerd. De werkmap en opgeslagen bewerkingen blijven op hun plaats. Werk in de wachtrij wacht op de huidige taak.

De volgende account kan uw recente berichten, antwoorden, beslissingen, bestandspaden, code en controleresultaten ontvangen. De service sluit onbewerkte terminallogboeken en formuliervelden die als geheim zijn gemarkeerd uit.

**Voordat u rotatie inschakelt**, zorg ervoor dat elke potentiële provider die informatie kan ontvangen. De ontvanger kan het hele gesprek krijgen, inclusief code en gegevens die in gewone berichten zijn geplakt. Om zelf de context te controleren voordat je verzendt, gebruik je [Nieuwe chat met context](history.md).

## Hoe gespreksgeheugen werkt

Accountwijzigingen behouden discussies voordat u werk toewijst. De wizard stelt bijvoorbeeld twee groeperingsmethoden voor. Je antwoordt “de tweede” en vraagt waarom. Beide opties, uw antwoord en de vraag reizen samen. De assistent wordt gevraagd de vraag te beantwoorden. Om op een voorstel te kunnen reageren, is uw toestemming vereist.

- **Recente uitwisselingen.** De extensie leest openbare berichten in volgorde langs de geselecteerde tak, inclusief antwoorden van assistenten en openbare antwoorden op formulieren. Een kort gesprek reist volledig. Een eerdere pauze kan op de oorspronkelijke plaats verschijnen voordat een later verzoek om te hervatten wordt ontvangen.
- **Geschiedenis** Na een antwoord in een lang gesprek kan dezelfde verbinding alternatieven, redenen, beslissingen en correcties samenvatten. Dit aparte achtergrondverzoek verbruikt tokens. De extensie slaat de samenvatting en het laatste gedekte bericht lokaal op. De volgende update gebruikt die samenvatting en de daaropvolgende uitwisselingen.
- **Werkstaat.** Wanneer tools draaiden, bevatten recente oproepen hun namen en of ze geslaagd zijn, mislukt zijn of een onbekende uitkomst hebben. Bestandswijzigingen en onvoltooide stappen worden afzonderlijk weergegeven. Een discussie zonder acties heeft geen werksectie.

**Wat gebeurt er bij een schakelaar**

Een vraag blijft een vraag. Een korte “do it” volgt het voorstel waarnaar het verwijst. Openbare formuliervragen houden hun opties op volgorde. De extensie wacht op u om een open formulier te beantwoorden. Als een limiet wordt bereikt na een bevestigd eindantwoord, wacht de service op het volgende bericht. Onderbroken werk blijft onderbroken. Met de stopknop kunt u het werk betrouwbaar stoppen. Het model interpreteert vrije vorminstructies.

Als een limiet het werk onderbreekt, ontvangt de volgende agent informatie over eerdere bewerkingen. Controleer een onzekere uitkomst voordat u de bewerking herhaalt. Historische berichten en samenvattingen alleen geven geen toestemming voor acties.

**Hoeveel past er in?**

De service schat de tekstgrootte en staat maximaal 60% van het contextvenster van de ontvanger toe voor geschiedenis en het verzoek. Hierdoor blijft er ruimte over voor instructies, gereedschappen en het antwoord. U kunt het venster voor een [aangepast API](api.md) opgeven. Onbekende vensters worden standaard geschat op 8,192 tokens voor API en lokale modellen of 32,768 voor andere verbindingen. Als u het model wijzigt nadat u een concept hebt geopend, kan oudere tekst opnieuw worden ingekort. De aanvraag aan het eind blijft intact.

Bij een plotselinge limiet gebruikt de service de opgeslagen samenvatting en zoveel volgende uitwisselingen als nodig is. Zonder een samenvatting geeft het de voorkeur aan recente uitwisselingen. Een zeer lang bericht kan worden ingekort tot het einde. Bekijk belangrijke details in de [Nieuwe chat concept](history.md). Het openen ervan roept het model niet op.

De service vraagt een samenvatting tussen antwoorden in een lokale hostsessie. Met een token budget controleert het de resterende toewijzing en registreert het gebruik dat door de provider wordt gerapporteerd. Wekelijkse percentagelimieten, geldelijke limieten en geïsoleerde runtimes schakelen dit achtergrondverzoek uit. De service schakelt niet tussen accounts om een overzicht te maken.
