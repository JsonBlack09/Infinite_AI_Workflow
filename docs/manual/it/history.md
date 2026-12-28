# Cronologia e contesto della chat

## Trovare una conversazione

Cerca **Gestione della sessione** per titolo o richiesta. **Chat attive** mostra i processi in esecuzione e in attesa. **Bozze** trova i messaggi non inviati. I titoli provengono dalla prima richiesta significativa a livello locale. **Rinomina** cambia l'intera catena. **Rigenera titolo** ricostruisce il nome senza quota di modello. Usa le cartelle per organizzare le chat e [Gruppi di account](groups.md) per scegliere chi lavora su di esse.

**Locale** mostra le attività degli agenti installati e le chat del server locale. **Cloud** mostra API esterne, VS Code modelli e Claude Code cronologia disponibile. La commutazione degli elenchi non carica i file di progetto. Con un'estensione Claude Code compatibile, aggiorna la cronologia cloud per l'accesso in sola lettura. Rimane in memoria fino alla chiusura della finestra.

## Riutilizzare un prompt

Clicca nella casella di messaggio di un agente o di una chat di modelli.

1. Premere **↑** per richiamare l'ultimo prompt inviato. Premere nuovamente per tornare indietro.
2. Premere **↓** per andare avanti. Un'altra pressione dopo il prompt più recente ripristina la bozza e la posizione del cursore.
3. Per inviare nuovamente un prompt, modificalo se necessario e premi **Enter**. Le frecce non inviano mai un messaggio. L'originale rimane nella conversazione.

In un messaggio multilinea, **↑** richiama un prompt sulla prima riga e **↓** si sposta avanti sull'ultima riga. Questo include le linee che si avvolgono per adattarsi alla finestra. Altrove le frecce muovono il cursore.

Ogni chat ha la sua storia. I prompt salvati rimangono disponibili dopo un riavvio, inclusi quelli delle parti precedenti della stessa attività. Recall riporta solo il testo. Allega di nuovo i file necessari. Le bozze non inviate vivono in memoria mentre la scheda è aperta.

## Rivisitare una parte precedente

![Esempio che mostra la parte quattro sopra tre chat precedenti](../../../media/marketplace-chat-tree.png)

Dopo tre interruttori, la parte quattro è in alto. Le tre chat precedenti appaiono sotto, la più recente per prima. La ricerca trova parti compresse. Selezionare **Aprire la chat corrente** in fondo a una parte precedente per tornare indietro. Confrontate i loro [Statistiche](usage.md).

Nelle risposte lunghe, fai clic sulla richiesta aggiunta in alto per leggerla per intero. Le frecce sulla destra si spostano tra le richieste. Il contatore apre una lista con ricerca da dieci richieste caricate in poi. Copia un blocco di codice o una tabella da solo, oppure usa **Copia il testo** sotto la risposta per l'intero messaggio Markdown.

## Nuova chat con contesto

Selezionare **⋯ → Nuova chat con contesto** sulla riga desiderata. Puoi scegliere una parte precedente senza aprirla.

![Menu della riga Chat in VS Code](../../product/vscode-chat-context.png)

Controlla il contesto della conversazione nella nuova scheda e la copia della bozza di testo da una chat aperta. Rimuovere i dettagli indesiderati, controllare cartella, autorizzazioni e account, e aggiungere nuovamente gli allegati. Il modello riceve il testo quando lo invii. La chat separata inizia senza la coda originale e gli alberi di lavoro. Copia bozze importanti prima di ricaricare la finestra.

La bozza conserva gli oratori e l'ordine dei messaggi. Se vedi “la seconda opzione”, controlla che la risposta precedente includa l’elenco delle opzioni. Per una lunga discussione, vedere [Sintesi e scambi recenti](rotation.md).

## Eliminare una parte o una catena

[Esportare la conversazione](transfer.md) e salvare prima le modifiche utili all'albero di lavoro. Nella chat corrente, **⋯ → Elimina** mostra il conteggio delle parti. L'eliminazione di tutte le parti include le chat compresse. L'eliminazione di una riga precedente influisce solo su quella parte. Controllare il conteggio prima di confermare.
