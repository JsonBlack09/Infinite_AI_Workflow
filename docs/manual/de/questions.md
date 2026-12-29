# Fragen und Freigaben

Eine Frage klärt Ihre Anweisungen. Eine Genehmigung gewährt Zugriff auf eine bestimmte Aktion. Überprüfen Sie den Betrieb, Arbeitsordner und Dateien, bevor Sie Zugriff gewähren.

## Eine Frage beantworten

In lokalen Codex und Claude Code Chats erscheint das Formular über dem Eingabefeld. Eine offene Frage fügt **?** neben den Chat hinzu und behält ihn in **Aktiv**. Beantworten Sie gewöhnliche Textfragen im Chat.

## Wechseln zwischen Fragen

Das Formular zeigt jeweils eine Frage an.

![Frage 1 oder 2 mit Navigations-, Einblend- und Stopp-Tasten](../../product/vscode-question-first-0933.png)

1. **1/2** bedeutet Frage eins von zwei. Mit dem Pfeil nach rechts können Sie die nächste Frage ohne Antwort lesen. Gehen Sie mit dem linken Pfeil zurück.
2. Durch Auswahl einer Option geht es zur nächsten unbeantworteten Frage. Für Multiple Choice oder benutzerdefinierten Text verwenden Sie **Weiter**. Enter in einem Textfeld aktiviert den aktuellen Button. Shift+Enter fügt eine Zeile ein.
3. Kehren Sie zu einer übersprungenen Pflichtfrage zurück, überprüfen Sie Ihre Antworten und senden Sie das Formular ab.
4. Verwenden Sie **×** oder Esc innerhalb des Formulars, um die Aufgabe zu stoppen. Ihr Haupt-Chat-Entwurf bleibt erhalten.

![Frage 2 oder 2 fragt nach dem Dateinamen und enthält den Einsende-Button](../../product/vscode-question-second-0933.png)

## Eine Anfrage reduzieren

Wählen Sie den Pfeil nach oben neben **×**. Eine einzelne Zeile zeigt **Warten auf Antwort** oder **Warten auf Genehmigung**. Sie können den Chat lesen, während der Agent wartet. Wählen Sie den Abwärtspfeil aus, um zur gleichen Seite mit Ihrem Text und Ihren Auswahloptionen zurückzukehren.

![Dateinamenfrage auf Seite 2 von 2 eingeklappt](../../product/vscode-question-folded-0933.png)

Sie können auch Genehmigungsanforderungen, MCP-Formulare und Agentenaufforderungen ACP reduzieren. Die Schaltfläche **×** stoppt den Task weiterhin, wenn die Anforderung eingeklappt wird.

**Senden** beantwortet die aktuelle Anfrage. Wenn Sie das Formular schließen, wird die gesamte Aufgabe in diesem Chat einschließlich anderer ausstehender Anfragen beendet. Die Warteschlange wartet darauf, dass Sie sie fortsetzen. Andere Chats gehen unabhängig voneinander weiter. Frühere Builds konnten weiterhin funktionieren, nachdem Sie eine Frage geschlossen haben.

Wenn man aufgefordert wird, einen Befehl auszuführen, eine Datei zu ändern oder ein Werkzeug zu verwenden, lehnt **Ablehnen** diese Aktion ab. Das **Stop Run** Kreuz stoppt die gesamte Aufgabe. Bereits vorgenommene Änderungen bleiben auf der Festplatte.

## Antworten im Chat

![Die beiden Antworten zeigen das CSV Format und den gewählten Dateinamen](../../product/vscode-question-answers.png)

Beim Absenden eines Formulars wird eine Nachricht im Chat hinterlassen. Jede Frage zeigt die von Ihnen ausgewählten Optionen oder den eingegebenen Text an. Erweitern Sie eine Frage mit einem Pfeil, um die ursprünglichen Optionen und Beschreibungen zu überprüfen. Sie können die Antworten kopieren.

Beim erneuten Öffnen des Chats werden auch die von früheren Versionen gespeicherten Antworten angezeigt. Wenn eine frühere Version eine lange Antwort abgeschnitten hat, ist nur der gespeicherte Teil verfügbar. Private Felder und nicht gesendete Entwürfe bleiben aus dieser Nachricht heraus. Antworten auf Fragen, die einer Nachricht angehängt sind, werden weiterhin als normale Chatnachrichten angezeigt.

## Apps und MCP Formulare

Überprüfen Sie das ausgewählte Konto und den angeforderten Zugriff, wenn Codex eine App-Verbindung anbietet. Bei einem MCP-Formular überprüfen Sie den Servernamen und die Felder. **Senden** übermittelt Ihre Antworten. **Ablehnen** lehnt die Anfrage ab. Das Schließen eines MCP Formulars oder des letzten Chat-Tabs mit diesem Formular beendet die Aufgabe. Behalte Geheimnisse aus der Form heraus. Überprüfen Sie das Ziel, bevor Sie einem Link folgen.

ACP Formulare mit festen Auswahlmöglichkeiten oder mehreren Feldern erfordern Ihre Eingabe. Automatische Antworten können ein Freitextfeld ausfüllen. Wenn ein Formular verschwindet, bevor Sie antworten können, markieren Sie [Autopilot Einstellungen](autopilot.md).
