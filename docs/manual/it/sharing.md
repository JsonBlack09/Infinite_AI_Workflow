# Due gruppi con account 6 e 10

Due gruppi possono aiutarsi a vicenda senza un ulteriore passaggio di autorizzazione. Con **Advanced settings** disattivato, la condivisione è già consentita.

## Impostare l'accesso reciproco

Aprire ogni gruppo sotto **Settings → Groups**. Controllare queste impostazioni nella scheda **Rotation** e salvare ogni gruppo.

| Impostazione | Gruppo A | Gruppo B |
| --- | --- | --- |
| Membri | A1…A6 | B1…B10 |
| Auto-switching | Most weekly quota left | Most weekly quota left |
| When the group reaches its limits | Use any available account | Use any available account |
| Advanced settings | Off | Off |

Seleziona **A** nella chat. Supponiamo che tutti i membri siano connessi, supportino gli strumenti necessari per l'attività e siano gli unici account disponibili. Disattiva il budget percentuale settimanale.

1. Finché A ha un membro idoneo con quota, A utilizza i propri conti. Più quota in B da solo non innescherà un switch.
2. Una volta che tutti i sei account raggiungono i loro limiti, B offre un membro. Tra gli account ugualmente occupati con le letture, B sceglie la percentuale più alta di quota settimanale rimanente.
3. Anche se tutti i dieci membri sono occupati, un membro adatto di B con quota può iniziare un'altra attività in parallelo, soggetto alla capacità di servizio.
4. Se la quota di A viene reimpostata a metà attività, l'attività in esecuzione rimane con B. La richiesta successiva può tornare a A. Questo funziona in entrambe le direzioni.

**Esempio di lavoro.** Con carico uguale e nessuna lettura settimanale, un server di prova ha restituito HTTP 429 per ogni membro del gruppo originale. A1 → … → A6 → B1 · B1 → … → B10 → A1. L'ordine effettivo varia con la disponibilità, il carico e le letture della quota.

## Cambiare una direzione

L'azione al limite controlla dove può andare il lavoro di questo gruppo. La condivisione controlla se altri gruppi possono utilizzare i membri di questo gruppo.

| Cambiamento dalla configurazione iniziale | Può A usare B? | Può B usare A? |
| --- | --- | --- |
| Mantenere le impostazioni iniziali | Sì | Sì |
| Impostare B su **Wait for reset** | Sì | No |
| Abilita le impostazioni avanzate in B e disabilita la condivisione lì | No | Sì |
| Impostare entrambi su **Wait for reset** | No | No |

Questa tabella presuppone una strategia attiva in entrambi i gruppi. Scegliendo **Off** sotto **Auto-switching** in B, B non offre più un candidato e passa automaticamente ad A.

## Limitare l'ambito

- **Solo A e B.** L'opzione ampia può includere un futuro terzo gruppo o conti non raggruppati. Impostare **Use another group** in ciascuno e scegliere l'altro per nome.
- **Solo il lavoro di questo gruppo.** Selezionare **Wait for reset** e disabilitare la condivisione nelle impostazioni avanzate. Assegna questo gruppo specifico alla chat. **Auto** ha un campo d'applicazione più ampio.
- **Condividi, un compito alla volta.** Nel gruppo proprietario, consentire più attività e deselezionare l'opzione parallela nidificata. Deselezionare entrambi se si desidera evitare di assegnare un'attività in attesa a un account specifico.

## Se la chat è in attesa

Controllare [Selezione del conto](groups.md) e [Aggiungi alla coda](queue.md). Un account occupato, un accesso non riuscito e le autorizzazioni dello strumento mancante sono problemi separati. Se tutte le quote ammissibili sono esaurite, selezionare [Riassunto automatico](rotation.md). Un riepilogo del vostro lavoro può raggiungere un altro fornitore.
