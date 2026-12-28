# Două grupuri cu conturi 6 şi 10

Două grupuri se pot ajuta reciproc fără un pas suplimentar de permisiune. Cu **Setări avansate** dezactivat, partajarea este deja permisă.

## Configurarea accesului reciproc

Deschideți fiecare grup sub **Setări → Grupuri**. Verificaţi aceste setări pe fila **Rotație** şi salvaţi fiecare grup.

| Setare | Grupa A | Grupa B |
| --- | --- | --- |
| Membri | A1…A6 | B1…B10 |
| Comutare automată | Cea mai mare cotă săptămânală rămasă | Cea mai mare cotă săptămânală rămasă |
| Când grupul ajunge la limitele sale | Utilizați orice cont disponibil | Utilizați orice cont disponibil |
| Setări avansate | Oprit | Oprit |

Selectează **A** în chat. Presupuneți că toți membrii sunt conectați, acceptă instrumentele de care are nevoie activitatea și sunt singurele conturi disponibile. Dezactivați bugetul săptămânal procentual.

1. Atâta timp cât A are un membru eligibil cu cotă, A folosește propriile conturi. Mai multă cotă în B singur nu va declanșa un comutator.
2. Odată ce toate cele șase conturi au atins limitele, B oferă un membru. Dintre conturile la fel de ocupate cu citiri, B alege cel mai mare procentaj din cota săptămânală rămasă.
3. Chiar dacă toți cei zece membri sunt ocupați, un membru potrivit al B cu cotă poate începe o altă activitate în paralel, în funcție de capacitatea de serviciu.
4. Dacă cota lui A se resetează în mijlocul activității, activitatea în execuție rămâne cu B. Următoarea cerere se poate întoarce la A. Acest lucru funcționează în ambele direcții.

**Exemplu de lucru.** Cu încărcare egală și fără citiri săptămânale, un server de testare a returnat HTTP 429 pentru fiecare membru al grupului original. A1 → … → A6 → B1 · B1 → … → B10 → A1. Comanda reală variază în funcție de disponibilitate, încărcare și citirile cotelor.

## Schimbarea unei direcții

Acțiunea la limită controlează unde poate merge munca acestui grup. Partajarea controlează dacă alte grupuri pot utiliza membrii acestui grup.

| Modificarea configuraţiei iniţiale | Poate A folosi B? | Poate B folosi A? |
| --- | --- | --- |
| Păstrați setările inițiale | Da. | Da. |
| Setează B la **Așteptați pentru resetare** | Da. | Nu. |
| Activați setările avansate în B și dezactivați partajarea acolo | Nu. | Da. |
| Setați ambele la **Așteptați pentru resetare** | Nu. | Nu. |

Acest tabel presupune o strategie activă în ambele grupuri. Alegând **Dezactivat** sub **Comutare automată** în B oprește B de la oferirea unui candidat și de la comutarea automată la A.

## Limitați domeniul de aplicare

- **Doar A şi B.** Opțiunea largă poate include un viitor al treilea grup sau conturi negrupate. Setați **Utilizarea unui alt grup** în fiecare și alegeți cealaltă după nume.
- **Doar munca acestui grup.** Selectaţi **Așteptați pentru resetare** şi dezactivaţi partajarea în setările avansate. Atribuiți acest grup specific pentru chat. **Automat** are un domeniu de aplicare mai larg.
- **Partajați, o sarcină pe rând.** În grupul de proprietate, permiteți sarcini multiple și ștergeți opțiunea paralelă imbricată. Debifați ambele dacă doriți să evitați atribuirea unei activități în așteptare unui anumit cont.

## Dacă chat-ul este în așteptare

Verificaţi [Selectarea contului](groups.md) şi [Încărcare](queue.md). Un cont ocupat, o conectare nereușită și permisiunile lipsă ale instrumentului sunt probleme separate. Dacă toate cotele eligibile sunt epuizate, bifați [Resurse automate de recapitulare](rotation.md). Un rezumat al muncii tale poate ajunge la un alt furnizor.
