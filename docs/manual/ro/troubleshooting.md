# Depanare

Deschideți partea curentă a conversației. Verifica starea, contul si ultima actiune finalizata. În VS Code deschideţi **Vezi → Ieșire → Infinite AI Workflow**. Înainte de a reîncerca o comandă, verificați efectele sale în fișiere sau jurnal.

## Probleme de conectare şi răspuns

| Simptome | Verificarea și pasul următor |
| --- | --- |
| Nu **Grupuri** secţiune | Verificaţi versiunea şi [Actualizează extensia](start.md) |
| Comenzile lipsesc sau serviciul nu pornește | Verificați profilul activ, folderul de încredere, platforma VSIX și jurnalul de pornire. Salvați munca înainte de a reporni toate ferestrele |
| Modelul lipsește | Verifica starea conexiunii, autentificarea si accesul modelului in acest profil. Pentru un server local verificați [Port şi descoperire](connections.md) |
| Conectarea necesită o fereastră locală | Cu SSH, WSL sau containere, utilizați o fereastră locală VS Code pentru conectarea la browser |
| Agent executabil lipsește | Verificaţi [Numele programului](reference.md) şi extensia gazdă PATH. Reporniți editorul după instalare |
| Modelul răspunde fără a vedea proiectul | Verificați folderul, modul de chat, [Permisiuni de fișier](api.md) și suportul pentru instrumentul de model |
| HTTP 401 sau 403 | Verifica login-ul, cheia si accesul la modelul respectiv |
| HTTP 404 | Verificați baza URL, prefixul versiunii și protocolul. Evitați adăugarea căii de operare de două ori. Enter un ID de model manual dacă descoperirea eșuează |
| HTTP 429 | Verificați timpul de resetare, alte conturi eligibile și acțiunea de limitare. Chatul cu text simplu nu permite rotația |

## Fără comutare de cont

1. Verificaţi dacă strategia este activată şi dacă nu există un procentaj de buget activ. Pentru conturile API verifica rotatia si accesul la instrumentele utilizate anterior.
2. Verificați dacă toți membrii eligibili ai grupului au atins o limită. Conturile ocupate și problemele de conectare au remedii diferite.
3. Verificați [Partajarea indicațiilor de orientare](sharing.md). Examinați acțiunea grupului solicitant, apoi strategia grupului proprietar și setarea de partajare. Selectarea unei surse specifice păstrează această limită.
4. Dacă cota se întoarce în timp ce un alt cont lucrează, lăsați activitatea curentă să se termine. Verificați care cont primește următoarea solicitare.

## Un chat se blochează sau dispare

Verificați [Coadă](queue.md), editări deschise, [Întrebări](questions.md), permisiuni, buget și [Condiții de oprire](autopilot.md). Pentru **Livrarea nu este confirmată** citește mai întâi istoricul. Pentru un chat lipsă, verifică profilul, spațiul de lucru, filtrele, lista **Local** sau **Cloud** și părțile restrânse. Lăsați baza de date intactă.

## Raportează o problemă

Într-un [Raport de eroare](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), includeți OS și arhitectură, IDE și versiuni de extensie, metoda de instalare, tipul de conexiune, pași, rezultatele așteptate și reale. Atașați un extras de jurnal dezinfectat fără detalii despre cont, cod, adrese URL de conectare sau chei.

[Raportați o vulnerabilitate în mod privat](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Discuții](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Sprijină autorul prin Tribute](https://web.tribute.tg/d/Xmp). Donațiile sunt opționale și nu oferă o licență organizației.
