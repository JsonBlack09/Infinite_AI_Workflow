# Rotazione e continuità delle attività

Quando un account raggiunge il limite, l'estensione sceglie automaticamente il successivo account disponibile dello stesso o di un altro provider e continua la stessa attività nella stessa scheda. Ciò richiede che la rotazione sia abilitata e che la destinazione sia idonea.

## Abilitare la commutazione automatica

1. Aprire il **Impostazioni → Connessioni**. Accedi ad almeno due account idonei. Per i profili API abilitare **Rotazione automatica** e concedere gli strumenti necessari per l'attività.
2. Aprire **Impostazioni → Gruppi** e [Aggiungere gli account a un gruppo](groups.md). Sotto **Rotazione**, scegli una strategia e decidi cosa succede al limite. Salvare il gruppo.
3. Nel selettore account, fare clic sul nome del gruppo per utilizzare prima i suoi membri. Usa l'icona accanto al nome per cambiare la strategia. **Disattivato** disabilita la commutazione.
4. Controllare il [bilancio](usage.md). Un token target consente la commutazione. Un budget percentuale settimanale fissa l'attività a un account.

## Confronta le strategie

Il primo conto è al suo limite. Il secondo ha 40% quota settimanale rimanente e il terzo ha 75%. Entrambi sono inattivi e supportano il compito.

| Strategia | Prossimo account |
| --- | --- |
| **In ordine di lista** | Il secondo conto. La selezione si conclude alla fine dell'elenco |
| **Quota settimanale rimanente** | Il terzo racconto. Questo è l'impostazione predefinita per le nuove chat. Le cravatte seguono l'ordine della lista |

I conti senza letture settimanali si classificano dietro quelli misurati. Senza letture, si applica l'ordine della lista. Seguire e cambiare strategia mantenendo il conto corrente. Selezionare nuovamente **Auto** per scegliere nuovamente. Con lo switching disabilitato, **Auto** inizia con il primo account disponibile e rimane lì.

## Quando l'ultima risposta ha esaurito la quota

Invia il follow-up nella stessa chat. Un account idoneo assume il controllo. Altrimenti, accanto al messaggio in sospeso viene visualizzato **Aspettando la quota**. Evita di inviarlo due volte. Con la ripresa automatica attivata, il servizio attende il primo ripristino noto. Senza tempo di reimpostazione, l'intervallo di riprova predefinito è di dieci minuti. In VS Code selezionare `octoaiInfinite.autoResumeOnLimitReset`.

Espandere **Al limite** per i tempi di reset. Se la quota è disponibile, selezionare [Accesso al tool](api.md) e [Contatti occupati](queue.md). Si applicano ancora le quote e le tariffe del provider.

## Cosa riceve il prossimo agente

Se il lavoro non è mai iniziato, la richiesta completa può essere riprovata. Quando si riprende il lavoro autorizzato, all'agente viene chiesto di verificare il risultato di un'azione interrotta prima di riprovare. La cartella di lavoro e le modifiche salvate rimangono in posizione. Il lavoro in coda attende l'attività corrente.

Il prossimo account può ricevere i messaggi recenti, le risposte, le decisioni, i percorsi dei file, il codice e i risultati dei controlli. Il servizio esclude i log grezzi dei terminali e i campi dei moduli contrassegnati come segreti.

**Prima di abilitare la rotazione**, assicurarsi che ogni potenziale fornitore possa ricevere queste informazioni. Il destinatario può ottenere l'intera conversazione, compreso il codice e i dati incollati nei messaggi ordinari. Per controllare il contesto prima di inviare, usa [Nuova chat con contesto](history.md).

## Come funziona la memoria di conversazione

Le modifiche all'account preservano le discussioni prima di assegnare qualsiasi lavoro. Ad esempio, la procedura guidata suggerisce due metodi di raggruppamento. Rispondi “il secondo” e chiedi perché. Entrambe le opzioni, la tua risposta e la domanda viaggiano insieme. L'assistente è invitato a rispondere alla domanda. Agire su una proposta richiede il tuo consenso.

- **Scambi recenti.** L'estensione legge i messaggi pubblici in ordine lungo il ramo selezionato, comprese le risposte dell'assistente e le risposte pubbliche ai moduli. Una breve conversazione viaggia in pieno. Una pausa precedente può apparire nel suo posto originale prima di una richiesta successiva di ripresa.
- **Storia** Dopo una risposta in una lunga conversazione la stessa connessione può riassumere alternative, ragioni, decisioni e correzioni. Questa richiesta separata in background consuma token. L'estensione memorizza il riepilogo e l'ultimo messaggio coperto localmente. Il prossimo aggiornamento utilizza il riepilogo e gli scambi successivi.
- **Stato di lavoro.** Quando gli strumenti sono in esecuzione, le chiamate recenti includono i loro nomi e se hanno avuto successo, fallito o hanno un risultato sconosciuto. Le modifiche ai file e i passaggi incompleti vengono visualizzati separatamente. Una discussione senza azioni non ha sezione di lavoro.

**Cosa succede ad un interruttore**

Una domanda rimane una domanda. Un breve “fai” segue la proposta a cui si riferisce. Le domande del modulo pubblico mantengono le opzioni in ordine. L'estensione attende che tu risponda a un modulo aperto. Se un limite viene raggiunto dopo una risposta finale confermata, il servizio attende il messaggio successivo. Il lavoro in pausa rimane in pausa. Utilizzate il pulsante di arresto per interrompere il lavoro in modo affidabile. Il modello interpreta le istruzioni a forma libera.

Se un limite interrompe il lavoro, l'agente successivo riceve informazioni sulle operazioni precedenti. Controllare un risultato incerto prima di ripetere l'operazione. I messaggi storici e i riassunti da soli non autorizzano le azioni.

**Quanto si adatta**

Il servizio stima la dimensione del testo e consente fino a 60% della finestra contestuale del destinatario per la cronologia e la richiesta. Questo lascia spazio per le istruzioni, gli strumenti e la risposta. È possibile specificare la finestra per un [personalizzato API](api.md). Le finestre sconosciute di default sono una stima dei token 8,192 per API e modelli locali o 32,768 per altre connessioni. Cambiare il modello dopo aver aperto una bozza potrebbe accorciare nuovamente il testo più vecchio. La richiesta alla fine rimane intatta.

In caso di improvviso limite il servizio utilizza il riepilogo salvato e tutti gli scambi successivi che risultano necessari. Senza un riassunto favorisce gli scambi recenti. Un messaggio molto lungo può essere abbreviato fino alla fine. Rivedere i dettagli importanti nella [Nuova chat](history.md). Aprirlo non richiama il modello.

Il servizio richiede un riepilogo tra le risposte in una sessione host locale. Con un budget token, controlla la quota rimanente e registra l'utilizzo segnalato dal provider. Limiti percentuali settimanali, limiti monetari e runtime isolati disabilitano questa richiesta in background. Il servizio non cambia gli account per preparare un riepilogo.
