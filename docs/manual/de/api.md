# Benutzerdefinierte API und Berechtigungen

Öffnen Sie **Einstellungen → Verbindungen → Verbindung hinzufügen → Benutzerdefiniert API**. Für einen bekannten Dienst verwenden Sie **Cloud-Anbieter** und prüfen Sie [Katalog](catalog.md). Überprüfen Sie den Betreiber und die Domain, bevor Sie einen Schlüssel eingeben. Der Anbieter kann für Anfragen Gebühren erheben.

## Füllen Sie die Verbindung aus

1. Wähle ein erkennbares Label. Stellen Sie das API-Format auf den Server ein.
2. Enter die Basis URL mit ihrem Versionspräfix. Die Erweiterung fügt den Operationspfad hinzu. Die Tabelle verwendet eine Beispieldomäne.
3. Enter die Modellnummer oder wählen Sie **Lastanbietermodelle**. Geben Sie den Schlüssel in das Schlüsselfeld API ein. Halten Sie Anmeldeinformationen und Abfrageparameter aus dem URL heraus. Remote-Server benötigen HTTPS. Localhost kann HTTP ohne Schlüssel verwenden.
4. Speichern Sie die Verbindung und senden Sie eine kurze Nachricht ohne private Daten. Die erste Anfrage überprüft den Modellzugriff. Wenn die Modellerkennung fehlschlägt, versuchen Sie manuell die genaue Modell-ID zu ermitteln.

Die Aktivierung der Rotation oder Agentenberechtigungen zeigt **Kontextfenster in Token (optional)** an. Verwenden Sie das vom Modellanbieter dokumentierte vollständige Fenster von 1,024 bis 10,000,000 Token. Lassen Sie es leer, wenn unbekannt. Diese Einstellung hilft dem Service [Größe der Unterhaltungsverlauf](rotation.md).

| Format | Base | Ergebnispfad |
| --- | --- | --- |
| OpenAI Chat-Abschlüsse | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Antworten auf Fragen | `https://example.com/v1` | `/v1/responses` |
| Anthropic Messages | `https://example.com/v1` | `/v1/messages` |

## Geben Sie nur den Zugriff, den Sie benötigen

Neue Verbindungen starten als Text-Chat. Überprüfen Sie **… → Berechtigungen** auf der Verbindung. Ältere Profile können frühere Zuschüsse behalten.

![Ein Demoprofil ermöglicht das Drehen und Projektieren von Dateien mit deaktivierten Befehlen](../../product/connections/vscode-permissions.png)

| Permission | Was sich ändert |
| --- | --- |
| **Automatischer Wechsel** | Dieses Profil kann die Aufgabe eines anderen Kontos fortsetzen. Aktivieren Sie [Schaltung](rotation.md) auch im Chat oder in der Gruppe |
| **Projektdateien** | Ein Modell, das Tools unterstützt, kann mit Dateien innerhalb der Zugriffsebene des Chats arbeiten |
| **Befehle ausführen** | Der Provider kann nach individueller Freigabe Befehlsausgabe erhalten. Befehle können direkt auf Dateien zugreifen |

Starten Sie im schreibgeschützten Modus. Bitten Sie den Agenten, die Dateien in einem Beispielordner aufzulisten und den README-Titel zu identifizieren. Vergleichen Sie die Antwort mit dem Redakteur. Mit Schreibzugriff auf den Arbeitsbereich kann es eine Datei erstellen oder eine eindeutige Passage in einer Datei ersetzen, die es gelesen hat.

Dateiwerkzeuge benötigen relative Pfade, vorhandene Verzeichnisse und UTF-8-Dateien bis zu 128 KiB. Versteckte Pfade und symlinke werden ausgeschlossen. Befehle werden bis zu 60 Sekunden lang mit begrenzter Ausgabe im Projektstamm ausgeführt. Eine Drehung ermöglicht bis zu 40 Modellanfragen und 80 Werkzeugaufrufe. Jeder Befehl erfordert eine Bestätigung, auch bei vollem Zugriff.

Nach HTTP 429 verwendet der Dienst die Wiederholungszeit, falls angegeben. Das Wechseln überspringt API Profile, die keine Werkzeuge haben, die die Aufgabe bereits verwendet hat. Der Provider kann Dateiinhalte, Befehlausgabe und [Gesprächskontext](rotation.md#was-der-nächste-agent-erhält) empfangen. Rohe Anhangsinhalte sind von dieser API-Übergabe ausgeschlossen. [API Fehler bei der Verarbeitung](troubleshooting.md).
