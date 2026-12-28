# Aangepaste API en machtigingen

Open de **Instellingen → Verbindingen → Verbinding toevoegen → Aangepast API**. Voor een bekende service, gebruik **Cloudprovider** en vink de [catalogus](catalog.md) aan. Controleer de operator en het domein voordat u een sleutel invoert. De aanbieder kan kosten in rekening brengen voor verzoeken.

## Vul de verbinding in

1. Kies een herkenbaar label. Stel de API-indeling in op de server.
2. Enter de basis URL met zijn versie voorvoegsel. De extensie voegt het bewerkingspad toe. De tabel gebruikt een voorbeelddomein.
3. Enter het modelnummer of kies **Laadprovidermodellen**. Zet de sleutel in het sleutelveld API. Houd referenties en queryparameters buiten de URL. Voor externe servers is HTTPS vereist. Localhost kan HTTP gebruiken zonder een sleutel.
4. Sla de verbinding op en stuur een kort bericht zonder privégegevens. De eerste aanvraag controleert modeltoegang. Als modeldetectie mislukt, probeert u handmatig de exacte model-ID.

Het inschakelen van rotatie of agentmachtigingen onthult **Contextvenster in tokens (optioneel)**. Gebruik het volledige venster dat door de modelprovider is gedocumenteerd, van tokens 1,024 tot 10,000,000. Laat het veld leeg als het onbekend is. Deze instelling helpt de service [Gespreksgeschiedenis vergroten](rotation.md).

| Formaat | Basis | Resulterend pad |
| --- | --- | --- |
| OpenAI Chat voltooiingen | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Reacties op berichten | `https://example.com/v1` | `/v1/responses` |
| Antropomorfe berichten | `https://example.com/v1` | `/v1/messages` |

## Geef alleen de toegang die u nodig hebt

Nieuwe verbindingen beginnen als tekstchat. Controleer **… → Machtigingen** op de verbinding. Oudere profielen kunnen eerdere subsidies behouden.

![Een demoprofiel maakt het mogelijk om bestanden te draaien en te projecteren met commando's uitgeschakeld](../../product/connections/vscode-permissions.png)

| Toestemming | Wat er verandert |
| --- | --- |
| **Automatisch wisselen** | Dit profiel kan de taak van een ander account voortzetten. Schakel [schakelen](rotation.md) ook in de chat of groep in |
| **Projectbestanden** | Een model dat tools ondersteunt kan werken met bestanden binnen het toegangsniveau van de chat |
| **Opdrachten uitvoeren** | De provider kan commando-uitvoer ontvangen na individuele goedkeuring. Opdrachten kunnen bestanden direct openen |

Start in de alleen-lezen modus. Vraag de agent om de bestanden in een voorbeeldmap te vermelden en de titel van de README te identificeren. Vergelijk het antwoord met de redacteur. Met schrijftoegang tot de werkruimte kan het een bestand maken of een unieke passage vervangen in een bestand dat het heeft gelezen.

Bestandstools vereisen relatieve paden, bestaande mappen en UTF-8-bestanden tot 128 KiB. Verborgen paden en symlinks worden uitgesloten. Opdrachten worden tot 60 seconden uitgevoerd in de projectroot met beperkte uitvoer. Een draai staat maximaal 40 modelverzoeken en 80 tool calls toe. Elk commando vereist bevestiging, zelfs met volledige toegang.

Na HTTP 429 gebruikt de service de retry-tijd als deze is opgegeven. Schakelen slaat API profielen over die geen gereedschappen hebben die de taak al heeft gebruikt. De provider kan bestandsinhoud, commando-uitvoer en [Gesprekscontext](rotation.md#wat-de-volgende-agent-ontvangt) ontvangen. De inhoud van de ruwe bijlage is uitgesloten van deze API-overdracht. [API fouten](troubleshooting.md).
