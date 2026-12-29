# Quote, budget e statistiche

## Stima del tempo fino a una pausa

Apri **Account & utilizzo** per vedere le quote rimanenti quinorali e settimanali e i tempi di reset quando noti. Usa **Tutti gli account** per confrontarli. I conti pronti potrebbero non avere ancora letture. Gli accessi ripetuti con lo stesso provider e la stessa email contano una volta.

![Esempio di previsione e quote rimanenti cinque-ore e settimanali](../../../media/marketplace-account-quota.png)

L'esempio stima 1 h 30 min su questo solo conto e 14 h 48 min fino alla prima pausa con commutazione. Espandere la previsione per il tempo di ripresa locale e la prossima fase di lavoro. Le stime cambiano con l'utilizzo.

La rotazione può attraversare i fornitori. La previsione utilizza le misurazioni del provider corrente. **Misurazione** ha bisogno di almeno dieci minuti di misurazioni attive e di un cambio di quota. Per una stima più utile, consentire 15–30 minuti attivi. L'attesa per un modulo non conta come lavoro attivo.

## Impostare un budget per le attività

Apri il budget gauge vicino al campo del messaggio. L'obiettivo copre il compito e i follow-up. I controlli si verificano ai confini della risposta, quindi una risposta può terminare sopra il target. Utilizzare i controlli del provider per limitare gli addebiti effettivi.

| Modalità | Quando usarlo |
| --- | --- |
| **Nessun limite** | Fermare manualmente. I limiti del provider rimangono |
| Token | Monitora più turni e cambi di account. Il modello API richiede i conteggi segnalati dei token di input e output |
| Percentuale settimanale | Monitora le modifiche su un singolo account senza cambiare account |

Gli obiettivi percentuali sono disponibili per Codex con accesso ChatGPT e una finestra di segnalazione di sette giorni. La finestra di cinque ore non può essere selezionata.

A partire da 35% usato, un extra 5% significa fermarsi intorno a 40% usato. Altre chat su quell'account possono spostare la stessa lettura. Controlla il budget e la coda prima di continuare.

## Leggi le statistiche

Aprire il **☰ → Apri impostazioni → Generali**. Attivare **Mostra i token nell’elenco delle chat** sotto il selettore di lingua. Questo vale per tutte le chat tra gli spazi di lavoro nello stesso profilo VS Code. Dopo un aggiornamento, il primo spazio di lavoro aperto con una preferenza salvata fornisce il valore iniziale.

Fai clic con il pulsante destro del mouse su un nome di chat e scegli **Statistiche**.

Per i dettagli, scegli una chat o **Intera catena di chat**. Ispeziona token di input e output, tempo degli agenti, messaggi, chiamate degli strumenti e file modificati, se disponibili. Comprimi la catena per il totale o espandila per confrontare le parti.

- **—** significa nessun rapporto, **≥** un totale parziale e **≈** tempo approssimativo.
- L'input include già i token memorizzati nella cache. L'output include token di ragionamento. Evitare di aggiungere due volte i subtotali.
- Le chat Codex più vecchie possono recuperare un report locale corrispondente senza una richiesta di modello. Se il profilo e i report sono andati, l'estensione non può recuperare l'utilizzo dalla lunghezza della conversazione.

Prova il [Esempio di tre-chat interattivo](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) per confrontare una parte e l'intero compito.
