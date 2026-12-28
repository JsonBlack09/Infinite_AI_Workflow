# Rotacja i ciągłość zadań

Gdy konto osiągnie swój limit, rozszerzenie automatycznie wybiera następne dostępne konto od tego samego lub innego dostawcy i kontynuuje to samo zadanie w tej samej karcie. Wymaga to włączenia rotacji i kwalifikującego się miejsca docelowego.

## Włącz automatyczne przełączanie

1. Otwórz **Ustawienia → Połączenia**. Zaloguj się na co najmniej dwóch kwalifikujących się kontach. Dla profili API włącz **Automatyczna rotacja** i przyznaj narzędzia potrzebne do wykonania zadania.
2. Otwórz **Ustawienia → Grupy** i [Dodaj konta do grupy](groups.md). W **Rotacja** wybierz strategię i zdecyduj, co się stanie przy limit. Zapisz grupę.
3. W selektorze kont kliknij nazwę grupy, aby najpierw użyć jej członków. Użyj ikony obok nazwy, aby zmienić strategię. **Wyłączone** wyłącza przełączanie.
4. Sprawdź [budżet](usage.md). Token target pozwala na przełączanie. Tygodniowy procentowy budżet przypięte jest do jednego konta.

## Porównaj strategie

Pierwsze konto jest na swoim limit. Drugi ma 40% tygodniowego limitu pozostałego, a trzeci ma 75%. Oba są bezczynne i wspierają zadanie.

| Strategia | Następne konto |
| --- | --- |
| **W kolejności listy** | Drugie konto. Zawijanie zaznaczenia na końcu listy |
| **Najwięcej tygodniowych kwot pozostało** | Trzecie konto. Jest to ustawienie domyślne dla nowych czatów. Krawaty są w kolejności listy |

Konta bez tygodniowych odczytów plasują się za kontami mierzonym. W przypadku braku odczytów obowiązuje kolejność listy. Śledzenie i zmiany strategii utrzymują rachunek bieżący. Wybierz ponownie **Auto**, aby wybrać ponownie. Po wyłączeniu przełączania, **Auto** rozpoczyna się od pierwszego dostępnego konta i pozostaje tam.

## Kiedy ostatnia odpowiedź wyczerpie limit

Wyślij kontynuację w tym samym czacie. Przejmuje je kwalifikujące się konto. W przeciwnym razie obok wiadomości oczekującej pojawia się **Czekanie na kwotę**. Unikaj wysyłania go dwa razy. Jeśli automatyczne wznowienie jest włączone, usługa czeka na najwcześniejsze znane resetowanie. Bez czasu resetowania domyślny interwał między próbami wynosi dziesięć minut. W VS Code zaznacz `octoaiInfinite.autoResumeOnLimitReset`.

Rozwiń **At limit** dla czasów resetowania. Jeśli kwota jest dostępna, zaznacz [Dostęp do narzędzia](api.md) i [Zajęte konta](queue.md). Kontyngenty i opłaty dostawcy nadal obowiązują.

## Co otrzymuje następny agent

Jeśli praca nigdy nie rozpoczęła się, pełne żądanie można spróbować ponownie. Podczas wznawiania pracy autoryzowanej przez Ciebie, agent jest proszony o sprawdzenie wyniku przerwanej akcji przed ponownym jej podjęciem. Folder roboczy i zapisane zmiany pozostają na swoim miejscu. Kolejka pracy czeka na bieżące zadanie.

Następne konto może otrzymywać ostatnie wiadomości, odpowiedzi, decyzje, ścieżki plików, kod i wyniki sprawdzania. Usługa nie obejmuje surowych logów terminali i pól formularzy oznaczonych jako tajne.

**Przed włączeniem rotacji**, upewnij się, że każdy potencjalny dostawca może otrzymać te informacje. Odbiorca może otrzymać całą konwersację, w tym kod i dane wklejone do zwykłych wiadomości. Aby samodzielnie sprawdzić kontekst przed wysłaniem, użyj [Nowy czat z kontekstem](history.md).

