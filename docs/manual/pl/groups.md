# Grupy kont

Grupa kont określa, kto może uruchomić zadanie. Folder czatu organizuje rozmowy. Możesz przypisać grupę do folderu. Zobacz [dwie grupy z kontami 6 i 10](sharing.md) dla kompletnego przykładu.

## Tworzenie i wybieranie grupy

1. Otwórz **Ustawienia → Połączenia**. Włącz konta, zakończ logowanie i zezwól na [Automatyczna rotacja](api.md) na uczestniczących profilach API.
2. Wybierz opcję **Ustawienia → Grupy → Nowa grupa**. Wybierz unikalną nazwę do 60 znaków. Nazwy są nierozróżnialne wielkości liter.
3. Dodaj członków na karcie **Konta**. Każde konto należy do maksymalnie jednej grupy. Użyj **…** na członku, aby zmienić jego kolejność lub przenieść go między grupami.
4. W polu **Rotacja** ustaw strategię i działanie, które należy podjąć w momencie osiągnięcia limitu. Wybierz opcję **Zapisz grupę**.
5. Kliknij **Nazwa grupy** w selektorze kont, aby wybrać je do następnego żądania. Ikona po lewej stronie zmienia strategię grupy. Sprawdź nazwę przed wysłaniem. Możesz również przypisać grupę podczas tworzenia lub zmiany nazwy folderu czatu. **Brak ograniczeń grupowych** usuwa to przypisanie.

![Zakładka Konta pokazuje sześciu członków i menu w każdym wierszu](../../product/vscode-groups-members-0928.png)

## Wybierz inną grupę w limit

![Grupa programistyczna używa kolejności listy i może przełączyć się na grupę tłumaczeniową](../../product/vscode-groups-simple-0928.png)

Zrzut ekranu pokazuje konkretny cel podróży. Aby zezwolić na udostępnianie wszystkich grup, wybierz ostatnią opcję w każdej grupie.

## Jak członek jest wybierany

Konta, które mogą rozpocząć teraz mają pierwszeństwo. Z tych usług preferuje się najmniej zajęte. Strategia rozrywa więzi.

| Strategia | Wynik |
| --- | --- |
| **Najwięcej tygodniowych kwot pozostało** | Wygrywa gracz z najwyższym procentem pozostałych tygodniowych punktów. Równe odczyty postępują zgodnie z kolejnością listy |
| **W kolejności listy** | Podąża za kolejnością członków grupy |
| **Wyłączone** | Wyłącza automatyczne przełączanie. Grupa przestaje również oferować kandydatów innym grupom |

W nowym czacie **Auto** może wybierać spośród uprawnionych dostawców. Wybór modelu może ograniczyć dostawcę. Ikona obok **Niepogrupowane** steruje również **Auto**. Wybierz grupę jawnie, aby rozpocząć od jej członków.

## Odczytywanie liczby grup

![Przykład prognozy kwotowej w 0.9.31 z czterema zadaniami na dwóch kontach](../../product/vscode-account-tasks-0931.png)

**2/6** oznacza, że dwóch z sześciu członków grupy jest dostępnych. **2** obok fioletowej ikony ludzi oznacza, że oboje są zajęci. W tabeli E pokazuje **▶ 3** i F pokazuje **▶ 1** dla łącznie czterech zadań.

- **Dostępne** liczy połączonych członków grupy kwalifikujących się do rotacji bez bieżącego limitu, w tym członków zajętych. Konta pożyczone z innych grup są wyłączone.
- **Ikona ludzi** liczy każde zajęte konto raz.
- **niebieski ▶** pokazuje liczbę zadań dla jednego konta, w tym zadań oczekujących na zatwierdzenie. Ikona i liczba znikają, gdy konto jest bezczynne.
- **Free** liczy dostępnych członków bez aktywnego zadania.

