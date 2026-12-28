# Grupuri de conturi

Un grup de conturi determină cine poate executa o activitate. Un folder de chat organizează conversațiile. Puteţi atribui un grup unui dosar. Vezi [Două grupuri cu conturi 6 și 10](sharing.md) pentru un exemplu complet.

## Crearea și selectarea unui grup

1. Deschideţi **Setări → Conexiuni**. Activați conturile, terminați conectarea și permiteți [Rotire automată](api.md) pe profilurile participante API.
2. Selectaţi **Setări → Grupuri → Grup nou de discuții**. Alege un nume unic de până la 60 caractere. Numele sunt insensibile la majuscule.
3. Adauga membri pe tab-ul **Conturi**. Fiecare cont aparține unui grup. Foloseste **…** pe un membru pentru a-l reordona sau muta intre grupuri.
4. Sub **Rotație**, setați strategia și acțiunea de luat la limită. Alegeţi **Salvați grupul**.
5. Faceți clic pe **Numele grupului** în selectorul de conturi pentru a-l selecta pentru următoarea solicitare. Pictograma din stânga sa schimbă strategia grupului. Verificați numele înainte de a trimite. De asemenea, puteți atribui un grup atunci când creați sau redenumiți un folder de chat. **Fără restricții de grup** elimină atribuirea respectivă.

![Fila Conturi afișează șase membri și un meniu pe fiecare rând](../../product/vscode-groups-members-0928.png)

## Alegeți un alt grup la limită

![Grupul de dezvoltare folosește ordinea listelor și poate trece la grupul de traducere](../../product/vscode-groups-simple-0928.png)

Captura de ecran arată o destinație specifică. Pentru a permite toate grupurile de partajare, selectați ultima opțiune din fiecare grup.

## Cum este ales un membru

Conturile care pot începe acum au prioritate. Dintre acestea, serviciul preferă cele mai puțin ocupate. Strategia rupe legăturile.

| Strategie | Rezultat |
| --- | --- |
| **Cea mai mare cotă săptămânală rămasă** | Cel mai mare procentaj săptămânal rămas câștigă. Citirile egale urmează ordinea listei |
| **În ordinea listei** | Urmează ordinea membrilor grupului |
| **Dezactivat** | Dezactivează comutarea automată. Grupul încetează, de asemenea, să ofere candidați altor grupuri |

Într-un chat nou, **Automat** poate alege între furnizorii eligibili. O selecție de model poate restricționa furnizorul. Pictograma de lângă **Negrupat** controlează şi **Automat**. Selectați un grup în mod explicit pentru a începe cu membrii săi.

## Citirea numărului de grupuri

![Exemplu de prognoză a cotei în 0.9.31 cu patru sarcini pe două conturi](../../product/vscode-account-tasks-0931.png)

**2/6** înseamnă că doi dintre cei șase membri ai grupului sunt disponibili. **2** lângă pictograma mov a persoanelor înseamnă că ambele sunt ocupate. În tabel, E afișează **▶ 3** și F afișează **▶ 1** pentru un total de patru activități.

- **Disponibil** numără membrii grupului conectat eligibili pentru rotație fără limită curentă, inclusiv membrii ocupați. Sunt excluse conturile împrumutate de la alte grupuri.
- **Pictograma oamenilor** numără fiecare cont ocupat o dată.
- Un **albastru ▶** arată numărul de sarcini pentru un cont, inclusiv sarcini în așteptare de aprobare. Pictograma și numărul dispar atunci când contul este inactiv.
- **Liber** numără membrii disponibili fără sarcină activă.

