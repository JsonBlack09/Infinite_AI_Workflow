# Conexiuni și modele

Deschideţi **☰ → Deschide setările → Conexiuni → Adaugă conexiune**. Decideți ce ar trebui să vadă modelul.

| Scop | Conexiune | Verificați |
| --- | --- | --- |
| Explicați codul lipit | Chat cu text | Trimite conversația fără instrumente de proiect |
| Găsirea și remedierea unei erori | Agent instalat sau [Profilul API](api.md) cu instrumente | Folderul de lucru, modelul și permisiunile |
| Continuarea peste limitele cotei | Două sau mai multe conturi eligibile | Permisiunea de rotație și instrumente compatibile pe fiecare |
| Lucrați printr-un program local ACP | ACP agent | Executabilul este vizibil pentru editor și semnat în |

![Patru tipuri de conexiuni în VS Code](../../product/connections/vscode-add.png)

## Modele locale de afaceri

1. Porniţi Ollama sau LM Studio, încărcaţi un model şi activaţi serverul API.
2. Deschideţi **Modelul local**. Extensia verifică `http://127.0.0.1:11434/v1` pentru Ollama și `http://127.0.0.1:1234/v1` pentru LM Studio.
3. Pentru un port diferit, alegeți **Alte servere locale** și introduceți baza URL. Alege un model descoperit sau introduce ID-ul exact.
4. Pentru o listă goală, testați descoperirea de la gazda extensiei. Pentru Ollama în PowerShell, executați următoarea comandă.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

O listă de ID-uri confirmă accesul la catalog. Trimite un mesaj scurt de chat pentru a verifica inferenţa. Înlocuiți portul `1234` pentru LM Studio.

## Modele de editor și servicii cloud

- **Găsiți VS Code modele** arată modelele pe care editorul le pune la dispoziţie. Verificați extensia furnizorului și conectați-vă în același profil.
- Pentru **OpenRouter** sau **Îmbrățișând fața**, conectați-vă prin browser dintr-o fereastră locală VS Code. Dacă este necesar, introduceți ID-ul public al aplicației sub **Hugging Face · Întrebări frecvente**.
- Sub **Furnizor cloud**, caută după nume sau domeniu. Pentru o adresă diferită, configuraţi un [personalizat API](api.md).

## Agenți instalați

Pentru Codex sau Claude Code, instalați programul corespunzător. Selectați **Agent instalat → Autentificare**, completați autentificarea și verificați starea contului. În VS Code, **Copiază linkul de autentificare** lângă Codex log-in vă permite să alegeți un browser pe același computer. Lăsați editorul deschis. Copierea din nou returnează același link până la finalizare, anulare sau expirare. Păstrați acest link privat.

ACP conectează chat-ul la un program de agent. Conectați-vă prin intermediul terminalului editorului. Google Antigravity folosește `agy acp --login`, Mistral Vibe folosește `vibe` și Kimi Code folosește `kimi login`. [Executable pentru chat](reference.md) poate fi diferit de comenzile de autentificare. Reporniți editorul după modificările PATH. Programul agent controlează instrumentele și permisiunile sale.

## Gestionarea conexiunilor

Chat afișează conexiunile activate. Modele frecvent utilizate. Puteți salva modelul și nivelul de raționament separat pentru fiecare agent acceptat. Lăsați aceste câmpuri goale pentru furnizorii impliciți.

Pauzarea ascunde conexiunea și păstrează acreditările și istoricul acesteia. Verificaţi numele înainte de a alege **… → Șterge contul de utilizator**. Pentru o conexiune text legată, puteți reveni la modul doar chat, păstrând conexiunea text. Revizuiți [Acces la proiect](work.md) înainte de a lucra cu fișierele.
