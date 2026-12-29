# Kwoty, budżety i statystyki

## Oszacowanie czasu do pauzy

Otwórz **Konto & korzystanie**, aby zobaczyć pozostałe pięciogodzinne i tygodniowe limity oraz czasy resetowania, gdy są znane. Użyj **Wszystkie konta**, aby je porównać. Gotowe konta mogą nie mieć jeszcze odczytów. Wielokrotne logowanie z tego samego dostawcy i adresu e-mail liczy się tylko raz.

![Przykład prognozy i pozostałe kwoty pięciogodzinne i tygodniowe](../../../media/marketplace-account-quota.png)

Przykład szacuje 1 h 30 min na tym samym koncie i 14 h 48 min do pierwszej pauzy z przełączaniem. Rozwiń prognozę dla lokalnego czasu wznowienia i następnego odcinka pracy. Szacunki zmieniają się wraz z użytkowaniem.

Rotacja może przekraczać dostawców. Prognoza wykorzystuje pomiary z bieżącego dostawcy. **Pomiar** potrzebuje co najmniej dziesięciu minut aktywnych pomiarów i zmiany kwoty. Pozwól 15–30 aktywnych minut dla bardziej użytecznego oszacowania. Czekanie na formularz nie jest liczone jako aktywna praca.

## Ustawianie budżetu zadania

Otwórz wskaźnik budżetu w pobliżu pola wiadomości. Cel obejmuje zadanie i działania następcze. Kontrole występują na granicach odpowiedzi, więc odpowiedź może zakończyć się ponad celem. Użyj kontroli dostawcy, aby ograniczyć rzeczywiste opłaty.

| Tryb | Kiedy go używać |
| --- | --- |
| **Bez limitu** | Zatrzymaj ręcznie. Limity dostawcy pozostają |
| Token | Śledź wiele obrotów i przełączników kont. Model API wymaga zgłoszenia liczby tokenów wejściowych i wyjściowych |
| Tygodniowy procent | Śledź zmiany na jednym koncie bez przełączania |

Cele procentowe są dostępne dla Codex z logowaniem ChatGPT i raportowanym siedmiodniowym oknem. Okno pięciogodzinne nie może być wybrane.

Zaczynając od 35% używanego, dodatkowy 5% oznacza zatrzymanie się wokół 40% używanego. Inne czaty na tym koncie mogą przenieść ten sam odczyt. Sprawdź budżet i kolejkę przed kontynuowaniem.

## Przeczytaj statystyki

Otwórz **☰ → Otwórz ustawienia → Ogólne**. Włącz **Pokazuj tokeny na liście czatów** poniżej selektora języka. Dotyczy to każdego czatu w przestrzeniach roboczych w tym samym profilu VS Code. Po uaktualnieniu pierwsza przestrzeń robocza otwarta z zapisaną preferencją dostarcza wartość początkową.

Kliknij prawym przyciskiem myszy nazwę czatu i wybierz **Statystyki**.

Aby uzyskać szczegółowe informacje, wybierz jeden czat lub **Cały ciąg czatów**. Kontroluj tokeny wejściowe i wyjściowe, czas agenta, komunikaty, wywołania narzędzi i zmienione pliki, jeśli są dostępne. Zwiń łańcuch, aby zobaczyć sumę lub rozwiń go, aby porównać części.

- **—** oznacza brak raportu, **≥** sumę częściową i **≈** przybliżony czas.
- Wejście zawiera już buforowane tokeny. Wyjście zawiera tokeny rozumowania. Unikaj dodawania sum częściowych dwa razy.
- Starsze czaty Codex mogą odzyskać pasujący raport lokalny bez żądania modelu. Jeśli profil i raporty znikną, rozszerzenie nie będzie mogło odzyskać użycia z długości konwersacji.

Spróbuj [Interaktywny trójczat przykład](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics), aby porównać jedną część i całe zadanie.
