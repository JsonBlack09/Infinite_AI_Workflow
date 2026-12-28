# Personalizzazione API e autorizzazioni

Aprire il **Impostazioni → Connessioni → Aggiungi connessione → Personalizzato API**. Per un servizio noto, utilizzare **Provider cloud** e selezionare [Catalogo](catalog.md). Verificare l'operatore e il dominio prima di inserire una chiave. Il fornitore può addebitare le richieste.

## Compilare la connessione

1. Scegli un'etichetta riconoscibile. Impostare il formato API in base al server.
2. Enter la base URL con il suo prefisso di versione. L'estensione aggiunge il percorso dell'operazione. La tabella utilizza un dominio di esempio.
3. Enter l'ID del modello o scegliere **Modelli di fornitore di carico**. Inserire la chiave nel campo chiave API. Tenere le credenziali e i parametri di query fuori dalla URL. I server remoti richiedono HTTPS. Localhost può usare HTTP senza una chiave.
4. Salvare la connessione e inviare un breve messaggio senza dati privati. La prima richiesta controlla l'accesso al modello. Se il rilevamento del modello non riesce, provare a trovare manualmente l'ID del modello esatto.

Abilitare la rotazione o le autorizzazioni degli agenti rivela **Finestra di contesto in token (facoltativa)**. Utilizzare la finestra completa documentata dal provider del modello, dai token 1,024 ai token 10,000,000. Lasciare vuoto se sconosciuto. Questa impostazione aiuta il servizio [Stimare quanto spazia la cronologia delle chat](rotation.md).

| Formato | Base | Percorso risultante |
| --- | --- | --- |
| OpenAI Completamento della chat | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Risposte a domande | `https://example.com/v1` | `/v1/responses` |
| Messaggi antropici | `https://example.com/v1` | `/v1/messages` |

## Concedi solo l'accesso di cui hai bisogno

Le nuove connessioni iniziano come chat di testo. Controllare **… → Autorizzazioni** sulla connessione. I profili più vecchi possono mantenere le sovvenzioni precedenti.

![Un profilo demo consente la rotazione e il progetto di file con comandi disabilitati](../../product/connections/vscode-permissions.png)

| Autorizzazione | Cosa cambia |
| --- | --- |
| **Rotazione automatica** | Questo profilo può continuare l'attività di un altro account. Abilita [commutazione](rotation.md) anche nella chat o nel gruppo |
| **File del progetto** | Un modello che supporta gli strumenti può lavorare con i file all'interno del livello di accesso della chat |
| **Esegui comandi** | Il provider può ricevere l'output del comando dopo l'approvazione individuale. I comandi possono accedere direttamente ai file |

Avviare in modalità di sola lettura. Chiedi all'agente di elencare i file in una cartella di esempio e identificare il titolo README. Confronta la risposta con l'editor. Con l'accesso in scrittura all'area di lavoro può creare un file o sostituire un passaggio unico in un file che ha letto.

Gli strumenti di file richiedono percorsi relativi, directory esistenti e file UTF-8 fino a 128 KiB. I percorsi nascosti e i collegamenti simbolici sono esclusi. I comandi vengono eseguiti alla radice del progetto per un massimo di 60 secondi con output limitato. Un turno consente fino a 40 richieste di modelli e 80 chiamate di tool. Ogni comando richiede conferma anche con accesso completo.

Dopo HTTP 429 il servizio utilizza il tempo di riprova se fornito. Il passaggio salta i profili API che non hanno strumenti che l'attività ha già utilizzato. Il provider può ricevere il contenuto del file, l'output del comando e [Contenuto della conversazione](rotation.md#cosa-riceve-il-prossimo-agente). I contenuti grezzi degli allegati sono esclusi da questo passaggio API. [API Errori di sistema](troubleshooting.md).
