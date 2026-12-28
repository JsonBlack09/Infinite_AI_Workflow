# Accountgroepen en accounts

Een accountgroep bepaalt wie een taak kan uitvoeren. Een chatmap organiseert gesprekken. U kunt een groep toewijzen aan een map. Zie [Twee groepen met 6 en 10 accounts](sharing.md) voor een compleet voorbeeld.

## Een groep maken en selecteren

1. Open de **Instellingen → Verbindingen**. Schakel de accounts in, voltooi het aanmelden en laat [Automatisch wisselen](api.md) toe op deelnemende API profielen.
2. Selecteer **Instellingen → Groepen → Nieuwe groep maken**. Kies een unieke naam tot 60 tekens. Namen zijn hoofdlettergevoelig.
3. Voeg leden toe op het tabblad **Accounts**. Elke account behoort tot maximaal één groep. Gebruik **…** op een lid om het te herschikken of te verplaatsen tussen groepen.
4. Stel onder **Draaien** de strategie en de actie in die bij de limiet moet worden uitgevoerd. Kies **Groep opslaan**.
5. Klik op de **Groepsnaam** in de accountkiezer om deze te selecteren voor uw volgende aanvraag. Het icoon links verandert de strategie van de groep. Controleer de naam voordat u verzendt. U kunt ook een groep toewijzen wanneer u een chatmap maakt of de naam ervan wijzigt. **Geen groepsbeperking** verwijdert die toewijzing.

![Het tabblad Accounts toont zes leden en een menu op elke rij](../../product/vscode-groups-members-0928.png)

## Kies een andere groep bij de limiet

![De ontwikkelingsgroep gebruikt lijstvolgorde en kan overschakelen naar de vertaalgroep](../../product/vscode-groups-simple-0928.png)

De screenshot toont een specifieke bestemming. Als u alle groepen wilt toestaan, selecteert u de laatste optie in elke groep.

## Hoe een lid wordt gekozen

Accounts die nu kunnen starten hebben voorrang. Van die, de service geeft de voorkeur aan de minst drukke. De strategie breekt banden.

| Strategie | Resultaat |
| --- | --- |
| **Meest wekelijkse quota over** | Het hoogste resterende wekelijkse percentage wint. Gelijke metingen volgen lijstvolgorde |
| **In lijstvolgorde** | Volgt de volgorde van de groepsleden |
| **Uit** | Schakelt automatisch schakelen uit. De groep stopt ook met het aanbieden van kandidaten aan andere groepen |

In een nieuwe chat kan **Auto** kiezen uit meerdere in aanmerking komende providers. Een model selectie kan de provider beperken. Het pictogram naast **Niet gegroepeerd** regelt ook **Auto**. Selecteer expliciet een groep om te beginnen met de leden.

## Het lezen van de groepstellingen

![Voorbeeld quotaprognose in 0.9.31 met vier taken op twee accounts](../../product/vscode-account-tasks-0931.png)

**2/6** betekent dat twee van de zes groepsleden beschikbaar zijn. De **2** naast het paarse mensen icoon betekent dat beide bezig zijn. In de tabel toont E **▶ 3** en F **▶ 1** voor in totaal vier taken.

- **Beschikbaar** telt verbonden groepsleden die in aanmerking komen voor rotatie zonder huidige limiet, inclusief drukbezette leden. Rekeningen die van andere groepen zijn geleend, zijn uitgesloten.
- De **Groep mensen pictogram** telt elk bezet account eenmaal.
- Een **blauw ▶** geeft het aantal taken voor één account weer, inclusief taken die goedkeuring nodig hebben. Het pictogram en de telling verdwijnen wanneer het account inactief is.
- **Gratis** telt beschikbare leden met geen actieve taak.

