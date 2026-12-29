# Quoten, Budgets und Statistiken

## Zeit bis zur Pause schätzen

Öffnen Sie **Konto & Nutzung**, um die verbleibenden Fünf-Stunden- und Wochenquoten und die Rückstellungszeiten anzuzeigen, wenn diese bekannt sind. Benutzen Sie **Alle Konten anzeigen**, um sie zu vergleichen. Bereite Konten haben möglicherweise noch keine Messwerte. Wiederholte Anmeldungen mit demselben Anbieter und derselben E-Mail-Adresse werden einmal gezählt.

![Beispielvorhersage und verbleibende Fünfstundenkontingente und Wochenkontingente](../../../media/marketplace-account-quota.png)

Das Beispiel schätzt 1 h 30 min auf diesem Konto allein und 14 h 48 min bis zur ersten Pause mit Schalten. Erweitern Sie die Prognose für die lokale Wiederaufnahmezeit und den nächsten Arbeitsabschnitt. Schätzungen ändern sich mit der Nutzung.

Rotation kann Anbieter überschreiten. Die Prognose verwendet Messungen des aktuellen Anbieters. **Messung der Nutzung** benötigt mindestens zehn Minuten aktive Messungen und eine Quotenänderung. Erlauben Sie 15–30 aktive Minuten für eine nützlichere Schätzung. Das Warten auf ein Formular zählt nicht als aktive Arbeit.

## Festlegen eines Vorgangsbudgets

Öffne die Budgetanzeige neben dem Eingabefeld. Das Ziel umfasst die Aufgabe und die Folgemaßnahmen. Überprüfungen finden an Antwortgrenzen statt, so dass eine Antwort über dem Ziel enden kann. Verwenden Sie Anbietersteuerungen, um die tatsächlichen Gebühren zu begrenzen.

| Modus | Wann man es benutzt |
| --- | --- |
| **Keine Grenze** | Stoppen Sie manuell. Provider-Limits bleiben bestehen |
| Token | Verfolgen Sie mehrere Turns und Kontowechsel. Modell API erfordert gemeldete Eingangs- und Ausgangs-Tokenzählungen |
| Wöchentlicher Prozentsatz | Änderungen in einem einzigen Konto verfolgen, ohne zu wechseln |

Prozentuale Ziele sind für Codex mit ChatGPT-Anmeldung und einem Sieben-Tage-Fenster verfügbar. Das Fünf-Stunden-Fenster kann nicht ausgewählt werden.

Beginnend bei 35% verwendet, ein zusätzliches 5% bedeutet Pause um 40% verwendet. Andere Chats auf diesem Konto können die gleiche Anzeige verschieben. Überprüfen Sie das Budget und die Warteschlange, bevor Sie fortfahren.

## Lesen Sie die Statistiken

Öffnen Sie **☰ → Einstellungen öffnen → Allgemein**. Schalten Sie **Token in der Chatliste anzeigen** unter dem Sprachauswahlschalter ein. Dies gilt für jeden Chat über Workspaces hinweg im selben VS Code-Profil. Nach einem Upgrade liefert der erste Arbeitsbereich, den Sie mit einer gespeicherten Voreinstellung öffnen, den Anfangswert.

Klicke mit der rechten Maustaste auf einen Chatnamen und wähle **Statistik**.

Für Details wählen Sie einen Chat oder **Gesamte Chatkette**. Prüfen Sie Eingabe- und Ausgabe-Token, Agentenzeit, Nachrichten, Tool-Aufrufe und geänderte Dateien, sofern verfügbar. Reduzieren Sie die Kette für die Gesamtsumme oder erweitern Sie sie, um Teile zu vergleichen.

- **—** bedeutet kein Bericht, **≥** eine Zwischensumme und **≈** ungefähre Zeit.
- Die Eingabe enthält bereits zwischengespeicherte Token. Die Ausgabe enthält Argumentations-Token. Vermeiden Sie das doppelte Hinzufügen von Zwischensummen.
- Ältere Codex-Chats können einen passenden lokalen Bericht ohne Modellanfrage abrufen. Wenn das Profil und die Berichte nicht mehr vorhanden sind, kann die Erweiterung die Nutzung nicht aus der Gesprächsdauer wiederherstellen.

Versuchen Sie mit dem [Interaktives Drei-Chat-Beispiel](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics), einen Teil und die ganze Aufgabe zu vergleichen.
