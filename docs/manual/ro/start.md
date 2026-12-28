# Instalare și primul chat

## VS Code

1. În VS Code 1.99 sau mai târziu, deschideţi **Extensii** şi găsiţi [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) prin **Darklight**. Căutaţi `Darklight.octoai-infinite` şi alegeţi **Instalare**.
2. Pentru instalare manuală, descărcați **VSIX** din [Eliberări](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) pentru Windows, Linux sau macOS și arhitectura x64 sau ARM64 corespunzătoare. Alege **Extensii → … → Instalare din VSIX...** şi selectează acel fişier.
3. Deschideți un folder de încredere pe care îl cunoașteți. Selectați pictograma caracatiță în bara de activități sau rulați **Infinite AI Workflow: Deschide chat-ul** în paleta de comenzi.
4. Interfața începe în limba engleză. Foloseste globul de langa compozitor sau **☰ → Deschide setările → General → Limba interfeței**. Alege **Folosiți limba VS Code** pentru a se potrivi editorului. Paleta de comenzi urmează întotdeauna limba editorului.

## JetBrains

Într-o versiune IDE 2026.1 sau mai recentă, deschideți **Setări → Plugin-uri → Piața de piață**, găsiți [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) și alegeți **Instalare**. Pentru instalarea manuală de la 2024.3, descărcați pluginul JetBrains ZIP pentru platforma dvs. Selectați arhiva intactă în **Setări → Plugin-uri → ⚙ → Instalați pluginul de pe disc...**.

Reporniți dacă vi se solicită. Deschide un proiect local de încredere și alege **Vezi → Instrument de lucru Windows → Infinite AI Workflow → Conversație nouă**. Utilizați acțiunile ferestrei instrumentului pentru setări și gestionarea licențelor.

## Înainte de a trimite

Confirmați utilizarea. În VS Code rulați **Infinite AI Workflow: Licență de utilizare**. Alegerea este stocată local. Persoanele fizice pot folosi proiectul gratuit, inclusiv munca comercială a clienților. Organizațiile au nevoie de o licență plătită pentru a lucra în numele lor. Vezi [Termeni de proiect](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) sau [Solicitați o licență](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Deschideţi **☰ → Deschide setările → Conexiuni → Adaugă conexiune** şi [Alege un model sau agent](connections.md).
2. Alegeţi **Conversație nouă** sau **Salvați și începeți chat-ul**. Pentru prima rulare a agentului selectați **Doar citire** și verificați folderul.
3. Întreabă „Sugerează două câmpuri pentru un raport de comenzi”. După răspuns întreabă „Utilizează acele câmpuri într-un antet CSV”. Verifică dacă apar aceleași nume. Acest test nu are nevoie de date private sau acces la fișiere.
4. Redeschideți conversația din listă. Verificaţi cele două mesaje, numele conexiunii şi modelul. Dacă răspunsul lipsește, consultați [Depanare](troubleshooting.md).

![Exemplu de sarcină, istoricul chat-ului și modificările pentru revizuire în VS Code](../../../media/marketplace-workbench.png)

## Actualizări

Terminați mai întâi munca activă. Când faceți upgrade de la 0.7.x, dezactivați extensia veche, păstrați datele sale și reporniți toate ferestrele VS Code. Verificați istoricul și conturile înainte de a elimina vechea instalare. [Exportul setărilor](transfer.md) exclude datele de conectare.
