# Custom API i uprawnienia

Otwórz **Ustawienia → Połączenia → Dodaj połączenie → Niestandardowe API**. W przypadku znanych usług, użyj **Dostawca chmurowy** i zaznacz [Katalog](catalog.md). Przed wprowadzeniem klucza należy zweryfikować operatora i domenę. Dostawca może pobierać opłaty za żądania.

## Wypełnij połączenie

1. Wybierz rozpoznawalną etykietę. Ustaw format API tak, aby pasował do serwera.
2. Enter podstawa URL z prefiksem wersji. Rozszerzenie dodaje ścieżkę operacji. Tabela używa przykładowej domeny.
3. Enter ID modelu lub wybierz **Modele dostawców ładunków**. Wprowadź klucz w polu klucza API. Zachowaj dane logowania i parametry zapytania poza URL. Zdalne serwery wymagają HTTPS. Localhost może używać HTTP bez klucza.
4. Zapisz połączenie i wyślij krótką wiadomość bez prywatnych danych. Pierwsze żądanie sprawdza dostęp modelu. Jeśli wykrywanie modelu nie powiedzie się, spróbuj ręcznie podać dokładny identyfikator modelu.

Włączenie rotacji lub uprawnień agenta ujawnia **Okno kontekstowe w tokenach (opcjonalnie)**. Użyj pełnego okna udokumentowanego przez dostawcę modelu, od tokenów 1,024 do 10,000,000. Pozostaw puste, jeśli nieznane. To ustawienie pomaga serwisowi [Oszacuj, ile mieści się historia czatu](rotation.md).

| Format | Baza | Ścieżka wynikowa |
| --- | --- | --- |
| OpenAI Ukończenia czatu | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Odpowiedzi na pytania | `https://example.com/v1` | `/v1/responses` |
| Anthropic Messages | `https://example.com/v1` | `/v1/messages` |

## Przyznawaj tylko potrzebny dostęp

Nowe połączenia rozpoczynają się jako czat tekstowy. Sprawdź **… → Uprawnienia** na połączeniu. Starsze profile mogą zachować poprzednie granty.

![Profil demo umożliwia obracanie i projektowanie plików z wyłączonymi poleceniami](../../product/connections/vscode-permissions.png)

| Permission | Co się zmienia |
| --- | --- |
| **Automatyczna rotacja** | Ten profil może kontynuować zadanie innego konta. Włącz [Przełączanie](rotation.md) w czacie lub grupie również |
| **Pliki projektu** | Model, który obsługuje narzędzia może pracować z plikami w ramach poziomu dostępu czatu |
| **Wykonywanie poleceń** | Dostawca może otrzymać wyjście polecenia po indywidualnym zatwierdzeniu. Polecenia mogą uzyskiwać dostęp do plików bezpośrednio |

Uruchom w trybie tylko do odczytu. Poproś agenta o wyświetlenie listy plików w przykładowym folderze i określenie tytułu README. Porównaj odpowiedź z redaktorem. Z dostępem do zapisu w obszarze roboczym może utworzyć plik lub zastąpić unikalny fragment w pliku, który przeczytał.

Narzędzia plikowe wymagają względnych ścieżek, istniejących katalogów i plików UTF-8 do 128 KiB. Ukryte ścieżki i dowiązania symboliczne są wyłączone. Polecenia uruchamiane w katalogu głównym projektu przez maksymalnie 60 sekund z ograniczoną wydajnością. Jeden obrót pozwala na 40 żądań modelu i 80 wywołań narzędzi. Każde polecenie wymaga potwierdzenia nawet przy pełnym dostępie.

Po HTTP 429 usługa używa czasu ponownego próbowania, jeśli jest podany. Przełączanie pomija profile API, które nie posiadają narzędzi, których zadanie już użyło. Dostawca może otrzymać zawartość pliku, wyjście polecenia i [Kontekst rozmowy](rotation.md#co-otrzymuje-następny-agent). Surowa zawartość załącznika jest wyłączona z tego przekazania API. [API błędy](troubleshooting.md).
