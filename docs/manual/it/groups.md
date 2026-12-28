# Gruppi di account

Un gruppo di account determina chi può eseguire un'attività. Una cartella chat organizza le conversazioni. È possibile assegnare un gruppo a una cartella. Vedi [Due gruppi con account 6 e 10](sharing.md) per un esempio completo.

## Creare e selezionare un gruppo

1. Aprire il **Impostazioni → Connessioni**. Abilita gli account, completa l'accesso e consenti [Rotazione automatica](api.md) sui profili partecipanti API.
2. Selezionare **Impostazioni → Gruppi → Nuovo gruppo di lavoro**. Scegli un nome univoco fino a 60 caratteri. I nomi sono insensibili alle maiuscole.
3. Aggiungi membri nella scheda **Account**. Ogni account appartiene al massimo a un gruppo. Usa **…** su un membro per riordinarlo o spostarlo tra i gruppi.
4. Sotto **Rotazione**, impostare la strategia e l'azione da intraprendere al limite. Selezionare **Salvare il gruppo**.
5. Fai clic su **Nome del gruppo** nel selettore di account per selezionarlo per la tua prossima richiesta. L'icona a sinistra cambia la strategia del gruppo. Controllare il nome prima di inviare. È anche possibile assegnare un gruppo quando si crea o si rinomina una cartella di chat. **Nessuna restrizione di gruppo** rimuove l'assegnazione.

![La scheda Account mostra sei membri e un menu su ogni riga](../../product/vscode-groups-members-0928.png)

## Scegli un altro gruppo al limite