Długie nazwy kończą się wielokropkiem. Najedź kursorem myszy na grupę, aby zobaczyć jej pełną nazwę, limity, czasy resetowania i aktywne czaty. Kiedy wszyscy są zajęci, [Ustawienia zaawansowane](#ustawienia-zaawansowane) określa, kiedy może rozpocząć się następne zadanie.

## Sortowanie i przenoszenie kont

Otwórz selektor kont i **Przesuń kursor myszy nad nazwą grupy**. Kliknięcie nazwy powoduje wybranie grupy do czatu. Za pomocą klawiatury ustaw ostrość na grupie i naciśnij **Tab**, aby dotrzeć do nagłówków kolumn.

Tabela otwiera się po prawej stronie listy grup lub po lewej stronie w układzie od prawej do lewej. Wąskie panele utrzymują stół powyżej lub poniżej menu. Przechodzenie między nazwami w celu porównania grup. Aby posortować lub przenieść konto, przejdź bezpośrednio do tabeli. Możesz przekroczyć inne nazwy grup po drodze.

![Przykład prognozy kwotowej w 0.9.32 z tabelą kont po prawej stronie listy grup](../../product/vscode-group-side-0932.png)

- **Reset** wyświetla najwcześniej znany nadchodzący reset jako pierwszy. Konto, które osiągnęło dwa limity, może musieć czekać na oba. Dzień tygodnia jest wyświetlany przed czasem lokalnym. Najedź kursorem na godzinę, aby wyświetlić pełną datę.
- Kliknij przycisk **Konto**, **Plan**, **5h**, **Tydzień** lub **Reset**. Kliknij ponownie, aby odwrócić sortowanie. Brakujące wartości pojawiają się jako myślniki i pozostają na końcu.
- Sortowanie wpływa tylko na widok. Zmień kolejność obrotu pod **Ustawienia → Grupy → Konta**.

Kliknij **folder po lewej stronie ikony dostawcy;**, aby zobaczyć pełny adres i liczbę dostępnych grup. Wybierz miejsce docelowe, **Niepogrupowane** lub **Utwórz grupę...**. Zmiana jest zapisywana natychmiast, a konto dołącza do końca listy docelowej. Uruchomione zadanie jest kontynuowane, a czat zachowuje wybraną grupę.

Stół pozostaje otwarty dla dalszych ruchów. Gdy selektor jest otwarty, **Cofnij** przywraca ostatnio przeniesione konto do pierwotnej pozycji. Naciśnij **Esc**, aby zamknąć listę docelową, następnie tabelę, a następnie selektor.

![Przykład przeniesienia konta do innej grupy](../../product/vscode-group-move-0929.png)

W tej przykładowej prognozie połączenia demo raportują tylko czasy resetowania. Plan i procenty kwot są nieznane. Po przeniesieniu, przycisk cofania pojawi się obok adresu.

![Undo przywraca poprzednią pozycję](../../product/vscode-group-undo-0929.png)

## Kiedy grupa osiąga swoje granice

Jeśli przełączanie jest włączone, wybrana akcja jest wykonywana po osiągnięciu limitu przez wszystkich uprawnionych członków. Pusta grupa, błąd logowania lub zajęcie wszystkich członków nie spowoduje uruchomienia przełącznika.

| Akcja | Gdzie wygląda usługa |
| --- | --- |
| **Czekaj na reset** | Oryginalna grupa po resetowaniu |
| **Używanie konta niezgrupowanego** | Wybrane konto lub wybór strategii Ungrouped |
| **Użyj innej grupy** | Jedna określona grupa lub wszystkie grupy, które zezwalają na udostępnianie |
| **Użyj dowolnego dostępnego konta** | Udostępnianie grup i kont niezgrupowanych |

Każde źródło oferuje kandydata, stosując własną strategię. Jeśli zakwalifikuje się kilku kandydatów, pierwotna grupa porównuje ich według obciążenia i własnej strategii. Jeśli nazwano pojedyncze źródło, wyszukiwanie pozostaje w obrębie tego wyboru, nawet jeśli jest niedostępne. Przed włączeniem udostępniania sprawdź [Co może iść do innego dostawcy](rotation.md).

## Ustawienia zaawansowane

Nowe grupy zaczynają się od **Ustawienia zaawansowane** off. Udostępnianie, wiele zadań i równoległe wykonanie są dozwolone. Praca własna grupy nie ma priorytetu. Grupy zapisane przed pojawieniem się tego przełącznika zachowują swoje ograniczenia przy włączonych ustawieniach zaawansowanych. Wyłączenie go stosuje zwykłe zasady. Włączenie go z powrotem przywraca zapisane wybory.

![Grupa tłumaczeniowa umożliwia dzielenie się i równoległe zadania oraz priorytetyzuje własne zlecenia](../../product/vscode-groups-advanced-0928.png)

Zaznacz grupę **Kto jest właścicielem konta**. Usuń **Zezwalaj innym grupom na używanie kont tej grupy**, aby zatrzymać oferowanie członków do innych grup. Po włączeniu udostępniania, **Priorytetyzacja zadań tej grupy** daje pierwszeństwo oczekującej pracy od właściciela. Uruchomione zadania są kontynuowane.

| Zezwalaj na wiele zadań na jednym koncie | Zezwalaj na uruchamianie zadań równolegle | Kiedy wszyscy uprawnieni członkowie są zajęci |
| --- | --- | --- |
| Off | Hidden | Czekaj na darmowe konto bez przypisywania go |
| On | Off | Kolejka na określonym koncie, dopóki nie będzie wolna |
| On | On | Uruchamianie innego zadania, jeśli pozwalają na to kwota i pojemność usługi |

Równolegle czaty mogą edytować te same pliki. Używaj oddzielnych folderów roboczych lub uruchamiaj powiązane zmiany w kolejności. [Kolejka wiadomości](queue.md) kontroluje żądania w ramach jednego czatu.

## Edytuj lub usuń

Rozłącz czaty i foldery przed usunięciem grupy. Potwierdzenie usunięcia pozostawia niezapisane zmiany w innych grupach w formularzu. Usunięcie połączenia powoduje również usunięcie jego konta z grupy. Puste grupy zachowują swoje ustawienia i są pomijane podczas [eksport](transfer.md).
