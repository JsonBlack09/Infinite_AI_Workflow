# Fehlerbehebung

Öffnen Sie den aktuellen Teil des Chats. Überprüfen Sie den Status, das Konto und die letzte abgeschlossene Aktion. In VS Code öffnen Sie **View → Ausgabe → Infinite AI Workflow**. Bevor Sie einen Befehl erneut ausführen, überprüfen Sie seine Auswirkungen in den Dateien oder dem Protokoll.

## Verbindungs- und Antwortprobleme

| Symptom | Prüfen und nächster Schritt |
| --- | --- |
| Keine **Gruppen**-Sektion | Überprüfen Sie Ihre Version und [Die Erweiterung aktualisieren](start.md) |
| Befehle fehlen oder der Dienst startet nicht | Überprüfen Sie das aktive Profil, den vertrauenswürdigen Ordner, die VSIX-Plattform und das Startprotokoll. Speichern der Arbeit vor dem Neustart aller Fenster |
| Modell fehlt | Überprüfen Sie den Verbindungsstatus, die Anmeldung und den Modellzugriff in diesem Profil. Für einen lokalen Server check [Hafen und Entdeckung](connections.md) |
| Anmeldung erfordert ein lokales Fenster | Mit SSH, WSL oder Containern ein lokales VS Code Fenster für Browser-Login verwenden |
| Agenten-Ausführungsdatei fehlt | Überprüfen Sie die [Programmname](reference.md) und Erweiterungshost PATH. Starten Sie den Editor nach der Installation neu |
| Model antwortet ohne das Projekt zu sehen | Überprüfen Sie den Ordner, Chat-Modus, [Dateiberechtigungen](api.md) und Modell-Tool-Unterstützung |
| HTTP 401 oder 403 | Überprüfen Sie Login, Schlüssel und Zugriff auf dieses spezifische Modell |
| HTTP 404 | Überprüfen Sie die Basis URL, Versionspräfix und Protokoll. Vermeiden Sie das doppelte Hinzufügen des Operationspfads. Enter eine manuelle Modell-ID, wenn die Erkennung fehlschlägt |
| HTTP 429 | Überprüfen Sie die Zurücksetzungszeit, andere berechtigte Konten und Limit-Aktion. Nur Text-Chat allein ermöglicht keine Rotation |

## Kein Kontowechsel

1. Überprüfen Sie, ob die Strategie aktiviert ist und kein prozentuales Budget aktiv ist. Für API Konten überprüfen Sie die Rotation und den Zugriff auf zuvor verwendete Werkzeuge.
2. Überprüfen Sie, ob alle berechtigten Gruppenmitglieder ein Limit erreicht haben. Besetzte Konten und Login-Probleme haben verschiedene Abhilfen.
3. Setzen Sie [Teilen von Wegbeschreibungen](sharing.md) an. Überprüfen Sie die Aktion der anfragenden Gruppe und dann die Strategie und Freigabeeinstellung der besitzenden Gruppe. Durch Auswahl einer bestimmten Quelle bleibt diese Grenze erhalten.
4. Wenn das Kontingent zurückgegeben wird, während ein anderes Konto arbeitet, lassen Sie die aktuelle Aufgabe enden. Überprüfen Sie, welches Konto die nächste Anfrage annimmt.

## Ein Chat bleibt stehen oder verschwindet

Überprüfen Sie die [Warteschlange](queue.md), offene Bearbeitungen, [Fragen](questions.md), Berechtigungen, Budget und [Stoppbedingungen](autopilot.md). Für **Lieferung unbestätigt** lesen Sie zuerst die Geschichte. Für einen fehlenden Chat überprüfen Sie das Profil, den Arbeitsbereich, die Filter, die **Lokal**- oder **Cloud**-Liste und die eingeklammerten Teile. Lassen Sie die Datenbank intakt.

## Ein Problem melden

Geben Sie in einem [Fehlerbericht](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml) OS und Architektur, IDE und Erweiterungsversionen, Installationsmethode, Verbindungstyp, Schritte, erwartete und tatsächliche Ergebnisse an. Fügen Sie einen sanitierten Protokollauszug ohne Kontodetails, Code, Anmelde-URLs oder Schlüssel an.

[Eine Schwachstelle privat melden](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Diskussionen](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Unterstützen Sie den Autor über Tribute](https://web.tribute.tg/d/Xmp). Spenden sind optional und bieten keine Organisationslizenz.
