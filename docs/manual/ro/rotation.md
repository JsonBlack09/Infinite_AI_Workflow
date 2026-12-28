# Rotația și continuitatea sarcinilor

Când un cont atinge limita, extensia alege automat următorul cont disponibil de la același sau alt furnizor și continuă aceeași sarcină în aceeași filă. Acest lucru necesită activarea rotației și o destinație eligibilă.

## Activarea comutației automate

1. Deschideţi **Setări → Conexiuni**. Conectați-vă la cel puțin două conturi eligibile. Pentru profilurile API activați **Rotire automată** și acordați instrumentele necesare pentru sarcină.
2. Deschideţi **Setări → Grupuri** şi [Adăugarea conturilor la un grup](groups.md). Sub **Rotație**, alege o strategie și decide ce se întâmplă la limită. Salvați grupul.
3. În selectorul de conturi, faceți clic pe numele grupului pentru a utiliza mai întâi membrii acestuia. Folosește pictograma de lângă nume pentru a schimba strategia. **Dezactivat** dezactivează comutarea.
4. Verificaţi [buget](usage.md). O țintă token permite comutarea. Un buget procentual săptămânal fixează activitatea la un cont.

## Compară strategiile

Primul cont este la limita sa. Al doilea are 40% cotă săptămânală rămasă și al treilea are 75%. Ambele sunt inactive și susțin sarcina.

| Strategie | Următorul cont |
| --- | --- |
| **În ordinea listei** | Al doilea cont. Încadrarea selecției la sfârșitul listei |
| **Cea mai mare cotă săptămânală rămasă** | Al treilea cont. Acesta este setarea implicită pentru chaturile noi. Cravate urmează ordinea listei |

Conturile fără citiri săptămânale se clasează în spatele celor măsurate. Fără citiri, se aplică ordinea listei. Urmărirea și schimbările de strategie păstrează contul curent. Selectaţi din nou **Automat** pentru a alege din nou. Cu comutarea dezactivată, **Automat** începe cu primul cont disponibil și rămâne acolo.

## Când ultimul răspuns a epuizat cota

Trimiteți urmărirea în același chat. Un cont eligibil preia comanda. În caz contrar, **Așteptarea pentru cotă** apare lângă mesajul în aşteptare. Evitați să trimiteți de două ori. Cu reluarea automată activată, serviciul așteaptă cea mai timpurie resetare cunoscută. Fără timp de resetare, intervalul de reîncercare implicit este de zece minute. În VS Code bifați `octoaiInfinite.autoResumeOnLimitReset`.

Extinde **La limita** pentru timpii de resetare. Dacă cota este disponibilă, bifaţi [Acces la instrumente](api.md) şi [Conturi ocupate](queue.md). Se aplică în continuare cotele și taxele furnizorilor.

## Ce primește următorul agent

Dacă lucrarea nu a început niciodată, cererea completă poate fi reîncercată. La reluarea lucrului autorizat de dvs., agentul este rugat să verifice rezultatul unei acțiuni întrerupte înainte de a o reîncerca. Folderul de lucru și editările salvate rămân în loc. Lucrul în coadă așteaptă activitatea curentă.

Următorul cont poate primi mesajele recente, răspunsuri, decizii, căi de fișiere, cod și rezultate de verificare. Serviciul exclude jurnalele terminale brute și câmpurile de formular marcate secret.

**Înainte de a activa rotația**, asigurați-vă că fiecare furnizor potențial poate primi aceste informații. Destinatarul poate obține întreaga conversație, inclusiv cod și date lipite în mesaje obișnuite. Pentru a revizui contextul înainte de a trimite, folosiți [Chat nou cu context](history.md).

## Cum funcționează memoria conversației

Modificările contului păstrează discuțiile înainte de a atribui orice lucru. De exemplu, expertul sugerează două metode de grupare. Tu răspunzi „al doilea” şi întrebi de ce. Ambele opțiuni, răspunsul dvs. și întrebarea călătoresc împreună. Asistentul este rugat să răspundă la întrebare. Acţionarea în baza unei propuneri necesită acordul dvs.

- **Schimburi recente.** Extensia citește mesajele publice în ordine de-a lungul ramurii selectate, inclusiv răspunsurile asistentului și răspunsurile publice la formulare. O scurtă conversație călătorește în întregime. O pauză anterioară poate apărea în locul său inițial înainte de o solicitare ulterioară de reluare.
- **Istorie** După un răspuns într-o conversație lungă, aceeași conexiune poate rezuma alternativele, motivele, deciziile și corecțiile. Această cerere separată de fundal consumă token-uri. Extensia stochează rezumatul și ultimul mesaj acoperit local. Următoarea actualizare utilizează acel rezumat și schimburile ulterioare.
- **Starea de lucru.** Când instrumentele au rulat, apelurile recente includ numele lor și dacă au reușit, au eșuat sau au un rezultat necunoscut. Modificările de fișiere și pașii neterminați apar separat. O discuție fără acțiuni nu are secțiune de lucru.

**Ce se întâmplă la un comutator**

O întrebare rămâne o întrebare. Un scurt „fă-o” urmează propunerea la care se referă. Întrebările publice de formular păstrează opțiunile în ordine. Extensia așteaptă să răspunzi la un formular deschis. Dacă o limită ajunge după un răspuns final confirmat, serviciul așteaptă următorul mesaj. Lucrările întrerupte rămân întrerupte. Utilizaţi butonul de oprire pentru a opri în mod fiabil lucrările. Modelul interpretează instrucțiuni de formă liberă.

Dacă o limită întrerupe munca, următorul agent primește informații despre operațiunile anterioare. Verificați un rezultat incert înainte de a repeta operațiunea. Mesajele istorice și rezumatele nu autorizează acțiuni.

**Cât de mult se potrivește**

Serviciul estimează dimensiunea textului și permite până la 60% din fereastra contextuală a destinatarului pentru istoric și solicitare. Acest lucru lasă spațiu pentru instrucțiuni, instrumente și răspuns. Puteți specifica fereastra pentru un [personalizat API](api.md). Ferestrele necunoscute sunt implicite la o estimare a token-urilor 8,192 pentru API și modelele locale sau 32,768 pentru alte conexiuni. Schimbarea modelului după deschiderea unui proiect poate scurta din nou textul mai vechi. Cererea de la sfârșit rămâne intactă.

La o limită bruscă, serviciul utilizează rezumatul salvat și cât mai multe schimburi ulterioare, după cum se potrivește. Fără un rezumat, favorizează schimburile recente. Un mesaj foarte lung poate fi scurtat până la sfârșit. Revizuiţi detaliile importante din [Creează un nou chat](history.md). Deschiderea nu apelează modelul.

Serviciul solicită un rezumat între răspunsuri într-o sesiune gazdă locală. Cu un buget token, acesta verifică alocarea rămasă și înregistrează utilizarea raportată de furnizor. Limitele procentuale săptămânale, plafoanele monetare și timpii izolați de execuție dezactivează această solicitare de fundal. Serviciul nu comută conturile pentru a pregăti un rezumat.
