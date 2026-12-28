# Collegamenti e modelli

Aprire il **☰ → Apri impostazioni → Connessioni → Aggiungi connessione**. Decidi cosa deve vedere il modello.

| Obiettivo | Collegamento | Controllo |
| --- | --- | --- |
| Spiegare il codice incollato | Chat di testo | Invia la conversazione senza strumenti di progetto |
| Trovare e correggere un bug | Agente installato o [Profilo API](api.md) con strumenti | Cartella di lavoro, modello e autorizzazioni |
| Continuare oltre i limiti della quota | Due o più conti idonei | Permesso di rotazione e strumenti compatibili su ciascuno |
| Lavorare attraverso un programma locale ACP | ACP agente | L'eseguibile è visibile all'editor e firmato in |

![Quattro tipi di connessione in VS Code](../../product/connections/vscode-add.png)

## Modelli locali

1. Avviare Ollama o LM Studio, caricare un modello e abilitare il server API.
2. Aprire il **Il modello locale**. L'estensione controlla `http://127.0.0.1:11434/v1` per Ollama e `http://127.0.0.1:1234/v1` per LM Studio.
3. Per una porta diversa, scegliere **Altro server locale** e inserire la base URL. Scegli un modello scoperto o inserisci il suo ID esatto.
4. Per un elenco vuoto, testare il rilevamento dall'host dell'estensione. Per Ollama in PowerShell, eseguire il seguente comando.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Un elenco di ID conferma l'accesso al catalogo. Invia un breve messaggio di chat per verificare l'inferenza. Porta sostitutiva `1234` per LM Studio.

## Modelli di editor e servizi cloud

- **Trova VS Code modelli** mostra i modelli che l'editor mette a disposizione. Controllare l'estensione del provider e accedere con lo stesso profilo.
- Per **OpenRouter** o **Abbraccio facciale**, accedere tramite il browser da una finestra locale VS Code. Se necessario, inserire l'ID dell'applicazione pubblica sotto **Hugging Face · Avanzato**.
- Sotto **Provider cloud**, cerca per nome o dominio. Per un indirizzo diverso, impostare un [personalizzato API](api.md).

## Agenti installati

Per Codex o Claude Code, installare il programma corrispondente. Seleziona **Agente installato → Accedi**, completa l'accesso e verifica lo stato dell'account. In VS Code, **Copia link di accesso** accanto a Codex il login permette di scegliere un browser sulla stessa macchina. Lasciare l'editor aperto. Copiando nuovamente si restituisce lo stesso link fino al completamento, cancellazione o scadenza. Mantieni questo link privato.

ACP collega la chat a un programma agente. Accedi tramite il terminale dell'editor. Google Antigravity utilizza `agy acp --login`, Mistral Vibe utilizza `vibe` e Kimi Code utilizza `kimi login`. Il [Programmi per chat](reference.md) può differire dai comandi di login. Riavviare l'editor dopo le modifiche PATH. Il programma agente controlla i suoi strumenti e autorizzazioni.

## Gestire le connessioni

Chat mostra le connessioni abilitate. Modelli Star frequentemente utilizzati. È possibile salvare il modello e il livello di ragionamento separatamente per ogni agente supportato. Lasciare questi campi vuoti per i provider predefiniti.

La messa in pausa nasconde la connessione e mantiene le credenziali e la cronologia. Controllare il nome prima di scegliere **… → Eliminare l'account**. Per una connessione di testo collegata, puoi tornare alla modalità di sola chat mantenendo la connessione di texto. Rivedere [Accesso al progetto](work.md) prima di lavorare sui file.
