# Praca z plikami projektu

## Wybierz folder i model

Użyj kontroli folderu obok przycisku nowego czatu. Zacznij w pustym katalogu, podfolderze lub Git checkout. Rozszerzenie zachowuje wybrany przez Ciebie podfolder i pozostawia tworzenie repozytorium Tobie. Wybierz jeden folder dla nowego czatu. Po rozpoczęciu pracy, zmiana folderów otwiera osobną kartę i pozostawia oryginalne zadanie i wersję roboczą w stanie nienaruszonym.

Wybierz dostępny model i poziom rozumowania, jeśli jest obsługiwany. Wybór dostawcy może się różnić. Ponownie sprawdzić rozumowanie po zmianie modeli. W obsługiwanym czacie `/status` pokazuje konfigurację uruchomienia.

## Wybierz dostęp

| Tryb | Nadaje się do |
| --- | --- |
| **Tylko do odczytu** | Eksplorowanie kodu i planowanie zmian |
| **Obszar roboczy** | Edycje projektu z prośbami o uprawnienia do przeglądu |
| **Pełny dostęp** | Zaufane zadania, które wymagają poleceń lub plików spoza projektu. Zwykłe monity mogą być pomijane |

W lokalnym czacie Codex lub Claude Code użyj kontroli dostępu obok pola wiadomości lub wprowadź `/permissions read-only`, `/permissions write` lub `/permissions full-access`. Zmiana dostępu podczas uruchamiania powoduje przerwanie bieżącego kroku i wznowienie zadania z nowymi uprawnieniami. Wcześniejsze działania pozostają w mocy. Wznowienie może używać kwoty.

Profile API mają [Dodatkowe uprawnienia](api.md). Za pomocą ACP zainstalowany program kontroluje dostęp. Autopilot obsługuje tylko żądania, które faktycznie docierają do czatu.

## Przykładowa poprawka z weryfikowalnym wynikiem

1. Użyj `git status --short` w testowym pobraniu, aby zapisać oczekujące zmiany. Zacznij od **Tylko do odczytu**.
2. Zapytaj „Znajdź funkcję eksportu CSV. Wyjaśnij, co dzieje się z przecinkiem w nazwie produktu i zaproponuj minimalny test.” Sprawdź ścieżkę i funkcję w projekcie.
3. Przejrzyj plan i przełącz się na **Obszar roboczy**. Poproś o test regresji z `Coffee, whole bean`, reprodukcję i poprawkę. Przejrzyj sugerowane polecenie testowe osobno.
4. Użyj `/diff` lub widoku Git edytora. Sprawdź, czy parsing CSV produkuje pojedyncze pole zawierające przecinek i czy istniejące testy przechodzą. Porównaj zmienione pliki z krokiem pierwszym.

Użyj [Kolejka czatu](queue.md) dla zależnych zmian w jednym pobraniu. Wybierz osobne foldery robocze do niezależnej pracy. Zapisz wszelkie zmiany drzewa roboczego, które są potrzebne przed usunięciem starszego zadania.
