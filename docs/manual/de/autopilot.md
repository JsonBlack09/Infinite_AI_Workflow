# Autopilot

Der Autopilot sendet Anweisungen an das von Ihnen ausgewählte Modell gemäß Ihren Regeln. Es verwendet kein zusätzliches Modell. Automatische Ausführungen verbrauchen Provider-Kontingent.

## Versuchen Sie einen betreuten Lauf

1. Öffne das Zahnrad neben **Autopilot** in einem neuen lokalen Chat. Es beginnt. Verwenden Sie **?** für Beispiele.
2. Wählen Sie ein Profil aus, bevor Sie die Eingabeaufforderungen bearbeiten. **Nur Fragen stellen** beantwortet Formulare. **Autonom** setzt die Aufgabe ebenfalls fort. **Der Nachtmodus** stoppt neue Läufe um die nächste 08:00 Ortszeit.
3. Berechtigungsanfragen sollten so eingestellt sein, dass Sie gefragt werden. Für einen ersten Test erlauben Sie zwei automatische Ausführungen und wählen Sie Warten, wenn Hilfe benötigt wird. Überprüfen Sie die gesendeten Anweisungen anstelle Ihrer Antwort. Zum Beispiel: „Verwenden Sie das Format bereits in diesem Projekt. Stoppen Sie, wenn Sie Zugriff auf ein externes System benötigen.“
4. **Speichern** lässt die aktuelle Schalterposition unverändert. **Speichern und aktivieren** schaltet es für diesen Chat ein. Wenn die Antwort bereits vollständig ist, wählen Sie **Jetzt weitermachen**. Ein Zähler von **1 / 2** bedeutet, dass ein automatischer Lauf von zwei verwendet wurde.

## Drei unabhängige Entscheidungen

| Einstellung | Effekt |
| --- | --- |
| Automatische Antworten | Sendet Ihre Anweisung für geöffnete und neue Formulare. Normale Textfragen bleiben im Chat |
| Berechtigungsanfragen | Auf Sie warten, ausgewählte verifizierbare Vorgänge zulassen oder Anfragen ablehnen |
| Automatische Fortsetzung | Senden Sie nach einer Antwort eine weitere Nachricht, wenn die gewählte Bedingung erfüllt ist |

Ausgewählte Aktionen können einmalige Lese- oder Bearbeitungsvorgänge bestehender Projektdateien mit verifizierbaren Pfaden umfassen. Befehle, versteckte Pfade, Links und zusätzliche Berechtigungen müssen Sie entscheiden. Die Regel gilt auch für ausstehende Anfragen. Der Agent behält die Aktionen bei, die bereits vom Chat zugelassen wurden.

## Wenn eine andere Runde beginnt

- **Smart** berücksichtigt `CONTINUE` und unvollendete Planschritte.
- **Bis es fertig ist** geht bis `DONE` weiter. Fehlende Signale können weitere Anfragen auslösen.
- **Nach jeder Antwort** kann auch nach `DONE` fortgesetzt werden. Ein in der Warteschlange befindlicher Task hat Vorrang, wenn der aktuelle Task beendet ist.
- Wählen Sie für `BLOCKED` aus, ob Anweisungen gesendet werden sollen, um einen anderen Ansatz zu versuchen, oder ob Sie auf Ihre Antwort warten sollen. Während des Wartens liefert Enter Ihre Antwort sofort.

Die Standard-Fortsetzungsverzögerung beträgt zehn Sekunden. Formularantworten umgehen die Verzögerung. Wiederholungsschutz überprüft Dateiänderungen, Befehlsergebnisse, Planschritte und Antworttext. Es kann einen anderen Ansatz verlangen und aufeinanderfolgende Versuche ohne Fortschritt stoppen.

## Stoppen Sie einen Lauf

Legen Sie ein Gesamtlauflimit, eine Stoppzeit oder ein [Haushalt](usage.md) fest. Eine bereits laufende Antwort kann nach Ablauf der Frist enden. Halten Sie den Editor und den Dienst am Laufen. Windows kann den automatischen Schlaf während der Arbeit verhindern. Manueller Schlaf oder das Schließen des Deckels kann die Arbeit unterbrechen. Durch Neustart VS Code werden die automatischen Läufe ACP gestoppt.

Schalten Sie den Schalter aus, um die aktuelle Antwort zu beenden. **Stoppen** unterbricht die Arbeit, deaktiviert Autopilot und pausiert die Warteschlange. Gespeicherte Profile können in anderen Chats in diesem Arbeitsbereich wiederverwendet werden. Geheime Informationen sollten nicht in den Eingabeaufforderungen enthalten sein, da sie beim Auslösen einer Regel an den Provider gesendet werden.
