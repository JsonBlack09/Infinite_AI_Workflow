# Eksport, import i prywatność

## Wybierz odpowiedni plik

| Cel | Akcja | Wykluczone |
| --- | --- | --- |
| Przenoszenie kont i preferencji | Eksport i import `.octoai` lub JSON | Czaty, tokeny, hasła i klucze API |
| Zachowaj czytelną rozmowę | Eksport czatu do Markdown lub JSON | Treść załączników i dzienniki narzędzi |
| Zachowaj logowanie przed aktualizacją | Wykonaj oddzielną chronioną kopię zapasową i przetestuj przywracanie | Nawet eksport ustawień chronionych hasłem wyklucza dane logowania |

## Przenieś preferencje

1. W zaufanym obszarze roboczym otwórz **☰ → Otwórz ustawienia → Eksport**. Kontrolki pojawiają się w nagłówku, jako strzałki w wąskich panelach.
2. Wybierz konta, dostawcę i domyślne modele, automatyczne wznowienie i dowolne profile Autopilota. Przejrzyj etykiety i instrukcje dotyczące informacji prywatnych.
3. Wybierz plik chroniony hasłem `.octoai`. Hasło należy przechowywać osobno. Czytelny JSON jest odpowiedni tylko wtedy, gdy kontrolujesz dostęp do treści.
4. Na miejscu docelowym wybierz **Import danych** i przejrzyj dodatki i zmiany. Istniejące konta zachowują swoją kolejność i ustawienia. Nowe profile Autopilota są wyłączone w tym obszarze roboczym.
5. Otwórz **Połączenia → Zaloguj się** dla każdego nowego konta. Ponownie wprowadź protokół, punkt końcowy, model i klucz w ustawieniach Model API. Przejrzyj uprawnienia i uruchom [Krótki test](start.md), gdy oryginalna instalacja jest nadal dostępna.

## Przenoszenie grup kont

Wybierz każdego członka każdej grupy. Jeśli A używa B, to włącz wszystkie B również. Częściowe i puste grupy są pomijane. Eksportowanie samych ustawień modelu wyklucza grupy. Import pomija grupy, które są w konflikcie z zapisaną grupą pod względem nazwy, identyfikatora lub członkostwa. Sprawdź działanie na limit i przypisz grupy do folderów czatu.

## Zapisywanie konwersacji

Wybierz **⋯ → Eksportuj czat…** w wierszu czatu. Wybierz jedną część lub cały łańcuch. Plik zawiera żądania, odpowiedzi, znaczniki czasu i nazwy załączników. Czat JSON nie może być importowany jako ustawienia. Usuń prywatne dane i kod przed udostępnieniem pliku.

## Gdzie żyją dane

Usługa przechowuje [Podsumowanie wcześniejszych wiadomości](rotation.md) i ID ostatniej wiadomości, którą obejmuje w bazie danych czatu. Eksport ustawień wyklucza oba.

Połączenia tekstowe należą do Twojego profilu VS Code. Ich klucze i dane logowania do przeglądarki używają SecretStorage. Tekst i historia ACP zależą od przestrzeni roboczej. Usługa przechowuje konwersacje, kolejki i statystyki w lokalnym SQLite. Logowanie może zależeć od systemowego magazynu poświadczeń i oddzielnych profili CLI. Wersje robocze w pamięci mogą zniknąć po zamknięciu widoku.

Aby zachować logowanie podczas uaktualnienia, należy oddzielnie wykonać kopię zapasową listy kont, zasad połączeń i materiałów uwierzytelniających odpowiednich dla każdej metody logowania. Chroń kopię zapasową, wyklucz konwersacje i przywracaj testy poza profilem roboczym. Jeśli weryfikacja nie powiedzie się, zachowaj oryginalną instalację. Odwołane sesje mogą wymagać nowego logowania.
