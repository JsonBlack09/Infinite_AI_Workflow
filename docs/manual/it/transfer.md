# Esportazione, importazione e privacy

## Scegli il file giusto

| Obiettivo | Azione | Escluso |
| --- | --- | --- |
| Spostare account e preferenze | Esportazione e importazione `.octoai` o JSON | Chat, token, password e chiavi API |
| Mantenere una conversazione leggibile | Esporta chat in Markdown o JSON | Contenuti degli allegati e log degli strumenti |
| Mantieni l'accesso prima dell'aggiornamento | Eseguire un backup protetto separato e testare il ripristino | Anche le esportazioni di impostazioni protette da password escludono i dati di accesso |

## Spostare le preferenze

1. In un'area di lavoro attendibile, aprire **☰ → Apri impostazioni → Esportazione**. I controlli vengono visualizzati nell'intestazione come frecce in pannelli stretti.
2. Seleziona account, provider e modelli predefiniti, ripresa automatica e qualsiasi profilo Autopilot desiderato. Controllare le etichette e le istruzioni per informazioni private.
3. Scegliere un file `.octoai` protetto da password. Conserva la password separatamente. Leggibile JSON è adatto solo quando si controlla l'accesso ai contenuti.
4. Nella destinazione selezionare **Importazione** e rivedere le aggiunte e le modifiche. Gli account esistenti mantengono il loro ordine e le impostazioni. I nuovi profili Autopilot appaiono disabilitati in questo spazio di lavoro.
5. Apri **Connessioni → Accedi** per ogni nuovo account. Immettere nuovamente il protocollo, l'endpoint, il modello e la chiave nelle impostazioni del modello API. Controllare i permessi ed eseguire un [Test breve](start.md) mentre l'installazione originale è ancora disponibile.

## Spostare gruppi di account

Scegliere ogni membro di ogni gruppo. Se A usa B, include anche tutto B. I gruppi parziali e vuoti vengono ignorati. L'esportazione delle impostazioni del modello da sola esclude i gruppi. L'importazione salta i gruppi che sono in conflitto per nome, ID o appartenenza con un gruppo salvato. Verificare l'azione al limite e riassegnare i gruppi alle cartelle di chat.

## Salvare una conversazione

Seleziona **⋯ → Esporta la chat…** sulla riga della chat. Scegli una parte o l'intera catena. Il file include richieste, risposte, timestamp e nomi degli allegati. Chat JSON non può essere importato come impostazioni. Rimuovi dati e codice privati prima di condividere un file.

## Dove vivono i dati

Il servizio memorizza la [Riepilogo dei messaggi precedenti](rotation.md) e l'ID dell'ultimo messaggio che copre nel database della chat. Le esportazioni delle impostazioni escludono entrambi.

Le connessioni di testo appartengono al tuo profilo VS Code. Le loro chiavi e credenziali del browser utilizzano SecretStorage. Il testo e la cronologia ACP dipendono dall'area di lavoro. Il servizio memorizza conversazioni, code e statistiche in SQLite locale. L'accesso può dipendere dall'archiviazione delle credenziali di sistema e dai profili CLI separati. Le bozze in memoria possono scomparire quando la visualizzazione viene chiusa.

Per preservare l'accesso durante un aggiornamento, eseguire separatamente il backup dell'elenco degli account, dei criteri di connessione e del materiale di autenticazione appropriato per ciascun metodo di accesso. Proteggi il backup, escludi le conversazioni e testa il ripristino al di fuori del profilo di lavoro. Mantenere l'installazione originale intatta se la verifica non riesce. Le sessioni revocate potrebbero richiedere un nuovo accesso.
