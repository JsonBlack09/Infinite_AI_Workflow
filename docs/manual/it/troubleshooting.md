# Risoluzione dei problemi

Aprire la parte corrente della chat. Controllare lo stato, l'account e l'ultima azione completata. In VS Code aprire **Visualizza → Output → Infinite AI Workflow**. Prima di riprovare un comando, controllare i suoi effetti nei file o nel log.

## Problemi di connessione e risposta

| Sintomi | Controllo e prossimo passo |
| --- | --- |
| Nessuna sezione **Gruppi** | Controlla la versione e [Aggiornare l'estensione](start.md) |
| Comandi mancanti o servizio non avviato | Controllare il profilo attivo, la cartella attendibile, la piattaforma VSIX e il registro di avvio. Salvare il lavoro prima di riavviare tutte le finestre |
| Modello mancante | Controlla lo stato della connessione, l'accesso e l'accesso al modello in questo profilo. Per un server locale controllare [Porto e scoperta](connections.md) |
| L'accesso richiede una finestra locale | Con SSH, WSL o container, usare una finestra locale VS Code per il login al browser |
| Agente eseguibile mancante | Verificare il PATH [nome del programma](reference.md) e dell'host dell'estensione. Riavviare l'editor dopo l'installazione |
| Modello risponde senza vedere il progetto | Controllare la cartella, la modalità chat, [Permessi del file](api.md) e il supporto per gli strumenti di modellazione |
| HTTP 401 o 403 | Controlla login, chiave e accesso a quel modello specifico |
| HTTP 404 | Controllare base URL, prefisso di versione e protocollo. Evitare di aggiungere il percorso dell'operazione due volte. Enter un ID modello manuale se il rilevamento fallisce |
| HTTP 429 | Controlla il tempo di ripristino, altri account idonei e azione di limite. La chat di testo semplice da sola non abilita la rotazione |

## Nessun cambio di account

1. Verifica che la strategia sia abilitata e che non sia attiva alcuna percentuale di budget. Per gli account API controllare la rotazione e l'accesso agli strumenti precedentemente utilizzati.
2. Verificare che tutti i membri idonei del gruppo siano al limite. Gli account occupati e i problemi di accesso hanno rimedi diversi.
3. Selezionare [Condividere le indicazioni](sharing.md). Rivedere l'azione del gruppo richiedente, quindi la strategia e l'impostazione di condivisione del gruppo proprietario. Selezionando una sorgente specifica si mantiene quel confine.
4. Se viene restituita la quota mentre un altro account è attivo, lasciare che l'attività corrente finisca. Controllare quale account riceve la richiesta successiva.

## Una chat si blocca o scompare

Controlla [Coda](queue.md), modifiche aperte, [domande](questions.md), permessi, budget e [Condizioni di stop](autopilot.md). Per **Consegna non confermata** leggere prima la storia. Per una chat mancante controlla il profilo, l'area di lavoro, i filtri, l'elenco **Locale** o **Cloud** e le parti compresse. Lasciare il database intatto.

## Segnala un problema

In un [Segnalazione di bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), includere OS e architettura, IDE e versioni di estensione, metodo di installazione, tipo di connessione, passi, risultati attesi e effettivi. Allega un estratto di registro pulito senza dettagli dell'account, codice, URL di accesso o chiavi.

[Segnala una vulnerabilità in privato](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Discussioni](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Sostenere l'autore tramite Tributo](https://web.tribute.tg/d/Xmp). Le donazioni sono facoltative e non forniscono una licenza per l'organizzazione.
