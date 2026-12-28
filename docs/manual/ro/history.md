# Istoricul și contextul conversațiilor

## Găsirea unei conversații

Caută **Manager de sesiuni** după titlu sau cerere. **Chat-uri active** arată sarcinile de lucru și de așteptare. **Proiecte** găsește mesajele netrimise. Titluri vin de la prima cerere semnificativă la nivel local. **Redenumire** schimbă întregul lanț. **Regenerează titlul** reconstruiește numele fără cota de model. Folosește foldere pentru a organiza chat-urile și [Grupuri de conturi](groups.md) pentru a alege cine lucrează la ele.

**Local** arată sarcinile agenților instalați și chat-urile serverului local. **Cloud** arată API-uri externe, VS Code modele și istoricul disponibil Claude Code. Comutarea listelor nu încarcă fișiere de proiect. Cu o extensie compatibilă Claude Code, reîmprospătați istoricul cloud pentru acces doar în citire. Acesta rămâne în memorie până când fereastra se închide.

## Reutilizarea unui prompt

Faceți clic în caseta de mesaje a unui agent sau model chat.

1. Apăsați **↑** pentru a reapela ultima solicitare trimisă. Apăsaţi din nou pentru a reveni mai înapoi.
2. Apăsați **↓** pentru a merge mai departe. O altă apăsare după cea mai nouă solicitare restabilește poziția schiței și a cursorului.
3. Pentru a trimite din nou un prompt, editează-l dacă este necesar și apasă **Enter**. Săgețile nu trimit niciodată un mesaj. Originalul rămâne în conversație.

Într-un mesaj cu mai multe linii, **↑** readuce un prompt pe prima linie și **↓** se mută înainte pe ultima linie. Aceasta include linii care se înfășoară pentru a se potrivi în fereastră. În altă parte, săgețile mută cursorul.

Fiecare chat are propria istorie. Solicitările salvate rămân disponibile după repornire, inclusiv cele din părțile anterioare ale aceleiași activități. Recall aduce înapoi doar textul. Atașați din nou orice fișiere de care aveți nevoie. Schițele netrimise trăiesc în memorie în timp ce fila este deschisă.

## Revizitarea unei părți anterioare

![Exemplu care arată partea a patra deasupra celor trei chat-uri anterioare](../../../media/marketplace-chat-tree.png)

După trei comutatoare, partea a patra este în partea de sus. Cele trei chat-uri anterioare apar mai jos, cel mai nou primul. Căutarea găsește părțile restrânse. Selectați **Deschide chat-ul curent** în partea de jos a unei părți anterioare pentru a reveni. Compară [Statistici](usage.md) lor.

În răspunsurile lungi, faceți clic pe solicitarea fixată din partea de sus pentru a o citi în întregime. Săgețile din dreapta se deplasează între solicitări. Contorul deschide o listă cu căutare de la zece cereri încărcate. Copiază un bloc de cod sau un tabel pe cont propriu sau folosește **Copiere text** sub răspuns pentru întregul mesaj Markdown.

## Chat nou cu context

Selectați **⋯ → Chat nou cu context** pe rândul dorit. Puteți alege o parte anterioară fără a o deschide.

![Meniul rândurii de chat în VS Code](../../product/vscode-chat-context.png)

Revizuiți contextul conversației în fila nouă și copia textului schiței dintr-un chat deschis. Eliminați detaliile nedorite, verificați folderul, permisiunile și contul și adăugați din nou atașamentele. Modelul primește mesajul atunci când îl trimiteți. Chat-ul separat începe fără coada originală și arborii de lucru. Copiați schițe importante înainte de a reîncărca fereastra.

Schița păstrează vorbitorii și ordinea mesajelor. Dacă vedeți „a doua opțiune”, verificați dacă răspunsul anterior include lista de opțiuni. Pentru o discuţie mai lungă, consultaţi [Rezumatul și schimburile recente](rotation.md).

## Ștergerea unei părți sau a unui lanț

[Exportarea conversației](transfer.md) și salvați mai întâi editările utile ale arborelui de lucru. În chat-ul curent, **⋯ → Șterge** arată numărul de piese. Ștergerea tuturor părților include chaturile restrânse. Ștergerea unui rând anterior afectează doar acea parte. Verificați numărul înainte de confirmare.
