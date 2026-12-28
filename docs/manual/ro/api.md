# Custom API și permisiuni

Deschideţi **Setări → Conexiuni → Adaugă conexiune → Personalizat API**. Pentru un serviciu cunoscut, utilizaţi **Furnizor cloud** şi verificaţi [Catalog](catalog.md). Verificaţi operatorul şi domeniul înainte de a introduce o cheie. Furnizorul poate percepe taxe pentru solicitări.

## Completați conexiunea

1. Alegeți o etichetă recunoscută. Setați formatul API pentru a se potrivi cu serverul.
2. Enter baza URL cu prefixul versiunii sale. Extensia adaugă calea de operare. Tabelul utilizează un domeniu de exemplu.
3. Enter ID-ul modelului sau alegeţi **Modele de furnizori de încărcături**. Pune cheia în câmpul cheie API. Păstrați acreditările și parametrii de interogare din URL. Serverele la distanță necesită HTTPS. Localhost poate folosi HTTP fără o cheie.
4. Salvați conexiunea și trimiteți un mesaj scurt fără date private. Prima cerere verifică accesul modelului. Dacă descoperirea modelului eșuează, încercați să găsiți manual ID-ul exact al modelului.

Activarea rotației sau a permisiunilor agentului dezvăluie **Fereastra de context în tokenuri (opțional)**. Folosiți fereastra completă documentată de furnizorul de modele, de la token-urile 1,024 la 10,000,000. Lasă-l gol dacă nu știi. Această setare ajută serviciul [Istoricul conversațiilor](rotation.md).

| Format | Bază | Calea rezultată |
| --- | --- | --- |
| OpenAI Completări de chat | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Răspunsuri la întrebări | `https://example.com/v1` | `/v1/responses` |
| Mesaje antropice | `https://example.com/v1` | `/v1/messages` |

## Acordați doar accesul de care aveți nevoie

Noile conexiuni încep ca chat text. Revizuiţi **… → Permisiuni** pe conexiune. Profilurile mai vechi pot păstra granturile anterioare.

![Un profil demo permite rotația și proiectarea fișierelor cu comenzi dezactivate](../../product/connections/vscode-permissions.png)

| Permisiune | Ce se schimbă |
| --- | --- |
| **Rotire automată** | Acest profil poate continua sarcina unui alt cont. Activează [Comutare](rotation.md) și în chat sau grup |
| **Fișiere de proiect** | Un model care acceptă instrumente poate lucra cu fișiere în cadrul nivelului de acces al chat-ului |
| **Execută comenzi** | Furnizorul poate primi ieșirea de comandă după aprobarea individuală. Comenzile pot accesa fișierele direct |

Începeți în modul doar în citire. Cere agentului să listeze fișierele dintr-un dosar de exemplu și să identifice titlul README. Comparaţi răspunsul cu cel al editorului. Cu acces de scriere în spațiul de lucru, poate crea un fișier sau poate înlocui un pasaj unic dintr-un fișier pe care l-a citit.

Instrumentele de fișiere necesită căi relative, directoare existente și fișiere UTF-8 până la 128 KiB. Căile ascunse și link-urile simbolice sunt excluse. Comenzile rulează la rădăcina proiectului timp de până la 60 secunde cu ieșire limitată. O rotație permite până la 40 cereri de model și 80 apeluri de instrumente. Fiecare comandă necesită confirmare chiar și cu acces complet.

După HTTP 429 serviciul folosește timpul de reîncercare dacă este furnizat. Comutarea trece peste profilurile API care nu au instrumente pe care sarcina le-a folosit deja. Furnizorul poate primi conținutul fișierului, ieșirea comenzii și [Contextul conversației](rotation.md#ce-primește-următorul-agent). Conținutul atașamentului brut este exclus din această transmitere API. [API erori de scriere](troubleshooting.md).