![Il gruppo di sviluppo usa l'ordine della lista e può passare al gruppo di traduzione](../../product/vscode-groups-simple-0928.png)

Lo screenshot mostra una destinazione specifica. Per consentire la condivisione di tutti i gruppi, selezionare l'ultima opzione in ciascun gruppo.

## Come viene scelto un membro

Gli account che possono iniziare ora hanno la priorità. Di questi, il servizio preferisce il meno occupato. La strategia rompe i legami.

| Strategia | Risultato |
| --- | --- |
| **Quota settimanale rimanente** | Vince la percentuale settimanale rimanente più alta. Le letture uguali seguono l'ordine della lista |
| **In ordine di lista** | Segue l'ordine dei membri del gruppo |
| **Disattivato** | Disabilita la commutazione automatica. Il gruppo smette anche di offrire candidati ad altri gruppi |

In una nuova chat, **Auto** può scegliere tra i provider idonei. Una selezione di modelli può limitare il provider. L'icona accanto a **Non raggruppato** controlla anche **Auto**. Selezionare un gruppo esplicitamente per iniziare con i suoi membri.

## Leggere i conteggi del gruppo

![Esempio di previsione delle quote in 0.9.31 con quattro attività su due account](../../product/vscode-account-tasks-0931.png)

**2/6** significa che due dei sei membri del gruppo sono disponibili. La **2** accanto all'icona viola delle persone significa che entrambi sono occupati. Nella tabella, E mostra **▶ 3** e F mostra **▶ 1** per un totale di quattro attività.

- **Disponibile** conta i membri del gruppo connessi idonei per la rotazione senza limiti correnti, inclusi i membri occupati. Sono esclusi i conti presi in prestito da altri gruppi.
- La **Icona di persone** conta ogni account occupato una volta.
- Una **blu ▶** mostra il numero di attività per un account, comprese le attività in attesa di approvazione. L'icona e il conteggio scompaiono quando l'account è inattivo.
- **Libero** conta i membri disponibili senza attività attiva.

I nomi lunghi terminano con un ellipsis. Passa il mouse sul gruppo per visualizzare il nome completo, le quote, i tempi di reimpostazione e le chat attive. Quando tutti sono occupati, [Impostazioni avanzate](#impostazioni-avanzate) determina quando può iniziare il prossimo compito.

## Ordinamento e spostamento dei conti

Apri il selettore di account e **Passare il mouse sul nome del gruppo**. Facendo clic sul nome, viene selezionato il gruppo per la chat. Con la tastiera, focalizza il gruppo e premi **Tab** per raggiungere le intestazioni delle colonne.

La tabella si apre a destra dell'elenco di gruppi o a sinistra in un layout da destra a sinistra. I pannelli stretti mantengono la tabella sopra o sotto il menu. Spostarsi tra i nomi per confrontare i gruppi. Per ordinare o spostare un account, passare direttamente alla tabella. Potete incrociare altri nomi di gruppo sulla strada.

![Esempio di previsione delle quote in 0.9.32 con la tabella dei conti a destra della lista dei gruppi](../../product/vscode-group-side-0932.png)

- **Ripristina** elenca per primo il primo reset noto. Un account che ha raggiunto due limiti potrebbe dover attendere entrambi. Il giorno della settimana viene visualizzato prima dell'ora locale. Passa il mouse sull'ora per visualizzare la data completa.
- Fare clic su **Conto**, **Piano**, **5h**, **Settimana** o **Ripristina**. Fare clic di nuovo per invertire l'ordinamento. I valori mancanti vengono visualizzati come trattini e rimangono alla fine.
- L'ordinamento influisce solo sulla visualizzazione. Cambiare l'ordine di rotazione sotto **Impostazioni → Gruppi → Account**.

Clicca sulla **Cartella a sinistra dell'icona del provider** per vedere l'indirizzo completo e i conteggi di disponibilità per altri gruppi. Selezionare una destinazione, **Non raggruppato** o **Crea un gruppo...**. La modifica viene salvata immediatamente e l'account viene aggiunto alla fine dell'elenco di destinazione. Un'attività in esecuzione continua e la chat mantiene il gruppo selezionato.

Il tavolo rimane aperto per ulteriori mosse. Mentre il selettore è aperto, **Annulla** ripristina l'ultimo account spostato alla sua posizione originale. Premere **Esc** per chiudere l'elenco di destinazione, poi la tabella, quindi il selettore.

![Esempio di spostamento di un account in un altro gruppo](../../product/vscode-group-move-0929.png)

In questo esempio di previsione, le connessioni demo segnalano solo i tempi di reimpostazione. Il piano e le percentuali di quota sono sconosciuti. Dopo lo spostamento, il pulsante Annulla viene visualizzato accanto all'indirizzo.

![Annulla ripristina la posizione precedente](../../product/vscode-group-undo-0929.png)

## Quando il gruppo raggiunge i suoi limiti

Con la commutazione abilitata, l'azione scelta si applica quando tutti i membri idonei hanno raggiunto un limite. Un gruppo vuoto, un errore di accesso o tutti i membri occupati da soli non attivano un interruttore.

| Azione | Dove il servizio guarda |
| --- | --- |
| **Attendere per il reset** | Il gruppo originale dopo un reset |
| **Utilizzare un account non raggruppato** | Un conto selezionato o la scelta della strategia Ungrouped |
| **Utilizzare un altro gruppo** | Un gruppo specifico o tutti i gruppi che consentono la condivisione |
| **Utilizza qualsiasi account disponibile** | Condivisione di gruppi e account non raggruppati |

Ogni fonte offre un candidato utilizzando la propria strategia. Se si qualificano più candidati, il gruppo originale li confronta per carico e per strategia. Se hai nominato una singola fonte, la ricerca rimane all'interno di quella scelta anche quando non è disponibile. Controllare [Quanto può andare ad un altro fornitore](rotation.md) prima di abilitare la condivisione.

## Impostazioni avanzate

I nuovi gruppi iniziano con **Impostazioni avanzate** off. Sono consentite la condivisione, attività multiple ed esecuzione parallela. Il lavoro del gruppo non ha priorità. I gruppi salvati prima dell'esistenza di questo parametro mantengono le restrizioni con impostazioni avanzate attivate. Disattivandolo si applicano le regole ordinarie. Riattivarlo ripristina le scelte salvate.

![Il gruppo di traduzione consente la condivisione e il parallelismo dei compiti e dà priorità alle proprie richieste](../../product/vscode-groups-advanced-0928.png)

Controllare il gruppo **Il proprietario dell'account**. Deseleziona **Consentire ad altri gruppi di utilizzare gli account di questo gruppo** per interrompere l'offerta di membri ad altri gruppi. Con la condivisione abilitata, **Priorizzare le attività di questo gruppo** dà priorità al lavoro in sospeso del proprietario. Le attività in esecuzione continuano.

| Consentire più attività su un account | Consentire l'esecuzione di attività in parallelo | Quando tutti i membri idonei sono occupati |
| --- | --- | --- |
| Spegni | Nascosto | Aspettare un account gratuito senza assegnarne uno |
| Acceso | Spegni | Metti in coda un account specifico finché non è libero |
| Acceso | Acceso | Avviare un'altra attività se la quota e la capacità del servizio lo consentono |

Chat parallele possono modificare gli stessi file. Utilizzare cartelle di lavoro separate o eseguire modifiche correlate in sequenza. La [Coda dei messaggi](queue.md) controlla le richieste all'interno di una chat.

## Modificare o eliminare

Scollegare le chat e le cartelle prima di eliminare un gruppo. Confermando l'eliminazione, le modifiche non salvate vengono aggiunte agli altri gruppi del modulo. La rimozione di una connessione rimuove anche il relativo account dal gruppo. I gruppi vuoti mantengono le impostazioni e vengono saltati durante [esportazione](transfer.md).
