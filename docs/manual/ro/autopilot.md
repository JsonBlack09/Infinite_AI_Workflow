# Pilot automat

Pilotul automat trimite instrucțiuni modelului selectat în conformitate cu regulile dvs. Nu folosește niciun model suplimentar. Rularea automată consumă cota furnizorului.

## Încearcă o alergare supravegheată

1. Deschideți roata dințată de lângă **Pilot automat** într-un chat local nou. Începe. Foloseste **?** pentru exemple.
2. Alegeți un profil înainte de a edita solicitările. **Doar întrebări** răspunde la formulare. **Autonom** continuă de asemenea sarcina. **Noapte** oprește noile rulări la următoarea 08:00 oră locală.
3. Păstrați solicitările de permisiune setate să vă întrebe. Pentru un prim test, permiteți două rulări automate și alegeți să așteptați atunci când este nevoie de ajutor. Revizuiți instrucțiunea trimisă în loc de răspunsul dvs. De exemplu, „Utilizați formatul deja în acest proiect. Opriţi-vă dacă aveţi nevoie de acces la un sistem extern.”
4. **Salvează** lasă poziția curentă a comutatorului neschimbată. **Salvați și activați** o activează pentru acest chat. Dacă răspunsul este deja complet, alegeți **Continuă acum**. Un contor de **1 / 2** înseamnă o rulare automată utilizată din două.

## Trei decizii independente

| Setare | Efect |
| --- | --- |
| Răspunsuri automate | Trimite instrucțiunea pentru formulare deschise și noi. Întrebările text obișnuite rămân în chat |
| Cererile de permisiune | Așteptați-vă, permiteți operațiuni verificabile selectate sau respingeți solicitările |
| Continuare automată a sesiunii | Trimiterea unui alt mesaj după un răspuns când condiția aleasă este adevărată |

Acțiunile selectate pot acoperi citirile sau editările unice ale fișierelor de proiect existente cu căi verificabile. Comenzile, căile ascunse, legăturile și privilegiile suplimentare au nevoie de decizia dvs. Regula se aplică și solicitărilor în așteptare. Agentul păstrează acțiunile deja permise de chat.

## Când începe o altă rundă

- **Inteligent.** ia în considerare `CONTINUE` și pașii neterminați ai planului.
- **Până când s-a terminat** continuă până la `DONE`. Semnalele lipsă pot declanșa solicitări suplimentare.
- **După fiecare răspuns** poate continua chiar și după `DONE`. O activitate în așteptare are prioritate atunci când se termină activitatea curentă.
- Pentru `BLOCKED`, alegeți dacă trimiteți instrucțiuni pentru a încerca o abordare diferită sau așteptați răspunsul dvs. În timp ce așteaptă, Enter livrează răspunsul imediat.

Întârzierea implicită de continuare este de zece secunde. Răspunsurile de formular ocolesc întârzierea. Protecția repetată verifică modificările de fișiere, rezultatele comenzilor, pașii planului și textul de răspuns. Poate cere o abordare diferită și poate opri încercările consecutive fără progres.

## Opriți o alergare

Setați o limită totală de rulare, un timp de oprire sau un [buget](usage.md). Un răspuns deja în curs de desfășurare se poate încheia după termenul limită. Păstrați editorul și serviciul în funcțiune. Windows poate preveni somnul automat în timpul lucrului. Somnul manual sau închiderea capacului poate întrerupe lucrul. Repornirea VS Code opreşte ACP funcţionarea automată.

Opriți comutatorul pentru a lăsa răspunsul curent să se termine. **Oprește** întrerupe lucrul, dezactivează Autopilotul și pune în pauză coada. Profilurile salvate pot fi reutilizate în alte chat-uri din acest spațiu de lucru. Păstrați secretele în afara solicitărilor, deoarece acestea sunt trimise furnizorului atunci când se declanșează o regulă.
