# Export, import en privacy

## Kies het juiste bestand

| Doel | Actie | Uitgesloten |
| --- | --- | --- |
| Accounts en voorkeuren verplaatsen | Exporteren en importeren `.octoai` of JSON | Chats, tokens, wachtwoorden en API sleutels |
| Houd een leesbaar gesprek | Exporteer chat naar Markdown of JSON | Bijlage-inhoud en gereedschapslogboeken |
| Aanmelding behouden voordat u bijwerkt | Maak een aparte beveiligde back-up en test herstel | Zelfs exports van met een wachtwoord beveiligde instellingen sluiten aanmeldingsgegevens uit |

## Voorkeuren verplaatsen

1. Open in een vertrouwde werkruimte **☰ → Open de instellingen → Exporteren**. De besturingselementen worden in de koptekst weergegeven als pijlen in smalle deelvensters.
2. Selecteer accounts, standaardinstellingen voor provider en model, automatisch hervatten en alle gewenste Autopilot-profielen. Bekijk etiketten en instructies voor persoonlijke informatie.
3. Kies een met een wachtwoord beveiligd `.octoai` bestand. Bewaar het wachtwoord apart. Leesbaar JSON is alleen geschikt als u de toegang tot de inhoud controleert.
4. Kies op de bestemming **Importeren** en bekijk toevoegingen en wijzigingen. Bestaande accounts behouden hun volgorde en instellingen. Nieuwe AutoPilot-profielen worden in deze werkruimte uitgeschakeld weergegeven.
5. Open **Verbindingen → Aanmelden** voor elk nieuw account. Voer het protocol, eindpunt, model en sleutel opnieuw in in de Model API instellingen. Controleer de rechten en voer een [Een korte test](start.md) uit terwijl de oorspronkelijke installatie nog beschikbaar is.

## Accountgroepen verplaatsen

Kies elk lid van elke groep. Als A B gebruikt, neem dan ook alle B mee. Gedeeltelijke en lege groepen worden overgeslagen. Als u alleen modelinstellingen exporteert, worden groepen uitgesloten. Importeren slaat groepen over die conflicteren op naam, ID of lidmaatschap met een opgeslagen groep. Controleer de actie bij de limiet en wijst groepen opnieuw toe aan chatmappen.

## Een gesprek opslaan

Selecteer **⋯ → Exporteer chat…** op de chatrij. Kies een deel of de hele ketting. Het bestand bevat verzoeken, antwoorden, tijdstempels en namen van bijlagen. Chat JSON kan niet als instellingen worden geïmporteerd. Verwijder privégegevens en code voordat u een bestand deelt.

## Waar data leeft

De service slaat de [Samenvatting van eerdere berichten](rotation.md) en de ID van het laatste bericht dat het dekt op in de chatdatabase. Export van instellingen sluit beide uit.

Tekstverbindingen behoren tot uw VS Code profiel. Hun sleutels en browsergegevens gebruiken SecretStorage. Tekst en ACP geschiedenis zijn afhankelijk van de werkruimte. De service slaat gesprekken, wachtrijen en statistieken op in lokale SQLite. Aanmelden kan afhankelijk zijn van de opslag van systeemreferenties en afzonderlijke CLI-profielen. Concepten in het geheugen kunnen verdwijnen wanneer de weergave wordt gesloten.

Als u de aanmelding tijdens een upgrade wilt behouden, maakt u een afzonderlijke back-up van de accountlijst, het verbindingsbeleid en het verificatiemateriaal dat voor elke aanmeldingsmethode geschikt is. Bescherm de back-up, sluit gesprekken uit en test herstel buiten het werkprofiel. Houd de oorspronkelijke installatie intact als de verificatie mislukt. Voor ingetrokken sessies moet u zich mogelijk opnieuw aanmelden.
