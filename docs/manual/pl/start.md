# Instalacja i pierwszy czat

## VS Code

1. W VS Code 1.99 lub później, otwórz **Rozszerzenia** i znajdź [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) przez **Darklight**. Wyszukaj `Darklight.octoai-infinite` i wybierz **Instalacja**.
2. W celu ręcznej instalacji pobierz **VSIX** z [Wydania](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) dla Windows, Linux lub macOS i odpowiedniej architektury x64 lub ARM64. Wybierz **Rozszerzenia → … → Instalacja z VSIX...** i wybierz ten plik.
3. Otwórz znany zaufany folder. Wybierz ikonę ośmiornicy na pasku aktywności lub uruchom **Infinite AI Workflow: Otwórz czat** w palecie poleceń.
4. Interfejs rozpoczyna się w języku angielskim. Użyj globusa obok pola wiadomości lub **☰ → Open Settings → General → Interface language**. Wybierz **Follow VS Code**, aby dopasować edytor. Paleta poleceń zawsze jest zgodna z językiem edytora.

## JetBrains

W IDE w wersji 2026.1 lub nowszej, otwórz **Settings → Plugins → Marketplace**, znajdź [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) i wybierz **Install**. W celu ręcznej instalacji z 2024.3, pobierz wtyczkę JetBrains ZIP dla swojej platformy. Wybierz nienaruszone archiwum w **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

Uruchom ponownie, jeśli zostaniesz poproszony. Otwórz zaufany lokalny projekt i wybierz **View → Tool Windows → Infinite AI Workflow → New chat**. Użyj akcji okna narzędzia do ustawień i zarządzania licencjami.

## Zanim wyślesz

Potwierdź użycie. W VS Code uruchom **Infinite AI Workflow: License** (`octoaiInfinite.license`). Wybór jest przechowywany lokalnie. Osoby fizyczne mogą korzystać z projektu za darmo, w tym komercyjna praca klienta. Organizacje potrzebują płatnej licencji do pracy w ich imieniu. Patrz [Terminy projektu](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) lub [Poproś o licencję](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Otwórz **☰ → Otwórz ustawienia → Połączenia → Dodaj połączenie** i [Wybierz modelkę lub agenta](connections.md).
2. Wybierz **Nowy czat** lub **Zapisz i rozpocznij czat**. W przypadku pierwszego uruchomienia agenta wybierz **Tylko do odczytu** i sprawdź folder.
3. Zapytaj „Sugeruj dwa pola do raportu zamówień”. Po odpowiedzi zapytaj „Użyj tych pól w nagłówku CSV”. Sprawdź, czy powracają te same nazwy. Ten test nie wymaga prywatnych danych ani dostępu do plików.
4. Ponownie otwórz konwersację z listy. Sprawdź dwa komunikaty, nazwę połączenia i model. Jeśli brakuje odpowiedzi, patrz [rozwiązywanie problemów](troubleshooting.md).

![Przykładowe zadanie, historia czatu i zmiany do przejrzenia w VS Code](../../../media/marketplace-workbench.png)

## Upgrades

Zakończ aktywną pracę w pierwszej kolejności. Podczas aktualizacji z 0.7.x, wyłącz stare rozszerzenie, zachowaj jego dane i ponownie uruchom wszystkie okna VS Code. Przed usunięciem starej instalacji sprawdź historię i konta. [Eksport ustawień](transfer.md) nie obejmuje danych logowania.
