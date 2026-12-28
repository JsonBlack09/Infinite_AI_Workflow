# Twee groepen met 6 en 10 accounts

Twee groepen kunnen elkaar helpen zonder een extra stap voor toestemming. Als **Geavanceerde instellingen** uit staat, is delen al toegestaan.

## Wederzijdse toegang instellen

Open elke groep onder **Instellingen → Groepen**. Controleer deze instellingen op het tabblad **Draaien** en sla elke groep op.

| Instelling | Groep A | Groep B |
| --- | --- | --- |
| Leden | A1…A6 | B1…B10 |
| Automatisch schakelen | Meest wekelijkse quota over | Meest wekelijkse quota over |
| Wanneer de groep zijn grenzen bereikt | Gebruik elk beschikbaar account | Gebruik elk beschikbaar account |
| Geavanceerde instellingen | Uit | Uit |

Selecteer **A** in de chat. Veronderstel dat alle leden zijn aangemeld, de tools ondersteunen die de taak nodig heeft en de enige beschikbare accounts zijn. Schakel het wekelijkse percentagebudget uit.

1. Zolang A een in aanmerking komend lid met quota heeft, gebruikt A zijn eigen accounts. Meer quota in B alleen zal geen schakelaar activeren.
2. Als alle zes de accounts hun limiet hebben bereikt, biedt B een lid aan. Onder even drukke accounts met meetwaarden kiest B het hoogste percentage van het resterende wekelijkse quotum.
3. Zelfs als alle tien leden bezig zijn, kan een geschikt lid van B met quota parallel een andere taak starten, afhankelijk van de servicecapaciteit.
4. Als de quota van A halverwege de taak opnieuw wordt ingesteld, blijft de actieve taak bij B. De volgende aanvraag kan terugkeren naar A. Dit werkt in beide richtingen.

**Gewerkt voorbeeld.** Bij gelijke belasting en geen wekelijkse metingen, retourneerde een testserver HTTP 429 voor elk lid van de oorspronkelijke groep. A1 → … → A6 → B1 · B1 → … → B10 → A1. De werkelijke bestelling varieert met beschikbaarheid, lading en quotametingen.

## Eén richting wijzigen

De actie op de limiet bepaalt waar het werk van deze groep kan gaan. Delen bepaalt of andere groepen de leden van deze groep kunnen gebruiken.

| Wijzigen van de oorspronkelijke instelling | Kan A B gebruiken? | Kan B A gebruiken? |
| --- | --- | --- |
| De oorspronkelijke instellingen behouden | Ja | Ja |
| Stel B in op **Wacht op reset** | Ja | Nee |
| Schakel geavanceerde instellingen in B in en schakel delen daar uit | Nee | Ja |
| Zet beide op **Wacht op reset** | Nee | Nee |

Deze tabel gaat uit van een actieve strategie in beide groepen. Als je **Uit** onder **Automatisch schakelen** in B kiest, stopt B met het aanbieden van een kandidaat en schakelt automatisch over naar A.

## Beperk de reikwijdte

- **Alleen A en B.** De brede optie kan een toekomstige derde groep of ongegroepeerde rekeningen omvatten. Zet **Een andere groep gebruiken** in elk en kies de andere bij naam.
- **Alleen het werk van deze groep.** Selecteer **Wacht op reset** en schakel delen uit in de geavanceerde instellingen. Wijs deze specifieke groep toe aan de chat. **Auto** heeft een bredere reikwijdte.
- **Deel, één taak tegelijk.** In de eigenaar groep, laat meerdere taken toe en schakel de geneste parallelle optie uit. Schakel beide uit als u ook wilt voorkomen dat een wachtende taak wordt toegewezen aan een specifiek account.

## Als de chat wacht

Controleer [Account selectie](groups.md) en [wachtrijstatus](queue.md). Een druk account, een mislukte login en ontbrekende toolrechten zijn afzonderlijke problemen. Als alle in aanmerking komende quota zijn opgebruikt, vink dan [Automatisch CV maken](rotation.md) aan. Een samenvatting van uw werk kan een andere provider bereiken.
