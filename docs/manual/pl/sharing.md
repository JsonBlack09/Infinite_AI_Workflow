# Dwie grupy z kontami 6 i 10

Dwie grupy mogą sobie nawzajem pomagać bez dodatkowego kroku uzyskiwania uprawnień. Jeśli **Ustawienia zaawansowane** jest wyłączone, udostępnianie jest już dozwolone.

## Konfigurowanie wzajemnego dostępu

Otwórz każdą grupę pod **Ustawienia → Grupy**. Sprawdź te ustawienia na zakładce **Rotacja** i zapisz każdą grupę.

| Ustawienie | Grupa A | Grupa B |
| --- | --- | --- |
| Członkowie | A1…A6 | B1…B10 |
| Auto-switching | Najwięcej tygodniowych kwot pozostało | Najwięcej tygodniowych kwot pozostało |
| Kiedy grupa osiąga swoje granice | Użyj dowolnego dostępnego konta | Użyj dowolnego dostępnego konta |
| Ustawienia zaawansowane | Off | Off |

Wybierz **A** w czacie. Załóżmy, że wszyscy członkowie są zalogowani, obsługują narzędzia potrzebne do wykonania zadania i są jedynymi dostępnymi kontami. Wyłącz procentowy budżet tygodniowy.

1. Dopóki A ma uprawnionego członka z kwotą, A używa własnych kont. Większa kwota w B sama w sobie nie wywoła przełącznika.
2. Gdy wszystkie sześć kont osiągnie limit, B oferuje członka. Spośród równie zajętych kont z odczytami, B wybiera najwyższy procent pozostałego tygodniowego limitu.
3. Nawet jeśli wszyscy dziesięć członków są zajęci, odpowiedni członek B z przydziałem może rozpocząć inne zadanie równolegle, z zastrzeżeniem możliwości usługi.
4. Jeśli przydział A zostanie zresetowany w połowie zadania, uruchomione zadanie pozostaje z B. Następne żądanie może powrócić do A. Działa to w obu kierunkach.

**Pracował przykład.** Przy równym obciążeniu i braku odczytów tygodniowych serwer testowy zwrócił HTTP 429 dla każdego członka pierwotnej grupy. A1 → … → A6 → B1 · B1 → … → B10 → A1. Rzeczywiste zamówienie zależy od dostępności, obciążenia i odczytów kwot.

## Zmiana jednego kierunku

Akcja na granicy kontroluje, gdzie praca tej grupy może iść. Udostępnianie kontroluje, czy inne grupy mogą używać członków tej grupy.

| Zmiana z początkowej konfiguracji | Czy A może użyć B? | Czy B może użyć A? |
| --- | --- | --- |
| Zachowaj początkowe ustawienia | Tak | Tak |
| Ustaw B na **Czekaj na reset** | Tak | Nie |
| Włącz ustawienia zaawansowane w B i wyłącz udostępnianie tam | Nie | Tak |
| Ustaw obie na **Czekaj na reset** | Nie | Nie |

Tabela ta zakłada aktywną strategię w obu grupach. Wybranie **Wyłączone** w **Auto-switching** w B powstrzymuje B od oferowania kandydata i automatycznego przełączania się na A.

## Ograniczenie zakresu

- **Tylko A i B.** Opcja szeroka może obejmować przyszłą trzecią grupę lub niepogrupowane konta. Ustaw **Użyj innej grupy** w każdym i wybierz drugi po nazwie.
- **Tylko praca tej grupy.** Wybierz **Czekaj na reset** i wyłącz udostępnianie w ustawieniach zaawansowanych. Przypisz tę konkretną grupę do czatu. **Auto** ma szerszy zakres.
- **Udostępniaj, jedno zadanie na raz.** W grupie właścicieli zezwalaj na wiele zadań i wyczyść opcję zagnieżdżonego równoległego. Wyczyść oba, jeśli chcesz również uniknąć przypisywania oczekującego zadania do określonego konta.

## Jeśli czat czeka

Sprawdź [Wybór konta](groups.md) i [Żądanie](queue.md). Zajęte konto, nieudany login i brakujące uprawnienia do narzędzi to odrębne problemy. Jeśli wszystkie kwalifikujące się kwoty są wyczerpane, zaznacz [Automatyczne powtórzenie](rotation.md). Podsumowanie Twojej pracy może dotrzeć do innego dostawcy.
