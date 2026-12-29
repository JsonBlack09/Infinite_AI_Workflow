# Werken met projectbestanden

## Kies de map en het model

Gebruik de mapbesturing naast de knop Nieuwe chat. Begin in een lege map, submap of Git checkout. De extensie houdt de submap die je hebt gekozen en laat het aanmaken van de repository aan jou over. Kies een map voor een nieuwe chat. Nadat het werk is begonnen, wordt bij het wisselen van mappen een apart tabblad geopend en blijven de oorspronkelijke taak en concept intact.

Kies een beschikbaar model en redeneerniveau als dit wordt ondersteund. Provider keuzes kunnen verschillen. Hercontroleer redenering na het veranderen van modellen. In een ondersteunde chat toont `/status` de run configuratie.

## Kies een toegang

| Modus | Geschikt voor alle merken |
| --- | --- |
| **Alleen-lezen** | Code en planningswijzigingen verkennen |
| **Werkruimte** | Projectbewerkingen met toestemmingsverzoeken voor beoordeling |
| **Volledige toegang** | Vertrouwde taken waarvoor opdrachten of bestanden buiten het project nodig zijn. Gewone prompts kunnen worden overgeslagen |

In een lokale Codex of Claude Code chat, gebruik de toegangscontrole naast het invoerveld of voer `/permissions read-only`, `/permissions write` of `/permissions full-access` in. Als u de toegang tijdens een uitvoering wijzigt, wordt de huidige stap onderbroken en wordt de taak hervat met de nieuwe machtigingen. Eerdere acties blijven van kracht. Hervatten kan quota gebruiken.

API profielen hebben [Aanvullende machtigingen](api.md). Met ACP controleert het geïnstalleerde programma de toegang. Autopilot verwerkt alleen verzoeken die daadwerkelijk de chat bereiken.

## Voorbeeld van een oplossing met een verifieerbaar resultaat

1. Gebruik `git status --short` in een test checkout om lopende wijzigingen op te nemen. Begin met **Alleen-lezen**.
2. Vraag “Zoek de CSV export functie. Leg uit wat er gebeurt met een komma in een productnaam en stel een minimale test voor.” Verifieer het pad en de functie in het project.
3. Bekijk het plan en schakel over naar **Werkruimte**. Vraag om een regressietest met `Coffee, whole bean`, een reproductie en een fix. Bekijk de voorgestelde testopdracht afzonderlijk.
4. Gebruik `/diff` of de Git-weergave van de editor. Controleer of het parseren van de CSV een enkel veld produceert dat de komma bevat en dat bestaande tests geslaagd zijn. Vergelijk de gewijzigde bestanden met stap één.

Gebruik de [chatwachtrij](queue.md) voor afhankelijke bewerkingen in één checkout. Kies aparte werkmappen voor onafhankelijk werk. Sla alle wijzigingen in de werkboom op die u nodig hebt voordat u een oudere taak verwijdert.
