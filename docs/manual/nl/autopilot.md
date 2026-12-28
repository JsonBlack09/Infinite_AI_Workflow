# Autopilot

Autopilot stuurt instructies naar het door u geselecteerde model volgens uw regels. Het gebruikt geen extra model. Automatische runs verbruiken provider quota.

## Probeer een begeleide run

1. Open het tandwiel naast **Automatische piloot** in een nieuwe lokale chat. Het begint. Gebruik **?** voor voorbeelden.
2. Kies een profiel voordat u bewerkingsprompts bewerkt. **Alleen vragen** beantwoordt formulieren. **Autonome** zet de taak ook voort. **Nacht** stopt nieuwe runs op de volgende 08:00 lokale tijd.
3. Houd toestemmingsverzoeken ingesteld om u te vragen. Voor een eerste test, laat twee automatische runs en kies om te wachten wanneer hulp nodig is. Bekijk de instructie die is verzonden in plaats van uw antwoord. Bijvoorbeeld: “Gebruik de opmaak die al in dit project wordt gebruikt. Stop als je toegang nodig hebt tot een extern systeem.”
4. **Opslaan** laat de huidige schakelaarpositie ongewijzigd. **Opslaan en inschakelen** schakelt het in voor deze chat. Als het antwoord al compleet is, kies dan **Ga nu verder**. Een teller van **1 / 2** betekent dat één van de twee automatische runs gebruikt is.

## Drie onafhankelijke beslissingen

| Instelling | Effect |
| --- | --- |
| Automatische antwoorden | Verstuurt uw instructie voor open en nieuwe formulieren. Gewone tekstvragen blijven in de chat |
| Verzoeken om toestemming | Wacht op u, laat geselecteerde verifieerbare bewerkingen toe of weigert verzoeken |
| Automatische voortzetting | Een ander bericht verzenden na een antwoord wanneer de gekozen voorwaarde geldt |

Geselecteerde acties kunnen eenmalige lees- of bewerkingen van bestaande projectbestanden met verifieerbare paden omvatten. Opdrachten, verborgen paden, links en extra privileges hebben uw beslissing nodig. De regel geldt ook voor lopende verzoeken. De agent behoudt acties die al zijn toegestaan door de chat.

## Wanneer een andere beurt begint

- **Slim** beschouwt `CONTINUE` en onvoltooide planstappen.
- **Tot het gedaan is** gaat door tot `DONE`. Ontbrekende signalen kunnen verdere verzoeken veroorzaken.
- **Na elk antwoord** kan ook na `DONE` doorgaan. Een taak in de wachtrij krijgt voorrang wanneer de huidige taak is voltooid.
- Kies voor `BLOCKED` of u instructies wilt sturen om een andere aanpak te proberen of dat u op uw antwoord wilt wachten. Terwijl u wacht, levert Enter uw antwoord onmiddellijk.

De standaardvertraging voor hervatten is tien seconden. Formulierantwoorden omzeilen de vertraging. Herhalingsbeveiliging controleert bestandswijzigingen, opdrachtresultaten, planstappen en antwoordtekst. Het kan vragen om een andere aanpak en achtereenvolgende pogingen zonder vooruitgang stoppen.

## Een run stoppen

Stel een totale run limiet, een stop tijd of een [begroting](usage.md). Een antwoord dat al in behandeling is, kan na de deadline worden beëindigd. Houd de editor en service actief. Windows kan automatische slaap tijdens het werk voorkomen. Handmatige slaapstand of het sluiten van het deksel kan het werk onderbreken. Door VS Code opnieuw te starten, wordt de automatische uitvoering van ACP gestopt.

Zet de schakelaar uit om het huidige antwoord te laten eindigen. **Stoppen** onderbreekt het werk, schakelt Autopilot uit en pauzeert de wachtrij. Opgeslagen profielen kunnen worden hergebruikt in andere chats in deze werkruimte. Houd geheimen buiten de prompts omdat deze naar de provider worden verzonden wanneer een regel wordt geactiveerd.
