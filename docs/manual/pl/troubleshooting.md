# Rozwiązywanie problemów

Otwórz bieżącą część czatu. Sprawdź jego stan, konto i ostatnią wykonaną akcję. W VS Code otwórz **View → Wyjście → Infinite AI Workflow**. Przed ponownym uruchomieniem polecenia, sprawdź jego skutki w plikach lub dzienniku.

## Problemy z połączeniem i odpowiedzią

| Objaw | Sprawdź i następny krok |
| --- | --- |
| Brak sekcji **Grupy** | Sprawdź wersję i [Aktualizuj rozszerzenie](start.md) |
| Brak poleceń lub usługa nie uruchamia się | Sprawdź aktywny profil, folder zaufany, platformę VSIX i dziennik uruchamiania. Zapisz pracę przed ponownym uruchomieniem wszystkich okien |
| Brakujący model | Sprawdź status połączenia, logowania i dostępu modelu w tym profilu. Dla lokalnego serwera sprawdzić [Port i odkrycie](connections.md) |
| Logowanie wymaga lokalnego okna | Z SSH, WSL lub kontenerami, użyj lokalnego okna VS Code do logowania się do przeglądarki |
| Brak pliku wykonywalnego agenta | Sprawdź [nazwa programu](reference.md) i rozszerzenie hosta PATH. Uruchom ponownie edytor po instalacji |
| Model odpowiada bez widzenia projektu | Sprawdź folder, tryb czatu, [Uprawnienia do pliku](api.md) i obsługę narzędzi modelu |
| HTTP 401 lub 403 | Sprawdź login, klucz i dostęp do konkretnego modelu |
| HTTP 404 | Sprawdź bazę URL, prefiks wersji i protokół. Unikaj dodawania ścieżki operacji dwa razy. Enter ręczny identyfikator modelu, jeśli wykrycie nie powiedzie się |
| HTTP 429 | Sprawdź czas resetowania, inne uprawnione konta i działania limitu. Czat zwykłego tekstu sam w sobie nie umożliwia rotacji |

## Brak zmiany konta

1. Sprawdź, czy strategia jest włączona i czy nie ma aktywnego budżetu procentowego. Dla kont API sprawdzamy rotację i dostęp do wcześniej używanych narzędzi.
2. Sprawdź, czy wszyscy uprawnieni członkowie grupy są w limit. Zajęte konta i problemy z logowaniem mają różne rozwiązania.
3. Zaznacz pole [Dzielenie się kierunkami](sharing.md). Przejrzyj działanie grupy żądającej, a następnie strategię i ustawienie udostępniania grupy właścicielskiej. Wybór jednego konkretnego źródła zachowuje tę granicę.
4. Jeśli kwota jest zwracana, gdy inne konto jest aktywne, poczekaj, aż bieżące zadanie zostanie zakończone. Sprawdź, które konto przyjmuje następne żądanie.

## Czat zawiesza się lub znika

Sprawdź [Kolejka](queue.md), otwórz edycje, [Pytania](questions.md), uprawnienia, budżet i [Warunki stop](autopilot.md). Dla **Dostawa niepotwierdzona** przeczytaj najpierw historię. W poszukiwaniu brakujących czatów sprawdź profil, przestrzeń roboczą, filtry, listę **Lokalne** lub **Chmura** i zwinięte części. Pozostaw bazę danych nienaruszoną.

## Zgłoś problem

W [Raport o błędzie](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml) należy podać system operacyjny i architekturę, IDE i wersje rozszerzeń, metodę instalacji, typ połączenia, kroki, oczekiwane i rzeczywiste wyniki. Dołącz wyciąg z dziennika bez szczegółów konta, kodu, adresów URL logowania lub kluczy.

[Zgłoś lukę prywatnie](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Dyskusje](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Wspieraj autora poprzez Tribute](https://web.tribute.tg/d/Xmp). Darowizny są opcjonalne i nie zapewniają licencji organizacji.
