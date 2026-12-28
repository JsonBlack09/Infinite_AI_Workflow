# Aansluitingen en modellen

Open de **☰ → Open de instellingen → Verbindingen → Verbinding toevoegen**. Bepaal wat het model moet zien.

| Doel | Verbinding | Controleren |
| --- | --- | --- |
| Plakcode uitleggen | Tekstchat met vrienden | Verstuurt het gesprek zonder projecttools |
| Een bug vinden en oplossen | Geïnstalleerde agent of [API profiel](api.md) met tools | Werkmap, model en machtigingen |
| Doorgaan over quotalimieten heen | Twee of meer in aanmerking komende accounts | Rotatievergunning en compatibele hulpmiddelen op elk |
| Werken via een lokaal ACP programma | ACP agent | Het uitvoerbare bestand is zichtbaar voor de editor en ingelogd |

![Vier aansluittypen in VS Code](../../product/connections/vscode-add.png)

## Lokale modellen

1. Start Ollama of LM Studio, laad een model en activeer de API server.
2. Open de **Het lokale model**. De extensie controleert `http://127.0.0.1:11434/v1` voor Ollama en `http://127.0.0.1:1234/v1` voor LM Studio.
3. Voor een andere poort, kies **Andere lokale server** en voer de basis URL in. Kies een model of voer het exacte ID in.
4. Als u een lege lijst ziet, test u de detectie van de extensiehost. Voor Ollama in PowerShell, voer het volgende commando uit.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Een lijst met ID's bevestigt catalogustoegang. Stuur een kort chatbericht om de conclusie te controleren. Vervangende poort `1234` voor LM Studio.

## Editormodellen en cloudservices

- **VS Code modellen zoeken** toont modellen die de editor beschikbaar stelt. Controleer de providerextensie en meld u aan in hetzelfde profiel.
- Voor **OpenRouter** of **Het omhelzen van Gezicht** logt u in via de browser vanuit een lokaal VS Code-venster. Vul indien nodig de openbare applicatie-ID in bij **Hugging Face · Geavanceerd zoeken**.
- Zoek onder **Cloudprovider** op naam of domein. Voor een ander adres, stel een [aangepast API](api.md) in.

## Geïnstalleerde agents

Installeer voor Codex of Claude Code het bijbehorende programma. Selecteer **Geïnstalleerde agent → Aanmelden**, voltooi de aanmelding en controleer de accountstatus. In VS Code, **Aanmeldlink kopiëren** naast Codex login kunt u een browser kiezen op dezelfde machine. Laat de editor open. Bij het opnieuw kopiëren krijgt u dezelfde link totdat deze is voltooid, geannuleerd of verlopen. Houd deze link privé.

ACP verbindt chat met een agentprogramma. Meld u aan via de editor terminal. Google Antigravity gebruikt `agy acp --login`, Mistral Vibe gebruikt `vibe` en Kimi Code gebruikt `kimi login`. De [Uitvoerbare bestanden voor chat](reference.md) kan afwijken van login commando's. Start de editor opnieuw op nadat PATH is gewijzigd. Het agentprogramma beheert de tools en machtigingen.

## Verbindingen beheren

Chat toont ingeschakelde verbindingen. Ster vaak gebruikte modellen. U kunt het model en het redeneerniveau afzonderlijk opslaan voor elke ondersteunde agent. Laat deze velden leeg voor standaard providers.

Als u pauzeert, wordt de verbinding verborgen en blijven de referenties en de geschiedenis behouden. Controleer de naam voordat u **… → Account verwijderen »** kiest. Voor een gekoppelde tekstverbinding kunt u terugkeren naar de alleen-chatmodus terwijl u de tekstverbinding behoudt. Bekijk [Toegang tot project](work.md) voordat u aan bestanden werkt.