Lange namen eindigen met een ellips. Plaats de muisaanwijzer op de groep om de volledige naam, quota, resettijden en actieve chats te zien. Wanneer iedereen bezig is, bepaalt [Geavanceerde instellingen](#geavanceerde-instellingen) wanneer de volgende taak kan beginnen.

## Sorteren en verplaatsen van rekeningen

Open de accountkiezer en **Beweeg de muis over de groepsnaam**. Als u op de naam klikt, wordt de groep voor de chat geselecteerd. Focus met het toetsenbord op de groep en druk op **Tab** om de kolomkoppen te bereiken.

De tabel wordt geopend aan de rechterkant van de groepslijst of aan de linkerkant in een indeling van rechts naar links. Smalle panelen houden de tabel boven of onder het menu. Ga tussen namen om groepen te vergelijken. Om een account te sorteren of te verplaatsen, gaat u rechtstreeks naar de tabel. Je kunt andere groepsnamen onderweg tegenkomen.

![Voorbeeld quotaprognose in 0.9.32 met de rekeningen tabel rechts van de groepslijst](../../product/vscode-group-side-0932.png)

- **Opnieuw instellen** geeft de vroegste bekende aankomende reset als eerste weer. Een account dat twee limieten heeft bereikt, moet mogelijk op beide wachten. De weekdag wordt weergegeven vóór de lokale tijd. Beweeg de muisaanwijzer over de tijd voor de volledige datum.
- Klik op **Account**, **Plan**, **5h**, **Week** of **Opnieuw instellen**. Klik nogmaals om de sortering om te draaien. Ontbrekende waarden worden weergegeven als streepjes en blijven aan het einde staan.
- Sorteren heeft alleen invloed op de weergave. Wijzig de rotatievolgorde onder **Instellingen → Groepen → Accounts**.

Klik op de **De map links van het providerpictogram** om het volledige adres en beschikbaarheidsaantallen voor andere groepen te zien. Selecteer een bestemming, **Niet gegroepeerd** of **Groep aanmaken...**. De wijziging wordt onmiddellijk opgeslagen en het account wordt aan het einde van de doellijst toegevoegd. Een actieve taak gaat verder en de chat behoudt de geselecteerde groep.

De tafel blijft open voor verdere zetten. Terwijl de kiezer geopend is, herstelt **Ongedaan maken** het laatst verplaatste account naar de oorspronkelijke positie. Druk op **Esc** om de bestemmingslijst te sluiten, vervolgens de tabel en vervolgens de kiezer.

![Voorbeeld van het verplaatsen van een account naar een andere groep](../../product/vscode-group-move-0929.png)

In deze voorbeeldprognose rapporteren de demoverbindingen alleen resettijden. Het plan en de quotapercentages zijn onbekend. Na de verplaatsing verschijnt de knop Ongedaan maken naast het adres.

![Ongedaan maken herstelt de vorige positie](../../product/vscode-group-undo-0929.png)

## Wanneer de groep zijn grenzen bereikt

Als schakelen is ingeschakeld, wordt de gekozen actie toegepast zodra alle in aanmerking komende leden een limiet hebben bereikt. Een lege groep, een aanmeldingsfout of het feit dat alle leden alleen bezig zijn, activeert geen schakelaar.

| Actie | Waar de service naar uitziet |
| --- | --- |
| **Wacht op reset** | De oorspronkelijke groep na een reset |
| **Een niet-gegroepeerde account gebruiken** | Een geselecteerde rekening of de keuze van de ongegroepeerde strategie |
| **Een andere groep gebruiken** | Een specifieke groep of alle groepen die delen toestaan |
| **Gebruik elk beschikbaar account** | Groepen en niet-gegroepeerde accounts delen |

Elke bron biedt een kandidaat aan met een eigen strategie. Als meerdere kandidaten zich kwalificeren, vergelijkt de oorspronkelijke groep ze op basis van belasting en eigen strategie. Als u een enkele bron hebt genoemd, blijft de zoekopdracht binnen die keuze, zelfs als deze niet beschikbaar is. Controleer [Wat kan naar een andere provider gaan](rotation.md) voordat u het delen inschakelt.

## Geavanceerde instellingen

Nieuwe groepen beginnen met **Geavanceerde instellingen** uit. Delen, meerdere taken en parallelle uitvoering zijn toegestaan. Het eigen werk van de groep heeft geen prioriteit. Groepen die zijn opgeslagen voordat deze schakelaar bestond, behouden hun beperkingen met geavanceerde instellingen aan. Als u deze uitschakelt, gelden de gewone regels. Als u deze optie weer inschakelt, worden uw opgeslagen keuzes hersteld.

![De vertaalgroep maakt het mogelijk om taken te delen en parallel te werken en prioriteert haar eigen verzoeken](../../product/vscode-groups-advanced-0928.png)

Vink de groep **De eigenaar van het account** aan. Schakel **Andere groepen toestaan om de accounts van deze groep te gebruiken** uit om te stoppen met het aanbieden van leden aan andere groepen. Als delen is ingeschakeld, geeft **Prioriteer de taken van deze groep** prioriteit aan lopende werkzaamheden van de eigenaar. Uitgevoerde taken worden voortgezet.

| Meerdere taken toestaan op één account | Toestaan dat taken parallel worden uitgevoerd | Wanneer alle in aanmerking komende leden bezet zijn |
| --- | --- | --- |
| Uit | Verborgen | Wacht op een gratis account zonder er een toe te wijzen |
| Aan | Uit | Wachtrij op een specifiek account totdat het vrij is |
| Aan | Aan | Een andere taak starten als quota en servicecapaciteit dit toestaan |

Parallelle chats kunnen dezelfde bestanden bewerken. Gebruik afzonderlijke werkmappen of voer gerelateerde wijzigingen in volgorde uit. De [Berichtwachtrij](queue.md) controleert verzoeken binnen één chat.

## Bewerken of verwijderen

Ontkoppel chats en mappen voordat u een groep verwijdert. Als u de verwijdering bevestigt, blijven de niet-opgeslagen bewerkingen in andere groepen in het formulier staan. Als u een verbinding verwijdert, wordt ook het account van de verbinding uit de groep verwijderd. Lege groepen behouden hun instellingen en worden overgeslagen tijdens [export](transfer.md).
