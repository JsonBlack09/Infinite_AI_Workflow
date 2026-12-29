# Połączenia i modele

Otwórz **☰ → Otwórz ustawienia → Połączenia → Dodaj połączenie**. Zdecyduj, co model powinien zobaczyć.

| Cel | Połączenie | Co sprawdzić |
| --- | --- | --- |
| Wyjaśnij wklejony kod | Czat tekstowy | Wysyła konwersację bez narzędzi projektowych |
| Znajdź i napraw błąd | Zainstalowany agent lub [Profil API](api.md) z narzędziami | Folder roboczy, model i uprawnienia |
| Kontynuowanie ponad limity kwot | Dwa lub więcej kwalifikujących się kont | Uprawnienia obrotowe i kompatybilne narzędzia na każdym |
| Praca przez lokalny program ACP | ACP agent | Plik wykonywalny jest widoczny dla edytora i podpisany |

![Cztery rodzaje połączeń w VS Code](../../product/connections/vscode-add.png)

## Modele lokalne

1. Uruchom Ollama lub LM Studio, załaduj model i włącz serwer API.
2. Otwórz **Model lokalny**. Rozszerzenie sprawdza `http://127.0.0.1:11434/v1` dla Ollama i `http://127.0.0.1:1234/v1` dla LM Studio.
3. Aby wybrać inny port, wybierz **Inny lokalny serwer** i wprowadź bazę URL. Wybierz wykryty model lub wprowadź jego dokładny identyfikator.
4. W przypadku pustej listy przetestuj wykrywanie z hosta rozszerzenia. Dla Ollama w PowerShell, uruchom następujące polecenie.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Lista identyfikatorów potwierdza dostęp do katalogu. Wyślij krótką wiadomość na czacie, aby sprawdzić wnioskowanie. Zastępczy port `1234` dla LM Studio.

## Modele edytora i usługi w chmurze

- **Znajdź VS Code modeli** pokazuje modele, które redaktor udostępnia. Sprawdź rozszerzenie dostawcy i zaloguj się w tym samym profilu.
- W przypadku **OpenRouter** lub **Hugging Face** zaloguj się za pośrednictwem przeglądarki z lokalnego okna VS Code. W razie potrzeby wprowadź publiczny identyfikator aplikacji w polu **Hugging Face · Zaawansowane wyszukiwanie**.
- W obszarze **Dostawca chmurowy** wyszukaj według nazwy lub domeny. Aby uzyskać inny adres, ustaw [niestandardowe API](api.md).

## Zainstalowani agenci

Dla Codex lub Claude Code, zainstaluj odpowiedni program. Wybierz **Zainstalowany agent → Zaloguj się**, zakończ logowanie i zweryfikuj status konta. W VS Code, **Kopiuj link do logowania** obok Codex logowanie pozwala wybrać przeglądarkę na tym samym komputerze. Zostaw edytor otwarty. Ponowne kopiowanie zwraca ten sam link do momentu zakończenia, anulowania lub wygaśnięcia. Zachowaj ten link prywatny.

ACP łączy czat z programem agenta. Zaloguj się za pośrednictwem terminala edytora. Google Antigravity używa `agy acp --login`, Mistral Vibe używa `vibe`, a Kimi Code używa `kimi login`. [Pliki wykonywalne dla chatu](reference.md) może różnić się od poleceń logowania. Uruchom ponownie edytor po zmianie PATH. Program agenta kontroluje swoje narzędzia i uprawnienia.

## Zarządzanie połączeniami

Chat pokazuje włączone połączenia. Gwiazda często używanych modeli. Model i poziom rozumowania można zapisać osobno dla każdego obsługiwanego agenta. Pozostaw te pola puste dla domyślnych ustawień dostawcy.

Wstrzymanie ukrywa połączenie i zachowuje jego poświadczenia i historię. Sprawdź nazwę przed wybraniem **… → Usuń konto**. W przypadku połączonego połączenia tekstowego możesz powrócić do trybu tylko czatu, zachowując połączenie tekstowe. Przejrzyj [Dostęp do projektu](work.md) przed pracą nad plikami.
