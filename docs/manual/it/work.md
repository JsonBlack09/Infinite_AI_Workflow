# Lavorare con i file di progetto

## Scegli la cartella e il modello

Usa il controllo della cartella accanto al pulsante Nuova chat. Inizia in una directory vuota, sottocartella o checkout Git. L'estensione mantiene la sottocartella scelta e lascia la creazione del repository a te. Scegli una cartella per una nuova chat. Dopo l'inizio del lavoro, cambiando cartelle si apre una scheda separata e lascia l'attività originale e la bozza intatte.

Scegliere un modello disponibile e un livello di ragionamento se supportato. Le scelte del provider possono differire. Ricontrollare il ragionamento dopo aver cambiato i modelli. In una chat supportata, `/status` mostra la configurazione di esecuzione.

## Scegliere l'accesso

| Modalità | Adatto per la |
| --- | --- |
| **Sola lettura** | Esplorazione del codice e pianificazione delle modifiche |
| **Area di lavoro** | Modifiche di progetto con richieste di autorizzazione per la revisione |
| **Accesso completo** | Attività attendibili che richiedono comandi o file esterni al progetto. I prompt ordinari possono essere ignorati |

In una chat locale Codex o Claude Code, usare il controllo di accesso accanto al campo del messaggio o inserire `/permissions read-only`, `/permissions write` o `/permissions full-access`. La modifica dell'accesso durante un'esecuzione interrompe il passaggio corrente e riprende l'attività con le nuove autorizzazioni. Le azioni precedenti rimangono in vigore. La ripresa può utilizzare quota.

I profili API hanno [Permessi aggiuntivi](api.md). Con ACP il programma installato controlla l'accesso. Autopilot gestisce solo le richieste che raggiungono effettivamente la chat.

## Esempio di correzione con un risultato verificabile

1. Usa `git status --short` in un checkout di prova per registrare le modifiche in sospeso. Inizia con **Sola lettura**.
2. Chiedi “Trova la funzione di esportazione CSV. Spiega cosa succede a una virgola all’interno di un nome di prodotto e suggerisci un test minimo”. Verifica il percorso e la funzione nel progetto.
3. Rivedi il piano e passa a **Area di lavoro**. Chiedi un test di regressione con `Coffee, whole bean`, una riproduzione e una correzione. Rivedere separatamente il comando di test suggerito.
4. Usare `/diff` o la vista Git dell'editor. Verificare che l'analisi di CSV produca un singolo campo contenente la virgola e che i test esistenti siano passati. Confronta i file modificati con il passo uno.

Usare la [Coda di chat](queue.md) per modifiche dipendenti in un checkout. Scegli cartelle di lavoro separate per un lavoro indipendente. Salvare le modifiche necessarie all'albero di lavoro prima di eliminare un'attività precedente.
