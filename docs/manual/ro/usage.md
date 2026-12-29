# Cote, bugete și statistici

## Estimarea timpului până la o pauză

Deschideți **Cont & utilizare** pentru a vedea cotele rămase de cinci ore și săptămânale și orele de resetare atunci când sunt cunoscute. Foloseste **Toate conturile** pentru a le compara. Conturile gata pot avea încă nici o citire. Conectările repetate cu același furnizor și e-mail se vor număra o singură dată.

![Exemplu de prognoză și cote rămase de cinci ore și săptămânale](../../../media/marketplace-account-quota.png)

Exemplul estimează 1 h 30 min numai pe acest cont și 14 h 48 min până la prima pauză cu comutare. Extindeți prognoza pentru timpul de reluare locală și următoarea perioadă de lucru. Estimările se modifică în funcție de utilizare.

Rotația poate traversa furnizorii. Prognoza utilizează măsurători de la furnizorul curent. **Măsurare** are nevoie de cel puțin zece minute de măsurători active și o schimbare de cotă. Permite 15–30 minute active pentru o estimare mai utilă. Așteptarea unui formular nu este considerată muncă activă.

## Setarea unui buget de activitate

Deschideți indicatorul de buget lângă câmpul de mesaje. Ţinta acoperă sarcina şi urmările acesteia. Verificarea are loc la limitele răspunsului, astfel încât un răspuns poate termina peste țintă. Utilizați controalele furnizorului pentru a limita taxele efective.

| Mod | Când să-l folosești |
| --- | --- |
| **Fără limită** | Opriți manual. Limitele furnizorilor rămân |
| Jetoane | Urmăriți mai multe ture și schimbări de cont. Modelul API necesită raportarea numărului de tokenuri de intrare și ieșire |
| Procent săptămânal | Urmăriți modificările dintr-un singur cont fără a comuta |

Obiectivele procentuale sunt disponibile pentru Codex cu conectare ChatGPT și o fereastră raportată de șapte zile. Fereastra de cinci ore nu poate fi selectată.

Începând de la 35% utilizat, un suplimentar 5% înseamnă pauză în jurul 40% utilizat. Alte chat-uri din acel cont pot muta aceeași citire. Verificaţi bugetul şi coada înainte de a continua.

## Citiți statisticile

Deschideţi **☰ → Deschide setările → General**. Activaţi **Arată tokenurile în lista de conversații** sub selectorul de limbă. Acest lucru se aplică pentru fiecare chat din spațiile de lucru din același profil VS Code. După un upgrade, primul spațiu de lucru pe care îl deschideți cu o preferință salvată furnizează valoarea inițială.

Faceți clic dreapta pe un nume de chat și alegeți **Statistici**.

Pentru detalii, alegeți un chat sau **Întregul lanț de conversații**. Inspectați token-urile de intrare și ieșire, timpul agentului, mesajele, apelurile de instrumente și fișierele modificate, acolo unde sunt disponibile. Retrageți lanțul pentru total sau extindeți-l pentru a compara părțile.

- **—** înseamnă nici un raport, **≥** un total parțial și **≈** timp aproximativ.
- Intrarea include deja token-uri cache. Ieșirea include token-uri de raționament. Evitați adăugarea subtotalurilor de două ori.
- Chaturile mai vechi Codex pot recupera un raport local potrivit fără o cerere de model. Dacă profilul și rapoartele dispar, extensia nu poate recupera utilizarea din durata conversației.

Încercați [Exemplu interactiv cu trei chat-uri](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics) pentru a compara o parte și întreaga sarcină.