Numele lungi se termină cu o elipse. Treceți cu mouse-ul peste grup pentru a vedea numele complet, cotele, timpii de resetare și chaturile active. Când toată lumea este ocupată, [Setări avansate](#setări-avansate) determină când poate începe următoarea sarcină.

## Sortarea și mutarea conturilor

Deschide selectorul de conturi și **Treceți cu mouse-ul peste numele grupului**. Făcând clic pe nume, se selectează grupul pentru chat. Cu tastatura, focalizați grupul și apăsați **Tab** pentru a ajunge la titlurile coloanelor.

Tabelul se deschide în partea dreaptă a listei de grupuri sau în partea stângă într-un aspect de la dreapta la stânga. Panourile înguste păstrează masa deasupra sau dedesubtul meniului. Deplasați-vă între nume pentru a compara grupuri. Pentru a sorta sau muta un cont, mutați direct la tabel. Puteți trece alte nume de grup pe drum.

![Exemplu de prognoză a cotei în 0.9.32 cu tabelul de conturi din dreapta listei de grupuri](../../product/vscode-group-side-0932.png)

- **Resetează** listează prima dată cea mai timpurie resetare cunoscută. Un cont care a atins două limite poate fi nevoit să aștepte ambele. Ziua săptămânii apare înainte de ora locală. Treceți cu mouse-ul peste oră pentru a vedea data completă.
- Faceţi clic pe **Cont**, **Plan**, **5h**, **Săptămână** sau **Resetează**. Faceți clic din nou pentru a inversa sortarea. Valorile lipsă apar ca liniuțe și rămân la sfârșit.
- Sortarea afectează doar vizualizarea. Schimba ordinea de rotație sub **Setări → Grupuri → Conturi**.

Faceți clic pe **Folderul din stânga pictogramei furnizorului** pentru a vedea adresa completă și disponibilitatea pentru alte grupuri. Selectaţi o destinaţie, **Negrupat** sau **Creează un grup...**. Modificarea se salvează imediat și contul se alătură la sfârșitul listei de destinație. O sarcină în curs de execuție continuă și chat-ul păstrează grupul selectat.

Masa rămâne deschisă pentru mutările următoare. În timp ce selectorul este deschis, **Anulează** restabilește ultimul cont mutat în poziția inițială. Apăsați **Esc** pentru a închide lista de destinație, apoi tabelul, apoi selectorul.

![Exemplu de mutare a unui cont într-un alt grup](../../product/vscode-group-move-0929.png)

În această previziune de exemplu, conexiunile demo raportează doar timpii de resetare. Planul și procentele de cotă sunt necunoscute. După mutare, lângă adresă apare butonul de anulare.

![Undo restabilește poziția anterioară](../../product/vscode-group-undo-0929.png)

## Când grupul ajunge la limitele sale

Cu comutarea activată, acțiunea aleasă se aplică după ce toți membrii eligibili au atins o limită. Un grup gol, o eroare de conectare sau toți membrii care sunt ocupați singur nu vor declanșa un comutator.

| Acțiune | Unde se află serviciul |
| --- | --- |
| **Așteptați pentru resetare** | Grupul original după o resetare |
| **Utilizarea unui cont negrupat** | Un cont selectat sau alegerea strategiei Ungrouped |
| **Utilizarea unui alt grup** | Un anumit grup sau toate grupurile care permit partajarea |
| **Utilizați orice cont disponibil** | Partajarea grupurilor și a conturilor negrupate |

Fiecare sursă oferă un candidat folosind propria strategie. Dacă mai mulți candidați se califică, grupul inițial îi compară pe aceștia după sarcină și strategia proprie. Dacă ați numit o singură sursă, căutarea rămâne în acea alegere, chiar dacă nu este disponibilă. Revizuiţi [Ce poate merge la un alt furnizor](rotation.md) înainte de a activa partajarea.

## Setări avansate

Noile grupuri încep cu **Setări avansate** oprit. Partajarea, sarcini multiple și execuția paralelă sunt permise. Munca grupului nu are prioritate. Grupurile salvate înainte de existența acestui comutator își păstrează restricțiile cu setările avansate activate. Dezactivarea acestuia aplică regulile obișnuite. Activarea din nou a acesteia restaurează opțiunile salvate.

![Grupul de traducere permite partajarea și sarcinile paralele și prioritizează propriile cereri](../../product/vscode-groups-advanced-0928.png)

Verificaţi grupul **Persoana care deține contul**. Deselectează **Permiteți altor grupuri să utilizeze conturile acestui grup** pentru a opri oferirea de membri altor grupuri. Cu partajarea activată, **Prioritizarea activităților acestui grup** dă prioritate lucrării în așteptare de la proprietar. Sarcinile de rulare continuă.

| Permiteți mai multe sarcini pe un singur cont | Permiteți sarcinilor să ruleze în paralel | Când toți membrii eligibili sunt ocupați |
| --- | --- | --- |
| Oprit | Ascuns | Așteptați un cont gratuit fără a atribui unul |
| Activat | Oprit | Coada pe un anumit cont până când este liber |
| Activat | Activat | Începeți altă activitate dacă cota și capacitatea de serviciu permit |

Chat-uri paralele pot edita aceleași fișiere. Utilizați foldere de lucru separate sau executați modificările aferente în secvență. [Coadă de mesaje](queue.md) controlează solicitările într-un chat.

## Editează sau șterge

Deconectați chaturile și folderele înainte de a șterge un grup. Confirmarea ștergerii lasă editări nesalvate în alte grupuri din formular. Eliminarea unei conexiuni elimină, de asemenea, contul său din grup. Grupurile goale își păstrează setările și sunt ignorate în timpul [export](transfer.md).
