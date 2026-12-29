# Export, Import und Datenschutz

## Wählen Sie die richtige Datei

| Ziel | Aktion | Ausgeschlossen |
| --- | --- | --- |
| Konten und Einstellungen verschieben | Export und Import `.octoai` oder JSON | Chats, Token, Passwörter und API Schlüssel |
| Halten Sie eine lesbare Konversation | Exportieren Sie Chats nach Markdown oder JSON | Anhangsinhalte und Werkzeugprotokolle |
| Anmeldung vor dem Update beibehalten | Erstellen Sie eine separate geschützte Sicherung und testen Sie die Wiederherstellung | Auch passwortgeschützte Exporte von Einstellungen schließen Anmeldedaten aus |

## Voreinstellungen verschieben

1. Öffnen Sie in einem vertrauenswürdigen Arbeitsbereich **☰ → Einstellungen öffnen → Daten exportieren**. Die Steuerelemente werden in der Kopfzeile als Pfeile in schmalen Bereichen angezeigt.
2. Wählen Sie Konten, Anbieter- und Modellstandards, automatische Wiederaufnahme und alle gewünschten Autopilot-Profile aus. Überprüfen Sie Etiketten und Anweisungen für private Informationen.
3. Wählen Sie eine passwortgeschützte `.octoai`-Datei aus. Bewahren Sie das Passwort separat auf. Lesbar JSON ist nur dann geeignet, wenn Sie den Zugriff auf den Inhalt kontrollieren.
4. Wählen Sie auf dem Ziel **Daten importieren** und überprüfen Sie Ergänzungen und Änderungen. Bestehende Konten behalten ihre Reihenfolge und Einstellungen. Neue Autopilot-Profile werden in diesem Arbeitsbereich deaktiviert angezeigt.
5. Öffnen Sie **Verbindungen → Anmelden** für jedes neue Konto. Geben Sie das Protokoll, Endpunkt, Modell und Schlüssel in den Modell API Einstellungen erneut ein. Überprüfen Sie die Berechtigungen und führen Sie einen [Kurztest](start.md) aus, während die ursprüngliche Installation noch verfügbar ist.

## Kontogruppen verschieben

Wählen Sie jedes Mitglied jeder Gruppe aus. Wenn A B verwendet, schließe auch alles von B ein. Teilweise und leere Gruppen werden übersprungen. Beim Exportieren von Modelleinstellungen allein werden Gruppen ausgeschlossen. Beim Import werden Gruppen übersprungen, die nach Name, ID oder Mitgliedschaft mit einer gespeicherten Gruppe in Konflikt stehen. Überprüfen Sie die Aktion am Limit und weisen Sie Gruppen Chat-Ordnern neu zu.

## Speichern einer Unterhaltung

Wählen Sie **⋯ → Exportieren Sie Chat…** in der Chatzeile aus. Wählen Sie ein Teil oder die ganze Kette. Die Datei enthält Anfragen, Antworten, Zeitstempel und Anhangsnamen. Chat JSON kann nicht als Einstellungen importiert werden. Entfernen Sie private Daten und Code, bevor Sie eine Datei freigeben.

## Wo Daten leben

Der Dienst speichert das [Zusammenfassung früherer Nachrichten](rotation.md) und die ID der letzten Nachricht, die er in der Chat-Datenbank abdeckt. Exporte von Einstellungen schließen beides aus.

Textverbindungen gehören zu Ihrem VS Code-Profil. Ihre Schlüssel und Browser-Anmeldeinformationen verwenden SecretStorage. Text und ACP-Verlauf hängen vom Arbeitsbereich ab. Der Dienst speichert Unterhaltungen, Warteschlangen und Statistiken in lokalem SQLite. Die Anmeldung kann vom Speicher für Systemanmeldeinformationen und von separaten CLI-Profilen abhängen. In-Memory-Entwürfe können verschwinden, wenn die Ansicht geschlossen wird.

Um die Anmeldung während eines Upgrades zu erhalten, sichern Sie die Kontenliste, Verbindungsrichtlinien und Authentifizierungsmaterial für jede Anmeldemethode separat. Schützen Sie das Backup, schließen Sie Gespräche aus und testen Sie die Wiederherstellung außerhalb des Arbeitsprofils. Behalten Sie die ursprüngliche Installation bei, wenn die Verifizierung fehlschlägt. Bei widerrufenen Sitzungen ist möglicherweise eine neue Anmeldung erforderlich.
