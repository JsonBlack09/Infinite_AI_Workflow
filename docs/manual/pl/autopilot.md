# Autopilot

Autopilot wysyła instrukcje do wybranego modelu zgodnie z ustalonymi regułami. Nie wykorzystuje dodatkowego modelu. Automatyczne uruchamianie zużywa kwotę dostawcy.

## Spróbuj nadzorowanego biegu

1. Otwórz koło zębate obok **Autopilot** w nowym lokalnym czacie. Zaczyna się. Użyj **?** dla przykładów.
2. Wybierz profil przed edycją monitów. **Tylko pytania** odpowiada na formularze. **Autonomia** również kontynuuje zadanie. **Noc** zatrzymuje nowe uruchomienia o następnym 08:00 czasie lokalnym.
3. Zachowaj ustawienia żądań uprawnień, aby pytać Cię. W przypadku pierwszego testu zezwól na dwa automatyczne uruchomienia i wybierz opcję oczekiwania, gdy potrzebna jest pomoc. Przejrzyj instrukcję wysłaną zamiast swojej odpowiedzi. Na przykład: „Użyj formatu już w tym projekcie. Zatrzymaj się, jeśli potrzebujesz dostępu do zewnętrznego systemu.
4. **Zapisz** pozostawia aktualne położenie przełącznika bez zmian. **Zapisz i włącz** włącza ją dla tego czatu. Jeśli odpowiedź jest już kompletna, wybierz **Kontynuuj teraz**. Licznik **1 / 2** oznacza jeden automatyczny przebieg użyty na dwa.

## Trzy niezależne decyzje

| Ustawienie | Efekt |
| --- | --- |
| Automatyczne odpowiedzi | Wysyła instrukcję dla otwartych i nowych formularzy. Zwykłe pytania tekstowe pozostają w czacie |
| Wnioski o zezwolenie | Czekać na Ciebie, zezwalać na wybrane weryfikowalne operacje lub odrzucać żądania |
| Automatyczne kontynuowanie | Wyślij kolejną wiadomość po odpowiedzi, gdy wybrany warunek jest spełniony |

Wybrane akcje mogą obejmować jednorazowe odczyty lub edycje istniejących plików projektu z weryfikowalnymi ścieżkami. Polecenia, ukryte ścieżki, linki i dodatkowe uprawnienia wymagają Twojej decyzji. Zasada ta dotyczy również oczekujących żądań. Agent zachowuje działania już dozwolone przez czat.

## Kiedy zaczyna się kolejna tura

- **Smart** uwzględnia `CONTINUE` i niedokończone kroki planu.
- **Dopóki nie skończę** kontynuuje się do `DONE`. Brakujące sygnały mogą wywołać dalsze żądania.
- **Po każdej odpowiedzi** może być kontynuowany nawet po `DONE`. Kolejkowe zadanie ma pierwszeństwo, gdy bieżące zadanie się kończy.
- W przypadku `BLOCKED` wybierz, czy chcesz wysłać instrukcje dotyczące innego podejścia, czy poczekać na odpowiedź. W czasie oczekiwania, Enter dostarcza odpowiedź natychmiast.

Domyślne opóźnienie kontynuacji wynosi dziesięć sekund. Odpowiedzi na formularz omijają opóźnienie. Ochrona przed powtórzeniem sprawdza zmiany plików, wyniki poleceń, kroki planowania i tekst odpowiedzi. Może poprosić o inne podejście i zatrzymać kolejne próby bez postępu.

## Zatrzymaj bieg

Ustaw całkowity limit biegów, czas zatrzymania lub [budżet](usage.md). Odpowiedź, która jest już w toku, może zakończyć się po terminie. Utrzymuj edytor i usługę w stanie pracy. Windows może zapobiec automatycznemu uśpieniu podczas pracy. Ręczne uśpienie lub zamknięcie pokrywy może przerwać pracę. Ponowne uruchomienie VS Code zatrzymuje ACP automatyczne uruchomienie.

Wyłącz przełącznik, aby pozwolić na zakończenie bieżącej odpowiedzi. **Zatrzymaj** przerywa pracę, wyłącza Autopilota i wstrzymuje kolejkę. Zapisane profile mogą być ponownie wykorzystane w innych czatach w tym obszarze roboczym. Nie wpisuj sekretów w monitach, ponieważ są one wysyłane do dostawcy w momencie uruchomienia reguły.
