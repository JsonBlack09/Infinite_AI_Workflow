# Kolejka wiadomości

**Kolejka** poniżej pola wiadomości kontroluje dostarczanie w jednym czacie. Zaczyna się. Twój wybór przetrwa restarty i zmiany konta.

| Stan | Enter lub Wyślij | Alt+Enter |
| --- | --- | --- |
| Bezczynny czat, pusta lista | Zacznij już teraz | Zacznij już teraz |
| Praca, Kolejka off | Wyjaśnienie bieżącego zadania | Kolejkowanie następnego zadania |
| Praca, Kolejka na | Kolejkowanie następnego zadania | Wyjaśnienie bieżącego zadania |
| Bezczynny czat, lista wstrzymana | Dodaj, jeśli kolejka jest włączona, w przeciwnym razie rozpocznij teraz | Cofnij tę akcję raz |

**Shift+Enter** dodaje linię. Wyłączenie kolejki zmienia sposób wysyłania nowych wiadomości i zachowuje istniejącą listę.

## Planowanie zadań w kolejności

Gdy agent zapisuje eksport, włącz opcję Queue. Wyślij „Test CSV pola zawierające przecinki”, a następnie „Aktualizuj przykład w przewodniku”. Oba pojawiają się powyżej pola wiadomości. Użyj **Alt+Enter** dla natychmiastowego wyjaśnienia, takiego jak „Zachowaj nazwy bieżących kolumn”.

- Zmiana kolejności, edytowanie, wysyłanie lub usuwanie elementów na liście. **Cofnij** jest dostępny przez dziesięć sekund po ostatnim usunięciu.
- Edytowanie wiersza ma automatyczne dostarczanie. **Zapisz** lub Enter zachowuje załączniki ze zmienionym tekstem. **Anuluj** lub Esc zachowuje oryginał. Jeśli zamknąłeś zakładkę podczas edycji, zaznacz **Wznów edycję** i **Anuluj edycję**.
- **Pause task** trzyma listę, a **Wznowienie zadania** ją zwalnia. **Zatrzymaj** zatrzymuje również bieg i Autopilota. **Kontynuuj zadanie** wznawia bieżące zadanie. **Zacznij od następnego** uruchamia pierwsze oczekujące zadanie, jeśli nic go nie blokuje.
- Jeśli agent nie może natychmiast zaktualizować, wybierz **Kolejka** lub **Zatrzymaj i wyślij**. W przypadku **Dostawa niepotwierdzona** sprawdź, czy agent otrzymał wiadomość przed ponownym wysłaniem. Nie ma automatycznego powtórzania.

## Dlaczego wiadomość wciąż czeka

Następne zadanie czeka na zakończenie bieżącego zadania. Sprawdź otwarte pytania, uprawnienia, automatyczne kontynuowanie, budżet i pauzy. Po przełączeniu konta bieżące zadanie jest wznawiane jako pierwsze. Przejrzyj **Odzyskane wiadomości** po aktualizacji przed wybraniem **Zacznij od następnego**.

Jeśli zmienisz grupy lub wybierzesz inne konto podczas uruchamiania, próba dodania wiadomości do starej kolejki pozostawia ją w programie do komponowania. Poczekaj na zakończenie zadania i wyślij z nowym wyborem lub przełącz się z powrotem i dodaj wiadomość do kolejki.

| Co widzisz | Co czeka |
| --- | --- |
| Wiadomość powyżej pola wiadomości | Następne zapytanie w tym czacie |
| **Czekanie na nieaktywne konto** | Nie ma jeszcze przypisanego konta. Sprawdź, czy wiele zadań jest dozwolonych |
| **Kolejka na konto** i nazwa | Przypisane do konta, którego grupa ma wyłączone wykonywanie równoległe |
| **Czekanie na kwotę** | Wymaga dostępnego konta lub resetowania przydziału |

[Zaawansowane ustawienia grupy](groups.md) sterowanie jednoczesną pracą z różnych czatów. W przypadku zadań zależnych, przechowuj żądania w jednym czacie i sprawdzaj ich kolejność na liście.