## Jak działa pamięć konwersacji

Zmiany konta zachowują dyskusje przed przydzieleniem jakiejkolwiek pracy. Na przykład kreator sugeruje dwie metody grupowania. Odpowiadasz „drugi” i pytasz dlaczego. Obie opcje, Twoja odpowiedź i pytanie, podróżują razem. Asystent jest proszony o odpowiedź na pytanie. Działanie na podstawie propozycji wymaga Twojej zgody.

- **Ostatnie wymiany.** Rozszerzenie odczytuje publiczne wiadomości w kolejności wzdłuż wybranej gałęzi, w tym odpowiedzi asystentów i publiczne odpowiedzi na formularze. Krótka rozmowa podróżuje w całości. Wcześniejsza pauza może pojawić się w pierwotnym miejscu przed późniejszym żądaniem wznowienia.
- **Historia** Po odpowiedzi w długiej rozmowie to samo połączenie może podsumować alternatywy, powody, decyzje i poprawki. To oddzielne żądanie tła zużywa tokeny. Rozszerzenie przechowuje podsumowanie i jego ostatnią wiadomość lokalnie. Następna aktualizacja wykorzystuje to podsumowanie i kolejne wymiany.
- **Stan pracy.** Kiedy narzędzia były uruchamiane, ostatnie wywołania zawierały ich nazwy i czy zakończyły się powodzeniem, niepowodzeniem lub nieznanym wynikiem. Zmiany plików i niedokończone kroki są wyświetlane osobno. Dyskusja bez działań nie ma sekcji pracy.

**Co dzieje się na przełączniku**

Pytanie pozostaje pytaniem. Krótkie „zrób to” następuje po propozycji, do której się odnosi. Pytania z formularza publicznego utrzymują opcje w porządku. Rozszerzenie czeka, aż odpowiesz na otwarty formularz. Jeśli limit zostanie osiągnięty po potwierdzeniu ostatecznej odpowiedzi, usługa czeka na następną wiadomość. Wstrzymana praca pozostaje wstrzymana. Użyj przycisku stop, aby niezawodnie zatrzymać pracę. Model interpretuje instrukcje swobodnej formy.

Jeśli limit przerwie pracę, następny agent otrzymuje informację o poprzednich operacjach. Sprawdź niepewny wynik przed powtórzeniem operacji. Same historyczne wiadomości i podsumowania nie upoważniają do podjęcia działań.

**Ile pasuje**

Usługa szacuje rozmiar tekstu i pozwala na 60% okna kontekstowego odbiorcy dla historii i żądania. Pozostaje w ten sposób miejsce na instrukcje, narzędzia i odpowiedź. Można określić okno dla [niestandardowe API](api.md). Nieznane okna domyślnie szacują tokeny 8,192 dla API i modeli lokalnych lub 32,768 dla innych połączeń. Zmiana modelu po otwarciu wersje roboczej może ponownie skrócić starszy tekst. Żądanie na końcu pozostaje nienaruszone.

W przypadku nagłego ograniczenia usługa wykorzystuje zapisane podsumowanie i tyle kolejnych wymian, ile jest to możliwe. Bez podsumowania faworyzuje ostatnie wymiany. Bardzo długa wiadomość może zostać skrócona do końca. Przejrzyj ważne szczegóły w [Nowy czat](history.md). Otwieranie go nie wywołuje modelu.

Usługa żąda podsumowania między odpowiedziami w sesji hosta lokalnego. Przy budżecie tokenowym sprawdza pozostały limit i rejestruje wykorzystanie zgłoszone przez dostawcę. Tygodniowe limity procentowe, limity pieniężne i izolowane czasy uruchamiania wyłączają to żądanie w tle. Usługa nie przełącza kont w celu przygotowania podsumowania.
