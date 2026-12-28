# Installatie en eerste chat

## VS Code

1. In VS Code 1.99 of later, open **Extensies** en zoek [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) door **Darklight**. Zoek naar `Darklight.octoai-infinite` en kies **Installeren**.
2. Voor handmatige installatie, download de **VSIX** van [Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) voor Windows, Linux of macOS en de bijbehorende x64 of ARM64 architectuur. Kies **Extensies → … → Installeren vanuit VSIX...** en selecteer dat bestand.
3. Open een vertrouwde map die u kent. Selecteer het octopus icoon in de activiteitenbalk of voer **Infinite AI Workflow: Chat openen** uit in het opdrachtenpalet.
4. De interface begint in het Engels. Gebruik de globe naast de componist of **☰ → Open de instellingen → Algemeen → Interfacetaal**. Kies **Gebruik de taal van VS Code** om de editor te matchen. Het Commandopalet volgt altijd de taal van de editor.

## JetBrains

In een IDE versie 2026.1 of later, open **Instellingen → Plugins → Marktplaats**, zoek [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) en kies **Installeren**. Voor handmatige installatie vanuit 2024.3, download de JetBrains plugin ZIP voor uw platform. Selecteer het intact archief in **Instellingen → Plugins → ⚙ → Plugin installeren vanaf schijf...**.

Start opnieuw op als daarom wordt gevraagd. Open een vertrouwd lokaal project en kies **Bekijken → Gereedschap Windows → Infinite AI Workflow → Nieuwe chat**. Gebruik de acties in het gereedschapsvenster voor instellingen en licentiebeheer.

## Voordat u verzendt

Bevestig uw gebruik. In VS Code voer **Infinite AI Workflow: Licentie voor gebruik** uit. De keuze wordt lokaal opgeslagen. Individuen kunnen het project gratis gebruiken, inclusief commercieel klantwerk. Organisaties hebben een betaalde licentie nodig om namens hen te werken. Zie de [Projectvoorwaarden](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) of [Een licentie aanvragen](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Open **☰ → Open de instellingen → Verbindingen → Verbinding toevoegen** en [Kies een model of agent](connections.md).
2. Kies **Nieuwe chat** of **Opslaan en chat starten**. Voor uw eerste agent run selecteert u **Alleen-lezen** en controleert u de map.
3. Vraag “Suggereer twee velden voor een orderrapport”. Na het antwoord vraag je “Gebruik deze velden in een CSV header.” Controleer of dezelfde namen terugkomen. Deze test heeft geen privégegevens of bestandstoegang nodig.
4. Open het gesprek opnieuw vanuit de lijst. Controleer de twee berichten, verbindingsnaam en model. Als het antwoord ontbreekt, zie [Problemen oplossen](troubleshooting.md).

![Voorbeeldtaak, chatgeschiedenis en wijzigingen voor beoordeling in VS Code](../../../media/marketplace-workbench.png)

## Upgrades

Voltooi eerst actief werk. Bij het upgraden van 0.7.x, schakel de oude extensie uit, behoud de gegevens en start alle VS Code-vensters opnieuw op. Controleer de geschiedenis en accounts voordat u de oude installatie verwijdert. [Export van instellingen](transfer.md) sluit aanmeldingsgegevens uit.
