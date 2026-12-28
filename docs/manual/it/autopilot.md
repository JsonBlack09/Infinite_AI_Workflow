# Pilota automatico

Il pilota automatico invia istruzioni al modello selezionato in base alle tue regole. Non utilizza alcun modello aggiuntivo. Le esecuzioni automatiche consumano quota del provider.

## Prova una corsa supervisionata

1. Apri l'ingranaggio accanto a **Pilota automatico** in una nuova chat locale. Si comincia. Usa **?** per gli esempi.
2. Scegliere un profilo prima di modificare le richieste. **Solo domande** risponde ai moduli. **Autonomo** continua anche il compito. **Notte** interrompe le nuove esecuzioni al prossimo 08:00 ora locale.
3. Mantieni le richieste di autorizzazione impostate per chiederti. Per un primo test, consentire due esecuzioni automatiche e scegliere di attendere quando è necessario aiuto. Rivedi le istruzioni inviate invece della tua risposta. Ad esempio, “Utilizza il formato già in questo progetto. Fermati se hai bisogno di accedere a un sistema esterno.”
4. **Salva** lascia invariata la posizione corrente dell'interruttore. **Salvare e abilitare** lo attiva per questa chat. Se la risposta è già completa, scegliere **Continua ora**. Un contatore di **1 / 2** significa una corsa automatica utilizzata su due.

## Tre decisioni indipendenti

| Impostazione | Effetto |
| --- | --- |
| Risposte automatiche | Invia le istruzioni per le forme aperte e nuove. Le domande di testo ordinarie rimangono in chat |
| Richieste di autorizzazione | Aspettare, consentire operazioni verificabili selezionate o rifiutare richieste |
| Continuazione automatica | Invia un altro messaggio dopo una risposta quando la condizione scelta è valida |

Le azioni selezionate possono coprire letture o modifiche una tantum di file di progetto esistenti con percorsi verificabili. Comandi, percorsi nascosti, collegamenti e privilegi aggiuntivi hanno bisogno della tua decisione. La regola si applica anche alle richieste in sospeso. L'agente conserva le azioni già consentite dalla chat.

## Quando un altro turno inizia

- **Intelligente** considera `CONTINUE` e i passi di piano incompiuti.
- **Fino a quando fatto** continua fino a `DONE`. Segnali mancanti possono innescare ulteriori richieste.
- **Dopo ogni risposta** può continuare anche dopo `DONE`. Un'attività in coda ha la precedenza quando l'attività corrente termina.
- Per `BLOCKED`, scegli se inviare istruzioni per provare un approccio diverso o attendere la tua risposta. Mentre aspetti, Enter ti risponde immediatamente.

Il ritardo di continuazione predefinito è di dieci secondi. Le risposte dei moduli bypassano il ritardo. La protezione ripetuta controlla le modifiche ai file, i risultati dei comandi, i passaggi del piano e il testo della risposta. Può chiedere un approccio diverso e fermare tentativi consecutivi senza progressi.

## Fermare una corsa

Impostare un limite di corsa totale, un tempo di arresto o un [bilancio](usage.md). Una risposta già in corso può terminare dopo la scadenza. Mantenere l'editor e il servizio in esecuzione. Windows può impedire lo stop automatico durante il lavoro. La sospensione manuale o la chiusura del coperchio possono interrompere il lavoro. Il riavvio VS Code arresta ACP le esecuzioni automatiche.

Spegnere l'interruttore per lasciare che la risposta corrente finisca. **Interrompi** interrompe il lavoro, disabilita Autopilot e mette in pausa la coda. I profili salvati possono essere riutilizzati in altre chat in questo spazio di lavoro. Tenere i segreti fuori dai prompt in quanto vengono inviati al provider quando viene attivata una regola.
