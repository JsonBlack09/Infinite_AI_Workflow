# Problemen oplossen

Open het huidige deel van de chat. Controleer de status, account en laatste voltooide actie. In VS Code openen **Bekijken → Uitvoer → Infinite AI Workflow**. Voordat u een opdracht opnieuw probeert, controleert u de effecten ervan in de bestanden of het logboek.

## Verbindings- en antwoordproblemen

| Symptomen | Controleren en volgende stap |
| --- | --- |
| Geen **Groepen** sectie | Controleer uw versie en [De extensie bijwerken](start.md) |
| Opdrachten ontbreken of de service kan niet worden gestart | Controleer het actieve profiel, de vertrouwde map, het VSIX-platform en het opstartlogboek. Werk opslaan voordat alle vensters opnieuw worden gestart |
| Model ontbreekt | Controleer de verbindingsstatus, aanmelding en modeltoegang in dit profiel. Voor een lokale server check [Haven en ontdekking](connections.md) |
| Aanmelden vereist een lokaal venster | Met SSH, WSL of containers, gebruik een lokaal VS Code venster voor browser login |
| Agent uitvoerbaar ontbreekt | Controleer de [programmanaam](reference.md) en extensie host PATH. Start de editor opnieuw na installatie |
| Model antwoordt zonder het project te zien | Controleer de map, chatmodus, [Bestandsmachtigingen](api.md) en model tool ondersteuning |
| HTTP 401 of 403 | Controleer login, sleutel en toegang tot dat specifieke model |
| HTTP 404 | Controleer de basis URL, versievoorvoegsel en protocol. Vermijd het toevoegen van het bewerkingspad twee keer. Enter een handmatige model-ID als de ontdekking mislukt |
| HTTP 429 | Controleer de resettijd, andere in aanmerking komende accounts en de limietactie. Chat met platte tekst alleen schakelt rotatie niet in |

## Geen accountwissel

1. Controleer of de strategie is ingeschakeld en of er geen percentagebudget actief is. Voor API accounts controleer rotatie en toegang tot eerder gebruikte tools.
2. Controleer of alle in aanmerking komende groepsleden een limiet hebben bereikt. Bezette accounts en inlogproblemen hebben verschillende oplossingen.
3. Controleer [Routebeschrijving delen](sharing.md). Bekijk de actie van de aanvragende groep en vervolgens de strategie en de instelling voor delen van de eigenaar van de groep. Door één specifieke bron te selecteren blijft die grens behouden.
4. Als quota wordt geretourneerd terwijl een andere account werkt, laat u de huidige taak voltooien. Controleer welk account het volgende verzoek ontvangt.

## Een chat wordt stilgelegd of verdwijnt

Controleer de [Wachtrij](queue.md), open bewerkingen, [vragen](questions.md), rechten, budget en [Stopvoorwaarden](autopilot.md). Voor **Levering niet bevestigd** lees eerst de geschiedenis. Voor een ontbrekende chat controleer je het profiel, werkruimte, filters, **Lokaal** of **Cloud** lijst en ingeklapte delen. Laat de database intact.

## Een probleem melden

In een [Een bugrapport indienen](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), neem OS en architectuur, IDE en extensie versies, installatiemethode, verbindingstype, stappen, verwachte en werkelijke resultaten. Voeg een opgeruimd logboekfragment toe zonder accountgegevens, code, aanmeldings-URL's of sleutels.

[Een kwetsbaarheid privé melden](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Discussies](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Steun de auteur via Tribute](https://web.tribute.tg/d/Xmp). Donaties zijn optioneel en bieden geen organisatielicentie.
