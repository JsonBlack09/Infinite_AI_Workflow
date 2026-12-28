# Historia i kontekst czatu

## Znajdź konwersację

Szukaj **Menedżer sesji** według tytułu lub żądania. **Aktywne czaty** pokazuje zadania pracujące i oczekujące. **Projekty** znajduje niewysłane wiadomości. Tytuły pochodzą z pierwszego znaczącego żądania lokalnie. **Zmień nazwę** zmienia cały łańcuch. **Regeneracja tytułu** odbudowuje nazwę bez limitu modelu. Użyj folderów, aby porządkować czaty i [Grupy kont](groups.md), aby wybrać, kto pracuje nad nimi.

**Lokalne** pokazuje zadania zainstalowanych agentów i lokalne czaty serwerowe. **Chmura** pokazuje zewnętrzne API, VS Code modele i dostępną Claude Code historię. Przełączanie list nie przesyła plików projektu. Dzięki kompatybilnemu rozszerzeniu Claude Code odśwież historię chmury, aby uzyskać dostęp tylko do odczytu. Pozostaje w pamięci do momentu zamknięcia okna.

## Ponowne użycie monitu

Kliknij w okno wiadomości agenta lub modela na czacie.

1. Naciśnij **↑**, aby przywołać ostatnio wysłany monit. Naciśnij ponownie, aby przejść dalej wstecz.
2. Naciśnij **↓**, aby przejść do przodu. Jeszcze jedno naciśnięcie po najnowszym monicie przywraca wersję roboczą i pozycję kursora.
3. Aby wysłać ponownie monit, edytuj go, jeśli to konieczne, i naciśnij **Enter**. Strzałki nigdy nie wysyłają wiadomości. Oryginał pozostaje w rozmowie.

W wielowierszowej wiadomości **↑** przywołuje monit w pierwszej linii i **↓** przesuwa do przodu w ostatniej linii. Obejmuje to linie, które owijają się, aby dopasować okno. W innych miejscach strzałki przesuwają kursor.

Każdy czat ma swoją historię. Zapisane monity pozostają dostępne po ponownym uruchomieniu, w tym te z wcześniejszych części tego samego zadania. Przywołanie przywraca tylko tekst. Dołącz ponownie wszystkie potrzebne pliki. Niewysłane wersje robocze żyją w pamięci, gdy zakładka jest otwarta.

## Powrót do poprzedniej części

![Przykład pokazujący część czwartą powyżej trzech wcześniejszych czatów](../../../media/marketplace-chat-tree.png)

Po trzech przełączeniach, część czwarta jest na górze. Trzy wcześniejsze czaty pojawiają się poniżej, najpierw najnowsze. Wyszukiwanie znajduje zwinięte części. Wybierz **Otwórz bieżący czat** na dole wcześniejszej części, aby powrócić. Porównaj ich [Statystyki](usage.md).

W przypadku długich odpowiedzi kliknij przypiętą prośbę u góry, aby przeczytać ją w całości. Strzałki po prawej stronie przesuwają się między żądaniami. Licznik otwiera listę z wyszukiwaniem od dziesięciu załadowanych żądań wzwyż. Skopiuj blok kodu lub tabelę samodzielnie lub użyj **Kopiuj tekst** pod odpowiedzią dla całej wiadomości Markdown.

## Nowy czat z kontekstem

Wybierz **⋯ → Nowy czat z kontekstem** w żądanym wierszu. Możesz wybrać wcześniejszą część bez otwierania go.

![Menu wiersza czatu w VS Code](../../product/vscode-chat-context.png)

Przejrzyj kontekst rozmowy w nowej karcie i kopię tekstu roboczego z otwartego czatu. Usuń niechciane szczegóły, sprawdź folder, uprawnienia i konto, a następnie ponownie dodaj załączniki. Model otrzymuje tekst, gdy go wysyłasz. Oddzielny czat rozpoczyna się bez oryginalnej kolejki i drzew roboczych. Kopiuj ważne wersje robocze przed ponownym załadowaniem okna.

Wersja robocza zachowuje mówców i kolejność wiadomości. Jeśli widzisz „drugą opcję”, sprawdź, czy poprzednia odpowiedź zawiera listę opcji. Dla długiej dyskusji przejrzyj [Podsumowanie i ostatnie wymiany](rotation.md).

## Usuwanie części lub łańcucha

[Eksportowanie konwersacji](transfer.md) i zapisz najpierw przydatne edycje drzewa roboczego. Na bieżącym czacie **⋯ → Usuń** pokazuje liczbę części. Usuwanie wszystkich części obejmuje zwinięte czaty. Usunięcie wcześniejszego wiersza wpływa tylko na tę część. Sprawdź liczbę przed potwierdzeniem.
