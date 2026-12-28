# Installazione e prima chat

## VS Code

1. In VS Code 1.99 o successivamente, aprire **Estensioni** e trovare [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) da **Darklight**. Cercare `Darklight.octoai-infinite` e scegliere **Installa**.
2. Per l'installazione manuale, scaricare **VSIX** da [Rilascio](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) per Windows, Linux o macOS e l'architettura x64 o ARM64 corrispondente. Scegliere **Estensioni → … → Installazione da VSIX...** e selezionare il file.
3. Apri una cartella attendibile che conosci. Selezionare l'icona del polpo nella barra delle attività o eseguire **Infinite AI Workflow: Apri la chat** nella tavolozza dei comandi.
4. L'interfaccia inizia in inglese. Usa il globo accanto al compositore o **☰ → Apri impostazioni → Generali → Lingua dell’interfaccia**. Scegli **Usa la lingua di VS Code** per abbinare l'editor. La tavolozza dei comandi segue sempre la lingua dell'editor.

## JetBrains

In una versione IDE 2026.1 o successiva, aprire **Impostazioni → Plugin → Marketplace**, trovare [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) e scegliere **Installa**. Per l'installazione manuale da 2024.3, scaricare il plugin ZIP JetBrains per la vostra piattaforma. Selezionare l'archivio intatto in **Impostazioni → Plugin → ⚙ → Installare Plugin da Disk...**.

Riavviare se richiesto. Aprire un progetto locale attendibile e scegliere **Visualizza → Strumento Windows → Infinite AI Workflow → Nuova chat**. Utilizzare le azioni della finestra degli strumenti per le impostazioni e la gestione delle licenze.

## Prima di inviare

Conferma l'utilizzo. In VS Code eseguire **Infinite AI Workflow: Licenza di utilizzo**. La scelta viene memorizzata localmente. Gli individui possono utilizzare il progetto gratuitamente, compreso il lavoro commerciale dei clienti. Le organizzazioni hanno bisogno di una licenza a pagamento per lavorare per loro conto. Vedere [Termini del progetto](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) o [Richiedi una licenza](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Aprire **☰ → Apri impostazioni → Connessioni → Aggiungi connessione** e [Scegli un modello o un agente](connections.md).
2. Selezionare **Nuova chat** o **Salva e avvia la chat**. Per la prima esecuzione dell'agente selezionare **Sola lettura** e controllare la cartella.
3. Chiedi “Suggerisci due campi per un report sugli ordini”. Dopo la risposta chiedi “Usa questi campi in un’intestazione CSV”. Controlla che gli stessi nomi vengano riportati. Questo test non richiede l'accesso a dati privati o file.
4. Riapri la conversazione dall'elenco. Controllare i due messaggi, nome della connessione e modello. Se la risposta manca, vedere [Risoluzione dei problemi](troubleshooting.md).

![Esempio di attività, cronologia chat e modifiche per la revisione in VS Code](../../../media/marketplace-workbench.png)

## Aggiornamenti

Termina prima il lavoro attivo. Quando si aggiorna da 0.7.x, disabilitare la vecchia estensione, mantenere i suoi dati e riavviare tutte le finestre VS Code. Verificare la cronologia e gli account prima di rimuovere la vecchia installazione. [Esportazione delle impostazioni](transfer.md) esclude i dati di accesso.
