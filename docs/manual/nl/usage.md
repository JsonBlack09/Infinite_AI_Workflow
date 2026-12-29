# Quota, budgetten en statistieken

## Tijd tot een pauze schatten

Open **Account & gebruik** om de resterende vijf uur en wekelijkse quota en reset tijden te zien wanneer bekend. Gebruik **Alle accounts bekijken** om ze te vergelijken. Klaar rekeningen hebben mogelijk nog geen metingen. Herhaalde aanmeldingen met dezelfde provider en e-mailadres tellen één keer mee.

![Voorbeeld van prognose en resterende vijf-uurs en wekelijkse quota](../../../media/marketplace-account-quota.png)

Het voorbeeld schat 1 h 30 min op deze rekening alleen en 14 h 48 min tot de eerste pauze met schakelen. Vouw de prognose uit voor de lokale hervattingstijd en de volgende werkperiode. Schattingen veranderen met het gebruik.

Rotatie kan providers kruisen. De prognose maakt gebruik van metingen van de huidige provider. **Meten** heeft minimaal tien minuten actieve metingen en een quotawijziging nodig. Laat 15–30 actieve minuten toe voor een meer bruikbare schatting. Wachten op een formulier telt niet als actief werk.

## Een taakbudget instellen

Open de budgetmeter bij het invoerveld. Het doel omvat de taak en de opvolging. Controles vinden plaats bij antwoordgrenzen, dus een antwoord kan eindigen over doel. Gebruik provider controles om de werkelijke kosten te beperken.

| Modus | Wanneer te gebruiken |
| --- | --- |
| **Geen limiet** | Stop handmatig. Providerlimieten blijven bestaan |
| Tokens | Volg meerdere beurten en accountwisselingen. Model API vereist gerapporteerde input- en output token counts |
| Wekelijks percentage | Wijzigingen in één account bijhouden zonder te hoeven overschakelen |

Percentagedoelen zijn beschikbaar voor Codex met ChatGPT-aanmelding en een gerapporteerd zevendaags venster. Het vijf uur venster kan niet worden geselecteerd.

Vanaf 35% gebruikt, een extra 5% betekent pauzeren rond 40% gebruikt. Andere chats op dat account kunnen dezelfde lezing verplaatsen. Controleer het budget en de wachtrij voordat u verdergaat.

## Lees de statistieken

Open de **☰ → Open de instellingen → Algemeen**. Schakel **Tokens in de chatlijst tonen** onder de taalkiezer in. Dit geldt voor elke chat in werkruimten in hetzelfde VS Code-profiel. Na een upgrade levert de eerste werkruimte die u opent met een opgeslagen voorkeur de oorspronkelijke waarde.

Klik met de rechtermuisknop op een chatnaam en kies **Statistieken**.

Kies voor details een chat of **Hele chatreeks**. Inspecteer invoer- en uitvoertokens, agenttijd, berichten, tooloproepen en gewijzigde bestanden waar beschikbaar. Vouw de keten samen voor het totaal of vouw deze uit om onderdelen te vergelijken.

- **—** betekent geen rapport, **≥** een deeltotaal en **≈** geschatte tijd.
- Input bevat al cached tokens. De uitvoer bevat redeneringstokens. Vermijd het tweemaal toevoegen van subtotalen.
- Oudere Codex chats kunnen een overeenkomend lokaal rapport ophalen zonder een modelverzoek. Als het profiel en de rapporten zijn verwijderd, kan de extensie het gebruik van de gespreksduur niet herstellen.

Probeer de [Interactief drie-chat voorbeeld](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) om een deel en de hele taak te vergelijken.
