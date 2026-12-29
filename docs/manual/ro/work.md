# Lucrul cu fișiere de proiect

## Alegeţi dosarul şi modelul

Utilizați controlul folderului de lângă butonul chat nou. Începe într-un director gol, subfolder sau Git checkout. Extensia păstrează subfolderul pe care l-ai ales și îți lasă crearea depozitului. Alegeți un folder pentru un chat nou. După ce începe lucrul, schimbarea folderelor deschide o filă separată și lasă sarcina inițială și schița intacte.

Alegeți un model disponibil și un nivel de raționament dacă este acceptat. Alegerile furnizorilor pot fi diferite. Reverificați raționamentul după schimbarea modelelor. Într-un chat acceptat, `/status` arată configurația de rulare.

## Alegeți accesul

| Mod | Potrivit pentru: |
| --- | --- |
| **Doar citire** | Explorarea codului și planificarea modificărilor |
| **Spațiu de lucru** | Editările proiectului cu cereri de permisiune pentru revizuire |
| **Acces complet** | Activități de încredere care necesită comenzi sau fișiere din afara proiectului. Prompt-urile obișnuite pot fi ignorate |

Într-un chat local Codex sau Claude Code, utilizaţi controlul de acces de lângă câmpul de mesaje sau introduceţi `/permissions read-only`, `/permissions write` sau `/permissions full-access`. Modificarea accesului în timpul unei rulări întrerupe pasul curent și reia sarcina cu noile permisiuni. Acțiunile anterioare rămân în vigoare. Reluarea poate utiliza cota.

Profilurile API au [Obține permisiuni suplimentare](api.md). Cu ACP programul instalat controlează accesul. Pilotul automat gestionează numai solicitările care ajung efectiv la chat.

## Exemplu de remediere cu un rezultat verificabil

1. Folosiți `git status --short` într-un checkout de test pentru a înregistra modificările în așteptare. Începeți cu **Doar citire**.
2. Întreabă „Găsește funcția de export CSV. Explicați ce se întâmplă cu o virgulă în interiorul unui nume de produs și sugerați un test minim.” Verificați calea și funcția în proiect.
3. Revizuiți planul și comutați la **Spațiu de lucru**. Cereți un test de regresie cu `Coffee, whole bean`, o reproducere și o reparație. Revizuiți comanda de testare sugerată separat.
4. Folosește `/diff` sau vizualizarea Git a editorului. Verificați că analizarea CSV produce un singur câmp care conține virgula și că testele existente trec. Comparați fișierele modificate cu pasul unu.

Folosește [Coadă de chat](queue.md) pentru editări dependente într-o singură verificare. Alegeți foldere de lucru separate pentru o muncă independentă. Salvați orice modificări ale arborelui de lucru de care aveți nevoie înainte de a șterge o activitate mai veche.
