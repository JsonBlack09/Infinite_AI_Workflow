# Export, import și confidențialitate

## Alegeți fișierul potrivit

| Scop | Acțiune | Excludeți |
| --- | --- | --- |
| Mutarea conturilor și preferințelor | Export și import `.octoai` sau JSON | Chat-uri, token-uri, parole și chei API |
| Păstrați o conversație lizibilă | Exportați chat-ul în Markdown sau JSON | Conținutul atașamentelor și jurnalele instrumentelor |
| Păstrați conectarea înainte de actualizare | Faceți o copie de rezervă separată protejată și restaurarea testului | Chiar și exporturile de setări protejate prin parolă exclud datele de conectare |

## Mutarea preferințelor

1. Într-un spațiu de lucru de încredere, deschideți **☰ → Deschide setările → Export de date**. Controalele apar în antet, ca săgeți în panouri înguste.
2. Selectați conturile, furnizorul și modelul implicit, reluarea automată și orice profiluri Autopilot pe care le doriți. Examinaţi etichetele şi instrucţiunile pentru informaţiile private.
3. Alegeţi un fişier protejat prin parolă `.octoai`. Păstraţi parola separat. Lizibil JSON este potrivit doar atunci când controlați accesul la conținut.
4. Pe destinație alegeți **Import de date** și revizuiți adăugările și modificările. Conturile existente își păstrează ordinea și setările. Noile profiluri Autopilot apar dezactivate în acest spațiu de lucru.
5. Deschide **Conexiuni → Autentificare** pentru fiecare cont nou. Reintroduceți protocolul, punctul final, modelul și cheia în setările Model API. Revizuiți permisiunile și rulați un [Test scurt de gândire](start.md) în timp ce instalarea originală este încă disponibilă.

## Mutarea grupurilor de conturi

Alegeți fiecare membru al fiecărui grup. Dacă A folosește B, include și tot ce este B. Grupurile parțiale și goale sunt ignorate. Exportarea setărilor modelului singur exclude grupurile. Importul omite grupurile care intră în conflict după nume, ID sau apartenență cu un grup salvat. Verificați acțiunea la limită și reatribuiți grupuri în folderele de chat.

## Salvarea unei conversații

Selectați **⋯ → Exportă conversația…** pe rândul de chat. Alege o parte sau întregul lanț. Fișierul include solicitări, răspunsuri, marcaje temporale și nume de atașări. Chat JSON nu poate fi importat ca setări. Eliminați datele private și codul înainte de a partaja un fișier.

## Unde trăiesc datele

Serviciul stochează [Rezumatul mesajelor anterioare](rotation.md) și ID-ul ultimului mesaj pe care îl acoperă în baza de date a chat-ului. Exporturile de setări exclud ambele.

Conexiunile text aparțin profilului tău VS Code. Cheile și acreditările browserului lor folosesc SecretStorage. Textul și istoricul ACP depind de spațiul de lucru. Serviciul stochează conversații, cozi și statistici în SQLite local. Conectarea poate depinde de stocarea acreditărilor de sistem şi de profilurile separate CLI. Schițele din memorie pot dispărea atunci când vizualizarea este închisă.

Pentru a păstra conectarea în timpul unui upgrade, faceţi o copie de rezervă separată a listei de conturi, a politicilor de conectare şi a materialelor de autentificare corespunzătoare pentru fiecare metodă de conectare. Protejați backup-ul, excludeți conversațiile și restaurați testul în afara profilului de lucru. Păstrați instalarea originală intactă dacă verificarea eșuează. Sesiunile revocate pot necesita o nouă conectare.
